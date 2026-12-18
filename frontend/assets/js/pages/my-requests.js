(async () => {
  const $ = App.$; await App.ready; let page = 1;
  async function load(p = 1) {
    page = p; const box = $('#reqBody'); App.loading(box);
    try {
      const r = await App.api('/requests', { query: { status: $('#fStatus').value, page, limit: 8 } });
      if (!r.data.length) { App.empty(box, 'No requests found.', 'fa-droplet'); $('#pager').innerHTML = ''; return; }
      box.innerHTML = `<div class="table-responsive"><table class="table table-hover"><thead><tr><th>#</th><th>Blood</th><th>Units</th><th>Hospital / Location</th><th>Urgency</th><th>Status</th><th>Created</th><th></th></tr></thead><tbody>${r.data.map(q => {
        const open = ['pending', 'under_review', 'active'].includes(q.request_status);
        return `<tr><td>${q.request_id}</td><td>${App.bloodChip(q.blood_group)}</td><td>${q.units_required}</td><td>${App.esc(q.hospital_name)}<div class="small text-muted">${App.esc(q.sector_name)}, ${App.esc(q.city_name)}</div></td>
        <td>${App.badge('urgency', q.urgency_level)}</td><td>${App.badge('request', q.request_status)}</td><td class="small">${App.fmtDateTime(q.created_at)}</td>
        <td class="text-nowrap">${open ? `<button class="btn btn-sm btn-outline-primary me-1" data-st="fulfilled" data-id="${q.request_id}">Mark fulfilled</button><button class="btn btn-sm btn-outline-secondary" data-st="cancelled" data-id="${q.request_id}">Cancel</button>` : ''}</td></tr>`;
      }).join('')}</tbody></table></div>`;
      App.pager($('#pager'), r.pagination, load);
    } catch (e) { App.errorBox(box, e.message); }
  }
  $('#reqBody').addEventListener('click', async e => {
    const b = e.target.closest('[data-st]'); if (!b) return;
    if (!App.confirmBox(`Mark request #${b.dataset.id} as ${b.dataset.st}?`)) return;
    App.busy(b, true);
    try { await App.api(`/requests/${b.dataset.id}/status`, { method: 'PUT', body: { request_status: b.dataset.st } }); App.toast('Request updated.', 'success'); load(page); } catch (ex) { App.toast(ex.message, 'error'); App.busy(b, false); }
  });
  $('#fStatus').addEventListener('change', () => load(1));
  load(1);
})();
