/* =====================================================================
   Session History (sessions.php) — split out of app-core.js. Includes the
   report-detail renderer (report.php's fragment lives on the same page,
   toggled locally — no SPA router needed for a single sibling view).
   ===================================================================== */
function showView(id){document.querySelectorAll('.view').forEach(x=>x.classList.remove('active'));$('view-'+id).classList.add('active')}
let reportBack=()=>showView('sessions');

function renderSessions(){const fp=$('fPart').value,fs=$('fState').value,fq=($('fSessSearch').value||'').trim().toLowerCase();const list=sessions.filter(s=>(!fp||s.pid===fp)&&(!fs||s.dom===fs)&&(!fq||s.pname.toLowerCase().includes(fq)));
  const {start:sStart,end:sEnd}=getPage('sess',list.length);
  $('sessRows').innerHTML=list.length?list.slice(sStart,sEnd).map(s=>`<tr><td class="mono">${fdate(s.date)}</td><td><b>${esc(s.pname)}</b></td><td class="mono">${fmt(s.dur)}</td><td class="mono">${s.hr||'—'}</td><td class="mono">${s.hrv||'—'} ms</td><td class="mono">${s.ab??'—'}</td>
    <td><span class="pill" style="background:${STATE_META[s.dom].c}22;color:${STATE_META[s.dom].c}">${STATE_META[s.dom].n}</span></td><td class="mono"><b>${s.calm}</b></td>
    <td style="text-align:right"><button class="btn sm" onclick="reportBack=()=>showView('sessions');openReport('${s.id}')">Report</button> <button class="btn sm danger" onclick="delSess('${s.id}')">✕</button></td></tr>`).join('')
    :`<tr><td colspan="9" class="empty">No sessions recorded.</td></tr>`;
  if($('sessPager'))$('sessPager').innerHTML=pagerHtml('sess',list.length,'renderSessions')}
