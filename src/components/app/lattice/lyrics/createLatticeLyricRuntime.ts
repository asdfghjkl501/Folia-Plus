import { createLatticeTimeline } from './latticeLyricTimeline';
import { createLatticeLyricFrameLoop } from './latticeLyricFrameLoop';
import type { LatticeLyricInput, LatticeLyricRuntime } from './types';
import { resolveSingleTrackSubtitleMode } from '../../../../utils/lyrics/alternateText';
import { composeWallLine } from './composeWallLine';
import { wallColors } from './paintAlternateWallGlyph';
import { prepareInkTexture } from './scenes/inkWash';
import { paintWallScene } from './scenes/paintWallScene';

export const latticeLyricResolution = (devicePixelRatio: number) =>
    Math.min(2, Math.max(1, Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? Math.ceil(devicePixelRatio) : 1));

const clamp = (x: number) => Math.min(1, Math.max(0, x));

export function createLatticeLyricRuntime(host: HTMLElement, initial: LatticeLyricInput,
    signal: AbortSignal, onError: (error: unknown) => void): LatticeLyricRuntime | null {
    if (signal.aborted) return null;
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Cannot create lyric canvas');
    const ctx = context;
    canvas.setAttribute('aria-hidden', 'true');
    host.appendChild(canvas);
    let width = 0, height = 0, density = 1;
    let input = initial, reportError = onError;
    let timeline = createLatticeTimeline(input.lines);
    let palette: ReturnType<typeof wallColors> | undefined;
    let activeKey = '';
    let layout: ReturnType<typeof composeWallLine> | undefined;
    const paint = () => {
        if (width < 2 || height < 2) return;
        const time = input.currentTime.get();
        const entries = timeline(time);
        const anchor = entries.find(entry => entry.offset === 0);
        ctx.clearRect(0, 0, width, height);
        if (!anchor) return;
        const { line, index } = anchor;
        const style = input.wallStyle ?? 'spotlight';
        const rhythm = style === 'rhythm';
        const alternate = style !== 'spotlight' && style !== 'rhythm' ? style : null;
        const quiet = Boolean(input.reducedMotion || input.staticMode);
        if (!layout || activeKey !== anchor.key) {
            layout = composeWallLine(ctx, input, line, width, height, rhythm || alternate !== null, input.lines[index + 1]?.startTime);
            palette = alternate ? wallColors(alternate, input.theme) : undefined;
            activeKey = anchor.key;
        }
        const { size, rows, cells, font, hintFont, subFont } = layout;
        const phase = quiet ? 1 : 1 - (1 - clamp((time - line.startTime) / 0.36)) ** 3;
        const drift = (1 - phase) * height * 0.13;
        const sub = input.showSubtitleTranslation !== false && !input.hideTranslationSubtitle && input.subtitleContentMode !== 'none'
            ? (resolveSingleTrackSubtitleMode(input.subtitleContentMode ?? 'translation') === 'romanization'
                ? line.romanization : line.translation) : '';
        if (alternate && palette) {
            paintWallScene(alternate, {
                ctx, width, height, layout, time, density, colors: palette, quiet,
                age: Math.max(0, time - line.startTime), duration: Math.max(0.001, line.endTime - line.startTime),
                before: entries.find(entry => entry.offset === -1)?.line.fullText,
                after: entries.find(entry => entry.offset === 1)?.line.fullText, subtitle: sub || undefined,
            });
            return;
        }
        const center = height * 0.5 + drift - (sub ? size * 0.24 : 0);
        const side = (row: number) => (index + row) % 2 === 0;
        const pad = width * 0.055;
        ctx.textBaseline = 'middle';
        ctx.shadowColor = 'rgba(0,0,0,.82)';
        ctx.shadowBlur = 5 * density;
        ctx.shadowOffsetY = density;
        ctx.font = hintFont;
        for (const entry of entries) {
            if (!entry.offset) continue;
            const before = entry.offset < 0;
            const left = side(entry.offset);
            ctx.save();
            ctx.textAlign = rhythm ? (left ? 'left' : 'right') : 'center';
            const x = rhythm ? (left ? pad : width - pad) : width / 2;
            const y = height * (before ? 0.15 : 0.85) + drift;
            ctx.fillStyle = rhythm ? 'rgba(204,242,255,.55)' : 'rgba(255,255,255,.47)';
            if (!rhythm) ctx.filter = `blur(${Math.min(3, size * 0.028 * density)}px)`;
            ctx.fillText(entry.line.fullText, x, y, width * 0.84);
            ctx.restore();
        }
        ctx.font = font;
        ctx.textAlign = 'center';
        const rowIndex = rows.findIndex(row => (cells[row.end - 1]?.end ?? 0) > time);
        const start = Math.min(Math.max(0, rows.length - 2), rowIndex < 0 ? rows.length : rowIndex);
        const count = Math.min(rows.length, 2);
        for (let r = start; r < start + count; r++) {
            const row = rows[r];
            const y = center + (r - start - (count - 1) / 2) * size * 1.35;
            const x = rhythm ? (side(r) ? pad : width - pad - row.width) : (width - row.width) / 2;
            if (rhythm) {
                ctx.fillStyle = '#8ef2ff';
                ctx.fillRect(side(r) ? x - size * 0.32 : x + row.width + size * 0.18, y - size * 0.34, size * 0.075, size * 0.68);
            }
            for (let j = row.start; j < row.end; j++) {
                const cell = cells[j];
                const progress = clamp((time - cell.start) / Math.max(0.04, cell.end - cell.start));
                const pulse = quiet ? 0 : Math.sin(progress * Math.PI);
                const beat = rhythm ? pulse : 0;
                const rise = rhythm && !quiet ? 1 - clamp((time - cell.start + 0.09) / 0.22) : 0;
                ctx.save();
                ctx.translate(x + cell.x + cell.advance / 2, y + size * (rise * 0.17 - beat * 0.12));
                const scale = 1 + beat * 0.18;
                ctx.scale(scale, scale);
                ctx.fillStyle = rhythm ? 'rgba(233,247,255,.32)' : 'rgba(255,255,255,.44)';
                ctx.fillText(cell.char, 0, 0);
                if (progress > 0) {
                    if (!rhythm && progress < 1) {
                        ctx.beginPath();
                        ctx.rect(-cell.advance / 2, -size, cell.advance * progress, size * 2);
                        ctx.clip();
                    }
                    ctx.shadowColor = rhythm ? '#5ee9ff' : 'rgba(255,255,255,.75)';
                    ctx.shadowBlur = density * size * (0.055 + pulse * 0.28);
                    ctx.fillStyle = cell.color ?? (beat > 0.05 ? '#93f6ff' : '#fff');
                    ctx.fillText(cell.char, 0, 0);
                }
                ctx.restore();
            }
        }
        if (sub) {
            ctx.font = subFont;
            ctx.fillStyle = 'rgba(255,255,255,.85)';
            ctx.fillText(sub, width / 2, center + size * (count === 2 ? 1.64 : 1), width * 0.89);
        }
    };
    const loop = createLatticeLyricFrameLoop(() => {
        try { paint(); } catch (error) { reportError(error); }
        return false;
    });
    let stopTexture = input.wallStyle === 'ink' ? prepareInkTexture(loop.wake) : undefined;
    let unsubscribe = input.currentTime.on('change', loop.wake);
    return {
        attach(next) { if (canvas.parentElement !== next) next.appendChild(canvas); },
        setErrorHandler(handler) { reportError = handler; },
        update(next) {
            if (next.currentTime !== input.currentTime) {
                unsubscribe();
                unsubscribe = next.currentTime.on('change', loop.wake);
            }
            if (next.songKey !== input.songKey || next.lines !== input.lines) {
                timeline = createLatticeTimeline(next.lines);
                layout = undefined;
            }
            if (input.keywordColoringEnabled !== next.keywordColoringEnabled || input.wallStyle !== next.wallStyle || next.theme !== input.theme ||
                next.subtitleTheme !== input.subtitleTheme || next.fontsEpoch !== input.fontsEpoch) layout = undefined;
            if (input.wallStyle !== next.wallStyle) {
                stopTexture?.();
                stopTexture = next.wallStyle === 'ink' ? prepareInkTexture(loop.wake) : undefined;
            }
            input = next;
            loop.wake();
        },
        resize(w, h, ratio) {
            const nextDensity = latticeLyricResolution(ratio);
            if (w === width && h === height && density === nextDensity) return;
            width = w; height = h; density = nextDensity;
            canvas.width = Math.max(1, Math.round(w * density));
            canvas.height = Math.max(1, Math.round(h * density));
            ctx.setTransform(density, 0, 0, density, 0, 0);
            layout = undefined;
            loop.wake();
        },
        setVisible: visible => loop.setVisible(visible),
        destroy() { stopTexture?.(); unsubscribe(); loop.destroy(); canvas.remove(); layout = undefined; },
    };
}
