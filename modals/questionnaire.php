<!-- questionnaire modal -->
<div class="modal-bg" id="qnModal"><div class="modal" style="width:520px">
  <h3 id="qnTitle">Pre-session check-in</h3><input type="hidden" id="qnPhase"><input type="hidden" id="qnSid">
  <p style="font-size:12.5px;color:var(--stone-500);margin-bottom:12px" id="qnWho"></p>
  <div class="grid g2" style="gap:10px">
    <div class="field"><label>Sleep quality last night (1–10)</label><input type="range" min="1" max="10" value="6" id="qnSleep" oninput="qnSleepV.textContent=this.value"><span class="mono" id="qnSleepV">6</span></div>
    <div class="field"><label>Mood right now (1–10)</label><input type="range" min="1" max="10" value="6" id="qnMood" oninput="qnMoodV.textContent=this.value"><span class="mono" id="qnMoodV">6</span></div>
    <div class="field"><label>Stress level (1–10, 10 = worst)</label><input type="range" min="1" max="10" value="5" id="qnStress" oninput="qnStressV.textContent=this.value"><span class="mono" id="qnStressV">5</span></div>
    <div class="field"><label>Energy (1–10)</label><input type="range" min="1" max="10" value="6" id="qnEnergy" oninput="qnEnergyV.textContent=this.value"><span class="mono" id="qnEnergyV">6</span></div>
  </div>
  <div class="field" style="margin-top:10px"><label>Goal for this session / comments</label><input id="qnText" placeholder="e.g. calm the mind before sleep"></div>
  <div class="actions"><button class="btn" onclick="closeModal('qnModal')">Skip</button><button class="btn primary" onclick="saveQuestionnaire()">Save</button></div>
</div></div>
