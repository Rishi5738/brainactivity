/* =====================================================================
   Overview (dashboard.php) — split out of app-core.js so this page loads
   only the rendering + chart code it actually uses.
   ===================================================================== */
function renderOverview(){$('retreatName').textContent=settings.name;$('kParts').textContent=participants.length;$('kSess').textContent=sessions.length;
  $('kSessD').textContent=sessions.length?'Last: '+fdate(sessions[0].date):'No sessions yet';
  const avg=a=>a.length?Math.round(a.reduce((x,y)=>x+y,0)/a.length):null;
  $('kCalm').innerHTML=(avg(sessions.map(s=>s.calm))??'—')+'<small>/100</small>';$('kHr').innerHTML=(avg(sessions.map(s=>s.hr).filter(Boolean))??'—')+'<small>bpm</small>';$('kHrv').textContent='HRV '+(avg(sessions.map(s=>s.hrv).filter(Boolean))??'—')+' ms';
  $('recentSessions').innerHTML=sessions.length?`<table><tbody>${sessions.slice(0,6).map(s=>`<tr onclick="location.href='sessions.php?report='+encodeURIComponent('${s.id}')" style="cursor:pointer"><td><b>${esc(s.pname)}</b><br><span style="font-size:11px;color:var(--stone-500)">${fdate(s.date)}</span></td><td><span class="pill" style="background:${STATE_META[s.dom].c}22;color:${STATE_META[s.dom].c}">${STATE_META[s.dom].n}</span></td><td class="mono" style="text-align:right"><b>${s.calm}</b><span style="font-size:11px;color:var(--stone-400)">/100</span></td></tr>`).join('')}</tbody></table>`:'<div class="empty">No sessions yet.</div>';
  const tot={};for(const s of sessions)for(const k in s.counts)if(k!=='no_data')tot[k]=(tot[k]||0)+s.counts[k];
  barChart($('distChart'),Object.keys(STATE_META).filter(k=>tot[k]).map(k=>({l:STATE_META[k].n,v:tot[k],c:STATE_META[k].c})));
  $('distLegend').innerHTML=Object.keys(tot).map(k=>`<span style="--c:${STATE_META[k].c}">${STATE_META[k].n}</span>`).join('')}

function barChart(cv,items){const ctx=cv.getContext('2d');cv.dataset.h=cv.dataset.h||cv.getAttribute('height')||190;const W=cv.width=cv.clientWidth*2,H=cv.dataset.h*2;cv.height=H;ctx.clearRect(0,0,W,H);if(!items.length){ctx.fillStyle='#a8a29e';ctx.font='24px Inter';ctx.fillText('No data yet',20,H/2);return}
  const mx=Math.max(...items.map(i=>i.v)),bw=(W-40)/items.length;items.forEach((it,i)=>{const h=(H-70)*it.v/mx,x=20+i*bw+bw*0.15,y=H-40-h;ctx.fillStyle=it.c;ctx.beginPath();ctx.roundRect(x,y,bw*0.7,h,8);ctx.fill();
    ctx.fillStyle='#57534e';ctx.font='600 17px Inter';ctx.textAlign='center';ctx.fillText(it.l,x+bw*0.35,H-14);ctx.fillStyle='#1c1917';ctx.font='18px JetBrains Mono';ctx.fillText(Math.round(it.v/items.reduce((a,b)=>a+b.v,0)*100)+'%',x+bw*0.35,y-8)})}

document.addEventListener('ns:loaded',renderOverview);
