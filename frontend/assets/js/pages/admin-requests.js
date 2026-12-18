(async () => {
  const $ = App.$; await App.ready; let page = 1;
  const ST = ['pending', 'under_review', 'active', 'fulfilled', 'cancelled'];
  $('#fBlood').innerHTML = '<option value="">All blood groups</option>' + ['A+','A-','B+','B-','AB+','AB-','O+','O-'].map(g => `<option>${g}</option>`).join('');
  async function load(p = 1) {
    page = p; const box = $('#body'); App.loading(box);
    try {
      const r = await App.api('/admin/requests', { query: { status: $('#fStatus').value, blood_group: $('#fBlood').value, urgency: $('#fUrgency').value, page, limit: 10 } });
      if (!r.data.length) { App.empty(box, 'No blood requests found.', 'fa-droplet-slash'); $('#pager').innerHTML = ''; return; }
      box.innerHTML = `<div class="table-responsive"><table class="table table-hover"><thead><tr><th>#</th><th>Blood</th><th>Units</th><th>Hospital / Location</th><th>Recipient</th><th>Urgency</th><th>Status</th><th>Created</th></tr></thead><tbody>${r.data.map(q => `<tr><td>${q.request_id}</td><td>${App.bloodChip(q.blood_group)}</td><td>${q.units_required}</td>
        <td>${App.esc(q.hospital_name)}<div class="small text-muted">${App.esc(q.sector_name)}, ${App.esc(q.city_name)}</div></td><td class="small">${App.esc(q.recipient_name)}</td><td>${App.badge('urgency', q.urgency_level)}</td>
        <td><select class="form-select form-select-sm" data-id="${q.request_id}" aria-label="Status of request ${q.request_id}">${ST.map(s => `<option value="${s}"${s === q.request_status ? ' selected' : ''}>${App.label('request', s)}</option>`).join('')}</select></td><td class="small">${App.fmtDateTime(q.created_at)}</td></tr>`).join('')}</tbody></table></div>`;
      App.pager($('#pager'), r.pagination, load);
    } catch (e) { App.errorBox(box, e.message); }
  }
  $('#body').addEventListener('change', async e => {
    const s = e.target.closest('select[data-id]'); if (!s) return;
    try { await App.api(`/requests/${s.dataset.id}/status`, { method: 'PUT', body: { request_status: s.value } }); App.toast(`Request #${s.dataset.id} set to ${App.label('request', s.value)}.`, 'success'); } catch (ex) { App.toast(ex.message, 'error'); load(page); }
  });
  ['fStatus', 'fBlood', 'fUrgency'].forEach(id => $('#' + id).addEventListener('change', () => load(1)));
  load(1);
})();
