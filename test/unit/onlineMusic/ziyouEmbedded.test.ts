import { describe, expect, it, vi, afterEach } from 'vitest';
import { createSource, foliaWebSource, manifest } from '../../../public/folia-sources/ziyou/embedded.mjs';

const env = {
    web: { apiBase: 'https://music.163.com' },
    text: (key: string) => key,
    translate: (key: string) => key,
    error: (code: string, message: string) => Object.assign(new Error(message), { code }),
};
const source = () => createSource(env).capabilities;
const song = (id: number, fee = 8) => ({
    id, name: `曲目 ${id}`, fee, status: 0,
    artists: [{ name: '歌手' }], album: { name: '专辑', picUrl: 'http://p1.music.126.net/cover.jpg' },
    duration: 125000,
});

afterEach(() => vi.unstubAllGlobals());

describe('embedded Ziyou source (Android)', () => {
    it('declares the same external web source manifest as the web module', () => {
        expect(foliaWebSource).toBe(1);
        expect(manifest.id).toBe('ziyou');
        expect(source()['search@1'].access).toBe('anonymous');
    });

    it('maps upstream search rows and keeps the paging contract', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({
            code: 200,
            result: { songCount: 40, songs: [song(101), song(102, 1)] },
        })));
        const page = await source()['search@1'].searchSongs(' 晴天 ', 2, 0);
        expect(page).toMatchObject({ hasMore: true, nextOffset: 2, total: 40 });
        expect(page.items).toHaveLength(1);
        expect(page.items[0]).toMatchObject({
            id: '101', title: '曲目 101', durationMs: 125000,
            coverUrl: 'https://p1.music.126.net/cover.jpg',
            artists: [{ id: '', name: '歌手', ref: false }],
        });
        const url = (fetch as unknown as ReturnType<typeof vi.fn>).mock.calls[0][0] as string;
        expect(url).toContain('/api/search/get?');
        expect(url).toContain('s=%E6%99%B4%E5%A4%A9');
    });

    it('reads chart playlists with the same public-track filter', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({
            code: 200,
            result: { id: 3778678, name: '热歌榜', trackCount: 3, tracks: [song(201), song(202, 1), song(203)] },
        })));
        const page = await source()['search@1'].searchSongs('ziyou-list:3778678', 10, 0);
        expect(page).toMatchObject({ total: 2, hasMore: false, nextOffset: 2 });
        expect(page.items.map((item: { id: string }) => item.id)).toEqual(['201', '203']);
    });

    it('authorizes playback only for public tracks', async () => {
        const fetchMock = vi.fn()
            .mockResolvedValueOnce(Response.json({ code: 200, songs: [song(301)] }))
            .mockResolvedValueOnce(Response.json({ code: 200, songs: [song(302, 1)] }));
        vi.stubGlobal('fetch', fetchMock);
        const play = source()['playback.audio@1'].getAudioSource;
        await expect(play({ id: '301' })).resolves.toMatchObject({
            quality: 'standard', url: 'https://music.163.com/song/media/outer/url?id=301.mp3',
        });
        await expect(play({ id: '302' })).rejects.toMatchObject({ code: 'not-playable' });
    });

    it('returns lyric lines and rejects malformed song ids before any request', async () => {
        const fetchMock = vi.fn().mockResolvedValue(Response.json({ code: 200, lrc: { lyric: '[00:00.00]测试' } }));
        vi.stubGlobal('fetch', fetchMock);
        const lyrics = await source()['lyrics@1'].getLyrics({ id: '401' });
        expect(lyrics?.main.text).toBe('[00:00.00]测试');
        await expect(source()['songs@1'].getSong('../audio')).rejects.toMatchObject({ code: 'invalid-response' });
        expect(fetchMock).toHaveBeenCalledTimes(1);
    });
});
