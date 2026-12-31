import { describe, expect, it } from 'vitest';
import { composeWallLine } from '@/components/app/lattice/lyrics/composeWallLine';
import type { LatticeLyricInput } from '@/components/app/lattice/lyrics/types';
import type { Line } from '@/types';

// The queue styles share keyword ranges, but only the enabled setting applies them.
describe('queue lyric styles', () => {
    it.each([true, false])('uses theme colors with rhythm=%s', rhythm => {
        const ctx = { measureText: () => ({ width: 16 }) } as unknown as CanvasRenderingContext2D;
        const line = { fullText: '海风吹来', words: [], startTime: 0, endTime: 4 } as unknown as Line;
        const layout = (keywordColoringEnabled: boolean) => composeWallLine(ctx, {
            theme: { wordColors: [{ word: '海风', color: '#ff00ff' }] }, keywordColoringEnabled,
        } as unknown as LatticeLyricInput, line, 500, 350, rhythm);
        expect(layout(true).cells.map(cell => cell.color)).toEqual(['#ff00ff', '#ff00ff', undefined, undefined]);
        expect(layout(false).cells.every(cell => !cell.color)).toBe(true);
    });
});
