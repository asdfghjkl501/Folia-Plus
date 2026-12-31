// src/utils/lyrics/wallLyricStyles.ts
// IDs are persisted in the wall's setting and shared by its two selectors.
export const WALL_LYRIC_STYLES = [
    { id: 'spotlight', label: 'options.wallLyricSpotlight' },
    { id: 'rhythm', label: 'options.wallLyricRhythm' },
    { id: 'neon', label: 'options.wallLyricNeon' },
    { id: 'echo', label: 'options.wallLyricEcho' },
    { id: 'ink', label: 'options.wallLyricInk' },
    { id: 'bounce', label: 'options.wallLyricBounce' },
] as const;

export type WallLyricStyle = typeof WALL_LYRIC_STYLES[number]['id'];

export function findWallLyricStyle(value: string) {
    return WALL_LYRIC_STYLES.find(style => style.id === value);
}
