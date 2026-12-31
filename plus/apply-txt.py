from pathlib import Path
import subprocess
def read(p):return Path(p).read_text(encoding='utf-8-sig')
def write(p,s):Path(p).write_text(s,encoding='utf8')
def edit(p,*items):
 s=read(p)
 for a,b in items:
  if a not in s:raise Exception((p,a))
  s=s.replace(a,b,1)
 write(p,s)
o='electron/modSystem/modSystem.cjs'
write(o,subprocess.check_output(['git','show','HEAD:'+o]).decode('utf8'))
edit('src/components/ponder/hold/usePagePonderShortcut.ts',('enabled: true,','enabled: false,'))
edit('src/components/modal/playback-entry-view/sourcesOnboarding.ts',
("status: listed > 0 ? 'owed' : 'none', sources, externals","status: listed > 0 ? 'owed' : 'none', sources, externals,\n            ticked: new Set(sources.filter(row => ['bodian', 'ziyou'].includes(row.sourceId)).map(row => row.sourceId))"))
p='src/hooks/useStartupExperienceGate.ts'
s=read(p).replace('    const hasChosenPlaybackEntryView = true;','    const hasChosenPlaybackEntryView = usePlaybackEntryViewStore(state => state.hasChosenPlaybackEntryView);')
s=s.replace('    const needsLibrarySuitePrompt = false;', '    const needsLibrarySuitePrompt = false;')
s=s.replace('    const lastSeenPonderVersion = useSettingsModalStore(state => state.lastSeenGuideVersion);','').replace('    const hasSeenLibrarySuitePrompt = usePlaybackEntryViewStore(state => state.hasSeenLibrarySuitePrompt);','')
write(p,s)
for f in ('bravais/BravaisHomeFolia.tsx','grid/home/FoliaGrid3DView.tsx','tui/LibraryTuiHomeLists.tsx'):
 p='src/library/suites/'+f
 edit(p,('accept=".m3u,','accept=".txt,text/plain,.m3u,'))
p='src/services/foliaPlaylist/foliaPlaylistFileIo.ts'
edit(p,("import type { LocalSong }","import { matchText, decodeText, type TextDetails, type TextImportOptions } from './txtPlaylist';\nimport type { LocalSong }"),
("format: 'json'; preview: FoliaPlaylistFilePreview }","format: 'json'; preview: FoliaPlaylistFilePreview; txt?: TextDetails }"),
('async (file: File, localSongs: readonly LocalSong[]): Promise<PlaylistFileReading>', 'async (file: File, localSongs: readonly LocalSong[], opts: TextImportOptions = {}): Promise<PlaylistFileReading>'),
('        return readPlaylistFileText(await file.text(), localSongs);',"""        if (/\\.txt$/i.test(file.name)) {
            const text = decodeText(await file.arrayBuffer());
            if (detectPlaylistFileFormat(text) !== 'unknown') return readPlaylistFileText(text, localSongs);
            const result = await matchText(text, file.name.replace(/\\.txt$/i, '').slice(0,200), opts);
            if (!result) return { format: 'error', error: 'too-large' };
            const reading = readPlaylistFileText(result.json, localSongs);
            return reading.format === 'json' ? { ...reading, txt: result.details } : reading;
        }
        return readPlaylistFileText(await file.text(), localSongs);"""))
p='src/components/folia-playlists/FoliaPlaylistFileDialogs.tsx'
edit(p,('import React,', "import { TextPreview } from './TextPreview';\nimport React,"),
('    const [reading, setReading]',"    const [progress, setProgress] = useState('');\n    const [reading, setReading]"),
('void readPlaylistFile(file, localSongs).then((result) => {',"""const controller = new AbortController();
        void readPlaylistFile(file, localSongs, {
            signal: controller.signal,
            progress: (done,total) => { if (alive) setProgress('正在匹配 '+done+' / '+total+' 首'); },
        }).then((result) => {"""),('            alive = false;','            alive = false;\n            controller.abort();'),
("{t(reading ? 'foliaPlaylistFile.writing' : 'foliaPlaylistFile.reading')}","{reading ? t('foliaPlaylistFile.writing') : progress || t('foliaPlaylistFile.reading')}"),
("{t(reading.format === 'json' ? 'foliaPlaylistFile.detectedJson' : 'foliaPlaylistFile.detectedM3u')}","{reading.format === 'json' && reading.txt ? '格式：TXT 文本歌单' : t(reading.format === 'json' ? 'foliaPlaylistFile.detectedJson' : 'foliaPlaylistFile.detectedM3u')}"),
('<div className="flex flex-col gap-1" data-folia-file-summary>',"""{reading.format === 'json' && reading.txt && <TextPreview details={reading.txt} />}
                        <div className="flex flex-col gap-1" data-folia-file-summary>"""))
