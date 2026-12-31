import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, ArrowUpRight, AudioLines, ChevronRight, CirclePlus, Disc3, Heart, House, Library, ListMusic, Music2, Play, Plus, Search, Settings2, Shuffle } from 'lucide-react';
import { useBravaisStageStore } from '../../library/suites/bravais/bravaisStageStore';
import type { BravaisLayer } from '../../library/suites/bravais/bravaisLayer';
import { useSearchNavigationStore } from '../../stores/useSearchNavigationStore';
import { useAppViewStore } from '../../stores/useAppViewStore';
import { MobileTransport, Cover, Meta } from './MobileTransport';
import './touch.css';

type ChartList = { musicList?: { artwork?: string }[] };

// The /ziyou catalogue service configured by runtime-config.js serves chart artwork under /list.
// The Android package points webSources at the embedded upstream module instead, which has no such
// endpoint: there the covers already arrive on the chart links, so the lookup is skipped.
function ziyouServiceBase(): string | null {
    const sources = typeof window === 'undefined' ? undefined : window.__FOLIA_RUNTIME_CONFIG__?.webSources;
    const entry = Array.isArray(sources)
        ? sources.find(source => source.module.includes('ziyou'))
        : undefined;
    if (!entry) return '/ziyou';
    if (entry.module.includes('embedded')) return null;
    return (entry.apiBase.trim() || '/ziyou').replace(/\/+$/, '');
}

function Sleeve({ id, cover }: { id: string; cover?: string }) {
    const [artwork,setArtwork] = useState('');
    useEffect(() => {
        if (cover) return;
        const base = ziyouServiceBase();
        if (!base) return;
        const controller = new AbortController();
        // Artwork comes from the same public catalogue as the chart.
        fetch(base + '/list?id=' + encodeURIComponent(id), {signal: controller.signal, credentials:'omit'})
            .then(response => response.ok ? response.json() as Promise<ChartList | null> : null)
            .then((data) => {
                const covers = data?.musicList?.filter(song => song.artwork);
                const row = covers?.[id==='19723756' && covers.length>1 ? 1 : 0];
                const url = row?.artwork;
                if (typeof url === 'string' && url.startsWith('https://') && !controller.signal.aborted) setArtwork(url);
            }).catch(() => undefined);
        return () => controller.abort();
    }, [cover, id]);
    const url = cover || artwork;
    return <><span className="fm-record" /><span className="fm-sleeve">
        {url ? <img alt="" referrerPolicy="no-referrer" src={url} /> : <Disc3 />}
    </span></>;
}

function LibraryPage({ home, mine, showMine, search }: {
    home: BravaisLayer; mine:boolean; showMine:()=>void; search:()=>void;
}) {
    const {t} = useTranslation();
    const menu = home.seam.home;
    const settings = menu?.tools.find(item=>item.id==='settings');
    const create = menu?.entries?.find(item=>item.id==='home-folia-new-playlist');
    const manage = menu?.entries?.find(item=>item.id==='folia-mine');
    const rows = home.items.filter(item=>!item.key.startsWith('chart:') && item.kind==='playlist');
    return <>
        <header className="fm-head">
            <h1><AudioLines />{mine ? manage?.label : <>Folia<sup>+</sup></>}</h1>
            <button aria-label={t('libraryBravaisHome.search')} onClick={search}><Search /></button>
            {settings && <button aria-label={settings.label} onClick={()=>settings.run()}><Settings2 /></button>}
        </header>
        {!mine && <>
            <div className="fm-heading" style={{marginTop:0}}><h2>{t('mobile.charts')}</h2><small>{home.items.find(row=>row.key.startsWith('chart:'))?.subtitle}</small></div>
            <div className="fm-grid">
                {home.foliaCharts?.map(chart=><button className="fm-card" data-chart={chart.id} key={chart.id} onClick={chart.open}>
                    <Sleeve id={chart.id} cover={chart.coverUrl} /><strong>{chart.name}</strong><span className="fm-mark"><ArrowUpRight /></span>
                </button>)}
            </div>
        </>}
        <div className="fm-heading">
            <h2>{mine ? t('home.playlists') : manage?.label}</h2>
            {mine ? <button onClick={manage?.run}>{t('mobile.manage')}<ChevronRight /></button>
                : <button onClick={showMine}>{t('mobile.all')}<ChevronRight /></button>}
        </div>
        {rows.slice(0,mine ? undefined : 3).map(row=><div key={row.key} className="fm-row">
            <button className="fm-main" onClick={()=>home.onOpenItem?.(row.key)}>
                <Cover url={row.coverUrl} fallback={row.special ? <Heart fill="currentColor"/> : <ListMusic />} />
                <Meta name={row.title} artist={row.trackCountLabel || (row.subtitle!==row.title ? row.subtitle : '')} /><ChevronRight />
            </button>
        </div>)}
        {create && <div className="fm-row"><button className="fm-main" onClick={create.run}>
            <span className="fm-pic"><Plus /></span><span className="fm-meta">{create.label}</span>
        </button></div>}
        {mine && <div className="fm-bar">{home.seam.tabs?.filter(tab=>!tab.active).map(tab=>
            <button key={tab.key} disabled={tab.disabled} onClick={()=>home.seam.onSelectTab?.(tab.key)}>{tab.label}</button>)}</div>}
    </>;
}

