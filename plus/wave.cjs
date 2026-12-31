const path=require('node:path')
const {app}=require('electron')
const source=require(path.join(process.resourcesPath,'builtin-mods','bodian','index.cjs'))
let call
const catalog=new Map()
function request({url,method}){
 const conn=require(new URL(url).protocol==='https:'?'node:https':'node:http').request(url,{method})
 const end=conn.end.bind(conn)
 conn.end=body=>{if(body)conn.setHeader('Content-Length',Buffer.byteLength(body));return end(body)}
 return conn
}
source({media:{allow:()=>new Set()},legacy:{store:new Map()},seal:{available:()=>false},net:{request},rpc:{handle:(_,fn)=>{call=fn}}})
async function get(op,p){
 const r=await call(op,p)
 if(!r.ok)throw Error(r.error?.code||'服务暂不可用')
 return r.data
}
const norm=s=>String(s||'').toLowerCase().replace(/[\s·、./_，,()（）-]/g,'')
function item(x){
 const id='bd-'+x.id
 const t={id,title:x.songName||x.name,artist:x.artist||x.artists?.[0]?.name||'',duration:+x.duration||0,album:x.album||'',artwork:String(x.albumPic120||x.albumPic||'').replace(/^http:/,'https:')}
 if(!/^https:\/\/([a-z0-9-]+\.)*(kuwo\.cn|kuwo\.com)\//i.test(t.artwork))t.artwork=''
 catalog.set(id,{...t,freeSign:x.freeSign||x.fsig||''})
 return t
}
async function search(q,offset=0,limit=15){
 const data=await get('search',{query:q,limit,offset})
 return (data.resultList||[]).filter(x=>x.id&&x.online!==0&&!x.offline&&x.payInfo?.cannotOnlinePlay!==1).map(item)
}
async function discover(){
 const queries=['茉莉花','送别','小星星','春江花月夜','月光曲','天空之城','梁祝','紫竹调']
 const lists=[]
 for(let i=0;i<queries.length;i+=4){
  const batch=await Promise.all(queries.slice(i,i+4).map(q=>search(q,0,6).catch(()=>[])))
  lists.push(...batch)
 }
 return [...new Map([0,1,2].flatMap(i=>lists.map(a=>a[i]).filter(Boolean)).map(t=>[t.id,t])).values()]
}
async function match(t){
 if(!t?.title||!t.artist)return null
 const items=await search(t.title+' '+t.artist.split(' / ')[0],0,8)
 return items.find(x=>norm(x.title)===norm(t.title)&&norm(x.artist)===norm(t.artist)&&
  (!t.duration||!x.duration||Math.abs(t.duration-x.duration)<=5))
}
async function track(id){
 const t=catalog.get(id); if(!t)throw Error('请刷新歌单')
 const r=await get('audio',{id:id.slice(3),freeSign:t.freeSign,quality:'standard'})
 if(r.preview||!r.url)throw Error('没有完整音频')
 return r.url
}
async function lyric(id){
 if(!catalog.has(id))return ''
 return (await get('lyrics',{id:id.slice(3)})).mainText
}
module.exports={search,discover,match,track,lyric}
