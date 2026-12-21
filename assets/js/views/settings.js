/* =====================================================================
   Settings (settings.php) — Users & Roles lives in app-sync.js (admin
   account management); this file handles the Branding (site name, logo,
   icon) card. One "Save" button commits all three fields together and
   applies them immediately (sidebar, tab title, favicon) without a reload.
   ===================================================================== */
function uploadBrand(type, file) {
  const fd = new FormData();
  fd.append('file', file);
  return fetch('api/upload.php?type=' + type, { method: 'POST', credentials: 'same-origin', body: fd })
    .then(r => r.json().then(j => ({ ok: r.ok, j })))
    .then(({ ok, j }) => { if (!ok) throw new Error(j.error || (type === 'logo' ? 'Logo' : 'Icon') + ' upload failed'); return j.url });
}
function applySidebarLogo(url) {
  if (url) {
    $('sidebarLogo').src = url + '?v=' + Date.now();
    $('sidebarLogo').style.display = '';
    $('sidebarLogoDefault').style.display = 'none';
  } else {
    $('sidebarLogo').removeAttribute('src');
    $('sidebarLogo').style.display = 'none';
    $('sidebarLogoDefault').style.display = '';
  }
}
function applyFavicon(url) {
  const link = $('faviconLink');
  if (link) link.href = url ? url + '?v=' + Date.now() : '';
}
function applySiteName(name) {
  const shown = name || 'NeuroSense';
  if ($('sidebarSiteName')) $('sidebarSiteName').textContent = shown;
  const parts = document.title.split(' — ');
  document.title = shown + (parts.length > 1 ? ' — ' + parts.slice(1).join(' — ') : '');
}
function saveBranding() {
  const logoFile = $('brandLogoFile').files[0], iconFile = $('brandIconFile').files[0];
  const jobs = [];
  if (logoFile) jobs.push(uploadBrand('logo', logoFile).then(url => {
    settings.logo = url;
    $('brandLogoPreview').src = url + '?v=' + Date.now(); $('brandLogoPreview').style.display = ''; applySidebarLogo(url);
  }));
  if (iconFile) jobs.push(uploadBrand('icon', iconFile).then(url => {
    settings.icon = url;
    $('brandIconPreview').src = url + '?v=' + Date.now(); $('brandIconPreview').style.display = ''; applyFavicon(url);
  }));
  Promise.all(jobs).then(() => {
    const v = $('brandSiteName').value.trim();
    settings.siteName = v || undefined;
    DB.set('settings', settings);
    applySiteName(v);
    $('brandLogoFile').value = '';
    $('brandIconFile').value = '';
    toast('Branding saved');
  }).catch(e => toast(e.message));
}
function resetBranding() {
  if (!confirm('Reset the site name, logo and icon back to the defaults?')) return;
  Promise.all([
    fetch('api/upload.php?type=logo', { method: 'DELETE', credentials: 'same-origin' }),
    fetch('api/upload.php?type=icon', { method: 'DELETE', credentials: 'same-origin' }),
  ]).then(() => {
    delete settings.siteName;
    delete settings.logo;
    delete settings.icon;
    DB.set('settings', settings);
    $('brandSiteName').value = '';
    $('brandLogoPreview').style.display = 'none';
    $('brandLogoPreview').removeAttribute('src');
    $('brandIconPreview').style.display = 'none';
    $('brandIconPreview').removeAttribute('src');
    $('brandLogoFile').value = '';
    $('brandIconFile').value = '';
    applySidebarLogo(null);
    applyFavicon(null);
    applySiteName('');
    toast('Branding reset');
  }).catch(() => toast('Could not reset branding'));
}
document.addEventListener('ns:loaded', () => {
  const saveBtn = $('brandSaveBtn'), resetBtn = $('brandResetBtn'), siteName = $('brandSiteName');
  if (saveBtn) saveBtn.addEventListener('click', saveBranding);
  if (resetBtn) resetBtn.addEventListener('click', resetBranding);
  if (siteName) siteName.addEventListener('keydown', e => { if (e.key === 'Enter') saveBranding() });
});
