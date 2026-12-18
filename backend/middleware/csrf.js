const crypto = require('crypto');
const { AppError } = require('../utils/errors');

// Synchroniser-token CSRF protection: the token lives in the server session and the
// frontend must echo it in the X-CSRF-Token header on every state-changing request.
function ensureToken(req) {
  if (!req.session.csrfToken) req.session.csrfToken = crypto.randomBytes(24).toString('hex');
  return req.session.csrfToken;
}
function csrfProtection(req, res, next) {
  ensureToken(req);
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const sent = req.get('x-csrf-token');
  const expected = req.session.csrfToken;
  if (!sent || sent.length !== expected.length ||
      !crypto.timingSafeEqual(Buffer.from(sent), Buffer.from(expected))) {
    return next(new AppError(403, 'Invalid or missing CSRF token. Please refresh the page.'));
  }
  next();
}
module.exports = { csrfProtection, ensureToken };
