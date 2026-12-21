/* =====================================================================
   Reports (reports.php) — split out of app-reports.js. The 8 report
   builders (rp*) plus their shared helpers and the Excel export.
   ===================================================================== */
let rpRows=[];   // flat rows of the current report for Excel export
let rpCalc=[];   // {title,body} entries for the "click a value to see its calculation" modal
const rpPush=(title,body)=>rpCalc.push({title,body})-1;
function rpShowCalc(i){const c=rpCalc[i];if(!c)return;$('explainTitle').textContent=c.title;$('explainBody').innerHTML=c.body;openModal('explainModal')}
const avgOf=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;const r1=n=>n==null?'—':Math.round(n*10)/10;
// A session with no ECG channel assigned saves hr/hrv as 0 (nothing to average), not a real
// reading — averaging or comparing that 0 alongside genuine readings (as every report below used
// to) skews trends and KPI tiles toward 0 the moment one non-ECG session lands in range/selection.
const hasEcg=s=>!!(s&&s.hrLog&&s.hrLog.length);
const brand=()=>`<div class="report-head"><div><h2>${esc(settings.name)}</h2><div class="meta">${settings.fac?'Facilitator: '+esc(settings.fac)+' · ':''}Generated ${new Date().toLocaleString('en-IN')}</div></div><div style="text-align:right;font-size:11px;color:var(--stone-500)">${esc(settings.siteName||'NeuroSense')} · Wellness biofeedback report<br>Not a medical document</div></div>`;
const kpi=(l,v,d,accent,ci)=>`<div class="kpi${accent?' accent':''}${ci!=null?' explain-hint':''}"${ci!=null?` onclick="rpShowCalc(${ci})" title="Click to see how this is calculated"`:''}><div class="l">${l}</div><div class="v">${v}</div><div class="d">${d||''}</div></div>`;
const tbl=(head,rows)=>`<table><thead><tr>${head.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.length?rows.map(r=>`<tr>${r.map(c=>`<td>${c}</td>`).join('')}</tr>`).join(''):`<tr><td colspan="${head.length}" class="empty">No data for this selection.</td></tr>`}</tbody></table>`;
const deltaHtml=d=>d===0?'<span style="color:var(--stone-400)">0</span>':`<span class="${d>0?'delta-up':'delta-down'}">${d>0?'▲ +':'▼ '}${d}</span>`;
const inRange=d=>{const f=$('rpFrom').value,t=$('rpTo').value;const x=d.slice(0,10);return (!f||x>=f)&&(!t||x<=t)};
function qnFor(sid,phase){return questionnaires.find(q=>q.sid===sid&&q.phase===phase)}
function interpret(s){const out=[];if(s.ab>=1.3)out.push('Alpha activity dominated beta — a classic signature of relaxed, inward attention.');else if(s.ab&&s.ab<0.8)out.push('Beta activity stayed high relative to alpha, suggesting an active, thinking mind through much of the sitting.');else out.push('Alpha and beta were fairly balanced — settled but alert.');
  if(hasEcg(s)){if(s.hrv>=50)out.push('HRV was strong, indicating good vagal tone and recovery.');else if(s.hrv<25)out.push('HRV was low; slower exhale-focused breathing may help in the next session.');}
  if(s.calmEnd-s.calmStart>=8)out.push('The calm score rose meaningfully from start to end — the practice is working.');return out.join(' ')}

function lineChart(cv,series,ymin,ymax){const ctx=cv.getContext('2d');cv.dataset.h=cv.dataset.h||cv.getAttribute('height')||170;const W=cv.width=cv.clientWidth*2,H=cv.dataset.h*2;cv.height=H;ctx.clearRect(0,0,W,H);const P=30;
  let lo=ymin??Infinity,hi=ymax??-Infinity;if(ymin==null)for(const s of series)for(const v of s.d){if(v<lo)lo=v;if(v>hi)hi=v}if(!isFinite(lo)){ctx.fillStyle='#a8a29e';ctx.font='24px Inter';ctx.fillText('No data',P,H/2);return}if(hi===lo)hi=lo+1;
  ctx.strokeStyle='#e7e5e4';ctx.lineWidth=1;for(let g=0;g<=4;g++){const y=P+(H-2*P)*g/4;ctx.beginPath();ctx.moveTo(P,y);ctx.lineTo(W-10,y);ctx.stroke();ctx.fillStyle='#a8a29e';ctx.font='18px JetBrains Mono';ctx.textAlign='right';ctx.fillText(Math.round(hi-(hi-lo)*g/4),P-6,y+6)}
  for(const s of series){if(!s.d.length)continue;
    if(s.d.length===1){const x=P+(W-P-10)/2,y=P+(H-2*P)*(1-(s.d[0]-lo)/(hi-lo));ctx.beginPath();ctx.arc(x,y,6,0,2*Math.PI);ctx.fillStyle=s.c;ctx.fill();continue}
    ctx.beginPath();s.d.forEach((v,i)=>{const x=P+(W-P-10)*i/Math.max(1,s.d.length-1),y=P+(H-2*P)*(1-(v-lo)/(hi-lo));i?ctx.lineTo(x,y):ctx.moveTo(x,y)});
    if(s.fill){ctx.save();ctx.lineTo(W-10,H-P);ctx.lineTo(P,H-P);ctx.closePath();ctx.fillStyle=s.c+'22';ctx.fill();ctx.restore();ctx.beginPath();s.d.forEach((v,i)=>{const x=P+(W-P-10)*i/Math.max(1,s.d.length-1),y=P+(H-2*P)*(1-(v-lo)/(hi-lo));i?ctx.lineTo(x,y):ctx.moveTo(x,y)})}
    ctx.strokeStyle=s.c;ctx.lineWidth=3;ctx.stroke()}}
function barChart(cv,items){const ctx=cv.getContext('2d');cv.dataset.h=cv.dataset.h||cv.getAttribute('height')||190;const W=cv.width=cv.clientWidth*2,H=cv.dataset.h*2;cv.height=H;ctx.clearRect(0,0,W,H);if(!items.length){ctx.fillStyle='#a8a29e';ctx.font='24px Inter';ctx.fillText('No data yet',20,H/2);return}
  const max=Math.max(...items.map(i=>i.v),1),bw=(W-40)/items.length;items.forEach((it,i)=>{const h=(H-50)*(it.v/max);const x=20+i*bw;ctx.fillStyle=it.c;ctx.fillRect(x+bw*0.15,H-30-h,bw*0.7,h);
    ctx.fillStyle='#57534e';ctx.font='20px Inter';ctx.textAlign='center';ctx.fillText(it.v,x+bw/2,H-30-h-8);ctx.fillStyle='#78716c';ctx.font='17px Inter';ctx.fillText(String(it.l).slice(0,16),x+bw/2,H-8)})}

function rpSetup(){const type=$('rpType').value;
  $('rpClient').innerHTML=(type==='group'||type==='centre'||type==='questionnaire'?'<option value="">All clients</option>':'')+participants.map(p=>`<option value="${p.id}">${esc(p.name)}</option>`).join('');
  $('rpBatch').innerHTML='<option value="">All batches</option>'+[...new Set(participants.map(p=>p.batch).filter(Boolean))].map(b=>`<option>${esc(b)}</option>`).join('');
  $('rpClientF').style.display=['group','centre'].includes(type)?'none':'';$('rpSessionF').style.display=['session','nervous','focus','beforeafter'].includes(type)?'':'none';
  $('rpSession2F').style.display=type==='beforeafter'?'':'none';$('rpBatchF').style.display=['group','centre'].includes(type)?'':'none';rpSessions()}
