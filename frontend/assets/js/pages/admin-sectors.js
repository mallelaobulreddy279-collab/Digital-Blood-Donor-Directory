(async () => {
  const $ = App.$; await App.ready;
  async function cities() {
    const r = await App.api('/admin/cities');
    const opts = r.data.map(c => `<option value="${c.city_id}">${App.esc(c.city_name)} (${App.esc(c.district)}, ${App.esc(c.state)})</option>`).join('');
    $('#sCity').innerHTML = '<option value="">Select city</option>' + opts; $('#fCity').innerHTML = '<option value="">All cities</option>' + opts;
  }
  async function load() {
    const box = $('#body'); App.loading(box);
    try {
      const r = await App.api('/admin/sectors', { query: { city_id: $('#fCity').value } });
      if (!r.data.length) return App.empty(box, 'No sectors found.', 'fa-map');
      box.innerHTML = `<div class="table-responsive"><table class="table table-hover"><thead><tr><th>Sector</th><th>City</th><th>District</th><th>Donors</th><th></th></tr></thead><tbody>${r.data.map(s => `<tr><td class="fw-semibold">${App.esc(s.sector_name)}</td><td>${App.esc(s.city_name)}</td><td>${App.esc(s.district)}</td><td>${s.donors}</td>
        <td><button class="btn btn-sm btn-outline-danger" data-del="${s.sector_id}" data-name="${App.esc(s.sector_name)}"><i class="fa-solid fa-trash"></i></button></td></tr>`).join('')}</tbody></table></div>`;
    } catch (e) { App.errorBox(box, e.message); }
  }
  $('#sectorForm').addEventListener('submit', async e => {
    e.preventDefault(); const btn = $('#addBtn'); App.busy(btn, true, 'Adding…');
    try { await App.api('/admin/sectors', { method: 'POST', body: { city_id: Number($('#sCity').value), sector_name: $('#sName').value } }); App.toast('Sector added.', 'success'); $('#sName').value = ''; load(); }
    catch (ex) { App.toast(ex.message, 'error'); } finally { App.busy(btn, false); }
  });
  $('#body').addEventListener('click', async e => {
    const b = e.target.closest('[data-del]'); if (!b) return;
    if (!App.confirmBox(`Delete sector "${b.dataset.name}"?`)) return;
    try { await App.api('/admin/sectors/' + b.dataset.del, { method: 'DELETE' }); App.toast('Sector deleted.', 'success'); load(); } catch (ex) { App.toast(ex.message, 'error'); }
  });
  $('#fCity').addEventListener('change', load);
  try { await cities(); } catch (e) { App.toast(e.message, 'error'); }
  load();
})();
