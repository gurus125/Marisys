// Admin REST API. Everything under /api/admin needs a signed-in user.
const express = require('express');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const bcrypt = require('bcryptjs');
const rateLimit = require('express-rate-limit');
const { db, parseRow, serialiseRow, getSettings, setSetting, getBlock, setBlock, slugify, JSON_COLS } = require('../db');
const { sign, setCookie, clearCookie, userFromReq, requireAuth } = require('../lib/auth');
const { names: iconNames } = require('../lib/icons');

const router = express.Router();
router.use(express.json({ limit: '2mb' }));

// ---------------------------------------------------------------- auth
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many attempts. Try again in a few minutes.' } });
router.post('/auth/login', loginLimiter, (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) return res.status(401).json({ error: 'Wrong email or password.' });
  db.prepare("UPDATE users SET last_login_at = datetime('now') WHERE id = ?").run(user.id);
  setCookie(res, sign(user));
  res.json({ ok: true, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
});
router.post('/auth/logout', (req, res) => { clearCookie(res); res.json({ ok: true }); });
router.get('/auth/me', (req, res) => { const u = userFromReq(req); if (!u) return res.status(401).json({ error: 'Not signed in' }); res.json({ user: u }); });

router.use(requireAuth);

// ---------------------------------------------------------------- resources (generic CRUD)
// Each resource lists the columns the admin may write. JSON columns are stored as text.
const RESOURCES = {
  products: { table: 'products', slugFrom: 'name', order: 'sort, id', cols: ['slug', 'name', 'model_code', 'category_id', 'tagline', 'summary', 'description', 'status', 'featured', 'sort', 'hero_image', 'images', 'video_url', 'brochure_url', 'key_facts', 'courses', 'courses_title', 'courses_intro', 'highlights', 'tables', 'lists', 'specs', 'included', 'faqs', 'meta_title', 'meta_description'], touch: true },
  product_categories: { table: 'product_categories', slugFrom: 'name', order: 'sort, id', cols: ['slug', 'name', 'description', 'sort'] },
  solutions: { table: 'solutions', slugFrom: 'name', order: 'sort, id', cols: ['slug', 'name', 'lead', 'summary', 'intro', 'body', 'icon', 'image', 'bullets', 'typical_work', 'benefits', 'modules', 'sort', 'published', 'meta_title', 'meta_description'] },
  industries: { table: 'industries', slugFrom: 'name', order: 'sort, id', cols: ['slug', 'name', 'summary', 'body', 'icon', 'image', 'bullets', 'challenges', 'sort', 'published', 'meta_title', 'meta_description'] },
  pages: { table: 'pages', slugFrom: 'title', order: 'id', cols: ['slug', 'title', 'lead', 'body', 'published', 'show_in_footer', 'meta_title', 'meta_description'], touch: true },
  faqs: { table: 'faqs', order: 'sort, id', cols: ['question', 'answer', 'scope', 'sort', 'published'] },
  news: { table: 'news', slugFrom: 'title', order: 'published_at DESC, id DESC', cols: ['slug', 'title', 'excerpt', 'body', 'cover_image', 'category', 'published', 'published_at', 'meta_title', 'meta_description'] },
  team: { table: 'team', order: 'sort, id', cols: ['name', 'role', 'bio', 'photo', 'linkedin', 'sort', 'published'] },
  careers: { table: 'careers', slugFrom: 'title', order: 'sort, id', cols: ['slug', 'title', 'location', 'type', 'department', 'summary', 'body', 'published', 'sort'] },
  testimonials: { table: 'testimonials', order: 'sort, id', cols: ['quote', 'name', 'role', 'organisation', 'photo', 'sort', 'published'] },
  clients: { table: 'clients', order: 'sort, id', cols: ['name', 'logo', 'url', 'sort', 'published'] },
  subscribers: { table: 'subscribers', order: 'id DESC', cols: ['email'] },
  case_studies: { table: 'case_studies', slugFrom: 'title', order: 'featured DESC, sort, published_at DESC', cols: ['slug', 'title', 'client_name', 'client_logo', 'location', 'product', 'seats', 'installed_on', 'cover_image', 'images', 'courses', 'results', 'summary', 'body', 'quote', 'quote_name', 'quote_role', 'published', 'featured', 'sort', 'published_at', 'meta_title', 'meta_description'] },
  client_accounts: { table: 'client_accounts', order: 'organisation, id', cols: ['organisation', 'contact_name', 'email', 'products', 'notes', 'active'], password: true },
  downloads: { table: 'downloads', order: 'product, released_at DESC, sort', cols: ['title', 'description', 'kind', 'product', 'version', 'file_url', 'released_at', 'published', 'sort'] },
};
const INT_COLS = new Set(['category_id', 'featured', 'sort', 'published', 'show_in_footer', 'active']);

function clean(resCfg, body, existing) {
  const out = {};
  for (const c of resCfg.cols) {
    if (!(c in body)) continue;
    let v = body[c];
    if (INT_COLS.has(c)) v = v === '' || v === null || v === undefined ? (c === 'category_id' ? null : 0) : Number(v) || 0;
    else if ((JSON_COLS[resCfg.table] || []).includes(c)) v = Array.isArray(v) ? v : (() => { try { return JSON.parse(v || '[]'); } catch { return []; } })();
    else v = v === null || v === undefined ? '' : String(v);
    out[c] = v;
  }
  if (resCfg.slugFrom && resCfg.cols.includes('slug')) {
    out.slug = slugify(out.slug || existing?.slug || out[resCfg.slugFrom] || body[resCfg.slugFrom]);
  }
  if (resCfg.password) {
    if (body.password) {
      if (String(body.password).length < 8) throw new Error('Password must be at least 8 characters.');
      out.password_hash = bcrypt.hashSync(String(body.password), 10);
    }
    if (out.email) out.email = out.email.toLowerCase().trim();
  }
  return serialiseRow(resCfg.table, out);
}

router.get('/resources/:res', (req, res) => {
  const cfg = RESOURCES[req.params.res]; if (!cfg) return res.status(404).json({ error: 'Unknown resource' });
  const rows = db.prepare(`SELECT * FROM ${cfg.table} ORDER BY ${cfg.order}`).all().map(r => parseRow(cfg.table, r));
  res.json({ items: rows });
});
router.get('/resources/:res/:id', (req, res) => {
  const cfg = RESOURCES[req.params.res]; if (!cfg) return res.status(404).json({ error: 'Unknown resource' });
  const row = db.prepare(`SELECT * FROM ${cfg.table} WHERE id = ?`).get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Not found' });
  res.json({ item: parseRow(cfg.table, row) });
});
router.post('/resources/:res', (req, res) => {
  const cfg = RESOURCES[req.params.res]; if (!cfg) return res.status(404).json({ error: 'Unknown resource' });
  let data; try { data = clean(cfg, req.body || {}); } catch (e) { return res.status(400).json({ error: e.message }); }
  const keys = Object.keys(data);
  if (!keys.length) return res.status(400).json({ error: 'Nothing to save' });
  try {
    const r = db.prepare(`INSERT INTO ${cfg.table} (${keys.join(',')}) VALUES (${keys.map(k => '@' + k).join(',')})`).run(data);
    res.json({ item: parseRow(cfg.table, db.prepare(`SELECT * FROM ${cfg.table} WHERE id = ?`).get(r.lastInsertRowid)) });
  } catch (e) { res.status(400).json({ error: friendly(e) }); }
});
router.put('/resources/:res/:id', (req, res) => {
  const cfg = RESOURCES[req.params.res]; if (!cfg) return res.status(404).json({ error: 'Unknown resource' });
  const existing = db.prepare(`SELECT * FROM ${cfg.table} WHERE id = ?`).get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Not found' });
  let data; try { data = clean(cfg, req.body || {}, existing); } catch (e) { return res.status(400).json({ error: e.message }); }
  const keys = Object.keys(data);
  if (!keys.length) return res.status(400).json({ error: 'Nothing to save' });
  try {
    db.prepare(`UPDATE ${cfg.table} SET ${keys.map(k => `${k} = @${k}`).join(', ')}${cfg.touch ? ", updated_at = datetime('now')" : ''} WHERE id = @id`).run({ ...data, id: req.params.id });
    res.json({ item: parseRow(cfg.table, db.prepare(`SELECT * FROM ${cfg.table} WHERE id = ?`).get(req.params.id)) });
  } catch (e) { res.status(400).json({ error: friendly(e) }); }
});
router.delete('/resources/:res/:id', (req, res) => {
  const cfg = RESOURCES[req.params.res]; if (!cfg) return res.status(404).json({ error: 'Unknown resource' });
  db.prepare(`DELETE FROM ${cfg.table} WHERE id = ?`).run(req.params.id);
  res.json({ ok: true });
});
function friendly(e) {
  if (/UNIQUE constraint failed: \w+\.slug/.test(e.message)) return 'That slug (web address) is already used by another item. Change it.';
  if (/UNIQUE constraint failed/.test(e.message)) return 'An item with that value already exists.';
  return e.message;
}

// ---------------------------------------------------------------- settings and blocks
router.get('/settings', (req, res) => res.json({ settings: getSettings() }));
router.put('/settings', (req, res) => {
  const body = req.body?.settings || req.body || {};
  const tx = db.transaction(() => { for (const [k, v] of Object.entries(body)) if (/^[a-z0-9_]+$/.test(k)) setSetting(k, v); });
  tx();
  res.json({ settings: getSettings() });
});
router.get('/blocks', (req, res) => {
  const rows = db.prepare('SELECT key, title, data, updated_at FROM blocks ORDER BY key').all().map(r => ({ ...r, data: JSON.parse(r.data) }));
  res.json({ blocks: rows });
});
router.get('/blocks/:key', (req, res) => {
  const r = db.prepare('SELECT key, title, data FROM blocks WHERE key = ?').get(req.params.key);
  if (!r) return res.status(404).json({ error: 'Not found' });
  res.json({ block: { ...r, data: JSON.parse(r.data) } });
});
router.put('/blocks/:key', (req, res) => {
  const data = Array.isArray(req.body?.data) ? req.body.data : [];
  const title = String(req.body?.title || db.prepare('SELECT title FROM blocks WHERE key = ?').get(req.params.key)?.title || req.params.key);
  setBlock(req.params.key, title, data);
  res.json({ block: { key: req.params.key, title, data: getBlock(req.params.key) } });
});

// ---------------------------------------------------------------- enquiries
router.get('/enquiries', (req, res) => {
  const { status, q } = req.query;
  const where = [], args = [];
  if (status && status !== 'all') { where.push('status = ?'); args.push(status); }
  if (q) { where.push('(name LIKE ? OR email LIKE ? OR organisation LIKE ? OR message LIKE ?)'); for (let i = 0; i < 4; i++) args.push(`%${q}%`); }
  const rows = db.prepare(`SELECT * FROM enquiries ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY id DESC LIMIT 500`).all(...args);
  res.json({ items: rows });
});
router.get('/enquiries/export.csv', (req, res) => {
  const rows = db.prepare('SELECT id, created_at, status, name, organisation, email, phone, type, topic, product, source, message, notes FROM enquiries ORDER BY id DESC').all();
  const esc = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const cols = Object.keys(rows[0] || { id: 1 });
  res.type('text/csv').attachment('enquiries.csv').send([cols.join(','), ...rows.map(r => cols.map(c => esc(r[c])).join(','))].join('\n'));
});
router.put('/enquiries/:id', (req, res) => {
  const { status, notes } = req.body || {};
  const sets = [], args = [];
  if (status) { sets.push('status = ?'); args.push(String(status)); }
  if (notes !== undefined) { sets.push('notes = ?'); args.push(String(notes)); }
  if (!sets.length) return res.status(400).json({ error: 'Nothing to update' });
  db.prepare(`UPDATE enquiries SET ${sets.join(', ')}, updated_at = datetime('now') WHERE id = ?`).run(...args, req.params.id);
  res.json({ item: db.prepare('SELECT * FROM enquiries WHERE id = ?').get(req.params.id) });
});
router.delete('/enquiries/:id', (req, res) => { db.prepare('DELETE FROM enquiries WHERE id = ?').run(req.params.id); res.json({ ok: true }); });

// ---------------------------------------------------------------- demo requests
router.get('/demos', (req, res) => {
  const { status, q } = req.query;
  const where = [], args = [];
  if (status && status !== 'all') { where.push('status = ?'); args.push(status); }
  if (q) { where.push('(name LIKE ? OR email LIKE ? OR organisation LIKE ? OR courses LIKE ?)'); for (let i = 0; i < 4; i++) args.push(`%${q}%`); }
  res.json({ items: db.prepare(`SELECT * FROM demo_requests ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY id DESC LIMIT 500`).all(...args) });
});
router.get('/demos/export.csv', (req, res) => {
  const rows = db.prepare('SELECT id, created_at, status, scheduled_at, name, organisation, email, phone, org_type, product, mode, city, seats, courses, date_1, date_2, time_slot, message, notes FROM demo_requests ORDER BY id DESC').all();
  const esc = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const cols = Object.keys(rows[0] || { id: 1 });
  res.type('text/csv').attachment('demo-requests.csv').send([cols.join(','), ...rows.map(r => cols.map(c => esc(r[c])).join(','))].join('\n'));
});
router.put('/demos/:id', (req, res) => {
  const { status, notes, scheduled_at } = req.body || {};
  const sets = [], args = [];
  if (status) { sets.push('status = ?'); args.push(String(status)); }
  if (notes !== undefined) { sets.push('notes = ?'); args.push(String(notes)); }
  if (scheduled_at !== undefined) { sets.push('scheduled_at = ?'); args.push(String(scheduled_at)); }
  if (!sets.length) return res.status(400).json({ error: 'Nothing to update' });
  db.prepare(`UPDATE demo_requests SET ${sets.join(', ')}, updated_at = datetime('now') WHERE id = ?`).run(...args, req.params.id);
  res.json({ item: db.prepare('SELECT * FROM demo_requests WHERE id = ?').get(req.params.id) });
});
router.delete('/demos/:id', (req, res) => { db.prepare('DELETE FROM demo_requests WHERE id = ?').run(req.params.id); res.json({ ok: true }); });

// ---------------------------------------------------------------- notifications, preview, backups
const { testAll } = require('../lib/notify');
router.post('/notify/test', async (req, res) => res.json({ results: await testAll() }));
router.get('/notify/status', (req, res) => res.json({ email: !!process.env.SMTP_HOST, whatsapp: !!(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_ID) }));

const { md } = require('../lib/markdown');
router.post('/preview', (req, res) => res.json({ html: md(String(req.body?.text || '')) }));

const backup = require('../lib/backup');
router.get('/backups', (req, res) => res.json({ items: backup.listBackups(), dir: backup.BACKUP_DIR }));
router.post('/backups', (req, res) => { try { res.json({ item: backup.createBackup() }); } catch (e) { res.status(500).json({ error: e.message }); } });
router.get('/backups/:name', (req, res) => { const p = backup.backupPath(req.params.name); if (!p) return res.status(404).json({ error: 'Not found' }); res.download(p); });

// ---------------------------------------------------------------- media
const UPLOAD_DIR = path.join(__dirname, '..', '..', 'public', 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });
const ALLOWED = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif', 'image/svg+xml': '.svg', 'video/mp4': '.mp4', 'video/webm': '.webm', 'application/pdf': '.pdf' };
const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (req, file, cb) => {
      const base = slugify(path.basename(file.originalname, path.extname(file.originalname))).slice(0, 40) || 'file';
      cb(null, `${Date.now().toString(36)}-${base}${ALLOWED[file.mimetype]}`);
    },
  }),
  limits: { fileSize: 60 * 1024 * 1024 },
  fileFilter: (req, file, cb) => cb(ALLOWED[file.mimetype] ? null : new Error('Only images, MP4/WebM video and PDF files can be uploaded.'), !!ALLOWED[file.mimetype]),
});
router.get('/media', (req, res) => res.json({ items: db.prepare('SELECT * FROM media ORDER BY id DESC').all() }));
// Pictures larger than MAX_IMAGE_PX on their long side are scaled down on upload, when sharp is available.
let sharp = null; try { sharp = require('sharp'); } catch { console.warn('sharp is not installed: uploaded pictures are kept at their original size.'); }
const MAX_IMAGE_PX = Number(process.env.MAX_IMAGE_PX || 1920);
async function shrink(file) {
  if (!sharp || !/^image\/(jpeg|png|webp)$/.test(file.mimetype)) return file.size;
  const p = path.join(UPLOAD_DIR, file.filename);
  try {
    const img = sharp(p, { failOn: 'none' }).rotate();
    const meta = await img.metadata();
    if (!meta.width || Math.max(meta.width, meta.height) <= MAX_IMAGE_PX) return file.size;
    const tmp = p + '.tmp';
    await img.resize({ width: MAX_IMAGE_PX, height: MAX_IMAGE_PX, fit: 'inside', withoutEnlargement: true }).toFormat(meta.format, { quality: 84 }).toFile(tmp);
    fs.renameSync(tmp, p);
    return fs.statSync(p).size;
  } catch (e) { console.error('Resize failed:', e.message); return file.size; }
}
router.post('/media', (req, res) => {
  upload.array('files', 20)(req, res, async (err) => {
    if (err) return res.status(400).json({ error: err.message });
    const items = [];
    for (const f of req.files || []) {
      const kind = f.mimetype.startsWith('video/') ? 'video' : f.mimetype === 'application/pdf' ? 'document' : 'image';
      const size = await shrink(f);
      const r = db.prepare('INSERT INTO media (filename, url, kind, alt, size) VALUES (?, ?, ?, ?, ?)').run(f.filename, `/uploads/${f.filename}`, kind, String(req.body?.alt || ''), size);
      items.push(db.prepare('SELECT * FROM media WHERE id = ?').get(r.lastInsertRowid));
    }
    res.json({ items });
  });
});
router.put('/media/:id', (req, res) => {
  db.prepare('UPDATE media SET alt = ? WHERE id = ?').run(String(req.body?.alt || ''), req.params.id);
  res.json({ item: db.prepare('SELECT * FROM media WHERE id = ?').get(req.params.id) });
});
router.delete('/media/:id', (req, res) => {
  const m = db.prepare('SELECT * FROM media WHERE id = ?').get(req.params.id);
  if (m) {
    const p = path.join(UPLOAD_DIR, path.basename(m.filename));
    if (fs.existsSync(p)) fs.unlinkSync(p);
    db.prepare('DELETE FROM media WHERE id = ?').run(m.id);
  }
  res.json({ ok: true });
});

