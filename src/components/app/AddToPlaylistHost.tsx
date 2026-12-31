import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useShallow } from 'zustand/react/shallow';
import type { SongResult, StatusMessage } from '../../types';
import type { FoliaPlaylistSummary } from '../../types/foliaPlaylist';
import PlaylistSelectionDialog, { type PlaylistSelectionDialogItem, type PlaylistSelectionSubject } from '../shared/PlaylistSelectionDialog';
import { getPlaybackSourceRef } from '../../utils/appPlaybackGuards';
import { likesGoToFolia } from '../../utils/foliaHeart';
import { omni } from '../../services/onlineMusic/omni';
import { getSongArtistLabel, getSongCoverUrl } from '../../services/onlineMusic/songMetadata';
import { selectDisplaySong, usePlaybackStore } from '../../stores/usePlaybackStore';
import { readLastFoliaPlaylistId, rememberLastFoliaPlaylistId, useAddToPlaylistStore } from '../../stores/useAddToPlaylistStore';
import { useFoliaPlaylistsStore } from '../../stores/useFoliaPlaylistsStore';
import { useScratchpadStore } from '../../stores/useScratchpadStore';
import { addPickedSongsToFoliaPlaylist, createFoliaPlaylistFromPickedSongs } from '../../services/foliaPlaylist/foliaPlaylistService';
import { getTrackSourceKey } from '../../services/foliaPlaylist/trackSourceState';
import { foliaPlaylistEntryKeyOf } from '../../library/core/collection/mutations/collectionMutationCapabilities';
import { describeFoliaAddResult } from '../folia-playlists/foliaAddResult';
import { dismissStatusMessage, setStatusMessage } from '../../stores/useStatusMessageStore';

// Save the current track or a selected group to a Folia playlist.
type AddToPlaylistHostProps = {
    isDaylight: boolean;
    isFoliaSongLiked: (song: SongResult | null) => boolean;
};

