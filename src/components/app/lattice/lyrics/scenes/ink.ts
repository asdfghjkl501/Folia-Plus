import { mixColors } from '../../../../../utils/colorMix';
import { progress, unit, type WallFrame } from '../paintAlternateWallGlyph';
import { inkGeometry, inkMoment, type InkDrop, type InkMoment, type InkSurface } from './inkPlan';
import { fallingInk, inkRipples, softenWaterEdges } from './inkWater';
import { paintWash } from './inkWash';

// Lay out both runs relative to the same impact. The returning edge collects outer letters first.
function reveal(f: WallFrame, drop: InkDrop, surface: InkSurface, moment: InkMoment) {
    const { ctx, density, colors, layout: { cells, size }, quiet, time } = f;
    const { x, y, pitch, gap, radius, aspect, size: fontSize } = surface;
    const { alpha, wash, pull } = moment;
    const scale = fontSize / size;
    const reach = wash * radius;
    const glow = mixColors(colors.text, '#ffcd84', 0.65);
    ctx.save();
    ctx.translate(x, y);
    if (wash < 1 && pull === 0) {
        ctx.beginPath();
        ctx.ellipse(0, 0, reach, reach * aspect, 0, 0, Math.PI * 2);
        ctx.clip();
    }
    // On exit, taper whole letters before the final bead closes over the centre.
    const gather = 1 - pull * 0.56;
    const legibility = pull > 0 ? unit((wash - 0.105) * 4.5) : 1;
    for (let r = 0; r < drop.runs.length; r++) {
        const run = drop.runs[r];
        const cross = (r - (drop.runs.length - 1) / 2) * gap;
        let offset = -run.span * scale / 2;
        for (let i = run.first; i < run.end; i++) {
            const cell = cells[i], advance = cell.advance * scale;
            const dx = drop.vertical ? -cross : offset + advance / 2;
            const dy = drop.vertical ? (i - (run.first + run.end - 1) / 2) * pitch : cross;
            offset += advance;
            const distance = Math.hypot(dx, dy / aspect) * gather;
            const edge = legibility * unit((reach - distance) / (fontSize * gather) + 0.48 - pull * 0.5);
            if (!edge) continue;
            const p = progress(time, cell);
            const live = quiet ? 0 : Math.sin(p * Math.PI);
            const wet = quiet ? 0 : 1 - edge + pull * 0.37;
            ctx.save();
            ctx.translate(dx * gather, dy * gather);
            ctx.scale(scale * gather, scale * gather);
            ctx.shadowColor = colors.shade;
            ctx.shadowBlur = density * fontSize * 0.105 * gather;
            ctx.globalAlpha = alpha * edge * (p > 0 ? 1 : 0.8);
            ctx.fillStyle = cell.color ?? (live > 0.02 ? glow : colors.text);
            ctx.fillText(cell.char, 0, 0);
            if (wet > 0 || live > 0.01) {
                ctx.globalAlpha *= wet * 0.42 + live * 0.32;
                ctx.shadowColor = cell.color ?? colors.text;
                ctx.shadowBlur = density * fontSize * (0.07 + wet * 0.22) * gather;
                ctx.fillText(cell.char, 0, -wet * size * 0.065);
            }
            ctx.restore();
        }
    }
    ctx.restore();
}

export function paintInk(f: WallFrame) {
    const { ctx, layout, time, width, height, quiet } = f;
    const drop = layout.ink;
    if (!drop) return 0;
    const moment = inkMoment(drop, time, quiet);
    if (!moment) return 0;
    const surface = inkGeometry(drop, width, height, layout.size);
    ctx.save();
    ctx.translate(surface.x, surface.y);
    if (moment.flight < 1) {
        fallingInk(f, surface, moment.flight);
    } else {
        paintWash(f, surface, moment, drop.seed);
        if (moment.ripple < 1) inkRipples(f, surface, moment, drop.seed);
    }
    ctx.restore();
    softenWaterEdges(f);
    if (moment.wash > 0) reveal(f, drop, surface, moment);
    return moment.alpha * unit(moment.wash * 2);
}
