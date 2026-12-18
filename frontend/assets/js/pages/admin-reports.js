(async () => {
  const $ = App.$; await App.ready;
  const PAL = ['#c1121f', '#0b1f3a', '#e5383b', '#2b4c7e', '#f08080', '#567ebb', '#9d0208', '#8fa3c4'];
  let r;
  try { r = (await App.api('/admin/reports')).data; } catch (e) { App.toast(e.message, 'error'); return; }
  const base = { responsive: true, maintainAspectRatio: false };
  const mk = (id, type, data, label, color, opts = {}) => new Chart($('#' + id), { type, data: { labels: data.map(x => x.label), datasets: [{ label, data: data.map(x => x.value), backgroundColor: type === 'bar' || type === 'line' ? color : PAL, borderColor: color, borderRadius: type === 'bar' ? 6 : 0, tension: .3 }] },
    options: { ...base, plugins: { legend: { display: type === 'pie' || type === 'doughnut', position: 'right' } }, scales: type === 'pie' || type === 'doughnut' ? {} : { y: { beginAtZero: true, ticks: { precision: 0 } } }, ...opts } });
  mk('c1', 'bar', r.donors_by_blood_group, 'Donors', '#c1121f');
  mk('c2', 'bar', r.requests_by_blood_group, 'Requests', '#0b1f3a');
  mk('c3', 'doughnut', r.requests_by_status.map(x => ({ label: App.label('request', x.label), value: x.value })), 'Requests');
  mk('c4', 'pie', r.requests_by_urgency.map(x => ({ label: App.label('urgency', x.label), value: x.value })), 'Requests');
  mk('c5', 'line', [...r.registrations_by_month].reverse(), 'Registrations', '#c1121f');
  mk('c6', 'doughnut', r.donors_by_review.map(x => ({ label: App.label('review', x.label), value: x.value })), 'Donors');
  $('#sectorTable').innerHTML = r.sector_distribution.map(s => `<tr><td>${App.esc(s.city)}</td><td>${App.esc(s.sector)}</td><td>${s.donors}</td></tr>`).join('');
  $('#csvBtn').addEventListener('click', () => {
    const q = v => '"' + String(v).replace(/"/g, '""') + '"';
    const lines = [['City', 'Sector', 'Donors'].join(',')].concat(r.sector_distribution.map(s => [q(s.city), q(s.sector), s.donors].join(',')));
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' }); const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'sector-donor-distribution.csv'; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(a.href);
  });
})();
