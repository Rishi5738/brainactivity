<!-- consultation note modal -->
<div class="modal-bg" id="noteModal"><div class="modal" style="width:520px">
  <h3 id="noteTitle">Consultation note</h3><input type="hidden" id="notePid"><input type="hidden" id="noteSid"><input type="hidden" id="noteId">
  <div class="field"><label>Category</label><select id="noteCat"><option>Consultation</option><option>Observation</option><option>Recommendation</option><option>Follow-up</option></select></div>
  <div class="field"><label>Note</label><textarea id="noteText" rows="5" style="border:1px solid var(--stone-300);border-radius:8px;padding:8px 10px;font-family:inherit;font-size:13px"></textarea></div>
  <div class="actions"><button class="btn" onclick="closeModal('noteModal')">Cancel</button><button class="btn primary" onclick="saveNote()">Save note</button></div>
</div></div>
