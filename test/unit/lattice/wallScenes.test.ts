import { describe, expect, it } from 'vitest';
import { motionValue } from 'framer-motion';
import { DEFAULT_THEME } from '../../../src/services/baseThemes';
import { composeWallLine } from '../../../src/components/app/lattice/lyrics/composeWallLine';
import { progress, rowCursor, wallColors, type WallFrame } from '../../../src/components/app/lattice/lyrics/paintAlternateWallGlyph';
import { paintWallScene } from '../../../src/components/app/lattice/lyrics/scenes/paintWallScene';
import { inkGeometry, inkMoment, planInkLine } from '../../../src/components/app/lattice/lyrics/scenes/inkPlan';
import { ballHop } from '../../../src/components/app/lattice/lyrics/scenes/bounce';

// Compare actual draw calls at fixed song times, independently of the animation scheduler.
function frame(text: string, style: 'ink' | 'neon' | 'echo' | 'bounce', time: number, quiet = false) {
    const calls: unknown[][] = [];
    const ctx = new Proxy({
        measureText: () => ({ width: 42 }),
        createLinearGradient: () => ({ addColorStop() {} }),
        createRadialGradient: () => ({ addColorStop() {} }),
    }, {
        get: (target, key) => Reflect.get(target, key) ?? ((...args: unknown[]) => calls.push([key, ...args])),
    }) as unknown as CanvasRenderingContext2D;
    const line = { fullText: text, words: [], startTime: 0, endTime: 6 };
    const layout = composeWallLine(ctx, {
        songKey: 'local', lines: [line], currentLineIndex: 0, currentTime: motionValue(time), wallStyle: style,
        theme: { ...DEFAULT_THEME, fontWeight: 720 }, keywordColoringEnabled: true, reducedMotion: quiet, fontsEpoch: 0,
    }, line, 520, 364, true);
    const data: WallFrame = { ctx, layout, colors: wallColors(style, DEFAULT_THEME), width: 520, height: 364, density: 1,
        time, age: time, duration: 6, quiet, before: '云开', after: '月升', subtitle: '海面有光' };
    paintWallScene(style, data);
    return { calls, data };
}

