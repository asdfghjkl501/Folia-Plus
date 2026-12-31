const fs = require('node:fs'),path=require('node:path');
const out=process.env.PLUS, app=path.join(out,'resources/app');
const pkg=require(app+'/package.json');
console.log(pkg.name,pkg.productName,pkg.main,pkg.foliaBundledSources)
if(!fs.existsSync(app+'/dist/index.html')|| !fs.existsSync(app+'/electron/preload.cjs'))throw Error('incomplete package')
if(!fs.existsSync('plus/stock'))fs.mkdirSync('plus/stock')
for(const f of ['package.json','electron/preload.cjs','dist/index.html',pkg.main]){
 const saved='plus/stock/'+path.basename(f)
 if(!fs.existsSync(saved))fs.copyFileSync(app+'/'+f,saved)
}
const all=require('@electron/asar').listPackage('G:/Folia/App/resources/app.asar')
const missing=all.filter(f=>!fs.existsSync(path.join(app,f)))
console.log('missing',missing.length,missing.slice(0,7))
if(missing.some(f=>!/(darwin|linux|android|freebsd|sunos|win32-arm|win32-ia32|aix|openbsd)/i.test(f))) throw Error('verify extracted files')
