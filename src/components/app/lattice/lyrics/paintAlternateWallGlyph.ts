import { mixColors } from '../../../../utils/colorMix';
import type { WallLyricStyle } from '../../../../utils/lyrics/wallLyricStyles';
import type { LatticeLyricInput } from './types';
import type { composeWallLine } from './composeWallLine';

// One card, one playback clock. Scene painters share timing and type metrics, not placement.
export type AlternateWallStyle = Exclude<WallLyricStyle, 'spotlight' | 'rhythm'>;
type Layout = ReturnType<typeof composeWallLine>;
export type Cell = Layout['cells'][number];
export type Row = Layout['rows'][number];
export const unit = (n: number) => Math.min(1, Math.max(0, n));
export const ease = (n: number) => 1 - (1 - unit(n)) ** 3;
export const progress = (time: number, cell: Cell) => unit((time - cell.start) / Math.max(0.001, cell.end - cell.start));

const accents = { neon: '#ff439e', echo: '#84afff', ink: '#f35738', bounce: '#ffbd39' };

export function wallColors(style: AlternateWallStyle, theme: LatticeLyricInput['theme']) {
    const accent = mixColors(accents[style], theme.accentColor, 0.12);
    return {
        accent,
        text: mixColors(style === 'ink' ? '#fff1d4' : '#ffffff', theme.primaryColor, 0.09),
        shade: mixColors('#080614', theme.backgroundColor, 0.12),
        waiting: mixColors(accent, '#ffffff', 0.54),
    };
}

export type WallFrame = {
    ctx: CanvasRenderingContext2D;
    layout: Layout;
    colors: ReturnType<typeof wallColors>;
    width: number;
    height: number;
    density: number;
    time: number;
    age: number;
    duration: number;
    quiet: boolean;
    before?: string;
    after?: string;
    subtitle?: string;
};

// Gaps hold at the last sung edge. Seeking computes the same pose without replaying particles.
export function rowCursor({ layout: { cells }, time }: WallFrame, row: Row) {
    let i = row.start;
    while (i + 1 < row.end && time >= cells[i + 1].start) i++;
    const cell = cells[i];
    const p = progress(time, cell);
    return { i, p, x: cell.x + p * cell.advance, active: time >= cell.start && time < cell.end };
}

export function hint(frame: WallFrame, text: string | undefined, x: number, y: number,
    width: number, alpha: number, align: CanvasTextAlign = 'center') {
    if (!text) return;
    const { ctx, colors, layout, density } = frame;
    ctx.save();
    ctx.font = layout.hintFont;
    ctx.textAlign = align;
    ctx.fillStyle = colors.text;
    ctx.globalAlpha = alpha;
    ctx.shadowColor = colors.shade;
    ctx.shadowBlur = 5 * density;
    ctx.fillText(text, x, y, width);
    ctx.restore();
}

export function paintAlternateWallGlyph(frame: WallFrame, cell: Cell, p: number) {
    const { ctx, colors, density } = frame;
    ctx.shadowColor = colors.shade;
    ctx.shadowBlur = 4 * density;
    ctx.fillStyle = p > 0 ? (cell.color ?? colors.text) : colors.waiting;
    if (p === 0) ctx.globalAlpha *= 0.58;
    ctx.fillText(cell.char, 0, 0);
}