describe('Lattice poster scenes', () => {
    it('keeps a single repeatable landing for short lines and ordered double columns', () => {
        const single = frame('水面微光', 'ink', 1).data.layout.ink!;
        const different = frame('明月清风', 'ink', 1).data.layout.ink!;
        expect(single.runs).toHaveLength(1);
        expect(single.u).not.toBe(different.u);
        const { data: { layout }, calls } = frame('星星，海风吹过海岸边。', 'ink', 2);
        expect(layout.vertical).toBe(true);
        expect(layout.cells.map(cell => cell.char).join('')).toBe('星星，海风吹过海岸边。');
        expect(layout.font).toMatch(/^720 /);
        const drop = layout.ink!;
        expect(drop.runs).toHaveLength(2);
        expect(drop.runs[0].end).toBe(drop.runs[1].first);
        expect(drop.runs[1].end).toBe(layout.cells.length);
        const places = calls.filter(call => call[0] === 'translate');
        expect(places[0]).toEqual(places[1]);
        expect(Number(places[2][1])).toBeGreaterThan(Number(places[2 + drop.runs[1].first][1]));
        for (const [w, h] of [[700, 500], [310, 430], [236, 110], [410, 220]]) {
            for (const cue of [single, drop]) {
                const { x, y, pitch, gap, size } = inkGeometry(cue, w, h, layout.size);
                const half = Math.max(...cue.runs.map(run => run.end - run.first)) * pitch * 0.5;
                expect(Math.min(x, w - x)).toBeGreaterThan((size + (cue.runs.length - 1) * gap) / 2);
                expect(Math.min(y, h - y)).toBeGreaterThan(half);
            }
        }
    });
    it('keeps horizontal words and spaces together over one pool', () => {
        const mixed = frame('Go  go，Go 🌙', 'ink', 1).data.layout;
        expect(mixed.vertical).toBe(false);
        expect(mixed.cells.map(cell => cell.char).join('')).toBe('Go  go，Go 🌙');
        const english = frame('In the morning sky', 'ink', 3).data.layout;
        const phrases = english.ink!.runs.map(run => english.cells.slice(run.first, run.end).map(c => c.char).join(''));
        expect(phrases).toHaveLength(2);
        expect(phrases.some(phrase => phrase.includes('morning'))).toBe(true);
        expect(phrases.join('')).toBe('In the morning sky');
    });
    it.each(['星河入梦', '群星越过山岗洒在海面上', 'In the morning sky'])('has one flight and one finite ripple for %s', text => {
        const at = (t: number) => frame(text, 'ink', t).calls;
        const strokes = (t: number) => at(t).filter(call => call[0] === 'stroke').length;
        expect(strokes(0.2)).toBe(1);
        expect(at(0.2).some(call => call[0] === 'fillText')).toBe(false);
        expect(strokes(0.65)).toBeGreaterThan(1);
        for (const t of [1.41, 2.5, 3, 3.5, 4, 5, 5.7]) {
            expect(strokes(t)).toBe(0);
            expect(at(t).some(call => call[0] === 'bezierCurveTo')).toBe(false);
        }
        const quiet = frame(text, 'ink', 0.65, true).calls;
        expect(quiet.some(call => call[0] === 'stroke')).toBe(false);
    });
    it('reveals, holds and then gathers the type and wash onto the original impact', () => {
        const line = '星河入梦';
        const draw = (t: number) => frame(line, 'ink', t).calls;
        const letters = (t: number) => new Set(draw(t).filter(c => c[0] === 'fillText' && line.includes(String(c[1]))).map(c => c[1]));
        expect(letters(-1).size).toBe(0);
        expect(letters(0.36).size).toBeGreaterThan(0);
        expect(letters(0.36).size).toBeLessThan(4);
        expect(letters(1.5).size).toBe(4);
        expect(letters(5.3).size).toBe(4);
        expect(letters(5.78).size).toBeLessThan(4);
        expect(letters(5.88).size).toBe(0);
        expect(letters(6).size).toBe(0);
        const scales = (t: number) => draw(t).filter(call => call[0] === 'scale').map(call => Number(call[1]));
        const radius = [2, 5.3, 5.5, 5.7, 5.9].map(t => scales(t)[0]);
        expect(radius[0]).toBe(radius[1]);
        for (let i = 2; i < radius.length; i++) expect(radius[i]).toBeLessThan(radius[i - 1]);
        expect(radius[4]).toBeGreaterThan(0);
        expect(radius[4]).toBeLessThan(radius[0] * 0.1);
        expect(scales(5.62)[1]).toBeLessThan(scales(5.3)[1]);
        const centre = (t: number) => draw(t).find(c => c[0] === 'translate');
        expect(centre(5.7)).toEqual(centre(1.1));
        expect(centre(6)).toBeUndefined();
    });
    it('finishes by the next cue and preserves very short lines', () => {
        const plan = planInkLine('track', { fullText: '江', words: [], startTime: 6, endTime: 9 },
            [{ char: '江', advance: 42 }], true, undefined, 6.09)!;
        expect(inkMoment(plan, 6.04, false)?.wash).toBe(1);
        expect(inkMoment(plan, 6.09, false)).toBeNull();
        expect(inkMoment(plan, 6.09, true)).toBeNull();
        const tiny = planInkLine('track', { fullText: '一二三四五六七八', words: [], startTime: 0, endTime: 0.09 },
            Array.from('一二三四五六七八', char => ({ char, advance: 16 })), true)!;
        expect(inkMoment(tiny, 0.01, false)?.wash).toBe(1);
    });
    it('lands on the next centre and holds the last edge during a gap', () => {
        expect(ballHop(20, 80, 0, 50)).toEqual({ x: 20, lift: 0 });
        expect(ballHop(20, 80, 1, 50)).toEqual({ x: 80, lift: 0 });
        expect(ballHop(20, 80, 0.5, 50).lift).toBeGreaterThan(20);
        const { data } = frame('晚风', 'bounce', 2);
        const [first, last] = data.layout.cells;
        first.end = 1; last.start = 3;
        expect(progress(2, first)).toBe(1);
        expect(rowCursor(data, data.layout.rows[0])).toMatchObject({ i: 0, p: 1, active: false });
        data.time = 3;
        expect(rowCursor(data, data.layout.rows[0])).toMatchObject({ i: 1, p: 0, active: true });
    });
    it.each(['neon', 'echo', 'ink', 'bounce'] as const)('%s follows seeks, respects quiet mode and draws the subtitle', style => {
        const draw = (t: number, quiet = false) => frame('落日映晚风', style, t, quiet).calls;
        const first = draw(0.69);
        expect(draw(1.81)).not.toEqual(first);
        expect(draw(0.69)).toEqual(first);
        expect(draw(1.45, true)).toEqual(draw(1.81, true));
        expect(first.filter(call => call[0] === 'save').length).toBe(first.filter(call => call[0] === 'restore').length);
        expect(first.some(call => call[1] === '海面有光')).toBe(true);
        expect(first.flat().every(v => typeof v !== 'number' || Number.isFinite(v))).toBe(true);
    });
});
