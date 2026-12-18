const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') });

module.exports = {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '3000', 10),
  db: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '3306', 10),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'blood_donor_directory'
  },
  sessionSecret: process.env.SESSION_SECRET || 'dev-only-secret-change-me',
  cookieSecure: process.env.COOKIE_SECURE === 'true',
  eligibilityDays: parseInt(process.env.ELIGIBILITY_DAYS || '90', 10)
};
