<?php
require_once __DIR__.'/config.php';
require_once __DIR__.'/includes/page.php';
render_page('group', __DIR__.'/tabs/group.php', [], ['assets/js/views/group.js'], ['participants','sessions']);