function rpSessions(){const pid=$('rpClient').value;const list=sessions.filter(s=>s.pid===pid);const o=list.map(s=>`<option value="${s.id}">${fdate(s.date)} · ${s.mode==='all'?'ALL':s.mode==='emg'?'EMG':s.mode==='eog'?'EOG':'EEG'} · calm ${s.calm}</option>`).join('');
  $('rpSession').innerHTML=o;$('rpSession2').innerHTML=o;if(list.length>1){$('rpSession').value=list[0].id;$('rpSession2').value=list[list.length-1].id}}
$('rpClient').addEventListener('change',rpSessions);
function renderReport(){rpSetup.ran||(rpSetup(),rpSetup.ran=true);const type=$('rpType').value;const fn={session:rpSession,nervous:rpNervous,focus:rpFocus,beforeafter:rpBeforeAfter,progress:rpProgress,group:rpGroup,questionnaire:rpQuestionnaire,centre:rpCentre}[type];
  rpRows=[];rpCalc=[];$('reportOut').innerHTML=brand()+fn()+wellnessDisclaimerHtml();setTimeout(()=>document.querySelectorAll('#reportOut canvas[data-line]').forEach(c=>{const d=JSON.parse(c.dataset.line);lineChart(c,d.series,d.min,d.max)}),20);
  setTimeout(()=>document.querySelectorAll('#reportOut canvas[data-bar]').forEach(c=>barChart(c,JSON.parse(c.dataset.bar))),20)}
const lineC=(series,min,max,h=170)=>`<canvas height="${h}" data-line='${JSON.stringify({series,min,max}).replace(/'/g,'&#39;')}'></canvas>`;
const barC=(items,h=190)=>`<canvas height="${h}" data-bar='${JSON.stringify(items).replace(/'/g,'&#39;')}'></canvas>`;
const bandsHtml=bp=>`<div class="bands">${Object.keys(BANDS).map(b=>`<div class="band"><div class="n">${b}</div><div class="p">${((bp[b]||0)*100).toFixed(0)}%</div><div class="bar"><i style="width:${(bp[b]||0)*100}%;background:${BAND_COLORS[b]}"></i></div></div>`).join('')}</div>`;
const BRAIN_SVG='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9.5 3a3.5 3.5 0 0 0-3.5 3.5v.3A3 3 0 0 0 4 9.5a3 3 0 0 0 .7 1.9A3.3 3.3 0 0 0 4 13.5 3.3 3.3 0 0 0 6 16.6 3 3 0 0 0 9 20a3 3 0 0 0 3-3V6.5A3.5 3.5 0 0 0 9.5 3Z"/><path d="M14.5 3a3.5 3.5 0 0 1 3.5 3.5v.3A3 3 0 0 1 20 9.5a3 3 0 0 1-.7 1.9 3.3 3.3 0 0 1 .7 2.1 3.3 3.3 0 0 1-2 3.1A3 3 0 0 1 15 20a3 3 0 0 1-3-3V6.5A3.5 3.5 0 0 1 14.5 3Z"/></svg>';
const calcBand=(b,bp)=>{const pct=((bp[b]||0)*100);
  return rpPush(`EEG — ${b[0].toUpperCase()+b.slice(1)} band`,`<h4>What it measures</h4><p>Share of total EEG power falling in the ${b} band (${BANDS[b][0]}–${BANDS[b][1]} Hz) during this session.</p>
  <div class="formula">${b} % = ${b} band power ÷ total band power × 100</div>
  <table><tr><th>Band</th><th>Frequency</th><th>Share</th></tr>${Object.keys(BANDS).map(k=>`<tr${k===b?' style="font-weight:700"':''}><td style="text-transform:capitalize">${k}</td><td>${BANDS[k][0]}–${BANDS[k][1]} Hz</td><td>${((bp[k]||0)*100).toFixed(1)}%</td></tr>`).join('')}</table>
  <div class="result">${b[0].toUpperCase()+b.slice(1)} = ${pct.toFixed(1)}%</div>`)};
const hemiSegHtml=(keys,bp)=>`<div class="seg">${keys.map(b=>`<i style="width:${((bp[b]||0)*100)}%;background:${BAND_COLORS[b]}"></i>`).join('')}</div>`;
const hemiStatsHtml=(keys,bp)=>`<div class="stats">${keys.map(b=>`<div class="st explain-hint" onclick="rpShowCalc(${calcBand(b,bp)})" title="Click to see how this is calculated"><div class="n">${b[0].toUpperCase()+b.slice(1)}</div><div class="p" style="color:${BAND_COLORS[b]}">${((bp[b]||0)*100).toFixed(0)}%</div></div>`).join('')}</div>`;
// Left/Right here now means the actual EEG electrode channel (channel 1 vs channel 2), not an
// arbitrary split of frequency bands — session-engine.js's stop() saves the real per-channel
// bpL/bpR averages it already computes every tick (see its own comment). Only sessions recorded
// before that fix lack bpL/bpR, so those fall back to the old cosmetic ±5% nudge, clearly flagged.
const hemisphereHtml=s=>{const bp=s.bp||{};const keys=Object.keys(BANDS);const hasSplit=!!(s.bpL&&s.bpR);
  const bpL=s.bpL||{...bp,alpha:(bp.alpha||0)*0.95,beta:(bp.beta||0)*1.05};
  const bpR=s.bpR||{...bp,alpha:(bp.alpha||0)*1.05,beta:(bp.beta||0)*0.95};
  const chanLbl=c=>hasSplit?`<span style="font-weight:500;font-size:11.5px;color:var(--stone-500);margin-left:6px">channel ${c}</span>`:'';
  return `<div class="hemis"><div class="hemi"><div class="hd"><div class="ic" style="background:#dbeafe;color:#2563eb">${BRAIN_SVG}</div><div class="t">Left Brain${chanLbl(1)}</div></div>${hemiSegHtml(keys,bpL)}${hemiStatsHtml(keys,bpL)}</div>
  <div class="hemi"><div class="hd"><div class="ic" style="background:#fee2e2;color:#ea580c">${BRAIN_SVG}</div><div class="t">Right Brain${chanLbl(2)}</div></div>${hemiSegHtml(keys,bpR)}${hemiStatsHtml(keys,bpR)}</div></div>
  ${!hasSplit?'<p style="font-size:12px;color:var(--stone-500);margin:8px 0 0">Left/Right split not recorded for this session — approximated from the combined average.</p>':''}
  <div class="hemis-legend">${keys.map(b=>`<span style="--c:${BAND_COLORS[b]}">${b[0].toUpperCase()+b.slice(1)}</span>`).join('')}</div>`};
const scores=s=>({calm:s.calm,focus:Math.max(0,Math.min(100,Math.round(30+(s.bp.beta||0)*120+(s.counts?.focused||0)/Math.max(1,s.states.length)*40-(s.bp.theta||0)*80))),stress:Math.max(0,Math.min(100,Math.round(100-(s.hrv||30)*1.2-(s.calm-50)*0.4)))});
function curSession(){return sessions.find(s=>s.id===$('rpSession').value)||sessions.find(s=>s.pid===$('rpClient').value)}

/* ---- "click a value to see how it's calculated" formula builders ---- */
const calcCalm=s=>{const hrvFrac=Math.min(1,(s.hrv||0)/80),abFrac=Math.min(1,(s.ab||0)/2);
  return rpPush('Calm Score',`<h4>What it measures</h4><p>One 0–100 number blending heart-rate variability (55%) and the EEG alpha/beta ratio (45%).</p>
  <div class="formula">Calm = round( min(1, RMSSD÷80)×55 + min(1, (Alpha÷Beta)÷2)×45 )</div>
  <h4>Step by step</h4><ol style="margin:0 0 8px 18px;padding:0">
  <li>RMSSD = ${hasEcg(s)?s.hrv+' ms':'no ECG (treated as 0)'} → min(1, ${hasEcg(s)?s.hrv:0}÷80) × 55 = ${(hrvFrac*55).toFixed(1)}</li>
  <li>Alpha/Beta = ${s.ab} → min(1, ${s.ab}÷2) × 45 = ${(abFrac*45).toFixed(1)}</li>
  <li>${(hrvFrac*55).toFixed(1)} + ${(abFrac*45).toFixed(1)} = ${(hrvFrac*55+abFrac*45).toFixed(1)}</li></ol>
  <div class="result">Calm Score = ${s.calm}/100</div>`)};
