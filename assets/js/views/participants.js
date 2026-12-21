/* =====================================================================
   Customers (participants.php) — split out of app-core.js, plus the
   consultation-notes functions that used to live in app-reports.js
   (they belong with this view, not with reporting/compare).
   ===================================================================== */
function populateBatchSelect(selected){
  const batches=[...new Set(participants.map(p=>p.batch).filter(Boolean))];
  $('pBatchList').innerHTML=batches.map(b=>`<option value="${esc(b)}">`).join('');
  $('pBatch').value=selected||''}
function openPartModal(id){const p=id?participants.find(x=>x.id===id):null;$('partModalTitle').textContent=p?'Edit Customer':'Add Customer';
  $('pId').value=p?.id||'';$('pName').value=p?.name||'';$('pPhone').value=p?.phone||'';$('pDate').value=p?.date||new Date().toISOString().slice(0,10);populateBatchSelect(p?.batch||'');$('pConsent').value=p?.consent||'yes';
  $('pEmail').value=p?.email||'';$('pCity').value=p?.city||'';$('pAddress').value=p?.address||'';$('pGstin').value=p?.gstin||'';$('pRef').value=p?.ref||'';$('partModal').classList.add('open')}
function openViewPart(id){const p=participants.find(x=>x.id===id);if(!p)return;
  const ss=sessions.filter(s=>s.pid===id);const best=ss.length?Math.max(...ss.map(s=>s.calm)):null;
  const avg=ss.length?Math.round(ss.reduce((a,s)=>a+s.calm,0)/ss.length):null;
  const nNotes=notes.filter(n=>n.pid===id).length;
  const row=(l,v)=>`<div class="field"><label>${l}</label><div style="padding:6px 0;font-size:13.5px">${v||'—'}</div></div>`;
  $('viewPartBody').innerHTML=`
   <div class="report-head"><div><h2>${esc(p.name)}</h2><div class="meta">${p.batch?esc(p.batch)+' · ':''}${p.consent==='yes'?'<span class="pill ok">Consent given</span>':'<span class="pill warn">Consent pending</span>'}</div></div></div>
   <div class="grid g4" style="margin-bottom:16px">
     <div class="kpi"><div class="l">Sessions</div><div class="v">${ss.length}</div></div>
     <div class="kpi"><div class="l">Best Calm</div><div class="v">${best??'—'}</div></div>
     <div class="kpi"><div class="l">Avg Calm</div><div class="v">${avg??'—'}</div></div>
     <div class="kpi"><div class="l">Notes</div><div class="v">${nNotes}</div></div>
   </div>
   <div class="grid g2" style="gap:10px">
     ${row('Phone',esc(p.phone))}${row('Date added',p.date?fdateOnly(p.date):'')}
     ${row('Email',esc(p.email))}${row('City',esc(p.city))}
     ${row('GSTIN',esc(p.gstin))}${row('Referred by',esc(p.ref))}
   </div>
   ${row('Billing address',esc(p.address))}
   <div style="margin-top:14px"><label style="font-size:11px;font-weight:600;color:var(--stone-500);text-transform:uppercase;letter-spacing:.4px">Recent sessions</label>
     ${ss.length?`<div class="card" style="margin-top:8px;padding:0;overflow:hidden"><table class="tbl-centered"><thead><tr><th>Date</th><th>Duration</th><th>Dominant state</th><th>Heart rate</th><th>HRV</th><th>Calm</th></tr></thead><tbody>${ss.slice(0,5).map(s=>`<tr class="rowlink" onclick="location.href='sessions.php?report='+encodeURIComponent('${s.id}')"><td class="mono">${fdate(s.date)}</td><td class="mono">${fmt(s.dur)}</td><td><span class="pill" style="background:${STATE_META[s.dom].c}22;color:${STATE_META[s.dom].c}">${STATE_META[s.dom].n}</span></td><td class="mono">${s.hr||'—'}</td><td class="mono">${s.hrv||'—'} ms</td><td class="mono"><b>${s.calm}</b></td></tr>`).join('')}</tbody></table></div>`:'<p style="font-size:12.5px;color:var(--stone-500);margin-top:6px">No sessions recorded yet.</p>'}
   </div>`;
  $('viewPartEditBtn').onclick=()=>{closeModal('viewPartModal');openPartModal(id)};
  openModal('viewPartModal')}
