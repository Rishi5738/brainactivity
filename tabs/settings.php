    <!-- ================= SETTINGS ================= -->
    <section class="view" id="view-settings">
      <div class="topbar"><div><h2>Settings</h2><p>User accounts, login management and branding.</p></div></div>
      <div class="card admin-only" id="usersCard" style="display:none"><h3>Users &amp; Roles <span class="sub">Admin manages logins; Assistants can run sessions and reports</span></h3>
        <table><thead><tr><th>Username</th><th>Name</th><th>Role</th><th>Status</th><th></th></tr></thead><tbody id="userRows"></tbody></table>
        <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;align-items:end">
          <div class="field"><label>Username</label><input id="nuUser" style="min-width:120px"></div><div class="field"><label>Name</label><input id="nuName" style="min-width:140px"></div>
          <div class="field"><label>Password</label><input id="nuPass" type="password" style="min-width:120px"></div><div class="field"><label>Role</label><select id="nuRole"><option value="assistant">Assistant</option><option value="admin">Admin</option></select></div>
          <button class="btn sm primary" onclick="addUser()">+ Add user</button></div></div>
      <div class="card admin-only" id="brandingCard" style="display:none;margin-top:14px">
        <h3>Branding <span class="sub">Site name, logo (sidebar) and icon (browser tab)</span></h3>
        <div class="field" style="margin-top:10px;max-width:320px">
          <label>Site name</label>
          <input id="brandSiteName" value="<?php echo htmlspecialchars($brand['siteName']); ?>" placeholder="NeuroSense">
        </div>
        <div style="display:flex;gap:32px;flex-wrap:wrap;margin-top:14px">
          <div class="field">
            <label>Logo (sidebar)</label>
            <div style="display:flex;align-items:center;gap:10px;margin-top:6px">
              <img id="brandLogoPreview" src="<?php echo htmlspecialchars($brand['logo'] ?? ''); ?>" style="width:44px;height:44px;border-radius:10px;object-fit:cover;background:var(--stone-100);<?php echo empty($brand['logo']) ? 'display:none' : ''; ?>">
              <input type="file" id="brandLogoFile" accept="image/png,image/jpeg,image/gif,image/webp">
            </div>
          </div>
          <div class="field">
            <label>Icon (browser tab)</label>
            <div style="display:flex;align-items:center;gap:10px;margin-top:6px">
              <img id="brandIconPreview" src="<?php echo htmlspecialchars($brand['icon'] ?? ''); ?>" style="width:28px;height:28px;border-radius:6px;object-fit:cover;background:var(--stone-100);<?php echo empty($brand['icon']) ? 'display:none' : ''; ?>">
              <input type="file" id="brandIconFile" accept="image/png,image/jpeg,image/gif,image/webp">
            </div>
          </div>
        </div>
        <div style="margin-top:14px;display:flex;gap:8px">
          <button class="btn primary" id="brandSaveBtn" type="button">Save</button>
          <button class="btn" id="brandResetBtn" type="button">Reset to default</button>
        </div>
        <p style="font-size:12px;color:var(--stone-500);margin-top:10px">PNG, JPG, GIF or WEBP, up to 2MB. Square images work best. Changes apply immediately — other open pages pick them up on their next reload.</p>
      </div>
    </section>