function Tracks({layer}: {layer:BravaisLayer}) {
    const {t} = useTranslation();
    const {seam,items} = layer;
    return <>
        <header className="fm-head"><button aria-label={t('ui.back')} onClick={layer.onBack}><ArrowLeft /></button>
            <h1>{seam.title==='Liked Songs' ? t('mobile.liked') : seam.title}</h1><small>{seam.meta}</small></header>
        <div className="fm-bar">
            <button className="fm-primary" disabled={!seam.onPlayScope} onClick={seam.onPlayScope}><Play fill="currentColor" />{t('home.playAll')}</button>
            <button disabled={!seam.onShuffleScope} onClick={seam.onShuffleScope}><Shuffle />{t('playlist.shufflePlay')}</button>
        </div>
        {items.length===0 && <p className="fm-note">{layer.locate?.cardsStillArriving ? t('home.loading') :
            layer.locate?.hasReadFailed ? t('mobile.failed') : t('mobile.empty')}</p>}
        <div>{items.map((row,index)=>{
            const active = row.key===layer.nowPlayingKey;
            return <div className={'fm-row'+(active?' fm-active':'')} key={row.key}>
                <button className="fm-main" data-track={row.key} aria-current={active} disabled={row.unavailable}
                    onClick={()=>layer.onPlayItem?.(row.key)}>
                    <span className="fm-num">{active ? <AudioLines /> : index+1}</span>
                    <Cover url={row.coverUrl} fallback={<Music2 />} /><Meta name={row.title} artist={row.subtitle} />
                </button>
                {layer.canSaveItemToPlaylist?.(row.key) && <button className="fm-extra" aria-label={t('localMusic.addToPlaylist')}
                    onClick={()=>layer.onSaveItemToPlaylist?.(row.key)}><CirclePlus /></button>}
            </div>;
        })}</div>
    </>;
}

export default function TouchLibrary() {
    const { t } = useTranslation();
    const home = useBravaisStageStore(state=>state.home?.layer);
    const top = useBravaisStageStore(state=>state.top?.layer);
    const view = useAppViewStore(state=>state.view);
    const searching = useSearchNavigationStore(state=>state.isSearchOpen);
    const [tab,setTab]=useState<'home'|'search'|'mine'>('home');
    const [query,setQuery]=useState('');
    const [expanded,setExpanded]=useState(false);
    const collection = top?.surface==='collection' ? top : null;
    if (!home?.foliaCharts || searching || view!=='home' || (top && !collection)) return null;
    function select(target:typeof tab) {
        if (collection) collection.onBack?.();
        setTab(target);
    }
    const search = home.seam.home?.search;
    return <div className="fm" data-touch-library="">
        <div className="fm-page" aria-hidden={expanded} key={collection?.key || tab}>
            {collection ? <Tracks layer={collection}/> : tab==='search' ?
                <><header className="fm-head"><h1>{search?.title}</h1></header>
                    <form onSubmit={e=>{e.preventDefault(); if (query.trim()) search?.onSubmit(query.trim());}}>
                        <Search /><input type="search" aria-label={search?.title} enterKeyHint="search" autoFocus
                            value={query} onChange={e=>setQuery(e.target.value)} placeholder={search?.placeholder}/>
                        <button aria-label={search?.submitLabel} disabled={!query.trim()}><ArrowUpRight /></button>
                    </form></> :
                <LibraryPage home={home} mine={tab==='mine'} showMine={()=>select('mine')} search={()=>select('search')} />}
        </div>
        <div className="fm-foot">
            <MobileTransport expanded={expanded} expand={setExpanded}/>
            <nav className="fm-tabs" aria-hidden={expanded}>
                <button aria-current={!collection && tab==='home'} onClick={()=>select('home')}><House />{t('mobile.home')}</button>
                <button aria-current={!collection && tab==='search'} onClick={()=>select('search')}><Search />{t('libraryBravaisHome.search')}</button>
                <button aria-current={!collection && tab==='mine'} onClick={()=>select('mine')}><Library />{t('mobile.mine')}</button>
            </nav>
        </div>
    </div>;
}

