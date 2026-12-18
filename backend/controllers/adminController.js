const { pool } = require('../config/database');
const config = require('../config');
const { AppError, asyncHandler } = require('../utils/errors');
const V = require('../utils/validators');
const Donor = require('../models/Donor');
const E = require('../services/eligibility');
const { notify, notifyMany, logAdmin } = require('../services/notificationService');

const pageMeta = (pg, total) => ({ page: pg.page, limit: pg.limit, total, pages: Math.max(1, Math.ceil(total / pg.limit)) });
const like = s => `%${String(s).replace(/[%_\\]/g, '\\$&')}%`;

exports.dashboard = asyncHandler(async (req, res) => {
  const q = async (sql, p = []) => (await pool.query(sql, p))[0];
  const [donors] = await q('SELECT COUNT(*) AS n FROM donors');
  const [recipients] = await q('SELECT COUNT(*) AS n FROM recipients');
  const [rs] = await q(`SELECT COUNT(*) AS total, SUM(request_status='active') AS active, SUM(request_status IN ('pending','under_review')) AS awaiting,
                        SUM(request_status='fulfilled') AS completed, SUM(request_status='cancelled') AS cancelled FROM blood_requests`);
  const [cs] = await q(`SELECT SUM(${E.CONTACT_STATUS_SQL} = 'available_for_contact') AS available FROM donors d JOIN users u ON u.user_id=d.user_id`);
  res.json({ success: true, data: {
    totals: { donors: donors.n, recipients: recipients.n, requests: rs.total, active_requests: Number(rs.active || 0), awaiting_requests: Number(rs.awaiting || 0),
      completed_requests: Number(rs.completed || 0), cancelled_requests: Number(rs.cancelled || 0), available_donors: Number(cs.available || 0) },
    donors_by_blood_group: await q('SELECT blood_group AS label, COUNT(*) AS value FROM donors GROUP BY blood_group ORDER BY blood_group'),
    donors_by_city: await q('SELECT c.city_name AS label, COUNT(*) AS value FROM donors d JOIN sectors s ON s.sector_id=d.sector_id JOIN cities c ON c.city_id=s.city_id GROUP BY c.city_id ORDER BY value DESC LIMIT 8'),
    donors_by_sector: await q('SELECT CONCAT(s.sector_name, \' (\', c.city_name, \')\') AS label, COUNT(*) AS value FROM donors d JOIN sectors s ON s.sector_id=d.sector_id JOIN cities c ON c.city_id=s.city_id GROUP BY s.sector_id ORDER BY value DESC LIMIT 10'),
    registrations_30d: await q("SELECT DATE(created_at) AS label, COUNT(*) AS value FROM users WHERE role<>'admin' AND created_at >= DATE_SUB(CURDATE(), INTERVAL 30 DAY) GROUP BY DATE(created_at) ORDER BY label"),
    requests_30d: await q('SELECT DATE(created_at) AS label, COUNT(*) AS value FROM blood_requests WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 30 DAY) GROUP BY DATE(created_at) ORDER BY label'),
    recent_registrations: await q("SELECT user_id, full_name, role, created_at FROM users WHERE role<>'admin' ORDER BY created_at DESC, user_id DESC LIMIT 6"),
    recent_requests: await q('SELECT r.request_id, r.blood_group, r.units_required, r.urgency_level, r.request_status, c.city_name, r.created_at FROM blood_requests r JOIN cities c ON c.city_id=r.city_id ORDER BY r.created_at DESC, r.request_id DESC LIMIT 6'),
    recent_activity: await q('SELECT l.log_id, u.full_name AS admin_name, l.activity, l.created_at FROM admin_activity_logs l JOIN users u ON u.user_id=l.admin_user_id ORDER BY l.created_at DESC, l.log_id DESC LIMIT 8')
  } });
});

