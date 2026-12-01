const express = require('express');
const rateLimit = require('express-rate-limit');
const { db, parseRow, getSettings, getBlock } = require('../db');
const { md, escapeHtml, emphasise } = require('../lib/markdown');
const { icon } = require('../lib/icons');
const { notify } = require('../lib/notify');

const router = express.Router();

// Everything a layout needs, on every page.
router.use((req, res, next) => {
  const settings = getSettings();
  res.locals.settings = settings;
  res.locals.icon = icon;
  res.locals.md = md;
  res.locals.e = escapeHtml;
  res.locals.emphasise = emphasise;
  res.locals.path = req.path;
  res.locals.nav = 'home';
  res.locals.year = new Date().getFullYear();
  res.locals.siteUrl = (process.env.SITE_URL || '').replace(/\/$/, '');
  res.locals.footerSolutions = db.prepare('SELECT slug, name FROM solutions WHERE published = 1 ORDER BY sort, id LIMIT 7').all();
  res.locals.footerProducts = db.prepare("SELECT slug, name FROM products WHERE status != 'draft' ORDER BY sort, id LIMIT 6").all();
  res.locals.footerPages = db.prepare('SELECT slug, title FROM pages WHERE published = 1 AND show_in_footer = 1 ORDER BY id').all();
  res.locals.meta = { title: '', description: settings.site_description || '', image: '' };
  next();
});

const products = {
  list: () => db.prepare(`SELECT p.*, c.name AS category_name, c.slug AS category_slug FROM products p LEFT JOIN product_categories c ON c.id = p.category_id WHERE p.status != 'draft' ORDER BY p.sort, p.id`).all().map(r => parseRow('products', r)),
  bySlug: (slug) => { const r = db.prepare(`SELECT p.*, c.name AS category_name, c.slug AS category_slug FROM products p LEFT JOIN product_categories c ON c.id = p.category_id WHERE p.slug = ? AND p.status != 'draft'`).get(slug); return r ? parseRow('products', r) : null; },
};
const solutions = {
  list: () => db.prepare('SELECT * FROM solutions WHERE published = 1 ORDER BY sort, id').all().map(r => parseRow('solutions', r)),
  bySlug: (slug) => { const r = db.prepare('SELECT * FROM solutions WHERE slug = ? AND published = 1').get(slug); return r ? parseRow('solutions', r) : null; },
};
const industries = {
  list: () => db.prepare('SELECT * FROM industries WHERE published = 1 ORDER BY sort, id').all().map(r => parseRow('industries', r)),
  bySlug: (slug) => { const r = db.prepare('SELECT * FROM industries WHERE slug = ? AND published = 1').get(slug); return r ? parseRow('industries', r) : null; },
};
const caseStudies = {
  list: (limit) => db.prepare(`SELECT * FROM case_studies WHERE published = 1 ORDER BY featured DESC, sort, published_at DESC ${limit ? 'LIMIT ' + Number(limit) : ''}`).all().map(r => parseRow('case_studies', r)),
  bySlug: (slug) => { const r = db.prepare('SELECT * FROM case_studies WHERE slug = ? AND published = 1').get(slug); return r ? parseRow('case_studies', r) : null; },
};
const newsList = (limit) => db.prepare(`SELECT * FROM news WHERE published = 1 ORDER BY published_at DESC, id DESC ${limit ? 'LIMIT ' + Number(limit) : ''}`).all();

// ---------------------------------------------------------------- home
router.get('/', (req, res) => {
  const s = res.locals.settings;
  res.render('pages/home', {
    nav: 'home',
    meta: { title: `${s.site_name || 'Marisys'} · ${s.site_tagline || 'Marine Technology'}`, description: s.site_description, image: '' },
    solutions: solutions.list(),
    industries: industries.list(),
    featured: products.list().filter(p => p.featured),
    glance: getBlock('glance'), stats: getBlock('stats'), why: getBlock('why'), standards: getBlock('standards'), process: getBlock('process'),
    faqs: db.prepare("SELECT * FROM faqs WHERE scope = 'home' AND published = 1 ORDER BY sort, id").all(),
    news: s.show_news === '1' ? newsList(3) : [],
    testimonials: s.show_testimonials === '1' ? db.prepare('SELECT * FROM testimonials WHERE published = 1 ORDER BY sort, id').all() : [],
    clients: s.show_clients === '1' ? db.prepare('SELECT * FROM clients WHERE published = 1 ORDER BY sort, id').all() : [],
    caseStudies: s.show_case_studies === '1' ? caseStudies.list(3) : [],
  });
});

