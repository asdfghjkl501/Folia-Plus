import React from 'react';
import { downloadText } from '../../services/foliaPlaylist/foliaPlaylistFileIo';
import type { TextDetails } from '../../services/foliaPlaylist/txtPlaylist';

export function TextPreview({details}:{details:TextDetails}) {
    const {total,titles,duplicates,skipped,errors}=details;
    return <div className="flex flex-col gap-2 text-[13px]" data-txt-preview="">
        <p>TXT 歌单 · {total} 行　匹配 {titles.length}　重复 {duplicates}　待核对 {skipped.length}</p>
        {titles.length>0 && <details>
            <summary className="cursor-pointer">预览匹配歌曲</summary>
            <ol style={{maxHeight:136,overflowY:'auto',marginTop:6}}>
                {titles.map((t,i)=><li key={i}>{i+1}. {t}</li>)}
            </ol>
        </details>}
        {skipped.length>0 && <div>
            <p>{skipped.slice(0,3).join('、')}{skipped.length>3?'…':''}</p>
            {errors>0 && <p>{errors} 行查询失败，请检查网络和音源设置。</p>}
            <button type="button" style={{color:'var(--st-accent)',textDecoration:'underline',padding:'5px 0'}}
                onClick={()=>downloadText('\uFEFF'+skipped.join('\r\n'),'歌单待核对.txt','text/plain;charset=utf-8')}>
                导出待核对清单
            </button>
        </div>}
        {titles.length===0 && <p>每行填写「歌名 - 歌手」，例如「茉莉花 - 黑鸭子演唱组」。请确保已启用波点或自由音乐。</p>}
    </div>;
}