export const AddToPlaylistHost: React.FC<AddToPlaylistHostProps> = ({ isDaylight, isFoliaSongLiked }) => {
    const { t } = useTranslation();
    const shownSong = usePlaybackStore(selectDisplaySong);
    const foliaPlaylists = useFoliaPlaylistsStore(state => state.playlists);
    const { isOpen, requestedSongs, origin, close, setAvailability } = useAddToPlaylistStore(useShallow(state => ({
        isOpen: state.isOpen,
        requestedSongs: state.songs,
        origin: state.origin,
        close: state.close,
        setAvailability: state.setAvailability,
    })));
    const [askedSongs, setAskedSongs] = useState<SongResult[] | null>(null);
    const [lastFoliaPlaylistId, setLastFoliaPlaylistId] = useState<string | null>(null);
    const pickerSongs = requestedSongs ?? (shownSong ? [shownSong] : null);
    // Keep the original selection if playback advances while the dialog is open.
    if (isOpen && !askedSongs && pickerSongs) {
        setAskedSongs(pickerSongs);
        setLastFoliaPlaylistId(readLastFoliaPlaylistId());
    } else if (!isOpen && askedSongs) {
        setAskedSongs(null);
    }
    const targetSongs = useMemo(
        () => (isOpen ? askedSongs : null) ?? (shownSong ? [shownSong] : []),
        [askedSongs, isOpen, shownSong],
    );
    const canSave = targetSongs.length > 0 && targetSongs.every(likesGoToFolia);
    const canSaveShownSong = likesGoToFolia(shownSong);

    const availablePlaylists = useMemo<PlaylistSelectionDialogItem[]>(() => {
        const allInFavorites = targetSongs.length > 0 && targetSongs.every(isFoliaSongLiked);
        const favorites = foliaPlaylists.filter(playlist => playlist.isFavorite);
        const others = foliaPlaylists.filter(playlist => !playlist.isFavorite);
        return [...favorites, ...others].map(playlist => ({
            id: playlist.id,
            name: playlist.isFavorite ? t('localMusic.favoritePlaylist') : playlist.name,
            description: [playlist.entryCount, t('playlist.tracks')].join(' '),
            coverUrl: playlist.coverUrl,
            kind: playlist.isFavorite ? 'liked' : undefined,
            note: playlist.isFavorite && allInFavorites ? t('playlist.alreadyLiked') : undefined,
            recent: !playlist.isFavorite && playlist.id === lastFoliaPlaylistId,
        }));
    }, [foliaPlaylists, isFoliaSongLiked, lastFoliaPlaylistId, t, targetSongs]);

    const subject = useMemo<PlaylistSelectionSubject | undefined>(() => {
        const song = targetSongs[0];
        if (!song) return undefined;
        const sourceRef = getPlaybackSourceRef(song);
        const sourceLabel = sourceRef.kind === 'online' ? omni.getProviderLabel(sourceRef.providerId)
            : t(sourceRef.kind === 'navidrome' ? 'navidrome.title' : 'scratchpad.sourceLocal');
        const mixedSources = new Set(targetSongs.map(getTrackSourceKey)).size > 1;
        const coverUrls = targetSongs.slice(0, 3).map(item => getSongCoverUrl(item) ?? '').filter(Boolean);
        if (targetSongs.length === 1) {
            return { title: song.name, subtitle: [getSongArtistLabel(song), sourceLabel].filter(Boolean).join(' · '), coverUrls };
        }
        return {
            title: t('playlist.songsToSave', { count: targetSongs.length }),
            subtitle: [targetSongs.slice(0, 3).map(item => item.name).join(' / '), mixedSources ? '' : sourceLabel].filter(Boolean).join(' · '),
            coverUrls,
        };
    }, [t, targetSongs]);

    useEffect(() => {
        if (isOpen && !canSave) close();
    }, [close, canSave, isOpen]);

    useEffect(() => {
        setAvailability({ isApplicable: canSaveShownSong, canAdd: canSaveShownSong });
    }, [canSaveShownSong, setAvailability]);

    const reportFoliaResult = (playlist: FoliaPlaylistSummary, result: Parameters<typeof describeFoliaAddResult>[0]) => {
        rememberLastFoliaPlaylistId(playlist.id);
        const message = describeFoliaAddResult(result, playlist.isFavorite ? t('localMusic.favoritePlaylist') : playlist.name, t);
        const batchKeys = new Set(targetSongs.map(foliaPlaylistEntryKeyOf));
        const notebook = useScratchpadStore.getState().entries;
        // Offer to clear the notebook only after the whole notebook was copied successfully.
        const offerClear = origin === 'scratchpad' && message.type !== 'error' && result.rejected === 0
            && notebook.length > 0 && notebook.every(entry => batchKeys.has(foliaPlaylistEntryKeyOf(entry.song)));
        const toast: StatusMessage = {
            ...message,
            ...(offerClear ? {
                actionLabel: t('foliaPlaylist.clearScratchpad'),
                onAction: () => {
                    useScratchpadStore.getState().clear();
                    dismissStatusMessage(toast);
                },
                durationMs: 8000,
            } : {}),
        };
        setStatusMessage(toast);
    };

    const reportFailure = (error: unknown) => {
        console.warn('[AddToPlaylist] add failed', { count: targetSongs.length }, error);
        setStatusMessage({ type: 'error', text: t('status.playlistUpdateFailed') });
    };

    return (
        <div className="pointer-events-auto">
            <PlaylistSelectionDialog
                isOpen={isOpen}
                onClose={close}
                isDaylight={isDaylight}
                title={t('playlist.saveToPlaylist')}
                subject={subject}
                playlists={availablePlaylists}
                onSelect={async playlistId => {
                    if (!canSave) return;
                    try {
                        const { playlist, result } = await addPickedSongsToFoliaPlaylist(String(playlistId), targetSongs);
                        if (!playlist) throw new Error('Selected playlist is unavailable');
                        reportFoliaResult(playlist, result);
                    } catch (error) {
                        reportFailure(error);
                    }
                }}
                onCreateNamed={async name => {
                    if (!canSave) return;
                    try {
                        const { playlist, result } = await createFoliaPlaylistFromPickedSongs(name, targetSongs);
                        reportFoliaResult(playlist, result);
                    } catch (error) {
                        reportFailure(error);
                    }
                }}
            />
        </div>
    );
};

export default AddToPlaylistHost;
