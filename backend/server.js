const app = require('./app');
const config = require('./config');
const { pool } = require('./config/database');

(async () => {
  try {
    await pool.query('SELECT 1');
    console.log(`[DB] Connected to MySQL database "${config.db.database}"`);
  } catch (e) {
    console.error('[DB] Could not connect to MySQL:', e.message);
    console.error('     Check your .env file and make sure MySQL is running and the database was created (npm run db:setup).');
    process.exit(1);
  }
  app.listen(config.port, () => console.log(`Server running at http://localhost:${config.port}`));
})();
