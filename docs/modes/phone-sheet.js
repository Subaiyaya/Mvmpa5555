// 手機期末考紀錄單（2026-12-12，只在 remote.html?role=remote 載入）：自己填、存在手機 localStorage（重整不掉），
// 自訂小鍵盤（不叫系統鍵盤），可一鍵最小化成狀態列上的「📋 紀錄單」小鈕（不蓋遙控器），練習結束後向電腦要參考答案逐欄對答案。
(()=>{'use strict';const M=globalThis.PhoneSheetModel,link=()=>globalThis.remoteLink;if(!M||document.getElementById('ps-panel'))return;
const KEY='clinic.phone-sheet.v1',ANS='clinic.phone-sheet.key.v1',$=id=>document.getElementById(id);
const load=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k));return v&&typeof v==='object'?v:d;}catch{return d;}};
let sheet=load(KEY,null);if(!sheet||sheet.v!==1||typeof sheet.cells!=='object')sheet={v:1,cells:{},open:false,active:'wd'};
let answer=load(ANS,null);if(answer&&answer.v!==1)answer=null;
const save=()=>{sheet.updated=Date.now();try{localStorage.setItem(KEY,JSON.stringify(sheet));}catch{note('這台手機無法儲存（可能是無痕模式），重新整理會不見。','bad');}};
// ---------- 欄位順序（2026-12-12 考卷版面：照實物紀錄單①～⑥；檢影 Gross 不在考卷上，不顯示也不計分） ----------
const UI=M.STEPS.filter(s=>s.id!=='gross');
const TITLES={net:'① Retinoscopy',mp1:'② 1st MPMVA',jcc:'③ JCC',mp2:'④ 2nd MPMVA',bal:'⑤ Binocular balance',ou:'⑥ OU MPMVA'};
const order=['sid','wd','dom','pd','date'],kinds={sid:'num',wd:'wd',dom:'dom',pd:'num',date:'num','ou.va':'va'},labels={sid:'學號',wd:'工作距離',dom:'主利眼',pd:'PD',date:'Date','ou.va':'⑥ OU MPMVA 雙眼 VA'};
for(const st of UI)for(const e of M.EYES){for(const p of ['s','c','a'])order.push(`${e}.${st.id}.${p}`),kinds[`${e}.${st.id}.${p}`]=p;if(st.va)order.push(`${e}.${st.id}.va`),kinds[`${e}.${st.id}.va`]='va';if(st.ouVA&&e==='OD')order.push('ou.va');}
const partName={s:'球面',c:'柱面',a:'軸',va:'VA'};
const cellLabel=id=>{const k=id.split('.');if(k.length<3)return labels[id];return `${TITLES[k[1]]||k[1]} ${k[0]} ${partName[k[2]]}`;};
// 對答案只看考卷上看得到的欄位（舊版留下的 Gross 值不計）。
const graded=()=>{const c={};for(const k in sheet.cells)if(!/^O[DS]\.gross\./.test(k))c[k]=sheet.cells[k];return {...sheet,cells:c};};
// ---------- DOM ----------
const tab=document.createElement('button');tab.id='ps-tab';tab.type='button';tab.className='ps-tab';
const panel=document.createElement('section');panel.id='ps-panel';panel.className='ps-panel';panel.setAttribute('role','dialog');panel.setAttribute('aria-label','期末考紀錄單');
const cell=(id,ph)=>`<button type="button" class="ps-cell" data-id="${id}" data-kind="${kinds[id]}" aria-label="${cellLabel(id)}"><span class="ps-v"></span><span class="ps-ph">${ph}</span></button>`;
// 姓名、受測者要打中文，用系統鍵盤（其餘欄位都用自訂小鍵盤）。
const txt=(id,lab)=>`<input type="text" class="ps-text" data-text="${id}" aria-label="${lab}" autocomplete="off" maxlength="20">`;
let body='<div class="ps-paper"><div class="ps-top"><div class="ps-title">視光學實驗（二）期末考　<span>練習用</span></div><div class="ps-idbox"><span class="ps-k">學號</span>'+cell('sid','')+'<span class="ps-k ps-k2">姓<br>名</span>'+txt('name','姓名')+'</div></div>'+
 '<div class="ps-hdr"><div class="ps-f ps-wd"><span class="ps-k">工作距離：</span>'+cell('wd','67')+'<span class="ps-u">cm</span><span class="ps-res" data-res="wd"></span></div>'+
 '<div class="ps-f ps-subj"><span class="ps-k">受測者：</span>'+txt('subj','受測者')+'</div>'+
 '<div class="ps-f ps-dom"><span class="ps-k">主利眼：</span>'+cell('dom','OD / OS')+'<span class="ps-res" data-res="dom"></span></div>'+
 '<div class="ps-f ps-pd"><span class="ps-k">PD:</span>'+cell('pd','')+'</div>'+
 '<div class="ps-f ps-date"><span class="ps-k">Date:</span>'+cell('date','　/　/')+'</div></div>'+
 '<div class="ps-sec">檢測項目</div><div class="ps-items">';
