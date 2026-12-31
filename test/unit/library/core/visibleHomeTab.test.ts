import { describe, expect, it } from 'vitest';
import { visibleHomeTab } from '@/library/core/home/visibleHomeTab';

// The same resolver runs on preference changes and on the first render after restart.
describe('active home tab', () => {
    it.each(['local', 'navidrome', 'playlist', 'explore', 'radio', 'albums'] as const)('replaces a hidden %s page', key => {
        expect(visibleHomeTab(key, [{ key: 'folia' }])).toBe('folia');
    });
    it('skips unavailable pages and keeps the fallback after restart', () => {
        const tabs = [{ key: 'playlist', disabledReason: 'Offline' }, { key: 'local' }] as const;
        const fallback = visibleHomeTab('folia', tabs);
        expect(fallback).toBe('local');
        expect(visibleHomeTab(fallback, [{ key: 'folia' }, ...tabs])).toBe('local');
    });
    it('prefers an available sibling inside the online group', () => {
        expect(visibleHomeTab('radio', [{ key: 'local' }, { key: 'albums' }])).toBe('albums');
    });
    it('can still show the unavailable reason when all visible sources are unavailable', () => {
        expect(visibleHomeTab('local', [{ key: 'playlist', disabledReason: 'Offline' }])).toBe('playlist');
    });
});
