const fs=require('node:fs')
function change(name,edits){
 let f='plus/'+name,s=fs.readFileSync(f,'utf8')
 for(const [a,b] of edits){if(!s.includes(a))throw Error('missing '+a);s=s.replace(a,b)}
 fs.writeFileSync(f,s)
}
change('build.cjs',[["write('electron/plus-public.cjs'", "write('electron/wave.cjs',read('wave.cjs'))\nwrite('electron/plus-public.cjs'"]])
change('public.cjs',[
 ["const allowed=new Map()","const wave=require('./wave.cjs')\nconst allowed=new Map()"],
 ["allowed.set(String(t.id),true)","allowed.set(String(t.id),t)"],
 ["async function loadAudio(id){","async function loadCloud(id){"],
 [" const resp=await net.fetch(url,{credentials:'omit',signal:AbortSignal.timeout(17000)})"," return receive(url,'cloud')\n}\nasync function receive(url,kind){\n const resp=await net.fetch(url,{credentials:'omit',signal:AbortSignal.timeout(12500),headers:kind==='cloud'?{Referer:'https://music.163.com/'}:{}})"],
 ["!/(^|\\.)music\\.(126\\.net|163\\.com)$/.test(host)","!/(^|\\.)(music\\.(126\\.net|163\\.com)|kuwo\\.cn|kuwo\\.com)$/.test(host)"],
 ["throw Error('暂无免费音频')","throw Error('暂无免费音频 '+resp.status+' '+host+' '+resp.headers.get('content-type'))"],
 [" case 'find':return (await lib.search(q,Math.max(1,Math.min(30,Number(page)||1)))).data.map(pick)"," case 'find':{\n const n=Math.max(1,Math.min(30,Number(page)||1));if(!q)return []\n const [cloud,bd]=await Promise.all([lib.search(q,n).then(r=>r.data).catch(()=>[]),wave.search(q,15*(n-1)).catch(()=>[])])\n return [...bd,...cloud].map(pick)\n }\n case 'free':return (await wave.discover()).map(pick)"],
 ["case 'lyric':return allowed.has(q)?(await lib.getLyric({id:q}))?.rawLrc:''","case 'lyric':return q.startsWith('bd-')?wave.lyric(q):allowed.has(q)?(await lib.getLyric({id:q}))?.rawLrc:''"],
 ["case 'audio':return loadAudio(q)", "case 'audio':{\n if(!allowed.has(q))throw Error('请重新加载')\n if(q.startsWith('bd-'))return {bytes:await receive(await wave.track(q),'wave'),id:q}\n try{return {bytes:await loadCloud(q),id:q}}catch(err){\n const hit=await wave.match(allowed.get(q));if(!hit)throw err\n return {bytes:await receive(await wave.track(hit.id),'wave'),id:hit.id}\n }\n }"]
])
change('home.js',[
 ["网易云音乐　/　公开曲库","波点音乐　 /　 网易云公开曲库"],
 ["<button id=\"fp-picks\">精选歌单</button>","<div><button id=\"fp-free\">免费精选</button> <button id=\"fp-picks\">推荐歌单</button></div>"],
 ["<h2 id=\"fp-title\">热歌榜","<h2 id=\"fp-title\">免费精选"],
 ["const data=await req('audio',song.id)","const {bytes:data,id:actual}=await req('audio',song.id)"],
 ["hint('正在播放 · '+song.title)","hint((actual.startsWith('bd-')?'波点音乐':'网易云音乐')+' · 正在播放')"],
 ["req('lyric',song.id)","req('lyric',actual)"],
 ["if(err?.name==='NotAllowedError')","console.warn('plus media',String(err?.message||err).slice(0,175));if(err?.name==='NotAllowedError')"],
 ["const row=button('',()=>play(list,i));","const row=button('',()=>play(list,i));row.title=song.id.startsWith('bd-')?'波点音乐':'网易云公开曲库';"],
 ["if(song.artwork)cover.src=song.artwork+'?param=100y100'","if(song.artwork)cover.src=song.artwork+(song.id.startsWith('bd-')?'':'?param=100y100')"],
 ["song.title,song.artist,time(song.duration||0)","song.title,song.artist+(op==='find'?(song.id.startsWith('bd-')?' · 波点':' · 网易云'):''),time(song.duration||0)"],
 ["load(arr[0].title,'list',arr[0].id)","load('免费精选','free','')"],
 ["$('#fp-picks').onclick","$('#fp-free').onclick=()=>{load('免费精选','free','');$('#fp-picklist').hidden=true}\n $('#fp-picks').onclick"],
 ["const stop=()=>","host.addEventListener('keydown',e=>{e.stopPropagation();if(e.key===' '&&e.target===host){e.preventDefault();audio.paused?audio.play():audio.pause()}})\n const stop=()=>"],
 ["if(!window.foliaPlus","if(location.hash.startsWith('#stage')||!window.foliaPlus"],
 ["const req=window.foliaPlus.request","const req=window.foliaPlus.request"]
])