exports.donors = asyncHandler(async (req, res) => {
  const qs = req.query; const where = []; const p = [];
  if (qs.blood_group) { where.push('d.blood_group=?'); p.push(V.bloodGroup(qs.blood_group)); }
  if (qs.city_id) { where.push('c.city_id=?'); p.push(V.id(qs.city_id, 'city')); }
  if (qs.status) { where.push(`(${E.CONTACT_STATUS_SQL})=?`); p.push(V.oneOf(qs.status, ['available_for_contact', 'temporarily_unavailable', 'not_eligible_for_contact'], 'Status')); }
  if (qs.review) { where.push(`(${E.REVIEW_STATUS_SQL})=?`); p.push(V.oneOf(qs.review, ['medically_cleared', 'under_eligibility_review', 'not_eligible'], 'Review status')); }
  if (qs.q) { where.push('(u.full_name LIKE ? OR u.email LIKE ?)'); p.push(like(qs.q), like(qs.q)); }
  const w = where.length ? ' WHERE ' + where.join(' AND ') : '';
  const pg = V.page(qs, 100);
  const from = Donor.SELECT.slice(Donor.SELECT.indexOf('FROM donors d'));
  const [[{ total }]] = await pool.query('SELECT COUNT(*) AS total ' + from + w, p);
  const [rows] = await pool.query(Donor.SELECT + w + ' ORDER BY d.created_at DESC, d.donor_id DESC LIMIT ? OFFSET ?', [...p, pg.limit, pg.offset]);
  res.json({ success: true, data: rows, eligibility_days: E.days, pagination: pageMeta(pg, total) });
});

exports.recipients = asyncHandler(async (req, res) => {
  const qs = req.query; const where = []; const p = [];
  if (qs.q) { where.push('(u.full_name LIKE ? OR u.email LIKE ?)'); p.push(like(qs.q), like(qs.q)); }
  const w = where.length ? ' WHERE ' + where.join(' AND ') : '';
  const pg = V.page(qs, 100);
  const [[{ total }]] = await pool.query('SELECT COUNT(*) AS total FROM recipients rc JOIN users u ON u.user_id=rc.user_id' + w, p);
  const [rows] = await pool.query(
    `SELECT rc.recipient_id, u.user_id, u.full_name, u.email, u.phone, u.account_status, u.is_verified, rc.created_at,
            (SELECT COUNT(*) FROM blood_requests b WHERE b.recipient_id=rc.recipient_id) AS total_requests
     FROM recipients rc JOIN users u ON u.user_id=rc.user_id ${w} ORDER BY rc.created_at DESC, rc.recipient_id DESC LIMIT ? OFFSET ?`, [...p, pg.limit, pg.offset]);
  res.json({ success: true, data: rows, pagination: pageMeta(pg, total) });
});

exports.setUserStatus = asyncHandler(async (req, res) => {
  const id = V.id(req.params.id, 'user id');
  const status = V.oneOf((req.body || {}).account_status, ['active', 'suspended'], 'Account status');
  const [[u]] = await pool.query('SELECT user_id, role, full_name FROM users WHERE user_id=?', [id]);
  if (!u) throw new AppError(404, 'User not found.');
  if (u.role === 'admin') throw new AppError(403, 'Administrator accounts cannot be changed here.');
  await pool.query('UPDATE users SET account_status=? WHERE user_id=?', [status, id]);
  await logAdmin(req.user.user_id, `${status === 'active' ? 'Activated' : 'Suspended'} account #${id} (${u.role})`);
  await notify(id, status === 'active' ? 'Account activated' : 'Account suspended', status === 'active' ? 'Your account is active again.' : 'Your account was suspended by an administrator.');
  res.json({ success: true, message: `Account ${status}.` });
});

exports.verifyUser = asyncHandler(async (req, res) => {
  const id = V.id(req.params.id, 'user id');
  const verified = (req.body || {}).is_verified ? 1 : 0;
  const [r] = await pool.query("UPDATE users SET is_verified=? WHERE user_id=? AND role<>'admin'", [verified, id]);
  if (!r.affectedRows) throw new AppError(404, 'User not found.');
  await logAdmin(req.user.user_id, `${verified ? 'Verified' : 'Un-verified'} user #${id}`);
  res.json({ success: true, message: verified ? 'User verified.' : 'Verification removed.' });
});

