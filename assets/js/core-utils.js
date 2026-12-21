/* =====================================================================
   NeuroSense — cross-cutting utilities loaded on every page: DOM/format
   helpers, local-storage cache, table pagination, toast/modal helpers,
   custom-select widget, and the state/band constants shared across views.
   Extracted from app-core.js so each page can load only what it needs.
   ===================================================================== */
const NS_API=location.protocol.startsWith('http')&&!new URLSearchParams(location.search).has('demo'); // served from PHP → sync to server
const BANDS = {delta:[0.5,4],theta:[4,8],alpha:[8,13],beta:[13,30],gamma:[30,45]};
const BAND_COLORS = {delta:'#78716c',theta:'#7c3aed',alpha:'#16a34a',beta:'#2563eb',gamma:'#ea580c'};
const BAND_DESC = {
  delta:'Slowest brainwave, typically strongest during deep, dreamless sleep.',
  theta:'Shows up during drowsiness, light sleep and deep relaxation/meditation.',
  alpha:'Calm, idling, eyes-closed-and-relaxed brain activity.',
  beta:'Alert, actively thinking, focused or mildly anxious activity.',
  gamma:'Fast, high-level processing — peak concentration, sensory binding.'};
const STATE_META = {
  relaxed:{c:'#16a34a',n:'Relaxed',d:'High HRV, alpha dominant. Deep calm.'},
  happy:{c:'#7c3aed',n:'Content',d:'Healthy variability with balanced activity.'},
  focused:{c:'#2563eb',n:'Focused',d:'Alert, engaged, beta activity present.'},
  neutral:{c:'#a8a29e',n:'Neutral',d:'Baseline state.'},
  mild_stress:{c:'#d97706',n:'Mild stress',d:'HRV dipping — guide a slower breath.'},
  stressed:{c:'#dc2626',n:'Stressed',d:'Low HRV. Suggest a grounding exercise.'},
  no_data:{c:'#d6d3d1',n:'No signal',d:'Check electrode contact.'}
};
const STATE_ICON={relaxed:'☀',happy:'☺',focused:'◆',neutral:'●',mild_stress:'△',stressed:'⚠',no_data:'○'};

/* ---------------- table pagination (10 rows/page, shared across every data table) ---------------- */
const PAGE_SIZE=10;
const pageState={};
function getPage(key,total){
  const pages=Math.max(1,Math.ceil(total/PAGE_SIZE));
  if(!pageState[key]||pageState[key]<1)pageState[key]=1;
  if(pageState[key]>pages)pageState[key]=pages;
  const page=pageState[key];
  return {page,pages,start:(page-1)*PAGE_SIZE,end:page*PAGE_SIZE};
}
function pagerHtml(key,total,renderFn){
  if(!total)return '';
  const {page,pages,start,end}=getPage(key,total);
  const from=start+1,to=Math.min(end,total);
  return `<div class="pagebar no-print"><span>${from}–${to} of ${total}</span><div class="pagebtns">
    <button class="btn sm" ${page<=1?'disabled':''} onclick="pageState.${key}=1;${renderFn}()">« First</button>
    <button class="btn sm" ${page<=1?'disabled':''} onclick="pageState.${key}=${page-1};${renderFn}()">‹ Prev</button>
    <span class="pageno">Page ${page} of ${pages}</span>
    <button class="btn sm" ${page>=pages?'disabled':''} onclick="pageState.${key}=${page+1};${renderFn}()">Next ›</button>
    <button class="btn sm" ${page>=pages?'disabled':''} onclick="pageState.${key}=${pages};${renderFn}()">Last »</button>
  </div></div>`}

