(async () => {
  const $ = App.$; await App.ready;
  const picker = App.LocationPicker({ state: 'qState', district: 'qDistrict', city: 'qCity', sector: 'qSector' });
  picker.init().catch(e => App.toast(e.message, 'error'));
  $('#qBlood').innerHTML = '<option value="">Select blood group</option>' + ['A+','A-','B+','B-','AB+','AB-','O+','O-'].map(g => `<option>${g}</option>`).join('');
  const err = $('#formError');
  $('#reqForm').addEventListener('submit', async e => {
    e.preventDefault(); err.classList.add('d-none'); const v = picker.values();
    if (!v.sector_id) { err.textContent = 'Please select the state, district, city and sector where the blood is needed.'; err.classList.remove('d-none'); return; }
    const btn = $('#reqBtn'); App.busy(btn, true, 'Submitting…');
    try {
      const r = await App.api('/requests', { method: 'POST', body: { blood_group: $('#qBlood').value, city_id: Number(v.city_id), sector_id: Number(v.sector_id), units_required: Number($('#qUnits').value),
        hospital_name: $('#qHospital').value, urgency_level: $('#qUrgency').value, additional_info: $('#qInfo').value } });
      App.toast(`Request #${r.data.request_id} submitted. ${r.data.donors_notified} donor(s) notified.`, 'success');
      setTimeout(() => location.href = '/recipient/my-requests.html', 900);
    } catch (ex) { err.textContent = ex.message; err.classList.remove('d-none'); App.busy(btn, false); }
  });
})();
