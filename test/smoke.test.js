// Smoke tests: start the app on a temporary database and check the main pages and API.
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const path = require('path');
const fs = require('fs');
const os = require('os');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'marisys-test-'));
process.env.DATA_DIR = tmp;
process.env.JWT_SECRET = 'test-secret';
process.env.ADMIN_EMAIL = 'admin@test.local';
process.env.ADMIN_PASSWORD = 'TestPass123';
process.env.PORT = '0';

const app = require('../server/index');
let server, base, cookie = '';

before(async () => { await new Promise(r => { server = app.listen(0, () => { base = `http://127.0.0.1:${server.address().port}`; r(); }); }); });
after(() => { server.close(); fs.rmSync(tmp, { recursive: true, force: true }); });

async function get(p, opts = {}) { return fetch(base + p, { redirect: 'manual', ...opts }); }
async function json(method, p, body) {
  const r = await fetch(base + p, { method, headers: { 'Content-Type': 'application/json', cookie }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, body: await r.json().catch(() => ({})), headers: r.headers };
}

test('public pages render', async () => {
  for (const p of ['/', '/solutions', '/solutions/fleet-management', '/industries', '/industries/ports-and-terminals', '/products', '/products/ra-301x', '/about', '/careers', '/news', '/contact', '/privacy', '/sitemap.xml', '/robots.txt']) {
    const r = await get(p);
    assert.strictEqual(r.status, 200, `${p} should be 200`);
  }
  const home = await (await get('/')).text();
  assert.match(home, /ClosePoint RA-301X/);
  assert.match(home, /Fleet management/);
});

test('unknown pages give 404', async () => {
  assert.strictEqual((await get('/no-such-page')).status, 404);
  assert.strictEqual((await get('/products/no-such-product')).status, 404);
});

test('enquiry form validates and stores', async () => {
  let r = await json('POST', '/api/enquiries', { name: 'A', email: 'bad', message: 'x' });
  assert.strictEqual(r.status, 400);
  r = await json('POST', '/api/enquiries', { name: 'Test Person', email: 'test@example.com', message: 'Hello, we would like a demo.', organisation: 'Test Institute', topic: 'A demonstration' });
  assert.strictEqual(r.status, 200);
  assert.ok(r.body.id);
  r = await json('POST', '/api/enquiries', { name: 'Bot', email: 'bot@example.com', message: 'spam spam', website: 'http://spam' });
  assert.strictEqual(r.status, 200); // honeypot: accepted silently, not stored
});

test('admin API needs a login', async () => {
  assert.strictEqual((await json('GET', '/api/admin/dashboard')).status, 401);
  let r = await json('POST', '/api/admin/auth/login', { email: 'admin@test.local', password: 'wrong' });
  assert.strictEqual(r.status, 401);
  r = await json('POST', '/api/admin/auth/login', { email: 'admin@test.local', password: 'TestPass123' });
  assert.strictEqual(r.status, 200);
  cookie = r.headers.get('set-cookie').split(';')[0];
});

test('admin can read the dashboard and enquiries', async () => {
  const d = await json('GET', '/api/admin/dashboard');
  assert.strictEqual(d.status, 200);
  assert.strictEqual(d.body.counts.enquiries, 1, 'honeypot submission must not be stored');
  const e = await json('GET', '/api/admin/enquiries?status=new');
  assert.strictEqual(e.body.items.length, 1);
  const u = await json('PUT', `/api/admin/enquiries/${e.body.items[0].id}`, { status: 'replied', notes: 'Called them' });
  assert.strictEqual(u.body.item.status, 'replied');
});

test('admin can create, update and delete a product that appears on the site', async () => {
  let r = await json('POST', '/api/admin/resources/products', { name: 'Test Simulator', model_code: 'TS-1', status: 'available', summary: 'A test', key_facts: [{ value: '1', label: 'Thing' }], specs: [{ name: 'Runs on', value: 'PC' }] });
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  const id = r.body.item.id;
  assert.strictEqual(r.body.item.slug, 'test-simulator');
  const page = await (await get('/products/test-simulator')).text();
  assert.match(page, /Test Simulator/);
  assert.match(page, /Runs on/);
  r = await json('PUT', `/api/admin/resources/products/${id}`, { status: 'draft' });
  assert.strictEqual((await get('/products/test-simulator')).status, 404, 'draft products are hidden');
  r = await json('POST', '/api/admin/resources/products', { name: 'Another', slug: 'test-simulator' });
  assert.strictEqual(r.status, 400, 'duplicate slug is refused');
  await json('DELETE', `/api/admin/resources/products/${id}`);
  assert.strictEqual((await json('GET', `/api/admin/resources/products/${id}`)).status, 404);
});

test('settings and blocks change the site', async () => {
  await json('PUT', '/api/admin/settings', { settings: { contact_email: 'sales@example.com' } });
  assert.match(await (await get('/contact')).text(), /sales@example\.com/);
  await json('PUT', '/api/admin/blocks/stats', { data: [{ value: '99', suffix: '+', label: 'Test stat' }] });
  assert.match(await (await get('/')).text(), /Test stat/);
});

test('users: cannot delete yourself, short passwords refused', async () => {
  const me = (await json('GET', '/api/admin/auth/me')).body.user;
  assert.strictEqual((await json('DELETE', `/api/admin/users/${me.id}`)).status, 400);
  const c = await json('POST', '/api/admin/users', { name: 'Ed', email: 'ed@test.local', password: 'short' });
  assert.strictEqual(c.status, 400);
});
