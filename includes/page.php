<?php
// Shared page renderer for the multi-page app: each entry file (session.php,
// customers.php, …) calls render_page() naming only its own tab, modals,
// scripts and data needs — unlike the old index.php, which required every
// tab and loaded every script on every URL.

$NS_VIEW_TITLES = [
  'dashboard' => 'Overview', 'session' => 'Live Session',
  'group' => 'Facilitator View', 'participants' => 'Customers', 'sessions' => 'Session History',
  'reports' => 'Reports', 'compare' => 'Comparison Reports', 'settings' => 'Settings',
];

$NS_VIEW_URLS = [
  'dashboard' => 'index.php', 'session' => 'session.php',
  'group' => 'facilitator-view.php', 'participants' => 'customers.php', 'sessions' => 'sessions.php',
  'reports' => 'reports.php', 'compare' => 'comparison-reports.php', 'settings' => 'settings.php',
];

/**
 * @param string       $view     One of the keys in $NS_VIEW_TITLES/$NS_VIEW_URLS.
 * @param string|array $tabFile  Absolute path to this page's tabs/*.php fragment, or an array of
 *                                paths when the page needs more than one (e.g. sessions.php also
 *                                needs report.php's detail-view fragment, toggled client-side by the
 *                                same page's JS rather than a separate URL). The FIRST file's
 *                                `<section class="view" id="view-...">` is marked active on render;
 *                                any others stay hidden until the page's own JS adds `.active`.
 * @param array  $modals   Absolute paths to this page's modal partials (login modal is always added).
 * @param array  $scripts  Local asset paths (e.g. 'assets/js/views/participants.js') or full URLs
 *                         (e.g. a CDN script) to load after core-utils.js and app-sync.js.
 * @param array  $want     Data collections this page needs from api/load.php (['participants','sessions',...]).
 */
