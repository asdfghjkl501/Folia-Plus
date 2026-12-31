import { colorWithAlpha } from '../../../../../utils/colorMix';
import { ease, hint, progress, rowCursor, unit, type Cell, type WallFrame } from '../paintAlternateWallGlyph';

// A diagonal light gate assembles a hollow glyph from three horizontal slices.
function shard(f: WallFrame, cell: Cell, p: number, shift: number) {
    const { ctx, colors, layout: { size: s }, density } = f;
    const live = p > 0 && p < 1;
    ctx.lineWidth = s * 0.016;
    ctx.strokeStyle = colors.waiting;
    ctx.shadowColor = colors.shade;
    ctx.shadowBlur = density * 3;
    ctx.fillStyle = colorWithAlpha(colors.shade, 0.52);
    ctx.fillText(cell.char, 0, 0);
    ctx.strokeText(cell.char, 0, 0);
    if (!p && !shift) return;
    ctx.shadowBlur = 0;
    const slices = shift ? 3 : 1;
    for (let k = 0; k < slices; k++) {
        ctx.save();
        if (shift) {
            ctx.beginPath();
            ctx.rect(-s, s * (k * 0.5 - 0.75), s * 2, s * 0.505);
            ctx.clip();
            ctx.translate(s * shift * (k === 1 ? -0.48 : k === 0 ? 0.36 : 0.19), 0);
        }
        ctx.fillStyle = '#43faff';
        ctx.fillText(cell.char, -s * 0.037, -s * 0.015);
        ctx.fillStyle = colors.accent;
        ctx.fillText(cell.char, s * 0.036, s * 0.038);
        ctx.shadowColor = colors.accent;
        ctx.shadowBlur = density * s * (live ? 0.2 : 0.07);
        ctx.fillStyle = cell.color ?? colors.text;
        ctx.fillText(cell.char, 0, 0);
        ctx.restore();
    }
}

function lightGate(f: WallFrame, x: number, y: number, reach: number, t: number) {
    const { ctx, layout: { size: s }, colors, density } = f;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(0.18);
    const wash = ctx.createLinearGradient(-s * 1.25, 0, s * 0.12, 0);
    wash.addColorStop(0, colorWithAlpha(colors.accent, 0));
    wash.addColorStop(0.91, colorWithAlpha(colors.accent, 0.43));
    wash.addColorStop(1, colorWithAlpha(colors.accent, 0));
    ctx.fillStyle = wash;
    ctx.fillRect(-s * 1.25, -reach, s * 1.37, reach * 2);
    ctx.shadowColor = colors.accent;
    ctx.shadowBlur = density * s * 0.14;
    ctx.fillStyle = colors.text;
    ctx.beginPath();
    ctx.moveTo(0, -reach * 1.35);
    ctx.lineTo(s * 0.034, 0);
    ctx.lineTo(0, reach * 1.35);
    ctx.lineTo(-s * 0.034, 0);
    ctx.fill();
    ctx.shadowBlur = 0;
    for (let i = 0; i < 14; i++) {
        const life = (i * 0.618 + t * (1.3 + i % 3 * 0.38)) % 1;
        const span = (i % 2 ? -1 : 1) * (0.32 + life * 0.67);
        ctx.fillStyle = i % 3 ? colors.text : '#54efff';
        ctx.globalAlpha = (1 - life) * 0.9;
        ctx.fillRect((i % 4 === 0 ? 1 : -1) * life * s, span * reach, s * (0.05 + 0.22 * life), s * 0.018);
    }
    ctx.restore();
}

export function paintNeon(f: WallFrame) {
    const { ctx, colors, width: w, height: h, layout: { rows, cells, size: s }, age, quiet, time } = f;
    const tilt = -Math.min(0.135, h / w * 0.17);
    const entry = quiet ? 1 : ease(age / Math.min(0.43, f.duration * 0.45));
    hint(f, f.before, w * 0.08, h * 0.105, w * 0.71, 0.45, 'left');
    hint(f, f.after, w * 0.92, h * 0.895, w * 0.71, 0.58, 'right');
    ctx.translate(w / 2, h / 2);
    ctx.rotate(tilt);
    ctx.transform(1, 0, -0.14, 1, 0, 0);
    const half = (rows.length === 1 ? 0.78 : 1.43) * s;
    ctx.save();
    for (let j = 0; j < 17; j++) {
        const t = (j * 0.618 + (quiet ? 0 : age * (0.24 + j % 4 * 0.085))) % 1;
        const y = (j % 2 ? -1 : 1) * (half + s * 0.046 * (j % 10));
        ctx.globalAlpha = Math.sin(t * Math.PI) * (j % 4 === 0 ? 0.65 : 0.24);
        ctx.fillStyle = j % 3 ? colors.accent : '#65fcff';
        ctx.fillRect((t - 0.64) * w, y, w * (0.08 + (j % 5) * 0.045), Math.max(1, s * 0.016));
    }
    ctx.restore();
    for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        const dir = i % 2 ? 1 : -1;
        const stagger = rows.length === 1 ? 0 : dir * Math.min(w * 0.047, (w * 0.89 - row.width) / 2);
        const x = -row.width / 2 + stagger + dir * (1 - entry) * w * 0.18;
        const y = (i - (rows.length - 1) * 0.5) * s * 1.32;
        const cursor = rowCursor(f, row);
        ctx.save();
        ctx.translate(x, y);
        ctx.globalAlpha = 0.45 + 0.55 * entry;
        const stripe = ctx.createLinearGradient(0, 0, row.width, 0);
        stripe.addColorStop(0, '#49fdff');
        stripe.addColorStop(0.52, colors.text);
        stripe.addColorStop(1, colors.accent);
        ctx.fillStyle = stripe;
        ctx.fillRect(0, s * 0.588, row.width, s * 0.015);
        for (let k = 0; k < 3; k++) {
            ctx.fillRect(k * s * 0.125, -s * 0.74, s * 0.079, s * 0.13);
        }
        for (let j = row.start; j < row.end; j++) {
            const cell = cells[j];
            const p = progress(time, cell);
            const fracture = quiet ? 0 : unit(1 - Math.abs(time - cell.start) / Math.max(0.001, Math.min(0.16, (cell.end - cell.start) * 0.75)));
            ctx.save();
            ctx.translate(cell.x + cell.advance / 2, 0);
            shard(f, cell, p, fracture);
            ctx.restore();
        }
        if (cursor.active && !quiet) lightGate(f, cursor.x, 0, s * 0.59, age);
        ctx.restore();
    }
}
