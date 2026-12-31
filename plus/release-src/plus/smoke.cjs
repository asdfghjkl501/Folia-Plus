const {_electron}=require('playwright-core'),path=require('path'),fs=require('fs')
;(async()=>{
 const app=await _electron.launch({executablePath:path.resolve(process.env.PLUS,'Folia Plus.exe'),args:['--user-data-dir='+path.resolve('plus/final-test')],timeout:26000})
 try{
 const page=await app.firstWindow({timeout:20000})
 const logs=[]
 page.on('console',msg=>{if(msg.text().startsWith('plus media')||msg.type()==='error'&&logs.length<3)logs.push(msg.text().slice(0,175))})
 page.on('pageerror',err=>logs.push(err.message.slice(0,120)))
 const stat=async()=>page.evaluate(()=>{const $=s=>document.querySelector('#fp-home '+s),a=$('audio')
 return {title:$('#fp-title')?.innerText,rows:document.querySelectorAll('.fp-row').length,song:$('#fp-playing')?.innerText,hint:$('#fp-hint')?.innerText,t:a?.currentTime,d:a?.duration,paused:a?.paused,error:a?.error?.message,lyrics:$('#fp-lyric')?.innerText,visibility:document.elementFromPoint(160,180)?.closest('#fp-home')!=null}})
 const shot=async name=>page.screenshot({path:'plus/'+name+'.png',timeout:5000}).catch(()=>{})
 const ready=async()=>page.locator('.fp-row').first().waitFor({state:'visible',timeout:18000})
 const run=async (label,limit)=>{
 await ready()
 console.log(label,JSON.stringify(await stat()))
 await page.locator('.fp-row').first().click({timeout:4500})
 try{
 await page.waitForFunction(()=>document.querySelector('#fp-home audio')?.currentTime>1,null,{timeout:limit})
 const a=await stat();await page.waitForTimeout(4100);const b=await stat()
 console.log(label,'progress',a.t,JSON.stringify(b))
 if(b.t>a.t+2.5&&b.d>35&&!b.paused){console.log('PASS_'+label);await shot('passed-'+label)}
 }catch{console.log(label,'failed',JSON.stringify(await stat()),logs.slice(-4))}
 }
 try{
 await ready()
 await page.waitForTimeout(1300)
 await shot('home')
 await run('Free',22000)
 await page.locator('#fp-charts button').first().click({timeout:4500})
 await run('Hot',25000)
 await page.locator('#fp-home input').fill('茉莉花',{timeout:4000})
 await page.locator('#fp-home form button').click({timeout:4000})
 await ready()
 console.log('search',await page.locator('.fp-row').evaluateAll(rows=>Array.from(new Set(rows.map(el=>el.title)))),(await stat()).rows)
 await page.locator('#fp-back').click({timeout:4000})
 await page.waitForTimeout(650)
 console.log('Folia view',await page.evaluate(()=>[document.querySelector('#fp-home').hidden,document.querySelector('#fp-launch').hidden,document.body.innerText.slice(0,92)]))
 await page.locator('#fp-launch').click({timeout:2500}).catch(()=>{})
 console.log('return to home',await page.locator('#fp-home').isVisible())
 }catch(e){console.log('QA',e.message.slice(0,270),JSON.stringify(await stat()),logs.slice(-4));await shot('failure')}
 }finally{await app.close().catch(()=>{})}
})().catch(e=>{console.log('QA launch',e.message.slice(0,325));process.exitCode=1})
