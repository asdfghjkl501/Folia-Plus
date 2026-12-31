// Folia Plus 2026-12-24 · 自由音乐公开曲库适配 · AGPL-3.0
const createLibrary = request => {
// 自由音乐 · 公开曲库 1.1.0 · AGPL-3.0

const platform = '网易云 · 公开曲库';
const host = 'https://music.163.com';
const charts = [
 ['3778678','热歌榜','0SUEG8yDACfx0Bw2MYFv4Q==/109951170048519512'],
 ['3779629','新歌榜','5guhqPBTcIrrhLBotgaT6w==/109951170048511751'],
 ['19723756','飙升榜','rIi7Qzy2i2Y_1QD7cd0MYA==/109951170048506929'],
 ['2884035','原创榜','BaP9nrocNTL3gGThysv4eQ==/109951170091896587']
].map(([id,title,img])=>({platform,id,title,artist:'网易云音乐',artwork:'https://p1.music.126.net/'+img+'.jpg'}));
function idOf(obj){
 const id=String(obj.id);
 if(!/^\d{1,18}$/.test(id))throw new Error('歌曲或歌单编号无效');
 return id;
}
async function api(path){
 const data = await request(path);
 if(!data || data.code && data.code!==200) throw new Error('暂时无法获取音乐，请稍后重试');
 return data;
}
const image=url=>url && /^https?:\/\/p\d+\.music\.126\.net\//.test(url)?url.replace('http:','https:'):undefined;
function visible(t){
 return t && t.id && (t.fee===0 || t.fee===8) && !(t.status<0) && t.noCopyrightRcmd==null;
}
function fromSong(t){
 const a=t.album||t.al||{};
 return {platform,id:String(t.id),title:t.name,artist:(t.artists||t.ar||[]).map(x=>x.name).join(' / ')||'未知歌手',
  album:a.name,artwork:image(a.picUrl),duration:Math.round((t.duration||t.dt||0)/1000)};
}
function playlist(x){
 return {platform,id:String(x.id),title:x.name,artist:x.creator&&x.creator.nickname,artwork:image(x.coverImgUrl||x.picUrl),description:x.description,worksNum:x.trackCount};
}
async function search(query,page=1,type='music'){
 const q=String(query||'').trim();
 if(!q||!['music','playlist'].includes(type))return {data:[],isEnd:true};
 const list=type==='playlist';
 const limit=30, offset=(Math.max(1,Number(page)||1)-1)*limit;
 const r=(await api('search/get/web?s='+encodeURIComponent(q)+'&type='+(list?1000:1)+'&limit='+limit+'&offset='+offset)).result||{};
 const arr=(list?r.playlists:r.songs)||[];
 const count=Number(list?r.playlistCount:r.songCount);
 return {data:list?arr.map(playlist):arr.filter(visible).map(fromSong),isEnd:arr.length<limit||offset+arr.length>=count};
}
async function getPlaylistInfo(item,page=1){
 if(page>1)return {isEnd:true,musicList:[]};
 const r=(await api('playlist/detail?id='+idOf(item))).result;
 if(!r||!Array.isArray(r.tracks))throw new Error('歌单暂时不可用');
 const info=playlist(r);
 return {playlistItem:info,sheetItem:info,topListItem:info,isEnd:true,musicList:r.tracks.filter(visible).map(fromSong)};
}
async function getMediaSource(item){
 return {url:host+'/song/media/outer/url?id='+idOf(item)+'.mp3',quality:'standard',maxAge:0};
}
async function getLyric(item){
 const r=await api('song/lyric?id='+idOf(item)+'&lv=1&tv=1');
 return r.lrc&&r.lrc.lyric?{rawLrc:r.lrc.lyric,translation:r.tlyric&&r.tlyric.lyric}:null;
}
async function getMusicInfo(item){
 if(item.artwork)return {};
 const tracks=(await api('song/detail/?ids=%5B'+idOf(item)+'%5D')).songs;
 return tracks&&tracks[0]?{artwork:image(tracks[0].album.picUrl)}:{};
}
return {platform,version:'1.1.0',author:'自由音乐',defaultSearchType:'music',
 supportedSearchType:['music','playlist'],search,getMediaSource,getMusicInfo,getLyric,
 getTopLists:async()=>[{title:'人气榜单',data:charts}],getTopListDetail:getPlaylistInfo,getPlaylistInfo,
 getRecommendPlaylistTags:async()=>({pinned:[{id:'hot',title:'精选歌单',platform}],data:[]}),
 getRecommendPlaylistsByTag:async(tag,page=1)=>{
  if(page>1)return {isEnd:true,data:[]};
  try{
   const r=await api('personalized/playlist?limit=20');
   if(Array.isArray(r.result)&&r.result.length)return {data:r.result.map(playlist),isEnd:true};
  }catch(_){}
  return {data:charts,isEnd:true};
 }};


};

module.exports = function activate(api){
  const lib=createLibrary(async path=>{
    const ctrl=new AbortController();
    const timer=setTimeout(()=>ctrl.abort(),11000);
    try{
      const res=await api.net.fetch('https://music.163.com/api/'+path,{
        signal:ctrl.signal,credentials:'omit',headers:{Referer:'https://music.163.com/'}
      });
      if(!res.ok) throw Error('音乐服务暂时不可用 '+res.status);
      return await res.json();
    }finally{clearTimeout(timer)}
  });
  api.media.allow({hosts:['music.163.com','*.music.126.net','*.music.163.com'],followRedirects:true,ttlMs:600000});
  api.rpc.handle('publicMusic',async (op,q,page=1)=>{
    const pageNo=Math.max(1,Math.min(100,Math.floor(Number(page)||1)));
    switch(op){
      case 'search':return lib.search(String(q).slice(0,80),pageNo);
      case 'list':return lib.getPlaylistInfo({id:q});
      case 'charts':return (await lib.getTopLists())[0].data;
      case 'recommend':return (await lib.getRecommendPlaylistsByTag('',1)).data;
      case 'lyrics':return lib.getLyric({id:q});
      case 'audio':return lib.getMediaSource({id:q});
      case 'song':{
        if(!/^\d{1,18}$/.test(String(q))) throw Error('无效歌曲');
        const s=await api.net.fetch('https://music.163.com/api/song/detail/?ids=%5B'+q+'%5D',{credentials:'omit'});
        const t=(await s.json()).songs?.[0];
        return t && {id:String(t.id),title:t.name,artist:t.artists.map(a=>a.name).join(' / '),artwork:t.album.picUrl?.replace('http:','https:'),duration:Math.round(t.duration/1000)};
      }
      default:throw Error('未知操作');
    }
  });
}
