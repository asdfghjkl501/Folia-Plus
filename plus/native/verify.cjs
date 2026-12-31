const {_electron}=require('playwright-core'),path=require('path'),fs=require('fs')
const cp=require('child_process')
;(async()=>{
 const tag=process.env.FP_TEST||'releaseQA'
 const app=await _electron.launch({executablePath:path.resolve(process.env.PLUS,'Folia Plus.exe'),args:['--user-data-dir='+path.resolve('plus/'+tag)],timeout:30000})
 const logs=[]
 const log=s=>{if(/(error|fail|ziyou|bodian|invalid|拒绝|失败)/i.test(s)&&!/data:image/.test(s))logs.push(s.replace(/https?:\/\/[^ ]+/g,'[host]').slice(0,152))}
 try{
 const page=await app.firstWindow({timeout:18000})
 page.on('console',msg=>log(msg.text()))
 page.on('pageerror',err=>log('error '+err.message))
 const shot=async name=>page.screenshot({path:'plus/native/'+name+'.png',timeout:6500}).catch(()=>{})
 const stat=async()=>page.evaluate(()=>({frag:location.hash,rows:document.querySelectorAll('.fp-row').length,
   body:document.body.innerText.replace(/\n/g,'').slice(-112),
   tracks:[...document.querySelectorAll('audio')].map(a=>[a.currentTime,a.duration,a.paused,a.muted,a.error?.code])}))
 const click=async s=>page.locator(s).first().click({timeout:5200})
 const measure=async(label)=>{
  const a=await stat()
  const pids=await app.evaluate(({app})=>app.getAppMetrics().map(t=>String(t.pid)))
  const signal=cp.spawnSync('python',['-B','plus/native/meter.py',...pids],{encoding:'utf8',windowsHide:true,timeout:9500})
  await page.waitForTimeout(1300)
  const b=await stat()
  const moving=a.tracks.some(([t,d,paused],i)=>d>35&&!paused&&b.tracks[i][0]>t+2&&!b.tracks[i][2])
  console.log(label,JSON.stringify(a),JSON.stringify(b.tracks),'meter',signal.stdout?.trim(),signal.stderr?.slice(0,70))
  if(moving && /nonzero [1-9]/.test(signal.stdout)) console.log('PASS-'+label)
 }
 const songs=()=>page.locator('.fp-row').first().waitFor({timeout:16500})
 const wait=ms=>page.waitForTimeout(ms)
 try{
  await songs();await wait(1600);await shot('landing')
  console.log('profile',await app.evaluate(({app})=>[app.getPath('userData'),app.getName()]))
  await click('#fp-back');await wait(650);console.log('book',await page.evaluate(()=>document.body.innerText.slice(0,100)));await click('#fp-launch');await click('.fp-row');await wait(4900)
  await measure('BODIAN');await shot('native-play')
  await page.keyboard.press('Control+ArrowRight');await wait(4600);await measure('NEXT')
  await click('#fp-launch')
  await page.locator('#fp-home input').fill('茉莉花')
  await click('#fp-home form button');await songs();await wait(400)
  console.log('search counts',await page.locator('.fp-row').evaluateAll(rows=>rows.reduce((n,x)=>{n[x.dataset.provider]=(n[x.dataset.provider]||0)+1;return n},{})))
  await click('#fp-charts button');await songs()
  console.log('charts',await page.locator('.fp-row').count(),await page.locator('.fp-row').first().innerText())
  await click('#fp-pure')
  await click('.fp-row');await wait(6800)
  await measure('CLOUD');await shot('cloud-play')
  if(!((await stat()).tracks.some(t=>t[0]>0&&!t[2]))){
   await click('#fp-launch')
   await page.locator('#fp-home input').fill('茉莉花')
   await click('#fp-home form button');await songs()
   const cloud=page.locator('.fp-row[data-provider="ziyou"]')
   console.log('cloud search',await cloud.count())
   if(await cloud.count()){await cloud.first().click({timeout:3000});await wait(4900);await measure('CLOUDSEARCH')}
  }
  await click('#fp-launch');await click('#fp-back')
  console.log('original accessible',await page.locator('#fp-launch').isVisible(),(await stat()).frag)
 }catch(e){console.log('qa issue',e.message.slice(0,205),JSON.stringify(await stat()))}
 console.log('logs',JSON.stringify([...new Set(logs)].filter(t=>!t.includes('Kugou')&&!t.includes('Decompression')).slice(-12)))
 }finally{await app.close().catch(()=>{})}
})().catch(e=>{console.error(e.message.slice(0,300));process.exitCode=1})
