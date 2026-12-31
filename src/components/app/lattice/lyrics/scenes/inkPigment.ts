import { createVisualizerRng } from '../../../../visualizer/visualizerSeedHash';

// Deterministic artwork shared by all ink lines, normally computed in a worker.
const unit = (v: number) => Math.max(0, Math.min(1, v));

export function pigment() {
    const random = createVisualizerRng('lattice-ink');
    const field = Float32Array.from({ length: 128 * 128 }, () => random() - 0.5);
    const noise = (x: number, y: number) => {
        const i = Math.floor(x), j = Math.floor(y);
        const dx = x - i, dy = y - j;
        const u = dx * dx * (3 - 2 * dx), v = dy * dy * (3 - 2 * dy);
        const a = (j & 127) << 7, b = ((j + 1) & 127) << 7;
        const l = i & 127, r = (i + 1) & 127;
        return (field[a + l] * (1 - u) + field[a + r] * u) * (1 - v)
            + (field[b + l] * (1 - u) + field[b + r] * u) * v;
    };
    const size = 336;
    const sheet = new OffscreenCanvas(size, size);
    const context = sheet.getContext('2d');
    if (!context) return;
    const pixels = context.createImageData(size, size);
    for (let j = 0; j < size; j++) {
        const y = (j * 2 - size) / size;
        for (let i = 0; i < size; i++) {
            const x = (i * 2 - size) / size;
            const radius = Math.sqrt(x * x + y * y);
            if (radius > 1) continue;
            const u = x + noise(x * 3, y * 3) * 0.31;
            const v = y + noise(x * 4 + 29, y * 4) * 0.33;
            const swirl = noise(u * 5, v * 5);
            const fibers = noise(u * 15 + swirl * 4, v * 15) * 0.1
                + noise(u * 40, v * 40 + swirl * 9) * 0.058 + noise(x * 94, y * 94) * 0.035;
            const wet = radius + swirl * 0.41 + fibers;
            const ragged = unit((0.84 - wet) * 6.7) * unit((1 - radius) * 7);
            const rim = Math.exp(-Math.abs(wet - 0.705) * 26);
            const tone = unit((wet - 0.28) * 1.6) * (0.31 + fibers + rim * 0.32 + swirl * 0.42);
            const grain = (random() - 0.5) * 12;
            const p = (j * size + i) * 4;
            pixels.data[p] = 5 + 157 * tone + grain;
            pixels.data[p + 1] = 12 + 179 * tone + grain;
            pixels.data[p + 2] = 15 + 185 * tone + grain;
            pixels.data[p + 3] = 247 * ragged * unit(1.08 - tone * 0.94 + grain * 0.008);
        }
    }
    context.putImageData(pixels, 0, 0);
    return sheet;
}