// ---------------------------------------------------------------- solutions
router.get('/solutions', (req, res) => {
  res.render('pages/solutions', { nav: 'solutions', meta: { title: 'Solutions', description: 'Simulators, training institute software, fleet management, port systems, navigation technology, custom software and training facilities.' },
    solutions: solutions.list(), tech: getBlock('tech'), engage: getBlock('engage') });
});
router.get('/solutions/:slug', (req, res, next) => {
  const sol = solutions.bySlug(req.params.slug);
  if (!sol) return next();
  res.render('pages/solution', { nav: 'solutions', meta: { title: sol.meta_title || sol.name, description: sol.meta_description || sol.summary, image: sol.image },
    sol, others: solutions.list().filter(x => x.id !== sol.id), products: products.list(), process: getBlock('process') });
});

// ---------------------------------------------------------------- industries
router.get('/industries', (req, res) => {
  res.render('pages/industries', { nav: 'industries', meta: { title: 'Industries', description: 'Training institutes, shipping companies, ports and terminals, shipyards, consultancies and academies.' }, industries: industries.list() });
});
router.get('/industries/:slug', (req, res, next) => {
  const ind = industries.bySlug(req.params.slug);
  if (!ind) return next();
  res.render('pages/industry', { nav: 'industries', meta: { title: ind.meta_title || ind.name, description: ind.meta_description || ind.summary, image: ind.image },
    ind, others: industries.list().filter(x => x.id !== ind.id), solutions: solutions.list() });
});

// ---------------------------------------------------------------- products
router.get('/products', (req, res) => {
  res.render('pages/products', { nav: 'products', meta: { title: 'Products', description: 'Systems and software for maritime training and operations, ready to install, with set-up, training and support included.' },
    products: products.list(), categories: db.prepare('SELECT * FROM product_categories ORDER BY sort, id').all(),
    standardIncluded: getBlock('standard_included'), buying: getBlock('buying'), solutions: solutions.list() });
});
router.get('/products/:slug', (req, res, next) => {
  const p = products.bySlug(req.params.slug);
  if (!p) return next();
  res.render('pages/product', { nav: 'products', meta: { title: p.meta_title || `${p.name} · Products`, description: p.meta_description || p.summary, image: p.hero_image },
    p, others: products.list().filter(x => x.id !== p.id), caseStudies: caseStudies.list().filter(c => c.product === p.name || c.product === p.slug).slice(0, 3) });
});

// ---------------------------------------------------------------- about, team, careers
router.get('/about', (req, res) => {
  const s = res.locals.settings;
  res.render('pages/about', { nav: 'about', meta: { title: 'About', description: 'A marine technology company from India, building simulators, software and systems for the maritime world.' },
    story: getBlock('story'), mission: getBlock('mission'), values: getBlock('values'), stats: getBlock('stats'),
    team: s.show_team === '1' ? db.prepare('SELECT * FROM team WHERE published = 1 ORDER BY sort, id').all() : [],
    openings: db.prepare('SELECT * FROM careers WHERE published = 1 ORDER BY sort, id').all() });
});
router.get('/careers', (req, res) => {
  res.render('pages/careers', { nav: 'about', meta: { title: 'Careers', description: 'Work with Marisys: software engineers, mariners and instructors.' },
    openings: db.prepare('SELECT * FROM careers WHERE published = 1 ORDER BY sort, id').all(), values: getBlock('values') });
});
router.get('/careers/:slug', (req, res, next) => {
  const job = db.prepare('SELECT * FROM careers WHERE slug = ? AND published = 1').get(req.params.slug);
  if (!job) return next();
  res.render('pages/career', { nav: 'about', meta: { title: `${job.title} · Careers`, description: job.summary }, job });
});

// ---------------------------------------------------------------- news
router.get('/news', (req, res) => {
  res.render('pages/news', { nav: 'news', meta: { title: 'News and insights', description: 'Articles, product news and thinking from Marisys.' }, posts: newsList() });
});
router.get('/news/:slug', (req, res, next) => {
  const post = db.prepare('SELECT * FROM news WHERE slug = ? AND published = 1').get(req.params.slug);
  if (!post) return next();
  res.render('pages/post', { nav: 'news', meta: { title: post.meta_title || post.title, description: post.meta_description || post.excerpt, image: post.cover_image },
    post, more: newsList(4).filter(x => x.id !== post.id).slice(0, 3) });
});

// ---------------------------------------------------------------- contact
router.get('/contact', (req, res) => {
  res.render('pages/contact', { nav: 'contact', meta: { title: 'Contact', description: 'For products, demonstrations, projects, careers or anything else.' },
    nextSteps: getBlock('next_steps'), products: products.list(), prefill: { topic: req.query.topic || '', product: req.query.product || '', type: req.query.type || '' } });
});

const enquiryLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many messages. Please try again later.' } });
function cleanStr(v, max = 500) { return String(v ?? '').trim().slice(0, max); }

