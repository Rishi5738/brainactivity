    <!-- Scoped to .l2- prefixed classes only — doesn't touch assets/css/app.css or any existing rule. -->
    <style>
      .l2-top{display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;gap:12px;flex-wrap:wrap}
      .l2-top-l{display:flex;align-items:center;gap:14px}
      .l2-top-ic{width:46px;height:46px;border-radius:14px;background:#0a0e17;color:#EC6FAA;display:grid;place-items:center;font-size:19px;flex-shrink:0}
      .l2-top h2{font-size:20px;font-weight:700;color:var(--stone-900)}
      .l2-top p{color:var(--stone-500);font-size:13px;margin-top:2px}
      .l2-setup{display:flex;gap:10px;align-items:flex-end;flex-wrap:wrap;margin-bottom:14px}
      .l2-setup .field{min-width:170px}
      .l2-scope{position:relative;background:#0a0e17;border-radius:16px;padding:14px 16px;box-shadow:0 10px 30px rgba(0,0,0,.18)}
      .l2-toolbar{display:flex;justify-content:center;align-items:center;gap:8px;flex-wrap:wrap}
      .l2-pill,.l2-pillgroup{background:rgba(255,255,255,.96);border-radius:999px;display:flex;align-items:center;box-shadow:0 2px 8px rgba(0,0,0,.25)}
      .l2-pillgroup{padding:4px}
      .l2-btn{border:0;background:transparent;color:#1c1917;font-size:12.5px;font-weight:600;padding:9px 16px;border-radius:999px;cursor:pointer;display:flex;align-items:center;gap:6px;white-space:nowrap}
      .l2-pillgroup .l2-btn{padding:8px 11px}
      .l2-btn:hover{background:rgba(0,0,0,.06)}
      .l2-btn.active{background:#1c1917;color:#fff}
      .l2-btn svg{width:16px;height:16px;flex-shrink:0}
      .l2-btn-danger{color:#dc2626}
      .l2-btn-danger:hover{background:rgba(220,38,38,.1)}
      .l2-btn:disabled{opacity:.35;cursor:not-allowed}
      .l2-btn:disabled:hover{background:transparent}
      .l2-rec{width:40px;height:40px;border-radius:999px;background:#fff;display:grid;place-items:center;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.25);border:0;padding:0;flex-shrink:0}
      .l2-rec .dot{width:16px;height:16px;border-radius:50%;background:#dc2626}
      .l2-rec.recording .dot{border-radius:4px;background:#dc2626;animation:l2pulse 1.1s infinite}
      @keyframes l2pulse{0%,100%{opacity:1}50%{opacity:.45}}
      /* Opens downward, below its button — the toolbar sits near the top of the page (just the
         customer/duration row above it), so there's rarely enough room to open upward without the
         popover's top getting clipped by the viewport. */
      /* overflow/max-height intentionally omitted here: a native select element's open dropdown
         list is clipped by any ancestor with overflow:hidden/auto (Chrome), so this stays
         unclamped; only .l2-filter-rows (no select element inside) scrolls internally if tall. */
      .l2-pop{position:absolute;top:calc(100% + 10px);background:#fff;border-radius:12px;box-shadow:0 10px 30px rgba(0,0,0,.3);padding:14px;min-width:230px;z-index:5;display:none}
      .l2-filter-rows{max-height:60vh;overflow:auto}
      .l2-pop.open{display:block}
      .l2-pop h4{font-size:11.5px;font-weight:700;color:var(--stone-500);text-transform:uppercase;letter-spacing:.4px;margin-bottom:10px}
      .l2-pop .row{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px}
      .l2-pop .row:last-child{margin-bottom:0}
      .l2-pop label{font-size:12.5px;color:var(--stone-700);font-weight:600}
      .l2-pop select,.l2-pop input[type=range]{width:140px}
      .l2-pop-anchor{position:relative}
      .l2-src{left:50%;transform:translateX(-50%)}
      .l2-set{right:0}
      .l2-filter{left:0}
      @media (max-width:520px){.l2-pop{position:fixed;left:12px!important;right:12px!important;bottom:auto!important;top:50%;transform:translateY(-50%)!important;width:auto;min-width:0}}
      .l2-filter-rows{display:flex;flex-direction:column;gap:8px}
      .l2-filter-row{display:flex;align-items:center;gap:10px}
      .l2-filter-label{width:30px;font-size:12px;font-weight:700;color:var(--stone-600,#57534e)}
      .l2-pillgrp2{display:inline-flex;align-items:center;background:var(--stone-100,#f5f5f4);border-radius:999px;padding:3px;gap:2px}
      .l2-pillgrp2 button{border:0;background:transparent;color:var(--stone-700,#44403c);width:28px;height:28px;border-radius:999px;cursor:pointer;display:flex;align-items:center;justify-content:center;font-size:11px}
      .l2-pillgrp2 button svg{width:14px;height:14px}
      .l2-pillgrp2 button:hover{background:#fff}
      .l2-pillgrp2 button.l2-mute{color:#dc2626}
      .l2-pillgrp2 button.active{background:#fff;box-shadow:inset 0 0 0 1.5px currentColor}
      .l2-filter-row.locked{opacity:.35;pointer-events:none}
      /* EEG/ECG/EMG breakdown cards below the scope — same dark radar + band/HRV/tension layout
         Live Session (L1) uses (tabs/session2.php), just re-scoped under l2- so this page stays
         self-contained; painted by the same tick data via assets/js/views/session.js. */
      .l2-radar-dark{background:#14161b;border-radius:14px;padding:18px 12px 14px;display:grid;grid-template-columns:1fr 1fr;gap:12px}
      .l2-radar-dark .l2-r{text-align:center;min-width:0}
      .l2-radar-dark .l2-r canvas{width:100%;max-width:240px;aspect-ratio:1/1;display:block;margin:0 auto}
      .l2-radar-dark .l2-cap{font-size:12.5px;font-weight:700;letter-spacing:.3px;color:#e3b94c;margin-top:10px}
      @media (max-width:640px){.l2-radar-dark{grid-template-columns:1fr}}
    </style>
    <!-- ================= LIVE SESSION (L2) ================= -->
    <!-- Chords-Web–style control bar: same device/engine as Live Session (L1) — drives
         assets/js/engine/session-engine.js + assets/js/session-extras.js via its own view layer
         (assets/js/views/session.js) — the raw oscilloscope rows were dropped per request, only
         the floating Chords-Web–style control capsule remains, above the same EEG/ECG/EMG detail
         cards Live Session (L1) shows. -->
    <section class="view" id="view-session">
      <div class="l2-top">
        <div class="l2-top-l"><div class="l2-top-ic">◈</div><div><h2>Live Session</h2><p>Chords-Web–style control bar — same device connection and recording as Live Session.</p></div></div>
        <div id="l2LiveStatus"><span class="pill ok">Idle</span></div>
      </div>

      <div class="l2-setup no-print">
        <div class="field"><label><span class="fi">👤</span>Customer</label><div class="selwrap"><select id="l2SelPart"></select></div></div>
        <div class="field"><label><span class="fi">🕐</span>Duration</label><div class="selwrap"><select id="l2SelDur"><option value="300">5 min</option><option value="600" selected>10 min</option><option value="900">15 min</option><option value="1200">20 min</option><option value="1800">30 min</option></select></div></div>
        <div class="field" style="flex:0"><div class="timer"><span class="fi">⏱</span><span id="l2Timer">00:00</span></div></div>
      </div>

      <div class="l2-scope" id="l2Scope">
        <div class="l2-toolbar no-print">
          <div class="l2-pill"><button type="button" class="l2-btn" id="l2BtnConnect">⌁ Connect</button></div>
          <div class="l2-pill"><button type="button" class="l2-btn" id="l2BtnStart">▶ Start</button></div>
          <div class="l2-pill"><button type="button" class="l2-btn l2-btn-danger" id="l2BtnStop">■ End</button></div>

          <!-- Source popover: swapped in for Chords-Web's own board-select dropdown; anchored to its
               own button's pill so it opens directly above "Chords Visualizer", not the whole bar. -->
          <div class="l2-pill l2-pop-anchor">
            <button type="button" class="l2-btn" id="l2BtnSrc">◈ Chords Visualizer ⌄</button>
            <div class="l2-pop l2-src" id="l2SrcPop">
              <h4>Source</h4>
              <div class="row"><label>Board</label><div class="selwrap"><select id="l2SelSrc"><option value="ble">NPG Lite (Bluetooth)</option><option value="usb">USB (auto-detects board)</option></select></div></div>
            </div>
          </div>

          <div class="l2-pill"><button type="button" class="l2-btn" id="l2BtnSnap" title="Save the current scope view as a PNG">⧉</button></div>

          <!-- Filter popover: reuses the same master+per-channel mute/EEG/EMG/ECG pill rows as L1 -->
          <div class="l2-pill l2-pop-anchor">
            <button type="button" class="l2-btn" id="l2BtnFilter">▤ Filter</button>
            <div class="l2-pop l2-filter" id="l2FilterPop">
              <h4>Channel Filter</h4>
              <div class="l2-filter-rows" id="l2FilterRows">
                <?php
                  $l2Icons = [
                    'mute' => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><line x1="5.6" y1="5.6" x2="18.4" y2="18.4"/></svg>',
                    'emg'  => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5.5 15c0-4.5 2-8 5.3-8 1.8 0 2.7 1 2.7 2.4 0 1-.5 1.8-1.4 2.3 2 .4 3.4 2 3.4 4.3 0 2.9-2.1 5-5 5-3 0-5-2.1-5-6z"/></svg>',
                    'eeg'  => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4.2C7 4.2 5.4 5.7 5.4 7.5c0 .7.2 1.3.6 1.8-1.2.5-2 1.7-2 3.1 0 1.2.6 2.3 1.5 3-.3.5-.5 1.1-.5 1.8 0 2 1.6 3.6 3.6 3.6.5 0 1-.1 1.4-.3.5.8 1.4 1.3 2.4 1.3V4.2H9z"/><path d="M15 4.2c2 0 3.6 1.5 3.6 3.3 0 .7-.2 1.3-.6 1.8 1.2.5 2 1.7 2 3.1 0 1.2-.6 2.3-1.5 3 .3.5.5 1.1.5 1.8 0 2-1.6 3.6-3.6 3.6-.5 0-1-.1-1.4-.3-.5.8-1.4 1.3-2.4 1.3V4.2h3.4z"/></svg>',
                    'ecg'  => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20s-7.2-4.5-9.4-8.9C1.3 8 3 4.8 6.3 4.8c1.8 0 3.1 1 3.7 2.3.6-1.3 1.9-2.3 3.7-2.3 3.3 0 5 3.2 3.7 6.3C19.2 15.5 12 20 12 20z"/></svg>',
                  ];
                  foreach (['0'=>'⁙','1'=>'CH1','2'=>'CH2','3'=>'CH3'] as $ch => $label) {
                    echo '<div class="l2-filter-row" data-row-ch="'.$ch.'"><div class="l2-filter-label">'.$label.'</div><div class="l2-pillgrp2">';
                    echo '<button type="button" class="l2-mute" data-ch="'.$ch.'" title="Mute">'.$l2Icons['mute'].'</button>';
                    foreach (['emg','eeg','ecg'] as $t) {
                      echo '<button type="button" class="l2-type" data-ch="'.$ch.'" data-type="'.$t.'" title="'.strtoupper($t).'">'.$l2Icons[$t].'</button>';
                    }
                    echo '</div></div>';
                  }
                ?>
              </div>
            </div>
          </div>

          <!-- Settings popover: zoom / time-base, same sweep controls L1 exposes above its scope card -->
          <div class="l2-pill l2-pop-anchor">
            <button type="button" class="l2-btn" id="l2BtnSettings">⚙</button>
            <div class="l2-pop l2-set" id="l2SetPop">
              <h4>Scope Settings</h4>
              <div class="row"><label>Zoom</label><input type="range" id="l2Zoom" min="0.3" max="4" step="0.1" value="1"></div>
              <div class="row"><label>Time base</label><div class="selwrap"><select id="l2TimeBase"><option value="2">2 s</option><option value="4" selected>4 s</option><option value="8">8 s</option></select></div></div>
            </div>
          </div>

        </div>
      </div>

      <!-- Same mental-state ring/timeline/legend as Live Session (L1) — same classify()/calmScore()
           math from assets/js/engine/session-engine.js, computed un-gated by session.js's own
           paintTick() the same way it already un-gates the EEG bands and ECG HRV stats below. -->
      <div class="card" id="l2StateCard" style="margin-top:14px">
        <div class="state-box">
          <div class="state-ring" id="l2StateRing"><b id="l2StateScore">--</b></div>
          <div class="state-txt"><div class="big" id="l2StateName">Waiting for signal</div><div class="sm" id="l2StateDesc">Connect the device and press Start for a live reading.</div></div>
        </div>
        <div class="timeline" id="l2LiveTimeline"></div>
        <div class="legend"><span style="--c:#16a34a">Relaxed</span><span style="--c:#7c3aed">Happy</span><span style="--c:#2563eb">Focused</span><span style="--c:#a8a29e">Neutral</span><span style="--c:#d97706">Mild stress</span><span style="--c:#dc2626">Stressed</span></div>
      </div>

      <!-- Same stat row as Live Session (L1): Heart Rate / HRV / Alpha-Beta / Calm Score. -->
      <div class="stat-row" style="margin-top:14px">
        <div class="stat t-hr explain-hint" onclick="explainStat('hr')" title="Click to see how this is calculated"><div class="sic">♥</div><div class="body"><div class="l">Heart Rate</div><div class="v" id="l2Bpm">--<small>bpm</small></div><div class="d" id="l2BpmRange">low -- · high --</div></div></div>
        <div class="stat t-hrv explain-hint" onclick="explainStat('hrv')" title="Click to see how this is calculated"><div class="sic">∿</div><div class="body"><div class="l">HRV (RMSSD)</div><div class="v" id="l2HrvStat">--<small>ms</small></div><div class="d" id="l2HrvRange">SDNN -- · pNN50 --</div></div></div>
        <div class="stat t-ab explain-hint" onclick="explainStat('ab')" title="Click to see how this is calculated"><div class="sic">◆</div><div class="body"><div class="l">Alpha / Beta</div><div class="v" id="l2AB">--</div><div class="d">Relaxation vs. activation</div></div></div>
        <div class="stat t-calm explain-hint" onclick="explainStat('calm')" title="Click to see how this is calculated"><div class="sic">☀</div><div class="body"><div class="l">Calm Score</div><div class="v" id="l2Calm">--<small>/100</small></div><div class="d" id="l2CalmD">Composite of HRV + EEG</div></div><div class="calm-ring" id="l2CalmRing"><b id="l2CalmRingV">--</b></div></div>
      </div>

      <!-- Same per-signal breakdown as Live Session (L1): band powers for EEG, SDNN/RMSSD/pNN50
           for ECG, tension index for EMG — computed by session-engine.js's tick / session-extras.js,
           painted here by assets/js/views/session.js's own paintTick(). -->
      <div class="card" id="l2BandsCard" style="margin-top:14px">
        <h3>EEG — Brain <span class="sub"><span id="l2EegChanLabel">no channel assigned</span> · Relative power per band</span> <span class="pill" id="l2EegQ" style="margin-left:8px">—</span></h3>
        <div class="l2-radar-dark">
          <div class="l2-r"><canvas id="l2RadarL"></canvas><div class="l2-cap">Left Hemisphere</div></div>
          <div class="l2-r"><canvas id="l2RadarR"></canvas><div class="l2-cap">Right Hemisphere</div></div>
        </div>
        <div id="l2EegTrace" style="margin-top:12px"></div>
        <div class="bands" id="l2Bands"></div>
      </div>

      <div class="card" id="l2EcgDetailCard" style="margin-top:14px">
        <h3>ECG — Heart <span class="sub"><span id="l2EcgChanLabel">no channel assigned</span> · Heart-rate variability</span> <span class="pill" id="l2EcgQ" style="margin-left:8px">—</span></h3>
        <div id="l2EcgTrace"></div>
        <div class="hrv-row">
          <div class="h explain-hint" onclick="explainStat('hrv','sdnn')" title="Click to see how this is calculated"><div class="n">SDNN</div><div class="p" id="l2Sdnn">--<small> ms</small></div></div>
          <div class="h explain-hint" onclick="explainStat('hrv','rmssd')" title="Click to see how this is calculated"><div class="n">RMSSD</div><div class="p" id="l2Rmssd">--<small> ms</small></div></div>
          <div class="h explain-hint" onclick="explainStat('hrv','pnn50')" title="Click to see how this is calculated"><div class="n">PNN50</div><div class="p" id="l2Pnn">--<small> %</small></div></div>
        </div>
      </div>

      <div class="card" id="l2EmgDetailCard" style="margin-top:14px;display:none">
        <h3>EMG — Muscle <span class="sub"><span id="l2EmgChanLabel"><span class="chan-badge">channel 3</span></span> · Tension</span> <span class="pill" id="l2EmgQ" style="margin-left:8px">—</span></h3>
        <div id="l2EmgTrace"></div>
        <div class="hrv-row" style="grid-template-columns:repeat(4,1fr)">
          <div class="h explain-hint" onclick="explainStat('emg','idx')" title="Click to see how this is calculated"><div class="n" id="l2Ch3L1">Muscle tension index</div><div class="p" id="l2Ch3V1">--</div></div>
          <div class="h explain-hint" onclick="explainStat('emg','drop')" title="Click to see how this is calculated"><div class="n" id="l2Ch3L2">Tension drop vs start</div><div class="p" id="l2Ch3V2">--</div></div>
          <div class="h explain-hint" onclick="explainStat('emg','relax')" title="Click to see how this is calculated"><div class="n" id="l2Ch3L3">Time to relax</div><div class="p" id="l2Ch3V3">--</div></div>
          <div class="h explain-hint" onclick="explainStat('emg','spikes')" title="Click to see how this is calculated"><div class="n" id="l2Ch3L4">Spikes</div><div class="p" id="l2Ch3V4">--</div></div>
        </div>
      </div>
    </section>
