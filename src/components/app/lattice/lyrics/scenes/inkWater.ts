import { colorWithAlpha } from '../../../../../utils/colorMix';
import { unit, type WallFrame } from '../paintAlternateWallGlyph';
import type { InkMoment, InkSurface } from './inkPlan';

// Render the drop, the ballistic spray and the alternating dark and bright faces of each wave.
const tau = 2 * Math.PI;

function drop(f: WallFrame, x: number, y: number, r: number, stretch: number) {
    const { ctx, colors } = f;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(r, r);
    ctx.beginPath();
    ctx.moveTo(0, -stretch);
    ctx.bezierCurveTo(-0.14, -1.3, -1, -0.86, -1, 0);
    ctx.bezierCurveTo(-1, 1.31, 1, 1.31, 1, 0);
    ctx.bezierCurveTo(1, -0.86, 0.14, -1.3, 0, -stretch);
    const glass = ctx.createRadialGradient(-0.18, -0.39, 0, 0, 0, 1.1);
    glass.addColorStop(0, '#374952');
    glass.addColorStop(0.55, '#030609');
    glass.addColorStop(0.83, '#0e171a');
    glass.addColorStop(0.935, '#87afa8');
    glass.addColorStop(1, '#09151a');
    ctx.fillStyle = glass;
    ctx.fill();
    ctx.lineWidth = 0.032;
    ctx.strokeStyle = colors.text;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(-0.47, -0.58, 0.125, 0.34, 0.51, 0, tau);
    ctx.fillStyle = colors.text;
    ctx.fill();
    ctx.restore();
}

export function fallingInk(f: WallFrame, g: InkSurface, flight: number) {
    const { ctx } = f;
    const size = Math.min(f.width, f.height) * 0.035;
    const y = g.y * (flight * flight - 1);
    ctx.save();
    ctx.globalAlpha = unit(flight * 8);
    drop(f, 0, y, size, 1.5 + flight * 1.76);
    ctx.globalAlpha *= flight * flight * 0.65;
    ctx.fillStyle = '#041015';
    ctx.beginPath();
    ctx.ellipse(0, 0, size * (2.3 - flight), size * 0.42, 0, 0, tau);
    ctx.fill();
    ctx.restore();
}

function spray(f: WallFrame, g: InkSurface, m: InkMoment, seed: number) {
    const { ctx, colors } = f;
    const t = m.ripple / 0.46;
    if (t > 1 || f.quiet) return;
    const size = Math.min(f.height, f.width);
    ctx.save();
    for (let i = 0; i < 15; i++) {
        const a = seed + i * 2.4;
        const life = t * (1.03 + (i % 5) * 0.15);
        if (life >= 1) continue;
        const d = (0.025 + life * (0.14 + i % 4 * 0.041)) * size;
        const x = Math.cos(a) * d;
        const y = Math.sin(a) * d * g.aspect - size * (0.28 + 0.082 * (i % 6)) * life * (1 - life);
        const r = size * (0.002 + 0.001 * (i % 6)) * (1 - life * 0.63);
        ctx.globalAlpha = m.alpha * unit((1 - life) * 3.5);
        ctx.fillStyle = i % 4 ? '#071314' : colors.text;
        ctx.beginPath();
        ctx.ellipse(x, y, r, r * (1.62 - life * 0.6), Math.cos(a) * 0.5, 0, tau);
        ctx.fill();
        if (i % 4 && r > 1) {
            ctx.fillStyle = colors.text;
            ctx.beginPath();
            ctx.arc(x - r * 0.29, y - r * 0.5, r * 0.31, 0, tau);
            ctx.fill();
        }
    }
    ctx.restore();
}

// Keep the crest nearly circular at impact. Small surface disturbances stretch it as it travels.
function contour(ctx: CanvasRenderingContext2D, rx: number, ry: number, phase: number, offset: number) {
    const bend = Math.min(3.4, rx * 0.016);
    ctx.beginPath();
    for (let k = 0; k <= 104; k++) {
        const a = tau * k / 104;
        const v = bend * (0.63 * Math.sin(5 * a + phase) + 0.47 * Math.cos(9 * a - phase * 1.7)
            + 0.31 * Math.sin(13 * a + phase * 2.2));
        ctx.lineTo((rx + v) * Math.cos(a), (ry + v) * Math.sin(a) + offset);
    }
    ctx.closePath();
}

