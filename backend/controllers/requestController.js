const { pool, withTransaction } = require('../config/database');
const { AppError, asyncHandler } = require('../utils/errors');
const V = require('../utils/validators');
const BloodRequest = require('../models/BloodRequest');
const Donor = require('../models/Donor');
const Location = require('../models/Location');
const E = require('../services/eligibility');
const { notify, notifyMany, notifyAdmins, logAdmin } = require('../services/notificationService');

const STATUSES = ['pending', 'under_review', 'active', 'fulfilled', 'cancelled'];
const OPEN = ['pending', 'under_review', 'active'];
const labelOf = s => s.replace('_', ' ');

// Hides recipient identity: used for donor-facing views.
const donorView = r => ({ request_id: r.request_id, blood_group: r.blood_group, units_required: r.units_required, hospital_name: r.hospital_name,
  urgency_level: r.urgency_level, request_status: r.request_status, additional_info: r.additional_info, city: r.city_name, sector: r.sector_name, created_at: r.created_at });

exports.create = asyncHandler(async (req, res) => {
  const b = req.body || {};
  const blood_group = V.bloodGroup(b.blood_group);
  const city_id = V.id(b.city_id, 'city');
  const sector_id = V.id(b.sector_id, 'sector');
  const units = V.id(b.units_required, 'units');
  if (units > 10) throw new AppError(400, 'Units required must be between 1 and 10.');
  const hospital = V.text(b.hospital_name, 'Hospital name', 150);
  const urgency = V.oneOf(b.urgency_level, ['normal', 'urgent', 'critical'], 'Urgency level');
  const info = V.text(b.additional_info, 'Additional information', 500, false);
  const loc = await Location.sectorWithCity(sector_id);
  if (!loc || loc.city_id !== city_id) throw new AppError(400, 'The selected sector does not belong to the selected city.');
  const [[rec]] = await pool.query('SELECT recipient_id FROM recipients WHERE user_id=?', [req.user.user_id]);
  if (!rec) throw new AppError(403, 'Only recipients can submit blood requests.');

  const compatible = V.COMPATIBLE_DONORS[blood_group];
  const result = await withTransaction(async conn => {
    const [ins] = await conn.query(
      'INSERT INTO blood_requests (recipient_id,blood_group,city_id,sector_id,units_required,hospital_name,urgency_level,additional_info) VALUES (?,?,?,?,?,?,?,?)',
      [rec.recipient_id, blood_group, city_id, sector_id, units, hospital, urgency, info]);
    // Match: contactable donors with a compatible group in the same sector; fall back to the whole city.
    const base = `SELECT d.user_id FROM donors d JOIN users u ON u.user_id=d.user_id JOIN sectors s ON s.sector_id=d.sector_id
                  WHERE d.blood_group IN (?) AND (${E.CONTACT_STATUS_SQL}) = 'available_for_contact'`;
    let [m] = await conn.query(base + ' AND d.sector_id = ?', [compatible, sector_id]);
    let scope = 'sector';
    if (!m.length) { [m] = await conn.query(base + ' AND s.city_id = ?', [compatible, city_id]); scope = 'city'; }
    const title = `${urgency.toUpperCase()}: ${blood_group} blood needed`;
    const msg = `${units} unit(s) of ${blood_group} needed at ${hospital}, ${loc.sector_name}, ${loc.city_name}. Open "Emergency requests" to respond.`;
    await notifyMany(m.map(x => x.user_id), title, msg, conn);
    await notify(req.user.user_id, 'Request submitted', `Your ${blood_group} request #${ins.insertId} was saved. ${m.length} matching donor(s) in your ${scope} were notified.`, conn);
    await notifyAdmins('New blood request', `Request #${ins.insertId}: ${blood_group} x${units} (${urgency}) in ${loc.city_name}.`, conn);
    return { id: ins.insertId, matched: m.length, scope };
  });
  res.status(201).json({ success: true, message: 'Request submitted.', data: { request_id: result.id, donors_notified: result.matched, matched_scope: result.scope } });
});

exports.list = asyncHandler(async (req, res) => {
  const q = req.query;
  const where = []; const p = [];
  if (req.user.role === 'recipient') { where.push('rc.user_id = ?'); p.push(req.user.user_id); }
  else if (req.user.role !== 'admin') throw new AppError(403, 'Donors should use the emergency requests list.');
  if (q.status) { where.push('r.request_status = ?'); p.push(V.oneOf(q.status, STATUSES, 'Status')); }
  if (q.blood_group) { where.push('r.blood_group = ?'); p.push(V.bloodGroup(q.blood_group)); }
  if (q.urgency) { where.push('r.urgency_level = ?'); p.push(V.oneOf(q.urgency, ['normal', 'urgent', 'critical'], 'Urgency')); }
  const w = where.length ? ' WHERE ' + where.join(' AND ') : '';
  const pg = V.page(q, 100);
  const from = BloodRequest.SELECT.slice(BloodRequest.SELECT.indexOf('FROM blood_requests'));
  const [[{ total }]] = await pool.query('SELECT COUNT(*) AS total ' + from + w, p);
  const [rows] = await pool.query(BloodRequest.SELECT + w + ' ORDER BY r.created_at DESC, r.request_id DESC LIMIT ? OFFSET ?', [...p, pg.limit, pg.offset]);
  const data = req.user.role === 'admin' ? rows : rows.map(({ recipient_name, recipient_user_id, ...r }) => r);
  res.json({ success: true, data, pagination: { page: pg.page, limit: pg.limit, total, pages: Math.max(1, Math.ceil(total / pg.limit)) } });
});

