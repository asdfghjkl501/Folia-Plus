import type { AlternateWallStyle, WallFrame } from '../paintAlternateWallGlyph';
import { paintNeon } from './neon';
import { paintEcho } from './echo';
import { paintInk } from './ink';
import { paintBounce } from './bounce';

// Keep the poster's title, controls and translation outside the animated stage.
const painters = { neon: paintNeon, echo: paintEcho, ink: paintInk, bounce: paintBounce };

export function paintWallScene(style: AlternateWallStyle, frame: WallFrame) {
    const { ctx, width, height, layout, subtitle, colors } = frame;
    if (layout.cells.length === 0) return;
    ctx.save();
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.font = layout.font;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    if (subtitle) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, width, height * 0.89);
        ctx.clip();
        const visibility = painters[style]({ ...frame, height: height * 0.89 });
        ctx.restore();
        if (visibility === 0) { ctx.restore(); return; }
        if (typeof visibility === 'number') ctx.globalAlpha = visibility;
        ctx.font = layout.subFont;
        ctx.fillStyle = colors.text;
        ctx.shadowColor = colors.shade;
        ctx.shadowBlur = 4 * frame.density;
        ctx.fillText(subtitle, width / 2, height * 0.94, width * 0.89);
    } else {
        painters[style](frame);
    }
    ctx.restore();
}
