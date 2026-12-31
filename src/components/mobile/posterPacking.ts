import type { CSSProperties } from 'react';

// Each full landscape band is two rows with one double-size square.
// Rebalance the last band when the next row would contain just one or two songs.
export function posterBands(count: number, columns: 3 | 5 | 6) {
    const bands: { columns: number; count: number; large: number }[] = [];
    const bandSize = columns === 3 ? 5 : columns * 2 - 3;
    const row = (size: number) => bands.push({ columns: size, count: size, large: -1 });
    while (count >= bandSize) {
        const rest = count - bandSize;
        if (columns === 3) {
            if (rest === 1) {
                row(2);
                row(2);
                row(2);
                return bands;
            }
            row(2);
            row(3);
        } else {
            if (rest === 1 || rest === 2) break;
            bands.push({ columns, count: bandSize, large: bands.length % 2 ? columns - 2 : 0 });
        }
        count = rest;
    }
    if (count > columns) {
        row(Math.ceil(count / 2));
        row(Math.floor(count / 2));
    } else if (count) row(count);
    return bands;
}

// Sixty tracks divide exactly into one through six equal columns, including gutters.
// All three placements live on the same element so rotating never remounts a cover.
function placements(count: number, columns: 3 | 5 | 6) {
    return posterBands(count, columns).flatMap(band =>
        Array.from({ length: band.count }, (_, index) => {
            const span = index === band.large ? 2 : 1;
            return 'span ' + span + ' / span ' + (60 / band.columns * span);
        }));
}

export function posterSlots(count: number) {
    const portrait = placements(count, 3);
    const landscape = placements(count, 5);
    const wide = placements(count, 6);
    return portrait.map((area, i) => ({
        '--poster-portrait': area,
        '--poster-landscape': landscape[i],
        '--poster-wide': wide[i],
    } as CSSProperties));
}

// Move the five-song window to the boundary rather than leave an isolated
// one- or two-song strip above or below it.
export function queueStart(index: number, length: number) {
    const start = Math.max(0, Math.min(index - 2, length - 5));
    if (start < 3 && index < 5) return 0;
    if (length - start - 5 < 3 && index >= length - 5) return Math.max(0, length - 5);
    return start;
}
