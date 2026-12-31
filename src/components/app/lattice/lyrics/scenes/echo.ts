import { colorWithAlpha } from '../../../../../utils/colorMix';
import { ease, hint, progress, type WallFrame } from '../paintAlternateWallGlyph';

// Project sound rings, drifting dust and the two adjacent lines around one vanishing point.
function corridor(f: WallFrame, zoom: number) {
    const { ctx, colors, width: w, height: h, quiet, age } = f;
    const travel = quiet ? 0 : age * 0.32 + zoom * 0.38;
    const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, h * 0.48);
    halo.addColorStop(0, colorWithAlpha(colors.shade, 0.52));
    halo.addColorStop(0.43, colorWithAlpha(colors.accent, 0.145));
    halo.addColorStop(1, colorWithAlpha(colors.accent, 0));
    ctx.fillStyle = halo;
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.save();
    ctx.rotate(-0.12);
    for (let i = 0; i < 7; i++) {
        const depth = (i / 7 + travel * 0.48) % 1;
        const v = 0.08 + depth ** 2 * 1.17;
        ctx.globalAlpha = Math.sin(Math.PI * depth) * (i % 3 ? 0.21 : 0.43);
        ctx.strokeStyle = i % 2 ? colors.accent : colors.waiting;
        ctx.lineWidth = 0.6 + v;
        ctx.beginPath();
        ctx.ellipse(0, 0, w * 0.56 * v, h * 0.5 * v, 0, 0, Math.PI * 2);
        ctx.stroke();
    }
    ctx.strokeStyle = colors.waiting;
    for (let i = 0; i < 56; i++) {
        const t = (i * 0.618 + travel * (0.4 + (i % 7) * 0.12)) % 1;
        const d = 0.05 + t ** 2 * 0.62;
        const x = w * Math.cos(i * 2.4), y = h * Math.sin(i * 2.4);
        const tail = (0.004 + (1 - zoom) * 0.086) * t;
        ctx.globalAlpha = Math.sin(t * Math.PI) * 0.78;
        ctx.lineWidth = 0.5 + 1.9 * t;
        ctx.beginPath();
        ctx.moveTo(x * d, y * d);
        ctx.lineTo(x * (d + tail), y * (d + tail));
        ctx.stroke();
    }
    ctx.restore();
}

export function paintEcho(f: WallFrame) {
    const { ctx, colors, layout: { rows, cells, size: s }, width: w, height: h, age, time, quiet } = f;
    const zoom = quiet ? 1 : ease(age / Math.min(0.66, f.duration * 0.55));
    const camera = 0.56 + zoom * 0.44;
    ctx.translate(w * 0.5, h * 0.5);
    corridor(f, zoom);
    for (const dir of [-1, 1]) {
        ctx.save();
        const depth = dir < 0 ? 1.12 - zoom * 0.4 : 0.59 + zoom * 0.3;
        ctx.translate(0, dir * h * (dir < 0 ? 0.24 + 0.14 * zoom : 0.43 - zoom * 0.06));
        ctx.scale(depth, depth * 0.92);
        hint(f, dir < 0 ? f.before : f.after, 0, 0, w * 0.8, dir < 0 ? 0.42 : 0.68);
        ctx.restore();
    }
    ctx.scale(camera, camera);
    for (let r = 0; r < rows.length; r++) {
        const row = rows[r];
        const y = (r - (rows.length - 1) / 2) * s * 1.28;
        const dir = rows.length === 1 ? 1 : r ? 1 : -1;
        ctx.save();
        ctx.strokeStyle = colors.accent;
        ctx.lineWidth = Math.max(0.8, s * 0.016);
        for (let k = 0; k < 3; k++) {
            const u = (k / 3 + (quiet ? 0.2 : age * 0.65)) % 1;
            ctx.globalAlpha = (1 - u) * 0.46;
            ctx.save();
            const scale = 1 + u * 0.19;
            ctx.scale(scale, scale);
            for (let i = row.start; i < row.end; i++) {
                const cell = cells[i];
                const x = cell.x + cell.advance / 2 - row.width / 2;
                const delta = s * (rows.length === 1 ? 1.25 : 0.69) * u;
                ctx.strokeText(cell.char, x, y + dir * delta);
                if (rows.length === 1) ctx.strokeText(cell.char, x, y - delta);
            }
            ctx.restore();
        }
        ctx.restore();
        for (let i = row.start; i < row.end; i++) {
            const cell = cells[i], p = progress(time, cell);
            const lift = quiet ? 0 : Math.sin(p * Math.PI);
            ctx.save();
            ctx.translate(cell.x + cell.advance / 2 - row.width / 2, y - lift * s * 0.07);
            ctx.scale(1 + lift * 0.09, 1 + lift * 0.09);
            ctx.fillStyle = colors.shade;
            ctx.fillText(cell.char, 0, s * 0.042);
            ctx.shadowColor = colors.accent;
            ctx.shadowBlur = f.density * s * (0.05 + lift * 0.3);
            ctx.fillStyle = p > 0 ? cell.color ?? colors.text : colors.waiting;
            ctx.globalAlpha = p > 0 ? 1 : 0.55;
            ctx.fillText(cell.char, 0, 0);
            ctx.restore();
        }
    }
}
