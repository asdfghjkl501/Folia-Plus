// Folia Plus, AGPL-3.0. Web adapter for an operator-authorized Ziyou catalogue.
export const foliaWebSource = 1;
const names = { 'zh-CN': '自由音乐', 'zh-TW': '自由音樂', en: 'Ziyou', id: 'Ziyou', vi: 'Ziyou' };
export const manifest = {
    id: 'ziyou',
    name: names['zh-CN'],
    version: '1.2.0',
    sources: [{ id: 'ziyou', name: names, requires: ['search@1', 'catalog@1', 'songs@1', 'playback.audio@1', 'lyrics@1'] }],
};
export const locales = {
    'zh-CN': { name: names['zh-CN'], transport: '自由音乐服务暂时不可用', noAudio: '这首歌曲没有授权播放地址' },
    'zh-TW': { name: names['zh-TW'], transport: '自由音樂服務暫時無法使用', noAudio: '這首歌曲沒有授權播放網址' },
    en: { name: names.en, transport: 'Ziyou is temporarily unavailable', noAudio: 'No authorized audio URL for this track' },
    id: { name: names.id, transport: 'Ziyou untuk sementara tidak tersedia', noAudio: 'Tidak ada URL audio berizin' },
    vi: { name: names.vi, transport: 'Ziyou tạm thời không khả dụng', noAudio: 'Không có URL âm thanh được cấp quyền' },
};

const ID = /^\d{1,18}$/;
const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]']);
const record = value => typeof value === 'object' && value !== null && !Array.isArray(value);
const identifier = value => (typeof value === 'string' || Number.isSafeInteger(value)) && ID.test(String(value)) ? String(value) : '';
const label = value => typeof value === 'string' ? value.trim().slice(0, 256) : '';
const number = (value, fallback = 0) => Number.isSafeInteger(value) && value >= 0 ? value : fallback;

function permittedUrl(value, base) {
    if (typeof value !== 'string' || !value.trim()) return undefined;
    try {
        const url = new URL(value, base);
        if (url.username || url.password) return undefined;
        if (url.protocol === 'https:') return url.href;
        if (url.protocol === 'http:' && LOOPBACK.has(url.hostname) && url.origin === new URL(base).origin) return url.href;
    } catch {
        // Malformed and unsupported addresses are unavailable.
    }
    return undefined;
}

const songOf = (raw, base) => {
    if (!record(raw)) return null;
    const id = identifier(raw.id), title = label(raw.title);
    if (!id || !title) return null;
    const sourceArtists = Array.isArray(raw.artists) ? raw.artists : label(raw.artist).split(' / ');
    const artists = sourceArtists.map(artist => label(record(artist) ? artist.name : artist))
        .filter(Boolean).map(name => ({ id: '', name, ref: false }));
    const coverUrl = permittedUrl(raw.artwork, base);
    const album = label(raw.album);
    return {
        id, title, artists, durationMs: number(raw.durationMs, number(raw.duration) * 1000),
        ...(coverUrl ? { coverUrl } : {}),
        ...(album ? { album: { id: '', name: album, ref: false } } : {}),
    };
};

const playlistOf = (raw, base) => {
    if (!record(raw)) return null;
    const id = identifier(raw.id), name = label(raw.name ?? raw.title);
    if (!id || !name) return null;
    const coverUrl = permittedUrl(raw.artwork, base);
    return {
        id, name, type: 'playlist',
        ...(coverUrl ? { coverUrl } : {}),
        ...(typeof raw.description === 'string' ? { description: raw.description.slice(0, 2400) } : {}),
        ...(Number.isSafeInteger(raw.worksNum) ? { trackCount: number(raw.worksNum) } : {}),
    };
};

