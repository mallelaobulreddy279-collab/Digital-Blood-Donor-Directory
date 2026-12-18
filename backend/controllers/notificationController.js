const { pool } = require('../config/database');
const { AppError, asyncHandler } = require('../utils/errors');
const V = require('../utils/validators');

exports.list = asyncHandler(async (req, res) => {
  const pg = V.page(req.query, 100);
  const unreadOnly = req.query.unread === '1';
  const w = 'user_id = ?' + (unreadOnly ? ' AND is_read = 0' : '');
  const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM notifications WHERE ${w}`, [req.user.user_id]);
  const [[{ unread }]] = await pool.query('SELECT COUNT(*) AS unread FROM notifications WHERE user_id=? AND is_read=0', [req.user.user_id]);
  const [rows] = await pool.query(`SELECT notification_id, title, message, is_read, created_at FROM notifications WHERE ${w} ORDER BY created_at DESC, notification_id DESC LIMIT ? OFFSET ?`, [req.user.user_id, pg.limit, pg.offset]);
  res.json({ success: true, data: rows, unread_count: unread, pagination: { page: pg.page, limit: pg.limit, total, pages: Math.max(1, Math.ceil(total / pg.limit)) } });
});

exports.markRead = asyncHandler(async (req, res) => {
  const [r] = await pool.query('UPDATE notifications SET is_read=1 WHERE notification_id=? AND user_id=?', [V.id(req.params.id, 'notification'), req.user.user_id]);
  if (!r.affectedRows) throw new AppError(404, 'Notification not found.');
  res.json({ success: true });
});

exports.markAllRead = asyncHandler(async (req, res) => {
  const [r] = await pool.query('UPDATE notifications SET is_read=1 WHERE user_id=? AND is_read=0', [req.user.user_id]);
  res.json({ success: true, updated: r.affectedRows });
});
