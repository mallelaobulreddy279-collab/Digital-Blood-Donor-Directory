(async () => {
  const $ = App.$; await App.ready;
  $('#hDate').max = new Date().toISOString().slice(0, 10);
  async function load() {
    const box = $('#histBody'); App.loading(box);
    try {
      const r = await App.api('/donors/history');
      if (!r.data.length) return App.empty(box, 'No donations recorded yet.', 'fa-droplet-slash');
      box.innerHTML = `<div class="table-responsive"><table class="table table-hover"><thead><tr><th>Date</th><th>Location</th><th>Status</th></tr></thead><tbody>${r.data.map(h => `<tr><td>${App.fmtDate(h.donation_date)}</td><td>${App.esc(h.donation_location)}</td><td>${App.badge('donation', h.donation_status)}</td></tr>`).join('')}</tbody></table></div>`;
    } catch (e) { App.errorBox(box, e.message); }
  }
  $('#histForm').addEventListener('submit', async e => {
    e.preventDefault(); const btn = $('#histBtn'); App.busy(btn, true, 'Saving…');
    try { const r = await App.api('/donors/history', { method: 'POST', body: { donation_date: $('#hDate').value, donation_location: $('#hLoc').value } }); App.toast(r.message, 'success'); $('#histForm').reset(); load(); }
    catch (ex) { App.toast(ex.message, 'error'); } finally { App.busy(btn, false); }
  });
  load();
})();
