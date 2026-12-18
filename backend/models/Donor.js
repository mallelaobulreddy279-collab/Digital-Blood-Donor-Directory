const { pool } = require('../config/database');
const E = require('../services/eligibility');

const SELECT = `
  SELECT d.donor_id, d.user_id, u.full_name, u.phone, u.email, u.account_status, u.is_verified,
         d.blood_group, d.sector_id, s.sector_name, c.city_id, c.city_name, c.district, c.state,
         d.last_donation_date, d.availability_status, d.eligibility_status, d.profile_verified,
         d.screened_at, d.created_at, d.updated_at,
         ${E.DAYS_SINCE_SQL} AS days_since_last_donation,
         ${E.CONTACT_STATUS_SQL} AS contact_status,
         ${E.REVIEW_STATUS_SQL} AS review_status
  FROM donors d
  JOIN users u ON u.user_id = d.user_id
  JOIN sectors s ON s.sector_id = d.sector_id
  JOIN cities c ON c.city_id = s.city_id`;

// "Arjun Reddy (Demo)" -> "Arjun R. (Demo)"  (privacy: no full names in public search)
function maskName(full) {
  const m = String(full).match(/^(.*?)(\s*\([^)]*\))?$/);
  const parts = m[1].trim().split(/\s+/);
  const masked = parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.` : parts[0];
  return masked + (m[2] || '');
}

// Only these fields ever leave the server in public search results.
function publicView(r) {
  return {
    donor_id: r.donor_id, display_name: maskName(r.full_name), blood_group: r.blood_group,
    state: r.state, district: r.district, city_id: r.city_id, city: r.city_name, sector_id: r.sector_id, sector: r.sector_name,
    contact_status: r.contact_status, review_status: r.review_status, profile_verified: !!r.profile_verified,
    days_since_last_donation: r.days_since_last_donation
  };
}

const SORTS = {
  name: 'u.full_name', blood_group: 'd.blood_group', last_donation: 'd.last_donation_date',
  newest: 'd.created_at', verified: 'd.profile_verified'
};

module.exports = {
  SELECT, maskName, publicView,
  async byId(id) { const [r] = await pool.query(SELECT + ' WHERE d.donor_id = ?', [id]); return r[0] || null; },
  async byUserId(uid) { const [r] = await pool.query(SELECT + ' WHERE d.user_id = ?', [uid]); return r[0] || null; },

  // Public donor search. The eligibility rule is applied here in SQL, never in the browser.
  async search(f, { limit, offset }) {
    const where = [`(${E.CONTACT_STATUS_SQL}) = 'available_for_contact'`];
    const p = [];
    if (f.blood_group) { where.push('d.blood_group = ?'); p.push(f.blood_group); }
    if (f.state) { where.push('c.state = ?'); p.push(f.state); }
    if (f.district) { where.push('c.district = ?'); p.push(f.district); }
    if (f.city_id) { where.push('c.city_id = ?'); p.push(f.city_id); }
    if (f.sector_id) { where.push('d.sector_id = ?'); p.push(f.sector_id); }
    if (f.cleared_only) where.push(`(${E.REVIEW_STATUS_SQL}) = 'medically_cleared'`);
    const col = SORTS[f.sort] || SORTS.verified;
    const dir = f.order === 'asc' ? 'ASC' : 'DESC';
    const from = SELECT.slice(SELECT.indexOf('FROM donors d'));
    const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total ${from} WHERE ${where.join(' AND ')}`, p);
    const [rows] = await pool.query(`${SELECT} WHERE ${where.join(' AND ')} ORDER BY ${col} ${dir}, d.donor_id ASC LIMIT ? OFFSET ?`, [...p, limit, offset]);
    return { rows, total };
  }
};
