(async () => {
  const $ = App.$; await App.ready;
  async function load() {
    try {
      const r = await App.api('/donors/profile'); const d = r.data;
      $('#setStatus').innerHTML = App.badge('contact', d.contact_status) + ' ' + App.badge('review', d.review_status);
      $('#availSel').value = d.availability_status;
      $('#setReason').innerHTML = r.availability_block_reason ? `<div class="notice mt-3"><i class="fa-solid fa-circle-info"></i>${App.esc(r.availability_block_reason)}</div>` : '';
      $('#daysRule').textContent = r.eligibility_days;
    } catch (e) { App.toast(e.message, 'error'); }
  }
  $('#availForm').addEventListener('submit', async e => {
    e.preventDefault(); const btn = $('#availSave'); App.busy(btn, true);
    try { await App.api('/donors/availability', { method: 'PUT', body: { availability_status: $('#availSel').value } }); App.toast('Availability saved.', 'success'); } catch (ex) { App.toast(ex.message, 'error'); } finally { App.busy(btn, false); await load(); }
  });
  load();
})();
