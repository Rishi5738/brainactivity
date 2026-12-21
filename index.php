<?php
require_once __DIR__.'/config.php';
require_once __DIR__.'/includes/page.php';
render_page('dashboard', __DIR__.'/tabs/dashboard.php', [], ['assets/js/views/dashboard.js'], ['participants','sessions']);
