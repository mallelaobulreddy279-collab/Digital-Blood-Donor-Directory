(async () => {
  const picker = App.LocationPicker({ state: 'hState', district: 'hDistrict', city: 'hCity', sector: 'hSector', anyLabel: 'Any state', anySector: 'Any sector' });
  picker.init().catch(e => App.toast(e.message, 'error'));
  App.$('#bloodGroupSel').innerHTML = '<option value="">Select blood group</option>' + ['A+','A-','B+','B-','AB+','AB-','O+','O-'].map(g => `<option>${g}</option>`).join('');
  App.$('#quickSearch').addEventListener('submit', e => {
    e.preventDefault();
    const v = picker.values(); const p = new URLSearchParams();
    const bg = App.$('#bloodGroupSel').value; if (bg) p.set('blood_group', bg);
    Object.entries(v).forEach(([k, x]) => { if (x) p.set(k, x); });
    location.href = '/search-donors.html?' + p.toString();
  });
  try {
    const r = await App.api('/public/stats');
    const d = r.data;
    const set = (id, n) => { const e = App.$('#' + id); if (e) e.textContent = n; };
    set('stDonors', d.donors); set('stAvail', d.available_donors); set('stCities', d.cities); set('stSectors', d.sectors);
  } catch (e) { /* stats are optional */ }
})();
