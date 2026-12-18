(async () => {
  const BG = ['A+','A-','B+','B-','AB+','AB-','O+','O-'];
  const $ = App.$;
  $('#fBlood').innerHTML = '<option value="">Any blood group</option>' + BG.map(g => `<option>${g}</option>`).join('');
  const picker = App.LocationPicker({ state: 'fState', district: 'fDistrict', city: 'fCity', sector: 'fSector', anyLabel: 'Any state', anySector: 'Any sector' });
  const results = $('#results'), pagerEl = $('#pager'), summary = $('#summary');
  let page = 1, me = null, contactTarget = null;

  // Restore filters from the URL (used by the home-page quick search).
  const q0 = new URLSearchParams(location.search);
  try {
    await picker.init();
    if (q0.get('blood_group')) $('#fBlood').value = q0.get('blood_group');
    if (q0.get('state')) {
      $('#fState').value = q0.get('state'); $('#fState').dispatchEvent(new Event('change'));
      // wait for cascading loads to complete in order
      const wait = async (id, val) => { for (let i = 0; i < 40 && !(val && [...$('#' + id).options].some(o => o.value === val)); i++) await new Promise(r => setTimeout(r, 60)); if (val) $('#' + id).value = val; };
      if (q0.get('district')) { await wait('fDistrict', q0.get('district')); $('#fDistrict').dispatchEvent(new Event('change')); }
      if (q0.get('city_id')) { await wait('fCity', q0.get('city_id')); $('#fCity').dispatchEvent(new Event('change')); }
      if (q0.get('sector_id')) { await wait('fSector', q0.get('sector_id')); }
    }
  } catch (e) { App.toast(e.message, 'error'); }

  App.ready.then(u => { me = u; });

  function card(d) {
    const canContact = me && (me.role === 'donor' || me.role === 'recipient');
    let action;
    if (!me) action = `<a class="btn btn-sm btn-outline-primary w-100" href="/login.html?next=${encodeURIComponent('/search-donors.html')}"><i class="fa-solid fa-lock me-1"></i>Log in to request contact</a>`;
    else if (canContact) action = `<button class="btn btn-sm btn-primary w-100" data-contact="${d.donor_id}" data-name="${App.esc(d.display_name)}"><i class="fa-solid fa-phone me-1"></i>Request contact</button>`;
    else action = '<div class="small text-muted text-center">Administrators manage donors from the admin area.</div>';
    return `<div class="col-md-6 col-xl-4"><div class="card-soft donor-card fade-in">
      <div class="d-flex align-items-center gap-3 mb-3">${App.bloodChip(d.blood_group, true)}<div><div class="fw-bold text-navy">${App.esc(d.display_name)}</div>
      <div class="small text-muted"><i class="fa-solid fa-location-dot me-1"></i>${App.esc(d.sector)}, ${App.esc(d.city)}</div></div></div>
      <div class="d-flex flex-wrap gap-1 mb-3">${App.badge('contact', d.contact_status)}${App.badge('review', d.review_status)}${d.profile_verified ? '<span class="badge-soft success"><i class="fa-solid fa-id-badge me-1"></i>Profile verified</span>' : ''}</div>
      <div class="small text-muted mb-3">${d.days_since_last_donation === null ? 'No donation date recorded' : 'Last donation ' + d.days_since_last_donation + ' days ago'} · ${App.esc(d.district)}, ${App.esc(d.state)}</div>${action}</div></div>`;
  }

  async function run(p = 1) {
    page = p; App.loading(results, 'Searching donors…'); pagerEl.innerHTML = ''; summary.textContent = '';
    const v = picker.values();
    try {
      const r = await App.api('/donors', { query: { blood_group: $('#fBlood').value, state: v.state, district: v.district, city_id: v.city_id, sector_id: v.sector_id,
        cleared_only: $('#fCleared').checked ? '1' : '', sort: $('#fSort').value, order: $('#fOrder').value, page, limit: 9 } });
      if (!r.data.length) { App.empty(results, 'No donors match these filters right now. Try a different sector or widen your search to the whole city.', 'fa-user-slash'); return; }
      results.innerHTML = '<div class="row g-3">' + r.data.map(card).join('') + '</div>';
      summary.textContent = `${r.pagination.total} donor(s) found`;
      App.pager(pagerEl, r.pagination, run);
    } catch (e) { App.errorBox(results, e.message); }
  }

  $('#searchForm').addEventListener('submit', e => { e.preventDefault(); run(1); });
  $('#resetBtn').addEventListener('click', () => { $('#searchForm').reset(); picker.init(); results.innerHTML = ''; App.empty(results, 'Choose filters and press Search.', 'fa-magnifying-glass'); pagerEl.innerHTML = ''; summary.textContent = ''; });
  ['fSort', 'fOrder'].forEach(id => $('#' + id).addEventListener('change', () => run(1)));

  const modalEl = $('#contactModal'); const modal = new bootstrap.Modal(modalEl);
  results.addEventListener('click', e => {
    const b = e.target.closest('[data-contact]'); if (!b) return;
    contactTarget = b.dataset.contact; $('#contactName').textContent = b.dataset.name; $('#contactMsg').value = ''; modal.show();
  });
  $('#contactSend').addEventListener('click', async ev => {
    App.busy(ev.currentTarget, true, 'Sending…');
    try { const r = await App.api('/contact-requests', { method: 'POST', body: { donor_id: Number(contactTarget), message: $('#contactMsg').value } }); modal.hide(); App.toast(r.message, 'success'); }
    catch (e) { App.toast(e.message, 'error'); } finally { App.busy(ev.currentTarget, false); }
  });

  if ([...q0.keys()].length) run(1); else App.empty(results, 'Choose filters and press Search.', 'fa-magnifying-glass');
})();
