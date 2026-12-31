import { describe, expect, it, vi } from 'vitest';
import type { BravaisItem } from '@/library/suites/bravais/bravaisLayer';
import { createFoliaHomeSlots, foliaChartKey, mobileExtensionSlot } from '@/library/suites/bravais/foliaHomeSlots';
import { fitMobileHome } from '@/library/suites/bravais/useMobileHomeSlots';

vi.mock('@/utils/appSurface', () => ({ isFoliaMobileSurface: true }));

describe('mobile home extensions', () => {
    it.each([[320, 568], [412, 888], [430, 932]])('keeps a bounded set of unique frames at %i x %i', (width, height) => {
        const view = { width, height, scale: 0.5 };
        const layout = (y: number) => fitMobileHome(view, 0, 52, 95, { top: y - height, bottom: y + height });
        const home = layout(0);
        for (const y of [-100000, 0, 100000]) {
            const slots = layout(y);
            expect(slots.slice(0, 8)).toEqual(home.slice(0, 8));
            expect(new Set(slots.map(s => s.key)).size).toBe(slots.length);
            expect(slots.length).toBeLessThan(70);
            expect(slots.some(s => s.y <= y + 50 && s.y + s.height > y + 50)).toBe(true);
            for (const s of slots) {
                expect(s.x).toBeGreaterThanOrEqual(-width);
                expect(s.x + s.width).toBeLessThanOrEqual(width);
                expect(slots.some(o => o !== s && s.x < o.x + o.width && o.x < s.x + s.width
                    && s.y < o.y + o.height && o.y < s.y + s.height)).toBe(false);
            }
        }
    });

    it('keeps empty addresses unassigned until distinct content arrives', () => {
        const links = ['1', '2', '3', '4', '5'].map(id => ({ id, name: id, open: () => {} }));
        const cards = links.map<BravaisItem>(link => ({
            key: foliaChartKey(link), title: link.name, kind: 'playlist', badge: '', subtitle: '',
        }));
        const above = mobileExtensionSlot('above', 0).key;
        const below = mobileExtensionSlot('below', 0).key;
        const initial = createFoliaHomeSlots(cards.slice(0, 4), links.slice(0, 4));
        expect(initial.slots.has(above)).toBe(false);
        expect(initial.slots.has(below)).toBe(false);
        const playlist = { ...cards[0], key: 'new', title: 'New playlist', coverUrl: 'cover.jpg' };
        const filled = createFoliaHomeSlots([...cards, playlist], links);
        expect(filled.slots.get(above)).toBe(cards[4]);
        expect(filled.slots.get(below)).toBe(playlist);
        expect(filled.slots.size).toBe(6);
    });
});
