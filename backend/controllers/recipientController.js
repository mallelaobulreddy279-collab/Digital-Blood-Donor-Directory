const { pool } = require('../config/database');
const { AppError, asyncHandler } = require('../utils/errors');
const V = require('../utils/validators');

exports.getProfile = asyncHandler(async (req, res) => {
  const [[r]] = await pool.query('SELECT recipient_id, created_at FROM recipients WHERE user_id=?', [req.user.user_id]);
  if (!r) throw new AppError(404, 'Recipient profile not found.');
  const [[s]] = await pool.query(
    `SELECT COUNT(*) AS total, SUM(request_status IN ('pending','under_review','active')) AS open_requests, SUM(request_status='fulfilled') AS fulfilled
     FROM blood_requests WHERE recipient_id=?`, [r.recipient_id]);
  res.json({ success: true, data: { ...req.user, recipient_id: r.recipient_id, member_since: r.created_at,
    stats: { total: s.total, open: Number(s.open_requests || 0), fulfilled: Number(s.fulfilled || 0) } } });
});

exports.updateProfile = asyncHandler(async (req, res) => {
  const b = req.body || {};
  const full_name = b.full_name !== undefined ? V.name(b.full_name) : req.user.full_name;
  const phone = b.phone !== undefined ? V.phone(b.phone) : req.user.phone;
  await pool.query('UPDATE users SET full_name=?, phone=? WHERE user_id=?', [full_name, phone, req.user.user_id]);
  res.json({ success: true, message: 'Profile updated.' });
});
