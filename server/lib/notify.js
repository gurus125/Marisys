// Alerts for new enquiries and demo requests, through up to three channels:
//  - email (SMTP settings in .env, recipient in Settings → Notifications or NOTIFY_EMAIL)
//  - WhatsApp Cloud API (WHATSAPP_TOKEN and WHATSAPP_PHONE_ID in .env, recipient in Settings)
//  - a webhook (any URL in Settings: Zapier, Make, Slack incoming webhook, your own script)
// Each channel is used only when it is configured. Failures are logged, never thrown.
const nodemailer = require('nodemailer');
const { getSettings } = require('../db');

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

function describe(kind, r) {
  const site = (process.env.SITE_URL || '').replace(/\/$/, '');
  if (kind === 'demo') {
    return {
      subject: `Demo request: ${r.name}${r.organisation ? ` (${r.organisation})` : ''}${r.product ? ` for ${r.product}` : ''}`,
      lines: [
        `New demo request #${r.id}`, '',
        `Name: ${r.name}`, `Organisation: ${r.organisation || '-'}`, `Email: ${r.email}`, `Phone: ${r.phone || '-'}`, `Type: ${r.org_type || '-'}`,
        `Product: ${r.product || '-'}`, `Mode: ${r.mode}${r.city ? ` (${r.city})` : ''}`, `Seats: ${r.seats || '-'}`, `Courses: ${r.courses || '-'}`,
        `Preferred dates: ${[r.date_1, r.date_2].filter(Boolean).join(' or ') || '-'}${r.time_slot ? `, ${r.time_slot}` : ''}`,
        '', r.message || '', '', site ? `${site}/admin#/demos/${r.id}` : '',
      ],
    };
  }
  return {
    subject: `New enquiry: ${r.name}${r.organisation ? ` (${r.organisation})` : ''}${r.topic ? ` about ${r.topic.toLowerCase()}` : ''}`,
    lines: [
      `New enquiry #${r.id}`, '',
      `Name: ${r.name}`, `Organisation: ${r.organisation || '-'}`, `Email: ${r.email}`, `Phone: ${r.phone || '-'}`, `Type: ${r.type || '-'}`, `About: ${r.topic || '-'}`, `Product: ${r.product || '-'}`, `Source: ${r.source || '-'}`,
      '', r.message || '', '', site ? `${site}/admin#/enquiries/${r.id}` : '',
    ],
  };
}

async function sendEmail(to, subject, text, replyTo) {
  const t = getTransport();
  if (!t || !to) return { channel: 'email', ok: false, skipped: true, reason: !t ? 'SMTP not configured in .env' : 'no recipient' };
  try {
    await t.sendMail({ from: process.env.SMTP_FROM || process.env.SMTP_USER, to, replyTo, subject, text });
    return { channel: 'email', ok: true };
  } catch (e) { console.error('Email failed:', e.message); return { channel: 'email', ok: false, reason: e.message }; }
}

async function sendWhatsApp(to, text) {
  const token = process.env.WHATSAPP_TOKEN, phoneId = process.env.WHATSAPP_PHONE_ID;
  if (!token || !phoneId || !to) return { channel: 'whatsapp', ok: false, skipped: true, reason: !token || !phoneId ? 'WHATSAPP_TOKEN / WHATSAPP_PHONE_ID not set in .env' : 'no recipient' };
  try {
    const r = await fetch(`https://graph.facebook.com/v19.0/${phoneId}/messages`, {
      method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ messaging_product: 'whatsapp', to: String(to).replace(/\D/g, ''), type: 'text', text: { body: text.slice(0, 4000) } }),
    });
    if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.error?.message || `HTTP ${r.status}`); }
    return { channel: 'whatsapp', ok: true };
  } catch (e) { console.error('WhatsApp failed:', e.message); return { channel: 'whatsapp', ok: false, reason: e.message }; }
}

async function sendWebhook(url, payload) {
  if (!url) return { channel: 'webhook', ok: false, skipped: true, reason: 'no webhook URL' };
  try {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return { channel: 'webhook', ok: true };
  } catch (e) { console.error('Webhook failed:', e.message); return { channel: 'webhook', ok: false, reason: e.message }; }
}

async function notify(kind, record) {
  const s = getSettings();
  const d = describe(kind, record);
  const text = d.lines.join('\n');
  const results = await Promise.all([
    sendEmail(s.notify_email || process.env.NOTIFY_EMAIL, d.subject, text, record.email),
    sendWhatsApp(s.notify_whatsapp_to, `${d.subject}\n\n${text}`),
    sendWebhook(s.notify_webhook_url, { kind, text: `${d.subject}\n\n${text}`, record }),
  ]);
  return results;
}

async function testAll() {
  return notify('enquiry', { id: 0, name: 'Test message', organisation: 'Marisys admin', email: 'test@example.com', topic: 'A test', message: 'If you can read this, notifications are working.', source: 'test' });
}

module.exports = { notify, testAll };