export function createSource(env) {
    const pageBase = new URL(env.web.apiBase, globalThis.location?.href ?? 'http://127.0.0.1/');
    if (pageBase.search || pageBase.hash || !permittedUrl(pageBase.href, pageBase.href)) {
        throw env.error('unavailable', env.translate('transport'));
    }
    const api = pageBase.href.replace(/\/+$/, '') + '/';
    const transportError = (code, details) => env.error(code, env.translate('transport'), details);
    const validId = value => {
        const id = identifier(value);
        if (!id) throw transportError('invalid-response');
        return id;
    };

    const request = async (operation, params) => {
        const url = new URL(operation, api);
        url.search = new URLSearchParams(params).toString();
        const abort = new AbortController();
        const timeout = setTimeout(() => abort.abort(), 10000);
        try {
            let response;
            try {
                response = await fetch(url, { credentials: 'omit', redirect: 'error', signal: abort.signal });
            } catch (cause) {
                throw transportError('network', { cause });
            }
            if (!response.ok) {
                const code = response.status === 401 || response.status === 403 ? 'auth-required'
                    : response.status === 404 ? 'unavailable' : 'network';
                throw transportError(code, { httpStatus: response.status });
            }
            try {
                return await response.json();
            } catch (cause) {
                throw transportError('invalid-response', { cause });
            }
        } finally {
            clearTimeout(timeout);
        }
    };

    const getList = async value => {
        const result = await request('list', { id: validId(value) });
        if (!record(result) || !Array.isArray(result.musicList)) throw transportError('invalid-response');
        return result;
    };

    const getPlaylistTracks = async (id, limit = 50, offset = 0) => {
        const from = number(offset);
        const size = Math.max(1, Math.min(100, number(limit, 50)));
        const { musicList } = await getList(id);
        const rows = musicList.slice(from, from + size);
        const nextOffset = from + rows.length;
        return {
            items: rows.map(item => songOf(item, api)).filter(Boolean),
            hasMore: nextOffset < musicList.length,
            total: musicList.length,
            nextOffset,
        };
    };

    const searchSongs = async (query, limit, offset) => {
        const normalized = label(query).slice(0, 80);
        const from = number(offset);
        const size = Math.max(1, Math.min(100, number(limit, 30)));
        const collection = /^ziyou-list:(\d{1,18})$/.exec(normalized);
        if (collection) return getPlaylistTracks(collection[1], size, from);
        if (!normalized) return { items: [], hasMore: false, nextOffset: from };
        const result = await request('search', { q: normalized, limit: String(size), offset: String(from) });
        if (!record(result) || !Array.isArray(result.items) || typeof result.hasMore !== 'boolean') throw transportError('invalid-response');
        const nextOffset = number(result.nextOffset, from + result.items.length);
        if (result.items.length > size || (result.hasMore && nextOffset <= from) || nextOffset < from + result.items.length) {
            throw transportError('invalid-response');
        }
        return {
            items: result.items.map(item => songOf(item, api)).filter(Boolean),
            hasMore: result.hasMore,
            nextOffset,
            ...(Number.isSafeInteger(result.total) ? { total: number(result.total) } : {}),
        };
    };

    return {
        id: 'ziyou',
        displayName: env.text('name'),
        shortName: env.text('name'),
        mark: { letter: '自', color: '#c5532a' },
        capabilities: {
            'search@1': { access: 'anonymous', searchSongs },
            'catalog@1': {
                getPlaylistTracks,
                async getPlaylistDetail(id, collection) {
                    const payload = await getList(id);
                    return playlistOf(payload.playlistItem, api) ?? collection ?? null;
                },
            },
            'songs@1': {
                async getSong(id) {
                    const track = songOf(await request('song', { id: validId(id) }), api);
                    if (!track) throw transportError('invalid-response');
                    return track;
                },
            },
            'playback.audio@1': {
                async getAudioSource(song) {
                    const result = await request('audio', { id: validId(song.id) });
                    const url = record(result) && result.authorized === true ? permittedUrl(result.url, api) : undefined;
                    if (!url) throw env.error('not-playable', env.translate('noAudio'));
                    return { url, quality: 'standard', fetchedAt: Date.now() };
                },
            },
            'lyrics@1': {
                async getLyrics(song) {
                    const data = await request('lyrics', { id: validId(song.id) });
                    if (!record(data) || data.authorized !== true || typeof data.rawLrc !== 'string' || !data.rawLrc.trim()) return null;
                    const translation = typeof data.translation === 'string' ? data.translation.slice(0, 1048576) : '';
                    return {
                        main: { format: 'lrc', text: data.rawLrc.slice(0, 1048576), ...(translation ? { translationText: translation } : {}) },
                        isPureMusic: Boolean(data.isPureMusic),
                    };
                },
            },
        },
    };
}
