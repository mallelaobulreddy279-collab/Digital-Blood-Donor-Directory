/* Shared by donor / recipient / admin notification pages. */
(async () => {
  const $ = App.$; await App.ready; let page = 1;
  async function load(p = 1) {
    page = p; const box = $('#notifList'); App.loading(box);
    try {
      const r = await App.api('/notifications', { query: { page, limit: 10, unread: $('#onlyUnread').checked ? '1' : '' } });
      $('#unreadCount').textContent = r.unread_count;
      const bell = $('#bellCount'); if (bell) { bell.textContent = r.unread_count; bell.classList.toggle('d-none', r.unread_count === 0); }
      if (!r.data.length) { App.empty(box, 'You have no notifications.', 'fa-bell-slash'); $('#notifPager').innerHTML = ''; return; }
      box.innerHTML = r.data.map(n => `<div class="notif${n.is_read ? '' : ' unread'}"><div class="d-flex justify-content-between gap-2"><div class="title">${n.is_read ? '' : '<i class="fa-solid fa-circle text-danger me-2" style="font-size:.5rem;vertical-align:middle"></i>'}${App.esc(n.title)}</div>
        <div class="small text-muted text-nowrap">${App.fmtDateTime(n.created_at)}</div></div><div class="small mt-1">${App.esc(n.message)}</div>
        ${n.is_read ? '' : `<button class="btn btn-link btn-sm p-0 mt-1" data-read="${n.notification_id}">Mark as read</button>`}</div>`).join('');
      App.pager($('#notifPager'), r.pagination, load);
    } catch (e) { App.errorBox(box, e.message); }
  }
  $('#notifList').addEventListener('click', async e => { const b = e.target.closest('[data-read]'); if (!b) return; try { await App.api(`/notifications/${b.dataset.read}/read`, { method: 'PUT' }); load(page); } catch (ex) { App.toast(ex.message, 'error'); } });
  $('#markAll').addEventListener('click', async () => { try { await App.api('/notifications/read-all', { method: 'PUT' }); App.toast('All notifications marked as read.', 'success'); load(1); } catch (e) { App.toast(e.message, 'error'); } });
  $('#onlyUnread').addEventListener('change', () => load(1));
  load(1);
})();