router.post('/api/enquiries', enquiryLimiter, express.json({ limit: '32kb' }), express.urlencoded({ extended: false, limit: '32kb' }), async (req, res) => {
  const b = req.body || {};
  if (b.website) return res.json({ ok: true }); // honeypot filled by a bot: pretend it worked
  const name = cleanStr(b.name, 120), email = cleanStr(b.email, 200).toLowerCase(), message = cleanStr(b.message, 5000);
  if (name.length < 2) return res.status(400).json({ error: 'Please tell us your name.' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'Please enter a valid email address.' });
  if (message.length < 5) return res.status(400).json({ error: 'Please write a few words about what you need.' });
  const enq = {
    name, email, message,
    organisation: cleanStr(b.organisation, 200), phone: cleanStr(b.phone, 40),
    type: cleanStr(b.type, 80), topic: cleanStr(b.topic, 80), product: cleanStr(b.product, 120),
    source: cleanStr(b.source, 40) || 'contact', ip: cleanStr(req.ip, 60),
  };
  const r = db.prepare('INSERT INTO enquiries (name, email, message, organisation, phone, type, topic, product, source, ip) VALUES (@name, @email, @message, @organisation, @phone, @type, @topic, @product, @source, @ip)').run(enq);
  notify('enquiry', { id: r.lastInsertRowid, ...enq });
  res.json({ ok: true, id: r.lastInsertRowid });
});

router.post('/api/subscribe', enquiryLimiter, express.json({ limit: '4kb' }), (req, res) => {
  const email = cleanStr(req.body?.email, 200).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'Please enter a valid email address.' });
  db.prepare('INSERT OR IGNORE INTO subscribers (email) VALUES (?)').run(email);
  res.json({ ok: true });
});

// ---------------------------------------------------------------- demo booking
router.get('/demo', (req, res) => {
  res.render('pages/demo', { nav: 'products', meta: { title: 'Book a demonstration', description: 'See a Marisys product working on your own PCs or online. Choose a date that suits you.' },
    products: products.list(), prefill: { product: req.query.product || '' }, minDate: new Date(Date.now() + 86400000).toISOString().slice(0, 10) });
});
router.post('/api/demo', enquiryLimiter, express.json({ limit: '32kb' }), async (req, res) => {
  const b = req.body || {};
  if (b.website) return res.json({ ok: true });
  const name = cleanStr(b.name, 120), email = cleanStr(b.email, 200).toLowerCase();
  if (name.length < 2) return res.status(400).json({ error: 'Please tell us your name.' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'Please enter a valid email address.' });
  const date_1 = cleanStr(b.date_1, 10), date_2 = cleanStr(b.date_2, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date_1)) return res.status(400).json({ error: 'Please choose a preferred date.' });
  const mode = ['online', 'onsite'].includes(b.mode) ? b.mode : 'online';
  const rec = {
    name, email, date_1, date_2: /^\d{4}-\d{2}-\d{2}$/.test(date_2) ? date_2 : '', mode,
    organisation: cleanStr(b.organisation, 200), phone: cleanStr(b.phone, 40), org_type: cleanStr(b.org_type, 80), product: cleanStr(b.product, 120),
    seats: cleanStr(b.seats, 40), courses: cleanStr(b.courses, 300), time_slot: cleanStr(b.time_slot, 40), city: cleanStr(b.city, 120), message: cleanStr(b.message, 3000), ip: cleanStr(req.ip, 60),
  };
  const r = db.prepare('INSERT INTO demo_requests (name, email, date_1, date_2, mode, organisation, phone, org_type, product, seats, courses, time_slot, city, message, ip) VALUES (@name, @email, @date_1, @date_2, @mode, @organisation, @phone, @org_type, @product, @seats, @courses, @time_slot, @city, @message, @ip)').run(rec);
  notify('demo', { id: r.lastInsertRowid, ...rec });
  res.json({ ok: true, id: r.lastInsertRowid });
});

// ---------------------------------------------------------------- case studies
router.get('/case-studies', (req, res) => {
  res.render('pages/case-studies', { nav: 'case-studies', meta: { title: 'Case studies', description: 'Installations of Marisys simulators and software: who uses them, how many seats, and what they teach on them.' }, items: caseStudies.list() });
});
router.get('/case-studies/:slug', (req, res, next) => {
  const cs = caseStudies.bySlug(req.params.slug);
  if (!cs) return next();
  const product = cs.product ? products.list().find(p => p.name === cs.product || p.slug === cs.product) : null;
  res.render('pages/case-study', { nav: 'case-studies', meta: { title: cs.meta_title || cs.title, description: cs.meta_description || cs.summary, image: cs.cover_image }, cs, product, others: caseStudies.list().filter(x => x.id !== cs.id).slice(0, 3) });
});

