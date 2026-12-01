// Optional email notifications for enquiries. Works only when SMTP settings are present.
const nodemailer = require('nodemailer');
let transport = null;
function getTransport() {
  if (transport !== null) return transport;
  if (!process.env.SMTP_HOST) { transport = false; return transport; }
  transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
  });
  return transport;
}
async function notifyEnquiry(enq) {
  const t = getTransport();
  const to = process.env.NOTIFY_EMAIL;
  if (!t || !to) return false;
  const lines = Object.entries(enq).filter(([k]) => !['id', 'ip', 'status', 'notes'].includes(k)).map(([k, v]) => `${k}: ${v}`);
  try {
    await t.sendMail({ from: process.env.SMTP_FROM || process.env.SMTP_USER, to, replyTo: enq.email, subject: `New enquiry from ${enq.name}${enq.organisation ? ` (${enq.organisation})` : ''}`, text: lines.join('\n') });
    return true;
  } catch (e) { console.error('Email failed:', e.message); return false; }
}
module.exports = { notifyEnquiry };
