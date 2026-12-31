import { Heart, Star } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { SongResult } from '../../../types';
import { canOpenPlaylistPickerFor, openAddSongsToPlaylist } from '../../../stores/useAddToPlaylistStore';
import { useLatticePlaybackActions } from './LatticePlaybackProvider';

export default function LatticeQuickActions({ song }: { song: SongResult }) {
    const { t } = useTranslation();
    const { isLiked, likeDisabled, onLike } = useLatticePlaybackActions();
    const label = t(isLiked ? 'localMusic.unlike' : 'options.playerControlSlotAction_like');
    const saveLabel = t('playlist.saveToPlaylist');

    return (
        <div className="lattice-quick lattice-quick-like">
            <button
                type="button"
                className="lattice-quick-button"
                data-lattice-action="like"
                aria-label={label}
                title={label}
                aria-pressed={isLiked}
                disabled={likeDisabled}
                onClick={event => {
                    event.stopPropagation();
                    onLike();
                }}
            >
                <Heart aria-hidden fill={isLiked ? 'currentColor' : 'none'} />
            </button>
            {canOpenPlaylistPickerFor(song) && (
                <button
                    type="button"
                    className="lattice-quick-button"
                    data-lattice-action="save-to-playlist"
                    aria-label={saveLabel}
                    title={saveLabel}
                    onClick={event => {
                        event.stopPropagation();
                        openAddSongsToPlaylist([song]);
                    }}
                >
                    <Star aria-hidden />
                </button>
            )}
        </div>
    );
}
