/* =====================================================================
   Facilitator View (group.php) — split out of app-core.js.
   ===================================================================== */
function renderGroup(){
  const curBatch=$('gfBatch').value;
  $('gfBatch').innerHTML='<option value="">All batches</option>'+[...new Set(participants.map(p=>p.batch).filter(Boolean))].map(b=>`<option ${b===curBatch?'selected':''}>${esc(b)}</option>`).join('');
  const fb=$('gfBatch').value,fs=$('gfState').value;
  const rows=participants.map(p=>{const s=sessions.find(x=>x.pid===p.id);const st=s?s.dom:'no_data';return{p,s,st}}).filter(r=>(!fb||r.p.batch===fb)&&(!fs||r.st===fs));
  $('groupCount').textContent=rows.length+' customer'+(rows.length===1?'':'s');
  const {start:gStart,end:gEnd}=getPage('group',rows.length);
  const liveRunning=typeof live!=='undefined'&&live.running;
  $('groupGrid').innerHTML=rows.length?rows.slice(gStart,gEnd).map(({p,s,st})=>{const m=STATE_META[st];
    return `<tr class="rowlink" onclick="openViewPart('${p.id}')"><td style="text-align:left"><div style="display:flex;align-items:center;gap:10px"><div style="background:${m.c}22;color:${m.c};width:30px;height:30px;font-size:14px;border-radius:50%;display:flex;align-items:center;justify-content:center;flex-shrink:0">${STATE_ICON[st]}</div><b>${esc(p.name)}</b>${liveRunning&&live.part?.id===p.id?' <span class="pill ok live livepill">Live</span>':''}</div></td>
     <td>${esc(p.batch||'—')}</td><td><span class="pill" style="background:${m.c}22;color:${m.c}">${m.n}</span></td>
     <td class="mono" style="color:${m.c}"><b>${s?s.calm:'—'}</b></td><td class="mono">${s?s.hr:'—'}</td><td class="mono">${s?s.hrv+' ms':'—'}</td><td class="mono">${s?fdate(s.date):'No session yet'}</td></tr>`}).join('')
    :'<tr><td colspan="7" class="empty">No customers match these filters.</td></tr>';
  if($('groupPager'))$('groupPager').innerHTML=pagerHtml('group',rows.length,'renderGroup')}

/* viewing a customer from this page has nowhere to "go back" to — the view used to be a client-side
   route, now it's a real page, so openViewPart's own report-detail links just fall back to the detail
   view's default (openReport is not loaded here; Facilitator View links straight to the customer). */
function openViewPart(id){location.href='customers.php#'+encodeURIComponent(id)}

function lineChart(cv,series,ymin,ymax){const ctx=cv.getContext('2d');cv.dataset.h=cv.dataset.h||cv.getAttribute('height')||170;const W=cv.width=cv.clientWidth*2,H=cv.dataset.h*2;cv.height=H;ctx.clearRect(0,0,W,H);const P=30;
  let lo=ymin??Infinity,hi=ymax??-Infinity;if(ymin==null)for(const s of series)for(const v of s.d){if(v<lo)lo=v;if(v>hi)hi=v}if(!isFinite(lo)){ctx.fillStyle='#a8a29e';ctx.font='24px Inter';ctx.fillText('No data',P,H/2);return}if(hi===lo)hi=lo+1;
  ctx.strokeStyle='#e7e5e4';ctx.lineWidth=1;for(let g=0;g<=4;g++){const y=P+(H-2*P)*g/4;ctx.beginPath();ctx.moveTo(P,y);ctx.lineTo(W-10,y);ctx.stroke();ctx.fillStyle='#a8a29e';ctx.font='18px JetBrains Mono';ctx.textAlign='right';ctx.fillText(Math.round(hi-(hi-lo)*g/4),P-6,y+6)}
  for(const s of series){if(!s.d.length)continue;ctx.beginPath();s.d.forEach((v,i)=>{const x=P+(W-P-10)*i/Math.max(1,s.d.length-1),y=P+(H-2*P)*(1-(v-lo)/(hi-lo));i?ctx.lineTo(x,y):ctx.moveTo(x,y)});
    if(s.fill){ctx.save();ctx.lineTo(W-10,H-P);ctx.lineTo(P,H-P);ctx.closePath();ctx.fillStyle=s.c+'22';ctx.fill();ctx.restore();ctx.beginPath();s.d.forEach((v,i)=>{const x=P+(W-P-10)*i/Math.max(1,s.d.length-1),y=P+(H-2*P)*(1-(v-lo)/(hi-lo));i?ctx.lineTo(x,y):ctx.moveTo(x,y)})}
    ctx.strokeStyle=s.c;ctx.lineWidth=3;ctx.stroke()}}

function downloadCSV(filename,rows){const blob=new Blob([rows.map(r=>r.map(x=>`"${String(x??'').replace(/"/g,'""')}"`).join(',')).join('\n')],{type:'text/csv'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=filename;a.click()}
function exportGroupCSV(){const rows=[['Name','Batch','State','Calm','HR','HRV','Last Session']];
  participants.forEach(p=>{const s=sessions.find(x=>x.pid===p.id);const st=s?s.dom:'no_data';
    rows.push([p.name,p.batch||'',STATE_META[st].n,s?s.calm:'',s?s.hr:'',s?s.hrv:'',s?fdate(s.date):'No session yet'])});
  downloadCSV('neurosense-facilitator-view.csv',rows)}

$('gfBatch').addEventListener('change',()=>{pageState.group=1;renderGroup()});
$('gfState').addEventListener('change',()=>{pageState.group=1;renderGroup()});
document.addEventListener('ns:loaded',renderGroup);
