<!-- login (shown only when served from the PHP backend) -->
<div class="modal-bg" id="loginModal" style="background:var(--stone-900)"><div class="modal" style="width:380px">
  <div class="brand" style="color:var(--stone-700);border-color:var(--stone-200)">
    <?php if (!empty($brand['logo'])): ?>
      <img class="logo img" src="<?php echo htmlspecialchars($brand['logo']); ?>?v=<?php echo (int)@filemtime(__DIR__ . '/../' . $brand['logo']); ?>" alt="Logo">
    <?php else: ?>
      <div class="logo">N</div>
    <?php endif; ?>
    <div><h1 style="color:var(--stone-900)"><?php echo htmlspecialchars($brand['siteName']); ?></h1></div>
  </div>
  <div class="field"><label>Username</label><input id="lgUser" autocomplete="username"></div>
  <div class="field"><label>Password</label><input id="lgPass" type="password" autocomplete="current-password" onkeydown="if(event.key==='Enter')doLogin()"></div>
  <div id="lgErr" style="color:var(--red);font-size:12.5px;min-height:16px;margin-bottom:6px"></div>
  <button class="btn primary" style="width:100%;justify-content:center" onclick="doLogin()">Sign in</button>
  <p style="font-size:11px;color:var(--stone-400);margin-top:12px;text-align:center">Wellness biofeedback tool · Not a medical device · © Zerame Infotech</p>
</div></div>
