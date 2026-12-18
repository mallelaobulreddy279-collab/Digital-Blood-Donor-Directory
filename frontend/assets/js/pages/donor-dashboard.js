(async () => {
  const $ = App.$; await App.ready;
  let profile;

  function renderProfile(d, reason) {
    $('#statusCards').innerHTML = `
      <div class="col-6 col-xl-3"><div class="card-soft stat"><div class="icon-box"><i class="fa-solid fa-droplet"></i></div><div><div class="num">${App.esc(d.blood_group)}</div><div class="lbl">Blood group</div></div></div></div>
      <div class="col-6 col-xl-3"><div class="card-soft stat navy"><div class="icon-box"><i class="fa-solid fa-location-dot"></i></div><div><div class="fw-bold text-navy">${App.esc(d.sector_name)}</div><div class="lbl">${App.esc(d.city_name)}</div></div></div></div>
      <div class="col-6 col-xl-3"><div class="card-soft stat green"><div class="icon-box"><i class="fa-solid fa-calendar-check"></i></div><div><div class="num">${d.days_since_last_donation === null ? '—' : d.days_since_last_donation}</div><div class="lbl">Days since last donation</div></div></div></div>
      <div class="col-6 col-xl-3"><div class="card-soft stat amber"><div class="icon-box"><i class="fa-solid fa-hand-holding-droplet"></i></div><div><div class="num">${App.esc(d.last_donation_date ? App.fmtDate(d.last_donation_date) : '—')}</div><div class="lbl">Last donation date</div></div></div></div>`;
    $('#statusBadges').innerHTML = App.badge('contact', d.contact_status) + ' ' + App.badge('review', d.review_status);
    const btn = $('#availBtn');
    const avail = d.availability_status === 'available';
    btn.className = 'btn ' + (avail ? 'btn-outline-primary' : 'btn-primary');
    btn.innerHTML = avail ? '<i class="fa-solid fa-pause me-2"></i>Mark me temporarily unavailable' : '<i class="fa-solid fa-play me-2"></i>Mark me available';
    btn.dataset.next = avail ? 'temporarily_unavailable' : 'available';
    $('#availReason').innerHTML = reason ? `<div class="notice mt-3"><i class="fa-solid fa-circle-info"></i>${App.esc(reason)}</div>` : '';
  }

  async function loadProfile() {
    const r = await App.api('/donors/profile'); profile = r.data; renderProfile(r.data, r.availability_block_reason);
  }

  async function loadRequests() {
    const box = $('#reqList'); App.loading(box);
    try {
      const r = await App.api('/requests/relevant');
      if (!r.data.length) return App.empty(box, 'No open emergency requests in your city right now.', 'fa-heart-circle-check');
      box.innerHTML = r.data.map(q => `<div class="p-3 border-bottom"><div class="d-flex gap-3 align-items-start">${App.bloodChip(q.blood_group, true)}<div class="flex-grow-1">
        <div class="fw-bold text-navy">${App.esc(q.hospital_name)}</div><div class="small text-muted"><i class="fa-solid fa-location-dot me-1"></i>${App.esc(q.sector)}, ${App.esc(q.city)}${q.in_my_sector ? ' <span class="badge-soft primary ms-1">In your sector</span>' : ''}</div>
        <div class="my-1">${App.badge('urgency', q.urgency_level)} ${App.badge('request', q.request_status)} <span class="small text-muted ms-1">${q.units_required} unit(s) · ${App.fmtDateTime(q.created_at)}</span></div>
        ${q.additional_info ? `<div class="small">${App.esc(q.additional_info)}</div>` : ''}</div>
        <div>${q.already_responded ? '<span class="badge-soft success">You responded</span>' : `<button class="btn btn-sm btn-primary" data-respond="${q.request_id}"><i class="fa-solid fa-hand me-1"></i>I can help</button>`}</div></div></div>`).join('');
    } catch (e) { App.errorBox(box, e.message); }
  }

  async function loadContacts() {
    const box = $('#contactList'); App.loading(box);
    try {
      const r = await App.api('/contact-requests/received');
      if (!r.data.length) return App.empty(box, 'No contact requests yet.', 'fa-address-book');
      box.innerHTML = r.data.map(c => `<div class="p-3 border-bottom"><div class="d-flex justify-content-between flex-wrap gap-2"><div><div class="fw-bold text-navy">${App.esc(c.requester_name)} <span class="small text-muted text-capitalize">(${App.esc(c.requester_role)})</span></div>
        <div class="small text-muted">${App.fmtDateTime(c.created_at)}</div>${c.message ? `<div class="small mt-1">“${App.esc(c.message)}”</div>` : ''}
        ${c.status === 'approved' ? `<div class="small mt-1"><i class="fa-solid fa-phone me-1"></i>${App.esc(c.requester_phone)}</div>` : ''}</div>
        <div class="text-end">${App.badge('contactReq', c.status)}${c.status === 'pending' ? `<div class="mt-2 d-flex gap-2"><button class="btn btn-sm btn-primary" data-answer="approved" data-id="${c.contact_id}">Approve</button><button class="btn btn-sm btn-outline-secondary" data-answer="declined" data-id="${c.contact_id}">Decline</button></div>` : ''}</div></div></div>`).join('');
    } catch (e) { App.errorBox(box, e.message); }
  }

  $('#availBtn').addEventListener('click', async ev => {
    const btn = ev.currentTarget; App.busy(btn, true);
    try { await App.api('/donors/availability', { method: 'PUT', body: { availability_status: btn.dataset.next } }); App.toast('Availability updated.', 'success'); App.busy(btn, false); await loadProfile(); }
    catch (e) { App.toast(e.message, 'error'); App.busy(btn, false); }
  });
  $('#reqList').addEventListener('click', async e => {
    const b = e.target.closest('[data-respond]'); if (!b) return;
    if (!App.confirmBox('Share your phone number with the recipient of this request?')) return;
    App.busy(b, true);
    try { const r = await App.api(`/requests/${b.dataset.respond}/respond`, { method: 'POST' }); App.toast(r.message, 'success'); loadRequests(); } catch (ex) { App.toast(ex.message, 'error'); App.busy(b, false); }
  });
  $('#contactList').addEventListener('click', async e => {
    const b = e.target.closest('[data-answer]'); if (!b) return;
    App.busy(b, true);
    try { await App.api('/contact-requests/' + b.dataset.id, { method: 'PUT', body: { status: b.dataset.answer } }); App.toast('Response saved.', 'success'); loadContacts(); } catch (ex) { App.toast(ex.message, 'error'); App.busy(b, false); }
  });
  try { await loadProfile(); } catch (e) { App.toast(e.message, 'error'); }
  loadRequests(); loadContacts();
})();
