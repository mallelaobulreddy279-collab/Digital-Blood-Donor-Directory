const { pool } = require('../config/database');

module.exports = {
  async states() {
    const [r] = await pool.query('SELECT DISTINCT state FROM cities ORDER BY state');
    return r.map(x => x.state);
  },
  async districts(state) {
    const [r] = await pool.query('SELECT DISTINCT district FROM cities WHERE state = ? ORDER BY district', [state]);
    return r.map(x => x.district);
  },
  async cities(district, state) {
    const sql = 'SELECT city_id, city_name, district, state FROM cities WHERE district = ?' + (state ? ' AND state = ?' : '') + ' ORDER BY city_name';
    const [r] = await pool.query(sql, state ? [district, state] : [district]);
    return r;
  },
  async sectors(cityId) {
    const [r] = await pool.query('SELECT sector_id, city_id, sector_name FROM sectors WHERE city_id = ? ORDER BY sector_name', [cityId]);
    return r;
  },
  async sectorWithCity(sectorId) {
    const [r] = await pool.query(
      `SELECT s.sector_id, s.sector_name, c.city_id, c.city_name, c.district, c.state
       FROM sectors s JOIN cities c ON c.city_id = s.city_id WHERE s.sector_id = ?`, [sectorId]);
    return r[0] || null;
  }
};
