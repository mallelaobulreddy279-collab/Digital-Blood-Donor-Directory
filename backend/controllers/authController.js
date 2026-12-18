const bcrypt = require('bcryptjs');
const { pool, withTransaction } = require('../config/database');
const { AppError, asyncHandler } = require('../utils/errors');
const V = require('../utils/validators');
const User = require('../models/User');
const Location = require('../models/Location');
const { notify } = require('../services/notificationService');
const { ensureToken } = require('../middleware/csrf');

const DUMMY_HASH = bcrypt.hashSync('not-a-real-password-1', 10); // equalises timing for unknown emails
const regenerate = req => new Promise((res, rej) => req.session.regenerate(e => (e ? rej(e) : res())));
const safeUser = u => ({ user_id: u.user_id, full_name: u.full_name, email: u.email, phone: u.phone, role: u.role, is_verified: !!u.is_verified });

exports.csrf = (req, res) => res.json({ success: true, csrfToken: ensureToken(req) });

exports.register = asyncHandler(async (req, res) => {
  const b = req.body || {};
  const role = V.oneOf(b.role, ['donor', 'recipient'], 'Role');
  const full_name = V.name(b.full_name);
  const email = V.email(b.email);
  const phone = V.phone(b.phone);
  const pw = V.password(b.password);
  let donor = null;
  if (role === 'donor') {
    donor = { blood_group: V.bloodGroup(b.blood_group), sector_id: V.id(b.sector_id, 'sector'),
      last_donation_date: b.last_donation_date ? V.pastDate(b.last_donation_date, 'Last donation date') : null };
    if (!(await Location.sectorWithCity(donor.sector_id))) throw new AppError(400, 'Selected sector does not exist.');
  }
  if (await User.findByEmail(email)) throw new AppError(409, 'An account with this email already exists.');
  const hash = await bcrypt.hash(pw, 10);

  const userId = await withTransaction(async conn => {
    const [u] = await conn.query('INSERT INTO users (full_name,email,phone,password_hash,role) VALUES (?,?,?,?,?)', [full_name, email, phone, hash, role]);
    if (role === 'donor') {
      const [d] = await conn.query('INSERT INTO donors (user_id,blood_group,sector_id,last_donation_date) VALUES (?,?,?,?)',
        [u.insertId, donor.blood_group, donor.sector_id, donor.last_donation_date]);
      if (donor.last_donation_date) {
        await conn.query("INSERT INTO donation_history (donor_id,donation_date,donation_location,donation_status) VALUES (?,?,?,'self_reported')",
          [d.insertId, donor.last_donation_date, 'Reported at registration']);
      }
    } else {
      await conn.query('INSERT INTO recipients (user_id) VALUES (?)', [u.insertId]);
    }
    await notify(u.insertId, 'Welcome!', role === 'donor'
      ? 'Thank you for registering as a donor. Your profile is under eligibility review; final eligibility needs professional medical screening.'
      : 'Welcome! You can now search donors and submit emergency blood requests.', conn);
    return u.insertId;
  });

  await regenerate(req);
  req.session.userId = userId;
  const user = await User.findById(userId);
  res.status(201).json({ success: true, message: 'Registration successful.', user: safeUser(user), csrfToken: ensureToken(req) });
});

function loginHandler(adminOnly) {
  return asyncHandler(async (req, res) => {
    const email = V.email((req.body || {}).email);
    const pw = (req.body || {}).password;
    if (typeof pw !== 'string' || !pw) throw new AppError(400, 'Password is required.');
    const user = await User.findByEmail(email);
    const ok = await bcrypt.compare(pw, user ? user.password_hash : DUMMY_HASH);
    if (!user || !ok) throw new AppError(401, 'Invalid email or password.');
    if (user.account_status !== 'active') throw new AppError(403, 'Your account is suspended. Please contact the administrator.');
    if (adminOnly && user.role !== 'admin') throw new AppError(403, 'This login is for administrators only.');
    if (!adminOnly && user.role === 'admin') throw new AppError(403, 'Administrators must use the admin login page.');
    await regenerate(req);                       // new session id after login (prevents session fixation)
    req.session.userId = user.user_id;
    res.json({ success: true, message: 'Login successful.', user: safeUser(user), csrfToken: ensureToken(req) });
  });
}
exports.login = loginHandler(false);
exports.adminLogin = loginHandler(true);

exports.logout = (req, res, next) => {
  req.session.destroy(err => {
    if (err) return next(err);
    res.clearCookie('bdd.sid');
    res.json({ success: true, message: 'Logged out.' });
  });
};

exports.me = asyncHandler(async (req, res) => {
  const unread = await User.unreadCount(req.user.user_id);
  res.json({ success: true, user: safeUser(req.user), unread_notifications: unread });
});

exports.changePassword = asyncHandler(async (req, res) => {
  const { current_password, new_password } = req.body || {};
  const [rows] = await pool.query('SELECT password_hash FROM users WHERE user_id = ?', [req.user.user_id]);
  if (typeof current_password !== 'string' || !(await bcrypt.compare(current_password, rows[0].password_hash))) throw new AppError(400, 'Current password is incorrect.');
  V.password(new_password);
  await pool.query('UPDATE users SET password_hash = ? WHERE user_id = ?', [await bcrypt.hash(new_password, 10), req.user.user_id]);
  res.json({ success: true, message: 'Password updated.' });
});
