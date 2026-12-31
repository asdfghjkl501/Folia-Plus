import type { SongResult } from '../types';
import { omni } from '../services/onlineMusic/omni';
import { likesGoToFolia } from './foliaHeart';

// src/utils/resolveSongLiked.ts
//
// The player panel and Electron controls share the Folia favorite state.
//
// Written down once because the player panel and the Electron remote bridge both need it and had
// grown identical copies inline - which is how the two surfaces would eventually disagree.

export const resolveSongLiked = (
    song: SongResult | null,
    isFoliaSongLiked: (song: SongResult) => boolean,
): boolean => {
    return Boolean(song && likesGoToFolia(song) && (isFoliaSongLiked(song) || omni.isSongLiked(song)));
};
