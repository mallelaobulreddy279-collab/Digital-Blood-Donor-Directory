(() => {
  const $ = App.$; const isAdmin = document.body.dataset.admin === '1'; const err = $('#formError');
  $('#showPw').addEventListener('click', () => { const i = $('#lPass'); i.type = i.type === 'password' ? 'text' : 'password'; });
  $('#loginForm').addEventListener('submit', async e => {
    e.preventDefault(); err.classList.add('d-none'); const btn = $('#loginBtn'); App.busy(btn, true, 'Signing in…');
    try {
      const r = await App.api(isAdmin ? '/auth/admin-login' : '/auth/login', { method: 'POST', body: { email: $('#lEmail').value, password: $('#lPass').value } });
      const next = App.qs('next');
      const safe = next && next.startsWith('/') && !next.startsWith('//') && (isAdmin ? next.startsWith('/admin/') : !next.startsWith('/admin/'));
      location.href = safe && !/login|register/.test(next) ? next : App.dashboardFor(r.user.role);
    } catch (ex) { err.textContent = ex.message; err.classList.remove('d-none'); App.busy(btn, false); }
  });
})();
