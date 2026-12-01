// Tests for demo booking, case studies, the client portal, notifications and backups.
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const path = require('path');
const fs = require('fs');
const os = require('os');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'marisys-feat-'));
process.env.DATA_DIR = tmp;
process.env.BACKUP_DIR = path.join(tmp, 'backups');
process.env.JWT_SECRET = 'test-secret';
process.env.ADMIN_EMAIL = 'admin@test.local';
process.env.ADMIN_PASSWORD = 'TestPass123';
process.env.PORT = '0';

const app = require('../server/index');
let server, base, cookie = '';

before(async () => { await new Promise(r => { server = app.listen(0, () => { base = `http://127.0.0.1:${server.address().port}`; r(); }); }); });
after(() => { server.close(); fs.rmSync(tmp, { recursive: true, force: true }); });

async function get(p, opts = {}) { return fetch(base + p, { redirect: 'manual', ...opts }); }
async function json(method, p, body, extraHeaders = {}) {
  const r = await fetch(base + p, { method, headers: { 'Content-Type': 'application/json', cookie, ...extraHeaders }, body: body ? JSON.stringify(body) : undefined, redirect: 'manual' });
  return { status: r.status, body: await r.json().catch(() => ({})), headers: r.headers };
}

test('new public pages render', async () => {
  for (const p of ['/demo', '/demo?product=ClosePoint+RA-301X', '/simulators', '/case-studies', '/portal']) assert.strictEqual((await get(p)).status, 200, p);
  const sim = await (await get('/simulators')).text();
  assert.match(sim, /Available now/);
  assert.match(sim, /ECDIS/);
  const sitemap = await (await get('/sitemap.xml')).text();
  assert.match(sitemap, /\/demo</);
  assert.match(sitemap, /\/simulators</);
});

test('demo booking validates and stores, admin sees it', async () => {
  let r = await json('POST', '/api/demo', { name: 'Demo Person', email: 'demo@example.com' });
  assert.strictEqual(r.status, 400, 'a date is required');
  r = await json('POST', '/api/demo', { name: 'Demo Person', email: 'demo@example.com', date_1: '2030-01-15', date_2: 'bad', mode: 'onsite', city: 'Kochi', seats: '6 to 10', product: 'ClosePoint RA-301X', courses: 'ROC, ARPA' });
  assert.strictEqual(r.status, 200);
  const login = await json('POST', '/api/admin/auth/login', { email: 'admin@test.local', password: 'TestPass123' });
  cookie = login.headers.get('set-cookie').split(';')[0];
  const list = await json('GET', '/api/admin/demos?status=new');
  assert.strictEqual(list.body.items.length, 1);
  assert.strictEqual(list.body.items[0].date_2, '', 'a bad second date is dropped');
  assert.strictEqual(list.body.items[0].mode, 'onsite');
  const upd = await json('PUT', `/api/admin/demos/${list.body.items[0].id}`, { status: 'scheduled', scheduled_at: '2030-01-15 11:00' });
  assert.strictEqual(upd.body.item.status, 'scheduled');
  const dash = await json('GET', '/api/admin/dashboard');
  assert.strictEqual(dash.body.counts.demos, 1);
  const csv = await fetch(base + '/api/admin/demos/export.csv', { headers: { cookie } });
  assert.match(await csv.text(), /Demo Person/);
});

