import { mobileCharts } from '../../core/collection/resource/mobileChartCatalog';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Award, Flame, ListMusic, ListPlus, Search, Sparkles, TrendingUp, type LucideIcon } from 'lucide-react';
import type { LocalLibraryGroup, LocalSong } from '../../../types';
import type { FoliaPlaylistSummary } from '../../../types/foliaPlaylist';
import { openFoliaPlaylistDialog } from '../../../components/folia-playlists/foliaPlaylistDialogStore';
import { isFoliaMobileSurface } from '../../../utils/appSurface';
import { useMobileHomePosters } from './useMobileHomePosters';
import { collectionKey } from '../../core/collection/collectionIdentity';
import { showDirectory, useChartRow } from './hotChartState';
import FoliaPlaylistList from './FoliaPlaylistList';
import ThemedDialog from '../../../components/shared/ThemedDialog';
import { useThemeSettingsStore } from '../../../stores/useThemeSettingsStore';
import type { LibraryCollectionDescriptor } from '../../core/collection/collection.contract';
import type { LibraryHiddenScope } from '../../core/directory/directory.contract';
import type { LibraryHomeActionsController, LibraryHomeCard, LibraryHomeListState, LibraryHomeOnlineSource } from '../../core/home/homeModel.contract';
import { useLibraryHomeActions } from '../../core/home/useLibraryHomeActions';
import { resolveLibraryHomeSpecial } from '../../core/home/homeSpecialCards';
import { useLibraryHomeFolia } from '../../core/home/useLibraryHomeFolia';
import { useLibraryHomeListRegistration } from '../../core/home/useLibraryHomeSurfaceRegistration';
import type { LibraryDeclaredActions } from '../../core/suite/suite.contract';
import type { BravaisHomeEntry } from './bravaisHomeModels';
import type { FoliaChartLink } from './foliaHomeSlots';
import type { BravaisHomeChrome } from './useBravaisHomeChrome';
import BravaisHomeDirectory from './BravaisHomeDirectory';
import type { LibraryAccountController } from '../../core/account/account.contract';
import { useBravaisHomeAccount } from './useBravaisHomeAccount';

// src/library/suites/bravais/BravaisHomeFolia.tsx
// 首页 Folia 组（Folia Plus 简化版）：去掉歌单 / 标签二级页签与本页工具，保留「我喜欢」、
// 「我的歌单」、「新建歌单」，以及四个免费榜单（自由音乐公开曲库：热歌榜、新歌榜、原创榜、飙升榜）；
// 账户头像仍保留在宽信息条上。

const MY_PLAYLISTS_LABEL = '我的歌单';

const chartIcons: readonly LucideIcon[] = [Flame, Sparkles, Award, TrendingUp];
const FOLIA_CHARTS = mobileCharts.map((chart, index) => ({ ...chart, icon: chartIcons[index] }));

