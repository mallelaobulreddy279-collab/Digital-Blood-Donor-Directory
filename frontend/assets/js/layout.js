/* Builds the navbar / sidebar / footer for every page and guards protected pages. */
(() => {
  const { esc, api, $ } = App;
  const body = document.body;
  const layout = body.dataset.layout || 'public';     // public | donor | recipient | admin | auth
  const needRole = body.dataset.role;                 // set on protected pages
  const active = body.dataset.active || '';
  const main = $('main');

  const LINKS = {
    donor: [['dashboard', '/donor/dashboard.html', 'fa-gauge', 'Dashboard'], ['profile', '/donor/profile.html', 'fa-user', 'My Profile'], ['history', '/donor/history.html', 'fa-clock-rotate-left', 'Donation History'],
      ['notifications', '/donor/notifications.html', 'fa-bell', 'Notifications'], ['settings', '/donor/settings.html', 'fa-gear', 'Settings'], ['search', '/search-donors.html', 'fa-magnifying-glass', 'Search Donors']],
    recipient: [['dashboard', '/recipient/dashboard.html', 'fa-gauge', 'Dashboard'], ['create', '/recipient/create-request.html', 'fa-droplet', 'New Blood Request'], ['requests', '/recipient/my-requests.html', 'fa-list-check', 'My Requests'],
      ['notifications', '/recipient/notifications.html', 'fa-bell', 'Notifications'], ['profile', '/recipient/profile.html', 'fa-user', 'My Profile'], ['search', '/search-donors.html', 'fa-magnifying-glass', 'Search Donors']],
    admin: [['dashboard', '/admin/dashboard.html', 'fa-chart-pie', 'Dashboard'], ['donors', '/admin/donors.html', 'fa-hand-holding-droplet', 'Manage Donors'], ['recipients', '/admin/recipients.html', 'fa-users', 'Manage Recipients'],
      ['requests', '/admin/requests.html', 'fa-truck-medical', 'Blood Requests'], ['cities', '/admin/cities.html', 'fa-city', 'Cities'], ['sectors', '/admin/sectors.html', 'fa-map-location-dot', 'Sectors'],
      ['notifications', '/admin/notifications.html', 'fa-bell', 'Notifications'], ['reports', '/admin/reports.html', 'fa-chart-line', 'Reports'], ['settings', '/admin/settings.html', 'fa-gear', 'Settings']]
  };
  const NOTIF = { donor: '/donor/notifications.html', recipient: '/recipient/notifications.html', admin: '/admin/notifications.html' };
  const brand = (href = '/index.html') => `<a class="brand" href="${href}"><img src="/assets/images/logo.svg" alt=""><span>Digital Blood Donor<small>Directory</small></span></a>`;

  const nav = document.createElement('header');
  nav.className = 'site-nav';
  const portal = ['donor', 'recipient', 'admin'].includes(layout);

  if (layout === 'public' || layout === 'auth') {
    const pub = [['home', '/index.html', 'Home'], ['search', '/search-donors.html', 'Search Donors'], ['how', '/how-it-works.html', 'How It Works'], ['about', '/about.html', 'About'], ['contact', '/contact.html', 'Contact']];
    nav.innerHTML = `<nav class="navbar navbar-expand-lg"><div class="container">${brand()}
      <button class="navbar-toggler border-0" type="button" data-bs-toggle="collapse" data-bs-target="#mainNav" aria-controls="mainNav" aria-expanded="false" aria-label="Toggle navigation"><i class="fa-solid fa-bars"></i></button>
      <div class="collapse navbar-collapse" id="mainNav"><ul class="navbar-nav mx-auto">${pub.map(l => `<li class="nav-item"><a class="nav-link${l[0] === active ? ' active' : ''}" href="${l[1]}">${l[2]}</a></li>`).join('')}</ul>
      <div class="d-flex gap-2" id="navAuth"><a class="btn btn-outline-primary" href="/login.html">Log in</a><a class="btn btn-primary" href="/register.html">Register</a></div></div></div></nav>`;
  } else if (portal) {
    body.classList.add('portal');
    nav.innerHTML = `<nav class="navbar"><div class="container-fluid px-3">
      <div class="d-flex align-items-center gap-2"><button class="btn btn-light d-lg-none" id="sideToggle" type="button" aria-label="Toggle menu"><i class="fa-solid fa-bars"></i></button>${brand(App.dashboardFor(layout))}</div>
      <div class="d-flex align-items-center gap-3"><a class="bell btn btn-light" href="${NOTIF[layout]}" aria-label="Notifications"><i class="fa-solid fa-bell"></i><span class="badge rounded-pill bg-danger d-none" id="bellCount">0</span></a>
      <span class="d-none d-md-inline fw-semibold text-navy" id="whoami"></span><button class="btn btn-outline-primary btn-sm" id="logoutBtn" type="button"><i class="fa-solid fa-right-from-bracket me-1"></i>Log out</button></div></div></nav>`;
  }
  if (nav.innerHTML) document.body.prepend(nav);

  if (portal && main) {
    const wrap = document.createElement('div'); wrap.className = 'portal-wrap';
    const side = document.createElement('aside'); side.className = 'sidebar'; side.id = 'sidebar';
    side.innerHTML = `<div class="role-tag">${layout} area</div>` + LINKS[layout].map(l => `<a href="${l[1]}" class="${l[0] === active ? 'active' : ''}"><i class="fa-solid ${l[2]}"></i>${l[3]}</a>`).join('');
    main.classList.add('portal-main');
    main.parentNode.insertBefore(wrap, main); wrap.appendChild(side); wrap.appendChild(main);
    const tgl = $('#sideToggle'); if (tgl) tgl.addEventListener('click', () => side.classList.toggle('open'));
  }
  if (layout === 'public') {
    const f = document.createElement('footer'); f.className = 'footer';
    f.innerHTML = `<div class="container"><div class="row g-4"><div class="col-lg-5">${brand()}<p class="mt-3 small">A sector-based blood donor directory that helps recipients find nearby donors quickly while protecting donor privacy. A B.Tech CSE mini-project, Aditya College of Engineering.</p></div>
      <div class="col-6 col-lg-3"><h6>Explore</h6><ul class="list-unstyled small"><li><a href="/search-donors.html">Search donors</a></li><li><a href="/how-it-works.html">How it works</a></li><li><a href="/about.html">About</a></li><li><a href="/contact.html">Contact</a></li></ul></div>
      <div class="col-6 col-lg-4"><h6>Legal</h6><ul class="list-unstyled small"><li><a href="/privacy.html">Privacy policy</a></li><li><a href="/terms.html">Terms &amp; conditions</a></li><li><a href="/admin/login.html">Administrator login</a></li></ul>
      <p class="small mb-0">Listing status is an administrative filter, not medical advice. Final eligibility always requires professional medical screening.</p></div></div><hr><p class="small text-center mb-0">&copy; <span id="yr"></span> The Digital Blood Donor Directory · Demonstration data is fictional.</p></div>`;
    document.body.appendChild(f); $('#yr').textContent = new Date().getFullYear();
  }

  const redirectLogin = () => { location.href = (needRole === 'admin' ? '/admin/login.html' : '/login.html') + '?next=' + encodeURIComponent(location.pathname); };

  App.ready = (async () => {
    let me = null;
    try { me = await api('/auth/me'); } catch (e) { if (e.network) { App.toast(e.message, 'error'); } }
    App.user = me ? me.user : null;
    if (needRole) {
      if (!me) { redirectLogin(); return new Promise(() => {}); }
      if (me.user.role !== needRole) { location.href = App.dashboardFor(me.user.role); return new Promise(() => {}); }
      const w = $('#whoami'); if (w) w.textContent = me.user.full_name;
      const b = $('#bellCount'); if (b && me.unread_notifications > 0) { b.textContent = me.unread_notifications > 99 ? '99+' : me.unread_notifications; b.classList.remove('d-none'); }
    } else if (me && $('#navAuth')) {
      $('#navAuth').innerHTML = `<a class="btn btn-primary" href="${App.dashboardFor(me.user.role)}"><i class="fa-solid fa-gauge me-1"></i>My dashboard</a><button class="btn btn-outline-primary" id="logoutBtn" type="button">Log out</button>`;
    }
    const lo = $('#logoutBtn');
    if (lo) lo.addEventListener('click', async () => { try { await api('/auth/logout', { method: 'POST' }); } catch (e) { /* ignore */ } location.href = (me && me.user.role === 'admin') ? '/admin/login.html' : '/index.html'; });
    return App.user;
  })();
})();
