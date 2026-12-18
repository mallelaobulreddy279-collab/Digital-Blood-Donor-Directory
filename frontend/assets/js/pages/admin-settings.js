(async () => {
  const $ = App.$; await App.ready;
  try {
    const d = (await App.api('/admin/settings')).data;
    $('#sysInfo').innerHTML = [['Eligibility search window', d.eligibility_days + ' days (administrative filter)'], ['Database', d.database], ['Database version', d.database_version], ['Environment', d.environment], ['Notifications', d.notifications]]
      .map(x => `<tr><th class="w-50">${App.esc(x[0])}</th><td>${App.esc(x[1])}</td></tr>`).join('');
  } catch (e) { App.toast(e.message, 'error'); }
})();