export const BravaisHomeFolia: React.FC<{
    chrome: BravaisHomeChrome;
    directoryKey: string;
    hiddenScope: LibraryHiddenScope;
    declaredActions: LibraryDeclaredActions;
    isInteractive: boolean;
    homeActions: LibraryHomeActionsController;
    onOpenGridView: (collection: LibraryCollectionDescriptor) => void;
    meta: string;
    playlists: FoliaPlaylistSummary[];
    localSongs: LocalSong[];
    online: LibraryHomeOnlineSource;
    account: LibraryAccountController;
}> = ({ meta, playlists, localSongs, homeActions, onOpenGridView, online, account: accountController, ...common }) => {
    const { t } = useTranslation();
    const onlineAccount = useBravaisHomeAccount(accountController, online);
    const wideAccount = common.chrome.noSources ? null : onlineAccount;
    const isDaylight = useThemeSettingsStore(state => state.isDaylight);
    const [showPlaylists, setShowPlaylists] = useState(false);
    const closePlaylists = useCallback(() => {
        if (isFoliaMobileSurface) showDirectory(false);
        else setShowPlaylists(false);
    }, []);
    const folia = useLibraryHomeFolia({ playlists, localSongs });

    const posters = useMobileHomePosters(playlists, localSongs, common.isInteractive);
    const { savedIds, ownIds } = posters;
    const homeCards = useMemo(() => {
        if (isFoliaMobileSurface) return folia.cards
            .filter(card => resolveLibraryHomeSpecial(card, 'local') === 'local-favorites')
            .map(card => ({ ...card, name: '我喜欢', title: '我喜欢', description: t('libraryBravais.trackCount', { count: card.trackCount ?? 0 }),
                coverUrl: posters.liked, raw: { ...(card.raw as LocalLibraryGroup), name: '我喜欢' } }));
        return folia.cards.map(card =>
            resolveLibraryHomeSpecial(card, 'local') === 'local-favorites' ? card : {
                ...card,
                description: t('libraryBravais.trackCount', { count: card.trackCount ?? 0 }),
            }
        );
    }, [folia.cards, posters.liked, t]);
    const { snapshot: { importingPlaylist } } = useLibraryHomeActions(homeActions);
    const inputRef = useRef<HTMLInputElement>(null);
    const pickFile = useCallback(() => inputRef.current?.click(), []);

    const charts = useMemo<FoliaChartLink[]>(() => FOLIA_CHARTS.map(({ id, name }) => ({
        id,
        name,
        open: () => {
            if (isFoliaMobileSurface) showDirectory(false);
            onOpenGridView({
                id,
                name,
                source: 'online',
                type: 'playlist',
                providerId: 'ziyou',
            });
        },
    })), [onOpenGridView]);

    const wallLinks = useMemo<FoliaChartLink[]>(() => isFoliaMobileSurface ? [
        ...charts.map(chart => ({ ...chart, coverUrl: posters.charts[chart.id] })),
        { id:'saved', directory:'saved', name:'我收藏', subtitle:`${savedIds.size} 个歌单`,
            coverUrl:posters.saved, open:()=>showDirectory('saved') },
        { id:'mine', directory:'mine', name:MY_PLAYLISTS_LABEL, subtitle:`${ownIds.size} 个歌单`,
            coverUrl:posters.mine, open:()=>showDirectory(true) },
    ] : charts, [charts, posters.charts, posters.mine, posters.saved, savedIds, ownIds]);

    const latest = useRef({ homeActions, onOpenGridView });
    latest.current = { homeActions, onOpenGridView };
    const onOpen = useMemo(() => (card: LibraryHomeCard) => {
        if (isFoliaMobileSurface) showDirectory(false);
        latest.current.homeActions.openLocalGroup(card.raw as LocalLibraryGroup, collection => {
            if (isFoliaMobileSurface && resolveLibraryHomeSpecial(card, 'local') === 'local-favorites') {
                useChartRow.setState({ favoriteKey: collectionKey(collection) });
            }
            latest.current.onOpenGridView(collection);
        });
    }, []);

    const openPlaylist = useCallback((group: LocalLibraryGroup) => {
        if (!isFoliaMobileSurface) closePlaylists();
        latest.current.homeActions.openLocalGroup(group, latest.current.onOpenGridView);
    }, [closePlaylists]);
    const listProps = useMemo(() => ({
        groups: folia.groups, isDaylight, onOpen: openPlaylist, onImport: pickFile, importing: importingPlaylist,
    }), [folia.groups, importingPlaylist, isDaylight, openPlaylist, pickFile]);

    const entries = useMemo<BravaisHomeEntry[]>(() => [
        {
            id: 'folia-search',
            label: '搜索歌曲',
            icon: Search,
            beforeShortcuts: true,
            run: () => common.chrome.searchTool.run(),
        },
        ...FOLIA_CHARTS.map((chart, index) => ({
            id: `chart-${chart.id}`,
            label: chart.name,
            icon: chart.icon,
            beforeShortcuts: true,
            dividerAfter: index === FOLIA_CHARTS.length - 1,
            run: () => charts[index].open(),
        })),
        {
            id: 'folia-mine',
            label: MY_PLAYLISTS_LABEL,
            icon: ListMusic,
            inline: <FoliaPlaylistList {...listProps} compact={isFoliaMobileSurface} visibleIds={isFoliaMobileSurface ? ownIds : undefined} />,
            run: () => isFoliaMobileSurface ? showDirectory(true) : setShowPlaylists(true),
        },
        ...(isFoliaMobileSurface ? [{
            id: 'folia-saved',
            label: '我收藏',
            icon: ListMusic,
            inline: <FoliaPlaylistList {...listProps} compact saved visibleIds={savedIds} />,
            run: () => showDirectory('saved'),
        }] : []),
        {
            id: 'home-folia-new-playlist',
            label: t('localMusic.createPlaylist'),
            icon: ListPlus,
            run: () => {
                closePlaylists();
                openFoliaPlaylistDialog('create');
            },
        },
    ], [charts, closePlaylists, common.chrome.searchTool, listProps, ownIds, savedIds, t]);

    useLibraryHomeListRegistration({
        enabled: true,
        getState: (): LibraryHomeListState => ({
            tab: 'folia',
            directoryKey: common.directoryKey,
            hiddenScope: common.hiddenScope,
            sections: [],
            items: folia.cards,
            isLoading: false,
            actions: [
                { id: 'folia-new-playlist', label: t('localMusic.createPlaylist'), disabled: false },
                {
                    id: 'folia-import-playlist' as const,
                    label: t('localMusic.importPlaylist'),
                    disabled: importingPlaylist,
                },
            ],
            batchSelectionType: null,
        }),
        setSection: () => false,
        runAction: id => {
            if (id === 'folia-import-playlist' && !importingPlaylist) {
                pickFile();
                return true;
            }
            if (id !== 'folia-new-playlist') return false;
            openFoliaPlaylistDialog('create');
            return true;
        },
        importPlaylistFile: async file => (await homeActions.importPlaylistFile(file)).ok,
    });

    return (
        <>
            <input
                ref={inputRef}
                type="file"
                hidden
                disabled={importingPlaylist}
                accept=".txt,text/plain,.m3u,.m3u8,.json,audio/x-mpegurl,application/vnd.apple.mpegurl,application/json"
                onChange={event => {
                    const file = event.currentTarget.files?.[0];
                    event.currentTarget.value = '';
                    if (file) void homeActions.importPlaylistFile(file);
                }}
            />
            {showPlaylists && (
                <ThemedDialog isOpen title={MY_PLAYLISTS_LABEL} isDaylight={isDaylight} onClose={closePlaylists}>
                    <FoliaPlaylistList {...listProps} compact />
                    <button type="button" className="folia-mobile-create-playlist" onClick={() => {
                        closePlaylists();
                        openFoliaPlaylistDialog('create');
                    }}>
                        <ListPlus aria-hidden /><span>{t('localMusic.createPlaylist')}</span>
                    </button>
                </ThemedDialog>
            )}
            <BravaisHomeDirectory
                {...common}
                layerKey="home:folia"
                source="local"
                section="folia"
                items={homeCards}
                isLoading={false}
                emptyMessage={t('home.foliaEmpty')}
                meta={meta}
                panelTitle={t('home.foliaTitle')}
                onOpen={onOpen}
                chartsOnly
                actionEntries={entries}
                foliaCharts={wallLinks}
                wideAccount={wideAccount}
            />
        </>
    );
};

export default BravaisHomeFolia;
