const request = require('supertest');
const app = require('../backend/app');
const { pool } = require('../backend/config/database');

// A supertest agent that keeps cookies and sends the CSRF token automatically.
async function client() {
  const agent = request.agent(app);
  let token = (await agent.get('/api/auth/csrf')).body.csrfToken;
  const send = (method) => async (url, body) => {
    const r = await agent[method](url).set('X-CSRF-Token', token).send(body || {});
    if (r.body && r.body.csrfToken) token = r.body.csrfToken;
    return r;
  };
  return { get: u => agent.get(u), post: send('post'), put: send('put'), del: send('delete'), raw: agent, noToken: (u, b) => agent.post(u).send(b || {}) };
}
async function login(email, password = 'Demo@12345', admin = false) {
  const c = await client();
  const r = await c.post(admin ? '/api/auth/admin-login' : '/api/auth/login', { email, password });
  if (r.status !== 200) throw new Error(`login failed for ${email}: ${r.status} ${JSON.stringify(r.body)}`);
  return c;
}
const loginAdmin = () => login('admin@demo.example', 'Admin@12345', true);
const sectorId = async (city, sector) => (await pool.query('SELECT s.sector_id FROM sectors s JOIN cities c ON c.city_id=s.city_id WHERE c.city_name=? AND s.sector_name=?', [city, sector]))[0][0].sector_id;
const cityId = async city => (await pool.query('SELECT city_id FROM cities WHERE city_name=?', [city]))[0][0].city_id;
afterAll(async () => { await pool.end(); });
module.exports = { app, request, client, login, loginAdmin, pool, sectorId, cityId };
