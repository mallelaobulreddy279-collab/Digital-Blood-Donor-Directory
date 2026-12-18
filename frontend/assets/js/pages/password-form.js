/* Shared change-password form (donor settings, recipient profile, admin settings). */
(() => {
  const $ = App.$; const f = $('#pwForm'); if (!f) return;
  f.addEventListener('submit', async e => {
    e.preventDefault(); const btn = $('#pwBtn');
    if ($('#pwNew').value !== $('#pwNew2').value) return App.toast('New passwords do not match.', 'error');
    App.busy(btn, true, 'Updating…');
    try { await App.ready; const r = await App.api('/auth/password', { method: 'PUT', body: { current_password: $('#pwOld').value, new_password: $('#pwNew').value } }); App.toast(r.message, 'success'); f.reset(); }
    catch (ex) { App.toast(ex.message, 'error'); } finally { App.busy(btn, false); }
  });
})();
