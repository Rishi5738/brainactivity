    <!-- ================= SESSIONS ================= -->
    <section class="view" id="view-sessions">
      <div class="topbar"><div><h2>Session History</h2><p>Every recorded sitting, with scores and report.</p></div>
        <div><button class="btn" onclick="exportCSV()">⇩ Export CSV</button></div></div>
      <div class="filterstrip"><div class="field"><label>Search</label><input id="fSessSearch" placeholder="Customer name…" oninput="pageState.sess=1;renderSessions()"></div>
        <div class="field"><label>Customer</label><select id="fPart" onchange="pageState.sess=1;renderSessions()"><option value="">All</option></select></div>
        <div class="field"><label>State</label><select id="fState" onchange="pageState.sess=1;renderSessions()"><option value="">All</option><option>relaxed</option><option>happy</option><option>focused</option><option>neutral</option><option>mild_stress</option><option>stressed</option></select></div></div>
      <div class="card"><table class="tbl-centered"><thead><tr><th>Date</th><th>Customer</th><th>Duration</th><th>Avg HR</th><th>HRV</th><th>Alpha/Beta</th><th>Dominant State</th><th>Calm</th><th>Action</th></tr></thead><tbody id="sessRows"></tbody></table><div id="sessPager"></div></div>
    </section>
