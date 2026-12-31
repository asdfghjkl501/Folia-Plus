const fs=require('node:fs'),path=require('node:path')
const root=process.env.PLUS,app=path.join(root,'resources/app'),read=f=>fs.readFileSync('plus/'+f,'utf8')
const write=(f,s)=>fs.writeFileSync(path.join(app,f),s)
const pkg=JSON.parse(read('stock/package.json'))
pkg.name='folia-plus';pkg.productName='Folia Plus'
write('package.json',JSON.stringify(pkg,null,2))
write(pkg.main, "require('./plus-public.cjs');\n"+read('stock/'+path.basename(pkg.main)))
write('electron/wave.cjs',read('wave.cjs'))
write('electron/plus-public.cjs',read('public.cjs'))
const plugin=read('ziyou-cloud.original.cjs').replace("const axios = require('axios');",String.raw`
const axios = { async get(url,options){
 const res=await require('electron').net.fetch(url,{headers:options.headers,credentials:'omit',signal:AbortSignal.timeout(options.timeout)})
 if(!res.ok)throw Error('公开曲库请求失败')
 return {data:await res.json()}
}};
`)
write('electron/ziyou.cjs',plugin)
write('electron/preload.cjs',read('stock/preload.cjs')+"\n;{const {contextBridge,ipcRenderer}=require('electron');contextBridge.exposeInMainWorld('foliaPlus',{request:(op,q,page)=>ipcRenderer.invoke('folia-plus:public',op,q,page)})}\n")
write('dist/index.html',read('stock/index.html').replace('</head>','<link rel="stylesheet" href="./plus.css"><script defer src="./plus.js"></script></head>').replace('<title>Folia</title>','<title>Folia Plus</title>'))
for(const ext of ['js','css'])write('dist/plus.'+ext,read('home.'+ext))
fs.copyFileSync('LICENSE',root+'/LICENSE-Folia.txt')
fs.writeFileSync(root+'/Folia-Plus.txt','Folia Plus 0.8.4+local · Windows x64 · 2026-12-24\n基于 Folia v0.8.4 (chthollyphile/folia-major) 与 自由音乐 1.1.0 公开曲库，按 AGPL-3.0 分发。\n本地修改包含免费浏览首页、公开曲库播放器和独立配置。保留整个目录，双击 Folia Plus.exe。\n')
