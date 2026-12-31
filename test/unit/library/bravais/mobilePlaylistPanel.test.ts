import { describe, expect, it } from 'vitest';
import { mobilePanelHeight, isSongList, showDirectory, useChartRow } from '@/library/suites/bravais/hotChartState';

describe('mobile playlist panel', () => {
    it.each(['online:ziyou:playlist:3778678', 'online:new-provider:playlist:new-chart',
        'local:playlist:new-list', 'navidrome:playlist:new-list'])('recognizes %s without a title or ID allowlist', key => {
        expect(isSongList(key)).toBe(true);
    });
    it.each(['home:folia', 'online:ziyou:album:playlist', 'local:artist:abc'])('leaves %s alone', key => {
        expect(isSongList(key)).toBe(false);
    });
    it.each([320, 375, 499, 500, 568, 640, 812, 932, 1024])('fits the usable height of %ipx', height => {
        const panel = mobilePanelHeight(height);
        expect(panel).toBeGreaterThanOrEqual(180);
        expect(panel).toBeLessThanOrEqual(height - 128);
        expect(panel).toBeLessThanOrEqual(620);
    });
    it('starts each directory at the default height and first page', () => {
        for (const directory of ['saved', true] as const) {
            useChartRow.setState({ songOffset: 10, size: 'closed' });
            showDirectory(directory);
            expect(useChartRow.getState()).toMatchObject({ directory, songOffset: 0, size: 'normal' });
        }
        showDirectory(false);
        expect(useChartRow.getState().directory).toBe(false);
    });
});
