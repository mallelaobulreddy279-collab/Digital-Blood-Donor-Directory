(async () => {
  const $ = App.$; await App.ready; let page = 1;
  async function load(p = 1) {
    page = p; const box = $('#body'); App.loading(box);
    try {
      const r = await App.api('/admin/recipients', { query: { q: $('#fQ').value, page, limit: 10 } });
      if (!r.data.length) { App.empty(box, 'No recipients found.', 'fa-users-slash'); $('#pager').innerHTML = ''; return; }
      box.innerHTML = `<div class="table-responsive"><table class="table table-hover"><thead><tr><th>Name</th><th>Contact</th><th>Requests</th><th>Joined</th><th>Verified</th><th>Account</th><th></th></tr></thead><tbody>${r.data.map(u => `<tr><td class="fw-semibold">${App.esc(u.full_name)}</td>
        <td class="small">${App.esc(u.email)}<br>${App.esc(u.phone)}</td><td>${u.total_requests}</td><td class="small">${App.fmtDate(u.created_at)}</td>
        <td>${u.is_verified ? '<span class="badge-soft success">Verified</span>' : '<span class="badge-soft secondary">Not verified</span>'}</td><td>${App.badge('account', u.account_status)}</td>
        <td class="text-nowrap"><button class="btn btn-sm btn-outline-primary me-1" data-verify="${u.user_id}" data-v="${u.is_verified ? 0 : 1}">${u.is_verified ? 'Unverify' : 'Verify'}</button>
        <button class="btn btn-sm btn-outline-secondary" data-toggle="${u.user_id}" data-to="${u.account_status === 'active' ? 'suspended' : 'active'}">${u.account_status === 'active' ? 'Suspend' : 'Activate'}</button></td></tr>`).join('')}</tbody></table></div>`;
      App.pager($('#pager'), r.pagination, load);
    } catch (e) { App.errorBox(box, e.message); }
  }
  $('#body').addEventListener('click', async e => {
    const v = e.target.closest('[data-verify]'); const t = e.target.closest('[data-toggle]');
    try {
      if (v) { await App.api(`/admin/users/${v.dataset.verify}/verify`, { method: 'PUT', body: { is_verified: v.dataset.v === '1' } }); App.toast('Updated.', 'success'); load(page); }
      if (t) { if (!App.confirmBox(`${t.dataset.to === 'suspended' ? 'Suspend' : 'Activate'} this account?`)) return; await App.api(`/admin/users/${t.dataset.toggle}/status`, { method: 'PUT', body: { account_status: t.dataset.to } }); App.toast('Account updated.', 'success'); load(page); }
    } catch (ex) { App.toast(ex.message, 'error'); }
  });
  $('#filters').addEventListener('submit', e => { e.preventDefault(); load(1); });
  load(1);
})();
