// Creates the database, tables, indexes and (optionally) demo data.
//   npm run db:setup          -> schema + indexes + demo seed (skips seed if users already exist)
//   npm run db:reset          -> DROP the database first, then rebuild everything
//   node backend/scripts/setup-db.js --no-seed
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const config = require('../config');

(async () => {
  const args = process.argv.slice(2);
  const dir = path.join(__dirname, '..', '..', 'database');
  const dbName = config.db.database;
  if (!/^[A-Za-z0-9_]+$/.test(dbName)) throw new Error('DB_NAME may only contain letters, numbers and underscores.');
  const rename = sql => sql.replace(/blood_donor_directory/g, dbName);
  const conn = await mysql.createConnection({ host: config.db.host, port: config.db.port, user: config.db.user, password: config.db.password, multipleStatements: true });
  try {
    if (args.includes('--reset')) { await conn.query(`DROP DATABASE IF EXISTS \`${dbName}\``); console.log(`Dropped database ${dbName}`); }
    await conn.query(rename(fs.readFileSync(path.join(dir, 'schema.sql'), 'utf8')));
    console.log('Schema created.');
    await conn.query(rename(fs.readFileSync(path.join(dir, 'relationships.sql'), 'utf8')));
    console.log('Indexes verified.');
    if (!args.includes('--no-seed')) {
      const [[{ n }]] = await conn.query(`SELECT COUNT(*) AS n FROM \`${dbName}\`.users`);
      if (n === 0) { await conn.query(rename(fs.readFileSync(path.join(dir, 'seed.sql'), 'utf8'))); console.log('Demo data loaded (all fictional).'); }
      else console.log('Users already exist - demo data skipped. Use "npm run db:reset" for a clean rebuild.');
    }
    console.log('Done.');
  } finally { await conn.end(); }
})().catch(e => { console.error('Setup failed:', e.message); process.exit(1); });
