(async () => {
  const $ = App.$; await App.ready; let page = 1, cur = null; const rows = new Map();
  $('#fBlood').innerHTML = '<option value="">All blood groups</option>' + ['A+','A-','B+','B-','AB+','AB-','O+','O-'].map(g => `<option>${g}</option>`).join('');
  const modal = new bootstrap.Modal($('#reviewModal'));
  async function load(p = 1) {
    page = p; const box = $('#body'); App.loading(box);
    try {
      const r = await App.api('/admin/donors', { query: { q: $('#fQ').value, blood_group: $('#fBlood').value, status: $('#fStatus').value, review: $('#fReview').value, page, limit: 10 } });
      rows.clear(); r.data.forEach(d => rows.set(String(d.donor_id), d));
      if (!r.data.length) { App.empty(box, 'No donors match your filters.', 'fa-user-slash'); $('#pager').innerHTML = ''; return; }
      box.innerHTML = `<div class="table-responsive"><table class="table table-hover"><thead><tr><th>Donor</th><th>Blood</th><th>Location</th><th>Last donation</th><th>Contact status</th><th>Review</th><th>Account</th><th></th></tr></thead><tbody>${r.data.map(d => `<tr>
        <td><div class="fw-semibold">${App.esc(d.full_name)}</div><div class="small text-muted">${App.esc(d.email)} · ${App.esc(d.phone)}</div></td><td>${App.bloodChip(d.blood_group)}</td>
        <td class="small">${App.esc(d.sector_name)}, ${App.esc(d.city_name)}</td><td class="small">${d.last_donation_date ? App.fmtDate(d.last_donation_date) + ' (' + d.days_since_last_donation + 'd)' : '—'}</td>
        <td>${App.badge('contact', d.contact_status)}</td><td>${App.badge('review', d.review_status)}</td><td>${App.badge('account', d.account_status)}</td>
        <td class="text-nowrap"><button class="btn btn-sm btn-outline-primary me-1" data-review="${d.donor_id}">Review</button>
        <button class="btn btn-sm btn-outline-secondary" data-toggle="${d.user_id}" data-to="${d.account_status === 'active' ? 'suspended' : 'active'}">${d.account_status === 'active' ? 'Suspend' : 'Activate'}</button></td></tr>`).join('')}</tbody></table></div>`;
      App.pager($('#pager'), r.pagination, load); $('#rule').textContent = r.eligibility_days;
    } catch (e) { App.errorBox(box, e.message); }
  }
  async function openReview(id) {
    cur = id; const det = rows.get(String(id)) || {};
    $('#mTitle').textContent = det.full_name || ('Donor #' + id); $('#mElig').value = det.eligibility_status || 'under_review';
    $('#mInfo').innerHTML = `${App.badge('contact', det.contact_status)} ${App.badge('review', det.review_status)}<div class="small text-muted mt-2">${App.esc(det.blood_group || '')} · ${App.esc(det.sector_name || '')}, ${App.esc(det.city_name || '')}</div>`;
    const h = await App.api(`/admin/donors/${id}/history`);
    $('#mHist').innerHTML = h.data.length ? h.data.map(x => `<tr><td>${App.fmtDate(x.donation_date)}</td><td>${App.esc(x.donation_location)}</td><td>${App.badge('donation', x.donation_status)}</td>
      <td class="text-nowrap"><button class="btn btn-sm btn-link p-0 me-2" data-don="${x.donation_id}" data-ds="verified">Verify</button><button class="btn btn-sm btn-link text-danger p-0" data-don="${x.donation_id}" data-ds="rejected">Reject</button></td></tr>`).join('') : '<tr><td colspan="4" class="text-muted">No donation records.</td></tr>';
    modal.show();
  }
  $('#body').addEventListener('click', async e => {
    const rv = e.target.closest('[data-review]'); const tg = e.target.closest('[data-toggle]');
    try {
      if (rv) await openReview(rv.dataset.review);
      if (tg) { if (!App.confirmBox(`${tg.dataset.to === 'suspended' ? 'Suspend' : 'Activate'} this account?`)) return; await App.api(`/admin/users/${tg.dataset.toggle}/status`, { method: 'PUT', body: { account_status: tg.dataset.to } }); App.toast('Account updated.', 'success'); load(page); }
    } catch (ex) { App.toast(ex.message, 'error'); }
  });
  $('#mHist').addEventListener('click', async e => {
    const b = e.target.closest('[data-don]'); if (!b) return;
    try { await App.api('/admin/donations/' + b.dataset.don, { method: 'PUT', body: { donation_status: b.dataset.ds } }); App.toast('Donation record updated.', 'success'); openReview(cur); } catch (ex) { App.toast(ex.message, 'error'); }
  });
  $('#mSave').addEventListener('click', async ev => {
    App.busy(ev.currentTarget, true);
    try { await App.api(`/admin/donors/${cur}/eligibility`, { method: 'PUT', body: { eligibility_status: $('#mElig').value } }); App.toast('Eligibility review recorded.', 'success'); modal.hide(); load(page); }
    catch (ex) { App.toast(ex.message, 'error'); } finally { App.busy(ev.currentTarget, false); }
  });
  $('#filters').addEventListener('submit', e => { e.preventDefault(); load(1); });
  ['fBlood', 'fStatus', 'fReview'].forEach(id => $('#' + id).addEventListener('change', () => load(1)));
  load(1);
})();
