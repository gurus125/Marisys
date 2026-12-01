require('dotenv').config();
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const compression = require('compression');
const cookieParser = require('cookie-parser');

const publicRoutes = require('./routes/public');
const apiRoutes = require('./routes/api');
const { userFromReq } = require('./lib/auth');

const app = express();
app.set('trust proxy', 1);
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.disable('x-powered-by');

app.use(helmet({
  contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      'default-src': ["'self'"],
      'script-src': ["'self'", "'unsafe-inline'", 'https://www.googletagmanager.com'],
      'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      'font-src': ["'self'", 'https://fonts.gstatic.com', 'data:'],
      'img-src': ["'self'", 'data:', 'blob:', 'https:'],
      'media-src': ["'self'", 'blob:', 'https:'],
      'frame-src': ["'self'", 'https://www.youtube.com', 'https://www.youtube-nocookie.com', 'https://player.vimeo.com', 'https://www.google.com'],
      'connect-src': ["'self'", 'https://www.google-analytics.com'],
      'upgrade-insecure-requests': null,
    },
  },
  crossOriginEmbedderPolicy: false,
}));
app.use(compression());
app.use(cookieParser());

app.use(express.static(path.join(__dirname, '..', 'public'), { maxAge: '7d', index: false, redirect: false, setHeaders: (res, p) => { if (/\/uploads\//.test(p)) res.setHeader('Cache-Control', 'public, max-age=86400'); } }));

// Admin panel: a single page, served only after login (the page itself handles the login screen).
app.get(['/admin', '/admin/'], (req, res) => res.sendFile(path.join(__dirname, '..', 'public', 'admin', 'index.html')));
app.use('/api/admin', apiRoutes);
app.use(publicRoutes);

// 404 and errors
app.use((req, res) => {
  if (req.path.startsWith('/api/')) return res.status(404).json({ error: 'Not found' });
  res.status(404).render('pages/404', { meta: { title: 'Page not found', description: '' }, nav: '' });
});
app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
  console.error(err);
  if (req.path.startsWith('/api/')) return res.status(500).json({ error: 'Something went wrong' });
  res.status(500).send('Something went wrong.');
});

// Make sure there is content and an admin user before serving.
const { db } = require('./db');
if (db.prepare('SELECT COUNT(*) c FROM users').get().c === 0 || db.prepare('SELECT COUNT(*) c FROM settings').get().c === 0) {
  require('./seed');
}

const PORT = Number(process.env.PORT || 3000);
if (require.main === module) {
  require('./lib/backup').schedule();
  app.listen(PORT, () => console.log(`Marisys website running at http://localhost:${PORT}  (admin: /admin)`));
}
module.exports = app;
