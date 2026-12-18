const { client, pool } = require('./helpers');

describe('Location hierarchy (loaded from MySQL)', () => {
  test('states, districts, cities and sectors cascade', async () => {
    const c = await client();
    const st = await c.get('/api/locations/states'); expect(st.body.data).toContain('Andhra Pradesh');
    const di = await c.get('/api/locations/districts/Andhra%20Pradesh'); expect(di.body.data).toContain('Annamayya');
    const ci = await c.get('/api/locations/cities/Annamayya?state=Andhra%20Pradesh'); const m = ci.body.data.find(x => x.city_name === 'Madanapalle'); expect(m).toBeDefined();
    const se = await c.get('/api/locations/sectors/' + m.city_id);
    expect(se.body.data.map(s => s.sector_name)).toEqual(expect.arrayContaining(['RTC Colony', 'Nehru Bazaar', 'Teachers Colony', 'Housing Board', 'Indira Nagar']));
  });
  test('unknown district returns an empty list and a bad city id returns 400', async () => {
    const c = await client();
    expect((await c.get('/api/locations/districts/Atlantis')).body.data).toEqual([]);
    expect((await c.get('/api/locations/sectors/abc')).status).toBe(400);
  });
  test('database relationships are enforced by foreign keys', async () => {
    const [fks] = await pool.query("SELECT table_name, referenced_table_name FROM information_schema.key_column_usage WHERE table_schema=DATABASE() AND referenced_table_name IS NOT NULL");
    const pairs = fks.map(f => `${f.table_name}->${f.referenced_table_name}`);
    expect(pairs).toEqual(expect.arrayContaining(['sectors->cities', 'donors->users', 'donors->sectors', 'recipients->users', 'donation_history->donors', 'blood_requests->recipients', 'notifications->users', 'admin_activity_logs->users']));
    await expect(pool.query("INSERT INTO sectors (city_id, sector_name) VALUES (999999, 'Orphan')")).rejects.toThrow();
  });
  test('all nine required tables exist', async () => {
    const [t] = await pool.query('SHOW TABLES'); const names = t.map(r => Object.values(r)[0]);
    expect(names).toEqual(expect.arrayContaining(['users', 'donors', 'recipients', 'cities', 'sectors', 'donation_history', 'blood_requests', 'notifications', 'admin_activity_logs']));
  });
});
