    <!-- ================= COMPARISON REPORTS ================= -->
    <section class="view" id="view-compare">
      <div class="topbar"><div><h2>Comparison Reports</h2><p>Previous vs. current values for client profiles and session metrics (before vs. after).</p></div>
        <div style="display:flex;gap:8px" class="no-print"><button class="btn" onclick="exportCompareExcel()">⇩ Excel</button><button class="btn" onclick="exportComparePDF()">⎙ PDF</button></div></div>
      <div class="filterstrip no-print"><div class="field"><label>Client</label><select id="cfClient"><option value="">All</option></select></div>
        <div class="field"><label>Type</label><select id="cfType"><option value="">All</option><option value="client">Client profile</option><option value="session">Session metrics</option></select></div>
        <div class="field"><label>Change</label><select id="cfChange"><option value="">Any</option><option value="added">Added</option><option value="updated">Updated</option><option value="removed">Removed</option></select></div>
        <div class="field"><label>From</label><input type="date" id="cfFrom"></div><div class="field"><label>To</label><input type="date" id="cfTo"></div>
        <button class="btn sm" onclick="pageState.compare=1;renderCompareList()">Apply</button></div>
      <div class="grid g4 no-print" style="margin-bottom:14px">
        <div class="kpi"><div class="l">Comparisons</div><div class="v" id="ckN">0</div><div class="d">Matching filters</div></div>
        <div class="kpi"><div class="l">Added</div><div class="v" id="ckA" style="color:#86efac">0</div><div class="d">Fields / items</div></div>
        <div class="kpi"><div class="l">Updated</div><div class="v" id="ckU" style="color:#fcd34d">0</div><div class="d">Fields / items</div></div>
        <div class="kpi"><div class="l">Removed</div><div class="v" id="ckR" style="color:#fca5a5">0</div><div class="d">Fields / items</div></div>
      </div>
      <div class="card no-print"><table><thead><tr><th>Date</th><th>Type</th><th>Client</th><th>Reference</th><th>Added</th><th>Updated</th><th>Removed</th><th>Calm Δ</th><th></th></tr></thead><tbody id="compareRows"></tbody></table><div id="comparePager"></div></div>
      <div id="compareDetail" style="margin-top:14px"></div>
      <p style="font-size:11px;color:var(--stone-400);margin-top:18px;line-height:1.6">All results are wellness indicators derived from surface electrical signals. They support meditation and life-coaching practice and do not constitute medical, neurological or cardiac assessment.</p>
    </section>

