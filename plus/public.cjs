const {ipcMain,net,app}=require('electron')
const path=require('node:path'),{fileURLToPath}=require('node:url')
const lib=require('./ziyou.cjs')
const wave=require('./wave.cjs')
const allowed=new Map()
const pick=t=>{allowed.set(String(t.id),t);return t}
const goodSender=e=>{
 try{
  const url=new URL(e.senderFrame.url)
  return e.senderFrame===e.sender.mainFrame && url.protocol==='file:' &&
   path.resolve(fileURLToPath(url)).toLowerCase()===path.resolve(app.getAppPath(),'dist/index.html').toLowerCase()
 }catch{return false}
}
async function loadCloud(id){
 if(!allowed.has(id))throw Error('请先打开榜单')
 const {url}=await lib.getMediaSource({id})
 return receive(url,'cloud')
}
async function receive(url,kind){
 const resp=await net.fetch(url,{credentials:'omit',signal:AbortSignal.timeout(12500),headers:kind==='cloud'?{Referer:'https://music.163.com/'}:{}})
 const host=new URL(resp.url).hostname
 if(!resp.ok||!/(^|\.)(music\.(126\.net|163\.com)|kuwo\.cn|kuwo\.com)$/.test(host)||!/^(audio\/|application\/octet-stream)/i.test(resp.headers.get('content-type')||''))throw Error('暂无免费音频 '+resp.status+' '+host+' '+resp.headers.get('content-type'))
 const parts=[];let n=0
 for await(const block of resp.body){
   n+=block.length
   if(n>36000000)throw Error('音频超出限制')
   parts.push(Buffer.from(block))
 }
 if(n<10000)throw Error('音频不可用')
 return Buffer.concat(parts)
}
ipcMain.handle('folia-plus:public',async (e,op,q,page)=>{
 if(!goodSender(e))throw Error('只允许从 Folia 首页访问')
 q=String(q??'').trim().slice(0,80)
 switch(op){
 case 'home':{
  const charts=(await lib.getTopLists())[0].data
  return charts
 }
 case 'recommend':return (await lib.getRecommendPlaylistsByTag('',1)).data
 case 'list':return (await lib.getPlaylistInfo({id:q})).musicList.map(pick)
 case 'find':{
 const n=Math.max(1,Math.min(30,Number(page)||1));if(!q)return []
 const [cloud,bd]=await Promise.all([lib.search(q,n).then(r=>r.data).catch(()=>[]),wave.search(q,15*(n-1)).catch(()=>[])])
 return [...bd,...cloud].map(pick)
 }
 case 'free':return (await wave.discover()).map(pick)
 case 'lyric':return q.startsWith('bd-')?wave.lyric(q):allowed.has(q)?(await lib.getLyric({id:q}))?.rawLrc:''
 case 'audio':{
 if(!allowed.has(q))throw Error('请重新加载')
 if(q.startsWith('bd-'))return {bytes:await receive(await wave.track(q),'wave'),id:q}
 try{return {bytes:await loadCloud(q),id:q}}catch(err){
 const hit=await wave.match(allowed.get(q));if(!hit)throw err
 return {bytes:await receive(await wave.track(hit.id),'wave'),id:hit.id}
 }
 }
 default:throw Error('未知操作')
 }
})
