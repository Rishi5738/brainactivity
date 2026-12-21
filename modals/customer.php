<!-- customer modal -->
<div class="modal-bg" id="partModal"><div class="modal">
  <h3 id="partModalTitle">Add Customer</h3>
  <input type="hidden" id="pId">
  <div class="field"><label>Full name</label><input id="pName"></div>
  <div class="grid g2" style="gap:10px"><div class="field"><label>Phone</label><input id="pPhone" type="tel" inputmode="numeric" maxlength="10" pattern="[0-9]{10}" title="Enter a 10-digit phone number" placeholder="10-digit number"></div><div class="field"><label>Date</label><input type="date" id="pDate"></div></div>
  <div class="field"><label>Batch / Group</label><input id="pBatch" list="pBatchList" placeholder="Type or select batch / group"><datalist id="pBatchList"></datalist></div>
  <div class="field"><label>Consent to record biometric data <span style="color:var(--red)">*</span></label><select id="pConsent"><option value="yes">Given (signed form)</option><option value="no">Not yet</option></select></div>
  <div class="grid g2" style="gap:10px"><div class="field"><label>Email</label><input id="pEmail" type="email" placeholder="name@example.com"></div><div class="field"><label>City</label><input id="pCity"></div></div>
  <div class="field"><label>Billing address</label><input id="pAddress"></div>
  <div class="grid g2" style="gap:10px"><div class="field"><label>GSTIN (optional)</label><input id="pGstin"></div><div class="field"><label>Referred by</label><input id="pRef"></div></div>
  <div class="actions"><button class="btn" onclick="closeModal('partModal')">Cancel</button><button class="btn primary" onclick="savePart()">Save</button></div>
</div></div>
