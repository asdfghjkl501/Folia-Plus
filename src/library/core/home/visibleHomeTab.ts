import type { LibraryHomeTabKey, LibraryHomeTabView } from './homeModel.contract';
import { homeGroupOfTab } from './homeSources';

// Keep the current page if visible. Prefer a usable sibling when hiding an online page.
export const visibleHomeTab = (
    requested: LibraryHomeTabKey,
    tabs: readonly Pick<LibraryHomeTabView, 'key' | 'disabledReason'>[],
): LibraryHomeTabKey => {
    if (tabs.some(tab => tab.key === requested)) return requested;
    const group = homeGroupOfTab(requested);
    return tabs.find(tab => !tab.disabledReason && homeGroupOfTab(tab.key) === group)?.key
        ?? tabs.find(tab => !tab.disabledReason)?.key
        ?? tabs[0]?.key
        ?? requested;
};
