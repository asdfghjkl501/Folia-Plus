import { posterSlots } from '../../../components/mobile/posterPacking';
import { WallOrientation } from '../../../components/mobile/WallOrientation';
import React, { useLayoutEffect, useMemo, useRef, type ReactNode } from 'react';
import { Star } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { PosterRail, SongFace, uniqueSongs } from '../../../components/mobile/SongPosters';
import type { BravaisLayer } from './bravaisLayer';
import { useChartRow } from './hotChartState';
import { useChartPosterGap } from './useChartPosterGap';

export function MobileChartPosters({ layer, children }: { layer?: BravaisLayer | null; children: ReactNode }) {
    const directory = useChartRow(state => state.directory);
    if (!layer) return <>{directory && <WallOrientation />}{children}</>;
    return <ChartRail layer={layer} key={layer.key}>{children}</ChartRail>;
}

function ChartRail({ layer, children }: { layer: BravaisLayer; children: ReactNode }) {
    const { t } = useTranslation();
    const rail = useRef<HTMLDivElement>(null);
    const songs = useMemo(() => uniqueSongs(layer.items.filter(i => i.kind === 'track'), i => i.playbackKey || i.key), [layer.items]);
    // Keep the first pair and trio together above the panel. Short lists share both sides.
    const split = songs.length >= 8 ? 5 : Math.ceil(songs.length / 2);
    useChartPosterGap(rail);
    const destination = useChartRow(s => s.poster);
    useLayoutEffect(() => {
        const node = rail.current;
        if (!node || !destination) return;
        const target = Array.from(node.querySelectorAll<HTMLElement>('[data-song-id]'))
            .find(el => el.dataset.songId === destination);
        if (target) target.scrollIntoView({ block: 'center', inline: 'nearest' });
        useChartRow.setState({ poster: undefined });
    }, [destination, songs]);

    function rows(from: number, to: number) {
        const slots = posterSlots(to - from);
        return <div className="song-grid">
            {songs.slice(from, to).map((item, index) => <article key={item.key} style={slots[index]} data-library-entry={item.key}
                data-song-id={item.playbackKey || item.key} data-bravais-kind="track">
                <SongFace title={item.title} artist={item.subtitle} rank={from + index + 1}
                    current={item.key === layer.nowPlayingKey} disabled={item.unavailable}
                    cover={item.coverUrl} activate={() => layer.onPlayItem?.(item.key)}>
                    {layer.canSaveItemToPlaylist?.(item.key) &&
                        <button className="song-save" type="button" aria-label={t('playlist.saveToPlaylist')}
                            onClick={() => layer.onSaveItemToPlaylist?.(item.key)}><Star size={24}/></button>}
                </SongFace>
            </article>)}
        </div>;
    }

    return <PosterRail kind="chart" viewport={rail}>
        <div className="chart-lead">{rows(0, split)}</div>
        {children}
        <div className="chart-tail">{rows(split, songs.length)}</div>
    </PosterRail>;
}