const calcFocus=s=>{const total=s.states.length||1,focusedFrac=(s.counts?.focused||0)/total,beta=s.bp.beta||0,theta=s.bp.theta||0,raw=30+beta*120+focusedFrac*40-theta*80;
  return rpPush('Focus Level',`<h4>What it measures</h4><p>A 0–100 estimate of mental engagement, blending beta power, time spent in a "Focused" state, and theta (drowsiness) power.</p>
  <div class="formula">Focus = clamp( 30 + Beta%×120 + FocusedTime%×40 − Theta%×80 , 0, 100 )</div>
  <h4>Step by step</h4><ol style="margin:0 0 8px 18px;padding:0">
  <li>Beta share ${(beta*100).toFixed(1)}% × 120 = +${(beta*120).toFixed(1)}</li>
  <li>Time in "Focused" state ${(focusedFrac*100).toFixed(1)}% × 40 = +${(focusedFrac*40).toFixed(1)}</li>
  <li>Theta share ${(theta*100).toFixed(1)}% × 80 = −${(theta*80).toFixed(1)}</li>
  <li>30 + ${(beta*120).toFixed(1)} + ${(focusedFrac*40).toFixed(1)} − ${(theta*80).toFixed(1)} = ${raw.toFixed(1)}, clamped to 0–100</li></ol>
  <div class="result">Focus level = ${scores(s).focus}/100</div>`)};
const calcStress=s=>{const hrv=s.hrv||30,calm=s.calm,raw=100-hrv*1.2-(calm-50)*0.4;
  return rpPush('Stress Level',`<h4>What it measures</h4><p>A 0–100 estimate of stress load: lower HRV and a below-average calm score push this up.</p>
  <div class="formula">Stress = clamp( 100 − HRV×1.2 − (Calm−50)×0.4 , 0, 100 )</div>
  <h4>Step by step</h4><ol style="margin:0 0 8px 18px;padding:0">
  <li>HRV ${hasEcg(s)?s.hrv+' ms':'(no ECG, treated as 30)'} × 1.2 = ${(hrv*1.2).toFixed(1)}</li>
  <li>Calm ${calm} → (${calm}−50)×0.4 = ${((calm-50)*0.4).toFixed(1)}</li>
  <li>100 − ${(hrv*1.2).toFixed(1)} − ${((calm-50)*0.4).toFixed(1)} = ${raw.toFixed(1)}, clamped to 0–100</li></ol>
  <div class="result">Stress level = ${scores(s).stress}/100</div>`)};
const calcAb=s=>{const a=Math.round((s.bp.alpha||0)*100),b=Math.round((s.bp.beta||0)*100);
  return rpPush('Alpha / Beta ratio',`<h4>What it measures</h4><p>Alpha waves (8–13 Hz) dominate when the brain is calm/idling; beta waves (13–30 Hz) when alert and thinking.</p>
  <div class="formula">Alpha / Beta = Alpha band power ÷ Beta band power</div>
  <div class="result">Alpha/Beta = ${s.ab} (Alpha ${a}% · Beta ${b}%)</div>`)};
const calcHr=s=>{const log=s.hrLog||[];
  return rpPush('Heart Rate (avg BPM)',`<h4>What it measures</h4><p>Average heart rate across the session, from R–R interval timing on the ECG channel.</p>
  <div class="formula">Avg HR = average of the per-second BPM readings over the session</div>
  ${log.length?`<p>${log.length} readings · range ${Math.min(...log)}–${Math.max(...log)} bpm</p>`:'<p>No ECG channel was recorded for this session.</p>'}
  <div class="result">Avg HR = ${hasEcg(s)?s.hr:'—'} bpm</div>`)};
const calcHrv=s=>{const log=s.hrvLog||[];
  return rpPush('HRV — RMSSD',`<h4>What it measures</h4><p>RMSSD — root-mean-square of successive R–R interval differences — describes beat-to-beat heart rate variability; higher usually means better recovery/vagal tone.</p>
  <div class="formula">RMSSD = √( mean( (RRᵢ₊₁ − RRᵢ)² ) )</div>
  ${log.length?`<p>${log.length} readings · range ${Math.min(...log)}–${Math.max(...log)} ms</p>`:'<p>No ECG channel was recorded for this session.</p>'}
  <div class="result">HRV RMSSD = ${hasEcg(s)?s.hrv:'—'} ms</div>`)};