test('case studies appear on the site and the product page', async () => {
  const r = await json('POST', '/api/admin/resources/case_studies', { title: 'Radar classroom at Test Institute', client_name: 'Test Institute', product: 'ClosePoint RA-301X', seats: '8', summary: 'Eight seats for ROC and ARPA.', body: '## The room\n\nText.', courses: ['ROC', 'ARPA'], results: ['More practice time'], quote: 'It works.', quote_name: 'Capt. Test' });
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  assert.strictEqual(r.body.item.slug, 'radar-classroom-at-test-institute');
  const page = await (await get('/case-studies/radar-classroom-at-test-institute')).text();
  assert.match(page, /Eight seats/);
  assert.match(page, /It works\./);
  assert.match(await (await get('/')).text(), /Radar classroom at Test Institute/);
  assert.match(await (await get('/products/ra-301x')).text(), /Institutes using ClosePoint RA-301X/);
  await json('PUT', `/api/admin/resources/case_studies/${r.body.item.id}`, { published: 0 });
  assert.strictEqual((await get('/case-studies/radar-classroom-at-test-institute')).status, 404);
});

test('client portal: accounts, downloads and login', async () => {
  let r = await json('POST', '/api/admin/resources/client_accounts', { organisation: 'Test Institute', email: 'Client@Example.com', password: 'short' });
  assert.strictEqual(r.status, 400, 'short password refused');
  r = await json('POST', '/api/admin/resources/client_accounts', { organisation: 'Test Institute', contact_name: 'Priya', email: 'Client@Example.com', password: 'ClientPass1', products: ['ra-301x'] });
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  assert.strictEqual(r.body.item.email, 'client@example.com');
  assert.ok(!('password' in r.body.item));
  await json('POST', '/api/admin/resources/downloads', { title: 'RA-301X manual', kind: 'manual', product: 'ra-301x', version: '1.2', file_url: '/uploads/seed/manual.pdf' });
  await json('POST', '/api/admin/resources/downloads', { title: 'Other product file', kind: 'manual', product: 'other-product', file_url: '/x.pdf' });
  await json('POST', '/api/admin/resources/downloads', { title: 'General notes', kind: 'notes', product: '', file_url: '/y.pdf' });
  // wrong password
  let f = await fetch(base + '/portal/login', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'email=client@example.com&password=wrong', redirect: 'manual' });
  assert.strictEqual(f.status, 401);
  f = await fetch(base + '/portal/login', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'email=client@example.com&password=ClientPass1', redirect: 'manual' });
  assert.strictEqual(f.status, 302);
  const ck = f.headers.get('set-cookie').split(';')[0];
  const portal = await (await fetch(base + '/portal', { headers: { cookie: ck } })).text();
  assert.match(portal, /RA-301X manual/);
  assert.match(portal, /General notes/);
  assert.doesNotMatch(portal, /Other product file/, 'files for products they do not own are hidden');
  assert.match(portal, /Welcome, Priya/);
});

test('notification test reports each channel without crashing', async () => {
  const r = await json('POST', '/api/admin/notify/test');
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.body.results.length, 3);
  assert.ok(r.body.results.every(x => x.skipped === true), 'nothing is configured in tests, so every channel is skipped');
});

test('markdown preview and backups', async () => {
  const p = await json('POST', '/api/admin/preview', { text: '## Hi\n\n**bold**' });
  assert.match(p.body.html, /<h2>Hi<\/h2>/);
  const b = await json('POST', '/api/admin/backups');
  assert.strictEqual(b.status, 200, JSON.stringify(b.body));
  assert.match(b.body.item.name, /^marisys-.*\.db$/);
  const list = await json('GET', '/api/admin/backups');
  assert.strictEqual(list.body.items.length, 1);
  const dl = await fetch(base + '/api/admin/backups/' + list.body.items[0].name, { headers: { cookie } });
  assert.strictEqual(dl.status, 200);
  assert.strictEqual((await fetch(base + '/api/admin/backups/../marisys.db', { headers: { cookie } })).status, 404);
});

test('shared pages carry social tags', async () => {
  await json('PUT', '/api/admin/settings', { settings: { og_image: '/uploads/seed/display.jpg', google_site_verification: 'abc123' } });
  const home = await (await get('/')).text();
  assert.match(home, /og:image/);
  assert.match(home, /google-site-verification" content="abc123"/);
  assert.match(home, /twitter:card" content="summary_large_image"/);
});
