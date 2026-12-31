import { posterSlots, queueStart } from '../../mobile/posterPacking';
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { usePlayingSongLocatorStore } from '../../../stores/usePlayingSongLocatorStore';
import { useLatticeSettingsStore } from '../../../stores/useLatticeSettingsStore';
import { setLatticeCurrentSongPosterVisible } from '../../../stores/useLatticeControlsStore';
import { resolveWallHandoffRole, useWallHandoffStore } from '../../../stores/useWallHandoffStore';
import { useWallDirection } from '../../mobile/WallOrientation';
import { PosterRail, SongFace, uniqueSongs } from '../../mobile/SongPosters';
import { answerWallLocate, useWallPageKey } from './wallLocate';
import LatticePoster from './LatticePoster';
import type PosterWall from './PosterWall';

const edge = 760;
const rect = { x: 0, y: 0, width: edge, height: edge };
const noExit = () => null;

export default function MobileQueueWall(props: React.ComponentProps<typeof PosterWall>) {
    const { tiles, onPlay, onPlayFromWall, onTogglePlayback, onSeek, onOpenPlayer } = props;
    const songs = useMemo(() => uniqueSongs(tiles, t => t.id), [tiles]);
    const current = songs.find(t => t.section === 'now')?.id;
    const [selected, select] = useState(current);
    const rail = useRef<HTMLDivElement>(null);
    const hero = useRef<HTMLElement>(null);
    const [width, setWidth] = useState(window.innerWidth - 8);
    const drag = useRef(false);
    const follow = useLatticeSettingsStore(s => s.autoFocusOnSongChange);
    const request = usePlayingSongLocatorStore(s => s.request);
    const pageKey = useWallPageKey();
    const session = useWallHandoffStore(s => s.session);
    const index = Math.max(0, songs.findIndex(t => t.id === selected));
    const active = songs[index];
    const landscape = useWallDirection() === 'landscape';
    // Take the closest four neighbors, borrowing from the other end of the
    // window at either boundary. The portrait groups keep their original split.
    const first = landscape ? queueStart(index, songs.length) : index;
    const last = landscape ? Math.min(songs.length, first + 5) : index + 1;
    const neighbors = songs.slice(first, last).map((_, i) => first + i).filter(i => i !== index);
    const mid = Math.ceil(neighbors.length / 2);
    const center = useCallback(() => {
        const view = rail.current;
        const tile = hero.current;
        if (view && tile) view.scrollTop = tile.offsetTop - (view.clientHeight - tile.offsetHeight) / 2;
    }, []);
    const expand = useCallback((id: string) => {
        if (id === active?.id) center();
        else select(id);
    }, [active?.id, center]);

    useLayoutEffect(() => {
        if (!hero.current) return;
        const observer = new ResizeObserver(([entry]) => {
            const next = entry.contentRect.width;
            setWidth(prev => prev === next ? prev : next);
        });
        observer.observe(hero.current);
        return () => observer.disconnect();
    }, [active?.id]);
    useLayoutEffect(() => { center(); }, [center, active?.id, width, landscape]);
    useEffect(() => {
        if (current) select(previous => follow ? current : previous ?? current);
    }, [current, follow]);
    useEffect(() => answerWallLocate(request, pageKey, songs, expand), [request, pageKey, songs, expand]);
    useEffect(() => {
        if (!rail.current || !current) return;
        const tile = Array.from(rail.current.querySelectorAll<HTMLElement>('[data-song-id]'))
            .find(el => el.dataset.songId === current);
        if (!tile) return;
        const observer = new IntersectionObserver(([entry]) => setLatticeCurrentSongPosterVisible(entry.isIntersecting),
            { root: rail.current });
        observer.observe(tile);
        return () => { observer.disconnect(); setLatticeCurrentSongPosterVisible(false); };
    }, [current, active?.id, songs]);
    useEffect(() => useWallHandoffStore.getState().registerLatticePeer({
        getOrigin: () => {
            const r = hero.current?.getBoundingClientRect();
            return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
        },
    }), []);
    useEffect(() => {
        if (session?.phase === 'closing' && resolveWallHandoffRole(session, 'lattice') === 'in') {
            useWallHandoffStore.getState().markLatticeReady(session.id);
        }
    }, [session]);

    const poster = (i: number, style?: React.CSSProperties) => {
        const tile = songs[i];
        return <article data-song-id={tile.id} key={tile.id} style={style}>
            <SongFace title={tile.title} artist={tile.artist} rank={i + 1} cover={tile.coverUrl}
                current={tile.section === 'now'} activate={() => expand(tile.id)} />
        </article>;
    };
    const group = (from: number, to: number) => from < to && <div className="song-grid">
        {posterSlots(to - from).map((style, i) => poster(from + i, style))}
    </div>;
    return <PosterRail viewport={rail} kind="queue">
        {group(0, first)}
        <div className="queue-focus" style={landscape && songs.length < 3 && active?.coverUrl
            ? { '--focus-art': 'url(' + JSON.stringify(active.coverUrl) + ')' } as React.CSSProperties : undefined}>
            {landscape && <div className="queue-neighbors">{neighbors.slice(0, mid).map(i => poster(i))}</div>}
            {active && <article className="song-feature" ref={hero} data-song-id={active.id}>
                <div style={{ width: edge, height: edge, transform: `scale(${width / edge})` }}>
                    <LatticePoster key={active.id} instanceId={active.id} tile={active}
                        rect={rect} gap={0} pixelScale={width / edge * window.devicePixelRatio} expandedSize={edge}
                        entranceDelay={null} mountsInPlace getExitDelay={noExit} handoff={null}
                        expanded reducedMotion isFocused={false} didDragRef={drag} onExpand={expand}
                        onPlay={onPlay} onPlayFromWall={onPlayFromWall} onTogglePlayback={onTogglePlayback}
                        onSeek={onSeek} onOpenPlayer={onOpenPlayer} />
                </div>
            </article>}
            {landscape && <div className="queue-neighbors">{neighbors.slice(mid).map(i => poster(i))}</div>}
        </div>
        {group(last, songs.length)}
    </PosterRail>;
}
