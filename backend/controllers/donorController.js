const { pool, withTransaction } = require('../config/database');
const { AppError, asyncHandler } = require('../utils/errors');
const V = require('../utils/validators');
const Donor = require('../models/Donor');
const Location = require('../models/Location');
const E = require('../services/eligibility');

async function myDonor(req) {
  const d = await Donor.byUserId(req.user.user_id);
  if (!d) throw new AppError(404, 'Donor profile not found.');
  return d;
}

exports.search = asyncHandler(async (req, res) => {
  const q = req.query;
  const f = {};
  if (q.blood_group) f.blood_group = V.bloodGroup(q.blood_group);
  if (q.state) f.state = String(q.state).slice(0, 80);
  if (q.district) f.district = String(q.district).slice(0, 80);
  if (q.city_id) f.city_id = V.id(q.city_id, 'city');
  if (q.sector_id) f.sector_id = V.id(q.sector_id, 'sector');
  f.cleared_only = q.cleared_only === '1' || q.cleared_only === 'true';
  f.sort = q.sort; f.order = q.order;
  const pg = V.page(q, 50);
  const { rows, total } = await Donor.search(f, pg);
  res.json({ success: true, data: rows.map(Donor.publicView), notice: E.DISCLAIMER,
    pagination: { page: pg.page, limit: pg.limit, total, pages: Math.max(1, Math.ceil(total / pg.limit)) } });
});

exports.getPublic = asyncHandler(async (req, res) => {
  const d = await Donor.byId(V.id(req.params.id, 'donor id'));
  if (!d || d.contact_status === 'not_eligible_for_contact') throw new AppError(404, 'Donor not found.');
  res.json({ success: true, data: Donor.publicView(d), notice: E.DISCLAIMER });
});

exports.getProfile = asyncHandler(async (req, res) => {
  const d = await myDonor(req);
  res.json({ success: true, data: d, eligibility_days: E.days, notice: E.DISCLAIMER,
    availability_block_reason: E.availabilityBlockReason(d) });
});

exports.updateProfile = asyncHandler(async (req, res) => {
  const b = req.body || {};
  const d = await myDonor(req);
  const full_name = b.full_name !== undefined ? V.name(b.full_name) : d.full_name;
  const phone = b.phone !== undefined ? V.phone(b.phone) : d.phone;
  const blood_group = b.blood_group !== undefined ? V.bloodGroup(b.blood_group) : d.blood_group;
  const sector_id = b.sector_id !== undefined ? V.id(b.sector_id, 'sector') : d.sector_id;
  let last = d.last_donation_date;
  if (b.last_donation_date !== undefined) last = b.last_donation_date ? V.pastDate(b.last_donation_date, 'Last donation date') : null;
  if (sector_id !== d.sector_id && !(await Location.sectorWithCity(sector_id))) throw new AppError(400, 'Selected sector does not exist.');
  // Changing medical-relevant details invalidates any earlier clearance: it must be re-reviewed.
  const medicalChange = blood_group !== d.blood_group || last !== d.last_donation_date;
  await withTransaction(async conn => {
    await conn.query('UPDATE users SET full_name=?, phone=? WHERE user_id=?', [full_name, phone, req.user.user_id]);
    await conn.query(
      `UPDATE donors SET blood_group=?, sector_id=?, last_donation_date=?,
         eligibility_status = IF(? AND eligibility_status='medically_cleared','under_review',eligibility_status),
         profile_verified = IF(?,0,profile_verified) WHERE donor_id=?`,
      [blood_group, sector_id, last, medicalChange, medicalChange, d.donor_id]);
  });
  const fresh = await Donor.byId(d.donor_id);
  res.json({ success: true, message: medicalChange ? 'Profile updated. Because medical details changed, your profile is back under eligibility review.' : 'Profile updated.', data: fresh });
});

exports.updateAvailability = asyncHandler(async (req, res) => {
  const status = V.oneOf((req.body || {}).availability_status, ['available', 'temporarily_unavailable'], 'Availability');
  const d = await myDonor(req);
  if (status === 'available') {
    const reason = E.availabilityBlockReason(d);
    if (reason) throw new AppError(409, reason);   // a manual toggle can never override an eligibility restriction
  }
  await pool.query('UPDATE donors SET availability_status=? WHERE donor_id=?', [status, d.donor_id]);
  res.json({ success: true, message: 'Availability updated.', data: await Donor.byId(d.donor_id) });
});

exports.history = asyncHandler(async (req, res) => {
  const d = await myDonor(req);
  const [rows] = await pool.query('SELECT donation_id, donation_date, donation_location, donation_status FROM donation_history WHERE donor_id=? ORDER BY donation_date DESC, donation_id DESC', [d.donor_id]);
  res.json({ success: true, data: rows });
});

exports.addHistory = asyncHandler(async (req, res) => {
  const b = req.body || {};
  const date = V.pastDate(b.donation_date, 'Donation date');
  const location = V.text(b.donation_location, 'Donation location', 150);
  const d = await myDonor(req);
  await withTransaction(async conn => {
    await conn.query("INSERT INTO donation_history (donor_id,donation_date,donation_location,donation_status) VALUES (?,?,?,'self_reported')", [d.donor_id, date, location]);
    // A newer donation updates the last-donation date and sends the profile back to review.
    if (!d.last_donation_date || date > d.last_donation_date) {
      await conn.query("UPDATE donors SET last_donation_date=?, eligibility_status=IF(eligibility_status='medically_cleared','under_review',eligibility_status), profile_verified=0 WHERE donor_id=?", [date, d.donor_id]);
    }
  });
  res.status(201).json({ success: true, message: 'Donation recorded as self-reported. An administrator can verify it.', data: await Donor.byId(d.donor_id) });
});

// Real counts for the home page (no personal data).
exports.publicStats = asyncHandler(async (req, res) => {
  const [[a]] = await pool.query(`SELECT COUNT(*) AS donors, SUM(${E.CONTACT_STATUS_SQL} = 'available_for_contact') AS available FROM donors d JOIN users u ON u.user_id=d.user_id`);
  const [[b]] = await pool.query('SELECT (SELECT COUNT(*) FROM cities) AS cities, (SELECT COUNT(*) FROM sectors) AS sectors, (SELECT COUNT(*) FROM blood_requests WHERE request_status=\'fulfilled\') AS fulfilled');
  res.json({ success: true, data: { donors: a.donors, available_donors: Number(a.available || 0), cities: b.cities, sectors: b.sectors, fulfilled_requests: b.fulfilled } });
});
