import { colorWithAlpha } from '../../../../../utils/colorMix';
import { ease, hint, paintAlternateWallGlyph, progress, rowCursor, type Row, type WallFrame } from '../paintAlternateWallGlyph';

// A cue ball follows the timed centres. Neighbours recoil after each landing.
export function ballHop(from: number, to: number, p: number, size: number) {
    return { x: from + (to - from) * p, lift: size * 0.53 * 4 * p * (1 - p) };
}

function wave(f: WallFrame, row: Row, r: number) {
    const { ctx, colors, width: w, height: h, time, quiet, age, layout: { cells, rows, size: s } } = f;
    const { i, p, active } = rowCursor(f, row);
    const x0 = (w - row.width) / 2;
    const single = rows.length === 1;
    const y0 = h * (single ? 0.535 : 0.51) + (r - (rows.length - 1) / 2) * s * 1.96;
    const entry = quiet ? 1 : ease(age / Math.min(0.44, f.duration * 0.38));
    const phase = (quiet ? 0 : age * 1.9) + r * Math.PI;
    const amp = s * (single ? 0.4 : 0.155);
    const curve = (x: number) => y0 + amp * Math.sin(phase + (x / w - 0.5) * 6.3);
    const center = (j: number) => x0 + cells[j].x + cells[j].advance / 2;
    const from = center(i), to = i + 1 < row.end ? center(i + 1) : from;
    const live = !quiet && active;
    const impact = live ? Math.exp(-p * 6) : 0;
    const jump = (x: number) => impact * Math.exp(-Math.abs(x - from) / s) * Math.cos((x - from) * 3 / s);
    const next = rows[r + 1];
    const fade = r + 1 < rows.length && !quiet ? ease((time - cells[next.start].start + 0.18) / 0.18) : 0;
    ctx.save();
    const ribbon = ctx.createLinearGradient(w * 0.03, 0, w * 0.97, 0);
    ribbon.addColorStop(0, colorWithAlpha(colors.accent, 0));
    ribbon.addColorStop(0.29, colors.accent);
    ribbon.addColorStop(0.52, colors.text);
    ribbon.addColorStop(0.76, colors.accent);
    ribbon.addColorStop(1, colorWithAlpha(colors.accent, 0));
    ctx.strokeStyle = ribbon;
    ctx.fillStyle = ribbon;
    for (let k = 0; k < 3; k++) {
        ctx.globalAlpha = (k ? 0.28 : 0.85) * (1 - fade);
        ctx.lineWidth = Math.max(0.8, s * (k ? 0.014 : 0.033));
        ctx.beginPath();
        for (let j = 0; j <= 72; j++) {
            const x = w * j / 72;
            const y = curve(x) + s * (0.64 + jump(x) * 0.16 + k * 0.055 * (1 + Math.sin(phase + x / w * 11)));
            ctx.lineTo(x, y);
            if (k === 0 && j % 2 === 0) {
                const bar = (0.04 + 0.11 * (Math.sin(j * 1.74 + phase) + 1)) * s;
                ctx.fillRect(x, y + s * 0.08, s * 0.023, bar);
            }
        }
        ctx.stroke();
    }
    ctx.restore();
    for (let j = row.start; j < row.end; j++) {
        const cell = cells[j], x = center(j);
        const impulse = jump(x);
        const lift = (1 - entry) * Math.sin(1.6 * j) * 0.32;
        ctx.save();
        ctx.translate(x, curve(x) + s * (impulse * 0.13 + lift));
        ctx.rotate(0.14 * Math.cos(phase + (x / w - 0.5) * 6.3));
        ctx.scale(1 + impulse * 0.055, 1 - impulse * 0.17);
        paintAlternateWallGlyph(f, cell, progress(time, cell));
        ctx.restore();
    }
    if (!live) return;
    ctx.save();
    const arcHeight = single ? 1 : 0.4;
    for (let j = 6; j >= 0; j--) {
        const t = p - j * 0.046;
        if (t < 0) continue;
        const { x, lift } = ballHop(from, to, t, s);
        const y = curve(x) - s * 0.625 - lift * arcHeight;
        ctx.globalAlpha = (1 - j / 7) ** 2;
        ctx.fillStyle = j ? colors.accent : colors.text;
        ctx.beginPath();
        ctx.arc(x, y, s * (0.131 - j * 0.015), 0, Math.PI * 2);
        if (j === 0) {
            ctx.shadowBlur = s * 0.18 * f.density;
            ctx.shadowColor = colors.accent;
            ctx.lineWidth = s * 0.048;
            ctx.strokeStyle = colors.accent;
            ctx.stroke();
        }
        ctx.fill();
    }
    ctx.shadowBlur = 0;
    ctx.globalAlpha = impact;
    for (let j = 0; j < 7; j++) {
        const a = Math.PI * (1 + j / 6);
        const d = s * (0.16 + p * 0.58);
        const x = from + Math.cos(a) * d, y = curve(from) - s * 0.55 + Math.sin(a) * d;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(a) * s * 0.1, y + Math.sin(a) * s * 0.1);
        ctx.stroke();
    }
    ctx.restore();
}

export function paintBounce(f: WallFrame) {
    const { width: w, height: h, layout: { rows } } = f;
    hint(f, f.before, w / 2, h * 0.085, w * 0.78, 0.46);
    hint(f, f.after, w / 2, h * 0.93, w * 0.78, 0.59);
    for (let i = 0; i < rows.length; i++) wave(f, rows[i], i);
}
