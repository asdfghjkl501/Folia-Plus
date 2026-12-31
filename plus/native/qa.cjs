const {_electron}=require('playwright-core'),path=require('path'),fs=require('fs')
;(async()=>{
 const tag=process.env.FP_TEST||'t1'
 const app=await _electron.launch({executablePath:path.resolve(process.env.PLUS,'Folia Plus.exe'),args:['--user-data-dir='+path.resolve('plus/'+tag)],timeout:23000})
 try{
 const logs=[]
 const log=s=>{if(/(error|fail|ziyou|bodian|拒绝|失败|invalid|builtin|uncaught)/i.test(s)&&!/data:image/.test(s))logs.push(s.replace(/https?:\/\/[^ ]+/g,'[host]').slice(0,170))}
 app.process().stderr.on('data',chunk=>String(chunk).split('\n').forEach(log))
 app.process().stdout.on('data',chunk=>String(chunk).split('\n').forEach(log))
 const page=await app.firstWindow({timeout:18000})
 page.on('console',msg=>log(msg.text()))
 page.on('pageerror',err=>log('error '+err.message))
 const shot=async name=>page.screenshot({path:'plus/native/'+name+'.png',timeout:4700}).catch(()=>{})
 const stat=async()=>page.evaluate(()=>({frag:location.hash,rows:document.querySelectorAll('.fp-row').length,hint:document.querySelector('#fp-hint')?.innerText,active:document.elementFromPoint(180,160)?.closest('#fp-home')!=null,body:document.body.innerText.slice(0,178),audio:[...document.querySelectorAll('audio')].map(a=>[a.currentTime,a.duration,a.paused,a.muted,a.error?.code])}))
 const click=async s=>page.locator(s).first().click({timeout:3800})
 try{
 await page.waitForTimeout(6400)
 console.log('home',JSON.stringify(await stat()))
 await shot('home')
 await click('.fp-row')
 await page.waitForTimeout(5900)
 console.log('after',JSON.stringify(await stat()))
 await shot('play')
 await page.waitForTimeout(3400)
 console.log('after2',JSON.stringify(await stat()))
 await click('#fp-launch')
 await click('#fp-charts button')
 await page.waitForTimeout(2600)
 console.log('hot',JSON.stringify(await stat()))
 await shot('hot')
 }catch(e){console.log('failed',e.message.slice(0,390),JSON.stringify(await stat()));await shot('failed')}
 console.log('log',JSON.stringify([...new Set(logs)].filter(s=>/ziyou|error|bodian|fail|失败/i.test(s)).slice(-18)))
 }finally{await app.close().catch(()=>{})}
})().catch(e=>{console.log('failed to launch',e.message.slice(0,380));process.exitCode=1})