// ---------------------------------------------------------------- simulator range
router.get('/simulators', (req, res) => {
  res.render('pages/simulators', { nav: 'products', meta: { title: 'Simulator range compared', description: 'The Marisys simulator range: which course each one serves, what it covers, and what is available now.' }, range: getBlock('simulator_range'), products: products.list() });
});

// ---------------------------------------------------------------- client portal
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const PORTAL_COOKIE = 'marisys_client';
const PORTAL_SECRET = (process.env.JWT_SECRET || 'dev-secret-change-me') + ':portal';
function portalUser(req) {
  const t = req.cookies?.[PORTAL_COOKIE]; if (!t) return null;
  try { const p = jwt.verify(t, PORTAL_SECRET); const u = db.prepare('SELECT * FROM client_accounts WHERE id = ? AND active = 1').get(p.cid); return u ? parseRow('client_accounts', u) : null; } catch { return null; }
}
router.get('/portal', (req, res) => {
  if (res.locals.settings.portal_enabled !== '1') return res.status(404).render('pages/404', { meta: { title: 'Page not found', description: '' }, nav: '' });
  const u = portalUser(req);
  if (!u) return res.render('pages/portal-login', { nav: '', meta: { title: 'Client area', description: 'Manuals, updates and release notes for Marisys products.' }, error: '' });
  const all = db.prepare('SELECT * FROM downloads WHERE published = 1 ORDER BY product, released_at DESC, sort').all();
  const mine = all.filter(d => !d.product || u.products.includes(d.product));
  const prods = products.list().filter(p => u.products.includes(p.slug));
  res.render('pages/portal', { nav: '', meta: { title: 'Client area', description: '' }, u, downloads: mine, prods });
});
router.post('/portal/login', enquiryLimiter, express.urlencoded({ extended: false }), (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase(), password = String(req.body?.password || '');
  const u = db.prepare('SELECT * FROM client_accounts WHERE email = ? AND active = 1').get(email);
  if (!u || !u.password_hash || !bcrypt.compareSync(password, u.password_hash)) {
    return res.status(401).render('pages/portal-login', { nav: '', meta: { title: 'Client area', description: '' }, error: 'Wrong email or password. Contact us if you need access.' });
  }
  db.prepare("UPDATE client_accounts SET last_login_at = datetime('now') WHERE id = ?").run(u.id);
  res.cookie(PORTAL_COOKIE, jwt.sign({ cid: u.id }, PORTAL_SECRET, { expiresIn: '7d' }), { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production' && process.env.COOKIE_SECURE !== '0', maxAge: 7 * 86400000, path: '/' });
  res.redirect('/portal');
});
router.post('/portal/logout', (req, res) => { res.clearCookie(PORTAL_COOKIE, { path: '/' }); res.redirect('/portal'); });

// ---------------------------------------------------------------- generic pages, sitemap, robots
router.get('/sitemap.xml', (req, res) => {
  const base = res.locals.siteUrl || `${req.protocol}://${req.get('host')}`;
  const urls = ['/', '/solutions', '/industries', '/products', '/simulators', '/demo', '/case-studies', '/about', '/careers', '/news', '/contact'];
  for (const r of db.prepare('SELECT slug FROM case_studies WHERE published = 1').all()) urls.push(`/case-studies/${r.slug}`);
  for (const r of db.prepare("SELECT slug FROM products WHERE status != 'draft'").all()) urls.push(`/products/${r.slug}`);
  for (const r of db.prepare('SELECT slug FROM solutions WHERE published = 1').all()) urls.push(`/solutions/${r.slug}`);
  for (const r of db.prepare('SELECT slug FROM industries WHERE published = 1').all()) urls.push(`/industries/${r.slug}`);
  for (const r of db.prepare('SELECT slug FROM news WHERE published = 1').all()) urls.push(`/news/${r.slug}`);
  for (const r of db.prepare('SELECT slug FROM careers WHERE published = 1').all()) urls.push(`/careers/${r.slug}`);
  for (const r of db.prepare('SELECT slug FROM pages WHERE published = 1').all()) urls.push(`/${r.slug}`);
  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `  <url><loc>${base}${u}</loc></url>`).join('\n')}\n</urlset>`);
});
router.get('/robots.txt', (req, res) => {
  const base = res.locals.siteUrl || `${req.protocol}://${req.get('host')}`;
  res.type('text/plain').send(`User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api\nSitemap: ${base}/sitemap.xml\n`);
});
router.get('/:slug', (req, res, next) => {
  const page = db.prepare('SELECT * FROM pages WHERE slug = ? AND published = 1').get(req.params.slug);
  if (!page) return next();
  res.render('pages/page', { nav: '', meta: { title: page.meta_title || page.title, description: page.meta_description || page.lead }, page });
});

module.exports = router;
