/* =====================================================================
   Backend sync + login (active only when served from the PHP API)
   ===================================================================== */
const API={
  async call(url,opt){const r=await fetch(url,Object.assign({credentials:'same-origin',headers:{'Content-Type':'application/json'}},opt||{}));let j={};try{j=await r.json()}catch(e){}if(!r.ok){const e=new Error(j.error||('HTTP '+r.status));e.status=r.status;throw e}return j},
  get:u=>API.call(u),post:(u,b)=>API.call(u,{method:'POST',body:JSON.stringify(b)}),del:u=>API.call(u,{method:'DELETE'})};
const SYNC_COLLECTIONS=['participants','sessions','snapshots','questionnaires','notes'];
let apiReady=false,currentUser=null;const _last={};
DB.sync=function(key,val){ if(!apiReady)return;
  if(SYNC_COLLECTIONS.includes(key)){
    const prev=_last[key] instanceof Map?_last[key]:new Map();
    const next=new Map(),changed=[],removed=[];
    (val||[]).forEach(v=>{if(!v||v.id==null)return;const s=JSON.stringify(v);next.set(v.id,s);if(prev.get(v.id)!==s)changed.push(v)});
    prev.forEach((_,id)=>{if(!next.has(id))removed.push(id)});
    _last[key]=next;
    const bulk=changed.length>20||(removed.length>0&&changed.length>0&&prev.size===0);
    const run=bulk?API.post(`api/data.php?c=${key}&bulk=1`,{rows:val}):Promise.all([...changed.map(r=>API.post(`api/data.php?c=${key}`,r)),...removed.map(id=>API.del(`api/data.php?c=${key}&id=${encodeURIComponent(id)}`))]);
    run.catch(e=>toast('Server sync failed: '+e.message))}
  else if(key==='settings'){API.post('api/settings.php',{[key]:val}).catch(e=>toast('Settings sync failed: '+e.message))}};
async function loadFromServer(){
  const params=[];
  if(typeof NS_WANT!=='undefined'&&NS_WANT&&NS_WANT.length)params.push('want='+NS_WANT.join(','));
  if(typeof NS_INITIAL_VIEW!=='undefined'&&['dashboard','group','compare','settings'].includes(NS_INITIAL_VIEW))params.push('summary=1');
  const q=params.length?('?'+params.join('&')):'';
  const d=await API.get('api/load.php'+q);currentUser=d.user;
  try{
    participants=d.participants||[];sessions=(d.sessions||[]).sort((a,b)=>b.date.localeCompare(a.date));snapshots=d.snapshots||[];
    if(typeof questionnaires!=='undefined')questionnaires=d.questionnaires||[];if(typeof notes!=='undefined')notes=d.notes||[];
    if(d.settings&&d.settings.settings)settings=d.settings.settings;
    SYNC_COLLECTIONS.forEach(k=>{
      const rows=d[k]||[];
      const m=new Map();rows.forEach(x=>{if(x&&x.id!=null)m.set(x.id,JSON.stringify(x))});
      _last[k]=m;
      const cacheRows=k==='sessions'?rows.map(s=>{const c={...s};delete c.raw;if(c.quality&&c.quality.log){c.quality={...c.quality};delete c.quality.log}return c}):rows;
      lsSet('ns_'+k,JSON.stringify(cacheRows));
    });
    lsSet('ns_settings',JSON.stringify(settings));
    apiReady=true;applyUser();
  }finally{
    document.documentElement.classList.remove('ns-loading');
  }
  document.dispatchEvent(new Event('ns:loaded'));
  if(!participants.length&&!sessions.length)toast('Fresh database — use Customers to add your first customer.')}
function applyUser(){$('userChip').style.display='block';$('userName').textContent=currentUser.name;$('userRole').textContent=currentUser.role;
  document.body.classList.toggle('role-assistant',currentUser.role!=='admin');
  document.querySelectorAll('.admin-only').forEach(el=>{el.style.display=currentUser.role==='admin'?'block':'none'});
  if($('usersCard')&&currentUser.role==='admin')loadUsers();
  if($('liveAvatar'))$('liveAvatar').textContent=currentUser.name.trim().split(/\s+/).map(w=>w[0]).slice(0,2).join('').toUpperCase()}
async function doLogin(){$('lgErr').textContent='';try{const r=await API.post('api/auth.php?action=login',{username:$('lgUser').value.trim(),password:$('lgPass').value});await loadFromServer();$('loginModal').classList.remove('open');$('lgPass').value='';toast('Welcome, '+r.user.name)}catch(e){console.error('Login failed:',e);$('lgErr').textContent=e.message||'Login failed — check the server/database connection.'}}
async function doLogout(){try{await API.get('api/auth.php?action=logout')}catch(e){}location.href='index.php'}
async function loadUsers(){try{const r=await API.get('api/auth.php?action=users');$('userRows').innerHTML=r.users.map(u=>`<tr><td class="mono">${esc(u.username)}</td><td>${esc(u.name)}</td><td><span class="pill ${u.role==='admin'?'warn':'info'}">${u.role}</span></td><td>${u.active?'<span class="pill ok">Active</span>':'<span class="pill">Disabled</span>'}</td>
    <td style="text-align:right"><button class="btn sm" onclick="resetPw(${u.id},'${esc(u.username)}')">Reset password</button> ${u.username!=='admin'?`<button class="btn sm" onclick="toggleUser(${u.id},'${esc(u.name)}','${u.role}',${u.active?0:1})">${u.active?'Disable':'Enable'}</button>`:''}</td></tr>`).join('')}catch(e){}}
async function addUser(){try{await API.post('api/auth.php?action=save_user',{username:$('nuUser').value.trim(),name:$('nuName').value.trim(),password:$('nuPass').value,role:$('nuRole').value,active:1});$('nuUser').value=$('nuName').value=$('nuPass').value='';toast('User added');loadUsers()}catch(e){toast(e.message)}}
async function resetPw(id,u){const p=prompt('New password for '+u);if(!p)return;try{await API.post('api/auth.php?action=save_user',{id,name:u,role:undefined,active:1,password:p});toast('Password updated')}catch(e){toast(e.message)}}
async function toggleUser(id,name,role,active){try{await API.post('api/auth.php?action=save_user',{id,name,role,active});loadUsers()}catch(e){toast(e.message)}}
const NS_CUR_PAGE=(location.pathname.split('/').pop()||'index.php');
(async()=>{if(!NS_API){document.documentElement.classList.remove('ns-loading');return}try{const r=await API.get('api/auth.php?action=me');if(r.user){await loadFromServer()}else if(NS_CUR_PAGE!=='index.php'&&NS_CUR_PAGE!==''){location.href='index.php'}else{document.documentElement.classList.remove('ns-loading');$('loginModal').classList.add('open');$('lgUser').focus()}}
  catch(e){console.error('Startup check failed:',e);document.documentElement.classList.remove('ns-loading');if(e.status===500||(e.message||'').includes('config')){toast('Backend not installed: run api/install.php');}else{toast('Could not reach the server: '+(e.message||'unknown error'));$('loginModal').classList.add('open');$('lgUser').focus()}}})();
