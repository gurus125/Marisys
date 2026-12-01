const jwt = require('jsonwebtoken');
const { db } = require('../db');
const SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';
const COOKIE = 'marisys_admin';
function sign(user) { return jwt.sign({ uid: user.id, role: user.role }, SECRET, { expiresIn: '12h' }); }
function setCookie(res, token) {
  res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production' && process.env.COOKIE_SECURE !== '0', maxAge: 12 * 3600 * 1000, path: '/' });
}
function clearCookie(res) { res.clearCookie(COOKIE, { path: '/' }); }
function userFromReq(req) {
  const token = req.cookies?.[COOKIE] || (req.headers.authorization || '').replace(/^Bearer /, '');
  if (!token) return null;
  try {
    const p = jwt.verify(token, SECRET);
    return db.prepare('SELECT id, name, email, role, created_at, last_login_at FROM users WHERE id = ?').get(p.uid) || null;
  } catch { return null; }
}
function requireAuth(req, res, next) {
  const u = userFromReq(req);
  if (!u) return res.status(401).json({ error: 'Not signed in' });
  req.user = u;
  next();
}
module.exports = { sign, setCookie, clearCookie, userFromReq, requireAuth, COOKIE };
