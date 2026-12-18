const { client, login, loginAdmin, pool, sectorId } = require('./helpers');

describe('Authentication', () => {
  let sid;
  beforeAll(async () => { sid = await sectorId('Madanapalle', 'RTC Colony'); });

  test('rejects state-changing requests without a CSRF token', async () => {
    const c = await client();
    const r = await c.noToken('/api/auth/login', { email: 'x@y.com', password: 'abc12345' });
    expect(r.status).toBe(403);
  });

  test('registers a donor, hashes the password and creates the donor profile', async () => {
    const c = await client();
    const r = await c.post('/api/auth/register', { role: 'donor', full_name: 'Test Donor', email: 'newdonor@test.example', phone: '9111111111', password: 'Secret123', blood_group: 'B+', sector_id: sid });
    expect(r.status).toBe(201);
    expect(r.body.user.role).toBe('donor');
    expect(r.body.user.password_hash).toBeUndefined();
    const [[u]] = await pool.query('SELECT password_hash FROM users WHERE email=?', ['newdonor@test.example']);
    expect(u.password_hash).toMatch(/^\$2[aby]\$/);
    expect(u.password_hash).not.toContain('Secret123');
    const [[d]] = await pool.query('SELECT d.eligibility_status FROM donors d JOIN users u ON u.user_id=d.user_id WHERE u.email=?', ['newdonor@test.example']);
    expect(d.eligibility_status).toBe('under_review');
  });

  test('registers a recipient and creates the recipient profile', async () => {
    const c = await client();
    const r = await c.post('/api/auth/register', { role: 'recipient', full_name: 'Test Recipient', email: 'newrecipient@test.example', phone: '9222222222', password: 'Secret123' });
    expect(r.status).toBe(201);
    const [[row]] = await pool.query('SELECT COUNT(*) n FROM recipients rc JOIN users u ON u.user_id=rc.user_id WHERE u.email=?', ['newrecipient@test.example']);
    expect(row.n).toBe(1);
  });

  test.each([
    ['duplicate email', { email: 'newdonor@test.example' }, 409],
    ['weak password', { password: 'short' }, 400],
    ['password without a number', { password: 'onlyletters' }, 400],
    ['bad phone', { phone: '12345' }, 400],
    ['bad email', { email: 'not-an-email' }, 400],
    ['bad blood group', { blood_group: 'Z+' }, 400],
    ['unknown sector', { sector_id: 999999 }, 400],
    ['future donation date', { last_donation_date: '2999-01-01' }, 400],
    ['HTML in name', { full_name: '<script>alert(1)</script>' }, 400],
    ['admin role self-registration', { role: 'admin' }, 400]
  ])('rejects invalid registration: %s', async (_n, override, status) => {
    const c = await client();
    const body = { role: 'donor', full_name: 'Someone', email: 'unique' + Math.random().toString(36).slice(2) + '@test.example', phone: '9333333333', password: 'Secret123', blood_group: 'A+', sector_id: sid, ...override };
    expect((await c.post('/api/auth/register', body)).status).toBe(status);
  });

  test('login, /me and logout work; session is destroyed after logout', async () => {
    const c = await login('donor01@demo.example');
    expect((await c.get('/api/auth/me')).body.user.email).toBe('donor01@demo.example');
    expect((await c.post('/api/auth/logout')).status).toBe(200);
    expect((await c.get('/api/auth/me')).status).toBe(401);
  });

  test('wrong password and unknown user get the same generic 401', async () => {
    const c = await client();
    const a = await c.post('/api/auth/login', { email: 'donor01@demo.example', password: 'WrongPass1' });
    const b = await c.post('/api/auth/login', { email: 'nobody@demo.example', password: 'WrongPass1' });
    expect(a.status).toBe(401); expect(b.status).toBe(401); expect(a.body.message).toBe(b.body.message);
  });

  test('admin and normal login pages are separated', async () => {
    const c = await client();
    expect((await c.post('/api/auth/admin-login', { email: 'donor01@demo.example', password: 'Demo@12345' })).status).toBe(403);
    expect((await c.post('/api/auth/login', { email: 'admin@demo.example', password: 'Admin@12345' })).status).toBe(403);
    await expect(loginAdmin()).resolves.toBeDefined();
  });

  test('suspended accounts cannot log in or keep using a session', async () => {
    const donor = await login('donor14@demo.example');
    const admin = await loginAdmin();
    const [[u]] = await pool.query("SELECT user_id FROM users WHERE email='donor14@demo.example'");
    expect((await admin.put(`/api/admin/users/${u.user_id}/status`, { account_status: 'suspended' })).status).toBe(200);
    expect((await donor.get('/api/auth/me')).status).toBe(403);
    const c = await client();
    expect((await c.post('/api/auth/login', { email: 'donor14@demo.example', password: 'Demo@12345' })).status).toBe(403);
    await admin.put(`/api/admin/users/${u.user_id}/status`, { account_status: 'active' });
  });

  test('password change requires the current password', async () => {
    const c = await login('recipient5@demo.example');
    expect((await c.put('/api/auth/password', { current_password: 'nope12345', new_password: 'Newpass123' })).status).toBe(400);
    expect((await c.put('/api/auth/password', { current_password: 'Demo@12345', new_password: 'Newpass123' })).status).toBe(200);
    await expect(login('recipient5@demo.example', 'Newpass123')).resolves.toBeDefined();
  });
});
