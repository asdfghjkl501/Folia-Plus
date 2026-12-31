import { pigment } from './inkPigment';
import type { WallFrame } from '../paintAlternateWallGlyph';
import type { InkMoment, InkSurface } from './inkPlan';

// One small pigment texture per live card. Warp the wet edge with noise at several scales.

let texture: ImageBitmap | OffscreenCanvas | undefined;
let task: Worker | undefined;
const listeners = new Set<() => void>();

// The pigment is identical across songs and canvas sizes. Cache one immutable sheet.
export function prepareInkTexture(wake: () => void) {
    if (texture || typeof OffscreenCanvas === 'undefined') return;
    listeners.add(wake);
    if (!task) {
        const finish = (image?: ImageBitmap) => {
            task?.terminate();
            task = undefined;
            const queued = [...listeners];
            listeners.clear();
            try {
                texture = image ?? pigment();
            } catch {
                // A radial wash still works when canvas allocation is unavailable.
            }
            for (const notify of queued) notify();
        };
        try {
            const worker = new Worker(new URL('./inkPigment.worker.ts', import.meta.url), { type: 'module' });
            task = worker;
            worker.onmessage = (event: MessageEvent<ImageBitmap | null>) => {
                if (task === worker) finish(event.data ?? undefined);
                else event.data?.close();
            };
            const fallback = () => {
                if (task === worker) finish();
            };
            worker.onerror = fallback;
            worker.onmessageerror = fallback;
        } catch {
            finish();
        }
    }
    return () => {
        listeners.delete(wake);
        if (!listeners.size && task) {
            task.terminate();
            task = undefined;
        }
    };
}

export function paintWash(f: WallFrame, g: InkSurface, m: InkMoment, seed: number, sheet = texture) {
    const { ctx, colors } = f;
    const radius = g.radius * m.wash;
    if (radius <= 0) return;
    ctx.save();
    ctx.scale(radius, radius * g.aspect);
    const pool = ctx.createRadialGradient(0, 0, 0.02, 0, 0, 1.23);
    pool.addColorStop(0, colors.shade);
    pool.addColorStop(0.39, 'rgba(6,16,20,.86)');
    pool.addColorStop(0.78, 'rgba(52,82,89,.4)');
    pool.addColorStop(1, 'rgba(152,183,178,0)');
    ctx.globalAlpha = m.alpha * 0.94;
    ctx.fillStyle = pool;
    ctx.fillRect(-1.25, -1.25, 2.5, 2.5);
    if (sheet) {
        ctx.rotate(seed + m.life * 0.31);
        ctx.globalAlpha = m.alpha * 0.67;
        ctx.drawImage(sheet, -1.32, -1.32, 2.64, 2.64);
        ctx.rotate(-2.6 - m.life * 0.69);
        ctx.globalAlpha = m.alpha * 0.84;
        ctx.drawImage(sheet, -1.12, -1.12, 2.24, 2.24);
    }
    ctx.restore();
}
