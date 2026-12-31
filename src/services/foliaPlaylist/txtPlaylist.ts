import { find, type Entry } from '../../components/plus/catalog';
import { FOLIA_PLAYLIST_FILE_MAX_ENTRIES } from './foliaPlaylistFile';

export type TextImportOptions = { signal?: AbortSignal; progress?: (done: number, total: number) => void };
export type TextDetails = { skipped: string[]; titles: string[]; total: number; duplicates: number; errors: number };
const clean = (s: string) => s.normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]/gu, '');
const alias: Record<string,string> = {
    '袁娅维tiaray':'袁娅维','gem邓紫棋':'邓紫棋','宇多田ヒカル':'宇多田光','米津玄師':'米津玄师',
    '優里':'优里','久石譲':'久石让','藤井風':'藤井风','坂本龍一':'坂本龙一','松原みき':'松原美纪',
    '澤野弘之':'泽野弘之','山下達郎':'山下达郎','岡部啓一':'冈部启一','竹内まりや':'竹内玛莉亚'
};
const performer = (s:string) => {const k=clean(s);return alias[k]||k};
export function splitTitle(line:string) {
    const text=line.replace(/^\s*\d{1,4}[.、)]\s+/u,'').trim();
    const pair=text.match(/^(.+)(?:\s+[-–—]\s+|\t+)(.+)$/u) ?? text.match(/^([^-]+)-([^-]+)$/u);
    if (!pair || text.length>220 || /https?:\/\/|[<>]/i.test(text)) return null;
    const title=pair[1].trim(),artist=pair[2].trim();
    if (!clean(title)||!clean(artist)) return null;
    return {title,artist};
}
function best(rows:Entry[],title:string,artist:string) {
    let winner:Entry|undefined,score=0;
    for(const row of rows){
        const exact=clean(row.title)===clean(title);
        if (!exact && (clean(row.title.split(/[（(【\u005B]/)[0])!==clean(title)
            || /现场|伴奏|翻唱|混音|改编|巡演|版本|片段|加速|串烧|演唱会|live|remix|cover|dj|ver\.|版|instrumental/i.test(row.title))) continue;
        const singers=row.artist.split(/\s*(?:\/|&|、|,|，|feat\.)\s*/i);
        const same=performer(row.artist)===performer(artist);
        if (!same&&!singers.some(a=>performer(a)===performer(artist))) continue;
        if (row.seconds>0 && row.seconds<=60) continue;
        const quality=(same?4:1)+(exact?4:1);
        if(quality>score){score=quality;winner=row}
    }
    return winner;
}
export function decodeText(buffer:ArrayBuffer){
    const bytes=new Uint8Array(buffer);
    const enc=bytes[0]===255&&bytes[1]===254?'utf-16le':bytes[0]===254&&bytes[1]===255?'utf-16be':'utf-8';
    try{return new TextDecoder(enc,{fatal:true}).decode(bytes)}
    catch{return new TextDecoder('gb18030',{fatal:true}).decode(bytes)}
}
export async function matchText(text:string, name:string, opts: TextImportOptions) {
    const lines=text.replace(/^\uFEFF/,'').split(/\r\n?|\n/).map(v=>v.trim()).filter(v=>v&&!v.startsWith('#'));
    if(lines.length>FOLIA_PLAYLIST_FILE_MAX_ENTRIES) return null;
    const matches=new Array<Entry|undefined>(lines.length);
    const seen=new Set<string>(), duplicates=new Set<number>();
    const tasks=lines.map((line,i)=>{
        const pair=splitTitle(line);
        if(!pair)return null;
        const key=clean(pair.title)+'|'+performer(pair.artist);
        if(seen.has(key)){duplicates.add(i);return null}
        seen.add(key);return pair;
    });
    let cursor=0,done=0,errors=0;
    opts.progress?.(0,lines.length);
    async function worker(){
        while(cursor<tasks.length){
            opts.signal?.throwIfAborted();
            const i=cursor++,pair=tasks[i];
            if(pair){
                const {title,artist}=pair;
                let failures=0;
                for(const provider of ['bodian','ziyou']){
                    opts.signal?.throwIfAborted();
                    try{
                        const rows=await find(provider,title+' '+artist,24);
                        const hit=best(rows,title,artist);
                        if(hit){matches[i]=hit;break}
                    }catch{failures++}
                }
                if(failures===2)errors++;
                await new Promise(resolve=>setTimeout(resolve,250));
            }
            opts.progress?.(++done,lines.length);
        }
    }
    await Promise.all([worker(),worker(),worker()]);
    opts.signal?.throwIfAborted();
    const skipped:string[]=[], titles:string[]=[], ids=new Set<string>();
    const entries=lines.flatMap((line,i)=>{
        const item=matches[i];
        if(!item){if(!duplicates.has(i))skipped.push(line);return []}
        const key=`${item.provider}:${item.song.id}`;
        if(ids.has(key)){duplicates.add(i);return []}
        ids.add(key);titles.push(item.title+' — '+item.artist);
        return [{source:'online',addedAt:Date.now(),song:item.song}];
    });
    const details:TextDetails={total:lines.length,duplicates:duplicates.size,skipped,titles,errors};
    const json=JSON.stringify({format:'folia-playlist',version:1,playlist:{name,entries}});
    return {details,json};
}
