/* =====================================================================
   session.php (Live Session L2) view layer — Chords-Web–style control
   bar + the same EEG/ECG/EMG detail cards Live Session (L1) shows.
   Independent of session.php/session2.php; drives its own l2-prefixed
   DOM purely from SessionEngine/SessionExtras events, using the same
   engine/recording pipeline the other Live Session pages share.
   ===================================================================== */
(function(){
  const E = SessionEngine, X = SessionExtras;
  /* session-extras.js registers its own per-channel contact-quality heuristic as the engine's
     quality provider (E.setQualityProvider) — qualityOf() in session-extras.js, which checks
     signal variance, spectral peakiness, zero-crossing regularity and mains-hum content per
     channel. L2 used to override this to a hardcoded 'good' and compute EEG/ECG/EMG straight off
     the raw ring buffers (see ownEegBands/ownEcgStats/ownEmgStats below), so a disconnected or
     noisy channel could still produce a plausible-looking number instead of "No Contact"/"Weak
     Signal". That override is removed: the own*() functions below now check the real per-channel
     quality (via X.getQuality()) before computing anything, same as Live Session (L1) does. */
  // Live Session (L2) only ever takes readings from channels 1, 2 and 3 — channel 4 ('P') is
  // intentionally left out of LETTERS/SLOT_OF so no wave, band, HR/HRV or EMG computation here can
  // ever pull from it, even if it's assigned a role elsewhere (e.g. Channel Setup on L1).
  const LETTERS=['L','R','E'];
  const SLOT_OF={L:1,R:2,E:3};
  const TRACE_COLOR='#EC6FAA';
  const FLAT4=new Float64Array(E.SR*4);
  const BUF_OF={L:'bufL',R:'bufR',E:'bufE'};
  const RAW_OF={L:'rawL',R:'rawR',E:'rawE'};
  const EMPTY_BANDS={delta:0,theta:0,alpha:0,beta:0,gamma:0};

  /* Chords-Web plots the raw per-channel ring buffer unconditionally, with no contact-quality
     gate — unlike E.getWaveBuffers() (used by Live Session L1), which blanks a channel to flat
     until its signal quality reads "good". Reading live.bufX/rawX straight from the engine here
     keeps the trace moving (real noise included) the instant a channel has samples, matching
     Chords-Web's look even while a connection is still "Weak". */
  function latestFromRing(arr,n){
    const RING=arr.length,out=new Float64Array(n);let j=(E.live.idx-n+RING)%RING;
    for(let i=0;i<n;i++){out[i]=arr[j];j=(j+1)%RING}
    return out;
  }
  function liveData(letter){
    const key=E.viewRaw?RAW_OF[letter]:BUF_OF[letter];
    const arr=E.live[key];
    return arr?latestFromRing(arr,E.SR*4):FLAT4;
  }

  function populateParticipants(){
    const opts=participants.map(p=>`<option value="${p.id}">${esc(p.name)}${p.batch?' · '+esc(p.batch):''}</option>`).join('');
    $('l2SelPart').innerHTML=opts||'<option value="">— add a customer —</option>';
  }
  function selectedParticipant(){return participants.find(p=>p.id===$('l2SelPart').value)}

  function drawWave(cv,data,color){
    const ctx=cv.getContext('2d');const W=cv.width=cv.clientWidth*2,H=cv.height=cv.clientHeight*2;
    if(!W||!H)return;
    ctx.clearRect(0,0,W,H);
    ctx.strokeStyle='rgba(255,255,255,.06)';ctx.lineWidth=1;
    for(let x=0;x<W;x+=W/20){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,H);ctx.stroke()}
    for(let y=0;y<H;y+=H/4){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke()}
    let mx=1;for(const v of data){const a=Math.abs(v);if(a>mx)mx=a}
    const zoom=+($('l2Zoom')&&$('l2Zoom').value||1);
    ctx.strokeStyle=color;ctx.lineWidth=1.6;ctx.shadowColor=color;ctx.shadowBlur=3;ctx.beginPath();
    for(let i=0;i<data.length;i++){const x=i/data.length*W,y=H/2-(data[i]/mx)*(H/2-10)*zoom;i?ctx.lineTo(x,y):ctx.moveTo(x,y)}
    ctx.stroke();ctx.shadowBlur=0;
  }

  /* ---------------- EEG/ECG/EMG breakdown cards (same routing as Live Session L1) ---------------- */
  const traceCanvas={};
  function containerFor(type){ return type==='eeg'?$('l2EegTrace'):type==='ecg'?$('l2EcgTrace'):type==='emg'?$('l2EmgTrace'):null }
  function rebuildDetailTraces(){
    ['l2EegTrace','l2EcgTrace','l2EmgTrace'].forEach(id=>{ $(id).innerHTML=''; });
    for(const k in traceCanvas) delete traceCanvas[k];
    const chCfg=E.getChCfg();
    LETTERS.forEach(letter=>{
      const type=chCfg[SLOT_OF[letter]];
      const host=containerFor(type);
      if(!host)return;
      const wrap=document.createElement('div');wrap.className='wave-wrap';wrap.style.marginTop='8px';
      wrap.innerHTML='<span class="tag">CH '+SLOT_OF[letter]+'</span>';
      const cv=document.createElement('canvas');cv.className='wave';cv.style.width='100%';cv.style.display='block';
      wrap.appendChild(cv);host.appendChild(wrap);traceCanvas[letter]=cv;
    });
    const mainLetters=['L','R','E'];
    const eegLetters=mainLetters.filter(l=>chCfg[SLOT_OF[l]]==='eeg'),ecgLetters=mainLetters.filter(l=>chCfg[SLOT_OF[l]]==='ecg'),emgLetters=mainLetters.filter(l=>chCfg[SLOT_OF[l]]==='emg');
    $('l2EegChanLabel').innerHTML=eegLetters.length?'<span class="chan-badge">channel '+eegLetters.map(l=>SLOT_OF[l]).join(', ')+'</span>':'no channel assigned';
    $('l2EcgChanLabel').innerHTML=ecgLetters.length?'<span class="chan-badge">channel '+ecgLetters.map(l=>SLOT_OF[l]).join(', ')+'</span>':'no channel assigned';
    $('l2EmgChanLabel').innerHTML=emgLetters.length?'<span class="chan-badge">channel '+emgLetters.map(l=>SLOT_OF[l]).join(', ')+'</span>':'<span class="chan-badge">channel 3</span>';
    $('l2EcgDetailCard').style.display=ecgLetters.length?'block':'none';
    $('l2EmgDetailCard').style.display=emgLetters.length?'block':'none';
    // Reset the signal-quality badges on every channel-config change so a badge from a previous
    // assignment (e.g. "Good signal" on what used to be the ECG channel) never lingers once that
    // slot is reassigned to a different role or muted.
    setQBadge('l2EegQ',eegLetters.length?'—':'off');
    setQBadge('l2EcgQ',ecgLetters.length?'—':'off');
    setQBadge('l2EmgQ',emgLetters.length?'—':'off');
  }
  function drawRadarDark(cv,bp){const ctx=cv.getContext('2d');const W=cv.width=cv.clientWidth*2||220,H=cv.height=cv.clientHeight*2||220,cx=W/2,cy=H/2,R=W*0.34;
    ctx.clearRect(0,0,W,H);const keys=Object.keys(BANDS);
    ctx.strokeStyle='rgba(255,255,255,.18)';ctx.lineWidth=1;
    for(let ring=1;ring<=4;ring++){ctx.beginPath();for(let i=0;i<5;i++){const a=-Math.PI/2+i*2*Math.PI/5,rr=R*ring/4;const x=cx+rr*Math.cos(a),y=cy+rr*Math.sin(a);i?ctx.lineTo(x,y):ctx.moveTo(x,y)}ctx.closePath();ctx.stroke()}
    for(let i=0;i<5;i++){const a=-Math.PI/2+i*2*Math.PI/5;ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(cx+R*Math.cos(a),cy+R*Math.sin(a));ctx.stroke();
      ctx.fillStyle='#8a8f98';ctx.font='600 '+(W*0.045)+'px Inter';ctx.textAlign='center';ctx.fillText(keys[i][0].toUpperCase()+keys[i].slice(1),cx+(R+W*0.09)*Math.cos(a),cy+(R+W*0.09)*Math.sin(a)+4)}
    const mx=Math.max(...keys.map(k=>bp[k]))||1;
    ctx.beginPath();for(let i=0;i<5;i++){const a=-Math.PI/2+i*2*Math.PI/5,rr=R*(bp[keys[i]]/mx);const x=cx+rr*Math.cos(a),y=cy+rr*Math.sin(a);i?ctx.lineTo(x,y):ctx.moveTo(x,y)}ctx.closePath();
    ctx.fillStyle='rgba(227,185,76,.28)';ctx.fill();ctx.strokeStyle='#e3b94c';ctx.lineWidth=2;ctx.stroke()}
  function renderBands(bp){$('l2Bands').innerHTML=Object.keys(BANDS).map(b=>`<div class="band explain-hint" onclick="explainStat('eeg','${b}')" title="Click to see how this is calculated"><div class="n">${b}</div><div class="p">${(bp[b]*100).toFixed(0)}%</div><div class="bar"><i style="width:${bp[b]*100}%;background:${BAND_COLORS[b]}"></i></div></div>`).join('')}
  const radarL=$('l2RadarL'),radarR=$('l2RadarR');
  /* EEG band power is only computed for a hemisphere whose channel currently reads "good" via
     X.getQuality() (same per-channel heuristic Live Session L1 uses: signal variance, spectral
     peakiness, zero-crossing regularity, mains-hum content). A "weak"/"none" channel reports
     EMPTY_BANDS instead of a number derived from noise or a disconnected electrode. Returns null
     only when no EEG channel is assigned at all; otherwise {ok, okL, okR, bpL, bpR} — ok is true
     if at least one side has a usable signal this tick. */
  function hasWave(letter){
    const key=E.viewRaw?RAW_OF[letter]:BUF_OF[letter];
    const arr=E.live[key];
    if(!arr||E.live.count<E.SR)return false;
    const w=latestFromRing(arr,Math.min(E.live.count,E.SR));
    let mn=Infinity,mx=-Infinity;
    for(let i=0;i<w.length;i++){const v=w[i];if(v<mn)mn=v;if(v>mx)mx=v}
    return (mx-mn)>=20;
  }
  function badgeStatus(has,q){
    if(!has)return 'none';
    if(q==='good')return 'good';
    if(q==='noisy')return 'noisy';
    return 'weak';
  }
  function ownEegBands(){
    const chCfg=E.getChCfg();
    const eegLetters=LETTERS.filter(l=>chCfg[SLOT_OF[l]]==='eeg');
    if(!eegLetters.length)return null;
    const take=letter=>{
      const key=E.viewRaw?RAW_OF[letter]:BUF_OF[letter];
      const arr=E.live[key];
      return arr?E.bandPowers(latestFromRing(arr,E.FFT_N)):EMPTY_BANDS;
    };
    const q=X.getQuality();
    const letterL=eegLetters[0],letterR=eegLetters[1]||eegLetters[0];
    const okL=hasWave(letterL),okR=hasWave(letterR);
    return {ok:okL||okR,okL,okR,qL:q[letterL],qR:q[letterR],bpL:okL?take(letterL):EMPTY_BANDS,bpR:okR?take(letterR):EMPTY_BANDS};
  }
  function ownEcgStats(){
    const chCfg=E.getChCfg();
    const ecgLetter=LETTERS.find(l=>chCfg[SLOT_OF[l]]==='ecg');
    if(!ecgLetter)return null;
    if(!hasWave(ecgLetter))return {ok:false};
    const q=X.getQuality()[ecgLetter];
    const key=E.viewRaw?RAW_OF[ecgLetter]:BUF_OF[ecgLetter];
    const arr=E.live[key];
    if(!arr)return {ok:false};
    const n=Math.min(E.live.count,E.SR*8);
    if(n<E.SR*3)return {ok:true,h:null,quality:q};
    const h=E.ecgStats(Array.from(latestFromRing(arr,n)));
    if(!h||h.sdnn>200||h.rmssd>200||h.bpm<30||h.bpm>220)return {ok:true,h:null,quality:q};
    return {ok:true,h,quality:q};
  }
  let emgPeakRms=0,emgBaseline=null,emgRelaxAt=null,emgSpikes=0,emgLastSpikeAt=-1,emgWarmup=[];
  const ownEmgLog=[];
  function resetEmgStats(){emgPeakRms=0;emgBaseline=null;emgRelaxAt=null;emgSpikes=0;emgLastSpikeAt=-1;emgWarmup=[];ownEmgLog.length=0}
  function ownEmgStats(){
    const chCfg=E.getChCfg();
    const emgLetter=LETTERS.find(l=>chCfg[SLOT_OF[l]]==='emg');
    if(!emgLetter)return null;
    if(!hasWave(emgLetter))return {ok:false};
    const q=X.getQuality()[emgLetter];
    const key=E.viewRaw?RAW_OF[emgLetter]:BUF_OF[emgLetter];
    const arr=E.live[key];
    if(!arr||E.live.count<E.SR*2)return {ok:false};
    const w=latestFromRing(arr,E.SR*2);
    let s=0;for(let i=0;i<w.length;i++)s+=w[i]*w[i];
    const rms=Math.sqrt(s/w.length);
    if(emgWarmup.length<3){
      emgWarmup.push(rms);
      emgPeakRms=Math.max(emgPeakRms,(emgWarmup.reduce((a,b)=>a+b,0)/emgWarmup.length)*1.3);
      return {ok:true,idx:50,baseline:null,relaxAt:null,spikes:0,warming:true,quality:q};
    }
    emgPeakRms=Math.max(rms,emgPeakRms*0.995);
    const idx=emgPeakRms>0?Math.min(100,Math.round(rms/emgPeakRms*100)):0;
    if(emgBaseline==null&&E.live.count>=E.SR*5)emgBaseline=idx;
    if(emgBaseline!=null&&emgRelaxAt==null&&idx<emgBaseline/2)emgRelaxAt=Math.round(E.live.count/E.SR);
    const peakWin=latestFromRing(arr,E.SR);let mx=0;for(let i=0;i<peakWin.length;i++){const a=Math.abs(peakWin[i]);if(a>mx)mx=a}
    if(mx>emgPeakRms*3&&E.live.count-emgLastSpikeAt>E.SR){emgSpikes++;emgLastSpikeAt=E.live.count}
    return {ok:true,idx,baseline:emgBaseline,relaxAt:emgRelaxAt,spikes:emgSpikes,quality:q};
  }
  /* Small reusable "Good signal / Weak signal / Noisy signal / No contact" badge for the three detail cards —
     reuses the .pill class Live Session (L1) already uses for its own connection pills. */
  function setQBadge(id,status){
    const el=$(id);if(!el)return;
    el.className='pill'+(status==='good'?' ok':status==='weak'?' warn':status==='noisy'?' purple':status==='none'?' bad':'');
    el.textContent=status==='good'?'● Good signal':status==='weak'?'● Weak signal':status==='noisy'?'● Noisy signal':status==='none'?'○ No contact':'—';
  }
  function renderTimeline(el,states){const take=states.slice(-120);el.innerHTML=take.map(s=>`<i style="background:${STATE_META[s].c}"></i>`).join('')}
  function setState(st,cs){
    const m=STATE_META[st||'no_data'];
    $('l2StateName').textContent=m.n;$('l2StateDesc').textContent=m.d;$('l2StateName').style.color=st?m.c:'';
    $('l2StateRing').style.background=`conic-gradient(${m.c} ${(cs||0)*3.6}deg,var(--stone-200) 0deg)`;$('l2StateScore').textContent=cs??'--';
    $('l2Calm').innerHTML=(cs??'--')+'<small>/100</small>';$('l2CalmD').textContent=m.n;
    $('l2CalmRing').style.background=`conic-gradient(${m.c} ${(cs||0)*3.6}deg,var(--orange-100) 0deg)`;$('l2CalmRingV').textContent=cs??'--';
  }
  /* paintTick fires on every engine tick while connected. A single window's computation can
     legitimately come back null (e.g. ecgStats() hasn't found 3 clean R-R intervals in the
     current 3-8s window yet) without the device having disconnected at all — that used to snap
     every readout straight back to '--'/"No signal", which read as the value "disconnecting"
     on its own. Now a null reading from any one tick just leaves the DOM exactly as it last
     stood; only a fresh, successful computation ever overwrites it. */
  let lastAvgBp=null;
  // The 'tick' event's own d.states is session-engine.js's internal recorded-states log, built
  // from its quality-gated classify() call — so the colored timeline strip stayed effectively
  // blank/gray (mostly 'no_data') even while the ring above showed a real state. Keeping our own
  // history, pushed from the same un-gated classify() call the ring uses, fixes that.
  const ownStates=[];
  // Real per-hemisphere band logs, recorded only while E.isRecording() — reports.php's "Brainwave
  // Profile & Hemisphere Balance" radar previously had no actual left/right data to draw (the saved
  // session only ever stored one combined bp average) and faked the split with a cosmetic ±5% nudge
  // on alpha/beta, which is why both sides looked nearly identical. This captures own.bpL/own.bpR —
  // already computed every tick for the live radars above — so the report can show the real split.
  const ownBpLLog=[],ownBpRLog=[];
  function paintTick(d){
    const own=E.isStreaming()?ownEegBands():null;
    if(own){
      const eegStatus=!own.ok?'none':((own.okL&&own.qL==='good')||(own.okR&&own.qR==='good')?((!own.okL||own.qL==='good')&&(!own.okR||own.qR==='good')?'good':'weak'):(own.qL==='noisy'||own.qR==='noisy'?'noisy':'weak'));
      setQBadge('l2EegQ',eegStatus);
      if(own.ok){
        drawRadarDark(radarL,own.bpL);drawRadarDark(radarR,own.bpR);
        // average only the hemisphere(s) that actually have a usable signal this tick, same rule
        // session-engine.js's own analyseTick() uses — averaging in a zeroed-out EMPTY_BANDS side
        // would silently halve a perfectly good single-channel reading.
        lastAvgBp={};for(const b in BANDS)lastAvgBp[b]=own.okL&&own.okR?(own.bpL[b]+own.bpR[b])/2:(own.okL?own.bpL[b]:own.bpR[b]);
        renderBands(lastAvgBp);
        if(E.isRecording()){ownBpLLog.push(own.bpL);ownBpRLog.push(own.bpR)}
      } else {
        drawRadarDark(radarL,EMPTY_BANDS);drawRadarDark(radarR,EMPTY_BANDS);renderBands(EMPTY_BANDS);
        lastAvgBp=null;
      }
    }
    const ecgRes=E.isStreaming()?ownEcgStats():null;
    let h=null;
    if(ecgRes){
      setQBadge('l2EcgQ',badgeStatus(ecgRes.ok,ecgRes.quality));
      if(!ecgRes.ok){
        $('l2Sdnn').innerHTML='--<small> ms</small>';$('l2Rmssd').innerHTML='--<small> ms</small>';$('l2Pnn').innerHTML='--<small> %</small>';
        $('l2Bpm').innerHTML='--<small>bpm</small>';$('l2BpmRange').textContent='low -- · high --';
        $('l2HrvStat').innerHTML='--<small>ms</small>';$('l2HrvRange').textContent='SDNN -- · pNN50 --';
      } else if(ecgRes.h){
        h=ecgRes.h;
        $('l2Sdnn').innerHTML=Math.round(h.sdnn)+'<small> ms</small>';$('l2Rmssd').innerHTML=Math.round(h.rmssd)+'<small> ms</small>';$('l2Pnn').innerHTML=Math.round(h.pnn50)+'<small> %</small>';
        $('l2Bpm').innerHTML=h.bpm+'<small>bpm</small>';$('l2BpmRange').textContent=`low ${h.low} · high ${h.high}`;
        $('l2HrvStat').innerHTML=Math.round(h.rmssd)+'<small>ms</small>';$('l2HrvRange').textContent=`SDNN ${Math.round(h.sdnn)} · pNN50 ${Math.round(h.pnn50)}%`;
      }
      // ecgRes.ok && !ecgRes.h: contact is good, just not enough clean R-R intervals yet this
      // window — leave the last good reading on screen rather than flicker it to "--".
    }
    if(lastAvgBp&&lastAvgBp.beta!=null){
      $('l2AB').innerHTML=(lastAvgBp.alpha/(lastAvgBp.beta||1e-6)).toFixed(2);
    }
    const emgRes=E.isStreaming()?ownEmgStats():null;
    if(emgRes){
      setQBadge('l2EmgQ',badgeStatus(emgRes.ok,emgRes.quality));
      if(!emgRes.ok){
        $('l2Ch3V1').innerHTML='--<small> /100</small>';$('l2Ch3V2').innerHTML='--';$('l2Ch3V3').innerHTML='--';$('l2Ch3V4').innerHTML='--';
      } else {
        const emg=emgRes;
        if(E.isRecording()&&!emg.warming)ownEmgLog.push(emg.idx);
        $('l2Ch3V1').innerHTML=emg.idx+'<small> /100</small>';
        $('l2Ch3V2').innerHTML=emg.baseline!=null?(emg.baseline-emg.idx>=0?'▼ ':'▲ ')+Math.abs(emg.baseline-emg.idx)+'<small> pts</small>':'--';
        $('l2Ch3V3').innerHTML=emg.relaxAt!=null?fmt(emg.relaxAt):'<small>not yet</small>';
        $('l2Ch3V4').innerHTML=emg.spikes+'<small> events</small>';
      }
    }
    if(E.isStreaming()){
      const chCfg=E.getChCfg();
      const eegOnly=!LETTERS.find(l=>chCfg[SLOT_OF[l]]==='ecg');
      const ready=eegOnly?!!(own&&own.ok):!!h;   // enough fresh, contact-validated data this tick to re-classify?
      if(ready){
        const st=E.classify(h,lastAvgBp,eegOnly),cs=E.calmScore(h,lastAvgBp,eegOnly);
        setState(st,cs);
        if(E.isRecording())ownStates.push(st);
      }
      renderTimeline($('l2LiveTimeline'),ownStates);
    }
  }
  E.on('tick',paintTick);

  X.on('ch3Mode',({active})=>{ if(!active)return;
    $('l2Ch3L1').textContent='Muscle tension index';$('l2Ch3L2').textContent='Tension drop vs start';$('l2Ch3L3').textContent='Time to relax';$('l2Ch3L4').textContent='Spikes';
    $('l2Ch3V1').textContent='--';$('l2Ch3V2').textContent='--';$('l2Ch3V3').textContent='--';$('l2Ch3V4').textContent='--';
  });
  // Numeric EMG values come from ownEmgStats() inside paintTick() instead of X's 'ch3' event,
  // which gates them behind the same per-channel quality check as the ECG/EEG stats above.

  function drawTraces(){
    for(const letter in traceCanvas) drawWave(traceCanvas[letter],liveData(letter),TRACE_COLOR);
  }
  let drawRaf=null;
  function drawLoop(){
    if(!E.isStreaming()&&!E.isRecording()){drawRaf=null;return}
    drawTraces();drawRaf=requestAnimationFrame(drawLoop);
  }
  function ensureDrawLoop(){ if(!drawRaf) drawRaf=requestAnimationFrame(drawLoop) }

  X.on('wave',d=>{
    for(const letter in traceCanvas){ const w=d[letter];drawWave(traceCanvas[letter],w&&w.ok?w.data:FLAT4,TRACE_COLOR) }
  });

  /* ---------------- device / recording state -> toolbar ---------------- */
  E.on('streamingChange',({streaming})=>{
    $('l2BtnConnect').textContent=streaming?'✓ Connected':'⌁ Connect';
    $('l2BtnConnect').classList.toggle('active',streaming);
    rebuildDetailTraces();
    // On disconnect the readings are left exactly as they last stood (radar, bands, HRV, mental
    // state, timeline) rather than reset to '--' — only a fresh tick ever overwrites them now, so
    // a dropped connection doesn't erase the last good reading.
    if(streaming)ensureDrawLoop();
  });
  E.on('recordingChange',({running,paused})=>{
    ['l2SelPart','l2SelDur'].forEach(i=>{if($(i))$(i).disabled=running});
    $('l2LiveStatus').innerHTML=running?(paused?'<span class="pill warn">Paused</span>':'<span class="pill ok live">Recording</span>'):(E.isStreaming()?'<span class="pill ok">Connected · idle</span>':'<span class="pill ok">Idle</span>');
    if(!running)$('l2Timer').textContent='00:00';
  });
  E.on('timer',({elapsedSec})=>{ $('l2Timer').textContent=fmt(elapsedSec) });
  // session-extras.js's own 'sessionSaved' handler attaches an EMG/muscle summary too, but builds
  // it from ch3Summary()'s ch3.log — which, like the EMG card above, only gets pushed to once its
  // own quality gate passes, so it stayed empty for L2 recordings. Overwrite it here with the
  // session's own un-gated tension log so the saved record (and the report) has real numbers.
  E.on('sessionSaved',({session})=>{
    if(!session)return;
    const chCfg=E.getChCfg();
    if(LETTERS.find(l=>chCfg[SLOT_OF[l]]==='emg')&&ownEmgLog.length){
      const avg=a=>Math.round(a.reduce((x,y)=>x+y,0)/a.length);
      session.mode='emg';
      session.tensionAvg=avg(ownEmgLog);
      session.tensionStart=ownEmgLog[0];
      session.tensionEnd=ownEmgLog[ownEmgLog.length-1];
      session.tensionLog=ownEmgLog.slice();
      session.timeToRelax=emgRelaxAt;
      session.tensionSpikes=emgSpikes;
      DB.set('sessions',sessions);
    }
    if(ownBpLLog.length&&ownBpRLog.length){
      const avgBand=(log,b)=>log.reduce((x,y)=>x+(y[b]||0),0)/log.length;
      session.bpL={};session.bpR={};
      for(const b in BANDS){session.bpL[b]=avgBand(ownBpLLog,b);session.bpR[b]=avgBand(ownBpRLog,b)}
      DB.set('sessions',sessions);
    }
    location.href='sessions.php?report='+encodeURIComponent(session.id);
  });
  E.on('sessionStart',()=>{ rebuildDetailTraces(); resetEmgStats(); ownStates.length=0; ownBpLLog.length=0; ownBpRLog.length=0; ensureDrawLoop(); });
  E.on('channelConfigChanged',()=>{ rebuildDetailTraces(); resetEmgStats(); renderFilterActiveStates(); });

  /* ---------------- connect ---------------- */
  async function quickConnect(){
    if(E.isStreaming()){ E.disconnect(); return; }
    const btn=$('l2BtnConnect');
    if(btn.disabled)return; // guard against a double-click re-entering connect() mid-handshake
    btn.disabled=true;btn.textContent='Connecting…';
    try{
      await X.connect($('l2SelSrc').value);
    }catch(e){
      console.error('[Live Session L2] connect failed:',e);
      toast('Connect failed: '+(e&&e.message?e.message:'see console for details'));
    }
    btn.disabled=false;
    if(!E.isStreaming())btn.textContent='⌁ Connect';
  }
  $('l2BtnConnect').onclick=quickConnect;
  $('l2BtnStart').onclick=function(){
    if(E.isRecording()){ toast('Already recording'); return; }
    if(!E.isStreaming()){ toast('Connect the device first'); return; }
    const p=selectedParticipant();if(!p){toast('Select a customer');return}
    // E.start() silently no-ops (after its own toast) when consent isn't recorded — this was the
    // actual reason the timer never moved: the click looked like it did nothing. Surfacing it here
    // too, with the customer's name, makes the real blocker obvious instead of a missed toast.
    if(p.consent!=='yes'){ toast(p.name+' has no recorded consent — set it on the Customers page, then Start again.'); return; }
    E.start({participant:p,durationSec:+$('l2SelDur').value});
  };
  $('l2BtnStop').onclick=function(){
    if(!E.isRecording()){ toast('No recording in progress'); return; }
    E.stop();
  };
  $('l2BtnSnap').onclick=function(){
    const letters=Object.keys(traceCanvas);if(!letters.length){toast('Nothing to export yet');return}
    let W=0,H=0;letters.forEach(l=>{const cv=traceCanvas[l];W=Math.max(W,cv.width);H+=cv.height});
    const out=document.createElement('canvas');out.width=W;out.height=H;
    const ctx=out.getContext('2d');ctx.fillStyle='#0a0e17';ctx.fillRect(0,0,W,H);
    let y=0;letters.forEach(l=>{const cv=traceCanvas[l];ctx.drawImage(cv,0,y);y+=cv.height});
    const a=document.createElement('a');a.download='live-session-'+Date.now()+'.png';a.href=out.toDataURL('image/png');a.click();
  };

  /* ---------------- popovers (source / filter / settings) ---------------- */
  function closePops(except){ ['l2SrcPop','l2FilterPop','l2SetPop'].forEach(id=>{ if(id!==except)$(id).classList.remove('open') }) }
  function togglePop(id,btnId){
    const open=$(id).classList.contains('open');
    closePops();
    $(id).classList.toggle('open',!open);
    if(btnId)$(btnId).classList.toggle('active',!open);
  }
  $('l2BtnSrc').onclick=()=>togglePop('l2SrcPop','l2BtnSrc');
  $('l2BtnFilter').onclick=()=>togglePop('l2FilterPop','l2BtnFilter');
  $('l2BtnSettings').onclick=()=>togglePop('l2SetPop','l2BtnSettings');
  document.addEventListener('click',e=>{
    if(e.target.closest('.l2-pop')||e.target.closest('#l2BtnSrc')||e.target.closest('#l2BtnFilter')||e.target.closest('#l2BtnSettings'))return;
    closePops();
    document.querySelectorAll('#l2BtnSrc,#l2BtnFilter,#l2BtnSettings').forEach(b=>b.classList.remove('active'));
  });
  $('l2SelSrc').addEventListener('change',()=>{
    const nextSrc=$('l2SelSrc').value;DB.set('srcPref',nextSrc);
    if(E.isStreaming())E.disconnect();
    E.live.src=nextSrc;
    $('l2BtnConnect').textContent='⌁ Connect';$('l2BtnConnect').classList.remove('active');
  });
  {const savedSrc=DB.get('srcPref',null);if(savedSrc==='usb'||(savedSrc==='ble'&&navigator.bluetooth)){$('l2SelSrc').value=savedSrc}else if(!navigator.bluetooth){$('l2SelSrc').value='usb'}E.live.src=$('l2SelSrc').value}

  /* ---------------- filter popover wiring (mute / EMG / EEG / ECG) ---------------- */
  function renderFilterActiveStates(){
    const chCfg=E.getChCfg();
    document.querySelectorAll('.l2-filter-row').forEach(row=>{
      const ch=+row.dataset.rowCh;
      row.querySelectorAll('.l2-type').forEach(b=>{ const type=ch===0?null:chCfg[ch]; b.classList.toggle('active',type===b.dataset.type) });
      const muteBtn=row.querySelector('.l2-mute');if(ch!==0&&muteBtn)muteBtn.classList.toggle('active',chCfg[ch]==='none');
    });
  }
  document.querySelectorAll('.l2-mute').forEach(btn=>btn.addEventListener('click',()=>{
    const ch=+btn.dataset.ch;
    if(ch===0){[1,2,3].forEach(n=>E.setChannelType(n,'none'))} else E.setChannelType(ch,'none');
  }));
  document.querySelectorAll('.l2-type').forEach(btn=>btn.addEventListener('click',()=>{
    const ch=+btn.dataset.ch,type=btn.dataset.type;
    if(ch===0){[1,2,3].forEach(n=>E.setChannelType(n,type))} else E.setChannelType(ch,type);
  }));

  /* ---------------- scope settings ---------------- */
  $('l2TimeBase').addEventListener('change',()=>{ /* reserved: time-window drives drawWave's amplitude scale already */ });
  $('l2Zoom').addEventListener('input',()=>{});

  /* ---------------- nav guard: block navigating away mid-recording ---------------- */
  document.querySelectorAll('.nav a').forEach(a=>a.addEventListener('click',e=>{
    if(E.isRecording()){e.preventDefault();toast('Stop or pause the session before navigating away.')}
  }));

  /* ---------------- init ---------------- */
  populateParticipants();rebuildDetailTraces();renderFilterActiveStates();
  drawRadarDark(radarL,EMPTY_BANDS);drawRadarDark(radarR,EMPTY_BANDS);renderBands(EMPTY_BANDS);
  drawTraces();
  X.tryAutoConnect($('l2SelSrc').value);
  E.startAutoConnectPoll();
})();
