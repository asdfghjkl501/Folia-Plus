const { _electron }=require('playwright-core')
const path=require('path'),fs=require('fs')
;(async()=>{
 const app=await _electron.launch({executablePath:path.resolve(process.env.PLUS,'Folia Plus.exe'),args:['--user-data-dir='+path.resolve('plus/profile')],timeout:22000})
 try{
 const p=await app.firstWindow({timeout:17000})
 const logs=[];p.on('pageerror',e=>logs.push(e.message.slice(0,160)))
 p.on('console',msg=>{if(msg.type()==='error'&&logs.length<10)logs.push(msg.text().slice(0,130))})
 await p.waitForTimeout(4600)
 console.log('windows',app.windows().map(w=>w.url().slice(-85)))
 const page=app.windows().find(w=>w.url().includes('index.html'))||p
 const info=async()=>console.log(await page.evaluate(()=>({bridge:!!window.foliaPlus,body:document.body.innerText.slice(-235),hint:document.querySelector('#fp-hint')?.textContent,rows:document.querySelectorAll('.fp-row').length,playing:document.querySelector('#fp-playing')?.textContent,sec:document.querySelector('#fp-home audio')?.currentTime,duration:document.querySelector('#fp-home audio')?.duration})))
 await info()
 await page.screenshot({path:'plus/check.png'})
 try{
 await page.locator('.fp-row').first().click({timeout:9000})
 await page.waitForFunction(()=>document.querySelector('#fp-home audio')?.currentTime>1,null,{timeout:27000})
 await info();await page.waitForTimeout(3600);await info()
 await page.screenshot({path:'plus/play.png'})
 await page.locator('#fp-back').click({timeout:4000});await page.waitForTimeout(650)
 console.log('library',await page.evaluate(()=>document.body.innerText.slice(0,185)))
 }catch(e){console.log('QA',e.message.slice(0,200));await info()}
 console.log(logs.slice(0,8))
 }finally{await app.close().catch(()=>{})}
})().catch(e=>{console.error(e.message.slice(0,500));process.exitCode=1})
