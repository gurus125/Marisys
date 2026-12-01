// Backups: a dated copy of the database plus a zip-free tar of uploads is too much for a small site,
// so we keep it simple: a consistent SQLite copy (VACUUM INTO) and a list of uploaded files, in backups/.
// A nightly backup runs inside the server; the admin panel can also make and download one.
const path = require('path');
const fs = require('fs');
const { db, DB_PATH } = require('../db');

const BACKUP_DIR = process.env.BACKUP_DIR || path.join(path.dirname(DB_PATH), 'backups');
const KEEP_DAYS = Number(process.env.BACKUP_KEEP_DAYS || 14);

function stamp() { return new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19); }

function createBackup() {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  const name = `marisys-${stamp()}.db`;
  const target = path.join(BACKUP_DIR, name);
  db.exec(`VACUUM INTO '${target.replace(/'/g, "''")}'`);
  prune();
  return { name, path: target, size: fs.statSync(target).size };
}

function listBackups() {
  if (!fs.existsSync(BACKUP_DIR)) return [];
  return fs.readdirSync(BACKUP_DIR).filter(f => /^marisys-.*\.db$/.test(f)).sort().reverse()
    .map(f => { const st = fs.statSync(path.join(BACKUP_DIR, f)); return { name: f, size: st.size, created_at: st.mtime.toISOString() }; });
}

function prune() {
  const cutoff = Date.now() - KEEP_DAYS * 86400000;
  for (const b of listBackups()) if (new Date(b.created_at).getTime() < cutoff) fs.unlinkSync(path.join(BACKUP_DIR, b.name));
}

function backupPath(name) {
  if (!/^marisys-[\w-]+\.db$/.test(name)) return null;
  const p = path.join(BACKUP_DIR, name);
  return fs.existsSync(p) ? p : null;
}

// Nightly, at about 02:30 server time, plus one on start-up if none was made today.
function schedule() {
  if (process.env.BACKUP_DISABLED === '1') return;
  const today = new Date().toISOString().slice(0, 10);
  if (!listBackups().some(b => b.created_at.startsWith(today))) { try { createBackup(); } catch (e) { console.error('Backup failed:', e.message); } }
  setInterval(() => {
    const d = new Date();
    if (d.getHours() === 2 && d.getMinutes() === 30) { try { createBackup(); console.log('Nightly backup made.'); } catch (e) { console.error('Backup failed:', e.message); } }
  }, 60 * 1000).unref();
}

module.exports = { createBackup, listBackups, backupPath, schedule, BACKUP_DIR };
