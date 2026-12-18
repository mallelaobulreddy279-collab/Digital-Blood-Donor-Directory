(async () => {
  const $ = App.$; await App.ready;
  try {
    const p = await App.api('/recipients/profile'); const s = p.data.stats;
    $('#rStats').innerHTML = [['fa-list-check', s.total, 'Total requests', ''], ['fa-bolt', s.open, 'Open requests', 'amber'], ['fa-circle-check', s.fulfilled, 'Fulfilled', 'green']]
      .map(x => `<div class="col-md-4"><div class="card-soft stat ${x[3]}"><div class="icon-box"><i class="fa-solid ${x[0]}"></i></div><div><div class="num">${x[1]}</div><div class="lbl">${x[2]}</div></div></div></div>`).join('');
  } catch (e) { App.toast(e.message, 'error'); }
  const rb = $('#recentReq'); App.loading(rb);
  try {
    const r = await App.api('/requests', { query: { limit: 5 } });
    if (!r.data.length) App.empty(rb, 'You have not submitted any requests yet.', 'fa-droplet');
    else rb.innerHTML = `<div class="table-responsive"><table class="table table-hover"><thead><tr><th>#</th><th>Blood</th><th>Hospital</th><th>Urgency</th><th>Status</th><th>Date</th></tr></thead><tbody>${r.data.map(q => `<tr><td>${q.request_id}</td><td>${App.bloodChip(q.blood_group)}</td><td>${App.esc(q.hospital_name)}<div class="small text-muted">${App.esc(q.sector_name)}, ${App.esc(q.city_name)}</div></td><td>${App.badge('urgency', q.urgency_level)}</td><td>${App.badge('request', q.request_status)}</td><td class="small">${App.fmtDate(q.created_at)}</td></tr>`).join('')}</tbody></table></div>`;
  } catch (e) { App.errorBox(rb, e.message); }
  const cb = $('#myContacts'); App.loading(cb);
  try {
    const r = await App.api('/contact-requests/sent');
    if (!r.data.length) return App.empty(cb, 'No contact requests yet. Search donors or wait for donors to respond to your request.', 'fa-address-book');
    cb.innerHTML = r.data.map(c => `<div class="p-3 border-bottom d-flex flex-wrap justify-content-between gap-2"><div class="d-flex gap-3 align-items-center">${App.bloodChip(c.blood_group, true)}<div><div class="fw-bold text-navy">${App.esc(c.donor_name)}</div><div class="small text-muted">${App.esc(c.sector_name)}, ${App.esc(c.city_name)} · ${App.fmtDate(c.created_at)}</div></div></div>
      <div class="text-end">${App.badge('contactReq', c.status)}${c.donor_phone ? `<div class="fw-bold mt-1"><i class="fa-solid fa-phone me-1 text-danger"></i><a href="tel:${App.esc(c.donor_phone)}">${App.esc(c.donor_phone)}</a></div>` : ''}</div></div>`).join('');
  } catch (e) { App.errorBox(cb, e.message); }
})();
