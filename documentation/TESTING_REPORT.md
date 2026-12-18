# Testing Report

Only results that were **actually executed** are listed as passed.

## Environment used
Node.js 22, MariaDB 10.11 (MySQL-compatible), Jest 29 + Supertest, jsdom (for the frontend smoke check). Run date: 18 Dec 2026.

## Automated backend tests — `npm test` → **4 suites, 49 tests, all passed**
| Area | Verified (file) |
|---|---|
| User registration | donor + recipient created with profile rows; 10 invalid-input cases rejected (duplicate email, weak password, bad phone/email/blood group, unknown sector, future date, HTML in name, self-registering as admin) — `auth.test.js` |
| Password hashing | stored value is a bcrypt hash, never plaintext — `auth.test.js` |
| Login / logout | login, `/me`, logout destroys session, generic 401 for wrong password vs unknown user, CSRF token required — `auth.test.js` |
| Admin authorisation | admin/normal login separation; every admin endpoint returns 401 anonymous, 403 donor and recipient; suspended users lose access immediately — `auth.test.js`, `requests.test.js` |
| Location dropdowns | State → District → City → Sector cascade from MySQL incl. the five Madanapalle sectors; invalid ids — `locations.test.js` |
| Database relationships | all required tables exist; foreign keys exist; orphan insert rejected — `locations.test.js` |
| Sector-based search / blood-group filter | only matching, contactable donors; no phone/email in payload; masked names — `donors.test.js` |
| Eligibility filtering | donors in waiting period / paused / not-eligible never listed; "medically cleared" only when reviewer-recorded; availability toggle cannot override restriction; clearance resets after medical-detail change; admin review changes public status — `donors.test.js` |
| Pagination, sorting, SQL-injection attempt in `sort` | `donors.test.js` |
| Controlled contact (phone release) | pending → approved flow; only the donor can answer — `donors.test.js` |
| Donor / recipient profile updates, donation history | `donors.test.js`, `auth.test.js` |
| Emergency request creation | saved in MySQL, matching donors notified, validation failures (city/sector mismatch, units, urgency, hospital) — `requests.test.js` |
| Request access control & status flow | recipients see only their own; donors cannot create; recipient cannot self-activate; admin status change notifies recipient — `requests.test.js` |
| Notification generation | unread count, mark one, mark all, cannot mark another user's — `requests.test.js` |
| Admin dashboard | totals equal real database counts; city/sector management; deletion of in-use sector refused; broadcast + activity log — `requests.test.js` |

## Frontend smoke check (jsdom against the live server)
All of these loaded their data from the API with **no JavaScript errors**: home (stats + dropdowns), search (with and without filters), register, login, donor dashboard/profile (location pre-selected)/history/notifications/settings, recipient dashboard/create/requests/profile, admin donors/recipients/requests/cities/sectors/notifications/settings. A link/asset check confirmed every internal link, script and stylesheet on all 30 HTML files returns 200, no page has inline JavaScript, and every element id used by page scripts exists.

## NOT verified (be honest in your viva)
- **No real-browser visual test.** Layout, colours, animations and responsiveness on phones were not visually inspected. Open the site in Chrome DevTools device mode to check.
- **Chart.js rendering** needs a real canvas; jsdom has none. The chart data endpoints are tested, the drawn charts were not.
- Tested on **MariaDB 10.11**, not Oracle MySQL 8 (the SQL uses standard features of both).
- Rate limiting and secure-cookie behaviour over HTTPS were not tested (rate limiting is disabled when `NODE_ENV=test`).
- No load/performance testing; the indexes are designed for the search query but not benchmarked.
- Not deployed anywhere.

## Known limitations
1. Sessions use Express's in-memory store (fine for demos; use a persistent store in production; sessions are lost on restart).
2. Notifications are in-app only.
3. The contact page email is a placeholder.
4. "Medically cleared" is a record entered by an admin; the system cannot verify the reviewer's qualifications.
5. Blood-group compatibility is used only to choose whom to notify and is not medical advice.
6. Demo data is fictional; change or remove the demo admin before any real use.
