<?php
require_once __DIR__.'/config.php';
require_once __DIR__.'/includes/page.php';
render_page('compare', __DIR__.'/tabs/compare.php', [], ['assets/js/views/compare.js'], ['snapshots','sessions','participants']);
