const { AppError } = require('../utils/errors');
const { pool } = require('../config/database');

// Loads the logged-in user from the session on every request (so a suspended account loses access immediately).
async function requireAuth(req, res, next) {
  try {
    if (!req.session || !req.session.userId) throw new AppError(401, 'Please log in to continue.');
    const [rows] = await pool.query(
      'SELECT user_id, full_name, email, phone, role, account_status, is_verified FROM users WHERE user_id = ?',
      [req.session.userId]);
    const user = rows[0];
    if (!user) throw new AppError(401, 'Session expired. Please log in again.');
    if (user.account_status !== 'active') throw new AppError(403, 'Your account is suspended. Please contact the administrator.');
    req.user = user;
    next();
  } catch (e) { next(e); }
}

// Same as requireAuth but never fails: used on public pages that show extra info to logged-in users.
async function optionalAuth(req, res, next) {
  if (!req.session || !req.session.userId) return next();
  return requireAuth(req, res, err => { if (err) req.user = undefined; next(); });
}

const requireRole = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) return next(new AppError(403, 'You do not have permission to access this resource.'));
  next();
};

module.exports = { requireAuth, optionalAuth, requireRole };
