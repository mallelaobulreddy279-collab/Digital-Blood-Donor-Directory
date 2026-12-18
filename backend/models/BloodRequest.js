const { pool } = require('../config/database');

const SELECT = `
  SELECT r.request_id, r.recipient_id, rc.user_id AS recipient_user_id, u.full_name AS recipient_name,
         r.blood_group, r.units_required, r.hospital_name, r.urgency_level, r.request_status, r.additional_info,
         r.city_id, c.city_name, c.district, c.state, r.sector_id, s.sector_name, r.created_at, r.updated_at
  FROM blood_requests r
  JOIN recipients rc ON rc.recipient_id = r.recipient_id
  JOIN users u ON u.user_id = rc.user_id
  JOIN cities c ON c.city_id = r.city_id
  JOIN sectors s ON s.sector_id = r.sector_id`;

module.exports = {
  SELECT,
  async byId(id) { const [r] = await pool.query(SELECT + ' WHERE r.request_id = ?', [id]); return r[0] || null; }
};
