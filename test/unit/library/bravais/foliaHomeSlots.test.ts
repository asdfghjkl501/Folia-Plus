import { describe, expect, it } from 'vitest';
import { createFoliaHomeSlots, foliaChartKey, FOLIA_CREDIT_SLOT } from '@/library/suites/bravais/foliaHomeSlots';
import type { BravaisItem } from '@/library/suites/bravais/bravaisLayer';

// test/unit/library/bravais/foliaHomeSlots.test.ts
// 首页左边放用户歌单，右边收藏、榜单与署名的格位保持固定。
const charts = ['3778678', '3779629', '2884035', '19723756'].map(id => ({ id, name: id, open: () => {} }));
const card = (key: string): BravaisItem => ({ key, kind: 'playlist', title: key, subtitle: '', badge: '' });
const favorite: BravaisItem = { ...card('favorite'), special: 'local-favorites' };
const right = [favorite, ...charts.map(chart => card(foliaChartKey(chart)))];

describe('Folia Plus home posters', () => {
    it('keeps the four charts, credit and favorite on the right even with matching names', () => {
        const personal = ['existing', 'new', 'imported'].map(key => ({ ...card(key), title: favorite.title }));
        const { tracks, slots } = createFoliaHomeSlots([...personal, ...right], charts);
        expect(slots.size).toBe(8);
        expect(tracks.get('existing')?.key).toBe('-1,-1,3');
        expect(tracks.get('new')?.key).toBe('-1,0,9');
        expect(right.map(item => tracks.get(item.key)?.key)).toEqual(['0,0,0', '0,-1,6', '0,-1,2', '0,0,1', '0,0,3']);
        expect(slots.has(FOLIA_CREDIT_SLOT)).toBe(false);
        expect(personal.map(item => tracks.get(item.key)?.column)).toEqual([-1, -1, -1]);
    });

    it('shows an empty playlist with no favorite and leaves the right side alone', () => {
        const { slots, tracks } = createFoliaHomeSlots([card('new')], charts);
        expect(slots.size).toBe(1);
        expect(tracks.get('new')!.x + tracks.get('new')!.width).toBeLessThanOrEqual(0);
        expect(createFoliaHomeSlots(right, charts).slots.size).toBe(5);
    });

    it('places each playlist once, retains its position on append, and follows a changed order', () => {
        const personal = Array.from({ length: 250 }, (_, i) => card('user-' + i));
        const first = createFoliaHomeSlots(personal.slice(0, 4), charts);
        const all = createFoliaHomeSlots([...right, ...personal], charts);
        expect(all.slots.size).toBe(255);
        for (const item of personal) {
            const slot = all.tracks.get(item.key)!;
            expect(slot.x + slot.width).toBeLessThanOrEqual(0);
            expect(all.slots.get(slot.key)).toBe(item);
        }
        for (const [key, slot] of first.tracks) expect(all.tracks.get(key)?.key).toBe(slot.key);
        const moved = createFoliaHomeSlots([personal[2], personal[0], ...right], charts);
        expect(moved.tracks.get('user-2')).toEqual(first.tracks.get('user-0'));
        expect(moved.tracks.has('user-1')).toBe(false);
    });
});
