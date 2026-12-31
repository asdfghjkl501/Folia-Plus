import React, { useEffect, useState } from 'react';
import { ChevronDown, Disc3, Mic2, Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { currentTime } from '../../stores/motionSignals';
import { selectDisplayCoverUrl, selectDisplayDuration, selectDisplayPlayerState, selectDisplaySong, usePlaybackStore } from '../../stores/usePlaybackStore';
import { PlayerState } from '../../types';
import { mobileActions } from './mobileActions';

export function Cover({url,fallback}: {url?:string|null;fallback?:React.ReactNode}) {
    const [failed,setFailed] = useState('');
    return <span className="fm-pic">{url && url!==failed ?
        <img loading="lazy" referrerPolicy="no-referrer" src={url} alt="" onError={()=>setFailed(url)}/> : fallback || <Disc3/>}</span>;
}

export function Meta({name,artist}:{name:string;artist:string}) {
    return <span className="fm-meta"><b>{name}</b>{artist && <small>{artist}</small>}</span>;
}

function clock(time:number) {
    const value = Math.floor(Math.max(0,time));
    return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, '0')}`;
}

function Position({expanded}:{expanded:boolean}) {
    const {t}=useTranslation();
    const duration = usePlaybackStore(selectDisplayDuration);
    const end = Number.isFinite(duration) ? Math.max(0,duration) : 0;
    const [time,setTime]=useState(currentTime.get());
    const [draft,setDraft]=useState<number|null>(null);
    useEffect(()=>{
        let last=-1;
        return currentTime.on('change',value=>{
            const tick=Math.floor(value*4);
            if(tick!==last){ last=tick; setTime(tick/4); }
        });
    },[]);
    const shown = Math.min(end,draft??time);
    if(!expanded) return <progress aria-label={t('mobile.position')} value={shown} max={end||1}/>;
    return <div>
        <input type="range" className="fm-seek" min={0} max={end} step={0.1} disabled={!end}
            aria-label={t('mobile.position')} value={shown}
            onChange={e=>setDraft(e.currentTarget.valueAsNumber)}
            onPointerCancel={()=>setDraft(null)}
            onPointerUp={e=>{mobileActions()?.seek(e.currentTarget.valueAsNumber);setDraft(null);}}
            onKeyUp={e=>{mobileActions()?.seek(e.currentTarget.valueAsNumber);setDraft(null);}}/>
        <div className="fm-line"><span>{clock(shown)}</span><span>{clock(end)}</span></div>
    </div>;
}

export function MobileTransport({expanded,expand}:{expanded:boolean;expand:(value:boolean)=>void}) {
    const {t}=useTranslation();
    const song=usePlaybackStore(selectDisplaySong);
    const playing=usePlaybackStore(selectDisplayPlayerState)===PlayerState.PLAYING;
    const url=usePlaybackStore(selectDisplayCoverUrl);
    const [lyrics,setLyrics]=useState(false);
    const line = usePlaybackStore(state=>state.currentLineIndex);
    const words = usePlaybackStore(state=>state.lyrics?.lines);
    if(!song) return null;
    const meta=<Meta name={song.name} artist={song.artists.map(a=>a.name).join(' / ')}/>;
    const toggle=<button className={expanded?'fm-primary':''} data-touch="toggle" aria-label={t(playing?'player.pause':'player.play')}
        onClick={()=>mobileActions()?.toggle()}>{playing?<Pause fill="currentColor"/>:<Play fill="currentColor"/>}</button>;
    const next=<button data-touch="next" aria-label={t('ui.nextTrack')} onClick={()=>mobileActions()?.next()}><SkipForward fill="currentColor"/></button>;
    if (!expanded) return <div className="fm-mini">
        <button className="fm-main" onClick={()=>expand(true)}><Cover url={url}/>{meta}</button>
        {toggle}{next}<Position expanded={false}/>
    </div>;
    return <div className="fm-full" role="dialog" aria-label={t('scratchpad.nowPlaying')}>
        {url && <img className="fm-haze" src={url} alt="" referrerPolicy="no-referrer"/>}
        <header><button aria-label={t('ui.back')} onClick={()=>expand(false)}><ChevronDown/></button>
            <b>{t('scratchpad.nowPlaying')}</b>
            <button aria-label={t('options.lyrics')} aria-pressed={lyrics} onClick={()=>setLyrics(!lyrics)}><Mic2/></button>
        </header>
        {lyrics ? <div className="fm-lyrics">
            {words?.length ? words.slice(Math.max(0,line-2),Math.max(0,line-2)+5).map((word,index)=>
                <p key={index} className={words[line]===word?'fm-current':''}>{word.fullText}</p>) : t('timeline.noLyrics')}
        </div> : <div className="fm-art"><Cover url={url}/></div>}
        {meta}<Position expanded key={String(song.id)}/>
        <div className="fm-controls">
            <button aria-label={t('ui.previousTrack')} data-touch="previous" onClick={()=>mobileActions()?.previous()}><SkipBack fill="currentColor"/></button>
            {toggle}{next}
        </div>
    </div>;
}
