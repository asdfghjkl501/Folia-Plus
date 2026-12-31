import { isFoliaMobileSurface } from '../../../utils/appSurface';
import type { WallSlot } from '../../../components/wall/wallSlots';
import type { BravaisItem } from './bravaisLayer';
import { BRAVAIS_BLOCK_SHAPE } from './bravaisWallShape';

export type FoliaChartLink = { id: string; name: string; open: () => void; coverUrl?: string; directory?: 'saved' | 'mine'; subtitle?: string };

export const foliaChartKey = (chart: FoliaChartLink) => chart.directory ? `directory:${chart.directory}` : `chart:${chart.id}`;

const FAVORITES_SLOT = '0,0,0';
const CHART_SLOTS = ['0,-1,6', '0,-1,2', '0,0,1', '0,0,3'];
// The mobile wall opens with the square above the hot chart in view.
export const FOLIA_CREDIT_SLOT = isFoliaMobileSurface ? '0,-1,3' : '0,-1,11';

const slotFromKey = (key: string) => {
    const [column, row, index] = key.split(',').map(Number);
    const slot = BRAVAIS_BLOCK_SHAPE.slotAt(column, row, index);
    if (!slot) throw new Error(`Unknown Folia library slot: ${key}`);
    return slot;
};

// Each three-poster band has its own stable addresses beyond the two home rows.
export function mobileExtensionSlot(side: 'above' | 'below', index: number) {
    const band = Math.floor(index / 3);
    const row = side === 'above' ? -2 - band : 1 + band;
    return slotFromKey([0, row, index % 3].join(','));
}

const favoriteSlot = slotFromKey(FAVORITES_SLOT);
const chartSlots = CHART_SLOTS.map(slotFromKey);

// Stable mobile addresses for the two halves of the wall.
const mobileCharts = ['0,-1,6', '-1,-1,3', '-1,-1,7', '-1,-1,6'].map(slotFromKey);
const directories = { saved: slotFromKey('0,0,3'), mine: slotFromKey('-1,0,9') };

export const mobileHomeSlots = {
    charts: mobileCharts, ...directories, liked: favoriteSlot, credit: slotFromKey(FOLIA_CREDIT_SLOT),
};

// 从中间栏旁边的上下两块开始。每圈向左、向上下扩展，已显示的卡片不因追加而换位。
function* personalSlots(): Generator<WallSlot, void> {
    // 列表首项优先用上方大格，矮窗口也能看到靠近中心的标题。
    const top = slotFromKey('-1,-1,3');
    const bottom = slotFromKey('-1,0,9');
    yield top;
    yield bottom;
    for (let ring = 0; ; ring++) {
        const candidates: WallSlot[] = [];
        for (let depth = 0; depth <= ring; depth++) {
            const y = ring - depth;
            for (const row of [-1 - y, y]) {
                candidates.push(...BRAVAIS_BLOCK_SHAPE.blockSlots(-1 - depth, row));
            }
        }
        // 优先填靠近中间的可见格子。距离按最近的边算，避免大海报被小格子挤到屏外。
        const distance = (slot: WallSlot) => (slot.x + slot.width) ** 2
            + (slot.row < 0 ? slot.y + slot.height : slot.y) ** 2;
        candidates.sort((a, b) => distance(a) - distance(b) || b.area - a.area || a.y - b.y);
        for (const slot of candidates) {
            if (slot.key !== top.key && slot.key !== bottom.key) yield slot;
        }
    }
}

export function createFoliaHomeSlots(items: readonly BravaisItem[], charts: readonly FoliaChartLink[]) {
    const tracks = new Map<string, WallSlot>();
    const slots = new Map<string, BravaisItem>();
    const place = (item: BravaisItem, slot: WallSlot) => {
        tracks.set(item.key, slot);
        slots.set(slot.key, item);
    };

    const favorite = items.find(item => item.special === 'local-favorites');
    if (favorite) place(favorite, favoriteSlot);

    const personal = items.filter(item => item.kind === 'playlist' && !item.special && !item.key.startsWith('chart:'));
    const chartLayout = isFoliaMobileSurface ? mobileCharts : chartSlots;
    const itemByKey = new Map(items.map(item => [item.key, item]));
    let chartIndex = 0;
    charts.forEach(chart => {
        const item = itemByKey.get(foliaChartKey(chart));
        const index = chart.directory ? -1 : chartIndex++;
        const slot = chart.directory ? directories[chart.directory] : chartLayout.at(index)
            ?? (isFoliaMobileSurface ? mobileExtensionSlot('above', index - chartLayout.length) : undefined);
        if (item && slot) place(item, slot);
    });

    if (isFoliaMobileSurface) {
        let index = 0;
        for (const item of personal) {
            if (!tracks.has(item.key)) place(item, mobileExtensionSlot('below', index++));
        }
        return { tracks, slots };
    }

    const left = personalSlots();
    for (const item of personal) {
        if (tracks.has(item.key)) continue;
        const slot = left.next();
        if (slot.done) break;
        place(item, slot.value);
    }
    return { tracks, slots };
}
