const fs=require('node:fs'),path=require('node:path'),asar=require('@electron/asar');
const root=process.env.PLUS, app=root+'/resources/app', orig='G:/Folia/App';
const dst=path.join(root,'resources/builtin-mods/ziyou');
if(!fs.existsSync(root+'/Folia Plus.exe')){
 fs.mkdirSync(root,{recursive:true})
 fs.cpSync(orig,root,{recursive:true,filter:p=>!p.endsWith('app.asar')&&!p.endsWith('app.asar.unpacked')})
 fs.renameSync(root+'/Folia.exe',root+'/Folia Plus.exe')
 try{asar.extractAll(orig+'/resources/app.asar',app)}catch(e){
 const missing=asar.listPackage(orig+'/resources/app.asar').filter(f=>!fs.existsSync(path.join(app,f)))
 if(missing.some(f=>!/(darwin|linux)/.test(f)))throw e
 }
}
const pkg=JSON.parse(fs.readFileSync(app+'/package.json'))
pkg.productName='Folia Plus';pkg.name='folia-plus'
pkg.foliaBundledSources=[...new Set([...pkg.foliaBundledSources,'ziyou'])]
fs.writeFileSync(app+'/package.json',JSON.stringify(pkg,null,2))
for(const name of ['builtinSources.cjs','modSystem.cjs'])fs.copyFileSync('electron/modSystem/'+name,app+'/electron/modSystem/'+name)
fs.cpSync('plus/ziyou',dst,{recursive:true})
fs.cpSync('plus/renderer',app+'/dist',{recursive:true})
fs.copyFileSync('LICENSE',root+'/LICENSE-Folia.txt')
fs.writeFileSync(root+'/Folia-Plus.txt','Folia Plus · Windows x64 · 2026-12-24\n基于 Folia v0.8.4 (chthollyphile/folia-major) 与 自由音乐 1.1.0 公开曲库，按 AGPL-3.0 分发。\n修改版支持书库、播放队列与沉浸歌词分级浏览，保留公开曲库与 TXT 歌单导入。保留整个目录，双击 Folia Plus.exe。')
console.log('Built',root)
