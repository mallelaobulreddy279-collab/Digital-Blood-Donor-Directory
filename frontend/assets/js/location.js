/* Cascading State -> District -> City -> Sector dropdowns. All options come from the MySQL-backed /api/locations endpoints. */
App.LocationPicker = function (ids) {
  const el = k => document.getElementById(ids[k]);
  const state = el('state'), district = el('district'), city = el('city'), sector = el('sector');
  const opt = (v, t) => `<option value="${App.esc(v)}">${App.esc(t)}</option>`;
  const reset = (sel, text) => { if (sel) { sel.innerHTML = `<option value="">${text}</option>`; sel.disabled = true; } };

  async function loadStates() {
    reset(district, 'Select district'); reset(city, 'Select city'); reset(sector, 'Select sector');
    const r = await App.api('/locations/states');
    state.innerHTML = '<option value="">' + (ids.anyLabel || 'Select state') + '</option>' + r.data.map(s => opt(s, s)).join('');
    state.disabled = false;
  }
  async function loadDistricts(s) {
    reset(district, 'Select district'); reset(city, 'Select city'); reset(sector, 'Select sector');
    if (!s) return;
    const r = await App.api('/locations/districts/' + encodeURIComponent(s));
    district.innerHTML = '<option value="">Select district</option>' + r.data.map(d => opt(d, d)).join(''); district.disabled = false;
  }
  async function loadCities(d, s) {
    reset(city, 'Select city'); reset(sector, 'Select sector');
    if (!d) return;
    const r = await App.api('/locations/cities/' + encodeURIComponent(d), { query: { state: s } });
    city.innerHTML = '<option value="">Select city</option>' + r.data.map(c => opt(c.city_id, c.city_name)).join(''); city.disabled = false;
  }
  async function loadSectors(c) {
    reset(sector, 'Select sector');
    if (!c) return;
    const r = await App.api('/locations/sectors/' + c);
    sector.innerHTML = '<option value="">' + (ids.anySector || 'Select sector') + '</option>' + r.data.map(x => opt(x.sector_id, x.sector_name)).join(''); sector.disabled = false;
  }
  state.addEventListener('change', () => loadDistricts(state.value).catch(e => App.toast(e.message, 'error')));
  district.addEventListener('change', () => loadCities(district.value, state.value).catch(e => App.toast(e.message, 'error')));
  city.addEventListener('change', () => loadSectors(city.value).catch(e => App.toast(e.message, 'error')));

  return {
    init: loadStates,
    // Pre-select a saved location (used by edit-profile forms).
    async set(loc) {
      await loadStates(); state.value = loc.state;
      await loadDistricts(loc.state); district.value = loc.district;
      await loadCities(loc.district, loc.state); city.value = loc.city_id;
      await loadSectors(loc.city_id); sector.value = loc.sector_id;
    },
    values: () => ({ state: state.value, district: district.value, city_id: city.value, sector_id: sector.value })
  };
};
