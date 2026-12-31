import React, { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { AudioLines, ChevronDown, ChevronLeft, ChevronRight, Music2, Play, Shuffle } from 'lucide-react';
import type { BravaisLayer } from './bravaisLayer';
import { showDirectory, useChartRow } from './hotChartState';
import { BravaisSeamSpineRow } from './BravaisSeamRow';
import { MobileWallLight } from './MobileWallLight';
import './mobileChartRow.css';

export function MobileChartRow({layer,actions,directory}: {
    directory: boolean;
    layer: BravaisLayer;
    actions: React.ComponentProps<typeof BravaisSeamSpineRow>['actions'];
}) {
    const {t} = useTranslation();
    const size = useChartRow(state=>state.size);
    // Remember the first song of the requested page across both page sizes.
    const pageSize = useChartRow(state => state.landscape ? 5 : 10);
    const offset = useChartRow(state => state.songOffset);
    const page = Math.floor(offset / pageSize);
    const setPage = (next: number) => useChartRow.setState({ songOffset: next * pageSize });
    const open = size!=='closed';
    const hide = () => useChartRow.setState({ size: 'closed' });
    const back = directory ? () => showDirectory(false) : layer.onBack;
    const menu = directory ? layer.seam.home?.entries : undefined;
    const saved = useChartRow(state=>state.directory==='saved');
    const mine = menu?.find(entry=>entry.id===(saved ? 'folia-saved' : 'folia-mine'));
    const create = menu?.find(entry=>entry.id==='home-folia-new-playlist');
    const favorite = useChartRow(state => state.favoriteKey === layer.key);
    const title = mine?.label ?? (favorite ? '我喜欢' : layer.seam.title);
    const list = useRef<HTMLOListElement>(null);
    const total = layer.items.length;
    const pages = Math.max(1, Math.ceil(total/pageSize));
    const index = Math.min(page, pages-1);
    const first = index*pageSize;
    const entries = layer.items.slice(first, first+pageSize);
    const status = layer.seam.collection?.status;
    const playing = layer.nowPlayingKey;

    useEffect(()=>{
        if(list.current) list.current.scrollTop=0;
    },[index,open,pageSize]);

    if (!open) {
        const collapsedLayer = {
            ...layer,
            onDone: back,
            seam: {
                ...layer.seam, title,
                ...(directory ? { meta: '', onPlayScope: undefined, onShuffleScope: undefined } : {}),
            },
        };
        const expand = () => useChartRow.setState({ size: 'normal' });
        return (
            <div className="mh-collapsed" onClick={event => {
                if (!(event.target as Element).closest('button, input, a')) expand();
            }}>
                <BravaisSeamSpineRow layer={collapsedLayer} actions={{
                    ...actions,
                    setLevel: level => level === 'full' ? expand() : actions.setLevel(level),
                }} />
            </div>
        );
    }
    return <section id="mobile-hot-chart" className="mh-sheet" data-size={size} data-directory={directory || undefined}
        aria-label={title} onKeyDown={event=>{
            if(event.key==='Escape'){ event.stopPropagation(); hide(); }
        }}>
        <header>
            <button type="button" aria-label={t('ui.back')} onClick={back}><ChevronLeft/></button>
            <button type="button" className="mh-title" title={title} onClick={hide}><span>{title}</span></button>
            <span className="mh-count">{!directory && layer.seam.meta}</span>
            {!directory && <>
                <button type="button" aria-label={t('home.playAll')} onClick={layer.seam.onPlayScope}
                    disabled={!layer.seam.onPlayScope}><Play size={17}/></button>
                <button type="button" aria-label={t('playlist.shufflePlay')} onClick={layer.seam.onShuffleScope}
                    disabled={!layer.seam.onShuffleScope}><Shuffle size={18}/></button></>}
            <MobileWallLight />
            <button type="button" data-fold="" aria-label={t('mobile.hideChart')} onClick={hide}><ChevronDown/></button>
        </header>
        {directory ? <>
            <div className="mh-directory" key={mine?.id}>{mine?.inline}</div>
            <footer>{!saved && create && <button type="button" onClick={()=>create.run()}><Music2/>{create.label}</button>}</footer>
        </> : <>
            {total ? <ol start={first+1} ref={list}>
                {entries.map((item,offset)=>{
                    const rank=first+offset+1;
                    const current=playing===item.key;
                    return <li key={item.key}>
                        <button type="button" className="mh-song" aria-current={current} disabled={item.unavailable}
                            onClick={()=>layer.onPlayItem?.(item.key)}>
                            <span className="mh-rank" data-top={rank<=3}>
                                {current ? <AudioLines size={16}/> : String(rank).padStart(2,'0')}
                            </span>
                            <span className="mh-art"><Music2 size={16}/>
                                {item.coverUrl && <img alt="" src={item.coverUrl} referrerPolicy="no-referrer"
                                    onError={event=>{event.currentTarget.hidden=true;}}/>}
                            </span>
                            <span className="mh-copy"><b>{item.title}</b><small>{item.subtitle}</small></span>
                            <span className="mh-time">{item.durationLabel}</span>
                        </button>
                    </li>;
                })}
            </ol> : <div className="mh-state" role="status">
                {status?.text || t(layer.locate?.cardsStillArriving?'home.loading':'mobile.empty')}
                {status?.action && <button type="button" onClick={status.action.run}>{status.action.label}</button>}
            </div>}
            <footer>
                <button type="button" data-prev="" disabled={index===0} onClick={()=>setPage(index-1)}>
                    <ChevronLeft/>{t('mobile.prevPage')}
                </button>
                <span aria-live="polite"><b>{index+1}</b> / {pages}</span>
                <button type="button" data-next="" disabled={index>=pages-1} onClick={()=>setPage(index+1)}>
                    {t('mobile.nextPage')}<ChevronRight/>
                </button>
            </footer>
        </>}
    </section>;
}
