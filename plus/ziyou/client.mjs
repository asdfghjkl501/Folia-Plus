// Folia Plus 2026-12-24, AGPL-3.0. Catalog and playback are served by the native Folium host.
const row=t=>({
 id:String(t.id),title:t.title,artists:String(t.artist||'').split(' / ').map(name=>({id:'',name,ref:false})),
 album:{id:'',name:t.album||'',ref:false,...(t.artwork?{coverUrl:t.artwork}:{})},
 durationMs:(Number(t.duration)||0)*1000
})
export default function activate(folium){
 const rpc=(op,q,page=1)=>folium.rpc.call('publicMusic',op,q,page)
 folium.sources.register({
  id:'ziyou',displayName:'自由音乐公开曲库',shortName:'自由音乐',mark:{letter:'自',color:'#C5532A'},
  capabilities:{
   'search@1':{
    async searchSongs(query,limit,offset){
     const match=/^ziyou-list:(\d{1,18})$/.exec(query)
     if(match){
      const all=(await rpc('list',match[1])).musicList
      const items=all.slice(offset,offset+limit).map(row)
      return {items,hasMore:offset+items.length<all.length,nextOffset:offset+items.length,total:all.length}
     }
     const result=await rpc('search',query,Math.floor(offset/30)+1)
     const items=result.data.slice(offset%30,offset%30+limit).map(row)
     return {items,hasMore:!result.isEnd||offset%30+items.length<result.data.length,nextOffset:offset%30+items.length<result.data.length?offset+items.length:(Math.floor(offset/30)+1)*30}
    }
   },
   'catalog@1':{
    async getPlaylistTracks(id,limit=50,offset=0){
     const all=(await rpc('list',id)).musicList
     const items=all.slice(offset,offset+limit).map(row)
     return {items,hasMore:offset+items.length<all.length,nextOffset:offset+items.length,total:all.length}
    },
    async getPlaylistDetail(_id,collection){return collection ?? null}
   },
   'songs@1':{async getSong(id){const t=await rpc('song',id);if(!t)throw Error('没有对应歌曲');return row(t)}},
   'playback.audio@1':{async getAudioSource(song){
      const result=await rpc('audio',song.id)
      return {url:result.url,quality:'standard',fetchedAt:Date.now()}
   }},
   'lyrics@1':{async getLyrics(song){
     const l=await rpc('lyrics',song.id)
     return l?.rawLrc?{main:{text:l.rawLrc,format:'lrc'},isPureMusic:false}:{isPureMusic:false}
   }}
  }
 })
}
