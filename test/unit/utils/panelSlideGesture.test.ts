import { describe, expect, it } from 'vitest';
import { panelSlideIntent, PANEL_SLIDE_TRIGGER_PX } from '../../../src/utils/panelSlideGesture';

// The wall and player should classify the same motion identically.
describe('lyric style slide', () => {
    it('preserves a click with minor pointer jitter', () => {
        expect(panelSlideIntent(0, 0)).toBe('press');
        expect(panelSlideIntent(-6, 4)).toBe('press');
    });

    it('ignores vertical, rightward and steep diagonal drags', () => {
        expect(panelSlideIntent(50, 0)).toBe('other');
        expect(panelSlideIntent(-40, 48)).toBe('other');
        expect(panelSlideIntent(0, -60)).toBe('other');
    });

    it('only opens when a leftward drag reaches the threshold', () => {
        expect(panelSlideIntent(-10, 2)).toBe('slide');
        expect(panelSlideIntent(1 - PANEL_SLIDE_TRIGGER_PX, 0)).toBe('slide');
        expect(panelSlideIntent(-PANEL_SLIDE_TRIGGER_PX, 0)).toBe('open');
        expect(panelSlideIntent(-72, -18)).toBe('open');
    });
});
