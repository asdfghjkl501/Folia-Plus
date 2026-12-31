import { getChartCovers, subscribeChartCovers, refreshMobileCharts } from '../../core/collection/resource/mobileCharts.service';
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import type { LocalSong } from '../../../types';
import type { FoliaPlaylistSummary } from '../../../types/foliaPlaylist';
import { getFoliaPlaylist } from '../../../services/foliaPlaylist/foliaPlaylistService';
import { getFoliaEntryLocalSongId } from '../../../utils/foliaPlaylistEntries';
import { getLocalCoverAssetUrl } from '../../../services/localCoverAssetUrl';
import { isFoliaMobileSurface } from '../../../utils/appSurface';
import { getLocalCoverUrl } from '../../core/home/localHomeModel';

type Summary = FoliaPlaylistSummary;

function useChartCovers(active: boolean) {
    const covers = useSyncExternalStore(subscribeChartCovers, getChartCovers, getChartCovers);
    useEffect(() => {
        if (isFoliaMobileSurface && active && !document.hidden && !Object.keys(getChartCovers()).length) {
            void refreshMobileCharts();
        }
    }, [active]);
    return covers;
}

function useFirstCover(playlist: Summary | undefined, songs: readonly LocalSong[]) {
    const id = playlist?.entryCount ? playlist.id : undefined;
    const version = id ? id + ':' + playlist?.updatedAt + ':' + playlist?.entryCount : '';
    const [cover, setCover] = useState<{version:string; url?:string}>();
    useEffect(() => {
        if (!isFoliaMobileSurface || !id) return;
        let current = true;
        void getFoliaPlaylist(id).then(list => {
            if (!current) return;
            const entry = list?.entries[0];
            if (!entry) return setCover({version});
            const localId = getFoliaEntryLocalSongId(entry);
            const local = localId ? songs.find(song => song.id === localId) : undefined;
            const url = local ? getLocalCoverUrl([local], getLocalCoverAssetUrl) : entry.song.album?.coverUrl;
            setCover({version, url});
        }).catch(() => { if (current) setCover({version}); });
        return () => { current = false; };
    }, [id, version, songs]);
    return cover?.version === version ? cover.url : undefined;
}

export function useMobileHomePosters(
    playlists: readonly Summary[], songs: readonly LocalSong[], active: boolean,
) {
    const groups = useMemo(() => {
        const regular = playlists.filter(p => !p.isFavorite);
        const saved = regular.filter(p => p.origin && p.origin.collectionType !== 'album');
        const savedIds = new Set(saved.map(p => p.id));
        const own = regular.filter(p => !savedIds.has(p.id));
        return {
            favorite: playlists.find(p => p.isFavorite),
            saved: saved.find(p => p.entryCount > 0),
            mine: own.find(p => p.entryCount > 0),
            savedIds, ownIds: new Set(own.map(p => p.id)),
        };
    }, [playlists]);
    return {
        charts: useChartCovers(active),
        liked: useFirstCover(groups.favorite, songs),
        saved: useFirstCover(groups.saved, songs),
        mine: useFirstCover(groups.mine, songs),
        savedIds: groups.savedIds,
        ownIds: groups.ownIds,
    };
}
