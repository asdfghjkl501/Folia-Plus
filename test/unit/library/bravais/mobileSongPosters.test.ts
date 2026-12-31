import { posterBands, queueStart } from '@/components/mobile/posterPacking';
import { describe, expect, it } from 'vitest';
import { uniqueSongs } from '@/components/mobile/SongPosters';

describe('mobile song posters', () => {
    it('only collapses repeat occurrences of the same song, keeping the original rank order', () => {
        const first = { key: 'one', cover: 'same.jpg' };
        const second = { key: 'two', cover: 'same.jpg' };
        const source = [first, second, { ...first, cover: 'other.jpg' }];
        expect(uniqueSongs(source, song => song.key)).toEqual([first, second]);
        expect(source).toHaveLength(3);
    });

    it('keeps every entry of a long queue including the last incomplete row', () => {
        const songs = Array.from({ length: 207 }, (_, i) => String(i));
        expect(uniqueSongs(songs, key => key)).toEqual(songs);
    });
});

describe('poster row packing', () => {
    it.each([3, 5, 6] as const)('fills the full width for %i columns', columns => {
        for (let n = 1; n <= 207; n++) {
            const bands = posterBands(n, columns);
            expect(bands.reduce((total, band) => total + band.count, 0)).toBe(n);
            expect(bands.every(({ columns: width, count, large }) =>
                large < 0 ? count === width : count + 3 === width * 2 && large < count
            )).toBe(true);
            if (n > 1) expect(bands.every(band => band.count > 1)).toBe(true);
        }
    });
});

it('keeps the selected song in the focus group without short leftover strips', () => {
    for (let count = 1; count <= 80; count++) {
        for (let i = 0; i < count; i++) {
            const first = queueStart(i, count);
            const last = Math.min(first + 5, count);
            expect(first <= i && i < last).toBe(true);
            if (count >= 8) {
                expect(first === 0 || first >= 3).toBe(true);
                expect(last === count || count - last >= 3).toBe(true);
            }
        }
    }
});