/* ---------------- storage ---------------- */
function lsTrySet(key,strVal){try{localStorage.setItem(key,strVal);return true}catch(e){return false}}
function lsSet(key,strVal){
  if(strVal.length<=2500000&&lsTrySet(key,strVal))return;
  // Recorded sessions carry bulky per-sample raw logs (session.raw) and per-tick quality logs
  // (session.quality.log) — strip those in a single pass before touching localStorage so we never
  // block the main thread with repeated multi-megabyte JSON.stringify/setItem calls.
  if(key==='ns_sessions'){
    try{
      const arr=JSON.parse(strVal);
      if(Array.isArray(arr)){
        for(let i=0;i<arr.length;i++){
          if(arr[i]){
            delete arr[i].raw;
            if(arr[i].quality)delete arr[i].quality.log;
          }
        }
        strVal=JSON.stringify(arr);
        if(lsTrySet(key,strVal))return;
        for(let i=arr.length-1;i>=0&&strVal.length>2500000;i--){
          if(arr[i]){delete arr[i].bpLog;delete arr[i].hrLog;delete arr[i].hrvLog;delete arr[i].calmLog;delete arr[i].states}
          if(i%10===0||i===0)strVal=JSON.stringify(arr);
        }
        if(lsTrySet(key,strVal))return;
      }
    }catch(e){}
  }
  if(lsTrySet(key,strVal))return;
  try{
    Object.keys(localStorage).filter(k=>k.startsWith('ns_')&&k!==key).forEach(k=>localStorage.removeItem(k));
    if(lsTrySet(key,strVal))return;
  }catch(e){}
  console.warn('localStorage set failed for',key,'even after freeing space');
}
const DB = {
  get:(k,d)=>{try{return JSON.parse(localStorage.getItem('ns_'+k))??d}catch(e){return d}},
  set:(k,v)=>{lsSet('ns_'+k,JSON.stringify(v));if(DB.sync)DB.sync(k,v)}
};
// Base record state, needed by every page (app-sync.js's loadFromServer assigns into these).
let participants = DB.get('participants',[]);
let sessions = DB.get('sessions',[]);
let snapshots = DB.get('snapshots',[]);
let questionnaires = DB.get('questionnaires',[]);
let notes = DB.get('notes',[]);
let settings = DB.get('settings',{name:'Neuroscience Immersion Retreat',fac:'',notch:50});

/* ---------------- utils ---------------- */
const WELLNESS_DISCLAIMER='All results are wellness indicators derived from surface electrical signals. They support meditation and life-coaching practice and do not constitute medical, neurological or cardiac assessment.';
const wellnessDisclaimerHtml=()=>`<p style="font-size:11px;color:var(--stone-400);margin-top:18px;line-height:1.6">${esc(WELLNESS_DISCLAIMER)}</p>`;
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=s=>String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');
const fdate=d=>new Date(d).toLocaleString('en-IN',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'});
const fdateOnly=d=>new Date(d).toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'});
let toastT;function toast(m){const t=$('toast');t.textContent=m;t.classList.add('show');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('show'),3200)}
function closeModal(id){$(id).classList.remove('open')}
function openModal(id){$(id).classList.add('open')}

/* ---------------- custom-select widget (used by every page with a <select>) ---------------- */
function cselectSig(sel){return sel.value+'|'+sel.disabled+'|'+[...sel.options].map(o=>o.value+':'+o.textContent).join(',')}
function wrapSelect(sel){
  if(sel.dataset.csReady)return;sel.dataset.csReady='1';
  sel.style.display='none';
  const wrap=document.createElement('div');wrap.className='cselect';
  wrap.innerHTML='<button type="button" class="cselect-btn"><span class="cselect-val"></span><span class="car">⌄</span></button><div class="cselect-list"></div>';
  sel.parentNode.insertBefore(wrap,sel);sel._cswrap=wrap;
  wrap.querySelector('.cselect-btn').onclick=e=>{e.stopPropagation();if(sel.disabled)return;document.querySelectorAll('.cselect.open').forEach(w=>{if(w!==wrap)w.classList.remove('open')});wrap.classList.toggle('open')};
  refreshCSelect(sel,true)}
function refreshCSelect(sel,force){
  const wrap=sel._cswrap;if(!wrap)return;
  const sig=cselectSig(sel);if(!force&&sel.dataset.csSig===sig)return;sel.dataset.csSig=sig;
  const opts=[...sel.options];
  wrap.querySelector('.cselect-val').textContent=(opts.find(o=>o.value===sel.value)||opts[0]||{}).textContent||'';
  const list=wrap.querySelector('.cselect-list');
  list.innerHTML=opts.map(o=>`<div class="cselect-opt ${o.value===sel.value?'sel':''}" data-v="${esc(o.value)}">${esc(o.textContent)}</div>`).join('');
  list.querySelectorAll('.cselect-opt').forEach(el=>el.onclick=()=>{sel.value=el.dataset.v;wrap.classList.remove('open');refreshCSelect(sel,true);sel.dispatchEvent(new Event('change'))});
  wrap.classList.toggle('disabled',!!sel.disabled)}
function initCSelects(){document.querySelectorAll('select').forEach(wrapSelect)}
function syncCSelects(){initCSelects();document.querySelectorAll('select[data-cs-ready]').forEach(sel=>refreshCSelect(sel,false))}
initCSelects();setInterval(syncCSelects,400);