// Records the outcome of an authorised eligibility review. This is a record-keeping action, not a medical diagnosis.
exports.setEligibility = asyncHandler(async (req, res) => {
  const id = V.id(req.params.id, 'donor id');
  const status = V.oneOf((req.body || {}).eligibility_status, ['under_review', 'medically_cleared', 'not_eligible'], 'Eligibility status');
  const d = await Donor.byId(id);
  if (!d) throw new AppError(404, 'Donor not found.');
  const verified = status === 'medically_cleared' ? 1 : (req.body.profile_verified ? 1 : 0);
  await pool.query('UPDATE donors SET eligibility_status=?, profile_verified=?, screened_by=?, screened_at=NOW() WHERE donor_id=?', [status, verified, req.user.user_id, id]);
  await logAdmin(req.user.user_id, `Set donor #${id} eligibility review to ${status}`);
  await notify(d.user_id, 'Eligibility review updated', `Your eligibility review status is now "${status.replace('_', ' ')}". Final eligibility always needs professional medical screening.`);
  res.json({ success: true, message: 'Eligibility review recorded.', data: await Donor.byId(id) });
});

exports.donorHistory = asyncHandler(async (req, res) => {
  const [rows] = await pool.query('SELECT donation_id, donation_date, donation_location, donation_status FROM donation_history WHERE donor_id=? ORDER BY donation_date DESC', [V.id(req.params.id, 'donor id')]);
  res.json({ success: true, data: rows });
});

exports.setDonationStatus = asyncHandler(async (req, res) => {
  const id = V.id(req.params.id, 'donation id');
  const status = V.oneOf((req.body || {}).donation_status, ['verified', 'rejected', 'self_reported'], 'Donation status');
  const [r] = await pool.query('UPDATE donation_history SET donation_status=? WHERE donation_id=?', [status, id]);
  if (!r.affectedRows) throw new AppError(404, 'Donation record not found.');
  await logAdmin(req.user.user_id, `Marked donation #${id} as ${status}`);
  res.json({ success: true, message: 'Donation record updated.' });
});

exports.addCity = asyncHandler(async (req, res) => {
  const b = req.body || {};
  const city = V.text(b.city_name, 'City name', 80), district = V.text(b.district, 'District', 80), state = V.text(b.state, 'State', 80);
  const [r] = await pool.query('INSERT INTO cities (city_name,district,state) VALUES (?,?,?)', [city, district, state]);
  await logAdmin(req.user.user_id, `Added city ${city}, ${district}, ${state}`);
  res.status(201).json({ success: true, message: 'City added.', data: { city_id: r.insertId } });
});
exports.deleteCity = asyncHandler(async (req, res) => {
  const id = V.id(req.params.id, 'city id');
  const [r] = await pool.query('DELETE FROM cities WHERE city_id=?', [id]);
  if (!r.affectedRows) throw new AppError(404, 'City not found.');
  await logAdmin(req.user.user_id, `Deleted city #${id}`);
  res.json({ success: true, message: 'City deleted.' });
});
exports.addSector = asyncHandler(async (req, res) => {
  const b = req.body || {};
  const city = V.id(b.city_id, 'city'); const name = V.text(b.sector_name, 'Sector name', 100);
  const [[c]] = await pool.query('SELECT city_id FROM cities WHERE city_id=?', [city]);
  if (!c) throw new AppError(400, 'City does not exist.');
  const [r] = await pool.query('INSERT INTO sectors (city_id,sector_name) VALUES (?,?)', [city, name]);
  await logAdmin(req.user.user_id, `Added sector "${name}" to city #${city}`);
  res.status(201).json({ success: true, message: 'Sector added.', data: { sector_id: r.insertId } });
});
exports.deleteSector = asyncHandler(async (req, res) => {
  const id = V.id(req.params.id, 'sector id');
  const [r] = await pool.query('DELETE FROM sectors WHERE sector_id=?', [id]);
  if (!r.affectedRows) throw new AppError(404, 'Sector not found.');
  await logAdmin(req.user.user_id, `Deleted sector #${id}`);
  res.json({ success: true, message: 'Sector deleted.' });
});

