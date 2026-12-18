(async () => {
  const $ = App.$; await App.ready;
  const picker = App.LocationPicker({ state: 'pState', district: 'pDistrict', city: 'pCity', sector: 'pSector' });
  $('#pBlood').innerHTML = ['A+','A-','B+','B-','AB+','AB-','O+','O-'].map(g => `<option>${g}</option>`).join('');
  $('#pLast').max = new Date().toISOString().slice(0, 10);
  let d;
  async function load() {
    const r = await App.api('/donors/profile'); d = r.data;
    $('#headName').textContent = d.full_name; $('#headBlood').innerHTML = App.bloodChip(d.blood_group, true);
    $('#headLoc').textContent = `${d.sector_name}, ${d.city_name}, ${d.district}, ${d.state}`;
    $('#headBadges').innerHTML = App.badge('contact', d.contact_status) + ' ' + App.badge('review', d.review_status) + (d.profile_verified ? ' <span class="badge-soft success"><i class="fa-solid fa-id-badge me-1"></i>Profile verified</span>' : '');
    $('#pName').value = d.full_name; $('#pPhone').value = d.phone; $('#pEmail').value = d.email; $('#pBlood').value = d.blood_group; $('#pLast').value = d.last_donation_date || '';
    await picker.set({ state: d.state, district: d.district, city_id: d.city_id, sector_id: d.sector_id });
    $('#memberSince').textContent = App.fmtDate(d.created_at);
  }
  $('#profileForm').addEventListener('submit', async e => {
    e.preventDefault(); const btn = $('#saveBtn'); App.busy(btn, true, 'Saving…'); const v = picker.values();
    try {
      if (!v.sector_id) throw new Error('Please select a complete location including the sector.');
      const r = await App.api('/donors/profile', { method: 'PUT', body: { full_name: $('#pName').value, phone: $('#pPhone').value, blood_group: $('#pBlood').value, sector_id: Number(v.sector_id), last_donation_date: $('#pLast').value || null } });
      App.toast(r.message, 'success'); await load();
    } catch (ex) { App.toast(ex.message, 'error'); } finally { App.busy(btn, false); }
  });
  try { await load(); } catch (e) { App.toast(e.message, 'error'); }
})();
