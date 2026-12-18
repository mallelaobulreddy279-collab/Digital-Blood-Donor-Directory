const { pool } = require('../config/database');
module.exports = {
  async findByEmail(email) {
    const [r] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
    return r[0] || null;
  },
  async findById(id) {
    const [r] = await pool.query('SELECT user_id, full_name, email, phone, role, account_status, is_verified, created_at FROM users WHERE user_id = ?', [id]);
    return r[0] || null;
  },
  async unreadCount(userId) {
    const [r] = await pool.query('SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND is_read = 0', [userId]);
    return r[0].n;
  }
};