for(const st of UI){body+=`<div class="ps-block" data-step="${st.id}"><h3>${TITLES[st.id]}</h3>`;
 for(const e of M.EYES){const vaId=st.va?`${e}.${st.id}.va`:st.ouVA&&e==='OD'?'ou.va':null;
  body+=`<div class="ps-line"><span class="ps-eye">${e}:</span><span class="ps-rx">`+cell(`${e}.${st.id}.s`,'S')+cell(`${e}.${st.id}.c`,'C')+'<i class="ps-x">×</i>'+cell(`${e}.${st.id}.a`,'A')+'</span>'+
   (vaId?'<span class="ps-valab">VA:</span>'+cell(vaId,''):'<span></span><span></span>')+`</div><span class="ps-res" data-res="${e}.${st.id}"></span>`;
  if(vaId==='ou.va')body+='<span class="ps-res" data-res="ou.va"></span>';}
 body+='</div>';}
body+='</div></div><div class="ps-foot"><p class="ps-help">點欄位用下方小鍵盤填（姓名、受測者用手機鍵盤）。VA 可寫 1.0、1.0+2（多看 2 字）、1.0-2（少 2 字）、0.8、20/20、20/25+1。度數：球面 -2.25 / +1.00 / PL，柱面寫負柱面（DS = 沒散光），軸 1～180。對答案：度數 ±0.25D 內 ✓（檢影 ±0.50D），軸 ±5°（柱面 ≥1.00D）或 ±10°；VA ±3 字內 ✓，±7 字 △。</p><button type="button" id="ps-new" class="ps-danger">新紀錄單（清空）</button></div>';
panel.innerHTML='<div class="ps-head"><strong>期末考紀錄單</strong><span id="ps-score" class="ps-score"></span><button type="button" id="ps-check" class="primary">對答案</button><button type="button" id="ps-min" aria-label="最小化紀錄單">▾ 縮小</button></div>'+
 '<div id="ps-note" class="ps-note" role="status" hidden></div><div id="ps-body" class="ps-body">'+body+'</div><div id="ps-keys" class="ps-keys" role="group" aria-label="紀錄單小鍵盤"></div>';
