(async () => {
  const $ = App.$; await App.ready;
  async function load() {
    const r = await App.api('/recipients/profile'); const d = r.data;
    $('#pName').value = d.full_name; $('#pPhone').value = d.phone; $('#pEmail').value = d.email;
    $('#since').textContent = App.fmtDate(d.member_since); $('#sTotal').textContent = d.stats.total; $('#sOpen').textContent = d.stats.open; $('#sDone').textContent = d.stats.fulfilled;
  }
  $('#profileForm').addEventListener('submit', async e => {
    e.preventDefault(); const btn = $('#saveBtn'); App.busy(btn, true, 'Saving…');
    try { await App.api('/recipients/profile', { method: 'PUT', body: { full_name: $('#pName').value, phone: $('#pPhone').value } }); App.toast('Profile updated.', 'success'); } catch (ex) { App.toast(ex.message, 'error'); } finally { App.busy(btn, false); }
  });
  try { await load(); } catch (e) { App.toast(e.message, 'error'); }
})();
