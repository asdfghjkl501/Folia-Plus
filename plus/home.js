(()=>{
 if(location.hash.startsWith('#stage')||!window.foliaPlus||window.top!==window||location.pathname.split('/').pop()!=='index.html')return
 const req=window.foliaPlus.request
 const host=document.createElement('section');host.id='fp-home';host.lang='zh-CN'
 const launch=document.createElement('button');launch.id='fp-launch';launch.textContent='♫  音乐首页';launch.hidden=true
 host.innerHTML='<header><b>Folia <i>Plus</i></b><form><input aria-label="搜索公开曲库" placeholder="搜索歌曲或歌手" maxlength="80"><button>搜索</button></form><button id="fp-back">进入 Folia 书库  ↗</button></header><main><div class="fp-kicker">波点音乐　 /　 网易云公开曲库</div><h1>听点喜欢的</h1><div id="fp-charts"></div><nav><div><button id="fp-free">免费精选</button> <button id="fp-picks">推荐歌单</button></div><span id="fp-hint" role="status"></span></nav><div id="fp-picklist" hidden></div><h2 id="fp-title">免费精选</h2><div id="fp-list"></div><button id="fp-more" hidden>下一页</button></main><footer><div><strong id="fp-playing">从榜单选一首歌</strong><span id="fp-lyric">限公开可播放曲目</span></div><audio controls preload="none"></audio><button id="fp-next">下一首 ›</button></footer>'
 document.body.append(host,launch)
 const $=s=>host.querySelector(s), audio=$('audio'),hint=t=>$('#fp-hint').textContent=t
 let serial=0,gen=0,queue=[],current=-1,lyrics=[],src='',query='',page=1
 const button=(label,fn)=>{const el=document.createElement('button');el.textContent=label;el.onclick=fn;return el}
 const time=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
 host.addEventListener('keydown',e=>{e.stopPropagation();if(e.key===' '&&e.target===host){e.preventDefault();audio.paused?audio.play():audio.pause()}})
 const stop=()=>{++gen;audio.pause();audio.removeAttribute('src');audio.load();if(src)URL.revokeObjectURL(src);src='';lyrics=[]}
 $('#fp-back').onclick=()=>{audio.pause();gen++;host.hidden=true;launch.hidden=false}
 launch.onclick=()=>{host.hidden=false;launch.hidden=true}
 const play=async(list,index,remaining=4)=>{
  if(!list.length)return
  const song=list[index]; if(!song)return
  stop(); const token=gen;queue=list;current=index
  $('#fp-playing').textContent=song.title+' · '+song.artist
  $('#fp-lyric').textContent='正在加载音频…'
  host.querySelectorAll('.fp-row').forEach(el=>el.classList.toggle('fp-current',el.dataset.id===song.id))
  try{
   const {bytes:data,id:actual}=await req('audio',song.id)
   if(token!==gen)return
   src=URL.createObjectURL(new Blob([data],{type:'audio/mpeg'}))
   audio.src=src
   await new Promise((resolve,reject)=>{audio.onloadedmetadata=resolve;audio.onerror=reject;audio.load()})
   if(token!==gen)return
   if(song.duration>0&&audio.duration<song.duration-8)throw Error('试听')
   await audio.play()
   if(token!==gen)return
   $('#fp-lyric').textContent=song.album||song.artist
   hint((actual.startsWith('bd-')?'波点音乐':'网易云音乐')+' · 正在播放')
   req('lyric',actual).then(l=>{
    if(token!==gen)return
    lyrics=String(l||'').split('\n').map(s=>s.match(/^\[(\d+):([\d.]+)\](.*)/)).filter(m=>m&&m[3].trim()).map(m=>[+m[1]*60+Number(m[2]),m[3]])
   }).catch(()=>{})
  }catch(err){
   if(token!==gen)return
   console.warn('plus media',String(err?.message||err).slice(0,175));if(err?.name==='NotAllowedError'){$('#fp-lyric').textContent='请按播放器的播放键';return}
   if(remaining>0&&index+1<list.length){hint('当前曲目不可用，尝试下一首');return play(list,index+1,remaining-1)}
   stop();hint('这组歌曲暂无可用音频，请换个榜单或稍后重试');$('#fp-lyric').textContent='暂时无法播放'
  }
 }
 audio.ontimeupdate=()=>{const line=lyrics.findLast(t=>t[0]<=audio.currentTime);if(line)$('#fp-lyric').textContent=line[1]}
 $('#fp-next').onclick=()=>queue.length&&play(queue,(current+1)%queue.length)
 audio.onended=()=>{if(current+1<queue.length)play(queue,current+1)}
 const load=async(title,op,key,n=1)=>{
  const id=++serial;const rows=$('#fp-list');rows.replaceChildren();$('#fp-title').textContent=title;hint('正在加载…')
  $('#fp-more').hidden=true
  try{
   const list=await req(op,key,n);if(id!==serial)return
   hint(list.length?list.length+' 首候选曲目 · 点击播放':'没有可用歌曲，请换个关键词或榜单')
   list.forEach((song,i)=>{
    const row=button('',()=>play(list,i));row.title=song.id.startsWith('bd-')?'波点音乐':'网易云公开曲库';row.className='fp-row';row.dataset.id=song.id
    const cover=document.createElement('img');cover.loading='lazy';cover.alt=''
    if(song.artwork)cover.src=song.artwork+(song.id.startsWith('bd-')?'':'?param=100y100')
    row.append(cover)
    for(const s of [song.title,song.artist+(op==='find'?(song.id.startsWith('bd-')?' · 波点':' · 网易云'):''),time(song.duration||0),'▶']){const span=document.createElement('span');span.textContent=s;row.append(span)}
    rows.append(row)
   })
   $('#fp-more').hidden=op!=='find'||!list.length
  }catch{if(id===serial){hint('网络请求失败');rows.append(button('重新加载',()=>load(title,op,key,n)))}}
 }
 const cards=(box,arr)=>arr.forEach(c=>{
   const el=button(c.title,()=>{load(c.title,'list',c.id);$('#fp-picklist').hidden=true})
   if(/^https:\/\/p\d+\.music\.126\.net\/[\w./=-]+$/.test(c.artwork))el.style.backgroundImage='linear-gradient(15deg,#161425cc,transparent),url("'+c.artwork+'?param=420y300")'
   box.append(el)
 })
 $('#fp-free').onclick=()=>{load('免费精选','free','');$('#fp-picklist').hidden=true}
 $('#fp-picks').onclick=async()=>{
  const box=$('#fp-picklist');box.hidden=!box.hidden
  if(!box.childElementCount){try{cards(box,await req('recommend'))}catch{hint('暂时无法加载推荐')}}
 }
 $('form').onsubmit=e=>{e.preventDefault();query=$('input').value.trim();if(query)load(query,'find',query,page=1)}
 $('#fp-more').onclick=()=>load(query,'find',query,++page)
 req('home').then(arr=>{cards($('#fp-charts'),arr);load('免费精选','free','')}).catch(()=>hint('曲库未连接'))
})()
