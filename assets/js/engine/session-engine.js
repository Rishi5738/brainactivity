/* =====================================================================
   SessionEngine — device connection, DSP and session-recording logic,
   extracted out of app-core.js so session.php and session2.php can each
   drive their own independent render layer instead of session2 mirroring
   session.php's DOM. This file never touches the DOM: it exposes state
   via methods and a tiny pub/sub (on/off/emit) instead. participants,
   sessions, settings, DB, $, esc, fmt, toast etc. come from core-utils.js
   / app-sync.js, already loaded before this file on every page that uses it.
   ===================================================================== */
const SR = 500;                      // samples / sec
const FFT_N = 512;                   // ~1 s window

const SessionEngine = (function(){
  const listeners = {};
  function on(evt, cb){ (listeners[evt] = listeners[evt] || []).push(cb); }
  function off(evt, cb){ if(listeners[evt]) listeners[evt] = listeners[evt].filter(f=>f!==cb); }
  function emit(evt, data){ (listeners[evt]||[]).forEach(cb=>{ try{ cb(data) }catch(e){ console.error(e) } }); }

  /* ---------------- per-physical-channel signal type + EMG filter ---------------- */
  let chCfg = DB.get('chCfg',{1:'eeg',2:'eeg',3:'ecg'});
  if(chCfg[4]===undefined)chCfg[4]='none';
  if(settings.emgLow==null)settings.emgLow=20;if(settings.emgHigh==null)settings.emgHigh=450;if(settings.emgNotch==null)settings.emgNotch=true;
  let viewRaw = false;
  let calcSnapshot = null;

  /* ---------------- DSP: biquad filters ---------------- */
  class Biquad{
    constructor(type,f,q){const w=2*Math.PI*f/SR,cw=Math.cos(w),sw=Math.sin(w),a=sw/(2*q);let b0,b1,b2,a0,a1,a2;
      if(type==='lp'){b0=(1-cw)/2;b1=1-cw;b2=b0;a0=1+a;a1=-2*cw;a2=1-a}
      else if(type==='hp'){b0=(1+cw)/2;b1=-(1+cw);b2=b0;a0=1+a;a1=-2*cw;a2=1-a}
      else{b0=1;b1=-2*cw;b2=1;a0=1+a;a1=-2*cw;a2=1-a}            // notch
      this.b0=b0/a0;this.b1=b1/a0;this.b2=b2/a0;this.a1=a1/a0;this.a2=a2/a0;this.x1=this.x2=this.y1=this.y2=0}
    run(x){const y=this.b0*x+this.b1*this.x1+this.b2*this.x2-this.a1*this.y1-this.a2*this.y2;this.x2=this.x1;this.x1=x;this.y2=this.y1;this.y1=y;return y}
  }
  function makeChain(lo,hi){return [new Biquad('hp',lo,0.707),new Biquad('lp',hi,0.707),new Biquad('notch',settings.notch,30)]}
  const runChain=(c,x)=>{for(const f of c)x=f.run(x);return x};
  function clampEmgHigh(hi){return Math.max(30,Math.min(hi,SR/2-10))}
  function chainFor(type){
    if(type==='ecg')return makeChain(0.5,30);
    if(type==='emg'){
      const lo=Math.max(1,Math.min(settings.emgLow||20,SR/2-20));
      const hi=Math.max(lo+10,clampEmgHigh(settings.emgHigh||450));
      const chain=[new Biquad('hp',lo,0.707),new Biquad('lp',hi,0.707)];
      if(settings.emgNotch!==false)chain.push(new Biquad('notch',settings.notch,30));
      return chain}
    return makeChain(0.5,45)}                                    // 'eeg' (also the fallback)
  const CH_LETTER={1:'L',2:'R',3:'E',4:'P'};
  function resolveChannels(){
    const slots=[1,2,3,4],bufOf=s=>s===1?live.bufL:s===2?live.bufR:s===3?live.bufE:live.bufP,rawOf=s=>s===1?live.rawL:s===2?live.rawR:s===3?live.rawE:live.rawP;
    const pick=s=>s==null?null:{slot:s,letter:CH_LETTER[s],buf:bufOf(s),raw:rawOf(s)};
    const eegSlots=slots.filter(s=>chCfg[s]==='eeg');
    return {eegL:pick(eegSlots[0]),eegR:pick(eegSlots[1]),ecg:pick(slots.find(s=>chCfg[s]==='ecg')),emg:pick(slots.find(s=>chCfg[s]==='emg'))}}

  /* ---------------- DSP: FFT (radix-2, in place) ---------------- */
  function fftMag(input){const n=input.length;const re=new Float64Array(n),im=new Float64Array(n);
    for(let i=0;i<n;i++){const w=0.5-0.5*Math.cos(2*Math.PI*i/(n-1));re[i]=input[i]*w}   // Hann
    for(let i=1,j=0;i<n;i++){let bit=n>>1;for(;j&bit;bit>>=1)j^=bit;j^=bit;if(i<j){[re[i],re[j]]=[re[j],re[i]]}}
    for(let len=2;len<=n;len<<=1){const ang=-2*Math.PI/len,wr=Math.cos(ang),wi=Math.sin(ang);
      for(let i=0;i<n;i+=len){let cr=1,ci=0;for(let k=0;k<len/2;k++){const a=i+k,b=a+len/2;const tr=re[b]*cr-im[b]*ci,ti=re[b]*ci+im[b]*cr;re[b]=re[a]-tr;im[b]=im[a]-ti;re[a]+=tr;im[a]+=ti;const nr=cr*wr-ci*wi;ci=cr*wi+ci*wr;cr=nr}}}
    const m=new Float64Array(n/2);for(let i=0;i<n/2;i++)m[i]=Math.hypot(re[i],im[i]);return m}
  function bandPowers(buf){const mags=fftMag(buf),res=SR/FFT_N,out={};let tot=0;
    for(const [b,[f1,f2]] of Object.entries(BANDS)){let p=0;for(let i=Math.max(1,Math.ceil(f1/res));i<=Math.min(mags.length-1,Math.floor(f2/res));i++)p+=mags[i]*mags[i];out[b]=p;tot+=p}
    for(const b in out)out[b]=tot?out[b]/tot:0;return out}   // relative power 0..1

  /* ---------------- DSP: ECG -> BPM / HRV ---------------- */
  function ecgStats(sig){const n=sig.length;if(n<SR*3)return null;
    // R-peak threshold used to be 50% of the single highest sample in the whole window — one
    // motion-artifact spike inflates that reference enough to suppress genuine R-peaks for the
    // rest of the window, and on a noisy/disconnected channel the window's own noise peak still
    // produces evenly-spaced "peaks" above 50% of itself, which can fabricate a plausible BPM.
    // Using the 95th-percentile sample instead of the max means a handful of outlier samples
    // (an artifact, or noise) can't single-handedly set the detection threshold — real R-peaks,
    // which recur many times across a 3-8s window, still dominate that percentile.
    const sorted=Float64Array.from(sig).sort();
    const ref=sorted[Math.min(n-1,Math.floor(n*0.95))];
    if(!(ref>0))return null;
    // Also cap candidates above ~4x that reference — a lone artifact spike clears the >th test
    // easily on its own, so without an upper bound it still gets counted as a "beat" even though
    // the percentile-based threshold stopped it from distorting the threshold itself.
    const th=ref*0.5,capHi=ref*4,refr=Math.floor(SR*0.25);const peaks=[];let last=-refr;
    for(let i=1;i<n-1;i++)if(sig[i]>th&&sig[i]<=capHi&&sig[i]>=sig[i-1]&&sig[i]>sig[i+1]&&i-last>refr){peaks.push(i);last=i}
    const rr=[];for(let j=1;j<peaks.length;j++){const ms=(peaks[j]-peaks[j-1])/SR*1000;if(ms>300&&ms<1500)rr.push(ms)}
    if(rr.length<3)return null;
    const mean=rr.reduce((a,b)=>a+b)/rr.length,bpm=60000/mean;
    const sdnn=Math.sqrt(rr.reduce((a,b)=>a+(b-mean)**2,0)/(rr.length-1));
    let ss=0,n50=0;for(let i=1;i<rr.length;i++){const d=rr[i]-rr[i-1];ss+=d*d;if(Math.abs(d)>50)n50++}
    const rmssd=Math.sqrt(ss/(rr.length-1)),pnn50=n50/(rr.length-1)*100;
    const bpms=rr.map(x=>60000/x);
    return {bpm:Math.round(bpm),low:Math.round(Math.min(...bpms)),high:Math.round(Math.max(...bpms)),sdnn,rmssd,pnn50,beats:peaks.length,rr:rr.map(Math.round)}}

  /* ---------------- state classification ---------------- */
  // classify()/calmScore() used to fall back to EEG-only scoring only when eegOnly was true, i.e.
  // only when no ECG channel was configured AT ALL — not when one IS configured but just doesn't
  // have a fresh reading on this particular tick (startup, a brief contact gap). That meant a
  // tick with perfectly good EEG data still got reported as "no_data" whenever ECG happened to be
  // momentarily unavailable, even though EEG and ECG are supposed to work independently. Now any
  // tick with valid EEG band data (bp) uses it, regardless of whether ECG is configured — 'no_data'
  // is reserved for when NEITHER signal is currently usable.
  function classify(h,bp,eegOnly){
    if(!h){
      if(!bp)return 'no_data';
      const ab=bp.alpha/(bp.beta||1e-6);
      if(ab>=1.6)return 'relaxed';
      if(ab>=1.1)return 'happy';
      if(ab>=0.8)return 'neutral';
      if(ab>=0.5)return 'focused';
      return 'mild_stress'}
    const {sdnn,rmssd,pnn50}=h;
    const ab=bp?(bp.alpha/(bp.beta||1e-6)):1;
    if(rmssd<20&&sdnn<30)return 'stressed';
    if((rmssd<30&&sdnn<50)||(rmssd<35&&pnn50<20))return 'mild_stress';
    if(rmssd>50&&sdnn>50&&pnn50>40&&ab>=1)return 'relaxed';
    if(rmssd>=30&&rmssd<=70&&sdnn>=30&&pnn50>50)return 'happy';
    if(rmssd>=20&&rmssd<=50&&sdnn>=30&&pnn50<30&&ab<1.2)return 'focused';
    return 'neutral'}
  function calmScore(h,bp,eegOnly){
    if(!h){
      if(!bp)return null;
      const ab=bp.alpha/(bp.beta||1e-6);
      return Math.round(Math.max(0,Math.min(1,ab/2))*100)}
    const hrvS=Math.min(1,h.rmssd/80)*0.55;
    const ab=bp?bp.alpha/((bp.beta||1e-6)):1;
    const eegS=Math.min(1,ab/2)*0.45;
    return Math.round((hrvS+eegS)*100)}

  /* ---------------- signal source: BLE (NPG Lite) ---------------- */
  const BLE={SVC:'4fafc201-1fb5-459e-8fcc-c5c9c331914b',DATA:'beb5483e-36e1-4688-b7f5-ea07361b26a8',CTRL:'0000ff01-0000-1000-8000-00805f9b34fb'};
  let ble={device:null,data:null,ctrl:null,connected:false,reconnecting:false};
  const bleAGC={dc:{l:2048,r:2048,e:2048,p:2048,c5:2048,c6:2048}};
  const BLE_GAIN=40;
  function bleScaled(raw,ch){
    if(bleAGC.dc[ch]===undefined)bleAGC.dc[ch]=2048;
    bleAGC.dc[ch]=bleAGC.dc[ch]*0.999+raw*0.001;
    return (raw-bleAGC.dc[ch])*BLE_GAIN}
  function detectBleLayout(v){
    const len=v.byteLength;
    const isSeq=stride=>len>=stride*2&&len%stride===0&&((v.getUint8(0)+1)&0xFF)===v.getUint8(stride)&&(len<stride*3||((v.getUint8(0)+2)&0xFF)===v.getUint8(stride*2));
    if(isSeq(13))return {stride:13,chCount:6};
    if(isSeq(9))return {stride:9,chCount:4};
    if(isSeq(7))return {stride:7,chCount:3};
    if(len>=13&&len%13===0&&len%7!==0)return {stride:13,chCount:6};
    if(len>=9&&len%9===0&&len%7!==0)return {stride:9,chCount:4};
    return {stride:7,chCount:3};
  }
  let bleLogged=false;
  async function armBleDevice(device){
    const server=await device.gatt.connect();const svc=await server.getPrimaryService(BLE.SVC);
    ble.ctrl=await svc.getCharacteristic(BLE.CTRL);ble.data=await svc.getCharacteristic(BLE.DATA);ble.device=device;ble.connected=true;ble.reconnecting=false;
    bleLogged=false;
    if(!ble.data._npgListener){
      ble.data._npgListener=true;
      ble.data.addEventListener('characteristicvaluechanged',e=>{
        const v=e.target.value;
        const {stride,chCount}=detectBleLayout(v);
        if(!bleLogged){
          bleLogged=true;
          console.log(`[BLE] packet bytes=${v.byteLength}, detected ${chCount} channel(s) (${stride} bytes/sample)`);
          if(chCount>live.channelCount)live.channelCount=chCount;
          toast(chCount>=4?`Bluetooth stream: ${chCount} channels active`:`Bluetooth stream: device only sending 3 channels (${v.byteLength}B)`);
        }
        const keys=['l','r','e','p','c5','c6'];
        for(let i=0;i+stride<=v.byteLength;i+=stride){
          const vals=new Array(chCount);
          for(let c=0;c<chCount;c++)vals[c]=bleScaled(v.getInt16(i+1+c*2,false),keys[c]);
          pushSample(vals[0],vals[1],vals[2],vals[3]);
          emit('sample',{l:vals[0],r:vals[1],e:vals[2],p:vals[3],raw:vals});
        }
      });
    }
    if(!device._npgDiscListener){device._npgDiscListener=true;device.addEventListener('gattserverdisconnected',onBleDisconnected)}}
  async function onBleDisconnected(){
    ble.connected=false;if(live.running)await stop();stopMonitoring();
    ble.reconnecting=true;setDevice('weak');
    for(let attempt=0;attempt<4&&ble.reconnecting;attempt++){
      await new Promise(r=>setTimeout(r,1500));
      try{
        await armBleDevice(ble.device);await bleStart();
        armBuffersAndStart();setDevice(true,ble.device.name);
        toast('Reconnected to '+ble.device.name);
        return;
      }catch(e){/* keep retrying */}}
    ble.reconnecting=false;setDevice(false)}
  async function connectBLE(){
    if(!navigator.bluetooth){toast('Web Bluetooth not available — use Chrome or Edge.');return false}
    bleAGC.dc={l:2048,r:2048,e:2048};live.channelCount=3;live.boardName=null;
    const device=await navigator.bluetooth.requestDevice({filters:[{namePrefix:'NPG'},{services:[BLE.SVC]}],optionalServices:[BLE.SVC]});
    await armBleDevice(device);
    return true}
  async function autoConnectBLE(){
    if(!navigator.bluetooth||!navigator.bluetooth.getDevices)return false;
    try{
      const devices=await navigator.bluetooth.getDevices();
      const dev=devices.find(d=>(d.name||'').startsWith('NPG'));
      if(!dev)return false;
      bleAGC.dc={l:2048,r:2048,e:2048};live.channelCount=3;live.boardName=null;
      await armBleDevice(dev);
      return true;
    }catch(e){return false}}
  async function bleStart(){if(live.src==='usb')return;await ble.ctrl.writeValue(new TextEncoder().encode('START'));await ble.data.startNotifications()}
  async function bleStop(){if(live.src==='usb')return;try{await ble.data.stopNotifications();await ble.ctrl.writeValue(new TextEncoder().encode('STOP'))}catch(e){}}

  /* ---------------- signal source: simulator (kept for completeness; no UI exposes it) ---------------- */
  let simTimer=null,simT=0,simPhase=0;
  function simStart(){simT=0;const dt=1/SR;let hrPhase=0,hr=72,stress=0.6;
    simTimer=setInterval(()=>{for(let k=0;k<25;k++){simT+=dt;
      stress=Math.max(0.05,0.6-simT/600*0.5);hr=60+stress*22+Math.sin(simT*0.25)*3;
      const rrJit=1+(Math.random()-0.5)*(0.02+ (1-stress)*0.12);
      hrPhase+=dt*hr/60*rrJit;const ph=hrPhase%1;
      const ecg=1200*Math.exp(-((ph-0.3)**2)/0.0006)+180*Math.exp(-((ph-0.55)**2)/0.004)-120*Math.exp(-((ph-0.26)**2)/0.0003)+(Math.random()-0.5)*40;
      const alphaA=40+(1-stress)*120,betaA=80-(1-stress)*50;
      const eegL=alphaA*Math.sin(2*Math.PI*10*simT)+betaA*Math.sin(2*Math.PI*20*simT+1)+30*Math.sin(2*Math.PI*6*simT)+(Math.random()-0.5)*90;
      const eegR=alphaA*1.1*Math.sin(2*Math.PI*10*simT+0.4)+betaA*0.9*Math.sin(2*Math.PI*21*simT)+30*Math.sin(2*Math.PI*5*simT)+(Math.random()-0.5)*90;
      pushSample(eegL,eegR,ecg);
      emit('sample',{l:eegL,r:eegR,e:ecg,p:0,raw:[eegL,eegR,ecg]})}},50)}
  function simStop(){clearInterval(simTimer);simTimer=null}

  /* ---------------- live session engine ---------------- */
  const RING=SR*8;
  const live={running:false,streaming:false,monTimer:null,src:'ble',start:0,dur:600,part:null,channelCount:3,boardName:null,
    bufL:new Float64Array(RING),bufR:new Float64Array(RING),bufE:new Float64Array(RING),bufP:new Float64Array(RING),idx:0,count:0,
    rawL:new Float64Array(RING),rawR:new Float64Array(RING),rawE:new Float64Array(RING),rawP:new Float64Array(RING),
    chainL:null,chainR:null,chainE:null,chainP:null,
    samples:[],states:[],hrLog:[],hrvLog:[],bpLog:[],bpLLog:[],bpRLog:[],calmLog:[],timer:null,raf:null,lastBP:null,lastHrv:null,lastSig:null,
    paused:false,pauseStart:0,pausedMs:0,raw:[]};
  function pushSample(l,r,e,p){
    if(!live.running&&!live.streaming)return;
    if(p===undefined)p=0;
    const i=live.idx;live.bufL[i]=runChain(live.chainL,l);live.bufR[i]=runChain(live.chainR,r);live.bufE[i]=runChain(live.chainE,e);live.bufP[i]=runChain(live.chainP,p);
    live.rawL[i]=l;live.rawR[i]=r;live.rawE[i]=e;live.rawP[i]=p;
    live.idx=(i+1)%RING;live.count++;
    if(live.running&&live.count%250===0)live.samples.push({t:Math.round((live.count/SR)*10)/10,l:Math.round(live.bufL[i]),r:Math.round(live.bufR[i]),e:Math.round(live.bufE[i])});
    if(live.running&&live.count%10===0)live.raw.push([Math.round(l),Math.round(r),Math.round(e),null]);
  }
  function latest(buf,n){const out=new Float64Array(n);let j=(live.idx-n+RING)%RING;for(let i=0;i<n;i++){out[i]=buf[j];j=(j+1)%RING}return out}

  const EMPTY_BANDS={delta:0,theta:0,alpha:0,beta:0,gamma:0};
  function analyseTick(){
    if(!live.running&&!live.streaming)return;
    const Rc=live.roles||(live.roles=resolveChannels());
    let bp=null,bpL=null,bpR=null,ab=null;
    if(live.count>=FFT_N){
      const okL=Rc.eegL&&qualityGood(Rc.eegL.letter),okR=Rc.eegR&&qualityGood(Rc.eegR.letter);
      if(okL||okR){
        bpL=okL?bandPowers(latest(Rc.eegL.buf,FFT_N)):EMPTY_BANDS;bpR=okR?bandPowers(latest(Rc.eegR.buf,FFT_N)):EMPTY_BANDS;
        bp={};for(const b in BANDS)bp[b]=okL&&okR?(bpL[b]+bpR[b])/2:(okL?bpL[b]:bpR[b]);
        live.lastBP={L:bpL,R:bpR,avg:bp};
        ab=bp.alpha/(bp.beta||1e-6);
      } else {
        live.lastBP=null;bpL=EMPTY_BANDS;bpR=EMPTY_BANDS;bp=EMPTY_BANDS;ab=null;
      }
    }
    let h=null;
    if(live.count>=SR*4){
      const okE=Rc.ecg&&qualityGood(Rc.ecg.letter);
      h=okE?ecgStats(Array.from(latest(Rc.ecg.buf,Math.min(live.count,SR*8)))):null;live.lastHrv=h;
      const eegOnly=!Rc.ecg;
      const st=classify(h,live.lastBP?.avg,eegOnly),cs=calmScore(h,live.lastBP?.avg,eegOnly);
      if(live.running){live.states.push(st);if(h){live.hrLog.push(h.bpm);live.hrvLog.push(h.rmssd)}if(live.lastBP){live.bpLog.push(live.lastBP.avg);live.bpLLog.push(live.lastBP.L);live.bpRLog.push(live.lastBP.R)}if(cs!=null)live.calmLog.push(cs)}
      if(h)calcSnapshot={h,bp:live.lastBP?.avg||null,calm:cs,live:true};
      emit('tick',{h,bp,bpL,bpR,ab,state:st,calm:cs,states:live.states.slice(),roles:Rc});
    } else {
      emit('tick',{h:null,bp,bpL,bpR,ab,state:null,calm:null,states:live.states.slice(),roles:Rc});
    }
  }
  // Quality is computed by session-extras.js (qualityOf/qualityTick), which knows more than the engine
  // does about contact-quality heuristics. It registers itself here so analyseTick's EEG/ECG gating can
  // use the real per-channel quality instead of guessing — avoids a circular file dependency.
  let qualityFn = null;
  function setQualityProvider(fn){ qualityFn = fn; }
  // The registered provider (SessionExtras's qualityGood) returns a boolean, not the string
  // 'good' — comparing it with ==='good' here made this always false, so the engine's own
  // recording path (live.hrLog/bpLog/states, what the saved Session Report is built from) never
  // saw a channel as usable no matter how good the actual signal was. This bug predates every fix
  // made to the quality heuristics themselves and is why none of them changed the saved report:
  // it sits downstream of all of that. It stayed hidden only because Live Session (L2) used to
  // override the provider with a function that happened to return the literal string 'good',
  // accidentally matching this comparison.
  function qualityGood(letter){ return qualityFn ? !!qualityFn(letter) : true; }

  function startMonitoring(){
    if(live.monTimer)return;
    live.streaming=true;
    emit('streamingChange',{streaming:true});
    live.monTimer=setInterval(()=>{
      if(live.running&&!live.paused){const el=Math.floor((Date.now()-live.start-live.pausedMs)/1000);emit('timer',{elapsedSec:el});analyseTick();if(el>=live.dur)stop()}
      else if(!live.running)analyseTick();
    },1000);
  }
  function stopMonitoring(){
    if(live.monTimer){clearInterval(live.monTimer);live.monTimer=null}
    live.streaming=false;
    emit('streamingChange',{streaming:false});
  }

  function armBuffersAndStart(){
    live.bufL.fill(0);live.bufR.fill(0);live.bufE.fill(0);live.bufP.fill(0);live.idx=0;live.count=0;
    live.chainL=chainFor(chCfg[1]);live.chainR=chainFor(chCfg[2]);live.chainE=chainFor(chCfg[3]);live.chainP=chainFor(chCfg[4]);live.roles=resolveChannels();
    startMonitoring();
  }
  async function connect(src){
    live.src=src;
    if(src!=='ble'){toast('Choose NPG Lite (Bluetooth) to connect — USB is handled separately.');return false}
    try{await connectBLE();setDevice(true,ble.device.name);toast('Connected to '+ble.device.name)}catch(e){toast('Connection failed: '+e.message);return false}
    try{await bleStart()}catch(e){toast('Could not start stream: '+e.message);return false}
    armBuffersAndStart();return true}
  function setDevice(state,name){
    if(state!==true&&state!=='weak')live.channelCount=3,live.boardName=null;
    emit('deviceState',{state,name,channelCount:live.channelCount});
  }
  async function disconnect(){
    if(live.src==='ble'&&ble.connected){ble.reconnecting=false;try{await bleStop()}catch(e){}try{ble.device&&ble.device.gatt&&ble.device.gatt.disconnect()}catch(e){}ble.connected=false}
    stopMonitoring();setDevice(false);
  }
  async function quickConnect(){
    emit('connecting',{});
    const ok=await connect(live.src);
    if(!ok)return false;
    toast('Device ready — select a customer and press Start.');
    return true;
  }
  async function tryAutoConnect(){
    if(live.src!=='ble')return;
    try{
      if(await autoConnectBLE()){
        live.src='ble';
        setDevice(true,ble.device.name);
        try{await bleStart()}catch(e){setDevice(false);return}
        armBuffersAndStart();toast('Auto-connected to '+ble.device.name);
      }
    }catch(e){}
  }
  let autoConnectPollTimer=null;
  function startAutoConnectPoll(ms){
    if(autoConnectPollTimer)return;
    autoConnectPollTimer=setInterval(()=>{
      if(document.hidden||ble.connected||ble.reconnecting||live.running)return;
      tryAutoConnect();
    },ms||8000);
  }

  function start(opts){
    const p=opts&&opts.participant;
    if(!p){toast('Add a customer first.');return false}
    if(!live.streaming){toast('Connect the device first.');return false}
    if(p.consent!=='yes'){toast('Consent not recorded for '+p.name+'.');return false}
    Object.assign(live,{running:true,start:Date.now(),dur:opts.durationSec||600,part:p,idx:0,count:0,samples:[],states:[],hrLog:[],hrvLog:[],bpLog:[],bpLLog:[],bpRLog:[],calmLog:[],lastBP:null,lastHrv:null,paused:false,pauseStart:0,pausedMs:0,raw:[]});
    live.bufL.fill(0);live.bufR.fill(0);live.bufE.fill(0);live.bufP.fill(0);
    live.chainL=chainFor(chCfg[1]);live.chainR=chainFor(chCfg[2]);live.chainE=chainFor(chCfg[3]);live.chainP=chainFor(chCfg[4]);
    live.roles=resolveChannels();
    emit('sessionStart',{participant:p});
    emit('recordingChange',{running:true,paused:false});
    return true;
  }
  function pause(){if(!live.running||live.paused)return;live.paused=true;live.pauseStart=Date.now();emit('recordingChange',{running:true,paused:true})}
  function resume(){if(!live.running||!live.paused)return;live.pausedMs+=Date.now()-live.pauseStart;live.paused=false;emit('recordingChange',{running:true,paused:false})}
  async function stop(){
    if(!live.running)return null;
    if(live.paused)resume();live.running=false;
    const secs=Math.round((Date.now()-live.start-live.pausedMs)/1000);
    let saved=null;
    if(secs>=20&&live.states.length){
      const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
      const counts={};for(const s of live.states)counts[s]=(counts[s]||0)+1;
      const dom=Object.entries(counts).filter(([k])=>k!=='no_data').sort((a,b)=>b[1]-a[1])[0]?.[0]||'no_data';
      const bpAvg={};for(const b in BANDS)bpAvg[b]=avg(live.bpLog.map(x=>x[b]));
      // Real per-hemisphere averages — session-engine.js has computed genuine per-channel bpL/bpR
      // every tick all along (analyseTick() above), but stop() used to discard them and save only
      // the combined bpAvg, leaving reports.php to fake the left/right split with a cosmetic ±5%
      // nudge on the combined average. bpLLog/bpRLog (pushed alongside bpLog each tick) now let the
      // saved record carry the real split, the same way Live Session (L2) already does.
      const bpL={},bpR={};for(const b in BANDS){bpL[b]=avg(live.bpLLog.map(x=>x[b]));bpR[b]=avg(live.bpRLog.map(x=>x[b]))}
      saved={id:'s'+Date.now(),date:new Date(live.start).toISOString(),pid:live.part.id,pname:live.part.name,dur:secs,
        hr:Math.round(avg(live.hrLog)||0),hrv:Math.round(avg(live.hrvLog)||0),ab:bpAvg.alpha&&bpAvg.beta?+(bpAvg.alpha/bpAvg.beta).toFixed(2):null,
        calm:Math.round(avg(live.calmLog)||0),calmStart:Math.round(avg(live.calmLog.slice(0,Math.max(1,Math.floor(live.calmLog.length*0.2))))||0),
        calmEnd:Math.round(avg(live.calmLog.slice(-Math.max(1,Math.floor(live.calmLog.length*0.2))))||0),
        dom,counts,states:live.states,bp:bpAvg,bpL,bpR,bpLog:live.bpLog,hrLog:live.hrLog,hrvLog:live.hrvLog,calmLog:live.calmLog,src:live.src,
        raw:{rate:50,channels:['eeg_l','eeg_r','ecg',null],data:live.raw.slice(0,50*1800)}};
      sessions.unshift(saved);DB.set('sessions',sessions);
      toast('Session saved — '+live.part.name+' · Calm '+saved.calm);
    } else toast('Session too short to save (min 20 s).');
    emit('recordingChange',{running:false,paused:false});
    emit('sessionSaved',{session:saved});
    return saved;
  }

  function getWaveBuffers(){
    const Rc=live.roles||(live.roles=resolveChannels());
    const qL=Rc.eegL&&qualityGood(Rc.eegL.letter),qR=Rc.eegR&&qualityGood(Rc.eegR.letter),qE=Rc.ecg&&qualityGood(Rc.ecg.letter);
    const hasP=chCfg[4]&&chCfg[4]!=='none',qP=hasP&&qualityGood('P');
    return {
      L:{ok:!!qL,data:qL?latest((viewRaw?Rc.eegL.raw:Rc.eegL.buf),SR*4):null},
      R:{ok:!!qR,data:qR?latest((viewRaw?Rc.eegR.raw:Rc.eegR.buf),SR*4):null},
      E:{ok:!!qE,data:qE?latest((viewRaw?Rc.ecg.raw:Rc.ecg.buf),SR*4):null},
      P:{ok:!!qP,data:qP?latest((viewRaw?live.rawP:live.bufP),SR*4):null},
    };
  }

  return {
    on, off, emit,
    SR, FFT_N,
    Biquad, chainFor, runChain, clampEmgHigh, resolveChannels,
    fftMag, bandPowers, ecgStats, classify, calmScore,
    live, chCfg, get viewRaw(){return viewRaw}, setViewRaw(v){viewRaw=v},
    latest,
    getChCfg(){return chCfg},
    setChannelType(ch,type){chCfg[ch]=type;DB.set('chCfg',chCfg);
      if(live.running||live.streaming){live.chainL=chainFor(chCfg[1]);live.chainR=chainFor(chCfg[2]);live.chainE=chainFor(chCfg[3]);live.chainP=chainFor(chCfg[4]);live.roles=resolveChannels()}
      emit('channelConfigChanged',{chCfg});},
    setEmgFilter({low,high,notch}){if(low!=null)settings.emgLow=Math.max(1,+low||20);if(high!=null)settings.emgHigh=Math.max(settings.emgLow+10,+high||450);if(notch!=null)settings.emgNotch=!!notch;DB.set('settings',settings);emit('channelConfigChanged',{chCfg});},
    connect, disconnect, quickConnect, tryAutoConnect, startAutoConnectPoll,
    armBuffersAndStart, startMonitoring, stopMonitoring,
    start, pause, resume, stop,
    pushSample,
    setQualityProvider,
    isRecording(){return live.running}, isStreaming(){return live.streaming}, isPaused(){return live.paused},
    getDeviceState(){return {connected:ble.connected,reconnecting:ble.reconnecting,src:live.src,channelCount:live.channelCount,boardName:live.boardName}},
    getLiveSnapshot(){return calcSnapshot},
    setLiveSnapshot(s){calcSnapshot=s},
    getWaveBuffers,
    // low-level internals session-extras.js (ch3/quality/replay) needs; not part of the "clean" API
    _ble: ble,
    simStart, simStop,
  };
})();
