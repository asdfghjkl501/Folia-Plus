// Folia Plus 手机版 / 自由音乐（ziyou）后端 · AGPL-3.0
// 一个进程同时做两件事：
//   1. 托管手机端静态站点（public/）；
//   2. 提供 docs/folium/ziyou-mobile.md 约定的 /ziyou 接口，把公开曲库（music.163.com 的公开接口）整理成手机端音源模块能直接消费的 JSON。
// 零依赖，只需要 Node.js 18+（使用内置 fetch）。

import http from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import path from 'node:path';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(HERE, 'public');
const PORT = Number(process.env.PORT) || 4195;
const HOST = process.env.HOST || '0.0.0.0';

const UPSTREAM = 'https://music.163.com';
const UPSTREAM_TIMEOUT_MS = 10_000;
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const ID_PATTERN = /^\d{1,18}$/;

class HttpError extends Error {
    constructor(status, code, message) {
        super(message);
        this.status = status;
        this.code = code;
    }
}

/* ---------------------------------------------------------------- 上游访问 */

async function upstreamJson(apiPath) {
    let response;
    try {
        response = await fetch(`${UPSTREAM}/api/${apiPath}`, {
            headers: { 'User-Agent': UA, Referer: `${UPSTREAM}/`, Accept: 'application/json' },
            signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
        });
    } catch {
        throw new HttpError(504, 'upstream_timeout', '音乐服务暂时不可用，请稍后重试');
    }
    if (!response.ok) {
        await response.body?.cancel().catch(() => {});
        throw new HttpError(502, 'upstream_status', `音乐服务暂时不可用（${response.status}）`);
    }
    let data;
    try {
        data = await response.json();
    } catch {
        throw new HttpError(502, 'upstream_invalid', '音乐服务返回了无法解析的数据');
    }
    if (!data || typeof data !== 'object' || (typeof data.code === 'number' && data.code !== 200)) {
        throw new HttpError(502, 'upstream_error', '暂时无法获取音乐，请稍后重试');
    }
    return data;
}

/* ------------------------------------------------------------------ 数据整理 */

function validId(value, what = '歌曲') {
    const id = String(value ?? '');
    if (!ID_PATTERN.test(id)) throw new HttpError(400, 'invalid_id', `${what}编号无效`);
    return id;
}

function clampInt(value, fallback, min, max) {
    const parsed = Number.parseInt(String(value ?? ''), 10);
    if (!Number.isFinite(parsed)) return fallback;
    return Math.min(max, Math.max(min, parsed));
}

/** 只放行网易云图床上的图片，并统一升级为 https。 */
function httpsImage(url) {
    if (typeof url !== 'string' || !url.trim()) return undefined;
    const normalized = url.trim().startsWith('http://') ? `https://${url.trim().slice('http://'.length)}` : url.trim();
    try {
        const parsed = new URL(normalized);
        return parsed.protocol === 'https:' && /^p\d+\.music\.126\.net$/.test(parsed.hostname) ? parsed.href : undefined;
    } catch {
        return undefined;
    }
}

/** 与桌面端 ziyou 音源一致：只公开免费（含低价）且可播放的曲目。 */
function isPublicTrack(track) {
    return Boolean(track && track.id && (track.fee === 0 || track.fee === 8) && !(track.status < 0) && track.noCopyrightRcmd == null);
}

function trackOf(track) {
    const album = track.album || track.al || {};
    const artists = (track.artists || track.ar || [])
        .map(artist => (artist && typeof artist.name === 'string' ? artist.name.trim() : ''))
        .filter(Boolean);
    const durationMs = Math.max(0, Math.round(Number(track.duration ?? track.dt ?? 0)) || 0);
    const artwork = httpsImage(album.picUrl);
    return {
        id: String(track.id),
        title: String(track.name ?? '').trim(),
        artist: artists.join(' / ') || '未知歌手',
        artists,
        duration: Math.round(durationMs / 1000),
        durationMs,
        ...(typeof album.name === 'string' && album.name ? { album: album.name } : {}),
        ...(artwork ? { artwork } : {}),
    };
}

