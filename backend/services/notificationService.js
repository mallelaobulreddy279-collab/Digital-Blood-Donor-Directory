const { pool } = require('../config/database');

async function notify(userId, title, message, conn = pool) {
  await conn.query('INSERT INTO notifications (user_id, title, message) VALUES (?,?,?)', [userId, title.slice(0, 150), message.slice(0, 500)]);
}

async function notifyMany(userIds, title, message, conn = pool) {
  if (!userIds.length) return 0;
  const rows = userIds.map(id => [id, title.slice(0, 150), message.slice(0, 500)]);
  await conn.query('INSERT INTO notifications (user_id, title, message) VALUES ?', [rows]);
  return userIds.length;
}

async function notifyAdmins(title, message, conn = pool) {
  const [admins] = await conn.query("SELECT user_id FROM users WHERE role='admin' AND account_status='active'");
  return notifyMany(admins.map(a => a.user_id), title, message, conn);
}

async function logAdmin(adminId, activity, conn = pool) {
  await conn.query('INSERT INTO admin_activity_logs (admin_user_id, activity) VALUES (?,?)', [adminId, activity.slice(0, 300)]);
}

module.exports = { notify, notifyMany, notifyAdmins, logAdmin };
