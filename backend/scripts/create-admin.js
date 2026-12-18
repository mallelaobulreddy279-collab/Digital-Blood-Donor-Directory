// Creates (or resets the password of) the first administrator using values from .env.
const bcrypt = require('bcryptjs');
const { pool } = require('../config/database');
const V = require('../utils/validators');

(async () => {
  const name = V.name(process.env.ADMIN_NAME || 'Site Administrator');
  const email = V.email(process.env.ADMIN_EMAIL || '');
  const phone = V.phone(process.env.ADMIN_PHONE || '9000000000');
  const pw = V.password(process.env.ADMIN_PASSWORD || '');
  const hash = await bcrypt.hash(pw, 10);
  const [ex] = await pool.query('SELECT user_id FROM users WHERE email=?', [email]);
  if (ex[0]) {
    await pool.query("UPDATE users SET password_hash=?, role='admin', account_status='active', is_verified=1 WHERE user_id=?", [hash, ex[0].user_id]);
    console.log(`Existing account ${email} promoted/reset as administrator.`);
  } else {
    await pool.query("INSERT INTO users (full_name,email,phone,password_hash,role,is_verified) VALUES (?,?,?,?, 'admin', 1)", [name, email, phone, hash]);
    console.log(`Administrator ${email} created.`);
  }
  await pool.end();
})().catch(e => { console.error('Failed:', e.message); process.exit(1); });