function delSess(id){if(!confirm('Delete this session?'))return;sessions=sessions.filter(s=>s.id!==id);DB.set('sessions',sessions);renderSessions()}
function openReport(id){const s=sessions.find(x=>x.id===id);if(!s)return;const p=participants.find(x=>x.id===s.pid)||{};const m=STATE_META[s.dom];
  const total=s.states.length||1;const dist=Object.entries(s.counts).filter(([k])=>k!=='no_data').sort((a,b)=>b[1]-a[1]);
  const delta=s.calmEnd-s.calmStart;
  $('reportBody').innerHTML=`
   <div class="report-head"><div><h2>${esc(s.pname)}</h2><div class="meta">${esc(settings.name)}${settings.fac?' · Facilitator: '+esc(settings.fac):''}<br>${fdate(s.date)} · ${fmt(s.dur)} session · ${p.batch?esc(p.batch):''}</div></div>
     <div style="text-align:right"><div class="score-big" style="color:var(--orange)">${s.calm}</div><div style="font-size:11px;color:var(--stone-500);text-transform:uppercase;letter-spacing:.5px;font-weight:600">Calm score / 100</div></div></div>
   <div class="grid g4" style="margin-bottom:16px">
     <div class="kpi"><div class="l">Avg Heart Rate</div><div class="v">${s.hrLog&&s.hrLog.length?s.hr:'—'}<small>bpm</small></div></div>
     <div class="kpi"><div class="l">HRV (RMSSD)</div><div class="v">${s.hrvLog&&s.hrvLog.length?s.hrv:'—'}<small>ms</small></div></div>
     <div class="kpi"><div class="l">Alpha / Beta</div><div class="v">${s.ab??'—'}</div></div>
     <div class="kpi" style="background:${m.c}"><div class="l" style="color:#fff9">Dominant State</div><div class="v" style="font-size:22px">${m.n}</div><div class="d" style="color:#fff9">${Math.round((s.counts[s.dom]||0)/total*100)}% of session</div></div>
   </div>
   <div class="grid g2" style="margin-bottom:16px">
     <div class="card"><h3>Calm Score Over Session</h3><canvas id="rCalm" height="110"></canvas><p style="font-size:12.5px;color:var(--stone-600);margin-top:8px">Started at <b>${s.calmStart}</b>, ended at <b>${s.calmEnd}</b> — ${delta>=0?'<span style="color:var(--green)">▲ +'+delta+'</span> improvement':'<span style="color:var(--red)">▼ '+delta+'</span>'} across the sitting.</p></div>
     <div class="card"><h3>Heart Rate &amp; HRV</h3>${(s.hrLog&&s.hrLog.length)||(s.hrvLog&&s.hrvLog.length)?`<canvas id="rHr" height="110"></canvas><div class="legend"><span style="--c:#dc2626">Heart rate (bpm)</span><span style="--c:#16a34a">HRV RMSSD (ms)</span></div>`:`<p class="empty" style="padding:10px">No ECG channel was recorded for this session — heart rate &amp; HRV need an ECG channel assigned (Channel Setup).</p>`}</div>
   </div>
   <div class="grid g2">
     <div class="card"><h3>Mental State Timeline</h3><div class="timeline" style="height:30px" id="rTl"></div>
       <div class="legend" style="margin-top:10px">${dist.map(([k,v])=>`<span style="--c:${STATE_META[k].c}">${STATE_META[k].n} ${Math.round(v/total*100)}%</span>`).join('')}</div></div>
     <div class="card"><h3>Brainwave Profile <span class="sub">${s.bpLog&&s.bpLog.length?'Relative power over session':'Average relative power'}</span></h3>
       ${s.bpLog&&s.bpLog.length?`<canvas id="rBpTl" height="100"></canvas><div class="legend" style="margin-top:10px">${Object.keys(BANDS).map(b=>`<span style="--c:${BAND_COLORS[b]}">${b[0].toUpperCase()+b.slice(1)}</span>`).join('')}</div>`:`<div class="bands" id="rBands"></div>`}
       <p style="font-size:12.5px;color:var(--stone-600);margin-top:12px;line-height:1.6">${interpret(s)}</p></div>
   </div>
   ${s.mode==='emg'?`<div class="card" style="margin-top:16px"><h3>Muscle Activity <span class="sub">EMG tension over session</span></h3>
       ${s.tensionLog&&s.tensionLog.length?`<canvas id="rEmgTl" height="100"></canvas>`:''}
       <div class="grid g4" style="margin-top:12px">
         <div class="kpi"><div class="l">Avg Tension</div><div class="v">${s.tensionAvg??'—'}<small>/100</small></div></div>
         <div class="kpi"><div class="l">Drop vs Start</div><div class="v">${s.tensionStart!=null&&s.tensionEnd!=null?(s.tensionStart-s.tensionEnd>=0?'▼ ':'▲ ')+Math.abs(s.tensionStart-s.tensionEnd):'—'}<small>pts</small></div></div>
         <div class="kpi"><div class="l">Time to Relax</div><div class="v" style="font-size:19px">${s.timeToRelax!=null?fmt(s.timeToRelax):'not yet'}</div></div>
         <div class="kpi"><div class="l">Spikes</div><div class="v">${s.tensionSpikes??0}<small>events</small></div></div>
       </div></div>`:''}
   ${wellnessDisclaimerHtml()}`;
  showView('report');
  lineChart($('rCalm'),[{d:s.calmLog,c:'#ea580c',fill:true}],0,100);
  if($('rHr'))lineChart($('rHr'),[{d:s.hrLog,c:'#dc2626'},{d:s.hrvLog,c:'#16a34a'}]);
  if(s.bpLog&&s.bpLog.length)lineChart($('rBpTl'),Object.keys(BANDS).map(b=>({d:s.bpLog.map(x=>(x[b]||0)*100),c:BAND_COLORS[b]})),0,100);
  else $('rBands').innerHTML=Object.keys(BANDS).map(b=>`<div class="band"><div class="n">${b}</div><div class="p">${((s.bp[b]||0)*100).toFixed(0)}%</div><div class="bar"><i style="width:${(s.bp[b]||0)*100}%;background:${BAND_COLORS[b]}"></i></div></div>`).join('');
  if(s.mode==='emg'&&s.tensionLog&&s.tensionLog.length)lineChart($('rEmgTl'),[{d:s.tensionLog,c:'#be185d',fill:true}],0,100);
  renderTimeline($('rTl'),s.states)}
