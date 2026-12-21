    <!-- ================= PARTICIPANTS ================= -->
    <section class="view" id="view-participants">
      <div class="topbar keep-print"><div><h2>Customers</h2><p>Retreat attendees and their consent status.</p></div>
        <div class="no-print" style="display:flex;gap:8px"><button class="btn" onclick="exportCustomersCSV()">⇩ Export CSV</button><button class="btn" onclick="window.print()">⎙ Export PDF</button><button class="btn primary" onclick="openPartModal()">+ Add Customer</button></div></div>
      <div class="card" id="notesPanel" style="display:none;margin-bottom:14px"><h3 id="notesTitle">Consultation Notes <span class="sub"></span></h3><div id="notesList"></div><div style="margin-top:10px;display:flex;gap:8px"><button class="btn sm primary" id="btnAddNote">+ Add note</button><button class="btn sm" onclick="notesPanel.style.display='none'">Close</button></div></div>
      <div class="filterstrip no-print"><div class="field"><label>Search</label><input id="fCustSearch" placeholder="Name or phone…" oninput="pageState.parts=1;renderParts()"></div>
        <div class="field"><label>Batch</label><select id="fCustBatch" onchange="pageState.parts=1;renderParts()"><option value="">All</option></select></div>
        <div class="field"><label>Consent</label><select id="fCustConsent" onchange="pageState.parts=1;renderParts()"><option value="">All</option><option value="yes">Given</option><option value="no">Not yet</option></select></div></div>
      <div class="card"><table class="tbl-centered"><thead><tr><th>#</th><th style="text-align:left">Name</th><th>Phone</th><th>Batch</th><th>Date</th><th>Consent</th><th>Sessions</th><th>Best Calm</th><th>Notes</th><th class="no-print">Action</th></tr></thead><tbody id="partRows"></tbody></table><div id="partPager"></div></div>
      <p style="font-size:11px;color:var(--stone-400);margin-top:18px;line-height:1.6">All results are wellness indicators derived from surface electrical signals. They support meditation and life-coaching practice and do not constitute medical, neurological or cardiac assessment.</p>
    </section>
