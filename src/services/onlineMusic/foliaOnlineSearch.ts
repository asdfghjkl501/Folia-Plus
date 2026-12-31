import type { UnifiedSong } from '../../types';
import type { OmniCollection, OmniSearchKind, ProviderPage } from '../../types/onlineMusic';
import { participants } from './crossSource';
import { omni } from './omni';

export const FOLIA_ONLINE_SEARCH = 'folia-online';
export type FoliaSearchCursor = ReadonlyMap<string, number>;

const readySources = (kind: OmniSearchKind) =>
    participants('search').ready.filter(source => omni.getProviderSearchKinds(source).includes(kind));

export function getFoliaOnlineSearchKinds(): OmniSearchKind[] {
    return ['song', ...(['album', 'playlist'] as const).filter(kind => readySources(kind).length > 0)];
}

export async function searchFoliaOnline(query: string, kind: OmniSearchKind, limit: number, offset: number, cursor?: FoliaSearchCursor) {
    const sources = readySources(kind).filter(source => !cursor || cursor.has(source));
    const pageSize = Math.min(15, Math.max(2, Math.ceil(limit / Math.max(1, sources.length))));
    const requests = await Promise.allSettled(sources.map(async source => {
        const previous = cursor?.get(source) ?? 0;
        const input = { limit: pageSize, offset: previous };
        const page: ProviderPage<UnifiedSong | OmniCollection> = kind === 'song'
            ? await omni.searchProviderSongs(source, query, input)
            : await omni.searchProviderCollections(source, kind, query, input);
        return { source, previous, page };
    }));
    const pages = requests.flatMap(result => result.status === 'fulfilled' ? [result.value] : []);
    if (requests.length > 0 && pages.length === 0) throw new Error('在线曲库暂时无法搜索');

    const providerOffsets = new Map<string, number>();
    for (const {source, previous, page} of pages) {
        if (page.hasMore && page.nextOffset > previous) providerOffsets.set(source, page.nextOffset);
    }
    const items: (UnifiedSong | OmniCollection)[] = [];
    const maxItems = Math.max(0, ...pages.map(result => result.page.items.length));
    for (let index = 0; index < maxItems; index++) {
        for (const {page} of pages) {
            if (index < page.items.length) items.push(page.items[index]);
        }
    }
    return {
        results: kind === 'song' ? items as UnifiedSong[] : [],
        collections: kind === 'song' ? [] : items as OmniCollection[],
        hasMore: providerOffsets.size > 0,
        // The main search store uses a monotonic offset; each provider has its own actual cursor.
        nextOffset: offset + items.length,
        providerOffsets,
    };
}
