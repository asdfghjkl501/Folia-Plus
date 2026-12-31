import { buildLineGraphemeTimeline, splitLyricGraphemes } from '../../../../utils/lyrics/graphemeTiming';
import { resolveThemeFontWeight, resolveThemeFontStack, resolveThemeTranslationFontStack } from '../../../../utils/fontStacks';
import type { Line } from '../../../../types';
import type { LatticeLyricInput } from './types';
import { planInkLine } from './scenes/inkPlan';
import { buildWordColorRanges } from '../../../visualizer/wordColoring';

// Choose the break by measured width so the second row does not become a short tail.
function splitRhythmLine(advances: readonly number[], total: number) {
    let left = 0;
    let bestWidth = Infinity;
    let split = 1;
    for (let i = 1; i < advances.length; i++) {
        left += advances[i - 1];
        const widest = Math.max(left, total - left);
        if (widest < bestWidth) {
            bestWidth = widest;
            split = i;
        }
    }
    return split;
}

// Resolve theme colors once per layout, using UTF-16 offsets even for multi-unit glyphs.
export function composeWallLine(ctx: CanvasRenderingContext2D, input: LatticeLyricInput, line: Line,
    width: number, height: number, rhythm: boolean, nextStart?: number) {
    const vertical = input.wallStyle === 'ink' && /\p{Script=Han}/u.test(line.fullText) && !/[a-z]{2}/i.test(line.fullText);
    const family = input.wallStyle === 'ink' && !input.theme.fontFamily
        ? '"KaiTi", "Kaiti SC", ' + resolveThemeFontStack({ ...input.theme, fontStyle: 'serif' })
        : resolveThemeFontStack(input.theme);
    const scene = input.wallStyle && input.wallStyle !== 'spotlight' && input.wallStyle !== 'rhythm';
    const weight = scene ? resolveThemeFontWeight(input.theme, input.wallStyle === 'ink' ? 650 : 850) : rhythm ? 850 : 750;
    const clock = buildLineGraphemeTimeline(line);
    const glyphs = clock.length ? clock : (scene ? splitLyricGraphemes(line.fullText) : Array.from(line.fullText)).map(char => ({
        char, startTime: line.startTime, endTime: line.endTime,
    }));
    const ranges = buildWordColorRanges(glyphs.map(g => g.char).join(''), input.theme.wordColors, input.keywordColoringEnabled);
    let offset = 0;
    const colors = glyphs.map(({ char }) => {
        const color = ranges.find(range => range.startOffset <= offset && offset < range.endOffset)?.color;
        offset += char.length;
        return color;
    });
    const duration = Math.max(0.01, line.endTime - line.startTime);
    const uniform = glyphs.length > 1 && glyphs.every(g => g.startTime === glyphs[0].startTime);
    const marks = glyphs.map(({ char, startTime, endTime }, i) => ({
        char, color: colors[i], start: uniform ? line.startTime + duration * i / glyphs.length : startTime,
        end: uniform ? line.startTime + duration * (i + 1) / glyphs.length : endTime,
    }));
    const limit = width * (rhythm ? 0.83 : 0.91);
    const wrap = (size: number, fixedSplit?: number) => {
        const font = `${weight} ${size}px ${family}`;
        ctx.font = font;
        const advances = marks.map(mark => ctx.measureText(mark.char).width + size * (rhythm ? 0.055 : 0.018));
        const total = advances.reduce((sum, advance) => sum + advance, 0);
        const split = fixedSplit ?? (rhythm && total > limit && advances.length > 1 ? splitRhythmLine(advances, total) : -1);
        const rows = [{ start: 0, end: 0, width: 0 }];
        const cells = marks.map((mark, i) => {
            const advance = advances[i];
            let row = rows[rows.length - 1];
            if (rhythm ? i === split : row.width && row.width + advance > limit) {
                row = { start: i, end: i, width: 0 };
                rows.push(row);
            }
            const x = row.width;
            row.width += advance;
            row.end = i + 1;
            return { ...mark, x, advance };
        });
        return { cells, rows, size, font };
    };
    const base = Math.max(12, Math.min(height * 0.135, width * (rhythm ? 0.102 : 0.085), 76));
    let layout = wrap(base);
    if (rhythm) {
        // If even the balanced rows are too wide, size both down together.
        // Keep the split when remeasuring so long sentences stay on two rows.
        for (let attempt = 0; attempt < 3; attempt++) {
            const widest = Math.max(...layout.rows.map(row => row.width));
            if (widest <= limit) break;
            layout = wrap(layout.size * limit / widest * 0.98, layout.rows[1]?.start);
        }
    } else {
        while (layout.rows.length > 2 && layout.size > base * 0.64) layout = wrap(layout.size * 0.89);
    }
    const hintFont = `${scene ? resolveThemeFontWeight(input.theme, 600) : 600} ${Math.min(height * 0.073, width * 0.052)}px ${family}`;
    const subFont = `${scene ? resolveThemeFontWeight(input.subtitleTheme ?? input.theme, 500) : 500} ${layout.size * 0.48}px ${resolveThemeTranslationFontStack(input.subtitleTheme ?? input.theme)}`;
    const ink = input.wallStyle === 'ink'
        ? planInkLine(input.songKey, line, layout.cells, vertical, layout.rows[1]?.start, nextStart) : undefined;
    return { ...layout, hintFont, subFont, vertical, ink };
}
