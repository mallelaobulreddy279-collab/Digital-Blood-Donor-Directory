const { pool } = require('../config/database');
const { AppError, asyncHandler } = require('../utils/errors');
const V = require('../utils/validators');
const Donor = require('../models/Donor');
const { notify } = require('../services/notificationService');

// Phone numbers are released ONLY through this approval flow.
exports.create = asyncHandler(async (req, res) => {
  const donorId = V.id((req.body || {}).donor_id, 'donor');
  const message = V.text((req.body || {}).message, 'Message', 300, false);
  const d = await Donor.byId(donorId);
  if (!d || d.contact_status !== 'available_for_contact') throw new AppError(409, 'This donor is not available for contact right now.');
  if (d.user_id === req.user.user_id) throw new AppError(400, 'You cannot contact yourself.');
  const [ex] = await pool.query('SELECT contact_id, status FROM contact_requests WHERE donor_id=? AND requester_user_id=?', [donorId, req.user.user_id]);
  if (ex[0] && ex[0].status === 'pending') throw new AppError(409, 'You already have a pending request to this donor.');
  if (ex[0] && ex[0].status === 'approved') throw new AppError(409, 'This donor already approved your request. See "My contacts".');
  if (ex[0]) await pool.query("UPDATE contact_requests SET status='pending', message=?, responded_at=NULL, created_at=NOW() WHERE contact_id=?", [message, ex[0].contact_id]);
  else await pool.query('INSERT INTO contact_requests (donor_id, requester_user_id, message) VALUES (?,?,?)', [donorId, req.user.user_id, message]);
  await notify(d.user_id, 'Contact request received', `${Donor.maskName(req.user.full_name)} (${req.user.role}) would like to contact you. Approve or decline in "Contact requests".`);
  res.status(201).json({ success: true, message: 'Contact request sent. The donor will be notified; their phone number is shared only if they approve.' });
});

exports.sent = asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT cr.contact_id, cr.status, cr.message, cr.created_at, cr.responded_at, d.donor_id, d.blood_group, u.full_name, s.sector_name, c.city_name,
            CASE WHEN cr.status='approved' AND u.account_status='active' THEN u.phone END AS donor_phone
     FROM contact_requests cr JOIN donors d ON d.donor_id=cr.donor_id JOIN users u ON u.user_id=d.user_id
     JOIN sectors s ON s.sector_id=d.sector_id JOIN cities c ON c.city_id=s.city_id
     WHERE cr.requester_user_id=? ORDER BY cr.created_at DESC`, [req.user.user_id]);
  res.json({ success: true, data: rows.map(r => ({ ...r, donor_name: Donor.maskName(r.full_name), full_name: undefined })) });
});

exports.received = asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT cr.contact_id, cr.status, cr.message, cr.created_at, cr.responded_at, ru.full_name AS requester_name, ru.role AS requester_role,
            CASE WHEN cr.status='approved' THEN ru.phone END AS requester_phone
     FROM contact_requests cr JOIN donors d ON d.donor_id=cr.donor_id JOIN users ru ON ru.user_id=cr.requester_user_id
     WHERE d.user_id=? ORDER BY cr.created_at DESC`, [req.user.user_id]);
  res.json({ success: true, data: rows.map(r => ({ ...r, requester_name: Donor.maskName(r.requester_name) })) });
});

exports.respond = asyncHandler(async (req, res) => {
  const id = V.id(req.params.id, 'contact request');
  const status = V.oneOf((req.body || {}).status, ['approved', 'declined'], 'Status');
  const [rows] = await pool.query(
    'SELECT cr.*, d.user_id AS donor_user_id FROM contact_requests cr JOIN donors d ON d.donor_id=cr.donor_id WHERE cr.contact_id=?', [id]);
  const cr = rows[0];
  if (!cr || cr.donor_user_id !== req.user.user_id) throw new AppError(404, 'Contact request not found.');
  if (cr.status !== 'pending') throw new AppError(409, 'This request was already answered.');
  await pool.query('UPDATE contact_requests SET status=?, responded_at=NOW() WHERE contact_id=?', [status, id]);
  await notify(cr.requester_user_id, status === 'approved' ? 'Contact request approved' : 'Contact request declined',
    status === 'approved' ? 'A donor approved your request. Their phone number is now visible in "My contacts".' : 'A donor declined your contact request.');
  res.json({ success: true, message: `Request ${status}.` });
});
