(async () => {
  const $ = App.$;
  const picker = App.LocationPicker({ state: 'rState', district: 'rDistrict', city: 'rCity', sector: 'rSector' });
  picker.init().catch(e => App.toast(e.message, 'error'));
  $('#rBlood').innerHTML = '<option value="">Select blood group</option>' + ['A+','A-','B+','B-','AB+','AB-','O+','O-'].map(g => `<option>${g}</option>`).join('');
  $('#rLast').max = new Date().toISOString().slice(0, 10);
  let role = 'donor';
  const setRole = r => { role = r; $('#donorFields').classList.toggle('d-none', r !== 'donor'); $$btn.forEach(b => { const on = b.dataset.role === r; b.classList.toggle('btn-primary', on); b.classList.toggle('btn-outline-primary', !on); }); };
  const $$btn = App.$$('[data-role]');
  $$btn.forEach(b => b.addEventListener('click', () => setRole(b.dataset.role)));
  setRole(App.qs('role') === 'recipient' ? 'recipient' : 'donor');

  const err = $('#formError');
  $('#regForm').addEventListener('submit', async e => {
    e.preventDefault(); err.classList.add('d-none');
    const pw = $('#rPass').value;
    if (pw !== $('#rPass2').value) { err.textContent = 'Passwords do not match.'; err.classList.remove('d-none'); return; }
    if (!$('#rAgree').checked) { err.textContent = 'Please accept the terms and privacy policy.'; err.classList.remove('d-none'); return; }
    const body = { role, full_name: $('#rName').value, email: $('#rEmail').value, phone: $('#rPhone').value, password: pw };
    if (role === 'donor') { const v = picker.values(); Object.assign(body, { blood_group: $('#rBlood').value, sector_id: v.sector_id, last_donation_date: $('#rLast').value || null });
      if (!body.blood_group || !body.sector_id) { err.textContent = 'Please choose your blood group and complete the location (state, district, city and sector).'; err.classList.remove('d-none'); return; } }
    const btn = $('#regBtn'); App.busy(btn, true, 'Creating account…');
    try { const r = await App.api('/auth/register', { method: 'POST', body }); App.toast(r.message, 'success'); setTimeout(() => location.href = App.dashboardFor(r.user.role), 600); }
    catch (ex) { err.textContent = ex.message; err.classList.remove('d-none'); App.busy(btn, false); }
  });
})();
