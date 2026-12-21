    <!-- ================= REPORTS ================= -->
    <section class="view" id="view-reports">
      <div class="topbar no-print"><div><h2>Reports</h2><p>Choose a report, set filters, then print to PDF or export to Excel.</p></div>
        <div style="display:flex;gap:8px"><button class="btn" onclick="exportReportExcel()">⇩ Excel</button><button class="btn primary" onclick="window.print()">⎙ PDF</button></div></div>
      <div class="filterstrip no-print">
        <div class="field"><label>Report</label><select id="rpType" onchange="renderReport()">
          <option value="session">1 · Session Assessment</option><option value="nervous">2 · Nervous-System &amp; Stress</option><option value="focus">3 · Focus &amp; Attention</option><option value="beforeafter">4 · Before vs After</option>
          <option value="progress">5 · Client Progress</option><option value="group">6 · Group / Retreat Summary</option></select></div>
        <div class="field" id="rpClientF"><label>Client</label><select id="rpClient" onchange="renderReport()"></select></div>
        <div class="field" id="rpSessionF"><label>Session</label><select id="rpSession" onchange="renderReport()"></select></div>
        <div class="field" id="rpSession2F" style="display:none"><label>Compare with</label><select id="rpSession2" onchange="renderReport()"></select></div>
        <div class="field" id="rpBatchF" style="display:none"><label>Batch</label><select id="rpBatch" onchange="renderReport()"><option value="">All batches</option></select></div>
        <div class="field"><label>From</label><input type="date" id="rpFrom" onchange="renderReport()"></div><div class="field"><label>To</label><input type="date" id="rpTo" onchange="renderReport()"></div>
      </div>
      <div class="card" id="reportOut"></div>
    </section>
