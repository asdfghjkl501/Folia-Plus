import { beforeEach, describe, expect, it, vi } from 'vitest';
import { searchFoliaOnline } from '../../../src/services/onlineMusic/foliaOnlineSearch';

const probes = vi.hoisted(() => ({ songs: vi.fn(), kinds: vi.fn(), ready: vi.fn() }));
vi.mock('../../../src/services/onlineMusic/crossSource', () => ({
    participants: () => ({ ready: probes.ready() }),
}));
vi.mock('../../../src/services/onlineMusic/omni', () => ({
    omni: { searchProviderSongs: probes.songs, getProviderSearchKinds: probes.kinds },
}));

describe('Folia online search', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        probes.ready.mockReturnValue(['a', 'b']);
        probes.kinds.mockReturnValue(['song']);
    });
    it('interleaves results and follows each provider cursor', async () => {
        probes.songs.mockImplementation(async (source, _query, { offset }) => ({
            items: [{ id: `${source}-${offset}` }, { id: `${source}-${offset}-second` }],
            hasMore: offset === 0,
            nextOffset: offset + (source === 'a' ? 17 : 28),
        }));
        const first = await searchFoliaOnline('test', 'song', 30, 0);
        expect(first.results.map(row => row.id)).toEqual(['a-0', 'b-0', 'a-0-second', 'b-0-second']);
        expect(first.hasMore).toBe(true);
        probes.songs.mockClear();
        const next = await searchFoliaOnline('test', 'song', 30, first.nextOffset, first.providerOffsets);
        expect(probes.songs.mock.calls.map(([id, _query, page]) => [id, page.offset])).toEqual([['a', 17], ['b', 28]]);
        expect(next.results.map(row => row.id)).toEqual(['a-17', 'b-28', 'a-17-second', 'b-28-second']);
        expect(next.hasMore).toBe(false);
    });
    it('preserves other results when one source fails', async () => {
        probes.songs.mockImplementation(async source => {
            if (source === 'a') throw new Error('offline');
            return { items: [{ id:'b-1' }], hasMore:false, nextOffset:1 };
        });
        const page = await searchFoliaOnline('test', 'song', 30, 0);
        expect(page.results.map(row => row.id)).toEqual(['b-1']);
    });
    it('does not ask disabled providers when loading another page', async () => {
        probes.ready.mockReturnValue(['b']);
        probes.songs.mockResolvedValue({ items: [], hasMore:false, nextOffset:0 });
        await searchFoliaOnline('test', 'song', 30, 2, new Map([['a',5],['b',9]]));
        expect(probes.songs.mock.calls.map(([id, _query, page]) => [id, page.offset])).toEqual([['b',9]]);
    });
});
