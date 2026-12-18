(async () => {
  const $ = App.$; await App.ready;
  const PAL = ['#c1121f', '#0b1f3a', '#e5383b', '#2b4c7e', '#f08080', '#567ebb', '#9d0208', '#8fa3c4'];
  let r;
  try { r = (await App.api('/admin/dashboard')).data; } catch (e) { App.toast(e.message, 'error'); return; }
  const t = r.totals;
  $('#cards').innerHTML = [['fa-hand-holding-droplet', t.donors, 'Total donors', ''], ['fa-users', t.recipients, 'Total recipients', 'navy'], ['fa-bolt', t.active_requests, 'Active requests', 'amber'], ['fa-circle-check', t.completed_requests, 'Completed requests', 'green'],
    ['fa-hourglass-half', t.awaiting_requests, 'Awaiting review', 'amber'], ['fa-heart-pulse', t.available_donors, 'Donors available', 'green'], ['fa-truck-medical', t.requests, 'All requests', 'navy'], ['fa-ban', t.cancelled_requests, 'Cancelled requests', '']]
    .map(x => `<div class="col-6 col-xl-3"><div class="card-soft stat ${x[3]}"><div class="icon-box"><i class="fa-solid ${x[0]}"></i></div><div><div class="num">${x[1]}</div><div class="lbl">${x[2]}</div></div></div></div>`).join('');
  const ch = (id, cfg) => new Chart($('#' + id), cfg);
  const base = { responsive: true, maintainAspectRatio: false };
  ch('cBlood', { type: 'pie', data: { labels: r.donors_by_blood_group.map(x => x.label), datasets: [{ data: r.donors_by_blood_group.map(x => x.value), backgroundColor: PAL }] }, options: { ...base, plugins: { legend: { position: 'right' } } } });
  ch('cCity', { type: 'bar', data: { labels: r.donors_by_city.map(x => x.label), datasets: [{ label: 'Donors', data: r.donors_by_city.map(x => x.value), backgroundColor: '#c1121f', borderRadius: 6 }] }, options: { ...base, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } } });
  const days = [...new Set([...r.registrations_30d, ...r.requests_30d].map(x => x.label))].sort();
  const val = (arr, d) => (arr.find(x => x.label === d) || { value: 0 }).value;
  ch('cLine', { type: 'line', data: { labels: days.map(d => App.fmtDate(d).slice(0, 6)), datasets: [
    { label: 'New registrations', data: days.map(d => val(r.registrations_30d, d)), borderColor: '#0b1f3a', backgroundColor: 'rgba(11,31,58,.1)', tension: .3, fill: true },
    { label: 'Blood requests', data: days.map(d => val(r.requests_30d, d)), borderColor: '#c1121f', backgroundColor: 'rgba(193,18,31,.1)', tension: .3, fill: true }] },
    options: { ...base, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } } });
  ch('cSector', { type: 'bar', data: { labels: r.donors_by_sector.map(x => x.label), datasets: [{ label: 'Donors', data: r.donors_by_sector.map(x => x.value), backgroundColor: '#0b1f3a', borderRadius: 6 }] }, options: { ...base, indexAxis: 'y', plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true, ticks: { precision: 0 } } } } });
  const tbl = (head, rows) => rows.length ? `<div class="table-responsive"><table class="table table-sm table-hover"><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>` : '<div class="empty py-3">Nothing yet.</div>';
  $('#tReg').innerHTML = tbl(['Name', 'Role', 'Joined'], r.recent_registrations.map(u => `<tr><td>${App.esc(u.full_name)}</td><td class="text-capitalize">${App.esc(u.role)}</td><td class="small">${App.fmtDate(u.created_at)}</td></tr>`));
  $('#tReq').innerHTML = tbl(['#', 'Blood', 'City', 'Urgency', 'Status'], r.recent_requests.map(q => `<tr><td>${q.request_id}</td><td>${App.bloodChip(q.blood_group)}</td><td>${App.esc(q.city_name)}</td><td>${App.badge('urgency', q.urgency_level)}</td><td>${App.badge('request', q.request_status)}</td></tr>`));
  $('#tAct').innerHTML = tbl(['When', 'Admin', 'Activity'], r.recent_activity.map(a => `<tr><td class="small text-nowrap">${App.fmtDateTime(a.created_at)}</td><td>${App.esc(a.admin_name)}</td><td>${App.esc(a.activity)}</td></tr>`));
})();