exports.get = asyncHandler(async (req, res) => {
  const r = await BloodRequest.byId(V.id(req.params.id, 'request id'));
  if (!r || (req.user.role !== 'admin' && r.recipient_user_id !== req.user.user_id)) throw new AppError(404, 'Request not found.');
  res.json({ success: true, data: r });
});

exports.updateStatus = asyncHandler(async (req, res) => {
  const status = V.oneOf((req.body || {}).request_status, STATUSES, 'Status');
  const r = await BloodRequest.byId(V.id(req.params.id, 'request id'));
  const isAdmin = req.user.role === 'admin';
  if (!r || (!isAdmin && r.recipient_user_id !== req.user.user_id)) throw new AppError(404, 'Request not found.');
  if (!isAdmin) {
    if (!['cancelled', 'fulfilled'].includes(status)) throw new AppError(403, 'You can only mark your request as fulfilled or cancelled.');
    if (!OPEN.includes(r.request_status)) throw new AppError(409, `A ${labelOf(r.request_status)} request cannot be changed.`);
  }
  await pool.query('UPDATE blood_requests SET request_status=? WHERE request_id=?', [status, r.request_id]);
  if (isAdmin) {
    await logAdmin(req.user.user_id, `Changed request #${r.request_id} status to ${status}`);
    await notify(r.recipient_user_id, 'Request status updated', `Your ${r.blood_group} request #${r.request_id} is now "${labelOf(status)}".`);
  } else {
    await notifyAdmins('Request status changed', `Recipient set request #${r.request_id} to "${labelOf(status)}".`);
  }
  res.json({ success: true, message: `Request marked ${labelOf(status)}.` });
});

// Donor-facing list: requests in the donor's city that their blood group could serve.
exports.relevant = asyncHandler(async (req, res) => {
  const d = await Donor.byUserId(req.user.user_id);
  if (!d) throw new AppError(404, 'Donor profile not found.');
  const groups = V.groupsDonorCanServe(d.blood_group);
  const [rows] = await pool.query(
    `${BloodRequest.SELECT} WHERE r.blood_group IN (?) AND r.city_id = ? AND r.request_status IN ('pending','under_review','active')
     ORDER BY FIELD(r.urgency_level,'critical','urgent','normal'), r.created_at DESC LIMIT 50`, [groups, d.city_id]);
  const [resp] = await pool.query("SELECT requester_user_id FROM contact_requests WHERE donor_id=? AND status='approved'", [d.donor_id]);
  const responded = new Set(resp.map(x => x.requester_user_id));
  res.json({ success: true, data: rows.map(r => ({ ...donorView(r), in_my_sector: r.sector_id === d.sector_id, already_responded: responded.has(r.recipient_user_id) })),
    notice: 'Blood-group matching here is only for routing requests. Final compatibility and eligibility are decided by medical staff.' });
});

// A donor volunteers: this counts as consent, so the recipient receives the donor's contact via an approved contact request.
exports.respond = asyncHandler(async (req, res) => {
  const d = await Donor.byUserId(req.user.user_id);
  if (!d) throw new AppError(404, 'Donor profile not found.');
  if (d.contact_status !== 'available_for_contact') throw new AppError(409, 'You are not currently available for contact.');
  const r = await BloodRequest.byId(V.id(req.params.id, 'request id'));
  if (!r || !OPEN.includes(r.request_status) || r.city_id !== d.city_id || !V.groupsDonorCanServe(d.blood_group).includes(r.blood_group)) throw new AppError(404, 'Request not found.');
  await pool.query(
    `INSERT INTO contact_requests (donor_id, requester_user_id, message, status, responded_at) VALUES (?,?,?, 'approved', NOW())
     ON DUPLICATE KEY UPDATE status='approved', responded_at=NOW()`, [d.donor_id, r.recipient_user_id, `Donor volunteered for request #${r.request_id}`]);
  await notify(r.recipient_user_id, 'A donor is willing to help',
    `${Donor.maskName(d.full_name)} (${d.blood_group}, ${d.sector_name}) responded to request #${r.request_id}. Their phone number is now in "My contacts".`);
  res.json({ success: true, message: 'Thank you! The recipient can now see your phone number.' });
});