// In-app broadcast only (no SMS / WhatsApp is connected).
exports.broadcast = asyncHandler(async (req, res) => {
  const b = req.body || {};
  const audience = V.oneOf(b.audience, ['all', 'donors', 'recipients'], 'Audience');
  const title = V.text(b.title, 'Title', 150), message = V.text(b.message, 'Message', 500);
  const roleSql = audience === 'all' ? "role IN ('donor','recipient')" : `role='${audience === 'donors' ? 'donor' : 'recipient'}'`;
  const [users] = await pool.query(`SELECT user_id FROM users WHERE ${roleSql} AND account_status='active'`);
  await notifyMany(users.map(u => u.user_id), title, message);
  await logAdmin(req.user.user_id, `Broadcast "${title}" to ${audience} (${users.length} users)`);
  res.status(201).json({ success: true, message: `Notification sent to ${users.length} user(s).`, recipients: users.length });
});

exports.activity = asyncHandler(async (req, res) => {
  const pg = V.page(req.query, 100);
  const [[{ total }]] = await pool.query('SELECT COUNT(*) AS total FROM admin_activity_logs');
  const [rows] = await pool.query('SELECT l.log_id, u.full_name AS admin_name, l.activity, l.created_at FROM admin_activity_logs l JOIN users u ON u.user_id=l.admin_user_id ORDER BY l.created_at DESC, l.log_id DESC LIMIT ? OFFSET ?', [pg.limit, pg.offset]);
  res.json({ success: true, data: rows, pagination: pageMeta(pg, total) });
});

exports.reports = asyncHandler(async (req, res) => {
  const q = async (sql) => (await pool.query(sql))[0];
  res.json({ success: true, data: {
    donors_by_blood_group: await q('SELECT blood_group AS label, COUNT(*) AS value FROM donors GROUP BY blood_group ORDER BY blood_group'),
    requests_by_blood_group: await q('SELECT blood_group AS label, COUNT(*) AS value FROM blood_requests GROUP BY blood_group ORDER BY blood_group'),
    requests_by_status: await q('SELECT request_status AS label, COUNT(*) AS value FROM blood_requests GROUP BY request_status'),
    requests_by_urgency: await q('SELECT urgency_level AS label, COUNT(*) AS value FROM blood_requests GROUP BY urgency_level'),
    donors_by_review: await q(`SELECT ${E.REVIEW_STATUS_SQL} AS label, COUNT(*) AS value FROM donors d GROUP BY label`),
    registrations_by_month: await q("SELECT DATE_FORMAT(created_at,'%Y-%m') AS label, COUNT(*) AS value FROM users WHERE role<>'admin' GROUP BY label ORDER BY label DESC LIMIT 12"),
    sector_distribution: await q('SELECT c.city_name AS city, s.sector_name AS sector, COUNT(d.donor_id) AS donors FROM sectors s JOIN cities c ON c.city_id=s.city_id LEFT JOIN donors d ON d.sector_id=s.sector_id GROUP BY s.sector_id ORDER BY donors DESC, c.city_name, s.sector_name')
  } });
});

exports.settings = asyncHandler(async (req, res) => {
  const [[v]] = await pool.query('SELECT VERSION() AS version');
  res.json({ success: true, data: { eligibility_days: config.eligibilityDays, database: config.db.database, database_version: v.version, environment: config.env, notifications: 'In-app only (no SMS/WhatsApp provider configured)' } });
});

exports.listCities = asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT c.city_id, c.city_name, c.district, c.state, COUNT(DISTINCT s.sector_id) AS sectors,
            (SELECT COUNT(*) FROM donors d JOIN sectors s2 ON s2.sector_id=d.sector_id WHERE s2.city_id=c.city_id) AS donors
     FROM cities c LEFT JOIN sectors s ON s.city_id=c.city_id GROUP BY c.city_id ORDER BY c.state, c.district, c.city_name`);
  res.json({ success: true, data: rows });
});

exports.listSectors = asyncHandler(async (req, res) => {
  const p = []; let w = '';
  if (req.query.city_id) { w = ' WHERE s.city_id=?'; p.push(V.id(req.query.city_id, 'city')); }
  const [rows] = await pool.query(
    `SELECT s.sector_id, s.sector_name, c.city_id, c.city_name, c.district, c.state, COUNT(d.donor_id) AS donors
     FROM sectors s JOIN cities c ON c.city_id=s.city_id LEFT JOIN donors d ON d.sector_id=s.sector_id${w}
     GROUP BY s.sector_id ORDER BY c.city_name, s.sector_name`, p);
  res.json({ success: true, data: rows });
});
