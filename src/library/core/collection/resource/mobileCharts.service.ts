import { readOnlineTracksCache, resolveOnlineTracksCacheKey, writeOnlineTracksCache } from './onlineCollectionCache.service';
import type { SongResult } from '../../../../types';
import type { LibraryCollectionDescriptor } from '../collection.contract';
import type { CollectionResource } from '../../shared/resource.contract';
import { omni } from '../../../../services/onlineMusic/omni';
import { builtinSourcesSettled } from '../../../../services/onlineMusic/sourceReadiness';
import { isFoliaMobileSurface } from '../../../../utils/appSurface';
import { getPlaybackSongKey } from '../../../../utils/appPlaybackGuards';
import { createCollectionResourceState } from './collectionResourceState.service';
import { mobileChartDescriptors as descriptors } from './mobileChartCatalog';

export { mobileCharts } from './mobileChartCatalog';

export function mobileChartOf(collection: LibraryCollectionDescriptor) {
    if (!isFoliaMobileSurface || collection.source !== 'online' || collection.type !== 'playlist') return;
    return descriptors.find(chart => chart.providerId === collection.providerId && chart.id === String(collection.id));
}

type Chart = typeof descriptors[number];
type Covers = Record<string, string | undefined>;
type Entry = { tracks?: SongResult[]; error?: unknown; pending?: Promise<void>; listeners: Set<() => void> };
const entries = new Map<string, Entry>();
function entryFor(chart: Chart): Entry {
    const id = String(chart.id);
    let entry = entries.get(id);
    if (!entry) {
        entry = { listeners: new Set() };
        entries.set(id, entry);
    }
    return entry;
}

let covers: Covers = {};
const listeners = new Set<() => void>();
export const getChartCovers = () => covers;
export const subscribeChartCovers = (listener: () => void) => {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
};

function artwork(song: SongResult) {
    const item = song as { coverUrl?: string; album?: { coverUrl?: string; picUrl?: string }; al?: { picUrl?: string } };
    return item.coverUrl ?? item.album?.coverUrl ?? item.album?.picUrl ?? item.al?.picUrl;
}

// Publish only complete lists. A failed page must not replace a good chart with a partial one.
async function fetchChart(chart: Chart) {
    let offset = 0;
    const songs = new Map<string, SongResult>();
    for (;;) {
        const page = await omni.getCollectionTracks(chart, { offset, limit: 100 });
        for (const song of page.items) songs.set(getPlaybackSongKey(song), song);
        if (!page.hasMore) break;
        if (!Number.isSafeInteger(page.nextOffset) || page.nextOffset <= offset || !page.items.length) throw new Error('Incomplete chart');
        offset = page.nextOffset;
    }
    if (!songs.size) throw new Error('Empty chart');
    return [...songs.values()];
}

function refresh(chart: Chart) {
    const entry = entryFor(chart);
    if (entry.pending) return entry.pending;
    let fromCache = false;
    // The web build registers ziyou from the deployer's external web source once its module arrives;
    // waiting for the sources keeps the first read from failing just because it ran before that.
    entry.pending = builtinSourcesSettled().then(() => fetchChart(chart)).catch(async (error: unknown) => {
        if (entry.tracks) throw error;
        const saved = await readOnlineTracksCache(chart);
        if (!saved.tracks.length || saved.snapshotTime <= 0) throw error;
        fromCache = true;
        return saved.tracks;
    }).then(tracks => {
        entry.error = undefined;
        const id = String(chart.id);
        const cover = artwork(tracks[0]);
        const changed = !entry.tracks || JSON.stringify(entry.tracks) !== JSON.stringify(tracks);
        if (changed) {
            entry.tracks = tracks;
            if (!fromCache) {
                void writeOnlineTracksCache(resolveOnlineTracksCacheKey(chart), tracks, Date.now()).catch(() => {
                    // A quota or storage failure does not invalidate an in-memory ranking.
                });
            }
        }
        if (covers[id] !== cover) {
            covers = { ...covers, [id]: cover };
            listeners.forEach(listener => listener());
        }
        if (changed) entry.listeners.forEach(listener => listener());
    }, (error: unknown) => {
        if (entry.tracks) return;
        entry.error = error;
        entry.listeners.forEach(listener => listener());
    }).finally(() => { entry.pending = undefined; });
    return entry.pending;
}

export const refreshMobileCharts = () => Promise.all(descriptors.map(refresh));

export function startMobileCharts() {
    const update = () => { if (!document.hidden) void refreshMobileCharts(); };
    const restore = (event: PageTransitionEvent) => { if (event.persisted) update(); };
    const timer = window.setInterval(update, 10 * 60 * 1000);
    document.addEventListener('visibilitychange', update);
    window.addEventListener('pageshow', restore);
    update();
    return () => {
        window.clearInterval(timer);
        document.removeEventListener('visibilitychange', update);
        window.removeEventListener('pageshow', restore);
    };
}

// Read-only public charts share their snapshot with the home wall. Playback has its own queue.
export function createMobileChartResource(key: string, chart: Chart): CollectionResource {
    const entry = entryFor(chart);
    const state = createCollectionResourceState(key, 'online');
    const publish = () => {
        const tracks = entry.tracks;
        if (tracks && tracks !== state.get().tracks) {
            state.set({
                status: 'ready', tracks, error: null, tracksWhole: true,
                generation: state.get().generation + 1,
                detail: { id: chart.id, name: chart.name, type: 'playlist', trackCount: tracks.length, coverUrl: artwork(tracks[0]) },
            }, state.get().tracks.length ? 'background' : 'urgent');
        } else if (!tracks && entry.error) {
            state.set({ status: 'error', error: { kind: 'generic', message: entry.error instanceof Error ? entry.error.message : 'Failed to load chart', cause: entry.error } }, 'urgent');
        }
    };
    const pause = () => { entry.listeners.delete(publish); };
    const reload = () => {
        if (!entry.tracks) state.set({ status: 'loading', error: null }, 'urgent');
        void refresh(chart);
    };
    return {
        key, kind: 'online', getSnapshot: state.get, subscribe: state.subscribe,
        ensure: () => {
            if (entry.listeners.has(publish)) return;
            entry.listeners.add(publish);
            publish();
            reload();
        },
        reload, resumeSync: reload, canReuse: () => true, pause,
        dispose: () => { pause(); state.clear(); },
        removeTracks: async () => {}, removeAt: () => false, replaceTrackAt: () => false, replaceAll: () => Promise.resolve(false),
    };
}