function spatter(f: WallFrame, g: InkSurface, m: InkMoment, seed: number) {
    const { ctx, colors } = f;
    const opening = unit(m.ripple * 2.8);
    const r = g.radius * (0.13 + 0.87 * (1 - (1 - opening) ** 2));
    ctx.save();
    for (let i = 0; i < 21; i++) {
        const angle = seed + 2.4 * i + Math.cos(i * 1.37) * 0.47;
        const d = r * (0.77 + 0.5 * Math.abs(Math.cos(i * 2.136 + seed)));
        const x = Math.cos(angle) * d, y = Math.sin(angle) * d * g.aspect;
        const size = r * (0.002 + 0.018 * (Math.sin(i * 3.4) ** 6));
        ctx.globalAlpha = opening * (1 - m.ripple) ** 1.5;
        ctx.fillStyle = i % 6 ? '#041012' : colors.text;
        ctx.beginPath();
        ctx.ellipse(x, y, size * 1.29, size, angle, 0, tau);
        ctx.fill();
    }
    ctx.restore();
}

// The wave has a shaded trough and a crest. Broken highlights move along the crest, not with the type.
function crest(f: WallFrame, g: InkSurface, radius: number, opacity: number, phase: number) {
    if (opacity < 0.003 || radius < 0.7) return;
    const { ctx, colors } = f;
    const ry = radius * g.aspect;
    const weight = Math.max(0.65, Math.min(f.height, f.width) * 0.0028);
    ctx.save();
    ctx.globalAlpha = opacity;
    const glint = ctx.createLinearGradient(-radius, -ry, radius, ry);
    glint.addColorStop(0, colors.text);
    glint.addColorStop(0.21, '#93afaf');
    glint.addColorStop(0.46, 'rgba(32,59,61,.16)');
    glint.addColorStop(0.7, '#9abab5');
    glint.addColorStop(0.92, colors.text);
    glint.addColorStop(1, '#779493');
    contour(ctx, radius, ry, phase, weight * 1.4);
    ctx.strokeStyle = colorWithAlpha(colors.shade, 0.7);
    ctx.lineWidth = weight * 2.85;
    ctx.stroke();
    contour(ctx, radius, ry, phase, 0);
    ctx.lineWidth = weight * 1.35;
    ctx.strokeStyle = glint;
    ctx.stroke();
    ctx.lineWidth = weight * 0.6;
    ctx.beginPath();
    for (let i = 0; i < 9; i++) {
        const a = i * 2.4 + phase * (i % 2 ? 1 : -0.7);
        const offset = weight * (i % 2 ? 2.4 : 4);
        ctx.moveTo((radius + offset) * Math.cos(a), (ry + offset) * Math.sin(a));
        ctx.ellipse(0, 0, radius + offset, ry + offset, 0, a, a + 0.12 + (i % 3) * 0.18);
    }
    ctx.strokeStyle = colors.text;
    ctx.stroke();
    ctx.restore();
}

export function inkRipples(f: WallFrame, g: InkSurface, m: InkMoment, seed: number) {
    const t = m.ripple;
    const phase = seed + t * 0.65;
    // All three crests originate at the same point. No new waves are emitted after impact.
    for (let i = 0; i < 3; i++) {
        const delay = i * 0.135;
        const travel = unit((t - delay) / (1 - delay));
        if (travel <= 0) continue;
        const front = i === 0 ? m.wash + 0.225 * travel ** 2 : (1 - (1 - travel) ** 1.64) * (1.25 - i * 0.14);
        const power = unit(travel * 12) * (1 - travel ** 1.9) * (0.98 - i * 0.18);
        crest(f, g, g.radius * front, power, phase + i);
    }
    spatter(f, g, m, seed);
    spray(f, g, m, seed);
}

// A soft falloff lets large waves dissipate before the four edges of the lyric canvas.
export function softenWaterEdges(f: WallFrame) {
    const { ctx, width, height } = f;
    ctx.save();
    ctx.globalCompositeOperation = 'destination-in';
    for (const vertical of [false, true]) {
        const fade = ctx.createLinearGradient(0, 0, vertical ? 0 : width, vertical ? height : 0);
        fade.addColorStop(0, 'transparent');
        fade.addColorStop(0.09, '#000');
        fade.addColorStop(0.91, '#000');
        fade.addColorStop(1, 'transparent');
        ctx.fillStyle = fade;
        ctx.fillRect(0, 0, width, height);
    }
    ctx.restore();
}
