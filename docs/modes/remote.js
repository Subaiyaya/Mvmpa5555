/* ACP-8 control state machine. Source: supplied manual, printed pp.15–17. */
(()=>{'use strict';
const CHARTS=globalThis.ACP8_CHARTS;
const clone=x=>JSON.parse(JSON.stringify(x));
const get=id=>CHARTS.find(c=>c.id===id);
class ACP8 {
 constructor(saved){this.power=true;this.lamp=true;this.chart=1;this.mask='open';this.row=0;this.col=0;this.rg=false;this.program=0;this.step=-1;this.programs=[[],[]];this.editing=false;this.armed=false;this.lastActivity=Date.now();this.message='投影機開啟，起始圖卡 K。';if(saved?.version===1&&this.validPrograms(saved.programs))this.programs=clone(saved.programs);}
 validPrograms(p){return Array.isArray(p)&&p.length===2&&p.every(a=>Array.isArray(a)&&a.length<=30&&a.every(v=>v&&get(v.chart)&&['open','horizontal','vertical','single'].includes(v.mask)&&Number.isInteger(v.row)&&v.row>=0&&v.row<=2&&Number.isInteger(v.col)&&v.col>=0&&v.col<5&&typeof v.rg==='boolean'));}
 snapshot(){return {chart:this.chart,mask:this.mask,row:this.row,col:this.col,rg:this.rg};}
 restore(s){Object.assign(this,clone(s));this.normalize();}
 normalize(){let c=get(this.chart);if(!c.family){this.mask='open';this.rg=false;}this.row=Math.max(0,Math.min(Math.max(0,c.rows.length-1),this.row));this.col=Math.max(0,Math.min((c.counts[this.row]||1)-1,this.col));}
 select(id){if(!get(id))return;this.chart=id;this.mask='open';this.row=0;this.col=0;this.rg=false;this.message=get(id).name;}
 chooseMask(mode){const c=get(this.chart);if(!c.family){this.message='此專用圖卡不使用視力表遮罩。';return;}this.mask=mode;this.row=0;this.col=0;this.normalize();this.message={open:'開放全圖',horizontal:'水平單列遮罩',vertical:'垂直單行遮罩',single:'單一視標遮罩'}[mode];}
 adjacent(direction){const c=get(this.chart),family=CHARTS.filter(v=>v.family===c.family);const n=family.indexOf(c)+direction;if(n<0||n>=family.length){this.message='已到此類型圖卡的邊界。';return false;}this.chart=family[n].id;return true;}
 move(dx,dy){if(this.mask==='open'){this.message='先選擇水平、垂直或單字遮罩，再移動遮罩。';return;}let c=get(this.chart);if(dy&&this.mask!=='vertical'){let n=this.row+dy;if(n<0||n>=c.rows.length){if(!this.adjacent(dy))return;c=get(this.chart);this.row=dy>0?0:c.rows.length-1;}else this.row=n;}
 if(dx&&this.mask!=='horizontal'){let n=this.col+dx;if(n<0||n>=(c.counts[this.row]||1)){if(!this.adjacent(dx))return;c=get(this.chart);this.col=dx>0?0:(c.counts[this.row]||1)-1;}else this.col=n;}this.normalize();this.message='遮罩移動至 '+get(this.chart).name+' · '+(this.row+1)+' 列／'+(this.col+1)+' 字';}
 programMove(d){if(this.armed){if(d>0){this.armed=false;this.editing=true;this.programs[this.program]=[];this.message='P'+(this.program+1)+' 編程：選圖／遮罩後按 PROGRAM ▲ 寫入。';}return;}
 if(this.editing){if(d<0){this.message='編程請按 ▲ 寫入，RESET 結束。';return;}const p=this.programs[this.program];if(p.length<30)p.push(this.snapshot());this.message='已寫入 P'+(this.program+1)+' 第 '+p.length+' 步。';if(p.length===30){this.editing=false;this.step=-1;this.message+=' 30 步編程完成。';}return;}
 const p=this.programs[this.program];if(!p.length){this.message='P'+(this.program+1)+' 尚未設定，請先編寫程序。';return;}this.step=this.step<0?(d>0?0:p.length-1):(this.step+d+p.length)%p.length;this.restore(p[this.step]);this.message='P'+(this.program+1)+' · 第 '+(this.step+1)+'／'+p.length+' 步';}
 beginProgramming(){this.power=true;this.lamp=true;this.armed=true;this.editing=false;this.chart=1;this.mask='open';this.rg=false;this.step=-1;this.message='編程待命：以 P1/P2 選程序，再按 PROGRAM ▲ 開始（會取代該程序）。';}
 mainPower(resetHeld=false){if(this.power){this.power=false;this.lamp=false;this.armed=false;this.editing=false;this.message='投影機主電源已關閉。';}else if(resetHeld)this.beginProgramming();else{this.power=true;this.lamp=true;this.chart=1;this.mask='open';this.rg=false;this.step=-1;this.message='主電源開啟，起始圖卡 K。';}this.lastActivity=Date.now();}
 press(key){if(!this.power){this.message='先開啟投影機主電源。';return;}this.lastActivity=Date.now();if(key==='light'){this.lamp=!this.lamp;this.message=this.lamp?'投影燈開啟。':'投影燈關閉；操作鍵可喚醒。';return;}this.lamp=true;
 if(key.startsWith('chart:'))this.select(+key.split(':')[1]);
 else if(['open','horizontal','vertical','single'].includes(key))this.chooseMask(key);
 else if(key==='left')this.move(-1,0);else if(key==='right')this.move(1,0);else if(key==='up')this.move(0,-1);else if(key==='down')this.move(0,1);
 else if(key==='rg'){if(get(this.chart).family){this.rg=!this.rg;this.message=this.rg?'紅綠濾片加入。':'紅綠濾片移開。';}else this.message='這張專用圖卡不支援額外的 R/G 濾片。';}
 else if(key==='program-next')this.programMove(1);else if(key==='program-prev')this.programMove(-1);
 else if(key==='program'){this.program=1-this.program;this.step=-1;this.message='已選 P'+(this.program+1)+(this.armed?'；按 ▲ 開始編程。':'；按 PROGRAM ▲ 從第一步執行。');}
 else if(key==='reset'){if(this.editing||this.armed){this.editing=false;this.armed=false;this.step=-1;this.message='程序編寫結束，已儲存在此瀏覽器。';}else if(this.programs[this.program].length){this.step=0;this.restore(this.programs[this.program][0]);this.message='RESET：P'+(this.program+1)+' 第 1 步。';}else this.message='所選程序尚未設定，RESET 沒有程序第一步可呼叫。';}this.normalize();}
 idle(now=Date.now()){if(this.power&&this.lamp&&now-this.lastActivity>=600000){this.lamp=false;this.message='閒置 10 分鐘，投影燈自動關閉。';return true;}return false;}
}
globalThis.ACP8=ACP8;
// Every chart uses the publisher's original vector art; viewing a polar chart alone shows its combined projection.
function plateSVG(model){const c=get(model.chart),[x,y,w,h]=c.box;let mask='';const rows=c.rows.length;
 // Aperture boundaries follow optotype rows, avoiding a CSS blur or replacement chart.
 if(model.mask!=='open'&&rows){const count=c.counts[model.row],top=22,avail=220,rh=avail/rows;let rx=0,ry=0,rw=330,rhh=270;
 if(model.mask==='horizontal'||model.mask==='single'){ry=top+model.row*rh; rhh=rh;}
 if(model.mask==='vertical'||model.mask==='single'){const left=17,total=278;rx=left+model.col*total/count;rw=total/count;}
 mask=`<defs><mask id="mask-aperture"><rect width="330" height="270" fill="black"/><rect x="${rx}" y="${ry}" width="${rw}" height="${rhh}" fill="white"/></mask></defs>`;}
 let rg=model.rg?'<g style="mix-blend-mode:multiply"><rect width="165" height="270" fill="#ed172c"/><rect x="165" width="165" height="270" fill="#00a657"/></g>':'';
 const circle=c.round?'<defs><clipPath id="round-plate"><circle cx="165" cy="135" r="134"/></clipPath></defs>':'';
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 330 270" role="img" aria-label="${model.lamp&&model.power?c.name:'投影燈已熄滅'}"><rect width="330" height="270" fill="${model.lamp&&model.power?((c.round||model.mask!=='open')?'#000':'#fff'):'#121619'}"/>${model.lamp&&model.power?mask+circle+`<g ${mask?'mask="url(#mask-aperture)"':''} ${c.round?'clip-path="url(#round-plate)"':''}><svg width="330" height="270" viewBox="${x} ${y} ${w} ${h}" preserveAspectRatio="xMidYMid meet"><image href="assets/acp8-chart-source.svg" width="595.276" height="841.89"/></svg>${rg}</g>`:''}</svg>`;
}
globalThis.ACP8Plate=plateSVG;
// Two-window link, protocol v1. remote -> screen: {v,from,seq,type:'press'|'power'|'begin-programming'|'hello'|'bye'|'retino',...};
// 'retino'（2026-12-08 手機當檢影鏡握把）：{angle?:1–180, x?,y?:-1..1, phase?:'start'|'move'|'end'}，只有 2D 驗光頁遙控練習模式會套用；投影幕頁忽略。 screen -> remote: {v,type:'state',ack,state}|{v,type:'busy',to}|{v,type:'closed'}.
// The screen owns all state and only accepts whitelisted keys; the transport is swappable (stage 0 uses BroadcastChannel, same browser only).
const LINK_VERSION=1,LINK_KEYS=new Set([...CHARTS.map(c=>'chart:'+c.id),'open','horizontal','vertical','single','left','right','up','down','rg','program-next','program-prev','program','reset','light']);
function validCommand(m){if(!m||typeof m!=='object'||m.v!==LINK_VERSION||typeof m.from!=='string'||!m.from||m.from.length>40)return false;if(m.type==='press')return typeof m.key==='string'&&LINK_KEYS.has(m.key);if(m.type==='sheet-key')return m.force===undefined||typeof m.force==='boolean';if(m.type==='ask')return typeof m.key==='string'&&/^[a-z0-9-]{1,20}$/.test(m.key);if(m.type==='retino'){const n=(v,lo,hi)=>v===undefined||(typeof v==='number'&&Number.isFinite(v)&&v>=lo&&v<=hi);return n(m.angle,1,180)&&n(m.x,-1,1)&&n(m.y,-1,1)&&(m.y===undefined||m.x!==undefined)&&(m.phase===undefined||['start','move','end'].includes(m.phase));}
 if(m.type==='power')return typeof m.resetHeld==='boolean';return ['begin-programming','hello','bye'].includes(m.type);}
function stateMessage(model,ack=null){return {v:LINK_VERSION,type:'state',ack,state:{chart:model.chart,name:get(model.chart).name,mask:model.mask,row:model.row,col:model.col,rg:model.rg,power:model.power,lamp:model.lamp,program:model.program,step:model.step,steps:model.programs[model.program].length,editing:model.editing,armed:model.armed,message:model.message}};}
function broadcastTransport(code){if(typeof BroadcastChannel!=='function')return null;const ch=new BroadcastChannel('clinic.acp8.remote.v1.'+code),t={kind:'BroadcastChannel',onmessage:null,send(m){try{ch.postMessage(m);}catch{}},close(){ch.close();}};ch.onmessage=e=>t.onmessage?.(e.data);return t;}
// Stage 1: PeerJS public broker (0.peerjs.com; no account or key). Screen peer id = PEER_PREFIX+code. Data then flows device-to-device.
// A connection is trusted only if its metadata carries the screen's long random token (from the QR) or the screen user pressed 允許.
const PEER_PREFIX='mvmpa-acp8-v1-';
function peerHost(code,token,h){const P=globalThis.Peer;if(typeof P!=='function'){h.status('unsupported');return null;}
 let peer=null,opened=false,stopped=false,timer=0;const conns=new Set();
 const heal=ms=>{clearTimeout(timer);timer=setTimeout(()=>{timer=0;if(stopped)return;if(!peer||peer.destroyed)start();else if(peer.disconnected){try{peer.reconnect();}catch{start();}}},ms);};
 function start(){try{peer?.destroy();}catch{}peer=new P(PEER_PREFIX+code,{debug:0});
  peer.on('open',()=>{opened=true;h.status('ready');});
  peer.on('connection',conn=>{const c={id:conn.peer,ok:conn.metadata?.k===token,open:false,from:null,send(m){if(c.open)try{conn.send(m);}catch{}},close(){try{conn.close();}catch{}}};
   const gone=()=>{if(!conns.delete(c))return;c.open=false;h.gone(c);};conn.on('open',()=>{c.open=true;conns.add(c);});conn.on('data',d=>{if(c.open)h.message(d,c);});conn.on('close',gone);conn.on('error',gone);});
  peer.on('disconnected',()=>{if(stopped)return;h.status(opened?'reconnecting':'service');heal(opened?2000:5000);});
  peer.on('error',e=>{if(stopped)return;if(e.type==='unavailable-id'&&!opened)return h.status('taken');if(['peer-unavailable','negotiation-failed'].includes(e.type))return;h.status(e.type==='browser-incompatible'?'unsupported':e.type==='unavailable-id'?'reconnecting':'service');heal(5000);});}
 start();const watchdog=setInterval(()=>{if(!stopped&&!timer&&peer&&(peer.destroyed||peer.disconnected))heal(0);},10000);
 return {kind:'PeerJS',get clients(){return [...conns];},broadcast(m){conns.forEach(c=>c.ok&&c.send(m));},close(){stopped=true;clearTimeout(timer);clearInterval(watchdog);try{peer?.destroy();}catch{}}};}
function peerClient(code,token,h){const P=globalThis.Peer;if(typeof P!=='function'){h.status('unsupported');return null;}
 let peer=null,conn=null,stopped=false,timer=0,dial=0;
 const heal=ms=>{clearTimeout(timer);timer=setTimeout(()=>{if(stopped)return;if(!peer||peer.destroyed)start();else if(peer.disconnected){try{peer.reconnect();}catch{start();}}else if(!conn?.open)connect();},ms);};
 function start(){try{peer?.destroy();}catch{}conn=null;peer=new P({debug:0});peer.on('open',connect);peer.on('disconnected',()=>{if(stopped)return;if(!conn?.open)h.status('service');heal(conn?.open?2000:5000);});
  peer.on('error',e=>{if(stopped)return;if(e.type==='peer-unavailable'){conn=null;h.status('no-screen');heal(4000);}else if(e.type!=='negotiation-failed'){h.status(e.type==='browser-incompatible'?'unsupported':'service');heal(5000);}});}
 function connect(){if(stopped||!peer||peer.disconnected||peer.destroyed||conn?.open)return;try{conn?.close();}catch{}
  const c=conn=peer.connect(PEER_PREFIX+code,{reliable:true,serialization:'json',metadata:{k:token()}});h.status('dialing');clearTimeout(dial);
  dial=setTimeout(()=>{if(conn===c&&!c.open){conn=null;try{c.close();}catch{}h.status('direct-failed');heal(3000);}},12000);
  c.on('open',()=>{if(conn!==c)return;clearTimeout(dial);h.status('open');h.open?.();});c.on('data',d=>{if(conn===c)h.message(d);});
  const gone=()=>{if(conn!==c)return;conn=null;clearTimeout(dial);h.status('closed');heal(1500);};c.on('close',gone);c.on('error',gone);}
 start();
 return {kind:'PeerJS',get open(){return !!conn?.open;},send(m){if(conn?.open)try{conn.send(m);}catch{}},kick(){if(!conn?.open)heal(0);},close(){stopped=true;clearTimeout(timer);clearTimeout(dial);try{peer?.destroy();}catch{}}};}
globalThis.ACP8Link={version:LINK_VERSION,keys:LINK_KEYS,validCommand,stateMessage,peerPrefix:PEER_PREFIX,transports:{broadcast:broadcastTransport,peerHost,peerClient}};
// Loaded by refraction.html (遙控練習模式) only for the model, plate renderer and ACP8Link: no remote page markup there.
if(typeof document==='undefined'||!document.getElementById('remote-host'))return;
const $=id=>document.getElementById(id);let stored;try{stored=JSON.parse(localStorage.getItem('clinic.acp8.programs.v1'));}catch{}const model=new ACP8(stored);globalThis.remoteModel=model;
const chartKeys=[1,2,3,5,6,7,4,8,27,28,29,30,23,24,25,26,19,20,21,22,9,14,11,10,12,13,15,16,'program-prev','program-next',17,18,'open','reset','up','light','horizontal','left',null,'right','single','rg','down','program'];
const controlNames={'program-prev':'PROGRAM ▼ · 程序後退','program-next':'PROGRAM ▲ · 程序前進／寫入',open:'開放遮罩',reset:'RESET · 程序第一步',up:'遮罩向上',light:'LIGHT · 投影燈',horizontal:'水平遮罩',left:'遮罩向左',right:'遮罩向右',single:'單字遮罩',rg:'R/G · 紅綠濾片',down:'遮罩向下',program:'切換 P1／P2'};
// Physical remote has vertical-mask selector at row 9 col 1, horizontal at row 10 col 1, single at row 11 col 1.
chartKeys[32]='vertical';controlNames.vertical='垂直遮罩（I）';
// Open mask is obtained by reselecting a chart. The pictured I key is not an all-open key.
let svg=`<svg class="remote-photo" xmlns="http://www.w3.org/2000/svg" viewBox="88 78 335 1078"><defs><clipPath id="remote-silhouette"><path d="M120 92 Q100 94 98 116 L94 1080 Q92 1147 150 1153 L353 1153 Q412 1148 414 1090 L403 115 Q402 84 374 84 Z"/></clipPath></defs><image href="assets/acp8-photo.png" width="562" height="1156" clip-path="url(#remote-silhouette)"/>`;
const ys=[278,334,392,449,508,567,626,685,746,809,871];
chartKeys.forEach((key,i)=>{if(!key)return;const row=Math.floor(i/4),col=i%4,cx=[162,224,286,347][col],cy=ys[row];const label=typeof key==='number'?get(key).name:controlNames[key];const action=typeof key==='number'?'chart:'+key:key;svg+=`<rect tabindex="0" role="button" aria-label="${label}" data-key="${action}" class="remote-key" x="${cx-23}" y="${cy-17}" width="46" height="30" rx="3"><title>${label}</title></rect>`;});
svg+='</svg>';$('remote-host').innerHTML=svg;
let resetHeld=false;
function save(){try{localStorage.setItem('clinic.acp8.programs.v1',JSON.stringify({version:1,programs:model.programs}));}catch{model.message+='（此瀏覽器無法儲存，請匯出程序）';}}
// role: none = standalone (unchanged), screen = projector only, remote = remote only; both linked windows share one pairing code.
const params=new URLSearchParams(location.search),role=['screen','remote'].includes(params.get('role'))?params.get('role'):'solo';let link=null,ack=null,peer=null;
function display(s){$('chart-name').textContent=s.name;$('remote-message').textContent=s.message;$('remote-state').textContent=`電源 ${s.power?'ON':'OFF'} · 燈 ${s.lamp?'ON':'OFF'} · P${s.program+1} ${s.step<0?'待開始':`${s.step+1}/${s.steps}`} · ${s.editing?'編程中':s.armed?'編程待命':'操作中'}\n遮罩 ${s.mask} · R/G ${s.rg?'ON':'OFF'}`;$('main-power').textContent='投影機主電源 '+(s.power?'ON':'OFF');$('main-power').setAttribute('aria-pressed',s.power);}
function render(){if(role==='remote')return;$('projector-screen').innerHTML=plateSVG(model);display(stateMessage(model).state);save();if(role==='screen')link?.send({...stateMessage(model,ack),peer});}
let audio;function beep(n=1){try{audio??=new AudioContext();audio.resume();for(let i=0;i<n;i++){const osc=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime+i*.15;osc.frequency.value=1800;gain.gain.setValueAtTime(.025,t);gain.gain.exponentialRampToValueAtTime(.001,t+.07);osc.connect(gain);gain.connect(audio.destination);osc.start(t);osc.stop(t+.08);}}catch{}}
let sendCommand=()=>{};
function press(key){if(role==='remote'){sendCommand({type:'press',key});return;}const armed=model.armed,editing=model.editing,on=model.power;model.press(key);if(on)beep(key==='program'?model.program+1:armed&&key==='program-next'?3:editing&&key==='program-next'?4:1);render();}
$('remote-host').addEventListener('click',e=>{const k=e.target.closest('[data-key]');if(k)press(k.dataset.key);});
$('remote-host').addEventListener('keydown',e=>{const k=e.target.closest('[data-key]');if(k&&['Enter',' '].includes(e.key)){e.preventDefault();press(k.dataset.key);}});
$('remote-host').addEventListener('pointerover',e=>{const k=e.target.closest('[data-key]');if(k)$('key-caption').textContent=k.getAttribute('aria-label');});
$('remote-host').addEventListener('pointerdown',e=>{if(e.target.closest('[data-key="reset"]'))resetHeld=true;});window.addEventListener('pointerup',()=>resetHeld=false);
$('main-power').onclick=()=>{if(role==='remote')return sendCommand({type:'power',resetHeld});model.mainPower(resetHeld);render();};$('edit-program').onclick=()=>{if(role==='remote')return sendCommand({type:'begin-programming'});model.beginProgramming();render();};
$('key-hints').onchange=e=>document.querySelectorAll('.remote-key').forEach(k=>k.style.stroke=e.target.checked?'#e7cb7388':'');
$('show-program').onclick=()=>{$('program-steps').replaceChildren();model.programs.forEach((p,i)=>{const t=document.createElement('h3');t.textContent='P'+(i+1)+' · '+p.length+' 步';$('program-steps').append(t);p.forEach((s,j)=>{const el=document.createElement('div');el.className='program-step';el.textContent=`${j+1}. ${get(s.chart).name} · ${s.mask} · ${s.row+1}/${s.col+1} · R/G ${s.rg?'ON':'OFF'}`;$('program-steps').append(el);});});};
$('export-program').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({version:1,programs:model.programs},null,2)],{type:'application/json'}));a.download='ACP8-P1-P2.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);};
$('import-program').onchange=async e=>{try{const data=JSON.parse(await e.target.files[0].text());if(data.version!==1||!model.validPrograms(data.programs))throw Error('檔案格式或程序內容不正確');model.programs=clone(data.programs);model.step=-1;model.message='P1、P2 已匯入。';}catch(err){model.message='匯入失敗：'+err.message;}render();};
let full=false;function fullscreen(){full=!full;$('projection').classList.toggle('projection-full',full);$('exit-full').hidden=!full;} $('projection-enlarge').onclick=fullscreen;$('exit-full').onclick=fullscreen;document.addEventListener('keydown',e=>{if(e.key==='Escape'&&full)fullscreen();});
$('chart-list').innerHTML=CHARTS.map(c=>`<button data-chart="${c.id}">${c.id}. ${c.name}</button>`).join('');$('chart-list').onclick=e=>{const b=e.target.closest('[data-chart]');if(b)press('chart:'+b.dataset.chart);};
if(role!=='solo'){
 // Both roles listen on BroadcastChannel (same browser, trusted, offline) and PeerJS (cross-device). Duplicate deliveries are dropped by seq.
 const PEER_TIMEOUT=5000,TOKEN=/^[0-9a-f]{32}$/,validCode=c=>/^\d{6}$/.test(c||''),lamp=(on,text,bad=false)=>{$('link-lamp').classList.toggle('on',on);$('link-text').textContent=text;$('link-panel').classList.toggle('link-error',bad);};
 const rand=n=>{const a=new Uint8Array(n);crypto.getRandomValues(a);return [...a].map(b=>b.toString(16).padStart(2,'0')).join('');};
 const store=(k,v)=>{try{if(v===undefined)return sessionStorage.getItem(k);sessionStorage.setItem(k,v);}catch{}return null;};
 const loadLib=src=>new Promise(r=>{const s=document.createElement('script');s.src=src;s.onload=()=>r(true);s.onerror=()=>r(false);document.head.append(s);});
 document.body.classList.add('role-'+role);$('link-panel').hidden=false;
 const title=role==='screen'?'ACP-8 · 投影幕（連動）':'ACP-8 · 遙控器（連動）';document.querySelector('header strong').textContent=title;document.title=title;
 let code=params.get('code');
 if(role==='screen'){
  if(!validCode(code)){code=String(crypto.getRandomValues(new Uint32Array(1))[0]%1e6).padStart(6,'0');history.replaceState(null,'','?role=screen&code='+code);}
  let token=store('clinic.acp8.link.'+code);if(!TOKEN.test(token||'')){token=rand(16);store('clinic.acp8.link.'+code,token);}
  $('link-code').textContent='配對碼 '+code;$('open-remote').hidden=false;
  $('open-remote').onclick=()=>window.open('remote.html?role=remote&code='+code,'acp8-remote-'+code,'width=420,height=900');
  const joinURL=new URL('remote.html?role=remote&code='+code+'&k='+token,location.href).href,manualURL=new URL('remote.html?role=remote',location.href).href;
  const local=!/^https?:$/.test(location.protocol)||/^(localhost|127\.|\[::1\]|0\.0\.0\.0)/.test(location.hostname);
  $('link-hint').hidden=false;$('link-hint').textContent='手機掃 QR 直接連線；或手機開 '+manualURL+' 輸入配對碼。'+(local?'（目前是本機網址，手機開不了，請改用發布後的網址。）':'');
  const bc=ACP8Link.transports.broadcast(code);let net=null,netState='loading',pending=null,peerSeen=0;const seen=new Map();
  link={kind:'BroadcastChannel+PeerJS',send(m){bc?.send(m);net?.broadcast(m);}};
  const texts={loading:'正在連線到配對服務…',ready:'等待手機掃描 QR 或輸入配對碼',reconnecting:'與配對服務的連線中斷，正在重新連線…（已連上的手機不受影響）',service:'連線服務暫時無法使用（網路或 PeerJS 公用伺服器問題），會自動重試；現在可改用單機模式。',unsupported:'此瀏覽器不支援跨裝置連動；可改用單機模式，或用下方按鈕在同一台電腦開遙控器視窗。',failed:'連線元件載入失敗；可改用單機模式，或在同一台電腦開遙控器視窗。',taken:'配對碼被占用，正在換一個…'};
  const status=()=>{const on=!!peer&&Date.now()-peerSeen<PEER_TIMEOUT,asking=!!pending?.open;$('link-request').hidden=!asking||on;
   lamp(on,on?'遙控器已連線':asking?'有手機以配對碼要求連線，請按「允許」':texts[netState],!on&&['service','unsupported','failed'].includes(netState));};
  const reply=(src,m)=>src?src.send(m):bc?.send(m);
  function handle(m,src){if(!validCommand(m))return;const now=Date.now();
   if(peer&&peer!==m.from&&now-peerSeen<PEER_TIMEOUT){if(m.type!=='bye')reply(src,{v:LINK_VERSION,type:'busy',to:m.from});return;}
   if(src&&!src.ok){if(m.type==='bye'){if(pending===src)pending=null;return status();}if(!pending?.open)pending=src;
    if(pending===src){src.from=m.from;src.send({v:LINK_VERSION,type:'pending',to:m.from});}else src.send({v:LINK_VERSION,type:'busy',to:m.from});return status();}
   if(Number.isInteger(m.seq)){const last=seen.get(m.from);if(last!==undefined&&m.seq<=last)return;seen.set(m.from,m.seq);}
   if(m.type==='bye'){peer=null;status();return;}
   peer=m.from;peerSeen=now;ack=Number.isInteger(m.seq)?m.seq:null;
   if(m.type==='press')press(m.key);else if(m.type==='power'){model.mainPower(m.resetHeld);render();}else if(m.type==='begin-programming'){model.beginProgramming();render();}else if(m.type!=='retino')link.send({...stateMessage(model,ack),peer});
   ack=null;status();}
  if(bc)bc.onmessage=m=>handle(m,null);
  $('link-allow').onclick=()=>{const c=pending;pending=null;if(c?.open){c.ok=true;c.send({v:LINK_VERSION,type:'token',to:c.from,k:token});c.send({...stateMessage(model),peer});}status();};
  $('link-deny').onclick=()=>{const c=pending;pending=null;if(c?.open){c.send({v:LINK_VERSION,type:'denied',to:c.from});setTimeout(()=>c.close(),300);}status();};
  Promise.all([loadLib('vendor/peerjs-1.5.5.min.js'),loadLib('vendor/qrcode-generator-2.0.4.js')]).then(([peerOk,qrOk])=>{
   if(qrOk&&typeof globalThis.qrcode==='function'){try{const q=qrcode(0,'M');q.addData(joinURL);q.make();$('link-qr').innerHTML=q.createSvgTag({cellSize:4,margin:3,scalable:true,alt:'遙控器連線 QR 碼'});$('link-qr').hidden=false;}catch{}}
   if(!peerOk){netState='failed';return status();}
   net=ACP8Link.transports.peerHost(code,token,{status(s){if(s==='taken'){netState=s;status();net?.close();return setTimeout(()=>location.replace('remote.html?role=screen'),800);}netState=s;status();},message:handle,gone(c){if(pending===c)pending=null;status();}});
   status();});
  addEventListener('pagehide',()=>{link.send({v:LINK_VERSION,type:'closed'});net?.close();});setInterval(status,1000);status();
  globalThis.remoteLink={role,code,token,joinURL,get peer(){return peer;},transport:link.kind,get netState(){return netState;},get clients(){return net?net.clients.map(c=>({id:c.id,ok:c.ok})):[];}};
 }else{
  // 手機遙控器一屏（2026-12-08，只在 ?role=remote）：照片裁到按鍵區並依可視高度縮放；熱區放大到整格（排列照實物不動）；
  // 頁首導覽、主電源、改用單機、程序設定收進「⋯」防誤觸；按鍵閃光／震動回饋，沒送到投影幕時明確提示重按。
  const fit=(()=>{const photo=document.querySelector('.remote-photo'),VB=[122,240,268,672];photo.setAttribute('viewBox',VB.join(' '));
   const xs=[162,224,286,347];chartKeys.forEach((key,i)=>{if(!key)return;const row=Math.floor(i/4),col=i%4,cx=xs[col],cy=ys[row],up=row?(cy-ys[row-1])/2:28,down=row<ys.length-1?(ys[row+1]-cy)/2:31,left=col?(cx-xs[col-1])/2:31,right=col<3?(xs[col+1]-cx)/2:31;
    const el=photo.querySelector(`[data-key="${typeof key==='number'?'chart:'+key:key}"]`);el.setAttribute('x',cx-left);el.setAttribute('width',left+right);el.setAttribute('y',cy-2-up);el.setAttribute('height',up+down);el.setAttribute('rx',6);});
   const more=document.createElement('details');more.id='remote-more';
   more.innerHTML='<summary aria-label="更多：主電源、導覽、單機模式、程序設定">⋯</summary><div class="remote-more-body"><p class="muted">不常用的操作收在這裡，避免單手操作時誤觸。</p><div class="remote-more-nav"></div><button type="button" class="remote-more-close">收起選單</button></div>';
   const box=more.querySelector('.remote-more-body'),nav=more.querySelector('.remote-more-nav'),close=more.querySelector('.remote-more-close');
   box.insertBefore($('main-power'),nav);nav.append(...document.querySelectorAll('header nav a'),document.querySelector('#link-panel a[href="remote.html"]'),$('key-hints').closest('label'));
   document.querySelectorAll('.projector>details').forEach(d=>box.insertBefore(d,close));close.onclick=()=>{more.open=false;};
   const note=document.createElement('div');note.id='remote-notice';note.setAttribute('role','alert');note.hidden=true;$('link-panel').append(more,note);
   let timer=0;const notice=(text,kind='',ms=0)=>{clearTimeout(timer);note.textContent=text;note.className=kind;note.hidden=!text;if(ms)timer=setTimeout(()=>{note.hidden=true;note.textContent='';},ms);};
   const flash=(el,cls)=>{if(!el)return;el.classList.remove('sent','lost');void el.getBoundingClientRect();el.classList.add(cls);clearTimeout(el._flash);el._flash=setTimeout(()=>el.classList.remove(cls),cls==='lost'?1200:260);};
   const buzz=p=>{try{navigator.vibrate?.(p);}catch{}};
   // Fit the whole key area into the space left under the status bar (visual viewport height on phones), keeping the photo's aspect ratio.
   const size=()=>{photo.style.width=photo.style.height='';const top=photo.getBoundingClientRect().top+scrollY,avail=(globalThis.visualViewport?.height||innerHeight)-top-12-(($('ask-remote')&&!$('ask-remote').hidden)?$('ask-remote').offsetHeight+6:0),maxW=$('remote-host').clientWidth-8;
    let h=Math.max(300,avail),w=h*VB[2]/VB[3];if(w>maxW){w=maxW;h=w*VB[3]/VB[2];}photo.style.width=w.toFixed(1)+'px';photo.style.height=h.toFixed(1)+'px';};
   addEventListener('resize',size);globalThis.visualViewport?.addEventListener('resize',size);if(globalThis.ResizeObserver){const ro=new ResizeObserver(size);['link-panel','remote-state'].forEach(id=>ro.observe($(id)));ro.observe(document.querySelector('.remote-studio .status'));}size();
   return {notice,flash,buzz,size};})();
  $('chart-name').textContent='尚未連上投影幕';$('remote-message').textContent='';$('remote-state').textContent='';
  // 紀錄單使用手機本機儲存，從未配對或重新連線時也能填寫。
  const sheetStyle=document.createElement('link');
  sheetStyle.rel='stylesheet';sheetStyle.href='phone-sheet.css?v=20261214-2';document.head.append(sheetStyle);
  loadLib('phone-sheet-model.js?v=20261214-2').then(loaded=>{if(loaded)loadLib('phone-sheet.js?v=20261216-1');});
  if(!validCode(code)){$('link-join').hidden=false;lamp(false,'請輸入投影幕上的 6 位數配對碼');$('link-join').onsubmit=e=>{e.preventDefault();const v=$('link-code-input').value.trim();if(validCode(v))location.search='?role=remote&code='+v;else lamp(false,'配對碼是 6 位數字');};
   $('remote-host').addEventListener('click',e=>{const k=e.target.closest('[data-key]');if(!k)return;fit.flash(k,'lost');fit.buzz([40,60,40]);fit.notice('尚未配對：請先輸入投影幕上的配對碼，這次按鍵沒有送出。','bad',4000);});}
  else{
   $('link-code').textContent='配對碼 '+code;
   let token=params.get('k');if(TOKEN.test(token||''))store('clinic.acp8.link.'+code,token);else token=store('clinic.acp8.link.'+code);if(!TOKEN.test(token||''))token='';
   const bc=ACP8Link.transports.broadcast(code);let net=null,netState='loading',pending=false,denied=false,lastRtt=null;const sentAt=new Map();
   const me=rand(5);let seq=0,lastState=0,lastSent=0,lastAck=0,busy=false,state=null,started=Date.now();
   const texts={loading:'正在連線到配對服務…',dialing:'正在連線投影幕…',open:'已連上，等待投影幕回應…',closed:'連線中斷，正在自動重新連線…','no-screen':'找不到配對碼 '+code+' 的投影幕：請確認電腦上的投影幕頁面還開著、配對碼正確。會自動重試。','direct-failed':'無法直接連到電腦：請讓手機和電腦連同一個 Wi-Fi（或用手機熱點），正在重試…',service:'連線服務暫時無法使用（網路或 PeerJS 公用伺服器問題），正在重試；可改用單機模式。',unsupported:'此瀏覽器不支援跨裝置連動，請改用單機模式。',failed:'連線元件載入失敗，請檢查網路或改用單機模式。'};
   const status=()=>{const on=!busy&&!denied&&Date.now()-lastState<PEER_TIMEOUT;let text=denied?'投影幕拒絕了這次連線，請在電腦上確認後重新輸入配對碼。':busy?'投影幕已被另一個遙控器使用':on?(lastSent>lastAck?'已送出，等待投影幕回應…':'已連線投影幕'):pending?'已找到投影幕，請在電腦上按「允許」':texts[netState];
    if(!on&&!busy&&!denied&&!pending&&Date.now()-started>10000&&['dialing','open','closed','loading'].includes(netState))text+=' 若一直連不上：請讓手機和電腦連同一個 Wi-Fi，或改用單機模式。';
    lamp(on,text,!on&&(denied||['service','unsupported','failed','no-screen','direct-failed'].includes(netState)));};
   sendCommand=c=>{const msg={v:LINK_VERSION,from:me,seq:++seq,...c};bc?.send(msg);net?.send(msg);if(!bc&&!net)return status();if(c.type!=='hello'&&c.type!=='retino'){lastSent=seq;sentAt.set(seq,performance.now());status();}};
   const onMessage=m=>{if(!m||typeof m!=='object'||m.v!==LINK_VERSION)return;if(m.type==='sheet-key'&&m.to===me){dispatchEvent(new CustomEvent('acp8:sheet-key',{detail:m}));return;}
    if(m.type==='busy'&&m.to===me)busy=true;
    else if(m.type==='pending'&&m.to===me)pending=true;
    else if(m.type==='denied'&&m.to===me){denied=true;net?.close();net=null;}
    else if(m.type==='token'&&m.to===me&&TOKEN.test(m.k||'')){token=m.k;pending=false;store('clinic.acp8.link.'+code,token);history.replaceState(null,'','?role=remote&code='+code+'&k='+token);}
    else if(m.type==='closed')lastState=0;
    else if(m.type==='state'&&m.state&&typeof m.state==='object'){if(m.peer&&m.peer!==me){busy=true;return status();}busy=false;pending=false;lastState=Date.now();
     if(Number.isInteger(m.ack)){lastAck=Math.max(lastAck,m.ack);if(sentAt.has(m.ack)){lastRtt=Math.round(performance.now()-sentAt.get(m.ack));sentAt.delete(m.ack);}}state=m.state;display(state);ackFeedback(m);dispatchEvent(new CustomEvent('acp8:state',{detail:state}));}
    status();};
   // Key feedback: flash + short buzz when sent; when the link is down (or the screen never acks this exact press) say plainly that it must be pressed again.
   let want=null,waitT=0;
   const keyFeedback=(el,label)=>{const on=!busy&&!denied&&Date.now()-lastState<PEER_TIMEOUT,s=seq;clearTimeout(waitT);
    if(!on){want={seq:s,label,lost:true};fit.flash(el,'lost');fit.buzz([40,60,40]);fit.notice((denied?'投影幕拒絕了連線':busy?'投影幕正被另一個遙控器使用':pending?'等待電腦按「允許」中':'未連上投影幕')+'：「'+label+'」沒有送出，連上後請重按。','bad');return;}
    want={seq:s,label,lost:false};fit.flash(el,'sent');fit.buzz(12);
    waitT=setTimeout(()=>{if(want?.seq===s&&!want.lost){want.lost=true;fit.flash(el,'lost');fit.notice('投影幕沒有回應：「'+label+'」可能沒送到，請確認連線後重按。','bad');}},2500);};
   function ackFeedback(m){if(!want)return;if(m.ack===want.seq){if(want.lost)fit.notice('「'+want.label+'」已送達投影幕。','ok',2000);clearTimeout(waitT);want=null;}
    else if(want.lost){fit.notice('已重新連線。剛才「'+want.label+'」沒送到，請重按。','warn',5000);want=null;}}
   $('remote-host').addEventListener('click',e=>{const k=e.target.closest('[data-key]');if(k)keyFeedback(k,k.getAttribute('aria-label'));});
   $('remote-host').addEventListener('keydown',e=>{const k=e.target.closest('[data-key]');if(k&&['Enter',' '].includes(e.key))keyFeedback(k,k.getAttribute('aria-label'));});
   $('main-power').addEventListener('click',()=>keyFeedback(null,'主電源'));
   if(bc)bc.onmessage=onMessage;
   loadLib('vendor/peerjs-1.5.5.min.js').then(peerOk=>{if(denied)return;if(!peerOk){netState='failed';return status();}net=ACP8Link.transports.peerClient(code,()=>token,{status(s){netState=s;status();},message:onMessage,open(){sendCommand({type:'hello'});}});status();});
   // Keep the phone awake while paired; on return from lock screen, reconnect at once and ask the screen for current state.
   let wake=null;const wakeUp=async()=>{if(wake||document.visibilityState!=='visible'||!navigator.wakeLock)return;try{wake=await navigator.wakeLock.request('screen');wake.addEventListener('release',()=>{wake=null;});}catch{}};
   document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){net?.kick();sendCommand({type:'hello'});wakeUp();}});addEventListener('pointerdown',wakeUp,{once:true});wakeUp();
   addEventListener('pagehide',()=>{sendCommand({type:'bye'});net?.close();});
   setInterval(()=>{if(!denied)sendCommand({type:'hello'});status();},2000);sendCommand({type:'hello'});status();
   globalThis.remoteLink={role,code,id:me,transport:'BroadcastChannel+PeerJS',send(c){if(c&&(c.type==='retino'||c.type==='sheet-key'||c.type==='ask'))sendCommand(c);},get state(){return state;},get connected(){return !busy&&!denied&&Date.now()-lastState<PEER_TIMEOUT;},get netState(){return netState;},get peerOpen(){return !!net?.open;},get lastRtt(){return lastRtt;},get pending(){return pending;},get hasToken(){return !!token;},get wakeLock(){return !!wake;}};
   // 手機當檢影鏡握把（同一配對，「⋯」選單切換）：另載 retino-handle.js／css，遙控器畫面不變。
   {const l=document.createElement('link');l.rel='stylesheet';l.href='retino-handle.css?v=20261212-3';document.head.append(l);loadLib('retino-handle.js?v=20261212-3');}
   // 問診輪盤（2026-12-12）：遙控器照片下方一排類別按鈕，長按出輪盤；只在連上 2D 驗光頁（state 帶 ask）時出現。
   {const l=document.createElement('link');l.rel='stylesheet';l.href='ask-wheel.css?v=20261215-1';document.head.append(l);loadLib('ask-wheel.js?v=20261215-1');}
  }
 }
}
if(role!=='remote')setInterval(()=>{if(model.idle())render();},1000);render();
})();
