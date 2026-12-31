const fs = require("node:fs"), path = require("node:path");
const dest="plus/ziyou";
let original=fs.readFileSync("plus/ziyou-cloud.original.cjs","utf8");
let code=original.replace("const axios = require('axios');",'').replace(/ const r=await axios.get.*\r?\n const data=.*\r?\n/,' const data = await request(path);\n').replace('module.exports={','return {')
fs.writeFileSync(dest+"/index.cjs",[
"// Folia Plus 2026-12-24 · 自由音乐公开曲库适配 · AGPL-3.0",
"const createLibrary = request => {",code,"};",
String.raw`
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
`].join("\n"))