document.body.append(panel);const lp=$('link-panel'),more=$('remote-more');if(more)lp.insertBefore(tab,more);else lp.append(tab);
// ---------- 小鍵盤 ----------
const K=(t,a=t,span)=>({t,a,span});
const pads={
 s:[[K('7'),K('8'),K('9'),K('+'),K('−','-'),K('⌫','bs')],[K('4'),K('5'),K('6'),K('.'),K('PL','set:PL'),K('清除','clr')],[K('1'),K('2'),K('3'),K('.25','dec:25'),K('.50','dec:50'),K('.75','dec:75')],[K('0'),K('.00','dec:00'),K('‹ 上一格','prev',2),K('下一格 ›','next',2)]],
 c:[[K('7'),K('8'),K('9'),K('+'),K('−','-'),K('⌫','bs')],[K('4'),K('5'),K('6'),K('.'),K('DS','set:DS'),K('清除','clr')],[K('1'),K('2'),K('3'),K('.25','dec:25'),K('.50','dec:50'),K('.75','dec:75')],[K('0'),K('.00','dec:00'),K('‹ 上一格','prev',2),K('下一格 ›','next',2)]],
 a:[[K('7'),K('8'),K('9'),K('180','set:180'),K('90','set:90'),K('⌫','bs')],[K('4'),K('5'),K('6'),K('45','set:45'),K('135','set:135'),K('清除','clr')],[K('1'),K('2'),K('3'),K('0'),K('5'),K('10','set:10')],[K('‹ 上一格','prev',3),K('下一格 ›','next',3)]],
 va:[[K('7'),K('8'),K('9'),K('+'),K('−','-'),K('⌫','bs')],[K('4'),K('5'),K('6'),K('.'),K('/'),K('清除','clr')],[K('1'),K('2'),K('3'),K('+1字','n:1'),K('−1字','n:-1'),K('20/','set:20/')],[K('0'),K('1.0','set:1.0'),K('‹ 上一格','prev',2),K('下一格 ›','next',2)]],
 wd:[[K('7'),K('8'),K('9'),K('40','set:40'),K('50','set:50'),K('⌫','bs')],[K('4'),K('5'),K('6'),K('57','set:57'),K('67','set:67'),K('清除','clr')],[K('1'),K('2'),K('3'),K('0'),K('80','set:80'),K('100','set:100')],[K('‹ 上一格','prev',3),K('下一格 ›','next',3)]],
 dom:[[K('OD 右眼','set:OD',3),K('OS 左眼','set:OS',3)],[K('清除','clr',2),K('‹ 上一格','prev',2),K('下一格 ›','next',2)]],
 num:[[K('7'),K('8'),K('9'),K('.'),K('/'),K('⌫','bs')],[K('4'),K('5'),K('6'),K('0'),K('今天','today'),K('清除','clr')],[K('1'),K('2'),K('3'),K('‹ 上一格','prev'),K('下一格 ›','next',2)]]};
if(!kinds[sheet.active])sheet.active='wd';
function drawKeys(){const kind=kinds[sheet.active]||'s',lab=cellLabel(sheet.active)||'';
 $('ps-keys').innerHTML=`<div class="ps-keys-title">輸入：<b>${lab}</b><span class="ps-cur">${esc(sheet.cells[sheet.active]||'')}</span></div>`+pads[kind].map(r=>r.map(k=>`<button type="button" data-a="${k.a}"${k.span?` style="grid-column:span ${k.span}"`:''}>${k.t}</button>`).join('')).join('');}
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function edit(a){const id=sheet.active,kind=kinds[id];let v=sheet.cells[id]||'';
 if(a==='next'||a==='prev'){const i=order.indexOf(id);select(order[Math.max(0,Math.min(order.length-1,i+(a==='next'?1:-1)))]);return;}
 if(a==='bs')v=v.slice(0,-1);else if(a==='clr')v='';
 else if(a==='today'){const d=new Date();v=`${d.getFullYear()}/${d.getMonth()+1}/${d.getDate()}`;}
 else if(a.startsWith('set:')){v=a.slice(4);if(v==='DS'){const ax=id.replace(/\.c$/,'.a');if(sheet.cells[ax])delete sheet.cells[ax];}}
 else if(a.startsWith('dec:')){const m=v.match(/^([+-]?)(\d*)/);v=(m[1]||'')+(m[2]||'0')+'.'+a.slice(4);}
 else if(a.startsWith('n:')){const p=M.parseVA(v);if(p.ok){const n=Math.max(-9,Math.min(9,p.n+ +a.slice(2)));v=p.base+(n?(n>0?'+':'-')+Math.abs(n):'');}else{note('先寫視力（例 1.0），再按 ±1 字。','bad',2500);return;}}
 else if((a==='+'||a==='-')&&(kind==='s'||kind==='c'))v=a+v.replace(/^[+-]/,'');
 else{if(['PL','DS'].includes(v.toUpperCase()))v='';if(v.length>=12)return;v+=a;}
 if(v)sheet.cells[id]=v;else delete sheet.cells[id];save();render();}
