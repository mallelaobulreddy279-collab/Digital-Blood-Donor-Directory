const { client, login, loginAdmin, pool, sectorId } = require('./helpers');

describe('Donor search and eligibility rules', () => {
  test('sector + blood group search returns only contactable donors and no private data', async () => {
    const c = await client(); const sid = await sectorId('Madanapalle', 'RTC Colony');
    const r = await c.get(`/api/donors?blood_group=O%2B&sector_id=${sid}`);
    expect(r.status).toBe(200);
    expect(r.body.data.length).toBeGreaterThan(0);
    r.body.data.forEach(d => { expect(d.blood_group).toBe('O+'); expect(d.sector_id).toBe(sid); expect(d.contact_status).toBe('available_for_contact'); });
    const text = JSON.stringify(r.body);
    expect(text).not.toMatch(/phone|email|@demo\.example|9000001/);
    expect(r.body.data[0].display_name).toMatch(/^\w+ [A-Z]\./);
    expect(r.body.notice).toMatch(/medical screening/i);
  });

  test('donors inside the waiting period, paused, or not eligible are never listed', async () => {
    const c = await client();
    const r = await c.get('/api/donors?city_id=1&limit=50');
    const [rows] = await pool.query('SELECT donor_id, user_id FROM donors');
    const ids = r.body.data.map(d => d.donor_id);
    expect(ids).not.toContain(4);   // donated 40 days ago
    expect(ids).not.toContain(6);   // chose temporarily unavailable
    expect(ids).not.toContain(8);   // reviewer marked not eligible
    expect(ids).toContain(1);
    expect(rows.length).toBeGreaterThan(10);
  });

  test('a donor is "medically cleared" only when a reviewer recorded it and the profile is verified', async () => {
    const c = await client();
    const r = await c.get('/api/donors?city_id=1&limit=50');
    const byId = Object.fromEntries(r.body.data.map(d => [d.donor_id, d]));
    expect(byId[1].review_status).toBe('medically_cleared');
    expect(byId[2].review_status).toBe('under_eligibility_review');   // never reviewed
    expect(byId[7].review_status).toBe('under_eligibility_review');   // 95 days but reviewer has not cleared
    const only = await c.get('/api/donors?city_id=1&cleared_only=1&limit=50');
    only.body.data.forEach(d => expect(d.review_status).toBe('medically_cleared'));
  });

  test('pagination, sorting and validation', async () => {
    const c = await client();
    const p1 = await c.get('/api/donors?limit=2&page=1&sort=name&order=asc');
    expect(p1.body.data).toHaveLength(2); expect(p1.body.pagination.total).toBeGreaterThan(2); expect(p1.body.pagination.pages).toBeGreaterThan(1);
    const names = p1.body.data.map(d => d.display_name); expect([...names].sort()).toEqual(names);
    expect((await c.get('/api/donors?blood_group=XX')).status).toBe(400);
    expect((await c.get('/api/donors?sector_id=abc')).status).toBe(400);
    expect((await c.get("/api/donors?sort=1;DROP TABLE users")).status).toBe(200);   // sort is whitelisted, never interpolated
    expect((await pool.query('SELECT COUNT(*) n FROM users'))[0][0].n).toBeGreaterThan(0);
  });

  test('empty result for a sector with no matching donors', async () => {
    const c = await client(); const sid = await sectorId('Mumbai', 'Colaba');
    const r = await c.get(`/api/donors?sector_id=${sid}`);
    expect(r.status).toBe(200); expect(r.body.data).toEqual([]);
  });

  test('manual availability toggle cannot override the waiting period', async () => {
    const c = await login('donor04@demo.example');   // donated 40 days ago
    const r = await c.put('/api/donors/availability', { availability_status: 'available' });
    expect(r.status).toBe(409); expect(r.body.message).toMatch(/90 days/);
    expect((await c.put('/api/donors/availability', { availability_status: 'temporarily_unavailable' })).status).toBe(200);
  });

  test('not-eligible donors cannot mark themselves available', async () => {
    const c = await login('donor08@demo.example');
    expect((await c.put('/api/donors/availability', { availability_status: 'available' })).status).toBe(409);
  });

  test('donor profile: view, update, and medical changes reset clearance', async () => {
    const c = await login('donor05@demo.example');
    const before = (await c.get('/api/donors/profile')).body.data;
    expect(before.review_status).toBe('medically_cleared');
    expect((await c.put('/api/donors/profile', { phone: '9444444444' })).status).toBe(200);
    expect((await c.get('/api/donors/profile')).body.data.review_status).toBe('medically_cleared');
    const r = await c.put('/api/donors/profile', { blood_group: 'B-' });
    expect(r.status).toBe(200); expect(r.body.data.review_status).toBe('under_eligibility_review'); expect(r.body.data.profile_verified).toBe(0);
    expect((await c.put('/api/donors/profile', { phone: 'abc' })).status).toBe(400);
  });

  test('adding history updates the last donation date and is self-reported', async () => {
    const c = await login('donor10@demo.example');
    const today = new Date().toISOString().slice(0, 10);
    const r = await c.post('/api/donors/history', { donation_date: today, donation_location: 'Demo Camp' });
    expect(r.status).toBe(201);
    const h = await c.get('/api/donors/history');
    expect(h.body.data[0]).toMatchObject({ donation_date: today, donation_status: 'self_reported' });
    expect((await c.post('/api/donors/history', { donation_date: '2999-01-01', donation_location: 'x' })).status).toBe(400);
    expect((await c.get('/api/donors/profile')).body.data.contact_status).toBe('temporarily_unavailable');
  });

  test('admin can record an eligibility review and it changes the public status', async () => {
    const admin = await loginAdmin(); const c = await client();
    expect((await admin.put('/api/admin/donors/2/eligibility', { eligibility_status: 'medically_cleared' })).status).toBe(200);
    const r = await c.get('/api/donors/2'); expect(r.body.data.review_status).toBe('medically_cleared');
    expect((await admin.put('/api/admin/donors/2/eligibility', { eligibility_status: 'not_eligible' })).status).toBe(200);
    expect((await c.get('/api/donors/2')).status).toBe(404);
  });

  test('phone numbers are released only through the approval flow', async () => {
    const recipient = await login('recipient3@demo.example'); const donor = await login('donor01@demo.example');
    expect((await recipient.post('/api/contact-requests', { donor_id: 1, message: 'Need help' })).status).toBe(201);
    expect((await recipient.post('/api/contact-requests', { donor_id: 1 })).status).toBe(409);
    let sent = (await recipient.get('/api/contact-requests/sent')).body.data.find(x => x.donor_id === 1);
    expect(sent.status).toBe('pending'); expect(sent.donor_phone).toBeNull();
    const inbox = (await donor.get('/api/contact-requests/received')).body.data.find(x => x.status === 'pending');
    expect((await recipient.put(`/api/contact-requests/${inbox.contact_id}`, { status: 'approved' })).status).toBe(403);   // only the donor can answer
    expect((await donor.put(`/api/contact-requests/${inbox.contact_id}`, { status: 'approved' })).status).toBe(200);
    sent = (await recipient.get('/api/contact-requests/sent')).body.data.find(x => x.donor_id === 1);
    expect(sent.status).toBe('approved'); expect(sent.donor_phone).toBe('9000001001');
  });

  test('contact requests need login and are blocked for unavailable donors', async () => {
    const anon = await client();
    expect((await anon.post('/api/contact-requests', { donor_id: 1 })).status).toBe(401);
    const rec = await login('recipient4@demo.example');
    expect((await rec.post('/api/contact-requests', { donor_id: 6 })).status).toBe(409);
  });
});