function interpret(s){const out=[];if(s.ab>=1.3)out.push('Alpha activity dominated beta — a classic signature of relaxed, inward attention.');else if(s.ab&&s.ab<0.8)out.push('Beta activity stayed high relative to alpha, suggesting an active, thinking mind through much of the sitting.');else out.push('Alpha and beta were fairly balanced — settled but alert.');
  if(s.hrLog&&s.hrLog.length){if(s.hrv>=50)out.push('HRV was strong, indicating good vagal tone and recovery.');else if(s.hrv<25)out.push('HRV was low; slower exhale-focused breathing may help in the next session.');}
  if(s.calmEnd-s.calmStart>=8)out.push('The calm score rose meaningfully from start to end — the practice is working.');return out.join(' ')}
function renderTimeline(el,states){const take=states.slice(-120);el.innerHTML=take.map(s=>`<i style="background:${STATE_META[s].c}"></i>`).join('')}

function lineChart(cv,series,ymin,ymax){const ctx=cv.getContext('2d');cv.dataset.h=cv.dataset.h||cv.getAttribute('height')||170;const W=cv.width=cv.clientWidth*2,H=cv.dataset.h*2;cv.height=H;ctx.clearRect(0,0,W,H);const P=30;
  let lo=ymin??Infinity,hi=ymax??-Infinity;if(ymin==null)for(const s of series)for(const v of s.d){if(v<lo)lo=v;if(v>hi)hi=v}if(!isFinite(lo)){ctx.fillStyle='#a8a29e';ctx.font='24px Inter';ctx.fillText('No data',P,H/2);return}if(hi===lo)hi=lo+1;
  ctx.strokeStyle='#e7e5e4';ctx.lineWidth=1;for(let g=0;g<=4;g++){const y=P+(H-2*P)*g/4;ctx.beginPath();ctx.moveTo(P,y);ctx.lineTo(W-10,y);ctx.stroke();ctx.fillStyle='#a8a29e';ctx.font='18px JetBrains Mono';ctx.textAlign='right';ctx.fillText(Math.round(hi-(hi-lo)*g/4),P-6,y+6)}
  for(const s of series){if(!s.d.length)continue;ctx.beginPath();s.d.forEach((v,i)=>{const x=P+(W-P-10)*i/Math.max(1,s.d.length-1),y=P+(H-2*P)*(1-(v-lo)/(hi-lo));i?ctx.lineTo(x,y):ctx.moveTo(x,y)});
    if(s.fill){ctx.save();ctx.lineTo(W-10,H-P);ctx.lineTo(P,H-P);ctx.closePath();ctx.fillStyle=s.c+'22';ctx.fill();ctx.restore();ctx.beginPath();s.d.forEach((v,i)=>{const x=P+(W-P-10)*i/Math.max(1,s.d.length-1),y=P+(H-2*P)*(1-(v-lo)/(hi-lo));i?ctx.lineTo(x,y):ctx.moveTo(x,y)})}
    ctx.strokeStyle=s.c;ctx.lineWidth=3;ctx.stroke()}}

function downloadCSV(filename,rows){const blob=new Blob([rows.map(r=>r.map(x=>`"${String(x??'').replace(/"/g,'""')}"`).join(',')).join('\n')],{type:'text/csv'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=filename;a.click()}
function exportCSV(){const rows=[['Date','Customer','Duration (s)','Avg HR','HRV RMSSD','Alpha/Beta','Dominant State','Calm Score','Calm Start','Calm End']];for(const s of sessions)rows.push([s.date,s.pname,s.dur,s.hr,s.hrv,s.ab,s.dom,s.calm,s.calmStart,s.calmEnd]);
  downloadCSV('neurosense-sessions.csv',rows)}

document.addEventListener('ns:loaded',()=>{
  renderSessions();
  // deep-linked from a note, the dashboard's recent-sessions list, or Live Session's "PDF Report" button
  const params=new URLSearchParams(location.search);
  const reportId=params.get('report');
  if(reportId&&sessions.some(s=>s.id===reportId)){
    openReport(reportId);
    if(params.get('print')==='1'){
      history.replaceState(null,'','sessions.php?report='+encodeURIComponent(reportId));
      setTimeout(()=>window.print(),300);
    }
  }
});