function savePart(){const name=$('pName').value.trim();if(!name){toast('Name is required');return}
  const phone=$('pPhone').value.trim();if(phone&&!/^[0-9]{10}$/.test(phone)){toast('Phone must be exactly 10 digits');return}
  const email=$('pEmail').value.trim();if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){toast('Enter a valid email address');return}
  const batch=$('pBatch').value.trim();
  const id=$('pId').value||'p'+Date.now();const obj={id,name,phone,batch,date:$('pDate').value,consent:$('pConsent').value,
    email,city:$('pCity').value.trim(),address:$('pAddress').value.trim(),gstin:$('pGstin').value.trim().toUpperCase(),ref:$('pRef').value.trim()};
  // client-edit snapshots (for the Compare Reports tab) are now logged server-side by api/data.php
  const i=participants.findIndex(x=>x.id===id);i>=0?participants[i]=obj:participants.push(obj);DB.set('participants',participants);closeModal('partModal');renderParts()}
function delPart(id){if(!confirm('Remove customer and their sessions?'))return;
  participants=participants.filter(x=>x.id!==id);sessions=sessions.filter(s=>s.pid!==id);
  notes=notes.filter(x=>x.pid!==id);questionnaires=questionnaires.filter(x=>x.pid!==id);
  DB.set('participants',participants);DB.set('sessions',sessions);DB.set('notes',notes);DB.set('questionnaires',questionnaires);
  renderParts()}
function renderParts(){
  const batches=[...new Set(participants.map(p=>p.batch).filter(Boolean))];
  const fb=$('fCustBatch').value,fc=$('fCustConsent').value,fq=$('fCustSearch').value.trim().toLowerCase();
  $('fCustBatch').innerHTML='<option value="">All</option>'+batches.map(b=>`<option ${b===fb?'selected':''}>${esc(b)}</option>`).join('');
  $('fCustConsent').value=fc;
  const list=participants.filter(p=>(!fb||p.batch===fb)&&(!fc||p.consent===fc)&&(!fq||p.name.toLowerCase().includes(fq)||(p.phone||'').toLowerCase().includes(fq)));
  const {start:pStart,end:pEnd}=getPage('parts',list.length);
  $('partRows').innerHTML=list.length?list.slice(pStart,pEnd).map((p,i)=>{const ss=sessions.filter(s=>s.pid===p.id);const best=ss.length?Math.max(...ss.map(s=>s.calm)):null;
    return `<tr><td class="mono">${pStart+i+1}</td><td style="text-align:left"><b class="link" onclick="openViewPart('${p.id}')">${esc(p.name)}</b></td><td class="mono">${esc(p.phone||'—')}</td><td>${esc(p.batch||'—')}</td><td class="mono">${p.date?fdateOnly(p.date):'—'}</td>
    <td>${p.consent==='yes'?'<span class="pill ok">Given</span>':'<span class="pill warn">Pending</span>'}</td><td class="mono">${ss.length}</td><td class="mono">${best??'—'}</td><td><button class="btn sm" onclick="openNotes('${p.id}')">${notes.filter(n=>n.pid===p.id).length} notes</button></td>
    <td class="no-print"><button class="btn sm" onclick="openViewPart('${p.id}')">View</button> <button class="btn sm" onclick="openPartModal('${p.id}')">Edit</button> <button class="btn sm danger" onclick="delPart('${p.id}')">✕</button></td></tr>`}).join('')
    :`<tr><td colspan="10" class="empty">No customers yet. Add one, or load demo data from Settings.</td></tr>`;
  if($('partPager'))$('partPager').innerHTML=pagerHtml('parts',list.length,'renderParts');
  const opts=participants.map(p=>`<option value="${p.id}">${esc(p.name)}${p.batch?' · '+esc(p.batch):''}</option>`).join('');
  if($('selPart'))$('selPart').innerHTML=opts||'<option value="">— add a customer —</option>';if($('fPart'))$('fPart').innerHTML='<option value="">All</option>'+opts}

