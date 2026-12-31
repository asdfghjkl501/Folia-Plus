import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSource } from '../../../public/folia-sources/ziyou/web.mjs';

// Local fixture responses only. No provider or media network requests.
const source = () => createSource({
    web: { apiBase: 'http://127.0.0.1:4195/ziyou' },
    text: (key: string) => key,
    translate: (key: string) => key,
    error: (code: string, message: string) => Object.assign(new Error(message), { code }),
}).capabilities;
const track = { id: '1234', title: '自由音乐适配试音', artist: '本机测试源', duration: 24 };

afterEach(() => vi.unstubAllGlobals());

describe('mobile Ziyou transport', () => {
    it('preserves the provider paging offset and song IDs', async () => {
        const request = vi.fn().mockResolvedValue(Response.json({ items: [track], hasMore: true, nextOffset: 5, total: 8 }));
        vi.stubGlobal('fetch', request);
        const result = await source()['search@1'].searchSongs(' 试音 ', 2, 4);
        expect(result).toMatchObject({ total: 8, nextOffset: 5, hasMore: true, items: [{ id: '1234', durationMs: 24000 }] });
        const url = request.mock.calls[0][0] as URL;
        expect(url.pathname).toBe('/ziyou/search');
        expect(url.searchParams.get('q')).toBe('试音');
        expect(request.mock.calls[0][1]).toMatchObject({ credentials: 'omit', redirect: 'error' });
    });

    it('paginates the same four playlist IDs used by the desktop', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ musicList: [track, { ...track, id: '1235' }] })));
        const items = await source()['search@1'].searchSongs('ziyou-list:3778678', 1, 1);
        expect(items).toMatchObject({ items: [{ id: '1235' }], nextOffset: 2, total: 2, hasMore: false });
    });

    it('rejects non-authorized and unsafe playback URLs', async () => {
        const fetchMock = vi.fn()
            .mockResolvedValueOnce(Response.json({ url: '/clip.wav' }))
            .mockResolvedValueOnce(Response.json({ authorized: true, url: 'javascript:alert(1)' }))
            .mockResolvedValueOnce(Response.json({ authorized: true, url: '/clip.wav' }));
        vi.stubGlobal('fetch', fetchMock);
        const play = source()['playback.audio@1'].getAudioSource;
        await expect(play(track)).rejects.toMatchObject({ code: 'not-playable' });
        await expect(play(track)).rejects.toMatchObject({ code: 'not-playable' });
        await expect(play(track)).resolves.toMatchObject({ quality: 'standard', url: 'http://127.0.0.1:4195/clip.wav' });
    });

    it('rejects invalid song IDs before a request and leaves denied lyrics empty', async () => {
        const fetchMock = vi.fn().mockResolvedValue(Response.json({ rawLrc: '[00:00.00]授权试音' }));
        vi.stubGlobal('fetch', fetchMock);
        await expect(source()['songs@1'].getSong('../audio')).rejects.toMatchObject({ code: 'invalid-response' });
        expect(fetchMock).not.toHaveBeenCalled();
        await expect(source()['lyrics@1'].getLyrics(track)).resolves.toBeNull();
    });
});