const into=(el,center)=>{const b=$('ps-body');if(!el||!b)return;const r=el.getBoundingClientRect(),br=b.getBoundingClientRect();if(center)b.scrollTop+=r.top-br.top-(br.height-r.height)/2;else if(r.top<br.top)b.scrollTop-=br.top-r.top+6;else if(r.bottom>br.bottom)b.scrollTop+=r.bottom-br.bottom+6;};
function select(id){if(!kinds[id])return;sheet.active=id;save();render();into(panel.querySelector(`.ps-cell[data-id="${id}"]`));}
// ---------- 畫面 ----------
let shownNote=0;function note(t,kind='',ms=0){const n=$('ps-note');clearTimeout(shownNote);n.textContent=t;n.className='ps-note '+kind;n.hidden=!t;if(ms)shownNote=setTimeout(()=>{n.hidden=true;},ms);}
const mark={ok:'✓',near:'△',bad:'✗',blank:'—',na:''};
function render(){const filled=Object.keys(sheet.cells).filter(k=>kinds[k]).length;tab.textContent=sheet.open?'📋 收起紀錄單':`📋 紀錄單${filled?` ${filled}`:''}`;tab.setAttribute('aria-expanded',String(!!sheet.open));
 panel.hidden=!sheet.open;document.body.classList.toggle('ps-open',!!sheet.open);
 const g=answer?M.gradeSheet(graded(),answer):null;
 panel.querySelectorAll('.ps-text').forEach(i=>{if(document.activeElement!==i)i.value=sheet.cells[i.dataset.text]||'';});
 panel.querySelectorAll('.ps-cell').forEach(b=>{const id=b.dataset.id,v=sheet.cells[id]||'';b.querySelector('.ps-v').textContent=v;b.classList.toggle('ps-empty',!v);b.classList.toggle('ps-active',id===sheet.active);b.classList.remove('ps-ok','ps-near','ps-bad');
  const k=id.split('.'),gid=k.length===3?(k[2]==='va'?id:`${k[0]}.${k[1]}.rx`):id,r=g?.cells[gid];
  if(r&&['ok','near','bad'].includes(r.state)){if(k.length===3&&k[2]!=='va'){const part=r.parts?.find(p=>p.k===k[2].toUpperCase());const st=part?part.state:r.state;if(st!=='na')b.classList.add('ps-'+st);}else b.classList.add('ps-'+r.state);}
  if(k.length===3&&k[2]!=='va'){const p=M.parseRx({s:sheet.cells[`${k[0]}.${k[1]}.s`],c:sheet.cells[`${k[0]}.${k[1]}.c`],a:sheet.cells[`${k[0]}.${k[1]}.a`]});b.classList.toggle('ps-err',!!p.error&&!!v);}
  else if(k[2]==='va'||id==='ou.va')b.classList.toggle('ps-err',!!v&&!M.parseVA(v).ok);});
 panel.querySelectorAll('.ps-res').forEach(el=>{const id=el.dataset.res,k=id.split('.');let html='';
  if(k.length===2&&M.EYES.includes(k[0])){const rx=g?.cells[id+'.rx'],va=g?.cells[id+'.va'],ref=answer?.eyes?.[k[0]]?.[k[1]];
   const p=M.parseRx({s:sheet.cells[id+'.s'],c:sheet.cells[id+'.c'],a:sheet.cells[id+'.a']}),pv=M.parseVA(sheet.cells[id+'.va']);
   if(p.error)html+=`<span class="ps-bad">${esc(p.error)}</span>`;else if(p.ok&&p.notes.length)html+=`<span class="ps-near">${esc(p.notes.join('；'))}</span>`;
   if(pv.error)html+=`<span class="ps-bad">VA：${esc(pv.error)}</span>`;else if(pv.ok&&pv.n)html+=`<span class="ps-muted">VA ${pv.base} ${pv.n>0?'多':'少'} ${Math.abs(pv.n)} 字</span>`;
   if(g&&ref){html+=`<span class="ps-ref">參考 ${M.fmtRx(ref.rx)}${ref.va?` · VA ${ref.va.toFixed(1)}`:''}</span>`;
    if(rx&&rx.state!=='blank')html+=`<span class="ps-${rx.state}">${mark[rx.state]} ${rx.parts?rx.parts.map(x=>x.k+' '+x.text).join('　'):esc(rx.text)}</span>`;else if(k[1]!=='gross')html+='<span class="ps-muted">度數未填</span>';
    if(va&&va.state!=='blank')html+=`<span class="ps-${va.state}">${mark[va.state]} VA ${esc(va.text)}</span>`;}}
  else{const r=g?.cells[id];const pv=id==='ou.va'?M.parseVA(sheet.cells[id]):null;if(pv?.error)html+=`<span class="ps-bad">${esc(pv.error)}</span>`;
   if(g&&r){const ref=id==='wd'?answer.wdCm+' cm':id==='dom'?answer.dominant||'—':answer.ouVA?answer.ouVA.toFixed(1):'—';html+=`<span class="ps-ref">參考 ${ref}</span><span class="ps-${r.state}">${mark[r.state]} ${esc(r.text)}</span>`;}}
  el.innerHTML=html;el.hidden=!html;});
 if(g){const s=g.summary;$('ps-score').textContent=`✓${s.ok} △${s.near} ✗${s.bad} 空${s.blank}`;$('ps-score').title=`病例種子 ${answer.seed}${answer.done?'':'（練習未完成時提前對答案）'}`;}else $('ps-score').textContent='';
 drawKeys();}
