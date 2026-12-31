import type { UnifiedSong } from '../../types';
import { omni } from '../../services/onlineMusic/omni';
import { getProviderSongMetadata } from '../../services/onlineMusic/songMetadata';

export type Entry = { song: UnifiedSong; provider: string; title: string; artist: string; cover: string; seconds: number };
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
const normalize = (song: UnifiedSong, provider: string): Entry => {
    const meta = getProviderSongMetadata(song, provider);
    return { song, provider, title: song.name, artist: meta.artists.map(a => a.name).join(' / '),
        cover: meta.coverUrl || '', seconds: Math.round(meta.durationMs / 1000) };
};

export async function find(provider: string, query: string, limit = 18, offset = 0) {
    const page = await omni.searchProviderSongs(provider, query, { limit, offset });
    return page.items.map(item => normalize(item, provider));
}
export async function freeList() {
    const keys = ['茉莉花', '送别', '小星星', '春江花月夜', '月光曲', '天空之城', '梁祝', '紫竹调'];
    const lists: Entry[][] = [];
    for (let i = 0; i < 22; i++) {
        if (omni.getProviderSearchKinds('bodian').length) break;
        await sleep(250);
    }
    for (let i = 0; i < keys.length; i += 4) {
        const batch = await Promise.all(keys.slice(i, i + 4).map(q => find('bodian', q, 12).catch(() => [])));
        lists.push(...batch);
    }
    const all = [0,1,2].flatMap(i => lists.map(ls => ls[i]).filter(Boolean));
    if (!all.length) return find('ziyou', 'ziyou-list:3778678', 24);
    return [...new Map(all.map(t => [t.song.id, t])).values()];
}
export async function search(query: string) {
    const sources = ['bodian','ziyou'];
    const sets = await Promise.all(sources.map(id => find(id, query, 30).catch(() => [])));
    return sets.flat();
}
const key = (v: string) => v.toLowerCase().replace(/[\s_·、.,，/()-]/g,'');
export async function match(t: Entry) {
    if (t.provider !== 'ziyou' || !t.artist || !t.title) return null;
    const options = await find('bodian', t.title + ' ' + t.artist.split(' / ')[0], 12).catch(() => []);
    return options.find(v => key(v.title) === key(t.title) && key(v.artist) === key(t.artist)
        && v.seconds && t.seconds && Math.abs(v.seconds-t.seconds) <= 4);
}
