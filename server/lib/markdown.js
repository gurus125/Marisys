const { marked } = require('marked');
marked.setOptions({ gfm: true, breaks: false });
// Content is written by admins, so it is rendered as-is. Do not pass untrusted input here.
function md(text) { return text ? marked.parse(String(text)) : ''; }
function escapeHtml(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
// "Technology for *safer, smarter* seafaring." → <em> on the starred part.
function emphasise(s) { return escapeHtml(s).replace(/\*([^*]+)\*/g, '<em>$1</em>'); }
module.exports = { md, escapeHtml, emphasise };
