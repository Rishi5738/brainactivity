/* =====================================================================
   explainStat() — shared "Click to see how this is calculated" popup used
   by every stat/band card's explain-hint across all three Live Session
   pages (session.php, session2.php, session.php) and their modals/explain.php
   modal markup. Previously only defined inside session.js, so session2.php
   and session.php — which don't load session.js — had every explain-hint
   silently fail (window.explainStat undefined) when clicked. Pulled out
   here so all three pages share one definition instead of duplicating it.
   ===================================================================== */
function beatPath(x,baseY){return `M${x-34},${baseY} Q${x-24},${baseY-10} ${x-16},${baseY} L${x-9},${baseY} L${x-5},${baseY+10} L${x},${baseY-66} L${x+4},${baseY+18} L${x+9},${baseY} L${x+18},${baseY} Q${x+26},${baseY-15} ${x+34},${baseY}`}
function ecgIntervalSvg(rr){
  if(!rr||rr.length<2)return '';
  const gaps=rr.slice(-4);const n=gaps.length,spacing=170,padX=50;
  const width=padX*2+spacing*n,height=210,baseY=150,arrowY=52;
  const xs=[];for(let i=0;i<=n;i++)xs.push(padX+i*spacing);
  let beats='';for(const x of xs)beats+=`<path d="${beatPath(x,baseY)}" stroke="#dc2626" stroke-width="2.5" fill="none" stroke-linejoin="round" stroke-linecap="round"/>`;
  let arrows='';for(let i=0;i<n;i++){const x1=xs[i]+36,x2=xs[i+1]-36,mid=(x1+x2)/2,ms=gaps[i],bpm=Math.round(60000/ms);
    arrows+=`<line x1="${x1}" y1="${arrowY}" x2="${x2}" y2="${arrowY}" stroke="#1c1917" stroke-width="1.6" marker-start="url(#rrArrow)" marker-end="url(#rrArrow)"/>
      <text x="${mid}" y="${arrowY-12}" text-anchor="middle" font-size="15" font-weight="700" fill="#1c1917">${ms} ms</text>
      <text x="${mid}" y="${arrowY+24}" text-anchor="middle" font-size="12.5" fill="#57534e">${bpm} BPM</text>
      <text x="${xs[i]}" y="${baseY-78}" text-anchor="middle" font-size="11" font-weight="700" fill="#991b1b">R</text>`}
  arrows+=`<text x="${xs[n]}" y="${baseY-78}" text-anchor="middle" font-size="11" font-weight="700" fill="#991b1b">R</text>`;
  const totalS=(gaps.reduce((a,b)=>a+b,0)/1000).toFixed(1);
  return `<svg viewBox="0 0 ${width} ${height}" style="width:100%;height:auto;margin:8px 0" xmlns="http://www.w3.org/2000/svg">
    <defs><marker id="rrArrow" markerWidth="7" markerHeight="7" refX="3.5" refY="3.5" orient="auto"><path d="M0,0 L7,3.5 L0,7 Z" fill="#1c1917"/></marker></defs>
    <rect width="100%" height="100%" fill="#fff" rx="8"/>
    ${arrows}${beats}
    <text x="${width/2}" y="${height-10}" text-anchor="middle" font-size="11" fill="#a8a29e">${totalS} s of heartbeat data</text>
  </svg>`}
