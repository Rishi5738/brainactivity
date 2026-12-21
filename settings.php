<?php
require_once __DIR__.'/config.php';
require_once __DIR__.'/includes/page.php';
render_page('settings', __DIR__.'/tabs/settings.php', [], ['assets/js/views/settings.js'], []);
