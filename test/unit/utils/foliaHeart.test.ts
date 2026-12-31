import { describe, expect, it } from 'vitest';
import type { SongResult } from '@/types';
import { likesGoToFolia } from '@/utils/foliaHeart';
import { resolveLikeAvailability } from '@/utils/playerLikeAvailability';
import { resolveSongLiked } from '@/utils/resolveSongLiked';

// Exercise the same favorite routing for online, local and Navidrome tracks.
const online = (providerId: string) => ({ id: 7, name: 'O', sourceRef: { kind: 'online', providerId, mediaId: '7' } } as SongResult);
const local = { id: 1, name: 'L', isLocal: true, sourceRef: { kind: 'local', mediaId: 'l1' } } as unknown as SongResult;
const navidrome = { id: 'n1', name: 'N', isNavidrome: true, sourceRef: { kind: 'navidrome', mediaId: 'n1' } } as unknown as SongResult;

describe('Folia favorites', () => {
    it.each([local, navidrome, online('account-source'), online('unregistered-source')])('accepts $name', song => {
        expect(likesGoToFolia(song)).toBe(true);
        expect(resolveLikeAvailability(song, false, false).disabled).toBe(false);
        expect(resolveSongLiked(song, savedSong => savedSong === song)).toBe(true);
    });

    it('requires a track controlled by the player', () => {
        expect(likesGoToFolia(null)).toBe(false);
        expect(resolveLikeAvailability(online('source'), false, true).disabled).toBe(true);
    });
});
