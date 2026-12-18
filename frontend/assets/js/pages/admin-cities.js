(async () => {
  const $ = App.$; await App.ready;
  async function load() {
    const box = $('#body'); App.loading(box);
    try {
      const r = await App.api('/admin/cities');
      box.innerHTML = `<div class="table-responsive"><table class="table table-hover"><thead><tr><th>City</th><th>District</th><th>State</th><th>Sectors</th><th>Donors</th><th></th></tr></thead><tbody>${r.data.map(c => `<tr><td class="fw-semibold">${App.esc(c.city_name)}</td><td>${App.esc(c.district)}</td><td>${App.esc(c.state)}</td><td>${c.sectors}</td><td>${c.donors}</td>
        <td><button class="btn btn-sm btn-outline-danger" data-del="${c.city_id}" data-name="${App.esc(c.city_name)}"><i class="fa-solid fa-trash"></i></button></td></tr>`).join('')}</tbody></table></div>`;
    } catch (e) { App.errorBox(box, e.message); }
  }
  $('#cityForm').addEventListener('submit', async e => {
    e.preventDefault(); const btn = $('#addBtn'); App.busy(btn, true, 'Adding…');
    try { await App.api('/admin/cities', { method: 'POST', body: { city_name: $('#cName').value, district: $('#cDistrict').value, state: $('#cState').value } }); App.toast('City added.', 'success'); $('#cityForm').reset(); load(); }
    catch (ex) { App.toast(ex.message, 'error'); } finally { App.busy(btn, false); }
  });
  $('#body').addEventListener('click', async e => {
    const b = e.target.closest('[data-del]'); if (!b) return;
    if (!App.confirmBox(`Delete city "${b.dataset.name}" and all its sectors?`)) return;
    try { await App.api('/admin/cities/' + b.dataset.del, { method: 'DELETE' }); App.toast('City deleted.', 'success'); load(); } catch (ex) { App.toast(ex.message, 'error'); }
  });
  load();
})();