function downloadCSV(filename,rows){const blob=new Blob([rows.map(r=>r.map(x=>`"${String(x??'').replace(/"/g,'""')}"`).join(',')).join('\n')],{type:'text/csv'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=filename;a.click()}
function exportCustomersCSV(){const rows=[['#','Name','Phone','Batch','Date','Consent','Sessions','Best Calm']];
  participants.forEach((p,i)=>{const ss=sessions.filter(s=>s.pid===p.id);const best=ss.length?Math.max(...ss.map(s=>s.calm)):'';
    rows.push([i+1,p.name,p.phone||'',p.batch||'',p.date?fdateOnly(p.date):'',p.consent==='yes'?'Given':'Not yet',ss.length,best])});
  downloadCSV('neurosense-customers.csv',rows)}

/* ---------- Consultation notes ---------- */
function openNotes(pid){const p=participants.find(x=>x.id===pid);if(!p)return;$('notesPanel').style.display='block';$('notesTitle').innerHTML=`Consultation Notes — ${esc(p.name)} <span class="sub">${notes.filter(n=>n.pid===pid).length} notes</span>`;
  const list=notes.filter(n=>n.pid===pid).sort((a,b)=>b.at.localeCompare(a.at));
  $('notesList').innerHTML=list.length?list.map(n=>`<div style="border-left:3px solid var(--orange);background:var(--stone-50);border-radius:8px;padding:10px 12px;margin-bottom:8px"><div style="display:flex;justify-content:space-between;font-size:11.5px;color:var(--stone-500)"><span><span class="pill info">${esc(n.cat)}</span> ${fdate(n.at)}${n.author?' · '+esc(n.author):''}${n.sid?' · <a href="sessions.php?report='+encodeURIComponent(n.sid)+'">session</a>':''}</span><span><button class="btn sm" onclick="openNoteModal('${pid}','${n.id}')">Edit</button> <button class="btn sm danger" onclick="delNote('${n.id}')">✕</button></span></div><div style="margin-top:6px;font-size:13px;white-space:pre-wrap">${esc(n.text)}</div></div>`).join(''):'<div class="empty">No notes yet.</div>';
  $('btnAddNote').onclick=()=>openNoteModal(pid);$('notesPanel').scrollIntoView({behavior:'smooth'})}
function openNoteModal(pid,id,sid){const n=id?notes.find(x=>x.id===id):null;$('notePid').value=pid;$('noteId').value=n?.id||'';$('noteSid').value=n?.sid||sid||'';$('noteCat').value=n?.cat||'Consultation';$('noteText').value=n?.text||'';$('noteTitle').textContent=(n?'Edit':'Add')+' note — '+(participants.find(x=>x.id===pid)||{}).name;$('noteModal').classList.add('open')}
function saveNote(){const text=$('noteText').value.trim();if(!text){toast('Note is empty');return}const id=$('noteId').value||'n'+Date.now();const pid=$('notePid').value;
  const n={id,pid,sid:$('noteSid').value||null,at:new Date().toISOString(),author:(typeof currentUser!=='undefined'&&currentUser)?currentUser.name:settings.fac||'',cat:$('noteCat').value,text};
  const i=notes.findIndex(x=>x.id===id);if(i>=0)n.at=notes[i].at,notes[i]=n;else notes.push(n);DB.set('notes',notes);closeModal('noteModal');renderParts();openNotes(pid);toast('Note saved')}
function delNote(id){if(!confirm('Delete this note?'))return;const n=notes.find(x=>x.id===id);notes=notes.filter(x=>x.id!==id);DB.set('notes',notes);renderParts();if(n)openNotes(n.pid)}

document.addEventListener('ns:loaded',()=>{
  renderParts();
  // deep-linked from Facilitator View (openViewPart there just forwards here with #id)
  const hashId=decodeURIComponent(location.hash.slice(1));
  if(hashId&&participants.some(p=>p.id===hashId))openViewPart(hashId);
});