function playlistOf(playlist) {
    const artwork = httpsImage(playlist.coverImgUrl || playlist.picUrl);
    const artist = playlist.creator && typeof playlist.creator.nickname === 'string' ? playlist.creator.nickname : '';
    const works = Number(playlist.trackCount);
    return {
        platform: '网易云 · 公开曲库',
        id: String(playlist.id),
        title: String(playlist.name ?? ''),
        ...(artist ? { artist } : {}),
        ...(artwork ? { artwork } : {}),
        ...(typeof playlist.description === 'string' ? { description: playlist.description } : {}),
        ...(Number.isFinite(works) ? { worksNum: works } : {}),
    };
}

/* -------------------------------------------------------------------- 缓存 */

const cache = new Map();
const CACHE_LIMIT = 600;

function withCache(key, ttlMs, load) {
    const now = Date.now();
    const hit = cache.get(key);
    if (hit && hit.expires > now) return Promise.resolve(hit.value);
    if (hit) cache.delete(key);
    return load().then(value => {
        if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value);
        cache.set(key, { value, expires: Date.now() + ttlMs });
        return value;
    });
}

/* ---------------------------------------------------------------- 接口实现 */

async function handleSearch(params) {
    const query = String(params.get('q') ?? '').trim().slice(0, 80);
    const limit = clampInt(params.get('limit'), 30, 1, 100);
    const offset = clampInt(params.get('offset'), 0, 0, 10_000);
    if (!query) return { items: [], hasMore: false, nextOffset: offset };

    return withCache(`search:${query}:${limit}:${offset}`, 5 * 60_000, async () => {
        const data = await upstreamJson(`search/get?s=${encodeURIComponent(query)}&type=1&limit=${limit}&offset=${offset}`);
        const result = data.result && typeof data.result === 'object' ? data.result : {};
        const raw = Array.isArray(result.songs) ? result.songs : [];
        const items = raw.filter(isPublicTrack).map(trackOf);
        const total = Number(result.songCount);
        const hasMore = raw.length > 0 && (Number.isFinite(total) ? offset + raw.length < total : raw.length === limit);
        const nextOffset = raw.length ? offset + raw.length : offset;
        return { items, hasMore, nextOffset, ...(Number.isFinite(total) ? { total } : {}) };
    });
}

async function handleList(params) {
    const id = validId(params.get('id'), '歌单');
    return withCache(`list:${id}`, 10 * 60_000, async () => {
        const data = await upstreamJson(`playlist/detail?id=${id}`);
        const result = data.result;
        if (!result || !Array.isArray(result.tracks)) throw new HttpError(502, 'playlist_unavailable', '歌单暂时不可用');
        return {
            playlistItem: playlistOf(result),
            musicList: result.tracks.filter(isPublicTrack).map(trackOf),
        };
    });
}

async function handleSong(params) {
    const id = validId(params.get('id'));
    return withCache(`song:${id}`, 30 * 60_000, async () => {
        const data = await upstreamJson(`song/detail?ids=%5B${id}%5D`);
        const track = Array.isArray(data.songs) ? data.songs[0] : undefined;
        if (!track) throw new HttpError(404, 'song_not_found', '没有找到这首歌曲');
        return trackOf(track);
    });
}

const STREAM_TTL_MS = 5 * 60_000;

/** 解析一首歌的真实播放地址；只有上游确认可播（免费/试听）时才返回。 */
function resolveStreamUrl(id) {
    return withCache(`stream:${id}`, STREAM_TTL_MS, async () => {
        let response;
        try {
            response = await fetch(`${UPSTREAM}/song/media/outer/url?id=${id}.mp3`, {
                headers: { 'User-Agent': UA, Referer: `${UPSTREAM}/`, Range: 'bytes=0-1' },
                redirect: 'follow',
                signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
            });
        } catch {
            return null;
        }
        const type = String(response.headers.get('content-type') || '').toLowerCase();
        const playable = (response.status === 200 || response.status === 206)
            && (type.startsWith('audio/') || type === 'application/octet-stream');
        const finalUrl = response.url || '';
        await response.body?.cancel().catch(() => {});
        if (!playable) return null;
        try {
            const parsed = new URL(finalUrl);
            if (!['http:', 'https:'].includes(parsed.protocol) || !/(^|\.)music\.126\.net$/.test(parsed.hostname)) return null;
            return parsed.href;
        } catch {
            return null;
        }
    });
}

