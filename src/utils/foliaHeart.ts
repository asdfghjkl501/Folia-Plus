import type { SongResult } from '../types';
import { getPlaybackSourceRef } from './appPlaybackGuards';

// Tracks from the library use Folia's own favorite playlist.
export const likesGoToFolia = (song: SongResult | null | undefined): boolean => {
    if (!song) return false;
    const { kind } = getPlaybackSourceRef(song);
    return kind === 'local' || kind === 'online' || kind === 'navidrome';
};
