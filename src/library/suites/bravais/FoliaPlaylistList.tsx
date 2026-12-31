import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown, ChevronRight, FileUp, ListMusic, X } from 'lucide-react';
import type { LocalLibraryGroup } from '../../../types';
import { renameFoliaPlaylist, reorderFoliaPlaylists } from '../../../services/foliaPlaylist/foliaPlaylistService';
import DeletePlaylistDialog from '../../../components/folia-playlists/MyPlaylistsDialog';
import './foliaPlaylistList.css';

// src/library/suites/bravais/FoliaPlaylistList.tsx
// 首页「我的歌单」。列表只展示普通歌单，保存顺序时把系统收藏放回最前。
type Props = {
    groups: readonly LocalLibraryGroup[];
    isDaylight: boolean;
    onOpen: (group: LocalLibraryGroup) => void;
    onImport: () => void;
    importing: boolean;
    compact?: boolean;
    visibleIds?: ReadonlySet<string>;
    saved?: boolean;
};

type Row = LocalLibraryGroup & { playlistId: string };
type Drag = { pointer: number; start: number; source: string; over: string; moved: boolean };

export default function FoliaPlaylistList({ groups, isDaylight, onOpen, onImport, importing, compact, visibleIds, saved }: Props) {
    const { t, i18n } = useTranslation();
    const allRows = groups.filter((group): group is Row => Boolean(group.playlistId) && !group.isVirtual);
    const rows = visibleIds ? allRows.filter(row => visibleIds.has(row.playlistId)) : allRows;
    const [expanded, setExpanded] = useState(true);
    const [menu, setMenu] = useState<string>();
    const [editing, setEditing] = useState<string>();
    const [target, setTarget] = useState<string>();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(false);
    const [marker, setMarker] = useState<{ id: string; after: boolean }>();
    const drag = useRef<Drag | null>(null);
    const skipClick = useRef(false);
    const menuRef = useRef<HTMLDivElement>(null);
    const selected = rows.find(row => row.playlistId === target);
    const rename = i18n.language === 'zh-CN' ? '重命名' : t('libraryBravaisCollection.rename');
    const remove = t('localMusic.delete');
    const importLabel = t(importing ? 'localMusic.importingPlaylist' : 'localMusic.importPlaylist');

    useEffect(() => {
        if (!menu) return;
        const outside = (event: Event) => {
            if (!menuRef.current?.contains(event.target as Node)) setMenu(undefined);
        };
        const escape = (event: KeyboardEvent) => {
            if (event.key !== 'Escape') return;
            event.stopPropagation();
            setMenu(undefined);
        };
        document.addEventListener('pointerdown', outside, true);
        document.addEventListener('keydown', escape, true);
        return () => {
            document.removeEventListener('pointerdown', outside, true);
            document.removeEventListener('keydown', escape, true);
        };
    }, [menu]);

    async function save(write: () => Promise<unknown>) {
        if (busy) return;
        setBusy(true);
        setError(false);
        try {
            if (!await write()) setError(true);
        } catch {
            setError(true);
        } finally {
            setBusy(false);
        }
    }

    const start = (event: PointerEvent<HTMLButtonElement>, id: string) => {
        if (event.button !== 0 || !event.isPrimary || busy) return;
        if (visibleIds && event.pointerType === 'touch') {
            skipClick.current = false;
            return;
        }
        skipClick.current = false;
        drag.current = { pointer: event.pointerId, source: id, over: id, start: event.clientY, moved: false };
        event.currentTarget.setPointerCapture(event.pointerId);
    };

    const move = (event: PointerEvent<HTMLButtonElement>) => {
        const state = drag.current;
        if (!state || state.pointer !== event.pointerId) return;
        if (!state.moved && Math.abs(event.clientY - state.start) < 6) return;
        state.moved = true;
        skipClick.current = true;
        const viewport = event.currentTarget.closest<HTMLElement>('.folia-list-rows');
        if (!viewport) return;
        const box = viewport.getBoundingClientRect();
        if (event.clientY < box.top + 14) viewport.scrollTop -= 12;
        if (event.clientY > box.bottom - 14) viewport.scrollTop += 12;
        const elements = Array.from(viewport.querySelectorAll<HTMLElement>('[data-folia-row]'));
        const distance = (el: HTMLElement) => {
            const rect = el.getBoundingClientRect();
            return Math.abs(event.clientY - rect.y - rect.height / 2);
        };
        const nearest = elements.reduce((a, b) => distance(a) < distance(b) ? a : b);
        const id = nearest.dataset.foliaRow;
        if (!id || id === state.over) return;
        state.over = id;
        const index = (key: string) => rows.findIndex(row => row.playlistId === key);
        setMarker(id === state.source ? undefined : { id, after: index(id) > index(state.source) });
    };

    const end = (event: PointerEvent<HTMLButtonElement>) => {
        const state = drag.current;
        if (!state || state.pointer !== event.pointerId) return;
        drag.current = null;
        setMarker(undefined);
        if (event.type !== 'pointerup' || !state.moved || state.source === state.over) return;
        // 捕获指针后，松手位置可能已在歌曲墙上。只接受在列表内完成的拖动。
        const viewport = event.currentTarget.closest<HTMLElement>('.folia-list-rows');
        if (!viewport?.contains(document.elementFromPoint(event.clientX, event.clientY))) return;
        const ids = rows.map(row => row.playlistId);
        const from = ids.indexOf(state.source);
        const to = ids.indexOf(state.over);
        if (from < 0 || to < 0) return;
        ids.splice(from, 1);
        ids.splice(to, 0, state.source);
        const fixed = groups.flatMap(group => group.isVirtual && group.playlistId ? [group.playlistId] : []);
        // Reorder just this directory, retaining the positions of other playlists.
        let index = 0;
        const order = allRows.map(row => !visibleIds || visibleIds.has(row.playlistId) ? ids[index++] : row.playlistId);
        void save(() => reorderFoliaPlaylists([...fixed, ...order]));
    };

    return (
        <div className="folia-list" data-folia-list="">
            {saved && !rows.length && <div className="mh-state">暂无收藏的歌单</div>}
            {!saved && <div className="folia-list-head">
                {!compact && (
                    <button type="button" className="bravais-wide-row is-jump" data-bravais-seam-action="folia-mine"
                        aria-expanded={expanded} onClick={() => setExpanded(value => !value)}>
                        <ListMusic aria-hidden /><span>我的歌单</span>
                        {expanded ? <ChevronDown aria-hidden /> : <ChevronRight aria-hidden />}
                    </button>
                )}
                <button type="button" className="folia-list-icon" aria-label={importLabel} title={importLabel}
                    data-bravais-seam-action="home-folia-import-playlist" onClick={onImport} disabled={importing}>
                    <FileUp size={15} aria-hidden />{compact && importLabel}
                </button>
            </div>}
            {visibleIds && !saved && !rows.length && <div className="mh-state">暂无歌单</div>}
            {expanded && rows.length > 0 && (
                <div className="folia-list-rows" onWheel={event => event.stopPropagation()}>
                    {rows.map(row => {
                        const id = row.playlistId;
                        const requestDelete = () => { setMenu(undefined); setTarget(id); };
                        return (
                            <div key={id} className="folia-list-row" data-folia-row={id}
                                data-drop={marker?.id === id ? (marker.after ? 'after' : 'before') : undefined}
                                onContextMenu={event => {
                                    if (editing === id) return;
                                    event.preventDefault();
                                    event.stopPropagation();
                                    if (!busy) setMenu(id);
                                }}>
                                {menu === id ? (
                                    <div className="folia-list-menu" ref={menuRef} role="menu" aria-label={row.name}>
                                        <button type="button" role="menuitem" data-folia-rename="" autoFocus
                                            onClick={() => { setMenu(undefined); setEditing(id); }}>{rename}</button>
                                        <button type="button" role="menuitem" className="folia-danger" onClick={requestDelete}>{remove}</button>
                                    </div>
                                ) : editing === id ? (
                                    <input autoFocus aria-label={rename} defaultValue={row.name}
                                        onFocus={event => event.currentTarget.select()} onBlur={() => setEditing(undefined)}
                                        onKeyDown={event => {
                                            event.stopPropagation();
                                            if (event.nativeEvent.isComposing) return;
                                            if (event.key === 'Escape') setEditing(undefined);
                                            if (event.key !== 'Enter') return;
                                            event.preventDefault();
                                            const name = event.currentTarget.value.trim();
                                            if (!name) return;
                                            setEditing(undefined);
                                            if (name !== row.name) void save(() => renameFoliaPlaylist(id, name));
                                        }} />
                                ) : (
                                    <>
                                        <button type="button" className="folia-list-name" title={row.name} disabled={busy}
                                            onPointerDown={e => start(e, id)} onPointerMove={move}
                                            onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}
                                            onClick={event => {
                                                if (!event.detail || !skipClick.current) onOpen(row);
                                                skipClick.current = false;
                                            }}>{row.name}</button>
                                        <button type="button" className="folia-list-icon folia-remove" data-folia-delete-playlist=""
                                            title={remove} aria-label={remove + ' · ' + row.name} disabled={busy} onClick={requestDelete}>
                                            <X size={14} aria-hidden />
                                        </button>
                                    </>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}
            {error && <div role="alert" className="folia-danger">{t('status.playlistUpdateFailed')}</div>}
            {selected && (
                <DeletePlaylistDialog target={{ id: selected.playlistId, name: selected.name }}
                    isDaylight={isDaylight} onClose={() => setTarget(undefined)} />
            )}
        </div>
    );
}
