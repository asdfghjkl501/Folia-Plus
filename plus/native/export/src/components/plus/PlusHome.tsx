import React, {useState, useEffect, useRef} from 'react';
import { createPortal } from 'react-dom';
import type { SongResult } from '../../types';
import {freeList, search, find, match, type Entry} from './catalog';
import './home.css';

const charts = [
    ['3778678','热歌榜','#a1455e'], ['3779629','新歌榜','#20746b'],
    ['19723756','飙升榜','#6753a2'], ['2884035','原创榜','#9c5527']
];
const duration = (n:number) => Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
type Props = {
    play:(song:SongResult, queue:SongResult[])=>void;
    current:SongResult|null|undefined;
    isLibrary:boolean;
};
export function PlusHome({play,current,isLibrary}:Props){
    const [open,show]=useState(true);
    const [list,setList]=useState<Entry[]>([]);
    const [title,setTitle]=useState('免费精选');
    const [hint,setHint]=useState('正在连接曲库…');
    const [query,setQuery]=useState('');
    const [busy,setBusy]=useState(false);
    const [origin,setOrigin]=useState('');
    const seq=useRef(0);
    const launch=useRef(0);
    const root=useRef<HTMLElement>(null);
    async function load(name:string, get:()=>Promise<Entry[]>){
        const n=++seq.current;
        ++launch.current;
        setTitle(name);setBusy(true);setHint('正在加载…');setList([]);
        if(root.current)root.current.scrollTop=0;
        try{
            const songs=await get();
            if(n!==seq.current)return;
            setList(songs);
            setHint(songs.length?songs.length+' 首候选曲目 · 点击播放':'暂无结果，请切换榜单或检查已启用音源');
        }catch{
            if(n===seq.current)setHint('暂时无法加载，请检查网络或切换曲库');
        }finally{if(n===seq.current)setBusy(false)}
    }
    useEffect(()=>{
        void load('免费精选',freeList);
        return ()=>{seq.current++;launch.current++};
    },[]);
    function close(){++launch.current;show(false)}
    async function select(t:Entry,i:number){
        const n=++launch.current;
        setHint('正在准备 '+t.title);
        try{
            const same=origin==='ziyou'?null:await match(t);
            if(n!==launch.current)return;
            const chosen=same||t;
            const queue=list.map((e,j)=>j===i?chosen.song:e.song);
            play(chosen.song,queue);
            setHint(list.length+' 首候选曲目 · 点击播放');
            show(false);
        }catch{if(n===launch.current)setHint('暂时无法播放，请换一首试试')}
    }
    const filtered=origin?list.filter(t=>t.provider===origin):list;
    return createPortal(open ? (
        <section id="fp-home" lang="zh-CN" onKeyDown={e=>{
            e.stopPropagation();
            if(e.key==='Escape')close();
        }}>
            <header>
                <b>Folia <i>Plus</i></b>
                <form onSubmit={e=>{e.preventDefault();const text=query.trim();if(text){setOrigin('');void load(text,()=>search(text))}}}>
                    <input aria-label="搜索歌曲或歌手" placeholder="搜索歌曲或歌手" maxLength={80} value={query} onChange={e=>setQuery(e.target.value)}/>
                    <button>搜索</button>
                </form>
                <button id="fp-back" onClick={close}>返回 Folia ↗</button>
            </header>
            <main ref={root}>
                <div className="fp-kicker">波点音乐　 /　 网易云公开曲库</div>
                <h1>听点喜欢的</h1>
                <div id="fp-charts">
                    {charts.map(([id,label,color],i)=>
                        <button key={id} style={{backgroundColor:color}} onClick={()=>{
                            setOrigin('');void load(label,()=>find('ziyou','ziyou-list:'+id,100));
                        }}><small>0{i+1}</small><strong>{label}</strong></button>)}
                </div>
                <nav>
                    <div><button id="fp-free" onClick={()=>{setOrigin('');void load('免费精选',freeList)}}>免费精选</button>
                    {list.some(t=>t.provider==='ziyou') && <button id="fp-pure" onClick={()=>setOrigin(origin?'':'ziyou')}>{origin?'自动匹配':'仅网易云'}</button>}</div>
                    <span id="fp-hint" role="status">{hint}</span>
                </nav>
                <h2 id="fp-title">{title}</h2>
                <div id="fp-list" aria-busy={busy}>
                    {filtered.map(t=><button key={t.provider+':'+t.song.id} className="fp-row" data-id={t.song.id}
                        data-provider={t.provider} onClick={()=>void select(t,list.indexOf(t))}>
                        {t.cover?<img alt="" loading="lazy" src={t.cover}/>:<span>♫</span>}
                        <span>{t.title}</span><span>{t.artist}</span><span>{t.provider==='bodian'?'波点':'网易云'}</span><span>{duration(t.seconds)}</span><span>▶</span>
                    </button>)}
                </div>
            </main>
            <footer><div><strong>{current?.name||'选择一首歌，进入 Folia 播放页'}</strong>
            <span id="fp-lyric">可播放范围以平台授权为准</span></div><button onClick={close}>{current?'回到 Folia':'浏览书库'} →</button></footer>
        </section>
    ) : <button id="fp-launch" data-view={isLibrary?'library':'playback'} onClick={()=>show(true)}>♫ 音乐首页</button>,document.body);
}
