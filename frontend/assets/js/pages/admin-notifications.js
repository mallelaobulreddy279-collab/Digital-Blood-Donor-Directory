(async () => {
  const $ = App.$; await App.ready;
  $('#bcForm').addEventListener('submit', async e => {
    e.preventDefault(); const btn = $('#bcBtn');
    if (!App.confirmBox('Send this in-app notification to the selected audience?')) return;
    App.busy(btn, true, 'Sending…');
    try { const r = await App.api('/admin/notifications', { method: 'POST', body: { audience: $('#bcAud').value, title: $('#bcTitle').value, message: $('#bcMsg').value } }); App.toast(r.message, 'success'); $('#bcForm').reset(); loadActivity(); }
    catch (ex) { App.toast(ex.message, 'error'); } finally { App.busy(btn, false); }
  });
  async function loadActivity() {
    const box = $('#actBody'); App.loading(box);
    try {
      const r = await App.api('/admin/activity', { query: { limit: 8 } });
      box.innerHTML = r.data.length ? `<div class="table-responsive"><table class="table table-sm"><thead><tr><th>When</th><th>Admin</th><th>Activity</th></tr></thead><tbody>${r.data.map(a => `<tr><td class="small text-nowrap">${App.fmtDateTime(a.created_at)}</td><td>${App.esc(a.admin_name)}</td><td>${App.esc(a.activity)}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">No activity yet.</div>';
    } catch (e) { App.errorBox(box, e.message); }
  }
  loadActivity();
})();
