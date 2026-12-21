<?php
require_once __DIR__.'/config.php';
require_once __DIR__.'/includes/page.php';
render_page('participants', __DIR__.'/tabs/participants.php',
  [__DIR__.'/modals/customer.php', __DIR__.'/modals/customer-view.php', __DIR__.'/modals/note.php'],
  ['assets/js/views/participants.js'],
  ['participants','sessions','notes']);