window.explainStat=function(type,sub){
  const E=SessionEngine,X=SessionExtras;
  const snap=E.getLiveSnapshot();
  let title='How this is calculated',body='';
  if(type==='conn'){
    title='Connection & Signal Quality';
    const dbg=X.getQualityDebug()||{};
    const q=X.getQuality()||{L:'—',R:'—',E:'—',X:'—'};
    const lbl=s=>s==='good'?'Good contact':s==='weak'?'Weak':s==='noisy'?'Noisy signal':s==='none'?'No contact':'—';
    const row=(letter,label)=>{const d=dbg[letter]||{};
      return `<tr><td>${label}</td><td>${lbl(q[letter])}</td><td>${d.sd??'—'}</td><td>${d.bandRatio??'—'}</td><td>${d.peakRatio??'—'}</td><td>${d.cv??'—'}</td><td>${d.ecv??'—'}</td><td>${d.mainsFrac??'—'}</td></tr>`};
    const reasonFor=letter=>{
      const d=dbg[letter],state=q[letter];
      if(!d)return 'No reading yet for this channel — wait a second after connecting.';
      if(state==='good')return `Looks like a real, steady contact — nothing wrong here.`;
      if(state==='noisy')return `There's a real, varying signal here — but more than half of its strength is sitting exactly on mains-electricity frequencies (${settings&&settings.notch||50} Hz and its multiples), which is the signature of picked-up electrical interference, not a clean reading. Move away from chargers, monitors or mains cables, or check the electrode/ground contact — there may be a usable signal underneath once the interference clears.`;
      if(d.note==='weak-range')return `The reading is jumping around far too much — like static on an old radio. Usually the electrode/strap is loose, or it's picking up interference. Try pressing it against the skin a bit firmer, or moving away from chargers/other electronics.`;
      if(d.bandRatio===undefined)return `The line is almost completely flat — barely any signal at all. This electrode probably isn't touching the skin. Check the strap/pad and make sure it's actually making contact.`;
      if(d.bandRatio<0.5)return `Most of what's coming through is background buzz, not a real body signal. Usually means the electrode isn't sitting firmly — press it in place or clean the contact point.`;
      if(d.peakRatio>0.65)return `It's picking up one constant buzzing tone (around ${d.peakHz} Hz) instead of a real signal — that's electrical noise, often from mains power or a nearby charger/device. Move away from power cables or other electronics, or check the ground/reference clip.`;
      if(d.cv!=null&&d.cv<0.15)return `The signal is too perfectly steady/repetitive to be coming from a body — real signals wobble a little; this one doesn't. Likely a loose connection or interference rather than real contact.`;
      if(d.ecv!=null&&d.ecv<0.2)return `It's showing a constant hum with no quiet moments, even though muscles should relax between movements. That pattern usually means interference rather than a resting muscle. Check the electrode is seated well and away from other electronics.`;
      return 'Not reading cleanly right now — check the electrode is seated firmly on the skin.';
    };
    const devChipEl=$('devChip');const devChipText=devChipEl?devChipEl.textContent:'';
    const devState=devChipText.includes('Not Connected')?'Not Connected':(devChipText.includes('Weak')?'Weak Connection':'Connected');
    const hasCh4=E.getChCfg()[4]!=='none';
    const activeLetters=hasCh4?['L','R','E','P']:['L','R','E'];
    const anyGood=activeLetters.some(l=>q[l]==='good');
    const CH_NAME={L:'Channel 1',R:'Channel 2',E:'Channel 3',P:'Channel 4'};
    const whyRows=devState!=='Not Connected'&&!anyGood?activeLetters.filter(l=>dbg[l]&&q[l]!=='good').map(l=>`<li><b>${CH_NAME[l]}:</b> ${reasonFor(l)}</li>`).join(''):'';
    body=`<div class="simple"><b>In simple words:</b> the device is turned on and linked up, but none of its electrodes are picking up a clean, real signal yet — like a phone call that's connected but nobody's actually talking. That's why it says "Weak Connection" instead of "Connected".</div>
      <h4>Right now</h4><p><b>${devState}</b></p>
      ${whyRows?`<h4 style="color:#b45309">Why it's weak</h4><ol style="margin:0 0 8px 18px;padding:0">${whyRows}</ol><p style="margin-top:4px"><b>Quick fixes:</b> press the electrodes/strap firmly against the skin, clean the contact points, make sure the headset is actually worn (not just powered on), and move away from chargers, laptops or mains cables that can cause buzzing.</p>`:''}
      <details style="margin-top:10px"><summary style="cursor:pointer;color:var(--stone-500);font-size:12.5px">Technical details (for the curious)</summary>
      <h4>What it checks, every second</h4><p>Each channel's raw signal is tested a few ways. The badge only shows "Connected" once at least one channel passes every test.</p>
      <table><tr><th>Channel</th><th>Result</th><th>Signal spread (sd)</th><th>Filtered/raw ratio</th><th>Peak-freq share</th><th>Zero-crossing CV</th><th>Envelope CV</th><th>Mains-line share</th></tr>
      ${row('L','Channel 1')}${row('R','Channel 2')}${row('E','Channel 3')}${hasCh4?row('P','Channel 4'):''}</table>
      <ol style="margin:8px 0 8px 18px;padding:0">
        <li>Spread (sd) under 20 → <b>No contact</b> — practically a flat line, the usual sign of an unattached electrode.</li>
        <li>sd over 6000, or peak-to-peak over 30000 → <b>Weak</b> — reading is out of a sane range (clipping / garbage).</li>
        <li>Otherwise, filtered vs raw energy ratio, how concentrated the power is at one frequency, and how regular the zero-crossings are, are all checked — a real body signal keeps more energy, spreads across frequencies, and is irregular; floating-electrode noise does the opposite → <b>No contact</b>.</li>
        <li>For an EMG-assigned channel, an "envelope CV" check (quiet moments between contractions, CV ≥ 0.2) replaces most of the above.</li>
        <li>More than half of the channel's total power sitting exactly on mains-frequency lines (50/100/150/200 Hz, or 60/120/180/240 Hz, matching the Settings notch) → <b>Noisy signal</b> — a floating electrode near electrical interference can pass every check above while still mostly being mains hum rather than a real signal.</li>
        <li>Passes every applicable test → <b>Good contact</b>.</li>
      </ol>
      <p style="margin-top:8px">"Contact" only confirms a real varying electrode signal is present — it can't verify correct placement, since the device protocol carries no position data.</p></details>`;
    $('explainTitle').textContent=title;$('explainBody').innerHTML=body;openModal('explainModal');return;
  }
  if(type==='emg'){
    const c=X.getCh3Calc();
    if(sub==='drop'){
      title='EMG — Tension drop vs start';
      if(!c||c.baseline==null){body='<p>No baseline yet — the app needs about 5 seconds of good contact at the start of a session before it can measure a drop. Start a session, wait a few seconds, then click this card again.</p>'}
      else{const drop=c.baseline-c.idx;
        body=`<h4>What it measures</h4><p>How far today's muscle tension index has moved from where it started this session (its "baseline", captured ~5 seconds after Start).</p>
          <div class="formula">Tension drop = Baseline tension index − Current tension index</div>
          <div class="simple"><b>In simple words:</b> we remember the tension reading from the start of the session, then compare it to right now. A positive number (▼) means you've relaxed since you began; a negative number (▲) means tension has gone up.</div>
          <h4>Step by step</h4><ol style="margin:0 0 8px 18px;padding:0">
            <li>Baseline tension index (captured ~5s into the session): <b>${c.baseline}</b></li>
            <li>Current tension index: <b>${c.idx}</b></li>
            <li>${c.baseline} − ${c.idx} = <b>${drop}</b></li></ol>
          <div class="result">Tension drop = ${drop>=0?'▼ ':'▲ '}${Math.abs(drop)} pts ${drop>=0?'(relaxed)':'(more tense)'}</div>`}
    } else if(sub==='relax'){
      title='EMG — Time to relax';
      body=`<h4>What it measures</h4><p>How long into the session it takes for your tension index to drop to at least half of its starting baseline.</p>
        <div class="formula">Time to relax = first moment where Tension index &lt; Baseline ÷ 2</div>
        <p>${c&&c.baseline!=null?`Baseline is ${c.baseline}, watching for the index to drop below ${(c.baseline/2).toFixed(1)}.`:'Still establishing the baseline (first ~5 seconds).'}</p>`;
    } else if(sub==='spikes'){
      title='EMG — Spikes';
      body=`<h4>What it measures</h4><p>Sudden, brief muscle contractions (e.g. a jaw clench or shoulder jerk) — moments where the signal briefly jumps far above typical levels.</p>
        <div class="formula">Spike = a 1-second window whose peak |signal| &gt; 900 (a fixed amplitude threshold), counted at most once per second</div>`;
    } else {
      title='EMG — Muscle tension index';
      if(!c){body='<p>No live EMG reading yet. Assign a channel to EMG in Channel Setup, make good contact, and press Start — then click this card again.</p>'}
      else{const secs=Math.round(c.n/E.SR);const rows=c.sample.map((v,i)=>`<tr><td>${i+1}</td><td>${v}</td><td>${(v*v).toFixed(1)}</td><td>${Math.abs(v).toFixed(2)}</td></tr>`).join('');
        body=`<h4>What it measures</h4><p>The EMG electrode picks up tiny electrical bursts from contracting muscle fibers. The app looks at a rolling ${secs}-second window of the filtered signal and measures how much energy/activity is in it right now.</p>
          <div class="formula">RMS = √( average of x² over the window )<br>MAV = average of |x| over the window</div>
          <h4>Last few samples in the window</h4><table><tr><th>#</th><th>x</th><th>x²</th><th>|x|</th></tr>${rows}</table>
          <h4>Step by step</h4><ol style="margin:0 0 8px 18px;padding:0">
            <li>RMS over the window: √(mean x²) = <b>${c.rms.toFixed(2)}</b></li>
            <li>MAV over the window: mean |x| = <b>${c.mav.toFixed(2)}</b></li>
            <li>Tension index (0–100 UI gauge): min(100, round(RMS ÷ 4)) = <b>${c.idx}</b></li></ol>
          <div class="result">Tension index = ${c.idx}/100${c.baseline!=null?` (baseline ${c.baseline})`:''}</div>`}
    }
    $('explainTitle').textContent=title;$('explainBody').innerHTML=body;openModal('explainModal');return;
  }
  if(!snap){ body='<p>No live or saved reading for the selected customer yet. Connect a device and press Start, or pick a customer with a saved session, then click this card again.</p>'; }
  else {
    const h=snap.h,bp=snap.bp||{alpha:0,beta:1e-6};const ab=bp.alpha/(bp.beta||1e-6);
    const alphaPct=Math.round(bp.alpha*100),betaPct=Math.round(bp.beta*100);
    if(type==='hr'){
      title='Heart Rate (BPM)';
      body=`<h4>What it measures</h4><p>The app finds each heartbeat spike on the ECG line and times the gap to the next one.</p>
        <div class="formula">BPM = 60,000 ÷ average R–R interval (ms)</div>
        ${h.rr&&h.rr.length>1?ecgIntervalSvg(h.rr):''}
        <div class="result">Heart Rate = ${h.bpm} bpm</div>`;
    }
    if(type==='hrv'){
      const part=`<h4>What it measures</h4><p>RMSSD/SDNN/pNN50 all describe how much the gap between heartbeats varies.</p>${h.rr&&h.rr.length>1?ecgIntervalSvg(h.rr):''}`;
      title='HRV — RMSSD / SDNN / pNN50';body=part+`<div class="result">RMSSD = ${Math.round(h.rmssd)} ms · SDNN = ${Math.round(h.sdnn)} ms · pNN50 = ${Math.round(h.pnn50)}%</div>`;
    }
    if(type==='ab'){
      title='Alpha / Beta ratio';
      body=`<h4>What it measures</h4><p>Alpha waves (8–13 Hz) show up when the brain is calm and idling; beta waves (13–30 Hz) when it's alert and thinking.</p>
        <div class="formula">Alpha / Beta = Alpha band power ÷ Beta band power</div>
        <div class="result">Alpha / Beta = ${ab.toFixed(2)} (Alpha ${alphaPct}% · Beta ${betaPct}%)</div>`;
    }
    if(type==='calm'){
      title='Calm Score';
      const hrvFrac=Math.min(1,h.rmssd/80),eegFrac=Math.min(1,ab/2);
      body=`<h4>What it measures</h4><p>One 0–100 number blending heart-rate variability (55%) and the EEG alpha/beta ratio (45%).</p>
        <div class="formula">Calm = round( min(1, RMSSD÷80)×55 + min(1, (Alpha÷Beta)÷2)×45 )</div>
        <div class="result">Calm Score = ${snap.calm}/100</div>`;
    }
    if(type==='ecg'){
      title='ECG — Heart readings';
      body=`<h4>What it measures</h4>${h.rr&&h.rr.length>1?ecgIntervalSvg(h.rr):''}<table><tr><th>BPM</th><th>SDNN</th><th>RMSSD</th><th>pNN50</th></tr><tr><td>${h.bpm}</td><td>${Math.round(h.sdnn)} ms</td><td>${Math.round(h.rmssd)} ms</td><td>${Math.round(h.pnn50)}%</td></tr></table>`;
    }
    if(type==='eeg'){
      const bands=['delta','theta','alpha','beta','gamma'];
      const rows=bands.map(b=>`<tr${b===sub?' style="font-weight:700"':''}><td style="text-transform:capitalize">${b}</td><td>${BANDS[b][0]}–${BANDS[b][1]} Hz</td><td>${Math.round((bp[b]||0)*100)}%</td></tr>`).join('');
      title=sub&&bands.includes(sub)?`EEG — ${sub[0].toUpperCase()+sub.slice(1)} band`:'EEG — Brain bands';
      body=`<table><tr><th>Band</th><th>Frequency</th><th>Share of signal</th></tr>${rows}</table>`;
    }
  }
  $('explainTitle').textContent=title;$('explainBody').innerHTML=body;openModal('explainModal')};
