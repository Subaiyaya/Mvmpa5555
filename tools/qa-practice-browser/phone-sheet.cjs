// 手機紀錄單＋投影幕位置＋對答案驗收（2026-12-12）。同一 Chromium 兩頁（電腦驗光頁 1366×768＋手機 390 寬），BroadcastChannel 連線。
// Usage: node phone-sheet.cjs [baseURL] [shotDir]
const {chromium}=require(process.env.PW_CORE||'playwright-core');
// 2026-12-12 自由驗光室上線後預設為自由模式；本腳本驗的是引導模式，開頁前先選定引導（不改任何斷言）。
{const _l=chromium.launch.bind(chromium);chromium.launch=async o=>{const b=await _l(o),nc=b.newContext.bind(b);b.newContext=async(...a)=>{const c=await nc(...a);await c.addInitScript(()=>{try{localStorage.setItem('clinic.2d.exam-mode.v1','guided');}catch{}});return c;};return b;};}const fs=require('fs');
const BASE=process.argv[2]||'http://127.0.0.1:9071/modes/',SHOTS=process.argv[3]||'E:/主控台/報告/sheet截圖/';fs.mkdirSync(SHOTS,{recursive:true});
const out={checks:[],errors:[]};const ok=(name,pass,info)=>{out.checks.push({name,pass:!!pass,info});console.log((pass?'PASS ':'FAIL ')+name+(info!==undefined?' '+JSON.stringify(info):''));};
(async()=>{const b=await chromium.launch(process.env.PW_CHROME?{executablePath:process.env.PW_CHROME}:{});
 try{const ctx=await b.newContext({viewport:{width:1366,height:768}});
 const pc=await ctx.newPage();pc.on('pageerror',e=>out.errors.push('pc: '+e.message));
 await pc.goto(BASE+'refraction.html');await pc.evaluate(()=>{localStorage.clear();sessionStorage.clear();});await pc.reload();
 await pc.click('#case-form button[type=submit]');await pc.waitForSelector('#practice:not([hidden])');
 await pc.check('#remote-practice-toggle');await pc.waitForFunction(()=>window.remotePracticeLink?.code);
 const code=await pc.evaluate(()=>remotePracticeLink.code);await pc.waitForTimeout(600);
 await pc.screenshot({path:SHOTS+'desktop-1366x768.png'});
 // 手機
 const ph=await ctx.newPage();ph.on('pageerror',e=>out.errors.push('phone: '+e.message));ph.on('dialog',d=>d.accept());
 await ph.setViewportSize({width:390,height:844});await ph.goto(BASE+'remote.html?role=remote&code='+code);
 await ph.waitForFunction(()=>window.remoteLink?.connected&&window.PhoneSheet,null,{timeout:15000});ok('phone linked (BroadcastChannel) and sheet loaded',true);
 const keyHits=()=>ph.evaluate(()=>{const ks=[...document.querySelectorAll('#remote-host [data-key]')];const miss=ks.filter(k=>{const r=k.getBoundingClientRect(),el=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return !(el===k||k.contains(el));}).map(k=>k.dataset.key);return {n:ks.length,miss,panelHidden:document.getElementById('ps-panel').hidden};});
 let h=await keyHits();ok('390x844 minimized: every remote key hit by elementFromPoint',h.n>=40&&!h.miss.length&&h.panelHidden,h);
 // 展開、用小鍵盤填完整紀錄單
 await ph.click('#ps-tab');ok('sheet opens',await ph.evaluate(()=>!document.getElementById('ps-panel').hidden));
 const ans=await pc.evaluate(()=>{const g=Practice2DUI.game;return {truth:g.truth,net:{OD:g.hist.OD.retTarget,OS:g.hist.OS.retTarget},wd:g.wdCm};});
 const map={'-':'-','+':'+','.':'.','/':'/'};
 async function type(id,str){await ph.click(`.ps-cell[data-id="${id}"]`);for(const ch of str){const a=/\d/.test(ch)?ch:map[ch];await ph.click(`#ps-keys [data-a="${a}"]`);}}
 async function setKey(id,a){await ph.click(`.ps-cell[data-id="${id}"]`);await ph.click(`#ps-keys [data-a="${a}"]`);}
 const f=v=>(v>0?'+':v<0?'-':'')+Math.abs(v).toFixed(2);
 await type('wd',String(ans.wd));
 for(const e of ['OD','OS']){const t=ans.truth[e],n=ans.net[e];
  const rows={net:n,mp1:{s:Math.round((t.s+t.c/2-n.c/2)*4)/4,c:n.c,a:n.a},jcc:{s:Math.round((t.s+t.c/2-n.c/2)*4)/4,c:t.c,a:t.a},mp2:t,bal:t,ou:t};
  for(const [st,rx] of Object.entries(rows)){if(rx.s===0)await setKey(`${e}.${st}.s`,'set:PL');else await type(`${e}.${st}.s`,f(rx.s));if(rx.c){await type(`${e}.${st}.c`,f(rx.c));await type(`${e}.${st}.a`,String(rx.a));}else await setKey(`${e}.${st}.c`,'set:DS');}
  await type(`${e}.net.va`,'0.8');await type(`${e}.mp1.va`,'1.0-2');await type(`${e}.mp2.va`,'1.0');await setKey(`${e}.mp2.va`,'n:1');await setKey(`${e}.mp2.va`,'n:1');}
 await setKey('dom','set:OD');await type('ou.va','20/20');
 const cells=await ph.evaluate(()=>PhoneSheet.sheet.cells);ok('VA 1.0+2 typed with +1字 x2 and parsed',cells['OD.mp2.va']==='1.0+2'&&(await ph.evaluate(()=>PhoneSheetModel.parseVA('1.0+2').n))===2,{OD_mp2_va:cells['OD.mp2.va'],count:Object.keys(cells).length});
 await ph.screenshot({path:SHOTS+'phone-390x844-sheet.png'});
 // 最小化 → 遙控器每顆鍵可按、按了電腦有反應
 await ph.click('#ps-min');h=await keyHits();ok('minimize: panel hidden, all keys hit',h.panelHidden&&!h.miss.length,h);
 const before=await pc.evaluate(()=>RemotePractice.model.chart);await ph.click('#remote-host [data-key="chart:2"]');await pc.waitForFunction(()=>RemotePractice.model.chart===2,null,{timeout:5000}).catch(()=>{});
 ok('remote key works while minimized (chart:2 reached desktop)',(await pc.evaluate(()=>RemotePractice.model.chart))===2,{before});
 // 重新整理不掉
 await ph.reload();await ph.waitForFunction(()=>window.PhoneSheet&&window.remoteLink?.connected,null,{timeout:15000});
 const after=await ph.evaluate(()=>({cells:PhoneSheet.sheet.cells,hidden:document.getElementById('ps-panel').hidden}));
 ok('reload keeps all cells and minimized state',JSON.stringify(after.cells)===JSON.stringify(cells)&&after.hidden,{n:Object.keys(after.cells).length});
 await ph.click('#ps-tab');await ph.click('#ps-min');await ph.click('#ps-tab');
 ok('minimize<->expand round trip keeps data',JSON.stringify(await ph.evaluate(()=>PhoneSheet.sheet.cells))===JSON.stringify(cells));
 // 對答案：練習未結束 → locked → 確認後提前對答案
 await ph.click('#ps-check');await ph.waitForFunction(()=>PhoneSheet.answer,null,{timeout:8000}).catch(()=>{});
 const res=await ph.evaluate(()=>{const g=PhoneSheetModel.gradeSheet(PhoneSheet.sheet,PhoneSheet.answer);return {summary:g.summary,score:document.getElementById('ps-score').textContent,done:PhoneSheet.answer?.done,od_mp2:g.cells['OD.mp2.rx']?.state,od_mp2va:g.cells['OD.mp2.va'],refs:document.querySelectorAll('.ps-res .ps-ref').length};});
 ok('answer check graded every field',res.summary&&res.summary.blank===0&&res.summary.bad===0&&(res.summary.ok+res.summary.near)>=21&&res.od_mp2==='ok'&&res.refs>=10,res);
 await ph.evaluate(()=>document.querySelector('#ps-body').scrollTop=document.querySelector('[data-step="mp2"]').offsetTop-60);await ph.screenshot({path:SHOTS+'phone-390x844-answers.png'});
 // 390×700
 await ph.click('#ps-min');await ph.setViewportSize({width:390,height:700});await ph.waitForTimeout(400);h=await keyHits();ok('390x700 minimized: all keys hit',!h.miss.length,h);
 await ph.screenshot({path:SHOTS+'phone-390x700-minimized.png'});await ph.click('#ps-tab');await ph.click('.ps-cell[data-id="OS.mp1.va"]');await ph.screenshot({path:SHOTS+'phone-390x700-keypad.png'});
 const fit=await ph.evaluate(()=>{const k=document.getElementById('ps-keys').getBoundingClientRect();return {keysBottom:Math.round(k.bottom),vh:innerHeight,scrollW:document.documentElement.scrollWidth};});ok('390x700 keypad inside viewport, no horizontal overflow',fit.keysBottom<=fit.vh&&fit.scrollW<=390,fit);
 await pc.screenshot({path:SHOTS+'desktop-1366x768-after.png'});
 await pc.close();await ph.waitForFunction(()=>!window.remoteLink?.connected,null,{timeout:8000});
 await ph.click('#ps-check');
 ok('sheet keeps all data and explains answer check after disconnect',
  (await ph.locator('#ps-note').innerText())==='目前未連線到電腦，連線配對後即可對答案。'&&
  JSON.stringify(await ph.evaluate(()=>PhoneSheet.sheet.cells))===JSON.stringify(cells));
 }catch(e){out.errors.push('script: '+e.stack);console.log(e);}finally{await b.close();}
 ok('no page errors',!out.errors.length,out.errors);fs.writeFileSync(SHOTS+'result.json',JSON.stringify(out,null,1));const f=out.checks.filter(c=>!c.pass).length;console.log(f?`${f} FAILED`:'ALL PASS');process.exit(f?1:0);})();
