    <!-- ================= FACILITATOR GROUP VIEW ================= -->
    <section class="view" id="view-group">
      <div class="topbar keep-print"><div><h2>Facilitator View</h2><p>Every customer's latest state at a glance — for leading a group sitting.</p></div>
        <div style="display:flex;gap:10px;align-items:center"><span class="pill info" id="groupCount">0 customers</span><div class="no-print" style="display:flex;gap:8px"><button class="btn" onclick="exportGroupCSV()">⇩ Export CSV</button><button class="btn" onclick="window.print()">⎙ Export PDF</button></div></div></div>
      <div class="filterstrip no-print">
        <div class="field"><label>Batch</label><select id="gfBatch"><option value="">All batches</option></select></div>
        <div class="field"><label>State</label><select id="gfState"><option value="">All states</option><option value="relaxed">Relaxed</option><option value="happy">Content</option><option value="focused">Focused</option><option value="neutral">Neutral</option><option value="mild_stress">Mild stress</option><option value="stressed">Stressed</option><option value="no_data">No signal</option></select></div>
      </div>
      <div class="card"><table class="tbl-centered"><thead><tr><th style="text-align:left">Customer</th><th>Batch</th><th>State</th><th>Calm</th><th>Heart rate</th><th>HRV</th><th>Last session</th></tr></thead><tbody id="groupGrid"></tbody></table><div id="groupPager"></div></div>
      <p style="font-size:11px;color:var(--stone-400);margin-top:18px;line-height:1.6">All results are wellness indicators derived from surface electrical signals. They support meditation and life-coaching practice and do not constitute medical, neurological or cardiac assessment.</p>
    </section>