// ---------------------------------------------------------------- users
router.get('/users', (req, res) => res.json({ items: db.prepare('SELECT id, name, email, role, created_at, last_login_at FROM users ORDER BY id').all() }));
router.post('/users', (req, res) => {
  const { name, email, password, role } = req.body || {};
  if (!name || !email || !password) return res.status(400).json({ error: 'Name, email and password are required.' });
  if (String(password).length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters.' });
  try {
    const r = db.prepare('INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)').run(String(name), String(email).toLowerCase().trim(), bcrypt.hashSync(String(password), 10), role === 'editor' ? 'editor' : 'admin');
    res.json({ item: db.prepare('SELECT id, name, email, role, created_at FROM users WHERE id = ?').get(r.lastInsertRowid) });
  } catch (e) { res.status(400).json({ error: friendly(e) }); }
});
router.put('/users/:id', (req, res) => {
  const { name, email, password, role } = req.body || {};
  const sets = [], args = [];
  if (name) { sets.push('name = ?'); args.push(String(name)); }
  if (email) { sets.push('email = ?'); args.push(String(email).toLowerCase().trim()); }
  if (role) { sets.push('role = ?'); args.push(role === 'editor' ? 'editor' : 'admin'); }
  if (password) { if (String(password).length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters.' }); sets.push('password_hash = ?'); args.push(bcrypt.hashSync(String(password), 10)); }
  if (!sets.length) return res.status(400).json({ error: 'Nothing to update' });
  try { db.prepare(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`).run(...args, req.params.id); } catch (e) { return res.status(400).json({ error: friendly(e) }); }
  res.json({ item: db.prepare('SELECT id, name, email, role, created_at FROM users WHERE id = ?').get(req.params.id) });
});
router.delete('/users/:id', (req, res) => {
  if (Number(req.params.id) === req.user.id) return res.status(400).json({ error: 'You cannot delete your own account.' });
  if (db.prepare('SELECT COUNT(*) c FROM users').get().c <= 1) return res.status(400).json({ error: 'At least one user must remain.' });
  db.prepare('DELETE FROM users WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ---------------------------------------------------------------- dashboard and meta
router.get('/dashboard', (req, res) => {
  const c = t => db.prepare(`SELECT COUNT(*) c FROM ${t}`).get().c;
  res.json({
    counts: { enquiries_new: db.prepare("SELECT COUNT(*) c FROM enquiries WHERE status = 'new'").get().c, demos_new: db.prepare("SELECT COUNT(*) c FROM demo_requests WHERE status = 'new'").get().c, demos: c('demo_requests'), enquiries: c('enquiries'), products: c('products'), solutions: c('solutions'), industries: c('industries'), news: c('news'), media: c('media'), subscribers: c('subscribers'), careers: c('careers'), team: c('team'), case_studies: c('case_studies'), client_accounts: c('client_accounts') },
    recent: db.prepare('SELECT id, name, organisation, email, topic, status, created_at FROM enquiries ORDER BY id DESC LIMIT 8').all(),
    recentDemos: db.prepare('SELECT id, name, organisation, product, mode, date_1, status, created_at FROM demo_requests ORDER BY id DESC LIMIT 6').all(),
    byMonth: db.prepare("SELECT substr(created_at, 1, 7) m, COUNT(*) c FROM enquiries GROUP BY m ORDER BY m DESC LIMIT 12").all(),
  });
});
router.get('/meta', (req, res) => res.json({ icons: iconNames, categories: db.prepare('SELECT id, name FROM product_categories ORDER BY sort, id').all(), products: db.prepare('SELECT slug, name FROM products ORDER BY sort').all() }));

module.exports = router;