async function handleAudio(params) {
    const id = validId(params.get('id'));
    const url = await resolveStreamUrl(id);
    return url ? { authorized: true, url: `/ziyou/stream?id=${id}` } : { authorized: false };
}

async function handleLyrics(params) {
    const id = validId(params.get('id'));
    return withCache(`lyrics:${id}`, 30 * 60_000, async () => {
        const data = await upstreamJson(`song/lyric?id=${id}&lv=1&tv=1`);
        const rawLrc = data?.lrc?.lyric;
        if (typeof rawLrc !== 'string' || !rawLrc.trim()) return { authorized: false };
        const translation = data?.tlyric?.lyric;
        return {
            authorized: true,
            rawLrc,
            ...(typeof translation === 'string' && translation.trim() ? { translation } : {}),
            ...(data.pureMusic === true ? { isPureMusic: true } : {}),
        };
    });
}

async function handleStream(req, res, params) {
    const id = validId(params.get('id'));
    const url = await resolveStreamUrl(id);
    if (!url) throw new HttpError(404, 'not_authorized', '这首歌曲没有可播放的授权地址');

    const headers = { 'User-Agent': UA, Referer: `${UPSTREAM}/` };
    if (typeof req.headers.range === 'string') headers.Range = req.headers.range;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
    let upstream;
    try {
        upstream = await fetch(url, { headers, signal: controller.signal });
    } catch {
        throw new HttpError(504, 'upstream_timeout', '音频服务暂时不可用，请稍后重试');
    } finally {
        clearTimeout(timer);
    }
    if (upstream.status !== 200 && upstream.status !== 206) {
        await upstream.body?.cancel().catch(() => {});
        throw new HttpError(502, 'audio_unavailable', '音频暂时不可用');
    }

    res.writeHead(upstream.status, {
        'Content-Type': upstream.headers.get('content-type') || 'audio/mpeg',
        'Accept-Ranges': upstream.headers.get('accept-ranges') || 'bytes',
        'Cache-Control': 'no-store',
        ...(upstream.headers.get('content-length') ? { 'Content-Length': upstream.headers.get('content-length') } : {}),
        ...(upstream.headers.get('content-range') ? { 'Content-Range': upstream.headers.get('content-range') } : {}),
    });
    if (req.method === 'HEAD' || !upstream.body) {
        await upstream.body?.cancel().catch(() => {});
        res.end();
        return;
    }
    const stream = Readable.fromWeb(upstream.body);
    stream.on('error', () => res.destroy());
    res.on('close', () => stream.destroy());
    stream.pipe(res);
}

/* ------------------------------------------------------------ HTTP 路由/响应 */

function sendJson(res, status, payload, headOnly = false) {
    const body = Buffer.from(JSON.stringify(payload));
    res.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Length': body.length,
        'Cache-Control': 'no-store',
    });
    res.end(headOnly ? undefined : body);
}

function sendError(res, error) {
    if (res.headersSent) {
        res.destroy();
        return;
    }
    if (!(error instanceof HttpError)) console.error('[ziyou] unexpected error:', error);
    const status = error instanceof HttpError ? error.status : 500;
    const code = error instanceof HttpError ? error.code : 'internal_error';
    const message = error instanceof HttpError ? error.message : '服务暂时不可用';
    const body = Buffer.from(JSON.stringify({ error: code, message }));
    res.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Length': body.length,
        'Cache-Control': 'no-store',
    });
    res.end(body);
}

const MIME = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.webmanifest': 'application/manifest+json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.gif': 'image/gif',
    '.ico': 'image/x-icon',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2',
    '.ttf': 'font/ttf',
    '.wasm': 'application/wasm',
    '.mp3': 'audio/mpeg',
    '.txt': 'text/plain; charset=utf-8',
    '.map': 'application/json; charset=utf-8',
};