function render_page(string $view, $tabFile, array $modals, array $scripts, array $want = []): void
{
    global $NS_VIEW_TITLES, $NS_VIEW_URLS, $pdo;
    if (session_status() === PHP_SESSION_ACTIVE) {
        session_write_close();
    }
    $navActive = fn($v) => $view === $v ? ' active' : '';

    // Custom branding (logo/icon/site name), set from Settings → Branding. Read straight from the
    // DB so it's available on every server-rendered page, not just after the client JS loads.
    $brand = ['logo' => null, 'icon' => null, 'siteName' => 'NeuroSense'];
    if (isset($pdo)) {
        try {
            $row = $pdo->query('SELECT data FROM settings WHERE id = 1')->fetch();
            if ($row) {
                $data = json_decode($row['data'], true);
                if (!empty($data['settings']['logo'])) $brand['logo'] = $data['settings']['logo'];
                if (!empty($data['settings']['icon'])) $brand['icon'] = $data['settings']['icon'];
                if (!empty($data['settings']['siteName'])) $brand['siteName'] = $data['settings']['siteName'];
            }
        } catch (Throwable $e) {}
    }

    if (!in_array(__DIR__ . '/../modals/login.php', $modals, true)) {
        $modals[] = __DIR__ . '/../modals/login.php';
    }

    $tabFiles = is_array($tabFile) ? $tabFile : [$tabFile];
?>
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title><?php echo htmlspecialchars($brand['siteName']); ?> — <?php echo htmlspecialchars($NS_VIEW_TITLES[$view] ?? 'Overview'); ?></title>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600&display=swap" rel="stylesheet" media="print" onload="this.media='all'">
<link rel="stylesheet" href="assets/css/app.css?v=<?php echo filemtime(__DIR__ . '/../assets/css/app.css'); ?>">
<script>if(location.protocol.indexOf('http')===0&&location.search.indexOf('demo')===-1)document.documentElement.classList.add('ns-loading');</script>
<link rel="icon" id="faviconLink" href="<?php echo $brand['icon'] ? htmlspecialchars($brand['icon']) . '?v=' . (int)@filemtime(__DIR__ . '/../' . $brand['icon']) : ''; ?>">
</head>
<body>
<!-- Mobile-only top bar: stays visible (and the drawer's hamburger stays reachable) even while
     the sidebar itself is slid off-canvas below. Hidden entirely on desktop. -->
<div class="mobile-topbar" id="mobileTopbar">
  <button type="button" class="nav-toggle" id="navToggle" aria-label="Menu" onclick="document.querySelector('.sidebar').classList.add('open');document.getElementById('navBackdrop').classList.add('open')">☰</button>
  <span class="mobile-topbar-title"><?php echo htmlspecialchars($brand['siteName']); ?></span>
</div>
<!-- Dims the page behind the drawer on mobile; tapping it (or a nav link) closes the drawer. -->
<div class="nav-backdrop" id="navBackdrop" onclick="document.querySelector('.sidebar').classList.remove('open');this.classList.remove('open')"></div>
<div class="app">
  <aside class="sidebar">
    <div class="brand">
      <img class="logo img" id="sidebarLogo" src="<?php echo $brand['logo'] ? htmlspecialchars($brand['logo']) . '?v=' . (int)@filemtime(__DIR__ . '/../' . $brand['logo']) : ''; ?>" alt="Logo" style="<?php echo $brand['logo'] ? '' : 'display:none'; ?>">
      <div class="logo" id="sidebarLogoDefault" style="<?php echo $brand['logo'] ? 'display:none' : ''; ?>">N</div>
      <div><h1 id="sidebarSiteName"><?php echo htmlspecialchars($brand['siteName']); ?></h1></div>
    </div>
    <nav class="nav" onclick="document.querySelector('.sidebar').classList.remove('open');document.getElementById('navBackdrop').classList.remove('open')">
      <a class="<?php echo ltrim($navActive('dashboard')); ?>" href="<?php echo $NS_VIEW_URLS['dashboard']; ?>"><span class="ic">◉</span>Overview</a>
      <div class="nav-label">Customers</div>
      <a class="<?php echo ltrim($navActive('participants')); ?>" href="<?php echo $NS_VIEW_URLS['participants']; ?>"><span class="ic">◔</span>Customers</a>
      <div class="nav-label">Sessions</div>
      <a class="<?php echo ltrim($navActive('session')); ?>" href="<?php echo $NS_VIEW_URLS['session']; ?>"><span class="ic">◈</span>Live Session</a>
      <a class="<?php echo ltrim($navActive('sessions')); ?>" href="<?php echo $NS_VIEW_URLS['sessions']; ?>"><span class="ic">≡</span>Session History</a>
      <a class="<?php echo ltrim($navActive('group')); ?>" href="<?php echo $NS_VIEW_URLS['group']; ?>"><span class="ic">⊞</span>Facilitator View</a>
      <div class="nav-label">Reports</div>
      <a class="<?php echo ltrim($navActive('reports')); ?>" href="<?php echo $NS_VIEW_URLS['reports']; ?>"><span class="ic">▤</span>Reports</a>
      <a class="<?php echo ltrim($navActive('compare')); ?>" href="<?php echo $NS_VIEW_URLS['compare']; ?>"><span class="ic">⇄</span>Comparison Reports</a>
      <div class="nav-label">Administration</div>
      <a class="<?php echo ltrim($navActive('settings')); ?>" href="<?php echo $NS_VIEW_URLS['settings']; ?>"><span class="ic">⚙</span>Settings</a>
    </nav>
    <div id="userChip" style="display:none;background:var(--stone-800);border-radius:8px;padding:10px;margin-bottom:10px;font-size:12px;flex-shrink:0">
      <div style="color:var(--stone-500);font-size:10.5px;text-transform:uppercase;letter-spacing:.5px">Signed in</div>
      <div id="userName" style="color:#fff;font-weight:600;margin:3px 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis"></div>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:6px">
        <span class="pill info" id="userRole" style="flex-shrink:0"></span>
        <button class="btn sm" style="padding:3px 10px;flex-shrink:0" onclick="doLogout()">Sign out</button>
      </div>
    </div>
    <div class="side-foot">Wellness biofeedback tool.<br>Not a medical device.</div>
  </aside>

  <main class="main">
    <div class="ns-skel-screen" id="nsSkelScreen" aria-hidden="true">
      <div style="margin-bottom:18px"><div class="skel skel-title"></div><div class="skel skel-sub"></div></div>
      <?php if ($view === 'session'): ?>
        <div class="card" style="margin-bottom:14px"><div class="grid g4"><div class="skel" style="height:38px"></div><div class="skel" style="height:38px"></div><div class="skel" style="height:38px"></div><div class="skel" style="height:38px"></div></div></div>
        <div class="skel-dark" style="height:68px;margin-bottom:14px"></div>
        <div class="stat-row" style="margin-bottom:14px">
          <?php for ($k = 0; $k < 4; $k++): ?><div class="stat"><div class="skel" style="width:40px;height:40px;border-radius:10px;flex-shrink:0"></div><div class="body"><div class="skel skel-line" style="width:55%;margin-bottom:8px"></div><div class="skel" style="height:22px;width:70%"></div></div></div><?php endfor; ?>
        </div>
        <div class="card" style="margin-bottom:14px"><div class="skel skel-line" style="width:160px;margin-bottom:12px"></div><div class="skel skel-chart"></div></div>
        <div class="card"><div class="skel skel-line" style="width:140px;margin-bottom:12px"></div><div class="skel" style="height:110px"></div></div>
      <?php elseif ($view === 'dashboard'): ?>
        <div class="grid g4" style="margin-bottom:14px">
          <?php for ($k = 0; $k < 4; $k++): ?><div class="kpi"><div class="skel skel-line" style="width:55%;margin-bottom:10px"></div><div class="skel" style="height:28px;width:45%;margin-bottom:8px"></div><div class="skel skel-line" style="width:70%"></div></div><?php endfor; ?>
        </div>
        <div class="grid g2">
          <div class="card"><div class="skel skel-line" style="width:150px;margin-bottom:14px"></div><?php for ($r = 0; $r < 5; $r++): ?><div class="skel-row"><div class="skel skel-line"></div><div class="skel skel-pill"></div><div class="skel skel-line"></div><div class="skel skel-line" style="width:48px;justify-self:end"></div></div><?php endfor; ?></div>
          <div class="card"><div class="skel skel-line" style="width:170px;margin-bottom:14px"></div><div class="skel skel-chart"></div></div>
        </div>
      <?php elseif ($view === 'group'): ?>
        <div class="card" style="margin-bottom:14px"><div class="grid g3"><div class="skel" style="height:38px"></div><div class="skel" style="height:38px"></div><div class="skel" style="height:38px"></div></div></div>
        <div class="grid g3">
          <?php for ($k = 0; $k < 6; $k++): ?><div class="ptile"><div class="ptop"><div class="skel" style="width:38px;height:38px;border-radius:50%"></div><div style="flex:1"><div class="skel skel-line" style="width:65%;margin-bottom:6px"></div><div class="skel skel-line" style="width:40%"></div></div></div><div class="skel" style="height:28px;width:38%;margin:14px 0 8px"></div><div class="skel skel-line" style="width:85%"></div></div><?php endfor; ?>
        </div>
      <?php else: ?>
        <div class="card" style="margin-bottom:14px"><div class="grid g3"><div class="skel" style="height:38px"></div><div class="skel" style="height:38px"></div><div class="skel" style="height:38px"></div></div></div>
        <div class="card">
          <div class="skel skel-line" style="width:180px;margin-bottom:14px"></div>
          <?php for ($r = 0; $r < 6; $r++): ?><div class="skel-row"><div class="skel skel-line"></div><div class="skel skel-line"></div><div class="skel skel-pill"></div><div class="skel skel-line" style="width:60px;justify-self:end"></div></div><?php endfor; ?>
        </div>
      <?php endif; ?>
    </div>
<?php
    // Each tabs/*.php fragment is a self-contained `<section class="view" id="view-X">…</section>`.
    // There's no client-side router, so the FIRST fragment's own section is forced active by
    // rewriting its opening tag after rendering; any further fragment (e.g. report.php alongside
    // sessions.php) stays hidden until that page's own JS adds the class, since it's a same-page detail
    // view rather than a second navigable page.
    foreach ($tabFiles as $i => $file) {
        ob_start();
        require $file;
        $html = ob_get_contents();
        ob_end_clean();
        if ($i === 0) {
            $html = preg_replace('/class="view"/', 'class="view active"', $html, 1);
        }
        echo $html;
    }
?>
  </main>
</div>

<?php foreach ($modals as $modal) require $modal; ?>

<div class="toast" id="toast"></div>

<script>const NS_INITIAL_VIEW=<?php echo json_encode($view); ?>;const NS_WANT=<?php echo json_encode($want); ?>;</script>
<script src="assets/js/core-utils.js?v=<?php echo filemtime(__DIR__ . '/../assets/js/core-utils.js'); ?>"></script>
<script src="assets/js/app-sync.js?v=<?php echo filemtime(__DIR__ . '/../assets/js/app-sync.js'); ?>"></script>
<?php foreach ($scripts as $script):
    $isLocal = !preg_match('#^https?://#', $script);
    $src = $isLocal ? $script . '?v=' . filemtime(__DIR__ . '/../' . $script) : $script;
?>
<script src="<?php echo $src; ?>"></script>
<?php endforeach; ?>
</body>
</html>
<?php
}
