# Installation Guide (Windows / macOS / Linux)

1. **Install** Node.js 18+ and MySQL 8 (or MariaDB 10.5+). Verify: `node -v`, `npm -v`, `mysql --version`.
2. **Open the folder** `Digital-Blood-Donor-Directory` in VS Code (File → Open Folder), then open a terminal (Ctrl+`).
3. **Create `.env`:** copy `.env.example` to `.env` and fill in `DB_USER`, `DB_PASSWORD`, `SESSION_SECRET`.
4. **Install packages:** `npm install`
5. **Create database + demo data:** `npm run db:setup`  
   *Error "Access denied"?* check `DB_USER`/`DB_PASSWORD`. *"ECONNREFUSED"?* MySQL is not running (start the MySQL service).
6. **Start:** `npm start` → open http://localhost:3000
7. **Test (optional):** `npm test`

## Using MySQL Workbench instead
Open `database/schema.sql`, run it; then `relationships.sql`; then `seed.sql`. Make sure `DB_NAME` in `.env` is `blood_donor_directory`.

## Common problems
| Symptom | Fix |
|---|---|
| Pages look unstyled | You opened the HTML file directly. Use http://localhost:3000 |
| "Invalid or missing CSRF token" | Refresh the page; in Postman call `/api/auth/csrf` first |
| Port in use | change `PORT` in `.env` |
| Cannot log in after reset | demo passwords: admin `Admin@12345`, others `Demo@12345` |
