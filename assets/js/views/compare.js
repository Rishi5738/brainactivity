/* =====================================================================
   Comparison Reports (comparison-reports.php) — split out of
   app-reports.js. Client-profile snapshots + session metric diffing.
   ===================================================================== */

/* ---------- client snapshots (called from participants.js's savePart, when loaded there) ---------- */
const CLIENT_FIELDS={name:'Name',phone:'Phone',email:'Email',batch:'Batch',city:'City',address:'Address',gstin:'GSTIN',ref:'Referred by',consent:'Consent'};
function snapshotClient(prev,curr){
  const d=diffObjects(prev||{},curr,CLIENT_FIELDS);if(!d.rows.some(r=>r.ch!=='same')&&prev)return;
  snapshots.push({id:'c'+Date.now()+Math.random().toString(36).slice(2,6),type:'client',clientId:curr.id,clientName:curr.name,at:new Date().toISOString(),ref:prev?'Profile update':'New client',prev:prev?{...prev}:null,curr:{...curr},stats:d.stats});
  if(snapshots.length>500)snapshots=snapshots.slice(-500);
  DB.set('snapshots',snapshots)}
function diffObjects(a,b,labels){const rows=[],stats={added:0,updated:0,removed:0};
  for(const k in labels){const o=(a[k]??'').toString(),n=(b[k]??'').toString();if(o===n){if(n)rows.push({field:labels[k],old:o,new:n,ch:'same'});continue}
    const ch=!o?'added':!n?'removed':'updated';stats[ch]++;rows.push({field:labels[k],old:o,new:n,ch})}
  return {rows,stats}}

/* ---------- session metric comparison (before vs after) ---------- */
const SESSION_FIELDS={calm:'Calm score',hr:'Avg heart rate',hrv:'HRV (RMSSD)',ab:'Alpha / Beta',dom:'Dominant state'};
function sessionCompareRows(){const out=[];const byClient={};for(const s of [...sessions].sort((a,b)=>a.date.localeCompare(b.date))){(byClient[s.pid]=byClient[s.pid]||[]).push(s)}
  for(const pid in byClient){const list=byClient[pid];for(let i=1;i<list.length;i++){const a=list[i-1],b=list[i];const d=diffObjects(a,b,SESSION_FIELDS);
    out.push({id:'ss'+b.id,type:'session',clientId:pid,clientName:b.pname,at:b.date,ref:`Session ${i} → ${i+1}`,prev:a,curr:b,stats:d.stats,rows:d.rows,calmDelta:b.calm-a.calm})}}
  return out}

/* ---------- renderers ---------- */
function allCompares(){return [...snapshots,...sessionCompareRows()].sort((a,b)=>b.at.localeCompare(a.at))}
function filteredCompares(){const fc=$('cfClient').value,ft=$('cfType').value,fch=$('cfChange').value,from=$('cfFrom').value,to=$('cfTo').value;
  return allCompares().filter(c=>(!fc||c.clientId===fc)&&(!ft||c.type===ft)&&(!from||c.at.slice(0,10)>=from)&&(!to||c.at.slice(0,10)<=to)&&(!fch||c.stats[fch]>0))}
function renderCompareList(){
  const fc=$('cfClient').value;$('cfClient').innerHTML='<option value="">All</option>'+participants.map(p=>`<option value="${p.id}">${esc(p.name)}</option>`).join('');$('cfClient').value=fc;
  const list=filteredCompares();const T={client:'Client profile',session:'Session metrics'};
  const {start:cStart,end:cEnd}=getPage('compare',list.length);
  $('compareRows').innerHTML=list.length?list.slice(cStart,cEnd).map(c=>`<tr><td class="mono">${fdate(c.at)}</td><td><span class="pill ${c.type==='client'?'info':'purple'}">${T[c.type]}</span></td><td><b>${esc(c.clientName)}</b></td><td>${esc(c.ref)}</td>
    <td class="mono" style="color:var(--green)">${c.stats.added||0}</td><td class="mono" style="color:var(--amber)">${c.stats.updated||0}</td><td class="mono" style="color:var(--red)">${c.stats.removed||0}</td>
    <td class="mono">${c.calmDelta!=null?deltaHtml(c.calmDelta):'—'}</td><td style="text-align:right"><button class="btn sm" onclick="showCompare('${c.id}')">View</button></td></tr>`).join('')
    :'<tr><td colspan="9" class="empty">No comparisons match. Edit a client or run a second session to generate one.</td></tr>';
  if($('comparePager'))$('comparePager').innerHTML=pagerHtml('compare',list.length,'renderCompareList');
  const s=list.reduce((a,c)=>{a.added+=c.stats.added||0;a.updated+=c.stats.updated||0;a.removed+=c.stats.removed||0;return a},{added:0,updated:0,removed:0});
  $('ckN').textContent=list.length;$('ckA').textContent=s.added;$('ckU').textContent=s.updated;$('ckR').textContent=s.removed}
