/* Shared helpers: API client (with CSRF), formatting, badges, toasts.  Exposed as window.App */
window.App = (() => {
  let csrf = null;

  async function getToken(force) {
    if (!csrf || force) {
      const r = await fetch('/api/auth/csrf', { credentials: 'same-origin' });
      csrf = (await r.json()).csrfToken;
    }
    return csrf;
  }

  async function api(path, { method = 'GET', body, query } = {}, retried = false) {
    let url = '/api' + path;
    if (query) {
      const p = new URLSearchParams();
      Object.entries(query).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') p.append(k, v); });
      const s = p.toString(); if (s) url += '?' + s;
    }
    const opts = { method, credentials: 'same-origin', headers: {} };
    if (method !== 'GET') {
      opts.headers['X-CSRF-Token'] = await getToken();
      if (body !== undefined) { opts.headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify(body); }
    }
    let res;
    try { res = await fetch(url, opts); }
    catch (e) { const err = new Error('Cannot reach the server. Check your connection and that the backend is running.'); err.network = true; throw err; }
    let data = {};
    try { data = await res.json(); } catch (e) { /* no body */ }
    if (res.status === 403 && /CSRF/i.test(data.message || '') && !retried) { await getToken(true); return api(path, { method, body, query }, true); }
    if (!res.ok) { const err = new Error(data.message || 'Request failed.'); err.status = res.status; err.data = data; throw err; }
    if (data.csrfToken) csrf = data.csrfToken;
    return data;
  }

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtDate = d => { if (!d) return '—'; const x = new Date(String(d).replace(' ', 'T')); return isNaN(x) ? esc(d) : x.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }); };
  const fmtDateTime = d => { if (!d) return '—'; const x = new Date(String(d).replace(' ', 'T')); return isNaN(x) ? esc(d) : x.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); };
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const qs = k => new URLSearchParams(location.search).get(k);

  const MAPS = {
    contact: { available_for_contact: ['success', 'fa-circle-check', 'Available for contact'], temporarily_unavailable: ['warning', 'fa-clock', 'Temporarily unavailable'], not_eligible_for_contact: ['danger', 'fa-ban', 'Not eligible for contact'] },
    review: { medically_cleared: ['success', 'fa-shield-heart', 'Medically cleared'], under_eligibility_review: ['info', 'fa-magnifying-glass', 'Under eligibility review'], not_eligible: ['danger', 'fa-ban', 'Not eligible'] },
    request: { pending: ['secondary', 'fa-hourglass-half', 'Pending'], under_review: ['info', 'fa-magnifying-glass', 'Under review'], active: ['primary', 'fa-bolt', 'Active'], fulfilled: ['success', 'fa-circle-check', 'Fulfilled'], cancelled: ['dark', 'fa-xmark', 'Cancelled'] },
    urgency: { normal: ['secondary', 'fa-circle', 'Normal'], urgent: ['warning', 'fa-triangle-exclamation', 'Urgent'], critical: ['danger', 'fa-fire', 'Critical'] },
    donation: { self_reported: ['secondary', 'fa-pen', 'Self-reported'], verified: ['success', 'fa-circle-check', 'Verified'], rejected: ['danger', 'fa-xmark', 'Rejected'] },
    contactReq: { pending: ['warning', 'fa-hourglass-half', 'Pending'], approved: ['success', 'fa-circle-check', 'Approved'], declined: ['danger', 'fa-xmark', 'Declined'] },
    account: { active: ['success', 'fa-circle-check', 'Active'], suspended: ['danger', 'fa-ban', 'Suspended'] }
  };
  const badge = (type, value) => { const m = (MAPS[type] || {})[value] || ['secondary', 'fa-circle', value]; return `<span class="badge-soft ${m[0]}"><i class="fa-solid ${m[1]} me-1"></i>${esc(m[2])}</span>`; };
  const label = (type, value) => ((MAPS[type] || {})[value] || [0, 0, value])[2];
  const bloodChip = (g, lg) => `<span class="blood-chip${lg ? ' lg' : ''}">${esc(g)}</span>`;

  function toast(message, type = 'info') {
    let zone = $('.toast-zone');
    if (!zone) { zone = document.createElement('div'); zone.className = 'toast-zone'; zone.setAttribute('role', 'status'); zone.setAttribute('aria-live', 'polite'); document.body.appendChild(zone); }
    const t = document.createElement('div'); t.className = 'toast-item ' + type; t.textContent = message; zone.appendChild(t);
    setTimeout(() => t.remove(), 4500);
  }
  const loading = (el, text = 'Loading…') => { el.innerHTML = `<div class="spinner-wrap"><div class="spinner-border text-danger" role="status"></div><div class="mt-2">${esc(text)}</div></div>`; };
  const empty = (el, msg, icon = 'fa-inbox') => { el.innerHTML = `<div class="empty"><i class="fa-solid ${icon}"></i>${esc(msg)}</div>`; };
  const errorBox = (el, msg) => { el.innerHTML = `<div class="alert alert-danger m-3"><i class="fa-solid fa-triangle-exclamation me-2"></i>${esc(msg)}</div>`; };
  function busy(btn, on, text) {
    if (!btn) return;
    if (on) { btn.dataset.html = btn.innerHTML; btn.disabled = true; btn.innerHTML = `<span class="spinner-border spinner-border-sm me-2"></span>${esc(text || 'Please wait…')}`; }
    else { btn.disabled = false; if (btn.dataset.html) btn.innerHTML = btn.dataset.html; }
  }
  const disclaimer = txt => `<div class="notice"><i class="fa-solid fa-circle-info"></i>${esc(txt || 'Listing status is an administrative filter only. Final donation eligibility always requires professional medical screening.')}</div>`;

  // Renders Bootstrap pagination into `el`; calls onPage(n) when clicked.
  function pager(el, p, onPage) {
    if (!p || p.pages <= 1) { el.innerHTML = ''; return; }
    const items = [];
    const add = (n, text, disabled, active) => items.push(`<li class="page-item${disabled ? ' disabled' : ''}${active ? ' active' : ''}"><a class="page-link" href="#" data-p="${n}">${text}</a></li>`);
    add(p.page - 1, '&laquo;', p.page === 1);
    for (let i = Math.max(1, p.page - 2); i <= Math.min(p.pages, p.page + 2); i++) add(i, i, false, i === p.page);
    add(p.page + 1, '&raquo;', p.page === p.pages);
    el.innerHTML = `<nav aria-label="Pagination"><ul class="pagination pagination-sm justify-content-center mb-0">${items.join('')}</ul></nav>
      <div class="text-center text-muted small mt-2">Page ${p.page} of ${p.pages} · ${p.total} result(s)</div>`;
    el.querySelectorAll('a[data-p]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); if (!a.parentElement.classList.contains('disabled')) onPage(parseInt(a.dataset.p, 10)); }));
  }
  const dashboardFor = role => ({ donor: '/donor/dashboard.html', recipient: '/recipient/dashboard.html', admin: '/admin/dashboard.html' }[role] || '/index.html');
  const debounce = (fn, ms = 350) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  const confirmBox = msg => window.confirm(msg);

  return { api, esc, fmtDate, fmtDateTime, $, $$, qs, badge, label, bloodChip, toast, loading, empty, errorBox, busy, disclaimer, pager, dashboardFor, debounce, confirmBox, user: null };
})();
