// Folia Plus, AGPL-3.0. On-device Ziyou catalogue for the Android package.
// Inside Capacitor the requests go through the bundled CapacitorHttp plugin (native HTTP, no page CORS);
// in tests and other environments they fall back to fetch. The web build keeps using the /ziyou service
// documented in docs/folium/ziyou-mobile.md (web.mjs).
import { manifest, locales } from './web.mjs';

export const foliaWebSource = 1;
export { manifest, locales };

const HOST = 'https://music.163.com';
const ID = /^\d{1,18}$/;
const UPSTREAM_HEADERS = { Referer: `${HOST}/`, Accept: 'application/json' };

const nativeHttp = () => {
    const plugin = globalThis.Capacitor?.Plugins?.CapacitorHttp;
    return plugin && typeof plugin.request === 'function' ? plugin : null;
};

async function upstream(apiPath) {
    const url = `${HOST}/api/${apiPath}`;
    const native = nativeHttp();
    let data;
    if (native) {
        const response = await native.request({ url, method: 'GET', headers: UPSTREAM_HEADERS, responseType: 'json' });
        if (response.status < 200 || response.status >= 300) throw new Error(`upstream ${response.status}`);
        data = typeof response.data === 'string' ? JSON.parse(response.data) : response.data;
    } else {
        const response = await fetch(url, { headers: UPSTREAM_HEADERS, credentials: 'omit' });
        if (!response.ok) throw new Error(`upstream ${response.status}`);
        data = await response.json();
    }
    if (!data || typeof data !== 'object' || (typeof data.code === 'number' && data.code !== 200)) throw new Error('upstream error');
    return data;
}

