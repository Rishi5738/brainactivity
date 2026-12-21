    <!-- ================= OVERVIEW ================= -->
    <section class="view active" id="view-dashboard">
      <div class="topbar"><div><h2>Overview</h2><p id="retreatName">Retreat dashboard</p></div>
        </div>
      <div class="grid g4" style="margin-bottom:14px">
        <div class="kpi accent"><div class="l">Customers</div><div class="v" id="kParts">0</div><div class="d">Registered in this retreat</div></div>
        <div class="kpi"><div class="l">Sessions Completed</div><div class="v" id="kSess">0</div><div class="d" id="kSessD">—</div></div>
        <div class="kpi"><div class="l">Avg Calm Score</div><div class="v" id="kCalm">—<small>/100</small></div><div class="d">Across all sessions</div></div>
        <div class="kpi"><div class="l">Avg Resting HR</div><div class="v" id="kHr">—<small>bpm</small></div><div class="d" id="kHrv">HRV —</div></div>
      </div>
      <div class="grid g2">
        <div class="card"><h3>Recent Sessions <span class="sub">Latest 6</span></h3><div id="recentSessions"></div></div>
        <div class="card"><h3>State Distribution <span class="sub">All session time</span></h3><canvas id="distChart" height="190"></canvas><div class="legend" id="distLegend"></div></div>
      </div>
    </section>