async function serveStatic(req, res, pathname) {
    let decoded;
    try {
        decoded = decodeURIComponent(pathname);
    } catch {
        throw new HttpError(400, 'bad_path', '路径无效');
    }
    if (decoded.includes('\0')) throw new HttpError(400, 'bad_path', '路径无效');

    let filePath = path.resolve(PUBLIC_DIR, decoded.replace(/^\/+/, '') || 'index.html');
    if (filePath !== PUBLIC_DIR && !filePath.startsWith(PUBLIC_DIR + path.sep)) throw new HttpError(403, 'forbidden', '禁止访问');

    let info;
    try {
        info = await stat(filePath);
    } catch {
        throw new HttpError(404, 'not_found', '页面不存在');
    }
    if (info.isDirectory()) {
        if (!pathname.endsWith('/')) {
            res.writeHead(301, { Location: `${pathname}/` });
            res.end();
            return;
        }
        filePath = path.join(filePath, 'index.html');
        try {
            info = await stat(filePath);
        } catch {
            throw new HttpError(404, 'not_found', '页面不存在');
        }
    }
    if (!info.isFile()) throw new HttpError(404, 'not_found', '页面不存在');

    const ext = path.extname(filePath).toLowerCase();
    const immutable = pathname.startsWith('/assets/');
    const headers = {
        'Content-Type': MIME[ext] || 'application/octet-stream',
        'Content-Length': info.size,
        'Cache-Control': immutable ? 'public, max-age=31536000, immutable' : 'no-cache',
        'Last-Modified': info.mtime.toUTCString(),
    };
    if (req.method === 'HEAD') {
        res.writeHead(200, headers);
        res.end();
        return;
    }
    res.writeHead(200, headers);
    const stream = createReadStream(filePath);
    stream.on('error', () => res.destroy());
    res.on('close', () => stream.destroy());
    stream.pipe(res);
}

async function routeZiyou(req, res, url) {
    const operation = url.pathname.slice('/ziyou'.length).replace(/^\/+/, '').replace(/\/+$/, '');
    if (operation === 'stream') {
        await handleStream(req, res, url.searchParams);
        return;
    }
    let payload;
    switch (operation) {
        case 'search':
            payload = await handleSearch(url.searchParams);
            break;
        case 'list':
            payload = await handleList(url.searchParams);
            break;
        case 'song':
            payload = await handleSong(url.searchParams);
            break;
        case 'audio':
            payload = await handleAudio(url.searchParams);
            break;
        case 'lyrics':
            payload = await handleLyrics(url.searchParams);
            break;
        case 'health':
            payload = { ok: true };
            break;
        default:
            throw new HttpError(404, 'not_found', '未知接口');
    }
    sendJson(res, 200, payload, req.method === 'HEAD');
}

const server = http.createServer(async (req, res) => {
    const started = Date.now();
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Range, Content-Type');
    res.setHeader('Access-Control-Expose-Headers', 'Content-Length, Content-Range, Accept-Ranges');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.on('finish', () => {
        if (url.pathname.startsWith('/ziyou')) console.log(`${req.method} ${url.pathname}${url.search} ${res.statusCode} ${Date.now() - started}ms`);
    });

    if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
    }
    try {
        if (url.pathname === '/ziyou' || url.pathname.startsWith('/ziyou/')) {
            if (req.method !== 'GET' && req.method !== 'HEAD') throw new HttpError(405, 'method_not_allowed', '只支持 GET');
            await routeZiyou(req, res, url);
        } else {
            if (req.method !== 'GET' && req.method !== 'HEAD') throw new HttpError(405, 'method_not_allowed', '只支持 GET');
            await serveStatic(req, res, url.pathname);
        }
    } catch (error) {
        sendError(res, error);
    }
});

server.listen(PORT, HOST, () => {
    console.log(`[folia-plus-mobile] listening on http://${HOST}:${PORT}`);
});

function shutdown() {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 3000).unref();
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