const artworkOf = url => {
    if (typeof url !== 'string' || !url.trim()) return undefined;
    const normalized = url.trim().replace(/^http:\/\//, 'https://');
    return /^https:\/\/p\d+\.music\.126\.net\//.test(normalized) ? normalized : undefined;
};

// Same public-track rule as the desktop ziyou source: free or low-fee, available, no copyright redirect.
const isPublicTrack = track => Boolean(track && track.id
    && (track.fee === 0 || track.fee === 8) && !(track.status < 0) && track.noCopyrightRcmd == null);

const trackOf = track => {
    const album = track.album || track.al || {};
    const names = (track.artists || track.ar || [])
        .map(artist => (artist && typeof artist.name === 'string' ? artist.name.trim() : ''))
        .filter(Boolean);
    const coverUrl = artworkOf(album.picUrl);
    return {
        id: String(track.id),
        title: String(track.name ?? '').trim(),
        artists: names.map(name => ({ id: '', name, ref: false })),
        durationMs: Math.max(0, Math.round(Number(track.duration ?? track.dt ?? 0)) || 0),
        ...(coverUrl ? { coverUrl } : {}),
        ...(typeof album.name === 'string' && album.name ? { album: { id: '', name: album.name, ref: false } } : {}),
    };
};

const playlistOf = playlist => {
    const coverUrl = artworkOf(playlist.coverImgUrl || playlist.picUrl);
    const trackCount = Number(playlist.trackCount);
    return {
        id: String(playlist.id),
        name: String(playlist.name ?? ''),
        type: 'playlist',
        ...(coverUrl ? { coverUrl } : {}),
        ...(typeof playlist.description === 'string' ? { description: playlist.description.slice(0, 2400) } : {}),
        ...(Number.isSafeInteger(trackCount) ? { trackCount } : {}),
    };
};

const cache = new Map();
const cached = (key, load) => {
    const hit = cache.get(key);
    if (hit && hit.expires > Date.now()) return Promise.resolve(hit.value);
    return load().then(value => {
        if (cache.size >= 200) cache.delete(cache.keys().next().value);
        cache.set(key, { value, expires: Date.now() + 120_000 });
        return value;
    });
};

export function createSource(env) {
    const validId = value => {
        const id = String(value ?? '');
        if (!ID.test(id)) throw env.error('invalid-response', env.translate('transport'));
        return id;
    };

    const listTracks = id => cached(`list:${id}`, async () => {
        const data = await upstream(`playlist/detail?id=${id}`);
        const result = data.result;
        if (!result || !Array.isArray(result.tracks)) throw new Error('playlist unavailable');
        return { playlist: playlistOf(result), tracks: result.tracks.filter(isPublicTrack).map(trackOf) };
    });

    const getPlaylistTracks = async (id, limit = 50, offset = 0) => {
        const from = Number.isSafeInteger(offset) && offset > 0 ? offset : 0;
        const size = Math.max(1, Math.min(100, Number.isSafeInteger(limit) && limit > 0 ? limit : 50));
        let list;
        try {
            list = await listTracks(validId(id));
        } catch {
            throw env.error('network', env.translate('transport'));
        }
        const items = list.tracks.slice(from, from + size);
        const nextOffset = from + items.length;
        return { items, hasMore: nextOffset < list.tracks.length, total: list.tracks.length, nextOffset };
    };

    const searchSongs = async (query, limit, offset) => {
        const text = typeof query === 'string' ? query.trim().slice(0, 80) : '';
        const from = Number.isSafeInteger(offset) && offset > 0 ? offset : 0;
        const size = Math.max(1, Math.min(100, Number.isSafeInteger(limit) && limit > 0 ? limit : 30));
        const collection = /^ziyou-list:(\d{1,18})$/.exec(text);
        if (collection) return getPlaylistTracks(collection[1], size, from);
        if (!text) return { items: [], hasMore: false, nextOffset: from };
        try {
            return await cached(`search:${text}:${size}:${from}`, async () => {
                const data = await upstream(`search/get?s=${encodeURIComponent(text)}&type=1&limit=${size}&offset=${from}`);
                const result = data.result && typeof data.result === 'object' ? data.result : {};
                const raw = Array.isArray(result.songs) ? result.songs : [];
                const items = raw.filter(isPublicTrack).map(trackOf);
                const total = Number(result.songCount);
                const hasMore = raw.length > 0 && (Number.isFinite(total) ? from + raw.length < total : raw.length === size);
                const nextOffset = raw.length ? from + raw.length : from;
                return { items, hasMore, nextOffset, ...(Number.isFinite(total) ? { total } : {}) };
            });
        } catch {
            throw env.error('network', env.translate('transport'));
        }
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
                    try {
                        return (await listTracks(validId(id))).playlist ?? collection ?? null;
                    } catch {
                        return collection ?? null;
                    }
                },
            },
            'songs@1': {
                async getSong(id) {
                    const songId = validId(id);
                    try {
                        const track = await cached(`song:${songId}`, async () => {
                            const data = await upstream(`song/detail?ids=%5B${songId}%5D`);
                            const raw = Array.isArray(data.songs) ? data.songs[0] : undefined;
                            if (!raw) throw new Error('missing song');
                            return trackOf(raw);
                        });
                        return track;
                    } catch {
                        throw env.error('unavailable', env.translate('transport'));
                    }
                },
            },
            'playback.audio@1': {
                async getAudioSource(song) {
                    const songId = validId(song.id);
                    let raw;
                    try {
                        raw = await cached(`detail:${songId}`, async () => {
                            const data = await upstream(`song/detail?ids=%5B${songId}%5D`);
                            return Array.isArray(data.songs) ? data.songs[0] : null;
                        });
                    } catch {
                        throw env.error('network', env.translate('transport'));
                    }
                    if (!raw || !isPublicTrack(raw)) throw env.error('not-playable', env.translate('noAudio'));
                    return { url: `${HOST}/song/media/outer/url?id=${songId}.mp3`, quality: 'standard', fetchedAt: Date.now() };
                },
            },
            'lyrics@1': {
                async getLyrics(song) {
                    const songId = validId(song.id);
                    try {
                        const data = await cached(`lyrics:${songId}`, () => upstream(`song/lyric?id=${songId}&lv=1&tv=1`));
                        const rawLrc = data?.lrc?.lyric;
                        if (typeof rawLrc !== 'string' || !rawLrc.trim()) return null;
                        const translation = typeof data?.tlyric?.lyric === 'string' && data.tlyric.lyric.trim() ? data.tlyric.lyric : '';
                        return {
                            main: { format: 'lrc', text: rawLrc, ...(translation ? { translationText: translation } : {}) },
                            isPureMusic: data.pureMusic === true,
                        };
                    } catch {
                        return null;
                    }
                },
            },
        },
    };
}