p='src/components/plus/PlusHome.tsx'
edit(p,("import './home.css';","""import './home.css';
import { Github, FileUp } from 'lucide-react';
import { openOutsideLink } from '../../utils/system/outsideLink';
import { requestFoliaPlaylistImport } from '../folia-playlists/foliaPlaylistDialogStore';
import { useSourcesOnboardingStore } from '../modal/playback-entry-view/sourcesOnboarding';
import { usePlaybackEntryViewStore } from '../../stores/usePlaybackEntryViewStore';"""),
("    const [open,show]", """    const input=useRef<HTMLInputElement>(null);
    const status=useSourcesOnboardingStore(s=>s.status);
    const prompt=usePlaybackEntryViewStore(s=>s.isPlaybackEntryViewPromptOpen);
    const ready=status==='none'&&!prompt;
    const [open,show]"""),
("        void load('免费精选',freeList);","        if(!ready)return;\n        void load('免费精选',freeList);"),
("    },[]);","    },[ready]);"),
("    return createPortal(open ? (","""    if(!ready)return null;
    const author=<button type="button" id="fp-author" title="Folia 原作者 · GitHub" aria-label="Folia 原作者 @chthollyphile"
        onClick={()=>openOutsideLink('https://github.com/chthollyphile/folia-major')}>
        <Github size={15} aria-hidden="true"/>@chthollyphile
    </button>;
    return createPortal(open ? ("""),
('                <button id="fp-back" onClick={close}>返回 Folia ↗</button>',"""                <div className="fp-side"><button id="fp-back" onClick={close}>返回 Folia ↗</button>{author}</div>"""),
('                    <span id="fp-hint" role="status">{hint}</span>',"""                    <input type="file" ref={input} hidden data-plus-file="" accept=".txt,.m3u,.m3u8,.json,text/plain,application/json,audio/x-mpegurl,application/vnd.apple.mpegurl"
                        onChange={e=>{
                            const f=e.currentTarget.files?.[0];e.currentTarget.value='';
                            if(f){close();void requestFoliaPlaylistImport(f)}
                        }}/>
                    <button id="fp-import" type="button" title="TXT 每行填写：歌名 - 歌手，支持 JSON、M3U 和 M3U8" onClick={()=>input.current?.click()}><FileUp size={16}/>导入歌单 <small>TXT</small></button>
                    <span id="fp-hint" role="status">{hint}</span>"""),
(') : <button id="fp-launch"',') : <>{isLibrary && author}<button id="fp-launch"'),
('>♫ 音乐首页</button>,document.body);','>♫ 音乐首页</button></>,document.body);'))
p='src/components/plus/home.css'
s=read(p).replace('#fp-launch[data-view="playback"]{left:16px;bottom:18px;opacity:.65}', '#fp-launch[data-view="playback"]{top:14px;left:50%;bottom:auto;transform:translateX(-50%);padding:6px 14px;background:#241e23bf;color:white;opacity:.75}')
write(p,s+"""
#fp-home .fp-side,#fp-home #fp-import,#fp-author{display:inline-flex;align-items:center;gap:7px;-webkit-app-region:no-drag}
#fp-home #fp-author,#fp-author{font:500 13px/1.3 system-ui,sans-serif;color:#51473e;border:1px solid #6c51471f;background:#fff9;border-radius:18px;padding:8px 12px;cursor:pointer}
body>#fp-author{position:fixed;top:16px;right:154px;z-index:50;pointer-events:auto;background:#faf9f3e8}
#fp-home #fp-author:hover,#fp-author:hover{color:#b03b0d;background:#fff}
#fp-home nav{flex-wrap:wrap;justify-content:flex-start}
#fp-home #fp-hint{margin-left:auto}
#fp-home #fp-import small{color:#ac3c14;font-weight:600;font-size:11px}
@media(max-width:1020px){#fp-home header{padding-left:3%;padding-right:130px;gap:8px}#fp-home header b{font-size:22px}#fp-home input{width:174px}#fp-home .fp-side{flex-direction:column-reverse;gap:0}#fp-home #fp-back,#fp-home #fp-author{padding:5px 9px}}
@media(max-width:680px){#fp-home header{padding-right:8px;padding-top:20px}#fp-home #fp-hint{width:100%}#fp-home #fp-author{font-size:11px}#fp-home input{width:min(30vw,140px)}body>#fp-author{right:100px}}
""")