// ---------- 對答案 ----------
let waitT=0;
function ask(force){clearTimeout(waitT);const L=link();if(!L?.connected){note('目前未連線到電腦，連線配對後即可對答案。','bad');return;}
 L.send({type:'sheet-key',force:!!force});note('向電腦要參考答案中…');
 waitT=setTimeout(()=>note('電腦沒有回答案：請確認電腦開的是「2D 驗光」頁的遙控練習模式（ACP-8 單獨投影幕沒有病例答案）。','bad',6000),4000);}
addEventListener('acp8:sheet-key',e=>{const m=e.detail;clearTimeout(waitT);
 if(m.locked){note('');if(confirm(`練習還沒做完（目前：${m.stage||'—'}）。\n要先看參考答案嗎？`))ask(true);return;}
 if(!m.key||m.key.v!==1)return note('收到的答案格式不對，請兩邊都重新整理後再試。','bad',5000);
 answer=m.key;try{localStorage.setItem(ANS,JSON.stringify(answer));}catch{}const s=M.gradeSheet(graded(),answer).summary;note(`已對答案：✓ ${s.ok}　△ ${s.near}　✗ ${s.bad}　未填 ${s.blank}。改了欄位會即時重新比對。`,'ok',6000);render();
 into(panel.querySelector('.ps-cell.ps-bad,.ps-cell.ps-near'),true);});
// ---------- 事件 ----------
tab.onclick=()=>{sheet.open=!sheet.open;save();render();if(sheet.open)into(panel.querySelector('.ps-cell.ps-active'));};
$('ps-min').onclick=()=>{sheet.open=false;save();render();tab.focus();};
$('ps-check').onclick=()=>ask(false);
$('ps-new').onclick=()=>{if(!confirm('清空這張紀錄單和對答案結果？（無法復原）'))return;sheet={v:1,cells:{},open:true,active:'wd'};answer=null;try{localStorage.removeItem(ANS);}catch{}save();render();note('已換新的紀錄單。','ok',2500);};
panel.addEventListener('input',e=>{const i=e.target.closest('.ps-text');if(!i)return;const v=i.value.slice(0,20);if(v.trim())sheet.cells[i.dataset.text]=v;else delete sheet.cells[i.dataset.text];save();});
panel.addEventListener('click',e=>{const c=e.target.closest('.ps-cell');if(c)return select(c.dataset.id);const k=e.target.closest('#ps-keys [data-a]');if(k)edit(k.dataset.a);});
// 有實體鍵盤時也可以直接打（平板、桌機測試）。
document.addEventListener('keydown',e=>{if(!sheet.open||e.target?.closest?.('input,textarea,select')||e.ctrlKey||e.metaKey||e.altKey)return;const k=e.key;let a=null;
 if(/^[0-9.+\-/]$/.test(k))a=k;else if(k==='Backspace')a='bs';else if(k==='Enter'||k==='Tab')a=e.shiftKey?'prev':'next';else if(k==='Escape'){$('ps-min').click();return;}
 else if(/^[pP]$/.test(k)&&kinds[sheet.active]==='s')a='set:PL';else if(/^[dD]$/.test(k)&&kinds[sheet.active]==='c')a='set:DS';
 if(a){e.preventDefault();edit(a);}});
addEventListener('storage',e=>{if(e.key===KEY){const v=load(KEY,null);if(v&&v.v===1){sheet=v;render();}}});
render();globalThis.PhoneSheet={get sheet(){return sheet;},get answer(){return answer;},open(){sheet.open=true;save();render();},minimize(){sheet.open=false;save();render();},edit,select,ask};
})();
