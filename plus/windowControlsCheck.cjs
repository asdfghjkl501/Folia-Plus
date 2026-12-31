const { _electron }=require('playwright-core');
const fs=require('node:fs'),path=require('node:path'), assert=require('node:assert/strict');
const h=require('node:os').tmpdir();
(async()=>{
 const app=await _electron.launch({executablePath:path.resolve(__dirname,'../App/Folia Plus.exe'),args:['--user-data-dir='+path.join(h,'profile-'+Date.now()),'--lang=en-US'],timeout:35000});
 try{
  const page=await app.firstWindow({timeout:25000});
  const win=await app.browserWindow(page);
  const pause=ms=>page.waitForTimeout(ms);
  await win.evaluate(w=>{w.unmaximize();w.setBounds({x:45,y:60,width:1170,height:730});w.webContents.setBackgroundThrottling(false);
    w.__seen=[];for(const e of ['maximize','unmaximize','enter-full-screen','leave-full-screen'])w.on(e,()=>w.__seen.push(e))});
  await page.addInitScript(()=>{if(location.protocol==='file:'){
    localStorage.setItem('folia_app_language','en');localStorage.setItem('folia_last_seen_guide_version','0.8.4');
    localStorage.setItem('library_suite_prompt_seen','true');localStorage.setItem('static_mode','true');
  }});
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.electron && [...document.querySelectorAll('button')].some(b=>/maximize|restore window/i.test(b.title)),null,{timeout:17000});
  await pause(1500);
  const native=()=>win.evaluate(w=>({max:w.isMaximized(),full:w.isFullScreen(),events:w.__seen.splice(0),size:w.getSize()}));
  await page.evaluate(()=>{window.traceButtons=[];for(const name of ['pointerdown','click'])window.addEventListener(name,e=>{
   const t=e.target;window.traceButtons.push([name,t.closest('button')?.title||t.tagName,e.clientY]);
  },true)});
  const controls=()=>page.evaluate(()=>[...document.querySelectorAll('button')].filter(b=>/maximize|restore|fullscreen|full screen/i.test(b.title)).map(b=>{
    const r=b.getBoundingClientRect();const css=getComputedStyle(b);return {label:b.title,x:r.x+r.width/2,y:r.y,w:r.width,h:r.height,pe:css.pointerEvents};
  }));
  console.log('entry',await page.evaluate(()=>document.querySelector('script[type=module]')?.src),'native',await native(),'buttons',await controls());
  const failures=[];
  async function test(which,y,delay){
   await page.mouse.move(430,260);await pause(260);
   const state=await native();
   const item=(await controls()).find(b=>which==='full'?/full/i.test(b.label):/maximize|restore/i.test(b.label));
   assert(item&&item.w>30,JSON.stringify(await controls()));
   await page.mouse.move(item.x,y);if(delay)await pause(delay);
   await page.mouse.down();await pause(24);await page.mouse.up();
   await pause(300);
   const result=await native();
   const events=await page.evaluate(()=>window.traceButtons.splice(0));
   const label=(await controls()).find(b=>which==='full'?/full/i.test(b.label):/maximize|restore/i.test(b.label))?.label;
   const changed=which==='full'?result.full!==state.full:state.full?(!result.full && result.max):result.max!==state.max;
   const labels=await controls();
   const correct=labels.some(b=>b.label===(result.full?'Exit fullscreen':'Enter fullscreen')) && labels.some(b=>b.label===(result.max?'Restore window':'Maximize'));
   const ok=correct && changed && events.filter(([type])=>type==='click').length===1;
   console.log(JSON.stringify({which,y,delay,ok,correct,events,result,label}));
   if(!ok)failures.push([which,y,delay]);
   return ok;
  }
  const normal=async()=>{await win.evaluate(w=>{if(w.isFullScreen())w.setFullScreen(false)});await pause(270);await win.evaluate(w=>{if(w.isMaximized())w.unmaximize()});await pause(320);};
  for(const [y,delay] of [[30,0],[16,0],[16,260],[3,0],[28,16],[16,0]]){
    await normal();
    if(await test('max',y,delay)) await test('max',y,delay);
    await normal();
    if(await test('full',y,delay))await test('full',y,delay);
  }
  await normal();
  if(await test('full',16,280))await test('max',16,280);
  console.log('failures',JSON.stringify(failures));
  assert.equal(failures.length,0);
 }finally{await app.close().catch(()=>{});}
})().catch(e=>{console.error(e);process.exitCode=1});
