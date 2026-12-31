import { createVisualizerRng } from '../../../../visualizer/visualizerSeedHash';
import { segmentLyricWords } from '../../../../../utils/lyrics/wordSegmentation';
import type { Line } from '../../../../../types';

// Each timed line has one impact. A wrap changes where the glyphs sit within that wash.
interface InkCell { char: string; advance: number }
interface InkRun { first: number; end: number; span: number }
export interface InkDrop {
    runs: InkRun[];
    u: number;
    v: number;
    seed: number;
    fall: number;
    hit: number;
    clear: number;
    vertical: boolean;
}

// Keep whole words together when a horizontal lyric wraps within the wash.
function wordBreak(line: Line, cells: InkCell[], fallback: number) {
    const cuts = new Set(segmentLyricWords(line).filter(item => item.isWordLike).map(item => item.index));
    const half = cells.reduce((sum, c) => sum + c.advance, 0) / 2;
    let offset = 0, width = 0, best = Infinity, split = fallback;
    for (let i = 1; i < cells.length; i++) {
        offset += cells[i - 1].char.length;
        width += cells[i - 1].advance;
        if (!cuts.has(offset) || Math.abs(width - half) >= best) continue;
        best = Math.abs(width - half);
        split = i;
    }
    return split;
}

export function planInkLine(song: string, line: Line, cells: InkCell[], vertical: boolean, wrapAt?: number, nextStart?: number): InkDrop | undefined {
    if (!cells.length) return;
    const random = createVisualizerRng([song, line.startTime, line.fullText].join('|'));
    const fall = line.startTime;
    const clear = nextStart !== undefined && nextStart > fall ? Math.min(line.endTime, nextStart) : line.endTime;
    const duration = clear - fall;
    const split = vertical ? (cells.length > 7 ? Math.ceil(cells.length / 2) : 0)
        : wrapAt ? wordBreak(line, cells, wrapAt) : 0;
    const run = (first: number, end: number) => ({
        first, end, span: cells.slice(first, end).reduce((total, c) => total + c.advance, 0),
    });
    return {
        runs: split ? [run(0, split), run(split, cells.length)] : [run(0, cells.length)],
        u: random(), v: random(), seed: random() * Math.PI * 2, vertical, fall, clear,
        hit: fall + (duration < 0.28 ? 0 : Math.min(0.29, duration * 0.1)),
    };
}

export function inkGeometry(drop: InkDrop, width: number, height: number, fontSize: number) {
    const { runs, vertical, u, v } = drop;
    const paired = runs.length === 2;
    const count = Math.max(...runs.map(r => r.end - r.first));
    const span = Math.max(...runs.map(r => r.span), 1);
    const pitch = Math.min(height * 0.725 / count, height * 0.2, width * (paired ? 0.21 : 0.25));
    const size = vertical ? pitch * 0.9 : Math.min(fontSize, width * 0.77 * fontSize / span, height * 0.15);
    const gap = size * (vertical ? 1.31 : 1.28);
    const across = (size + (paired ? gap : 0)) / 2;
    const halfWidth = vertical ? across : span * size / fontSize / 2;
    const halfHeight = vertical ? pitch * count / 2 : across;
    const mx = Math.max(halfWidth + width * 0.065, width * 0.23);
    const my = Math.max(halfHeight + height * 0.055, height * 0.29);
    const x = mx + (width - mx * 2) * u;
    const y = my + (height - my * 2) * v;
    const aspect = vertical ? 0.73 : 0.58;
    // A single ellipse must cover the outer corners of both columns, even after a resize.
    const radius = Math.max(Math.hypot(halfWidth, halfHeight / aspect) + size * 0.055, Math.min(width, height) * 0.26);
    return { x, y, size, pitch, gap, radius, aspect };
}

const unit = (n: number) => Math.max(0, Math.min(n, 1));
const smooth = (n: number) => n * n * (3 - 2 * n);

// A finite wave train leaves a settled wash. Its footprint contracts before the next cue.
export function inkMoment(drop: InkDrop, time: number, quiet: boolean) {
    const { hit, fall, clear } = drop;
    if (time < fall || time >= clear) return null;
    const duration = clear - hit;
    if (quiet || duration < 0.16) {
        return { flight: 1, alpha: 1, wash: 1, pull: 0, ripple: 1, life: 0.45 };
    }
    if (time < hit) {
        return { flight: (time - fall) / (hit - fall), alpha: 0, wash: 0, pull: 0, ripple: 0, life: 0 };
    }
    const age = time - hit;
    const ripple = unit(age / Math.min(1.08, duration * 0.58));
    const spread = 1 - (1 - unit(ripple / 0.69)) ** 2;
    const remaining = unit((clear - time) / Math.min(0.68, duration * 0.21));
    const pull = 1 - smooth(remaining);
    const wash = spread * (1 - pull);
    // Keep the centre dark while the perimeter closes. Only the last bead fades.
    return { flight: 1, alpha: smooth(unit(remaining * 4)), wash, pull, ripple, life: unit(age / duration) };
}

export type InkSurface = ReturnType<typeof inkGeometry>;
export type InkMoment = NonNullable<ReturnType<typeof inkMoment>>;
