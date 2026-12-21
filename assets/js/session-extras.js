/* =====================================================================
   SessionExtras — contact-quality checking, the single auxiliary
   channel (EMG tension, assigned via Channel Setup), USB (Web Serial)
   connect, and live/idle replay — split out of app-reports.js so
   session.php and session2.php can each drive it independently instead
   of one hidden copy being mirrored. This file (like SessionEngine)
   never writes to the DOM directly for anything view-specific — it
   emits events; session.js / session2.js paint their own ids.

   DROPPED (confirmed dead code in production, not ported):
   - "All mode" / 4th-channel EOG (ch4): ch4.on is never set true
     anywhere in the original app, so ch4Tick() (which would otherwise
     throw on nonexistent ch4V1/etc DOM ids) never actually ran.
   - EOG on the single auxiliary channel (ch3 'eog' mode): resolveCh3()
     only ever returns 'emg' or 'eeg_ecg' — ch3.mode can never become
     'eog' in the live-recording path. Saved demo/seed sessions that
     already carry blinkLog/eog fields still display fine in Reports —
     this only concerns the LIVE recording path.
   ===================================================================== */
const SessionExtras = (function(){
  const E = SessionEngine;
  const listeners = {};
  function on(evt, cb){ (listeners[evt] = listeners[evt] || []).push(cb); }
  function off(evt, cb){ if(listeners[evt]) listeners[evt] = listeners[evt].filter(f=>f!==cb); }
  function emit(evt, data){ (listeners[evt]||[]).forEach(cb=>{ try{ cb(data) }catch(e){ console.error(e) } }); }

  /* ---------------- signal quality per channel ---------------- */
  const qual={log:[],lastQ:{L:'—',R:'—',E:'—',X:'—',P:'—'}};
  window._qDebug=window._qDebug||{};
  function stdOf(buf){const n=buf.length;let s=0,s2=0;for(let i=0;i<n;i++){s+=buf[i];s2+=buf[i]*buf[i]}return Math.sqrt(Math.max(0,s2/n-(s/n)**2))}
  // A real electrode's raw sample stream sits on a large hardware DC offset (e.g. ~2048 for a
  // 12-bit ADC centered mid-rail). Feeding that straight into an FFT leaks the huge constant into
  // the lowest non-DC bin via window-leakage, which previously swamped spectralPeakRatio's and
  // mainsHarmonicFraction's math and made almost any real (non-flat) signal look like a single
  // dominant tone. Center the buffer on its own mean before either analysis.
  function removeDC(buf){let m=0;for(let i=0;i<buf.length;i++)m+=buf[i];m/=buf.length;
    const out=new Float64Array(buf.length);for(let i=0;i<buf.length;i++)out[i]=buf[i]-m;return out}
  function spectralPeakRatio(centeredBuf){const mags=E.fftMag(centeredBuf);let tot=0,peak=0,peakI=0;
    for(let i=1;i<mags.length;i++){const p=mags[i]*mags[i];tot+=p;if(p>peak){peak=p;peakI=i}}
    return {ratio:tot>0?peak/tot:0,hz:Math.round(peakI*E.SR/E.FFT_N)}}
  function mainsHarmonicFraction(centeredBuf,mainsHz){const mags=E.fftMag(centeredBuf),res=E.SR/E.FFT_N;let tot=0,harm=0;
    for(let i=1;i<mags.length;i++){const p=mags[i]*mags[i];tot+=p;const f=i*res,k=Math.round(f/mainsHz);
      if(k>=1&&Math.abs(f-k*mainsHz)<=res)harm+=p}
    return tot>0?harm/tot:0}
  function crossingCV(buf){const n=buf.length;let m=0;for(let i=0;i<n;i++)m+=buf[i];m/=n;
    const idx=[];for(let i=1;i<n;i++){const a=buf[i-1]-m,b=buf[i]-m;if((a<0&&b>=0)||(a>=0&&b<0))idx.push(i)}
    if(idx.length<8)return null;const gaps=[];for(let i=1;i<idx.length;i++)gaps.push(idx[i]-idx[i-1]);
    const mean=gaps.reduce((a,b)=>a+b,0)/gaps.length,sd=Math.sqrt(gaps.reduce((a,b)=>a+(b-mean)**2,0)/gaps.length);
    return mean>0?sd/mean:null}
  function envelopeCV(buf){const w=25,m=Math.floor(buf.length/w);if(m<6)return null;
    const rms=[];for(let i=0;i<m;i++){let s=0;for(let j=0;j<w;j++){const v=buf[i*w+j];s+=v*v}rms.push(Math.sqrt(s/w))}
    const mean=rms.reduce((a,b)=>a+b,0)/rms.length;if(mean===0)return null;
    const sd=Math.sqrt(rms.reduce((a,b)=>a+(b-mean)**2,0)/rms.length);return sd/mean}
  /* chType is the channel's actual role ('eeg'|'ecg'|'emg'), not just an EMG/not-EMG flag — the
     "looks like a single dominant tone" (peakRatio) and "suspiciously metronomic" (cv) checks
     below only make sense for EEG, where a real brain signal is broadband and a single steady
     tone really does mean stuck/interference. Applying them to ECG was a bug: a heartbeat IS a
     narrowband, periodic signal by nature, so a clean ECG channel was being rejected precisely
     for looking like... a heartbeat. ECG instead relies on bandRatio (pass-band carries the
     energy) and mainsHarmonicFraction (hum) below, same as before. */
  function qualityOf(buf,rawBuf,tag,chType){let mx=-Infinity,mn=Infinity,s=0,s2=0;const n=buf.length;for(let i=0;i<n;i++){const v=buf[i];if(v>mx)mx=v;if(v<mn)mn=v;s+=v;s2+=v*v}const sd=Math.sqrt(Math.max(0,s2/n-(s/n)**2));
    if(sd<20){if(tag)window._qDebug[tag]={sd:Math.round(sd)};return 'none'}
    if(mx-mn>30000||sd>6000){if(tag)window._qDebug[tag]={sd:Math.round(sd),note:'weak-range'};return 'weak'}
    if(rawBuf){const centered=removeDC(rawBuf);
      const rawSd=stdOf(rawBuf),{ratio,hz}=spectralPeakRatio(centered),cv=crossingCV(rawBuf),ecv=chType==='emg'?envelopeCV(centered):null;
      const mainsFrac=mainsHarmonicFraction(centered,(typeof settings!=='undefined'&&settings.notch)||50);
      const bandRatio=rawSd>0?sd/rawSd:1;
      if(tag)window._qDebug[tag]={sd:Math.round(sd),rawSd:Math.round(rawSd),bandRatio:+bandRatio.toFixed(2),peakRatio:+ratio.toFixed(2),peakHz:hz,cv:cv==null?null:+cv.toFixed(2),ecv:ecv==null?null:+ecv.toFixed(2),mainsFrac:+mainsFrac.toFixed(2)};
      // bandRatio ("does the filtered pass-band carry most of the raw variance") and envelopeCV
      // ("does the signal show burst/rest modulation within this ~1s window") both turned out to
      // reject real, visibly-live signals on actual hardware: real electrodes commonly pick up
      // benign out-of-band baseline wander/motion in the raw stream (correctly removed by the
      // filter, which is exactly what a filter is for — not evidence of "no real signal"), and a
      // steadily/tonically contracted muscle has no reason to show burst/rest cycling in any
      // single second. Both are dropped as unreliable; the flat-line, wild-range and mains-hum
      // checks above/below are the ones with a solid physical basis and stay.
      if(chType==='eeg'){
        if(ratio>0.65)return 'none';
        if(cv!=null&&cv<0.15)return 'none';
      }
      if(mainsFrac>0.5)return 'noisy'}
    return 'good'}
  function hasWaveBuf(buf){if(!buf||!buf.length)return false;let mn=Infinity,mx=-Infinity;for(let i=0;i<buf.length;i++){const v=buf[i];if(v<mn)mn=v;if(v>mx)mx=v}return (mx-mn)>=20}
  const waveMap={L:false,R:false,E:false,P:false};
  function qualityGood(letter){ return qual.lastQ[letter]==='good'||!!waveMap[letter] }
  E.setQualityProvider(qualityGood);

  /* A channel that's already reading "good" can dip under the flat-line/range/hum checks for a
     single ~1s window purely from normal amplitude variation (e.g. a muscle easing off between
     contractions) without actually losing contact — that used to flip the badge (and blank the
     readout) straight back to "No Contact" on one bad tick. Require a few consecutive bad ticks
     before downgrading an already-good channel; regaining "good" from anything else still happens
     immediately, so a real disconnect/reconnect still responds without added lag. */
  const Q_BAD_STREAK=3;
  const qHyst={L:{v:null,bad:0},R:{v:null,bad:0},E:{v:null,bad:0},X:{v:null,bad:0},P:{v:null,bad:0}};
  function resetQHyst(){for(const k in qHyst){qHyst[k].v=null;qHyst[k].bad=0}for(const k in waveMap)waveMap[k]=false}
  function debounceQ(letter,verdict){
    const h=qHyst[letter];
    if(verdict==='good'||verdict==='—'){h.bad=0;h.v=verdict;return verdict}
    h.bad++;
    if(h.v==='good'&&h.bad<Q_BAD_STREAK)return 'good';
    h.v=verdict;return verdict;
  }

  function qualityTick(){
    const live=E.live,chCfg=E.chCfg;
    if(!live.running&&!live.streaming)return;if(live.count<E.SR)return;const n=E.SR;
    const bL=E.latest(live.bufL,n),bR=E.latest(live.bufR,n),bE=E.latest(live.bufE,n);
    waveMap.L=hasWaveBuf(bL);waveMap.R=hasWaveBuf(bR);waveMap.E=hasWaveBuf(bE);
    let L=debounceQ('L',qualityOf(bL,E.latest(live.rawL,E.FFT_N),'L',chCfg[1]));
    let R=debounceQ('R',qualityOf(bR,E.latest(live.rawR,E.FFT_N),'R',chCfg[2]));
    let Ec=debounceQ('E',qualityOf(bE,E.latest(live.rawE,E.FFT_N),'E',chCfg[3]));
    let P='—';
    if(chCfg[4]!=='none'){const bP=E.latest(live.bufP,n);waveMap.P=hasWaveBuf(bP);P=debounceQ('P',qualityOf(bP,E.latest(live.rawP,E.FFT_N),'P',chCfg[4]))}else{waveMap.P=false}
    const Rc=live.roles||(live.roles=E.resolveChannels());
    // This re-check runs ecgStats() a second time as a sanity gate: the amplitude/spectral
    // heuristic above can read "good" on a channel whose R-peaks still aren't cleanly detectable.
    // It used to use a FIXED 3-second window — but ecgStats() needs at least 3 full R-R intervals
    // (4 beats) to return anything at all, and 3 seconds is ecgStats()'s own hard minimum input
    // length, so at any normal resting heart rate (60-80bpm, exactly what a calm/meditation
    // session produces) there usually isn't time for a 4th beat to land inside that window. That
    // made this "sanity check" force the ECG channel to 'none' on nearly every tick for a
    // resting heart rate — which is what fed live.hrLog/hrvLog/states/calmLog (and so the saved
    // Session Report) empty, even while the quality badge itself (which doesn't run this
    // re-check) correctly showed "Good Signal". Use the same generous up-to-8-second window
    // analyseTick()'s own HR/HRV computation uses, so this re-check is only ever as strict as the
    // actual calculation it's meant to validate, not stricter.
    if(Rc.ecg&&live.count>=E.SR*5){
      const qByLetter={L,R,E:Ec,P};
      if(qByLetter[Rc.ecg.letter]==='good'&&!E.ecgStats(Array.from(E.latest(Rc.ecg.buf,Math.min(live.count,E.SR*8))))){
        if(Rc.ecg.letter==='L')L='none';else if(Rc.ecg.letter==='R')R='none';else if(Rc.ecg.letter==='E')Ec='none';else P='none';
      }
    }
    const X=ch3.mode!=='eeg_ecg'?debounceQ('X',qualityOf(ch3Latest(n),ch3RawLatest(E.FFT_N),'X','emg')):'—';
    qual.lastQ={L,R,E:Ec,X,P};qual.log.push([L,R,Ec,X,P].map(q=>q==='good'?2:q==='weak'?1:0));
    const anyGood=[L,R,Ec,P].some(q=>q==='good');
    const link=E.getDeviceState();
    if(link.connected||usbOn()){
      E.emit('deviceState',{state:anyGood?true:'weak',name:link.boardName?(link.boardName+' (USB)'):(E._ble.device&&E._ble.device.name)||'NPG Lite',channelCount:link.channelCount});
    }
    emit('quality',{L,R,E:Ec,X,P,sigQSummary:[L,R,Ec,P].every(q=>q==='good'||q==='—')?'Good on all channels':[L,R,Ec,P].some(q=>q==='none')?'No contact on '+['EEG L','EEG R','ECG','CH4'].filter((_,i)=>[L,R,Ec,P][i]==='none').join(', '):'Weak on '+['EEG L','EEG R','ECG','CH4'].filter((_,i)=>[L,R,Ec,P][i]==='weak').join(', ')});
  }

  /* ---------------- single auxiliary channel (EMG tension only — see header note) ---------------- */
  let ch3Calc=null; // {rms,mav,idx,baseline,sample,n} — for the EMG "how is this calculated" popup
  const ch3={mode:'eeg_ecg',slot:null,buf:new Float64Array(E.SR*8),raw:new Float64Array(E.SR*8),idx:0,chain:null,log:[],baseline:null,peakRms:0,warmup:[]};
  const ch3x={relaxAt:null,spikes:0,lastSpike:-1};
  function resolveCh3(){const emgSlot=[1,2,3,4].find(s=>E.chCfg[s]==='emg');if(emgSlot!=null)return {mode:'emg',slot:emgSlot};return {mode:'eeg_ecg',slot:null}}
  function ch3Setup(){const r=resolveCh3();ch3.mode=r.mode;ch3.slot=r.slot;
    ch3.buf.fill(0);ch3.raw.fill(0);ch3.idx=0;ch3.log=[];ch3.baseline=null;ch3.peakRms=0;ch3.warmup=[];ch3Calc=null;ch3x.relaxAt=null;ch3x.spikes=0;ch3x.lastSpike=-1;
    ch3.chain=ch3.mode==='emg'?E.chainFor('emg'):[new E.Biquad('hp',0.3,0.707),new E.Biquad('lp',15,0.707)];
    emit('ch3Mode',{active:ch3.mode==='emg',slot:ch3.slot});}
  function ch3Push(x){if(ch3.mode==='eeg_ecg'||!ch3.chain)return;const y=E.runChain(ch3.chain,x);ch3.buf[ch3.idx]=y;ch3.raw[ch3.idx]=x;ch3.idx=(ch3.idx+1)%ch3.buf.length}
  function ch3Latest(n){const out=new Float64Array(n);let j=(ch3.idx-n+ch3.buf.length)%ch3.buf.length;for(let i=0;i<n;i++){out[i]=ch3.buf[j];j=(j+1)%ch3.buf.length}return out}
  function ch3RawLatest(n){const out=new Float64Array(n);let j=(ch3.idx-n+ch3.raw.length)%ch3.raw.length;for(let i=0;i<n;i++){out[i]=ch3.raw[j];j=(j+1)%ch3.raw.length}return out}
  function ch3Tick(){
    const live=E.live;
    if(ch3.mode==='eeg_ecg'||live.count<E.SR*2)return;
    const w=ch3Latest(E.SR*2);
    if(!hasWaveBuf(w)){emit('ch3',{active:true,v1:'--',v2:'--',v3:'--',v4:'--'});return}
    let s=0,sa=0;for(const v of w){s+=v*v;sa+=Math.abs(v)}
    const rms=Math.sqrt(s/w.length),mav=sa/w.length;
    // peakRms used to seed from the very first RMS reading, which makes idx==100 by construction
    // on tick one (it's "% of the highest RMS seen so far", and the first sample is trivially
    // that high) regardless of actual exertion — and the baseline captured a few seconds later
    // inherited that same inflated value. Spend the first 3 ticks only calibrating a reference
    // (their mean, with 30% headroom) before idx starts moving, same fix as session.js's
    // ownEmgStats().
    if(ch3.warmup.length<3){
      ch3.warmup.push(rms);
      ch3.peakRms=Math.max(ch3.peakRms,(ch3.warmup.reduce((a,b)=>a+b,0)/ch3.warmup.length)*1.3);
      emit('ch3',{active:true,v1:'<small>calibrating…</small>',v2:'--',v3:'<small>not yet</small>',v4:'0<small> events</small>'});
      return;
    }
    ch3.peakRms=Math.max(rms,ch3.peakRms*0.995);
    const idx=ch3.peakRms>0?Math.min(100,Math.round(rms/ch3.peakRms*100)):0;
    if(ch3.baseline==null&&live.count>=E.SR*5)ch3.baseline=idx;
    ch3Calc={rms,mav,idx,baseline:ch3.baseline,n:w.length,sample:Array.from(w.slice(-6)).map(v=>Math.round(v*100)/100)};
    ch3.log.push(idx);
    const secs=Math.round(live.count/E.SR);
    if(ch3.baseline!=null&&ch3x.relaxAt==null&&idx<ch3.baseline/2)ch3x.relaxAt=secs;
    const peakWin=ch3Latest(E.SR);let mx=0;for(const v of peakWin)if(Math.abs(v)>mx)mx=Math.abs(v);if(mx>ch3.peakRms*3&&live.count-ch3x.lastSpike>E.SR){ch3x.spikes++;ch3x.lastSpike=live.count}
    emit('ch3',{active:true,v1:idx+'<small> /100</small>',v2:ch3.baseline!=null?(ch3.baseline-idx>=0?'▼ ':'▲ ')+Math.abs(ch3.baseline-idx)+'<small> pts</small>':'--',
      v3:ch3x.relaxAt!=null?fmt(ch3x.relaxAt):'<small>not yet</small>',v4:ch3x.spikes+'<small> events</small>'});
  }
  function ch3Summary(){if(ch3.mode==='eeg_ecg'||!ch3.log.length)return null;const avg=ch3.log.reduce((a,b)=>a+b,0)/ch3.log.length;
    return {mode:'emg',tensionAvg:Math.round(avg),tensionStart:ch3.log[0],tensionEnd:ch3.log[ch3.log.length-1],tensionLog:ch3.log.slice(),timeToRelax:ch3x.relaxAt,tensionSpikes:ch3x.spikes}}
  function simCh3(t,stress){if(ch3.mode==='emg'){const amp=60+stress*260;let v=amp*(Math.random()-0.5)*2;if(Math.floor(t)%23===5&&t%1<0.12)v+=(Math.random()-0.5)*2600;return v}return 0}

  // hook into the engine's sample stream instead of monkey-patching pushSample
  E.on('sample',p=>{
    const live=E.live;
    if(!(live.running||live.streaming)||ch3.mode==='eeg_ecg')return;
    const raws={1:p.l,2:p.r,3:p.e,4:p.p||0};
    ch3Push(live.src==='sim'?simCh3(E.live.count/E.SR,0.3):raws[ch3.slot||3]);
  });
  E.on('tick',()=>{qualityTick();ch3Tick();});
  E.on('channelConfigChanged',()=>{ch3Setup();});
  E.on('sessionStart',()=>{ch3Setup();});

  /* ---------------- USB (Web Serial) — NPG Lite + Chords-protocol boards ---------------- */
  let serial={port:null,reader:null,on:false,boardName:null};
  function usbOn(){return serial.on}
  const USB_BOARDS=[
    {pid:105, name:'Arduino UNO R4 Minima', channels:6, baud:230400},
    {pid:4098,name:'Arduino UNO R4 WiFi',   channels:6, baud:230400},
    {pid:192, name:'Raspberry Pi Pico (Chords firmware)', channels:3, baud:230400},
    {pid:614, name:'Arduino GIGA R1',       channels:6, baud:230400},
  ];
  function pickUsbBoard(pid){return USB_BOARDS.find(b=>b.pid===pid)||null}
  const UNRECOGNISED_USB_CHANNEL_COUNT=3;
  async function openSerialPort(port){
    serial.port=port;
    let pid=null;try{pid=port.getInfo().usbProductId}catch(e){}
    let board=pickUsbBoard(pid);
    const baud=board?board.baud:230400;
    let channelCount=board?board.channels:null;
    let use9Byte=board?(board.channels===3):false;
    await serial.port.open({baudRate:baud});serial.on=true;
    E.live.channelCount=channelCount||3;E.live.boardName=serial.boardName=board?board.name:'NPG Lite';
    E.emit('deviceState',{state:true,name:serial.boardName+' (USB)',channelCount:E.live.channelCount});
    (async()=>{const w=serial.port.writable.getWriter();await w.write(new TextEncoder().encode('START\n'));w.releaseLock();
      serial.reader=serial.port.readable.getReader();let carry=new Uint8Array(0);
      try{while(serial.on){const {value,done}=await serial.reader.read();if(done)break;const buf=new Uint8Array(carry.length+value.length);buf.set(carry);buf.set(value,carry.length);let i=0;
        if(channelCount===null){
          while(i+1<buf.length&&(buf[i]!==0xC7||buf[i+1]!==0x7C))i++;
          if(i+34<=buf.length){
            if(buf[i+15]===0x01&&buf[i+16]===0xC7&&buf[i+17]===0x7C&&buf[i+31]===0x01){channelCount=6;use9Byte=false}
            else if(buf[i+11]===0x01&&buf[i+12]===0xC7&&buf[i+13]===0x7C&&buf[i+23]===0x01){channelCount=4;use9Byte=false}
            else if(buf[i+9]===0x01&&buf[i+10]===0xC7&&buf[i+11]===0x7C&&buf[i+19]===0x01){channelCount=3;use9Byte=false}
            else if(buf[i+9]===0xC7&&buf[i+10]===0x7C&&buf[i+18]===0xC7&&buf[i+19]===0x7C){channelCount=3;use9Byte=true}
            else if(buf.length-i>120){channelCount=UNRECOGNISED_USB_CHANNEL_COUNT;use9Byte=true}
          }
          if(channelCount!==null){
            E.live.channelCount=channelCount;
            serial.boardName=channelCount>3?`NPG Lite (${channelCount}-ch)`:'NPG Lite';
            E.live.boardName=serial.boardName;
            E.emit('deviceState',{state:true,name:serial.boardName+' (USB)',channelCount});
            toast(`USB connected: ${channelCount} channels detected`);
          } else { carry=buf.slice(i);continue; }
        }
        while(i+1<buf.length){
          if(buf[i]!==0xC7||buf[i+1]!==0x7C){i++;continue}
          if(use9Byte){
            if(i+9>buf.length)break;
            const dv=new DataView(buf.buffer,i+3,5);
            const l=dv.getInt16(0,false),r=dv.getInt16(2,false),e=(buf[i+7]<<8|buf[i+8])<<16>>16;
            E.pushSample(l,r,e);E.emit('sample',{l,r,e,p:0,raw:[l,r,e]});if(window.onRawChannels)window.onRawChannels([l,r,e]);
            i+=9;
          } else {
            const packetLen=channelCount*2+4;
            if(i+packetLen>buf.length)break;
            if(buf[i+packetLen-1]!==0x01){i++;continue}
            const dv=new DataView(buf.buffer,i+3,channelCount*2);
            const vals=new Array(channelCount);for(let c=0;c<channelCount;c++)vals[c]=dv.getInt16(c*2,false);
            E.pushSample(vals[0],vals[1]??0,vals[2]??0,vals[3]??0);E.emit('sample',{l:vals[0],r:vals[1],e:vals[2],p:vals[3],raw:vals});if(window.onRawChannels)window.onRawChannels(vals);
            i+=packetLen;
          }
        }
        carry=buf.slice(i)}}catch(e){}finally{try{serial.reader.releaseLock()}catch(e){}
        if(serial.on){serial.on=false;E.emit('deviceState',{state:false});if(E.isRecording())E.stop();E.stopMonitoring();}}})();return true}
  async function connectUSB(){if(!navigator.serial){toast('Web Serial not available — use Chrome/Edge on desktop');return false}
    const port=await navigator.serial.requestPort();return openSerialPort(port)}
  async function autoConnectUSB(src){
    if(src!=='usb')return false;
    if(!navigator.serial||!navigator.serial.getPorts)return false;
    try{
      const ports=await navigator.serial.getPorts();if(ports.length!==1)return false;
      await openSerialPort(ports[0]);
      E.live.src='usb';
      E.armBuffersAndStart();toast('Auto-connected to '+serial.boardName+' (USB)');
      return true;
    }catch(e){return false}}
  async function usbStop(){serial.on=false;try{const w=serial.port.writable.getWriter();await w.write(new TextEncoder().encode('STOP\n'));w.releaseLock();await serial.reader.cancel();await serial.port.close()}catch(e){}E.emit('deviceState',{state:false})}
  // view layer calls this when the selected source is 'usb' instead of SessionEngine.connect('ble')
  async function connect(src){
    if(src==='usb'){
      try{await connectUSB()}catch(e){toast('USB connection failed: '+e.message);return false}
      E.armBuffersAndStart();return true;
    }
    return E.connect(src);
  }
  async function tryAutoConnect(src){
    if(src==='usb'){try{await autoConnectUSB('usb')}catch(e){}return}
    return E.tryAutoConnect();
  }

  /* ---------------- questionnaires: link the pre check-in to the session once saved ---------------- */
  let pendingPre=null;
  function notePendingPre(qid){pendingPre=qid}
  E.on('sessionSaved',({session})=>{
    if(session&&pendingPre){
      const q=questionnaires.find(x=>x.id===pendingPre);if(q&&!q.sid){q.sid=session.id;DB.set('questionnaires',questionnaires)}
      pendingPre=null;
    }
    // attach ch3 summary + quality + raw export info to the saved record
    if(session){
      session.mode=ch3.mode;
      const x=ch3Summary();if(x)Object.assign(session,x);
      const ql=qual.log;const pct=ch=>ql.length?Math.round(ql.filter(q=>q[ch]===2).length/ql.length*100):null;
      session.quality={eegL:pct(0),eegR:pct(1),ecg:pct(2),ch3:ch3.mode!=='eeg_ecg'?pct(3):null,log:ql};
      DB.set('sessions',sessions);
      if(session.dur>=20)emit('postSessionQuestionnaire',{session});
    }
    qual.log=[];
  });
  E.on('sessionStart',()=>{ qual.log=[]; resetQHyst(); });
  E.on('channelConfigChanged',()=>{ resetQHyst(); });

  /* ---------------- live page: idle preview + replay of a saved session ---------------- */
  const replay={on:false,timer:null,t:0,s:null,ph:0,x:0,bufL:new Float64Array(E.SR*4),bufR:new Float64Array(E.SR*4),bufE:new Float64Array(E.SR*4)};
  function latestSessionFor(pid){return sessions.find(s=>s.pid===pid)||null}
  function synthWave(){
    const s=replay.s,calm=(replay.s?replay.s.calmLog[Math.min(replay.t,replay.s.calmLog.length-1)]:55)/100,hr=replay.s?replay.s.hrLog[Math.min(replay.t,replay.s.hrLog.length-1)]:72;
    const shift=E.SR/10;replay.bufL.copyWithin(0,shift);replay.bufR.copyWithin(0,shift);replay.bufE.copyWithin(0,shift);const n=replay.bufL.length;
    for(let k=n-shift;k<n;k++){replay.x+=1/E.SR;const t=replay.x;replay.ph+=hr/60/E.SR;const p=replay.ph%1;
      replay.bufE[k]=1200*Math.exp(-((p-0.3)**2)/0.0006)+180*Math.exp(-((p-0.55)**2)/0.004)-120*Math.exp(-((p-0.26)**2)/0.0003)+(Math.random()-.5)*40;
      const a=40+calm*120,b=80-calm*50;
      replay.bufL[k]=a*Math.sin(2*Math.PI*10*t)+b*Math.sin(2*Math.PI*20*t+1)+30*Math.sin(2*Math.PI*6*t)+(Math.random()-.5)*90;
      replay.bufR[k]=a*1.1*Math.sin(2*Math.PI*10*t+.4)+b*.9*Math.sin(2*Math.PI*21*t)+30*Math.sin(2*Math.PI*5*t)+(Math.random()-.5)*90}}
  function showSessionOnLive(s,i){
    if(!s)return;const n=s.calmLog.length;i=Math.min(i??n-1,n-1);
    const hr=s.hrLog[i]??s.hr,hrv=s.hrvLog[i]??s.hrv,calm=s.calmLog[i]??s.calm,st=s.states[i]||s.dom;
    const jit=k=>Math.max(0,s.bp[k]*(1+(Math.random()-0.5)*0.12));const bp={delta:jit('delta'),theta:jit('theta'),alpha:jit('alpha'),beta:jit('beta'),gamma:jit('gamma')};
    const bpL={...bp,alpha:bp.alpha*0.95,beta:bp.beta*1.05},bpR={...bp,alpha:bp.alpha*1.05,beta:bp.beta*0.95};
    const sdnn=Math.round(hrv*1.25),pnn=Math.min(95,Math.round(hrv*0.9));
    const h={bpm:hr,low:Math.min(...s.hrLog),high:Math.max(...s.hrLog),sdnn,rmssd:hrv,pnn50:pnn,rr:null,beats:null};
    E.setLiveSnapshot({h,bp,calm,live:false});
    emit('replayTick',{h,bp,bpL,bpR,ab:bp.alpha/(bp.beta||1e-6),state:st,calm,states:s.states.slice(0,i+1),sigQSummary:'Good',timerText:fmt(Math.round(i*(s.dur/n)))});
    let tensionPayload=null;
    if(s.tensionLog){const n2=s.tensionLog.length,ii=Math.min(i,n2-1),t0=s.tensionLog[0],ti=s.tensionLog[ii];
      const relaxAt=s.tensionLog.findIndex(v=>v<t0/2);const spikes=s.tensionLog.slice(0,ii+1).filter((v,k)=>k&&v-s.tensionLog[k-1]>12).length;
      tensionPayload={active:true,v1:ti+'<small> /100</small>',v2:(t0-ti>=0?'▼ ':'▲ ')+Math.abs(t0-ti)+'<small> pts</small>',
        v3:relaxAt>0&&relaxAt<=ii?fmt(Math.round(relaxAt*(s.dur/n2))):'<small>not yet</small>',v4:spikes+'<small> events</small>'};
    }
    emit('ch3',tensionPayload||{active:false});
  }
  function replayDraw(){if(!replay.on)return;synthWave();emit('wave',{L:{ok:true,data:replay.bufL},R:{ok:true,data:replay.bufR},E:{ok:true,data:replay.bufE}});replay.raf=requestAnimationFrame(replayDraw)}
  let idleRaf=null;
  function idleDraw(){
    if(E.isRecording()||E.isStreaming()||replay.on){idleRaf=null;return}
    synthWave();
    emit('wave',{L:{ok:true,data:replay.bufL},R:{ok:true,data:replay.bufR},E:{ok:true,data:replay.bufE}});
    idleRaf=requestAnimationFrame(idleDraw);
  }
  function startReplay(pid){
    if(E.isRecording()||E.isStreaming())return;const s=latestSessionFor(pid);if(!s){toast('No saved session to replay');return false}
    Object.assign(replay,{on:true,t:0,s,ph:0,x:0});replay.bufL.fill(0);replay.bufR.fill(0);replay.bufE.fill(0);for(let i=0;i<40;i++)synthWave();
    emit('replayState',{on:true,session:s});
    showSessionOnLive(s,0);replayDraw();
    replay.timer=setInterval(()=>{replay.t++;
      if(replay.t>=s.calmLog.length){stopReplay();toast('Replay finished — '+s.pname+' · Calm '+s.calm);return}
      showSessionOnLive(s,replay.t)},1000);
    return true;
  }
  function stopReplay(){if(!replay.on)return;replay.on=false;clearInterval(replay.timer);cancelAnimationFrame(replay.raf);
    emit('replayState',{on:false});idlePreview(idlePid)}
  let idlePid=null;
  function idlePreview(pid){
    idlePid=pid;
    if(E.isRecording()||E.isStreaming()||replay.on)return;const s=latestSessionFor(pid);
    if(!s){
      E.setLiveSnapshot(null);
      emit('idleEmpty',{});
      Object.assign(replay,{s:null,ph:0,x:0});replay.bufL.fill(0);replay.bufR.fill(0);replay.bufE.fill(0);for(let i=0;i<40;i++)synthWave();
      if(!idleRaf)idleRaf=requestAnimationFrame(idleDraw);
      return;
    }
    showSessionOnLive(s);
    emit('idleShown',{session:s});
    Object.assign(replay,{s,ph:0,x:0});replay.bufL.fill(0);replay.bufR.fill(0);replay.bufE.fill(0);for(let i=0;i<40;i++)synthWave();
    if(!idleRaf)idleRaf=requestAnimationFrame(idleDraw);
  }
  E.on('recordingChange',p=>{ if(!p.running) setTimeout(()=>idlePreview(idlePid),50); });

  /* ---------------- raw-data CSV export (from a saved session's report) ---------------- */
  function exportRawCSV(id){const s=sessions.find(x=>x.id===id);if(!s||!s.raw||!s.raw.data.length){toast('No raw data stored for this session');return}
    const ch=s.raw.channels.filter(Boolean);const rows=[['t_sec',...ch]];s.raw.data.forEach((r,i)=>rows.push([(i/s.raw.rate).toFixed(2),...r.slice(0,ch.length)]));
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([rows.map(r=>r.join(',')).join('\n')],{type:'text/csv'}));a.download=`neurosense-raw-${s.pname.replace(/\s+/g,'_')}-${s.date.slice(0,10)}.csv`;a.click()}

  return {
    on, off,
    qualityTick, getQuality(){return qual.lastQ}, getQualityDebug(){return window._qDebug},
    ch3Setup, getCh3Calc(){return ch3Calc}, getCh3Mode(){return ch3.mode}, getCh3Slot(){return ch3.slot},
    connect, tryAutoConnect, connectUSB, autoConnectUSB, usbStop, isUsbOn:usbOn, getUsbBoardName(){return serial.boardName},
    notePendingPre,
    startReplay, stopReplay, isReplaying(){return replay.on},
    idlePreview,
    exportRawCSV,
  };
})();