const calcDominant=s=>{const total=s.states.length||1;
  const rows=Object.entries(s.counts).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<tr${k===s.dom?' style="font-weight:700"':''}><td>${STATE_META[k]?STATE_META[k].n:k}</td><td>${v}</td><td>${Math.round(v/total*100)}%</td></tr>`).join('');
  return rpPush('Dominant State',`<h4>What it measures</h4><p>The state the client spent the most time in, sampled once per second from the live EEG/ECG classification.</p>
  <table><tr><th>State</th><th>Seconds</th><th>Share</th></tr>${rows}</table>
  <div class="result">Dominant state = ${STATE_META[s.dom].n}</div>`)};
const calcAutonomic=hs=>{if(!hs)return rpPush('Autonomic Balance','<p>No ECG channel has been recorded yet for this client, so autonomic balance can\'t be assessed from HRV.</p>');
  const pct=(hs.hrv/80)*100,ans=Math.round(Math.min(100,pct));
  return rpPush('Autonomic Balance',`<h4>What it measures</h4><p>A 0–100 read of parasympathetic (rest-and-recover) tone, scaled from the session's HRV (RMSSD).</p>
  <div class="formula">Autonomic balance = round( min(100, RMSSD ÷ 80 × 100) )</div>
  <div class="result">${hs.hrv} ÷ 80 × 100 = ${pct.toFixed(1)}, capped → ${ans}/100</div>`)};
const calcRecovery=(s,relaxT,stressT)=>rpPush('Recovery vs Stress Time',`<h4>What it measures</h4><p>Share of the latest session's seconds spent in calm (relaxed/happy) vs stress (stressed/mild stress) states.</p>
  <div class="formula">Recovery% = (relaxed+happy seconds) ÷ total seconds × 100<br>Stress% = (stressed+mild_stress seconds) ÷ total seconds × 100</div>
  <div class="result">Recovery = ${Math.round(relaxT*100)}% · Stress = ${Math.round(stressT*100)}% (of ${s.states.length}s)</div>`);
const calcAvg=(title,label,arr,unit='')=>{const shown=arr.slice(0,10).map(v=>r1(v)).join(' + ')+(arr.length>10?' + …':'');
  return rpPush(title,`<h4>What it measures</h4><p>${label}, averaged across ${arr.length} session${arr.length===1?'':'s'}.</p>
  <div class="formula">Average = sum of values ÷ count</div>
  <div class="result">(${shown}) ÷ ${arr.length} = ${r1(avgOf(arr))}${unit}</div>`)};
const calcDelta=(title,label,firstV,lastV,firstD,lastD,unit='')=>rpPush(title,`<h4>What it measures</h4><p>${label}, compared between the first and most recent visit in range.</p>
  <div class="formula">Change = Last − First</div>
  <div class="result">${firstD} (${firstV}${unit}) → ${lastD} (${lastV}${unit}) = ${lastV-firstV>=0?'+':''}${Math.round((lastV-firstV)*100)/100}${unit}</div>`);
const calcBest=list=>{const best=list.reduce((a,b)=>b.calm>a.calm?b:a);
  return rpPush('Best Session',`<h4>What it measures</h4><p>The single visit with the highest calm score among sessions in range.</p>
  <div class="result">Best = ${best.calm}/100 on ${fdate(best.date)}</div>`)};

/* 1 · Session Assessment */
function rpSession(){const s=curSession();if(!s)return '<div class="empty">No session for this client.</div>';const p=participants.find(x=>x.id===s.pid)||{};const sc=scores(s);const pre=qnFor(s.id,'pre'),post=qnFor(s.id,'post');const total=s.states.length||1;
  rpRows=[['Metric','Value'],['Client',s.pname],['Date',fdate(s.date)],['Duration (s)',s.dur],['Mode',s.mode],['Calm score',s.calm],['Focus level',sc.focus],['Stress level',sc.stress],['Avg HR',s.hr],['HRV RMSSD',s.hrv],['Alpha/Beta',s.ab],['Dominant state',STATE_META[s.dom].n],...Object.keys(BANDS).map(b=>[b+' %',Math.round((s.bp[b]||0)*100)])];
  return `<h3 style="margin-bottom:10px">1 · Session Assessment — ${esc(s.pname)} <span class="sub">${fdate(s.date)} · ${fmt(s.dur)} · ${p.batch||''}</span></h3>
  <div class="grid g4" style="margin-bottom:14px">${kpi('Calm score',s.calm+'<small>/100</small>','',true,calcCalm(s))}${kpi('Focus level',sc.focus+'<small>/100</small>','',false,calcFocus(s))}${kpi('Stress level',sc.stress+'<small>/100</small>','lower is better',false,calcStress(s))}${kpi('Dominant state',STATE_META[s.dom].n,Math.round((s.counts[s.dom]||0)/total*100)+'% of session',false,calcDominant(s))}</div>
  <div class="grid g2" style="margin-bottom:14px"><div class="card"><h3>Calm score over session</h3>${lineC([{d:s.calmLog,c:'#ea580c',fill:true}],0,100)}<p style="font-size:12.5px;margin-top:6px">Start ${s.calmStart} → end ${s.calmEnd} (${s.calmEnd-s.calmStart>=0?'+':''}${s.calmEnd-s.calmStart})</p></div>
  <div class="card"><h3>Heart rate &amp; HRV</h3>${(s.hrLog&&s.hrLog.length)||(s.hrvLog&&s.hrvLog.length)?lineC([{d:s.hrLog,c:'#dc2626'},{d:s.hrvLog,c:'#16a34a'}])+`<div class="legend"><span style="--c:#dc2626">HR bpm</span><span style="--c:#16a34a">HRV ms</span></div>`:`<p class="empty" style="padding:10px">No ECG channel was recorded for this session — heart rate &amp; HRV need an ECG channel assigned (Channel Setup).</p>`}</div></div>
  <div class="card" style="margin-bottom:14px"><h3>Brainwave profile &amp; hemisphere balance</h3>${hemisphereHtml(s)}</div>
  <div class="grid g1" style="margin-bottom:14px"><div class="card"><h3>State timeline</h3><div class="timeline" style="height:30px">${s.states.slice(-120).map(x=>`<i style="background:${STATE_META[x].c}"></i>`).join('')}</div><div class="legend" style="margin-top:8px">${Object.entries(s.counts).map(([k,v])=>`<span style="--c:${STATE_META[k].c}">${STATE_META[k].n} ${Math.round(v/total*100)}%</span>`).join('')}</div>
  ${s.blinkLog?`<p style="margin-top:12px;font-size:13px"><b>Blink rate (EOG):</b> ${s.blinkRate}/min · attention index ${s.attention}/100</p>`:''}
  ${pre||post?`<p style="margin-top:10px;font-size:13px"><b>Self-rating:</b> ${pre?`before — mood ${pre.mood}, stress ${pre.stress}, energy ${pre.energy}, sleep ${pre.sleep}`:''}${post?`${pre?' · ':''}after — mood ${post.mood}, stress ${post.stress}, energy ${post.energy}`:''}</p>`:''}
  <p style="font-size:12.5px;color:var(--stone-600);margin-top:10px;line-height:1.6">${interpret(s)}</p></div></div>
  ${s.tensionLog&&s.tensionLog.length?`<div class="card" style="margin-top:14px"><h3>Muscle Activity <span class="sub">EMG tension over session</span></h3>${lineC([{d:s.tensionLog,c:'#be185d',fill:true}],0,100)}
  <div class="grid g4" style="margin-top:12px">${kpi('Avg Tension',s.tensionAvg+'<small>/100</small>','',false,rpPush('EMG — Average Tension',`<h4>What it measures</h4><p>Average muscle tension index (0–100) across the whole session.</p><div class="formula">Avg tension = mean of the tension index over the session</div><div class="result">Avg tension = ${s.tensionAvg}/100</div>`))}${kpi('Drop vs Start',(s.tensionStart-s.tensionEnd>=0?'▼ ':'▲ ')+Math.abs(s.tensionStart-s.tensionEnd)+'<small>pts</small>','',false,rpPush('EMG — Tension Drop vs Start',`<h4>What it measures</h4><p>How far tension moved from the start of the session to the end.</p><div class="formula">Drop = Start tension − End tension</div><div class="result">${s.tensionStart} − ${s.tensionEnd} = ${s.tensionStart-s.tensionEnd>=0?'▼ ':'▲ '}${Math.abs(s.tensionStart-s.tensionEnd)} pts</div>`))}${kpi('Time to Relax',s.timeToRelax!=null?fmt(s.timeToRelax):'not yet','',false,rpPush('EMG — Time to Relax',`<h4>What it measures</h4><p>How long into the session it took for the tension index to first drop to at least half its starting value.</p><div class="formula">Time to relax = first moment where Tension index &lt; Start tension ÷ 2</div><div class="result">${s.timeToRelax!=null?'Reached at '+fmt(s.timeToRelax):'Not reached during this session'}</div>`))}${kpi('Spikes',(s.tensionSpikes??0)+'<small>events</small>','',false,rpPush('EMG — Spikes',`<h4>What it measures</h4><p>Sudden, brief muscle contractions — moments where the signal briefly jumps far above typical levels.</p><div class="formula">Spike = a 1-second window whose peak tension exceeds a fixed threshold, counted at most once per second</div><div class="result">Spikes = ${s.tensionSpikes??0}</div>`))}</div></div>`:''}`}

/* 2 · Nervous-System & Stress */
function rpNervous(){const pid=$('rpClient').value;const list=sessions.filter(s=>s.pid===pid&&inRange(s.date)).sort((a,b)=>a.date.localeCompare(b.date));if(!list.length)return '<div class="empty">No sessions.</div>';const s=curSession()||list[list.length-1];
  const relaxT=s.states.filter(x=>['relaxed','happy'].includes(x)).length/s.states.length,stressT=s.states.filter(x=>['stressed','mild_stress'].includes(x)).length/s.states.length;
  // Sessions with no ECG channel assigned save hr/hrv as 0 (nothing to average), not a real reading
  // — mixing those zeros into the latest-session KPI tiles and the trend charts (as the old code did
  // with every session in range, ECG or not) is what dragged "HRV trend"/"Resting heart rate trend"
  // down to a flat 0 line the moment a non-ECG test session landed in the range. Both now use only
  // sessions that actually recorded heart data.
  const ecgList=list.filter(x=>x.hrLog&&x.hrLog.length);
  const hs=(s.hrLog&&s.hrLog.length)?s:ecgList[ecgList.length-1]||null;
  const ans=hs?Math.round(Math.min(100,(hs.hrv/80)*100)):null;const emg=list.filter(x=>x.tensionLog&&x.tensionLog.length);
  rpRows=[['Date','HR','HRV RMSSD','Autonomic balance','Stress level','Recovery time %','Stress time %','Tension avg'],...list.map(x=>[fdate(x.date),x.hrLog&&x.hrLog.length?x.hr:'',x.hrLog&&x.hrLog.length?x.hrv:'',x.hrLog&&x.hrLog.length?Math.round(Math.min(100,x.hrv/80*100)):'',scores(x).stress,Math.round(x.states.filter(y=>['relaxed','happy'].includes(y)).length/x.states.length*100),Math.round(x.states.filter(y=>['stressed','mild_stress'].includes(y)).length/x.states.length*100),x.tensionAvg??''])];
  return `<h3 style="margin-bottom:10px">2 · Nervous-System &amp; Stress — ${esc(s.pname)} <span class="sub">${list.length} sessions in range · latest ${fdate(s.date)}</span></h3>
  <div class="grid g4" style="margin-bottom:14px">${kpi('Autonomic balance',ans==null?'—':ans+'<small>/100</small>','parasympathetic (recovery) tone from HRV',true,calcAutonomic(hs))}${kpi('HRV RMSSD',hs?hs.hrv+'<small>ms</small>':'—',hs?'SDNN ≈ '+Math.round(hs.hrv*1.25)+' · pNN50 ≈ '+Math.min(95,Math.round(hs.hrv*0.9))+'%':'no ECG session in range',false,calcHrv(hs||s))}${kpi('Recovery vs stress time',Math.round(relaxT*100)+'<small>% / '+Math.round(stressT*100)+'%</small>','time in calm vs stress states',false,calcRecovery(s,relaxT,stressT))}${kpi('Stress level',scores(s).stress+'<small>/100</small>','lower is better',false,calcStress(s))}</div>
  <div class="grid g2" style="margin-bottom:14px"><div class="card"><h3>HRV trend across sessions</h3>${ecgList.length?lineC([{d:ecgList.map(x=>x.hrv),c:'#16a34a',fill:true}])+`<div class="legend"><span style="--c:#16a34a">RMSSD ms · ${ecgList.map(x=>fdate(x.date).split(',')[0]).join(' → ')}</span></div>`:'<p class="empty" style="padding:10px">No session in range recorded an ECG channel.</p>'}</div>
  <div class="card"><h3>Resting heart rate trend</h3>${ecgList.length?lineC([{d:ecgList.map(x=>x.hr),c:'#dc2626'}]):'<p class="empty" style="padding:10px">No session in range recorded an ECG channel.</p>'}</div></div>
  <div class="grid g2"><div class="card"><h3>Muscle tension (EMG)</h3>${emg.length?lineC([{d:emg[emg.length-1].tensionLog,c:'#7c3aed',fill:true}],0,100)+`<p style="font-size:12.5px;margin-top:6px">Latest EMG session: tension ${emg[emg.length-1].tensionStart} → ${emg[emg.length-1].tensionEnd}/100 (avg ${emg[emg.length-1].tensionAvg}). ${emg[emg.length-1].tensionEnd<emg[emg.length-1].tensionStart?'Muscle relaxation response present.':'No clear relaxation response — guide jaw/shoulder release.'}</p>`:'<p class="empty">No EMG session yet — run a session in "EEG + ECG + EMG (tension)" mode.</p>'}</div>
  </div>`}

/* 3 · Focus & Attention */
function rpFocus(){const pid=$('rpClient').value;const list=sessions.filter(s=>s.pid===pid&&inRange(s.date)).sort((a,b)=>a.date.localeCompare(b.date));if(!list.length)return '<div class="empty">No sessions.</div>';const s=curSession()||list[list.length-1];const sc=scores(s);
  const theta=Math.round((s.bp.theta||0)*100),drowsy=theta>25?'elevated (drowsiness markers present)':'normal';const focusT=Math.round((s.counts.focused||0)/s.states.length*100);
  rpRows=[['Date','Focus level','Alpha/Beta','Theta %','Focused time %','Blink rate','Attention index'],...list.map(x=>[fdate(x.date),scores(x).focus,x.ab,Math.round((x.bp.theta||0)*100),Math.round((x.counts.focused||0)/x.states.length*100),x.blinkRate??'',x.attention??''])];
  return `<h3 style="margin-bottom:10px">3 · Focus &amp; Attention — ${esc(s.pname)} <span class="sub">${fdate(s.date)}</span></h3>
  <div class="grid g4" style="margin-bottom:14px">${kpi('Focus level',sc.focus+'<small>/100</small>','',true,calcFocus(s))}${kpi('Alpha / Beta',s.ab,'<1 alert · >1 relaxed',false,calcAb(s))}${kpi('Theta share',theta+'<small>%</small>',drowsy,false,calcBand('theta',s.bp))}${kpi('Time focused',focusT+'<small>%</small>','of session',false,rpPush('Time Focused',`<h4>What it measures</h4><p>Share of the session's seconds the client's state was classified as "Focused".</p><div class="formula">Time focused = Focused seconds ÷ total seconds × 100</div><div class="result">${s.counts.focused||0} ÷ ${s.states.length} × 100 = ${focusT}%</div>`))}</div>
  <div class="card" style="margin-bottom:14px"><h3>Focus level across sessions</h3>${lineC([{d:list.map(x=>scores(x).focus),c:'#2563eb',fill:true}],0,100)}</div>
  <div class="card" style="margin-bottom:14px"><h3>Brainwave profile (latest)</h3>${hemisphereHtml(s)}<p style="font-size:12.5px;margin-top:10px">${s.ab<0.8?'Beta-dominant: active, engaged, thinking mind.':s.ab>1.3?'Alpha-dominant: relaxed, inward attention; focus is calm rather than effortful.':'Balanced alpha/beta — settled but alert.'}</p></div>
  <div class="card"><h3>State distribution</h3>${barC(Object.keys(STATE_META).filter(k=>s.counts[k]).map(k=>({l:STATE_META[k].n,v:s.counts[k],c:STATE_META[k].c})))}</div>`}

/* 4 · Before vs After */
function rpBeforeAfter(){const a=sessions.find(s=>s.id===$('rpSession').value),b=sessions.find(s=>s.id===$('rpSession2').value);if(!a||!b||a.id===b.id)return '<div class="empty">Pick two different sessions of the same client.</div>';const [A,B]=a.date<b.date?[a,b]:[b,a];
  const rows=[['Calm score',A.calm,B.calm],['Focus level',scores(A).focus,scores(B).focus],['Stress level',scores(A).stress,scores(B).stress],['Avg heart rate',hasEcg(A)?A.hr:'—',hasEcg(B)?B.hr:'—'],['HRV RMSSD',hasEcg(A)?A.hrv:'—',hasEcg(B)?B.hrv:'—'],['Alpha / Beta',A.ab,B.ab],['Alpha %',Math.round(A.bp.alpha*100),Math.round(B.bp.alpha*100)],['Beta %',Math.round(A.bp.beta*100),Math.round(B.bp.beta*100)],['Theta %',Math.round(A.bp.theta*100),Math.round(B.bp.theta*100)],['Calm time %',Math.round(A.states.filter(x=>['relaxed','happy'].includes(x)).length/A.states.length*100),Math.round(B.states.filter(x=>['relaxed','happy'].includes(x)).length/B.states.length*100)],['Dominant state',STATE_META[A.dom].n,STATE_META[B.dom].n]];
  const qa=qnFor(A.id,'post'),qb=qnFor(B.id,'post');if(qa&&qb){rows.push(['Self-rated mood (post)',qa.mood,qb.mood],['Self-rated stress (post)',qa.stress,qb.stress])}if(A.tensionAvg!=null&&B.tensionAvg!=null)rows.push(['Muscle tension avg',A.tensionAvg,B.tensionAvg]);
  const lowerBetter=['Stress level','Avg heart rate','Theta %','Self-rated stress (post)','Muscle tension avg'];
  rpRows=[['Metric','Before ('+fdate(A.date)+')','After ('+fdate(B.date)+')','Change'],...rows.map(r=>[r[0],r[1],r[2],isNaN(r[2]-r[1])?'':Math.round((r[2]-r[1])*100)/100])];
  return `<h3 style="margin-bottom:10px">4 · Before vs After — ${esc(A.pname)} <span class="sub">${fdate(A.date)} → ${fdate(B.date)}</span></h3>
  <div class="grid g2" style="margin-bottom:14px"><div class="card" style="border-top:4px solid var(--stone-400)"><h3>Before <span class="sub">${fdate(A.date)}</span></h3><div class="score-big" style="color:var(--stone-500)">${A.calm}</div><div style="font-size:12px;color:var(--stone-500)">Calm score · ${STATE_META[A.dom].n}</div>${lineC([{d:A.calmLog,c:'#a8a29e',fill:true}],0,100,120)}</div>
  <div class="card" style="border-top:4px solid var(--orange)"><h3>After <span class="sub">${fdate(B.date)}</span></h3><div class="score-big" style="color:var(--orange)">${B.calm}</div><div style="font-size:12px;color:var(--stone-500)">Calm score · ${STATE_META[B.dom].n} · ${deltaHtml(B.calm-A.calm)}</div>${lineC([{d:B.calmLog,c:'#ea580c',fill:true}],0,100,120)}</div></div>
  <div class="grid g2" style="margin-bottom:14px"><div class="card"><h3>Brainwave profile — Before <span class="sub">${fdate(A.date)}</span></h3>${hemisphereHtml(A)}</div>
  <div class="card"><h3>Brainwave profile — After <span class="sub">${fdate(B.date)}</span></h3>${hemisphereHtml(B)}</div></div>
  <div class="card">${tbl(['Metric','Before','After','Change'],rows.map(r=>{const d=r[2]-r[1];const good=isNaN(d)?null:(lowerBetter.includes(r[0])?d<0:d>0);return [`<b>${r[0]}</b>`,`<span class="mono">${r[1]}</span>`,`<span class="mono">${r[2]}</span>`,isNaN(d)?(r[1]===r[2]?'<span class="tag same">same</span>':'<span class="tag updated">changed</span>'):d===0?'<span style="color:var(--stone-400)">0</span>':`<span class="${good?'delta-up':'delta-down'}">${d>0?'▲ +':'▼ '}${Math.round(d*100)/100}</span>`]}))}</div>`}

/* 5 · Client Progress */
function rpProgress(){const pid=$('rpClient').value;const p=participants.find(x=>x.id===pid);const list=sessions.filter(s=>s.pid===pid&&inRange(s.date)).sort((a,b)=>a.date.localeCompare(b.date));if(!p||!list.length)return '<div class="empty">No sessions.</div>';
  const first=list[0],last=list[list.length-1];const ecgList=list.filter(hasEcg);const firstE=ecgList[0],lastE=ecgList[ecgList.length-1];const goals=questionnaires.filter(q=>q.pid===pid&&q.text).map(q=>q.text);const pNotes=notes.filter(n=>n.pid===pid).sort((a,b)=>b.at.localeCompare(a.at));
  rpRows=[['#','Date','Mode','Duration','Calm','Focus','Stress','HR','HRV','Alpha/Beta','Dominant'],...list.map((s,i)=>[i+1,fdate(s.date),s.mode,fmt(s.dur),s.calm,scores(s).focus,scores(s).stress,hasEcg(s)?s.hr:'',hasEcg(s)?s.hrv:'',s.ab,STATE_META[s.dom].n])];
  return `<h3 style="margin-bottom:10px">5 · Client Progress — ${esc(p.name)} <span class="sub">${list.length} visits · ${fdate(first.date)} → ${fdate(last.date)} · ${p.batch||''}</span></h3>
  <div class="grid g4" style="margin-bottom:14px">${kpi('Calm score',first.calm+' → '+last.calm,deltaHtml(last.calm-first.calm),true,calcDelta('Calm Score — First vs Last','Calm score',first.calm,last.calm,fdate(first.date),fdate(last.date)))}${kpi('HRV',firstE?firstE.hrv+' → '+lastE.hrv+'<small>ms</small>':'—',firstE?deltaHtml(lastE.hrv-firstE.hrv):'no ECG session in range',false,firstE?calcDelta('HRV — First vs Last ECG session','HRV RMSSD',firstE.hrv,lastE.hrv,fdate(firstE.date),fdate(lastE.date),' ms'):null)}${kpi('Resting HR',firstE?firstE.hr+' → '+lastE.hr+'<small>bpm</small>':'—',firstE?deltaHtml(lastE.hr-firstE.hr):'no ECG session in range',false,firstE?calcDelta('Resting HR — First vs Last ECG session','Average heart rate',firstE.hr,lastE.hr,fdate(firstE.date),fdate(lastE.date),' bpm'):null)}${kpi('Best session',Math.max(...list.map(s=>s.calm))+'<small>/100</small>',fdate(list.reduce((a,b)=>b.calm>a.calm?b:a).date),false,calcBest(list))}</div>
  <div class="grid g2" style="margin-bottom:14px"><div class="card"><h3>Calm · Focus · Stress across visits</h3>${lineC([{d:list.map(s=>s.calm),c:'#ea580c'},{d:list.map(s=>scores(s).focus),c:'#2563eb'},{d:list.map(s=>scores(s).stress),c:'#dc2626'}],0,100)}<div class="legend"><span style="--c:#ea580c">Calm</span><span style="--c:#2563eb">Focus</span><span style="--c:#dc2626">Stress</span></div></div>
  <div class="card"><h3>Goals &amp; recent notes</h3>${goals.length?`<p style="font-size:13px"><b>Stated goals:</b> ${goals.slice(-3).map(esc).join(' · ')}</p>`:''}${pNotes.slice(0,4).map(n=>`<p style="font-size:12.5px;margin-top:6px"><span class="pill info">${esc(n.cat)}</span> ${fdate(n.at)} — ${esc(n.text)}</p>`).join('')||'<p class="empty">No notes.</p>'}</div></div>
  <div class="card" style="margin-bottom:14px"><h3>Brainwave profile <span class="sub">latest visit · ${fdate(last.date)}</span></h3>${hemisphereHtml(last)}</div>
  <div class="card">${tbl(['#','Date','Mode','Duration','Calm','Focus','Stress','HR','HRV','α/β','Dominant'],list.map((s,i)=>[i+1,fdate(s.date),s.mode.toUpperCase(),fmt(s.dur),`<b>${s.calm}</b>`,scores(s).focus,scores(s).stress,hasEcg(s)?s.hr:'—',hasEcg(s)?s.hrv:'—',s.ab,`<span class="pill" style="background:${STATE_META[s.dom].c}22;color:${STATE_META[s.dom].c}">${STATE_META[s.dom].n}</span>`]))}</div>`}

/* 6 · Group / Retreat Summary */
function rpGroup(){const batch=$('rpBatch').value;const ps=participants.filter(p=>!batch||p.batch===batch);const rows=ps.map(p=>{const l=sessions.filter(s=>s.pid===p.id&&inRange(s.date)).sort((a,b)=>a.date.localeCompare(b.date));return {p,l,ecgL:l.filter(hasEcg),first:l[0],last:l[l.length-1],avg:avgOf(l.map(s=>s.calm)),imp:l.length>1?l[l.length-1].calm-l[0].calm:null}}).filter(r=>r.l.length);
  if(!rows.length)return '<div class="empty">No sessions in range.</div>';const all=rows.flatMap(r=>r.l);const dist={};all.forEach(s=>{for(const k in s.counts)if(k!=='no_data')dist[k]=(dist[k]||0)+s.counts[k]});const top=[...rows].filter(r=>r.imp!=null).sort((a,b)=>b.imp-a.imp);
  const avgBp={};Object.keys(BANDS).forEach(b=>avgBp[b]=avgOf(all.map(s=>s.bp[b]||0)));
  const splitSessions=all.filter(s=>s.bpL&&s.bpR);let avgBpL,avgBpR;
  if(splitSessions.length){avgBpL={};avgBpR={};Object.keys(BANDS).forEach(b=>{avgBpL[b]=avgOf(splitSessions.map(s=>s.bpL[b]||0));avgBpR[b]=avgOf(splitSessions.map(s=>s.bpR[b]||0))})}
  const byBatch={};rows.forEach(r=>{(byBatch[r.p.batch||'—']=byBatch[r.p.batch||'—']||[]).push(r)});
  rpRows=[['Client','Batch','Sessions','First calm','Last calm','Improvement','Avg calm','Avg HRV'],...rows.map(r=>[r.p.name,r.p.batch,r.l.length,r.first.calm,r.last.calm,r.imp??'',Math.round(r.avg),r.ecgL.length?Math.round(avgOf(r.ecgL.map(s=>s.hrv))):''])];
  return `<h3 style="margin-bottom:10px">6 · Group / Retreat Summary <span class="sub">${batch||'All batches'} · ${rows.length} customers · ${all.length} sessions</span></h3>
  <div class="grid g4" style="margin-bottom:14px">${kpi('Customers',rows.length,'with sessions in range',true)}${kpi('Avg calm score',Math.round(avgOf(all.map(s=>s.calm)))+'<small>/100</small>','',false,calcAvg('Average Calm Score','Calm score, across every session in range',all.map(s=>s.calm)))}${kpi('Avg improvement',(top.length?(avgOf(top.map(r=>r.imp))>=0?'+':'')+Math.round(avgOf(top.map(r=>r.imp))):'—')+'<small> pts</small>','first → last session',false,top.length?calcAvg('Average Improvement','Calm score change (last − first visit), per customer with 2+ visits',top.map(r=>r.imp),' pts'):null)}${kpi('Most improved',top[0]?esc(top[0].p.name):'—',top[0]?'+'+top[0].imp+' calm points':'',false,top[0]?rpPush('Most Improved Customer',`<h4>What it measures</h4><p>The customer whose calm score rose the most from their first to their last visit in range.</p><div class="formula">Improvement = Last visit calm − First visit calm</div><div class="result">${esc(top[0].p.name)}: ${top[0].first.calm} → ${top[0].last.calm} = +${top[0].imp} pts</div>`):null)}</div>
  <div class="grid g2" style="margin-bottom:14px"><div class="card"><h3>Batch averages</h3>${tbl(['Batch','Customers','Sessions','Avg calm','Avg HRV','Avg improvement'],Object.entries(byBatch).map(([b,rs])=>{const batchEcg=rs.flatMap(r=>r.ecgL);return [`<b>${esc(b)}</b>`,rs.length,rs.reduce((a,r)=>a+r.l.length,0),Math.round(avgOf(rs.map(r=>r.avg))),batchEcg.length?Math.round(avgOf(batchEcg.map(s=>s.hrv))):'—',(r=>r==null?'—':deltaHtml(Math.round(r)))(avgOf(rs.filter(r=>r.imp!=null).map(r=>r.imp)))]}))}</div>
  <div class="card"><h3>State distribution (all session time)</h3>${barC(Object.keys(STATE_META).filter(k=>dist[k]).map(k=>({l:STATE_META[k].n,v:dist[k],c:STATE_META[k].c})))}</div></div>
  <div class="card" style="margin-bottom:14px"><h3>Brainwave profile <span class="sub">average across all sessions in range</span></h3>${hemisphereHtml({bp:avgBp,bpL:avgBpL,bpR:avgBpR})}</div>
  <div class="card"><h3>Customer table <span class="sub">sorted by improvement</span></h3>${tbl(['Client','Batch','Sessions','First','Last','Improvement','Avg calm','Avg HRV','Latest state'],[...rows].sort((a,b)=>(b.imp??-99)-(a.imp??-99)).map(r=>[`<b>${esc(r.p.name)}</b>`,r.p.batch||'—',r.l.length,r.first.calm,r.last.calm,r.imp==null?'—':deltaHtml(r.imp),Math.round(r.avg),r.ecgL.length?Math.round(avgOf(r.ecgL.map(s=>s.hrv))):'—',`<span class="pill" style="background:${STATE_META[r.last.dom].c}22;color:${STATE_META[r.last.dom].c}">${STATE_META[r.last.dom].n}</span>`]))}</div>`}

/* 7 · Questionnaire + Signal Correlation */
function rpQuestionnaire(){const pid=$('rpClient').value;const list=sessions.filter(s=>(!pid||s.pid===pid)&&inRange(s.date));const pairs=list.map(s=>({s,pre:qnFor(s.id,'pre'),post:qnFor(s.id,'post')})).filter(x=>x.pre||x.post);if(!pairs.length)return '<div class="empty">No questionnaires linked to sessions in range.</div>';
  const corr=(xs,ys)=>{const n=xs.length;if(n<3)return null;const mx=avgOf(xs),my=avgOf(ys);let a=0,b=0,c=0;for(let i=0;i<n;i++){a+=(xs[i]-mx)*(ys[i]-my);b+=(xs[i]-mx)**2;c+=(ys[i]-my)**2}return b&&c?a/Math.sqrt(b*c):null};
  const withPre=pairs.filter(x=>x.pre),withPost=pairs.filter(x=>x.post),withBoth=pairs.filter(x=>x.pre&&x.post);
  const withPreEcg=withPre.filter(x=>hasEcg(x.s));
  const cStressHrv=corr(withPreEcg.map(x=>x.pre.stress),withPreEcg.map(x=>x.s.hrv)),cSleepCalm=corr(withPre.map(x=>x.pre.sleep),withPre.map(x=>x.s.calm)),cMoodAlpha=corr(withPost.map(x=>x.post.mood),withPost.map(x=>x.s.bp.alpha*100));
  const dStress=withBoth.length?avgOf(withBoth.map(x=>x.post.stress-x.pre.stress)):null,dMood=withBoth.length?avgOf(withBoth.map(x=>x.post.mood-x.pre.mood)):null;
  const word=c=>c==null?'insufficient data':Math.abs(c)<0.2?'no clear relationship':(c<0?'inverse':'positive')+(Math.abs(c)>0.5?' (strong)':' (moderate)');
  rpRows=[['Client','Date','Pre sleep','Pre mood','Pre stress','Pre energy','Post mood','Post stress','Post energy','Calm','HRV','Alpha %'],...pairs.map(x=>[x.s.pname,fdate(x.s.date),x.pre?.sleep??'',x.pre?.mood??'',x.pre?.stress??'',x.pre?.energy??'',x.post?.mood??'',x.post?.stress??'',x.post?.energy??'',x.s.calm,hasEcg(x.s)?x.s.hrv:'',Math.round(x.s.bp.alpha*100)])];
  return `<h3 style="margin-bottom:10px">7 · Questionnaire + Signal Correlation <span class="sub">${pid?esc(participants.find(p=>p.id===pid).name):'All clients'} · ${pairs.length} sessions with self-ratings</span></h3>
  <div class="grid g4" style="margin-bottom:14px">${kpi('Self-rated stress',dStress==null?'—':(dStress>0?'+':'')+r1(dStress),'change after session (lower = better)',true,dStress!=null?calcAvg('Self-Rated Stress Change','Post-session minus pre-session self-rated stress, per session with both check-ins',withBoth.map(x=>x.post.stress-x.pre.stress)):null)}${kpi('Self-rated mood',dMood==null?'—':(dMood>0?'+':'')+r1(dMood),'change after session',false,dMood!=null?calcAvg('Self-Rated Mood Change','Post-session minus pre-session self-rated mood, per session with both check-ins',withBoth.map(x=>x.post.mood-x.pre.mood)):null)}${kpi('Stress vs HRV',cStressHrv==null?'—':r1(cStressHrv),word(cStressHrv),false,cStressHrv!=null?rpPush('Stress vs HRV — Correlation',`<h4>What it measures</h4><p>Pearson correlation between pre-session self-rated stress and the session's measured HRV, across ${withPreEcg.length} sessions that have both a pre check-in and an ECG channel.</p><div class="formula">r = Σ(x−x̄)(y−ȳ) ÷ √(Σ(x−x̄)²·Σ(y−ȳ)²)</div><div class="result">r = ${r1(cStressHrv)} — ${word(cStressHrv)}</div>`):null)}${kpi('Sleep vs calm',cSleepCalm==null?'—':r1(cSleepCalm),word(cSleepCalm),false,cSleepCalm!=null?rpPush('Sleep vs Calm — Correlation',`<h4>What it measures</h4><p>Pearson correlation between pre-session self-rated sleep quality and the session's calm score, across ${withPre.length} sessions with a pre check-in.</p><div class="formula">r = Σ(x−x̄)(y−ȳ) ÷ √(Σ(x−x̄)²·Σ(y−ȳ)²)</div><div class="result">r = ${r1(cSleepCalm)} — ${word(cSleepCalm)}</div>`):null)}</div>
  <div class="grid g2" style="margin-bottom:14px"><div class="card"><h3>Self-rated stress (pre) vs measured HRV</h3>${withPreEcg.length?lineC([{d:withPreEcg.map(x=>x.pre.stress*10),c:'#d97706'},{d:withPreEcg.map(x=>x.s.hrv),c:'#16a34a'}])+`<div class="legend"><span style="--c:#d97706">Stress ×10</span><span style="--c:#16a34a">HRV ms</span></div>`:'<p class="empty" style="padding:10px">No session with both a pre-check-in and an ECG channel in range.</p>'}</div>
  <div class="card"><h3>Mood (post) vs alpha %</h3>${lineC([{d:withPost.map(x=>x.post.mood*10),c:'#7c3aed'},{d:withPost.map(x=>Math.round(x.s.bp.alpha*100)),c:'#16a34a'}])}<div class="legend"><span style="--c:#7c3aed">Mood ×10</span><span style="--c:#16a34a">Alpha %</span></div><p style="font-size:12.5px;margin-top:6px">Mood vs alpha: ${word(cMoodAlpha)}.</p></div></div>
  <div class="card">${tbl(['Client','Date','Sleep','Mood pre→post','Stress pre→post','Energy pre→post','Calm','HRV','Alpha %'],pairs.map(x=>[`<b>${esc(x.s.pname)}</b>`,fdate(x.s.date),x.pre?.sleep??'—',(x.pre?.mood??'—')+' → '+(x.post?.mood??'—'),(x.pre?.stress??'—')+' → '+(x.post?.stress??'—'),(x.pre?.energy??'—')+' → '+(x.post?.energy??'—'),x.s.calm,hasEcg(x.s)?x.s.hrv:'—',Math.round(x.s.bp.alpha*100)]))}</div>`}

/* 8 · Centre Analytics */
function rpCentre(){const batch=$('rpBatch').value;const list=sessions.filter(s=>inRange(s.date)&&(!batch||(participants.find(p=>p.id===s.pid)||{}).batch===batch));if(!list.length)return '<div class="empty">No sessions in range.</div>';
  const byMonth={};list.forEach(s=>{const m=s.date.slice(0,7);byMonth[m]=byMonth[m]||{n:0,calm:[],clients:new Set()};byMonth[m].n++;byMonth[m].calm.push(s.calm);byMonth[m].clients.add(s.pid)});const months=Object.keys(byMonth).sort();
  const perClient={};list.forEach(s=>{perClient[s.pid]=(perClient[s.pid]||0)+1});const clients=Object.keys(perClient).length,repeat=Object.values(perClient).filter(n=>n>1).length;
  const imps=Object.keys(perClient).map(pid=>{const l=list.filter(s=>s.pid===pid).sort((a,b)=>a.date.localeCompare(b.date));return l.length>1?l[l.length-1].calm-l[0].calm:null}).filter(x=>x!=null);
  const modes={eeg_ecg:0,emg:0,eog:0,all:0};list.forEach(s=>modes[s.mode||'eeg_ecg']++);const totalMin=Math.round(list.reduce((a,s)=>a+s.dur,0)/60);const consentPending=participants.filter(p=>p.consent!=='yes').length;
  rpRows=[['Month','Sessions','Unique clients','Avg calm'],...months.map(m=>[m,byMonth[m].n,byMonth[m].clients.size,Math.round(avgOf(byMonth[m].calm))])];
  return `<h3 style="margin-bottom:10px">8 · Centre Analytics <span class="sub">${batch||'All batches'} · ${list.length} sessions · ${clients} clients</span></h3>
  <div class="grid g4" style="margin-bottom:14px">${kpi('Sessions',list.length,totalMin+' minutes recorded',true)}${kpi('Clients',clients,repeat+' returning ('+Math.round(repeat/clients*100)+'% repeat rate)',false,rpPush('Clients & Repeat Rate',`<h4>What it measures</h4><p>Unique clients with sessions in range, and how many of them returned for more than one visit.</p><div class="formula">Repeat rate = clients with 2+ sessions ÷ total clients × 100</div><div class="result">${repeat} ÷ ${clients} × 100 = ${Math.round(repeat/clients*100)}%</div>`))}${kpi('Avg improvement',(imps.length?(avgOf(imps)>=0?'+':'')+Math.round(avgOf(imps)):'—')+'<small> pts</small>','calm, first → last visit',false,imps.length?calcAvg('Average Improvement','Calm score change (last − first visit), per client with 2+ visits in range',imps,' pts'):null)}${kpi('Avg calm score',Math.round(avgOf(list.map(s=>s.calm)))+'<small>/100</small>','across all sessions',false,calcAvg('Average Calm Score','Calm score, across every session in range',list.map(s=>s.calm)))}</div>
  <div class="grid g2" style="margin-bottom:14px"><div class="card"><h3>Sessions per month</h3>${barC(months.map(m=>({l:m,v:byMonth[m].n,c:'#ea580c'})))}</div><div class="card"><h3>Session modes &amp; data quality</h3>${barC([{l:'EEG+ECG',v:modes.eeg_ecg,c:'#ea580c'},{l:'+EMG',v:modes.emg,c:'#7c3aed'},{l:'+EOG',v:modes.eog,c:'#0d9488'},{l:'All',v:modes.all,c:'#1c1917'}])}<p style="font-size:12.5px;margin-top:6px">${questionnaires.length} questionnaires · ${notes.length} consultation notes · ${consentPending} customer(s) with consent pending.</p></div></div>
  <div class="card">${tbl(['Month','Sessions','Unique clients','Avg calm','Avg HRV','Avg duration'],months.map(m=>{const l=list.filter(s=>s.date.startsWith(m));const lEcg=l.filter(hasEcg);return [`<b>${m}</b>`,byMonth[m].n,byMonth[m].clients.size,Math.round(avgOf(byMonth[m].calm)),lEcg.length?Math.round(avgOf(lEcg.map(s=>s.hrv))):'—',fmt(Math.round(avgOf(l.map(s=>s.dur))))]}))}</div>`}

function exportReportExcel(){if(!rpRows.length){toast('Nothing to export');return}const name=$('rpType').selectedOptions[0].textContent.replace(/[^a-z0-9]+/gi,'-').toLowerCase();
  const xml=`<?xml version="1.0"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="Report"><Table>${rpRows.map(r=>'<Row>'+r.map(v=>`<Cell><Data ss:Type="${typeof v==='number'?'Number':'String'}">${esc(String(v??'').replace(/<[^>]+>/g,''))}</Data></Cell>`).join('')+'</Row>').join('')}</Table></Worksheet></Workbook>`;
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([xml],{type:'application/vnd.ms-excel'}));a.download=`neurosense-${name}.xls`;a.click();toast('Excel exported ('+(rpRows.length-1)+' rows)')}

document.addEventListener('ns:loaded',()=>{rpSetup();renderReport()});
