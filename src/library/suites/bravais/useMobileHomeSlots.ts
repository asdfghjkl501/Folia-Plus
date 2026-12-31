import { useChartRow } from './hotChartState';
import { useLayoutEffect, useMemo } from 'react';
import type { WallSlot } from '../../../components/wall/wallSlots';
import type { WallView, WallViewCenter } from '../../../components/wall/wallView';
import { isFoliaMobileSurface } from '../../../utils/appSurface';
import { BRAVAIS_METRICS, BRAVAIS_OVERSCAN, BRAVAIS_SEAM_ROW_SPINE_HEIGHT } from './bravaisConstants';
import { mobileExtensionSlot, mobileHomeSlots } from './foliaHomeSlots';

type VerticalBounds = { top: number; bottom: number } | null;

type Camera = {
    bounds: VerticalBounds;
    homeAnchorRef: { current: number | null };
    stopCamera: () => void;
    moveTo: (center: WallViewCenter, recull: boolean) => void;
};

// The mobile wall keeps the original slot keys, so taps, playback and transitions
// use the same items as the full wall. All measurements below are screen pixels.
export function fitMobileHome(view: WallView, anchor: number, rowHeight: number, bottom: number, bounds: VerticalBounds = null): WallSlot[] {
    const { width, height, scale } = view;
    const gap = Math.max(3, Math.min(6, Math.round(Math.min(width, height) / 100)));
    const edge = gap + 1;
    const span = width - 2 * edge;
    const half = (height - rowHeight) / 2 - BRAVAIS_METRICS.gap * scale;
    const upper = Math.max(96, Math.floor(half - edge));
    const lower = Math.max(76, Math.floor(half - Math.max(height < 500 ? 60 : 76, bottom + gap)));
    const result: WallSlot[] = [];
    const add = (slot: WallSlot, left: number, top: number, w: number, h: number) => {
        const x = (edge + left - width / 2) / scale;
        const y = anchor + top / scale + Math.sign(slot.row + 0.5) * BRAVAIS_METRICS.gap / 2;
        result.push({ ...slot, x, y, width:w / scale, height:h / scale,
            centerX:x + w / (2 * scale), centerY:y + h / (2 * scale) });
    };
    const { charts, mine, saved, liked, credit } = mobileHomeSlots;
    const left = Math.round((span - gap) * 0.525);
    const right = span - left - gap;
    const split = Math.round((upper - gap) * 0.455);
    const creditHeight = Math.min(80, Math.max(upper < 200 ? 32 : 48, Math.round(upper * 0.17)));
    const artwork = upper - creditHeight - 2 * gap;
    const original = Math.round(artwork * 0.445);
    const hot = artwork - original;
    add(charts[3], 0, -upper, left, split);
    add(charts[1], 0, -upper + split + gap, left, upper - split - gap);
    add(charts[2], left + gap, -upper, right, original);
    add(credit, left + gap, -hot - gap - creditHeight, right, creditHeight);
    add(charts[0], left + gap, -hot, right, hot);

    // Change the dividing line under the toolbar to stagger both halves.
    const library = Math.round((span - gap) * 0.47);
    const side = span - library - gap;
    const favorites = Math.round((lower - gap) * 0.535);
    add(mine, 0, 0, library, lower);
    add(liked, library + gap, 0, side, favorites);
    add(saved, library + gap, favorites + gap, side, lower - favorites - gap);

    // Limit work to the visible bands and a buffer, even miles from the home row.
    const pitch = Math.round(Math.min(span * 0.81, height * 0.85)) + gap;
    const padding = height + BRAVAIS_OVERSCAN * scale;
    for (const side of ['above', 'below'] as const) {
        const above = side === 'above';
        const edgeY = above ? upper : lower;
        const near = bounds ? (above ? anchor - bounds.bottom : bounds.top - anchor) * scale : -height;
        const far = bounds ? (above ? anchor - bounds.top : bounds.bottom - anchor) * scale : height;
        const first = Math.max(0, Math.floor((near - edgeY - padding) / pitch));
        const last = Math.floor((far - edgeY + padding) / pitch);
        for (let band = first; band <= last; band++) {
            const mirror = (band % 2 === 0) === above;
            const wide = Math.round((span - gap) * (band % 2 ? 0.53 : 0.56));
            const narrow = span - gap - wide;
            const h = pitch - gap;
            const splitH = Math.round((h - gap) * (mirror ? 0.46 : 0.55));
            const y = above ? -edgeY - (band + 1) * pitch : edgeY + gap + band * pitch;
            const x = mirror ? 0 : wide + gap;
            add(mobileExtensionSlot(side, band * 3), mirror ? narrow + gap : 0, y, wide, h);
            add(mobileExtensionSlot(side, band * 3 + 1), x, y, narrow, splitH);
            add(mobileExtensionSlot(side, band * 3 + 2), x, y + splitH + gap, narrow, h - splitH - gap);
        }
    }
    return result;
}

export function useMobileHomeSlots(
    enabled: boolean, view: WallView | null, anchorY: number | null,
    rowHeight: number, bottom: number, { moveTo, stopCamera, homeAnchorRef, bounds }: Camera,
) {
    const active = isFoliaMobileSurface && enabled && anchorY !== null;
    const directory = useChartRow(state => active && state.directory);
    useLayoutEffect(() => {
        if (!active || !view) return;
        // Refit only on entry or resize. Dragging the wall does not change its layout.
        homeAnchorRef.current = anchorY;
        stopCamera();
        moveTo({ x: 0, y: anchorY }, true);
        return () => { homeAnchorRef.current = null; };
    }, [active, view, anchorY, moveTo, stopCamera, homeAnchorRef, directory]);
    return useMemo(() => active && view
        ? fitMobileHome(view, anchorY, rowHeight || BRAVAIS_SEAM_ROW_SPINE_HEIGHT, bottom, bounds)
        : null, [active, view, anchorY, rowHeight, bottom, bounds]);
}
