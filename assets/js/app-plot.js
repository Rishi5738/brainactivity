/* =====================================================================
   Chords-Web-style raw channel scope (purely additive), parameterized
   so session.php and session2.php can each instantiate their own,
   targeting their own element ids, instead of one hardcoded global.
   Degrades silently if the webgl-plot CDN script didn't load.
   ===================================================================== */
function createScope(ids){
  // same 16-colour palette as Chords-Web's Colors.ts
  const PALETTE=['#EC6FAA','#CE6FAC','#B47EB7','#9D8DC4','#689AD2','#35A5CC','#30A8B4','#32ABA2','#2EAD8D','#31B068','#6CAB43','#94A135','#B19B31','#CC9136','#F2793B','#F2728B'];
  function hexToRgb01(hex){const n=parseInt(hex.slice(1),16);return [((n>>16)&255)/255,((n>>8)&255)/255,(n&255)/255]}

  const scope={channelCount:0,timeBase:4,zoom:1,plots:[],lines:[],wraps:[],visible:[],sweepPos:[],runPeak:[],raf:null};
  function hasLib(){return typeof window.WebglPlotBundle!=='undefined'}

  function teardown(){
    if(scope.raf){cancelAnimationFrame(scope.raf);scope.raf=null}
    const host=document.getElementById(ids.scope);if(host)host.innerHTML='';
    const tog=ids.toggles&&document.getElementById(ids.toggles);if(tog)tog.innerHTML='';
    scope.channelCount=0;scope.plots=[];scope.lines=[];scope.wraps=[];scope.visible=[];scope.sweepPos=[];scope.runPeak=[]}

  function build(channelCount){
    const host=document.getElementById(ids.scope);
    if(!host||!hasLib()||!channelCount){teardown();return}
    teardown();
    scope.channelCount=channelCount;
    const sr=(typeof SessionEngine!=='undefined'?SessionEngine.SR:500);
    const numPoints=Math.max(50,Math.round(sr*scope.timeBase));
    host.innerHTML=Array.from({length:channelCount},(_,i)=>
      `<div class="wave-wrap scope-ch" data-ch="${i}" style="margin-top:${i?8:0}px"><span class="tag">CH ${i+1}</span><canvas class="wave" height="90"></canvas></div>`
    ).join('');
    const tog=ids.toggles&&document.getElementById(ids.toggles);
    if(tog)tog.innerHTML=Array.from({length:channelCount},(_,i)=>
      `<label style="display:inline-flex;align-items:center;gap:4px;margin-right:12px;font-size:12.5px;font-weight:500;text-transform:none">
        <input type="checkbox" class="scope-ch-toggle" data-ch="${i}" checked style="accent-color:${PALETTE[i%PALETTE.length]}">CH ${i+1}</label>`
    ).join('');
    host.querySelectorAll('.scope-ch').forEach((wrap,i)=>{
      const cv=wrap.querySelector('canvas');
      cv.width=cv.clientWidth*2;cv.height=cv.clientHeight*2;
      const wglp=new window.WebglPlotBundle.WebglPlot(cv);
      const [r,g,b]=hexToRgb01(PALETTE[i%PALETTE.length]);
      const line=new window.WebglPlotBundle.WebglLine(new window.WebglPlotBundle.ColorRGBA(r,g,b,1),numPoints);
      line.lineSpaceX(-1,2/numPoints);line.constY(NaN);line.scaleY=scope.zoom;
      wglp.addLine(line);
      scope.plots.push(wglp);scope.lines.push(line);scope.wraps.push(wrap);
      scope.visible.push(true);scope.sweepPos.push(0);scope.runPeak.push(100);
    });
    if(tog)host.parentElement.querySelectorAll('.scope-ch-toggle').forEach(cb=>cb.addEventListener('change',()=>{
      const i=+cb.dataset.ch;scope.visible[i]=cb.checked;scope.wraps[i].style.opacity=cb.checked?1:0.25}));
    drawFrame();
  }

  function drawFrame(){
    for(let i=0;i<scope.plots.length;i++)if(scope.visible[i])scope.plots[i].update();
    scope.raf=requestAnimationFrame(drawFrame);
  }

  function pushChannels(vals){
    if(!scope.channelCount||!vals)return;
    if(vals.length>scope.channelCount)build(vals.length);
    if(vals.length<scope.channelCount)return;
    for(let i=0;i<scope.channelCount;i++){
      const line=scope.lines[i];if(!line)continue;
      const av=Math.abs(vals[i]);
      scope.runPeak[i]=Math.max(av,scope.runPeak[i]*0.9995);
      const norm=vals[i]/Math.max(50,scope.runPeak[i])*0.9;
      const pos=scope.sweepPos[i]%line.numPoints;
      line.setY(pos,norm);
      line.setY(Math.ceil(pos+line.numPoints/100)%line.numPoints,NaN);
      scope.sweepPos[i]=(pos+1)%line.numPoints;
    }
  }

  function wireControls(){
    if(ids.zoom){const el=document.getElementById(ids.zoom);if(el)el.addEventListener('input',()=>{scope.zoom=+el.value;scope.lines.forEach(l=>l.scaleY=scope.zoom)})}
    if(ids.timeBase){const el=document.getElementById(ids.timeBase);if(el)el.addEventListener('change',()=>{scope.timeBase=+el.value;if(scope.channelCount)build(scope.channelCount)})}
  }
  wireControls();

  return { build, teardown, pushChannels, rebuildIfNeeded(n){ if(n!==scope.channelCount)build(n) } };
}
