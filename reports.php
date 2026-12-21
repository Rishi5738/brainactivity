<?php
require_once __DIR__.'/config.php';
require_once __DIR__.'/includes/page.php';
render_page('reports', __DIR__.'/tabs/reports.php', [__DIR__.'/modals/explain.php'], ['assets/js/views/reports.js'], ['participants','sessions','questionnaires','notes']);