const deltaHtml=d=>d===0?'<span style="color:var(--stone-400)">0</span>':`<span class="${d>0?'delta-up':'delta-down'}">${d>0?'▲ +':'▼ '}${d}</span>`;
function showCompare(id){const c=allCompares().find(x=>x.id===id);if(c)renderCompareDetail(c);$('compareDetail').scrollIntoView({behavior:'smooth'})}
function renderCompareDetail(c){const T={client:'Client profile',session:'Session metrics'};let body;
  if(c.type==='client'){body=fieldTable(diffObjects(c.prev||{},c.curr,CLIENT_FIELDS).rows)}
  else{const d=diffObjects(c.prev,c.curr,SESSION_FIELDS);body=fieldTable(d.rows.map(r=>({...r,old:r.field==='Dominant state'?STATE_META[r.old]?.n||r.old:r.old,new:r.field==='Dominant state'?STATE_META[r.new]?.n||r.new:r.new})))
    +`<div class="grid g2" style="margin-top:14px"><div class="card"><h3>Before <span class="sub">${fdate(c.prev.date)}</span></h3><div class="score-big" style="color:var(--stone-500)">${c.prev.calm}</div><div style="font-size:12px;color:var(--stone-500)">Calm score · ${STATE_META[c.prev.dom].n}</div></div>
      <div class="card"><h3>After <span class="sub">${fdate(c.curr.date)}</span></h3><div class="score-big" style="color:var(--orange)">${c.curr.calm}</div><div style="font-size:12px;color:var(--stone-500)">Calm score · ${STATE_META[c.curr.dom].n} · ${deltaHtml(c.curr.calm-c.prev.calm)}</div></div></div>`}
  $('compareDetail').innerHTML=`<div class="card" id="cmpPrint"><div class="cmp-head"><div><h4>${T[c.type]} comparison — ${esc(c.clientName)}</h4><div style="font-size:12px;color:var(--stone-500)">${esc(c.ref)} · ${fdate(c.at)} · ${esc(settings.name)}</div></div>
    <div class="legend"><span style="--c:#16a34a">Added</span><span style="--c:#d97706">Updated</span><span style="--c:#dc2626">Removed</span></div></div>${body}</div>`}
const fieldTable=rows=>`<table><thead><tr><th>Field</th><th>Previous</th><th>Current</th><th>Change</th></tr></thead><tbody>${rows.map(r=>`<tr class="diff-row ${r.ch}"><td><b>${esc(r.field)}</b></td><td class="${r.ch==='updated'||r.ch==='removed'?'old':''}">${esc(r.old||'—')}</td><td class="${r.ch!=='same'?'new':''}">${esc(r.new||'—')}</td><td><span class="tag ${r.ch}">${r.ch}</span></td></tr>`).join('')}</tbody></table>`;

/* ---------- exports ---------- */
function exportComparePDF(){if(!$('compareDetail').innerHTML){toast('Open a comparison first (click View)');return}window.print()}
function exportCompareExcel(){const list=filteredCompares();if(!list.length){toast('Nothing to export');return}
  const rows=[['Date','Type','Client','Reference','Field','Change','Previous','Current','Delta']];
  for(const c of list){const d=diffObjects(c.prev||{},c.curr,c.type==='client'?CLIENT_FIELDS:SESSION_FIELDS);for(const r of d.rows)if(r.ch!=='same')rows.push([c.at,c.type==='client'?'Client profile':'Session',c.clientName,c.ref,r.field,r.ch,r.old,r.new,isNaN(r.new-r.old)?'':r.new-r.old])}
  const xml=`<?xml version="1.0"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="Comparison"><Table>${rows.map(r=>'<Row>'+r.map(v=>`<Cell><Data ss:Type="${typeof v==='number'?'Number':'String'}">${esc(String(v??''))}</Data></Cell>`).join('')+'</Row>').join('')}</Table></Worksheet></Workbook>`;
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([xml],{type:'application/vnd.ms-excel'}));a.download='neurosense-comparison-report.xls';a.click();toast('Excel exported ('+(rows.length-1)+' rows)')}

document.addEventListener('ns:loaded',renderCompareList);
