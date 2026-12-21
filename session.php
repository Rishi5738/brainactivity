<?php
require_once __DIR__.'/config.php';
require_once __DIR__.'/includes/page.php';
render_page('session', __DIR__.'/tabs/session.php',
  [__DIR__.'/modals/questionnaire.php', __DIR__.'/modals/explain.php'],
  ['assets/js/engine/session-engine.js', 'assets/js/session-extras.js',
   'assets/js/explain-stat.js', 'assets/js/views/session.js'],
  ['participants','sessions','settings']);
