<?php
require_once __DIR__.'/config.php';
require_once __DIR__.'/includes/page.php';
render_page('sessions', [__DIR__.'/tabs/sessions.php', __DIR__.'/tabs/report.php'], [],
  ['assets/js/views/sessions-history.js'],
  ['sessions','participants']);
