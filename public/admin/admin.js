/* Marisys admin panel. One file, no build step. */
(function () {
  'use strict';
  var app = document.getElementById('app');
  var state = { user: null, meta: { icons: [], categories: [], products: [] }, counts: {} };

  // ------------------------------------------------------------ helpers
  function h(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function api(method, url, body, isForm) {
    var opt = { method: method, headers: {}, credentials: 'same-origin' };
    if (body && !isForm) { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(body); }
    if (body && isForm) opt.body = body;
    return fetch('/api/admin' + url, opt).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (r.status === 401 && !/auth\//.test(url)) { state.user = null; renderLogin(); throw new Error('Signed out'); }
        if (!r.ok) throw new Error(j.error || ('Request failed (' + r.status + ')'));
        return j;
      });
    });
  }
  function toast(msg, isErr) {
    var t = document.createElement('div'); t.className = 'toast' + (isErr ? ' err' : ''); t.textContent = msg;
    document.getElementById('toast').appendChild(t); setTimeout(function () { t.remove(); }, 3200);
  }
  function fmtDate(s) { if (!s) return ''; var d = new Date(s.replace(' ', 'T') + (s.length === 19 ? 'Z' : '')); return isNaN(d) ? s : d.toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); }
  function slugify(s) { return String(s || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''); }
  function confirmDel(msg) { return window.confirm(msg || 'Delete this item? This cannot be undone.'); }
  function modal(html) { document.getElementById('modal').innerHTML = html ? '<div class="modal-box">' + html + '</div>' : ''; }
  function closeModal() { modal(''); }
  document.getElementById('modal').addEventListener('click', function (e) { if (e.target === this) closeModal(); });
  function get(obj, path) { return path.split('.').reduce(function (o, k) { return o == null ? undefined : o[k]; }, obj); }

  var LOGO = '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="18" fill="none" stroke="#22c7e0" stroke-width="2"/><path d="M6 23c3.5 0 3.5-2.4 7-2.4s3.5 2.4 7 2.4 3.5-2.4 7-2.4 3.5 2.4 7 2.4" fill="none" stroke="#22c7e0" stroke-width="2" stroke-linecap="round"/><path d="M20 7v11M20 9l6 7h-6" fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>';

  // ------------------------------------------------------------ resource definitions (schema-driven)
  var pointsList = { key: 'points', label: 'Bullet points', type: 'lines' };
  var R = {
    products: {
      title: 'Products', single: 'Product', desc: 'Everything on the product pages. Only real products belong here; set the status to "Draft" to hide one.',
      columns: [{ key: 'hero_image', label: '', type: 'thumb' }, { key: 'name', label: 'Name' }, { key: 'model_code', label: 'Model' }, { key: 'status', label: 'Status', type: 'status' }, { key: 'featured', label: 'Featured', type: 'bool' }, { key: 'sort', label: 'Order' }],
      fields: [
        { section: 'Basics' },
        { key: 'name', label: 'Name', type: 'text', required: true, row: 2 }, { key: 'model_code', label: 'Model code', type: 'text', row: 2 },
        { key: 'slug', label: 'Web address (slug)', type: 'slug', from: 'name', row: 2 }, { key: 'category_id', label: 'Category', type: 'select', options: 'categories', row: 2 },
        { key: 'tagline', label: 'Tagline (one line under the name)', type: 'text' },
        { key: 'summary', label: 'Summary (product card and search engines)', type: 'textarea' },
        { key: 'description', label: 'Description', type: 'markdown' },
        { section: 'Pictures and video' },
        { key: 'hero_image', label: 'Main picture', type: 'image' },
        { key: 'images', label: 'Gallery', type: 'items', fields: [{ key: 'url', label: 'Picture', type: 'image' }, { key: 'caption', label: 'Caption', type: 'text' }] },
        { key: 'video_url', label: 'Video (YouTube, Vimeo or MP4 link)', type: 'text', row: 2 }, { key: 'brochure_url', label: 'Brochure (PDF link)', type: 'image', accept: 'document', row: 2 },
        { section: 'Key facts' },
        { key: 'key_facts', label: 'Key facts (the four big numbers)', type: 'items', fields: [{ key: 'value', label: 'Value', type: 'text', row: 2 }, { key: 'label', label: 'Label', type: 'text', row: 2 }] },
        { section: 'Courses section' },
        { key: 'courses_title', label: 'Heading', type: 'text' }, { key: 'courses_intro', label: 'Intro', type: 'textarea' },
        { key: 'courses', label: 'Courses', type: 'items', fields: [{ key: 'title', label: 'Title', type: 'text' }, { key: 'text', label: 'Text', type: 'textarea' }, { key: 'tag', label: 'Tag (e.g. IMO Model Course 1.07)', type: 'text' }] },
        { section: 'Highlights' },
        { key: 'highlights', label: 'Highlights ("What it does")', type: 'items', fields: [{ key: 'icon', label: 'Icon', type: 'icon', row: 2 }, { key: 'title', label: 'Title', type: 'text', row: 2 }, { key: 'text', label: 'Text', type: 'textarea' }, pointsList] },
        { section: 'Tables (e.g. an exercise library)' },
        { key: 'tables', label: 'Tables', type: 'items', fields: [{ key: 'kicker', label: 'Small heading', type: 'text', row: 2 }, { key: 'title', label: 'Heading', type: 'text', row: 2 }, { key: 'intro', label: 'Intro', type: 'textarea' }, { key: 'columns', label: 'Column headings (one per line)', type: 'lines' }, { key: 'rows', label: 'Rows (one per line, cells separated by " | ")', type: 'rows' }] },
        { section: 'Lists (e.g. ship models, port areas)' },
        { key: 'lists', label: 'Lists', type: 'items', fields: [{ key: 'title', label: 'Heading', type: 'text' }, { key: 'items', label: 'Entries', type: 'items', fields: [{ key: 'name', label: 'Name', type: 'text', row: 2 }, { key: 'note', label: 'Note', type: 'text', row: 2 }] }, { key: 'note', label: 'Note under the list', type: 'text' }] },
        { section: 'Specifications and what comes with it' },
        { key: 'specs', label: 'Specifications', type: 'items', fields: [{ key: 'name', label: 'Item', type: 'text', row: 2 }, { key: 'value', label: 'Value', type: 'text', row: 2 }] },
        { key: 'included', label: 'What comes with it', type: 'items', fields: [{ key: 'title', label: 'Title', type: 'text' }, { key: 'text', label: 'Text', type: 'text' }] },
        { section: 'Questions' },
        { key: 'faqs', label: 'Questions and answers', type: 'items', fields: [{ key: 'q', label: 'Question', type: 'text' }, { key: 'a', label: 'Answer', type: 'textarea' }] },
        { section: 'Search engines' },
        { key: 'meta_title', label: 'Page title', type: 'text' }, { key: 'meta_description', label: 'Page description', type: 'textarea' },
      ],
      aside: [{ key: 'status', label: 'Status', type: 'select', options: [['available', 'Available'], ['coming_soon', 'Coming soon'], ['development', 'In development'], ['draft', 'Draft (hidden)']] }, { key: 'featured', label: 'Show on the home page', type: 'check' }, { key: 'sort', label: 'Order', type: 'number' }],
      defaults: { status: 'available', featured: 0, sort: 10 },
    },
    product_categories: { title: 'Product categories', single: 'Category', desc: 'The filters on the products page.', columns: [{ key: 'name', label: 'Name' }, { key: 'slug', label: 'Slug' }, { key: 'sort', label: 'Order' }],
      fields: [{ key: 'name', label: 'Name', type: 'text', required: true }, { key: 'slug', label: 'Slug', type: 'slug', from: 'name' }, { key: 'description', label: 'Description', type: 'textarea' }], aside: [{ key: 'sort', label: 'Order', type: 'number' }], defaults: { sort: 10 } },
    solutions: {
      title: 'Solutions', single: 'Solution', desc: 'The areas of work: simulators, institute software, fleet management, port systems and so on.',
      columns: [{ key: 'name', label: 'Name' }, { key: 'lead', label: 'Lead' }, { key: 'published', label: 'Published', type: 'bool' }, { key: 'sort', label: 'Order' }],
      fields: [
        { key: 'name', label: 'Name', type: 'text', required: true, row: 2 }, { key: 'slug', label: 'Slug', type: 'slug', from: 'name', row: 2 },
        { key: 'icon', label: 'Icon', type: 'icon', row: 2 }, { key: 'image', label: 'Picture', type: 'image', row: 2 },
        { key: 'lead', label: 'Lead (who it is for)', type: 'text' }, { key: 'summary', label: 'Summary (cards)', type: 'textarea' }, { key: 'intro', label: 'Intro paragraph', type: 'textarea' },
        { key: 'body', label: 'Detail page text', type: 'markdown' },
        { key: 'bullets', label: 'What it covers (one per line)', type: 'lines' },
        { key: 'typical_work', label: 'Typical work (one per line)', type: 'lines', row: 2 }, { key: 'benefits', label: 'What it gives you (one per line)', type: 'lines', row: 2 },
        { key: 'modules', label: 'Modules or range', type: 'items', fields: [{ key: 'title', label: 'Title', type: 'text', row: 2 }, { key: 'status', label: 'Status label (optional)', type: 'text', row: 2 }, { key: 'text', label: 'Text', type: 'textarea' }] },
        { section: 'Search engines' }, { key: 'meta_title', label: 'Page title', type: 'text' }, { key: 'meta_description', label: 'Page description', type: 'textarea' },
      ], aside: [{ key: 'published', label: 'Published', type: 'check' }, { key: 'sort', label: 'Order', type: 'number' }], defaults: { published: 1, sort: 10, icon: 'simulator' } },
    industries: {
      title: 'Industries', single: 'Industry', desc: 'The kinds of organisation Marisys serves.',
      columns: [{ key: 'name', label: 'Name' }, { key: 'published', label: 'Published', type: 'bool' }, { key: 'sort', label: 'Order' }],
      fields: [
        { key: 'name', label: 'Name', type: 'text', required: true, row: 2 }, { key: 'slug', label: 'Slug', type: 'slug', from: 'name', row: 2 },
        { key: 'icon', label: 'Icon', type: 'icon', row: 2 }, { key: 'image', label: 'Picture', type: 'image', row: 2 },
        { key: 'summary', label: 'Summary', type: 'textarea' }, { key: 'body', label: 'Detail page text', type: 'markdown' },
        { key: 'bullets', label: 'What we provide (one per line)', type: 'lines', row: 2 }, { key: 'challenges', label: 'Their challenges (one per line)', type: 'lines', row: 2 },
        { section: 'Search engines' }, { key: 'meta_title', label: 'Page title', type: 'text' }, { key: 'meta_description', label: 'Page description', type: 'textarea' },
      ], aside: [{ key: 'published', label: 'Published', type: 'check' }, { key: 'sort', label: 'Order', type: 'number' }], defaults: { published: 1, sort: 10, icon: 'ship' } },
    news: {
      title: 'News and insights', single: 'Article', desc: 'Articles shown on the news page and the home page.',
      columns: [{ key: 'cover_image', label: '', type: 'thumb' }, { key: 'title', label: 'Title' }, { key: 'category', label: 'Category' }, { key: 'published_at', label: 'Date', type: 'date' }, { key: 'published', label: 'Published', type: 'bool' }],
      fields: [
        { key: 'title', label: 'Title', type: 'text', required: true }, { key: 'slug', label: 'Slug', type: 'slug', from: 'title', row: 2 }, { key: 'category', label: 'Category', type: 'text', row: 2 },
        { key: 'cover_image', label: 'Cover picture', type: 'image' }, { key: 'excerpt', label: 'Excerpt', type: 'textarea' }, { key: 'body', label: 'Article', type: 'markdown' },
        { section: 'Search engines' }, { key: 'meta_title', label: 'Page title', type: 'text' }, { key: 'meta_description', label: 'Page description', type: 'textarea' },
      ], aside: [{ key: 'published', label: 'Published', type: 'check' }, { key: 'published_at', label: 'Date (YYYY-MM-DD HH:MM:SS)', type: 'text' }], defaults: { published: 1, category: 'News', published_at: new Date().toISOString().slice(0, 19).replace('T', ' ') } },
    pages: {
      title: 'Pages', single: 'Page', desc: 'Free-standing pages such as the privacy policy. Each is at /slug.',
      columns: [{ key: 'title', label: 'Title' }, { key: 'slug', label: 'Address' }, { key: 'published', label: 'Published', type: 'bool' }, { key: 'show_in_footer', label: 'In footer', type: 'bool' }],
      fields: [{ key: 'title', label: 'Title', type: 'text', required: true, row: 2 }, { key: 'slug', label: 'Slug', type: 'slug', from: 'title', row: 2 }, { key: 'lead', label: 'Lead', type: 'textarea' }, { key: 'body', label: 'Content', type: 'markdown' }, { section: 'Search engines' }, { key: 'meta_title', label: 'Page title', type: 'text' }, { key: 'meta_description', label: 'Page description', type: 'textarea' }],
      aside: [{ key: 'published', label: 'Published', type: 'check' }, { key: 'show_in_footer', label: 'Link in the footer', type: 'check' }], defaults: { published: 1, show_in_footer: 1 } },
    faqs: { title: 'Questions (FAQ)', single: 'Question', desc: 'The home page questions. Product questions are edited on each product.', columns: [{ key: 'question', label: 'Question' }, { key: 'sort', label: 'Order' }, { key: 'published', label: 'Published', type: 'bool' }],
      fields: [{ key: 'question', label: 'Question', type: 'text', required: true }, { key: 'answer', label: 'Answer', type: 'textarea' }], aside: [{ key: 'published', label: 'Published', type: 'check' }, { key: 'sort', label: 'Order', type: 'number' }], defaults: { scope: 'home', published: 1, sort: 10 } },
    team: { title: 'Team', single: 'Team member', desc: 'Shown on the About page when the "Show team" setting is on.', columns: [{ key: 'photo', label: '', type: 'thumb' }, { key: 'name', label: 'Name' }, { key: 'role', label: 'Role' }, { key: 'published', label: 'Published', type: 'bool' }, { key: 'sort', label: 'Order' }],
      fields: [{ key: 'name', label: 'Name', type: 'text', required: true, row: 2 }, { key: 'role', label: 'Role', type: 'text', row: 2 }, { key: 'photo', label: 'Photo', type: 'image' }, { key: 'bio', label: 'Short bio', type: 'textarea' }, { key: 'linkedin', label: 'LinkedIn link', type: 'text' }], aside: [{ key: 'published', label: 'Published', type: 'check' }, { key: 'sort', label: 'Order', type: 'number' }], defaults: { published: 1, sort: 10 } },
    careers: { title: 'Careers', single: 'Job opening', desc: 'Open roles on the careers page. Applications arrive as enquiries.', columns: [{ key: 'title', label: 'Title' }, { key: 'location', label: 'Location' }, { key: 'type', label: 'Type' }, { key: 'published', label: 'Published', type: 'bool' }],
      fields: [{ key: 'title', label: 'Title', type: 'text', required: true, row: 2 }, { key: 'slug', label: 'Slug', type: 'slug', from: 'title', row: 2 }, { key: 'department', label: 'Department', type: 'text', row: 3 }, { key: 'location', label: 'Location', type: 'text', row: 3 }, { key: 'type', label: 'Type', type: 'text', row: 3 }, { key: 'summary', label: 'Summary', type: 'textarea' }, { key: 'body', label: 'Full description', type: 'markdown' }], aside: [{ key: 'published', label: 'Published', type: 'check' }, { key: 'sort', label: 'Order', type: 'number' }], defaults: { published: 1, sort: 10, type: 'Full time' } },
    testimonials: { title: 'Testimonials', single: 'Testimonial', desc: 'Quotes from clients, shown on the home page.', columns: [{ key: 'name', label: 'Name' }, { key: 'organisation', label: 'Organisation' }, { key: 'published', label: 'Published', type: 'bool' }],
      fields: [{ key: 'quote', label: 'Quote', type: 'textarea', required: true }, { key: 'name', label: 'Name', type: 'text', row: 3 }, { key: 'role', label: 'Role', type: 'text', row: 3 }, { key: 'organisation', label: 'Organisation', type: 'text', row: 3 }, { key: 'photo', label: 'Photo', type: 'image' }], aside: [{ key: 'published', label: 'Published', type: 'check' }, { key: 'sort', label: 'Order', type: 'number' }], defaults: { published: 1, sort: 10 } },
    clients: { title: 'Clients and partners', single: 'Client', desc: 'Logos shown on the home page.', columns: [{ key: 'logo', label: '', type: 'thumb' }, { key: 'name', label: 'Name' }, { key: 'published', label: 'Published', type: 'bool' }],
      fields: [{ key: 'name', label: 'Name', type: 'text', required: true }, { key: 'logo', label: 'Logo', type: 'image' }, { key: 'url', label: 'Website', type: 'text' }], aside: [{ key: 'published', label: 'Published', type: 'check' }, { key: 'sort', label: 'Order', type: 'number' }], defaults: { published: 1, sort: 10 } },
    subscribers: { title: 'Subscribers', single: 'Subscriber', desc: 'Email addresses from the footer form.', columns: [{ key: 'email', label: 'Email' }, { key: 'created_at', label: 'Added', type: 'date' }], fields: [{ key: 'email', label: 'Email', type: 'text', required: true }], aside: [], defaults: {} },
    case_studies: {
      title: 'Case studies', single: 'Case study', desc: 'One page per installation: who, where, how many seats, what they teach on it. Shown on the home page, the product page and /case-studies.',
      columns: [{ key: 'cover_image', label: '', type: 'thumb' }, { key: 'title', label: 'Title' }, { key: 'client_name', label: 'Client' }, { key: 'product', label: 'Product' }, { key: 'featured', label: 'Featured', type: 'bool' }, { key: 'published', label: 'Published', type: 'bool' }],
      fields: [
        { key: 'title', label: 'Title', type: 'text', required: true }, { key: 'slug', label: 'Slug', type: 'slug', from: 'title', row: 2 }, { key: 'product', label: 'Product', type: 'product', row: 2 },
        { key: 'client_name', label: 'Client (institute or company)', type: 'text', row: 3 }, { key: 'location', label: 'Location', type: 'text', row: 3 }, { key: 'installed_on', label: 'Installed (e.g. March 2026)', type: 'text', row: 3 },
        { key: 'seats', label: 'Seats', type: 'text', row: 2 }, { key: 'client_logo', label: 'Client logo', type: 'image', row: 2 },
        { key: 'cover_image', label: 'Cover picture', type: 'image' },
        { key: 'images', label: 'Gallery', type: 'items', fields: [{ key: 'url', label: 'Picture', type: 'image' }, { key: 'caption', label: 'Caption', type: 'text' }] },
        { key: 'summary', label: 'Summary (cards and search engines)', type: 'textarea' }, { key: 'body', label: 'The story', type: 'markdown' },
        { key: 'courses', label: 'Courses taught on it (one per line)', type: 'lines', row: 2 }, { key: 'results', label: 'What changed (one per line)', type: 'lines', row: 2 },
        { section: 'Quote' }, { key: 'quote', label: 'Quote', type: 'textarea' }, { key: 'quote_name', label: 'Who said it', type: 'text', row: 2 }, { key: 'quote_role', label: 'Their role', type: 'text', row: 2 },
        { section: 'Search engines' }, { key: 'meta_title', label: 'Page title', type: 'text' }, { key: 'meta_description', label: 'Page description', type: 'textarea' },
      ], aside: [{ key: 'published', label: 'Published', type: 'check' }, { key: 'featured', label: 'Featured (shown first)', type: 'check' }, { key: 'sort', label: 'Order', type: 'number' }, { key: 'published_at', label: 'Date (YYYY-MM-DD)', type: 'text' }], defaults: { published: 1, featured: 0, sort: 10, published_at: new Date().toISOString().slice(0, 10) } },
    client_accounts: {
      title: 'Client accounts', single: 'Client account', desc: 'Logins for the client area (/portal). Each account sees the downloads for the products ticked here.',
      columns: [{ key: 'organisation', label: 'Organisation' }, { key: 'contact_name', label: 'Contact' }, { key: 'email', label: 'Email' }, { key: 'active', label: 'Active', type: 'bool' }, { key: 'last_login_at', label: 'Last sign-in', type: 'date' }],
      fields: [{ key: 'organisation', label: 'Organisation', type: 'text', required: true, row: 2 }, { key: 'contact_name', label: 'Contact name', type: 'text', row: 2 }, { key: 'email', label: 'Email (used to sign in)', type: 'text', required: true, row: 2 }, { key: 'password', label: 'Password', type: 'password', hint: '(at least 8 characters; leave blank to keep the current one)', row: 2 }, { key: 'products', label: 'Products they own', type: 'products' }, { key: 'notes', label: 'Internal notes', type: 'textarea' }],
      aside: [{ key: 'active', label: 'Active (can sign in)', type: 'check' }], defaults: { active: 1, products: [] } },
    downloads: {
      title: 'Downloads', single: 'Download', desc: 'Files in the client area: manuals, software updates, release notes. Leave the product empty to show a file to every client.',
      columns: [{ key: 'title', label: 'Title' }, { key: 'kind', label: 'Kind' }, { key: 'product', label: 'Product' }, { key: 'version', label: 'Version' }, { key: 'released_at', label: 'Released', type: 'date' }, { key: 'published', label: 'Published', type: 'bool' }],
      fields: [{ key: 'title', label: 'Title', type: 'text', required: true, row: 2 }, { key: 'version', label: 'Version', type: 'text', row: 2 }, { key: 'kind', label: 'Kind', type: 'select', options: [['manual', 'Manual'], ['software', 'Software or update'], ['notes', 'Release notes'], ['other', 'Other']], row: 2 }, { key: 'product', label: 'Product', type: 'product', row: 2 }, { key: 'file_url', label: 'File', type: 'image', accept: 'document' }, { key: 'description', label: 'Description', type: 'textarea' }],
      aside: [{ key: 'published', label: 'Published', type: 'check' }, { key: 'released_at', label: 'Released (YYYY-MM-DD)', type: 'text' }, { key: 'sort', label: 'Order', type: 'number' }], defaults: { published: 1, kind: 'manual', sort: 10, released_at: new Date().toISOString().slice(0, 10) } },
  };

  // Content blocks: lists of items that make up fixed sections of the site.
  var B = {
    glance: [{ key: 'icon', label: 'Icon', type: 'icon', row: 2 }, { key: 'title', label: 'Title', type: 'text', row: 2 }, { key: 'text', label: 'Text', type: 'text' }],
    stats: [{ key: 'value', label: 'Number', type: 'text', row: 3 }, { key: 'suffix', label: 'Suffix (+, %)', type: 'text', row: 3 }, { key: 'label', label: 'Label', type: 'text', row: 3 }],
    why: [{ key: 'icon', label: 'Icon', type: 'icon', row: 2 }, { key: 'title', label: 'Title', type: 'text', row: 2 }, { key: 'text', label: 'Text', type: 'textarea' }],
    standards: [{ key: 'title', label: 'Standard', type: 'text', row: 2 }, { key: 'text', label: 'What it covers', type: 'text', row: 2 }],
    process: [{ key: 'title', label: 'Step', type: 'text' }, { key: 'text', label: 'Text', type: 'textarea' }],
    tech: [{ key: 'icon', label: 'Icon', type: 'icon', row: 2 }, { key: 'title', label: 'Title', type: 'text', row: 2 }, { key: 'text', label: 'Text', type: 'textarea' }],
    engage: [{ key: 'label', label: 'Small label', type: 'text', row: 2 }, { key: 'title', label: 'Title', type: 'text', row: 2 }, { key: 'text', label: 'Text', type: 'textarea' }, { key: 'points', label: 'Points', type: 'lines' }, { key: 'link', label: 'Link', type: 'text', row: 2 }, { key: 'link_text', label: 'Link text', type: 'text', row: 2 }, { key: 'highlight', label: 'Highlighted (dark) card', type: 'check' }],
    values: [{ key: 'title', label: 'Title', type: 'text' }, { key: 'text', label: 'Text', type: 'textarea' }],
    mission: [{ key: 'icon', label: 'Icon', type: 'icon', row: 2 }, { key: 'title', label: 'Title', type: 'text', row: 2 }, { key: 'text', label: 'Text', type: 'textarea' }],
    story: [{ key: 'text', label: 'Paragraph', type: 'textarea' }],
    buying: [{ key: 'title', label: 'Step', type: 'text' }, { key: 'text', label: 'Text', type: 'text' }],
    standard_included: [{ key: 'icon', label: 'Icon', type: 'icon', row: 2 }, { key: 'title', label: 'Title', type: 'text', row: 2 }, { key: 'text', label: 'Text', type: 'text' }],
    next_steps: [{ key: 'title', label: 'Title', type: 'text' }, { key: 'text', label: 'Text', type: 'text' }],
  };

  var SETTINGS = [
    { section: 'Site', fields: [['site_name', 'Site name'], ['site_tagline', 'Tagline (under the logo)'], ['site_description', 'Description for search engines', 'textarea'], ['seo_title_suffix', 'Page title suffix'], ['footer_note', 'Footer text', 'textarea']] },
    { section: 'Search engines and sharing', fields: [['og_image', 'Default picture when a page is shared (1200 × 630 works best)', 'image'], ['google_site_verification', 'Google Search Console verification code (the content of the meta tag)'], ['analytics_id', 'Google Analytics ID (optional, e.g. G-XXXXXXX)']] },
    { section: 'Notifications for enquiries and demo requests', fields: [['notify_email', 'Send an email to (needs SMTP settings in .env)'], ['notify_whatsapp_to', 'Send a WhatsApp message to (digits with country code; needs WHATSAPP_TOKEN and WHATSAPP_PHONE_ID in .env)'], ['notify_webhook_url', 'Also POST to this webhook (Zapier, Make, Slack incoming webhook or your own)']], notify: true },
    { section: 'Home page hero', fields: [['hero_kicker', 'Small heading'], ['hero_title', 'Headline (put *stars* around the coloured words)'], ['hero_lead', 'Lead paragraph', 'textarea'], ['hero_video_url', 'Background video (MP4 link; leave blank for none)', 'image'], ['hero_video_poster', 'Background picture (poster)', 'image']] },
    { section: 'Demo booking and client area', fields: [['demo_intro', 'Text at the top of the demo booking page', 'textarea'], ['portal_intro', 'Text at the top of the client area sign-in page', 'textarea'], ['portal_enabled', 'Client area is on', 'toggle']] },
    { section: 'Contact details', fields: [['contact_email', 'Email'], ['contact_phone', 'Phone'], ['contact_whatsapp', 'WhatsApp number (digits with country code, e.g. 919876543210)'], ['contact_address', 'Office address', 'textarea'], ['contact_hours', 'Office hours'], ['contact_map_url', 'Map link (Google Maps share link)'], ['contact_map_embed', 'Map embed address (the src of a Google Maps embed iframe)'], ['reply_time', 'Reply time promise (e.g. two working days)']] },
    { section: 'Social links', fields: [['social_linkedin', 'LinkedIn'], ['social_youtube', 'YouTube'], ['social_facebook', 'Facebook'], ['social_instagram', 'Instagram'], ['social_x', 'X (Twitter)']] },
    { section: 'Sections on or off', fields: [['show_news', 'Show news section and menu link', 'toggle'], ['show_case_studies', 'Show case studies on the home page and in the footer', 'toggle'], ['show_team', 'Show the team on the About page', 'toggle'], ['show_testimonials', 'Show testimonials', 'toggle'], ['show_clients', 'Show client logos', 'toggle'], ['newsletter_enabled', 'Show the newsletter box in the footer', 'toggle']] },
  ];

  // ------------------------------------------------------------ login
  function renderLogin(msg) {
    document.title = 'Sign in · Marisys admin';
    app.innerHTML = '<div class="login"><form id="login"><div class="brand">' + LOGO + '<div><b>Marisys</b><small>Admin panel</small></div></div>' +
      (msg ? '<div class="err-box">' + h(msg) + '</div>' : '') +
      '<div class="field"><label>Email</label><input type="email" name="email" autocomplete="username" required autofocus></div>' +
      '<div class="field"><label>Password</label><input type="password" name="password" autocomplete="current-password" required></div>' +
      '<button class="btn primary" type="submit" style="width:100%;justify-content:center">Sign in</button>' +
      '<p class="note" style="margin-top:14px"><a href="/">Back to the website</a></p></form></div>';
    document.getElementById('login').addEventListener('submit', function (e) {
      e.preventDefault();
      var f = e.target;
      api('POST', '/auth/login', { email: f.email.value, password: f.password.value }).then(function (j) { state.user = j.user; boot(); }).catch(function (err) { renderLogin(err.message); });
    });
  }

  // ------------------------------------------------------------ shell and router
  var NAV = [
    { h: 'Overview' }, { to: '#/dashboard', label: 'Dashboard' }, { to: '#/enquiries', label: 'Enquiries', badge: 'enquiries_new' }, { to: '#/demos', label: 'Demo requests', badge: 'demos_new' },
    { h: 'Catalogue' }, { to: '#/r/products', label: 'Products' }, { to: '#/r/product_categories', label: 'Categories' }, { to: '#/r/solutions', label: 'Solutions' }, { to: '#/r/industries', label: 'Industries' }, { to: '#/r/case_studies', label: 'Case studies' },
    { h: 'Content' }, { to: '#/blocks', label: 'Site sections' }, { to: '#/r/news', label: 'News and insights' }, { to: '#/r/pages', label: 'Pages' }, { to: '#/r/faqs', label: 'Questions (FAQ)' },
    { h: 'Company' }, { to: '#/r/team', label: 'Team' }, { to: '#/r/careers', label: 'Careers' }, { to: '#/r/testimonials', label: 'Testimonials' }, { to: '#/r/clients', label: 'Clients and partners' },
    { h: 'Client area' }, { to: '#/r/client_accounts', label: 'Client accounts' }, { to: '#/r/downloads', label: 'Downloads' },
    { h: 'System' }, { to: '#/media', label: 'Media library' }, { to: '#/r/subscribers', label: 'Subscribers' }, { to: '#/settings', label: 'Settings' }, { to: '#/users', label: 'Users' }, { to: '#/backups', label: 'Backups' },
  ];
  function shell(content, title, sub, actions) {
    var route = location.hash || '#/dashboard';
    var side = '<a class="brand" href="#/dashboard">' + LOGO + '<div><b>Marisys</b><small>Admin</small></div></a>' + NAV.map(function (n) {
      if (n.h) return '<h6>' + n.h + '</h6>';
      var on = route === n.to || route.indexOf(n.to + '/') === 0;
      var badge = n.badge && state.counts[n.badge] ? '<span class="badge">' + state.counts[n.badge] + '</span>' : '';
      return '<a class="nav' + (on ? ' on' : '') + '" href="' + n.to + '">' + n.label + badge + '</a>';
    }).join('') + '<div class="user"><b>' + h(state.user.name) + '</b>' + h(state.user.email) + '<br><a href="/" target="_blank">View website</a> · <a href="#" id="logout">Sign out</a></div>';
    app.innerHTML = '<div class="shell"><aside class="side" id="side">' + side + '</aside><div class="main"><div class="topbar"><div><button class="btn menu-btn" id="menu">☰ Menu</button><h1>' + h(title) + '</h1>' + (sub ? '<p>' + sub + '</p>' : '') + '</div><div class="actions">' + (actions || '') + '</div></div>' + content + '</div></div>';
    document.title = title + ' · Marisys admin';
    document.getElementById('logout').addEventListener('click', function (e) { e.preventDefault(); api('POST', '/auth/logout').then(function () { state.user = null; renderLogin(); }); });
    document.getElementById('menu').addEventListener('click', function () { document.getElementById('side').classList.toggle('open'); });
    window.scrollTo(0, 0);
  }

  function route() {
    if (!state.user) return;
    var hash = location.hash || '#/dashboard', parts = hash.slice(2).split('/');
    api('GET', '/dashboard').then(function (d) { state.counts = d.counts; }).catch(function () {}).then(function () {
      if (parts[0] === 'dashboard' || !parts[0]) return viewDashboard();
      if (parts[0] === 'enquiries') return parts[1] ? viewEnquiry(parts[1]) : viewEnquiries();
      if (parts[0] === 'demos') return parts[1] ? viewDemo(parts[1]) : viewDemos();
      if (parts[0] === 'backups') return viewBackups();
      if (parts[0] === 'r' && R[parts[1]]) return parts[2] ? viewForm(parts[1], parts[2]) : viewList(parts[1]);
      if (parts[0] === 'blocks') return parts[1] ? viewBlock(parts[1]) : viewBlocks();
      if (parts[0] === 'media') return viewMedia();
      if (parts[0] === 'settings') return viewSettings();
      if (parts[0] === 'users') return viewUsers();
      location.hash = '#/dashboard';
    });
  }
  var lastHash = location.hash;
  window.addEventListener('hashchange', function () {
    if (dirty && !window.confirm('You have unsaved changes. Leave this page and lose them?')) { dirty = false; location.hash = lastHash; setTimeout(function () { dirty = true; }, 50); return; }
    dirty = false; lastHash = location.hash; route();
  });

  function boot() {
    api('GET', '/meta').then(function (m) { state.meta = m; route(); });
  }

  // ------------------------------------------------------------ dashboard
  function viewDashboard() {
    api('GET', '/dashboard').then(function (d) {
      var c = d.counts;
      var tiles = [['#/enquiries?status=new', c.enquiries_new, 'New enquiries', true], ['#/demos?status=new', c.demos_new, 'New demo requests', true], ['#/enquiries', c.enquiries, 'All enquiries'], ['#/demos', c.demos, 'All demo requests'], ['#/r/products', c.products, 'Products'], ['#/r/case_studies', c.case_studies, 'Case studies'], ['#/r/client_accounts', c.client_accounts, 'Client accounts'], ['#/r/news', c.news, 'Articles'], ['#/media', c.media, 'Media files'], ['#/r/subscribers', c.subscribers, 'Subscribers']];
      var months = d.byMonth.slice().reverse(), max = Math.max.apply(null, months.map(function (m) { return m.c; }).concat([1]));
      var html = '<div class="tiles">' + tiles.map(function (t) { return '<a class="tile' + (t[3] ? ' hl' : '') + '" href="' + t[0] + '"><b>' + t[1] + '</b><span>' + t[2] + '</span></a>'; }).join('') + '</div>' +
        '<div class="form-grid"><div class="card"><h3>Recent enquiries</h3>' + (d.recent.length ? '<div class="table-wrap"><table class="list"><thead><tr><th>From</th><th>About</th><th>Status</th><th>When</th></tr></thead><tbody>' + d.recent.map(function (e) { return '<tr class="clickable" data-href="#/enquiries/' + e.id + '"><td><b>' + h(e.name) + '</b><br><span class="muted">' + h(e.organisation || e.email) + '</span></td><td>' + h(e.topic) + '</td><td><span class="pill ' + e.status + '">' + e.status + '</span></td><td class="muted">' + fmtDate(e.created_at) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="empty">No enquiries yet. They arrive here when someone uses the contact form.</div>') + '</div>' +
        '<div><div class="card"><h3>Enquiries by month</h3>' + (months.length ? '<div class="bars" style="margin-bottom:22px">' + months.map(function (m) { return '<div style="height:' + Math.round(m.c / max * 100) + '%" title="' + m.c + '"><span>' + m.m.slice(2) + '</span></div>'; }).join('') + '</div>' : '<p class="muted">Nothing yet.</p>') + '</div>' +
        '<div class="card"><h3>Demo requests</h3>' + (d.recentDemos.length ? d.recentDemos.map(function (e) { return '<p style="margin:0 0 10px"><a href="#/demos/' + e.id + '"><b>' + h(e.name) + '</b></a> <span class="pill ' + e.status + '">' + e.status + '</span><br><span class="muted">' + h(e.product || '') + ' · ' + (e.mode === 'onsite' ? 'on site' : 'online') + ' · ' + h(e.date_1) + '</span></p>'; }).join('') : '<p class="muted">None yet.</p>') + '</div>' +
        '<div class="card"><h3>Quick links</h3><p><a href="#/r/products/new">Add a product</a><br><a href="#/r/case_studies/new">Write a case study</a><br><a href="#/r/news/new">Write an article</a><br><a href="#/settings">Edit contact details</a><br><a href="#/blocks">Edit home page sections</a><br><a href="/" target="_blank">Open the website</a></p></div></div></div>';
      shell(html, 'Dashboard', 'What is happening on the website.');
      bindRows();
    });
  }
  function bindRows() { document.querySelectorAll('tr[data-href]').forEach(function (tr) { tr.addEventListener('click', function (e) { if (e.target.closest('a, button')) return; location.hash = tr.getAttribute('data-href'); }); }); }

  // ------------------------------------------------------------ enquiries
  function viewEnquiries() {
    var q = (location.hash.split('?')[1] || ''), params = {}; q.split('&').forEach(function (p) { if (p) params[p.split('=')[0]] = decodeURIComponent(p.split('=')[1] || ''); });
    var status = params.status || 'all';
    api('GET', '/enquiries?status=' + status + (params.q ? '&q=' + encodeURIComponent(params.q) : '')).then(function (j) {
      var filters = ['all', 'new', 'read', 'replied', 'archived'].map(function (s) { return '<a class="btn sm' + (s === status ? ' primary' : '') + '" href="#/enquiries?status=' + s + '">' + s.charAt(0).toUpperCase() + s.slice(1) + '</a>'; }).join('');
      var html = '<div class="filters">' + filters + '<input type="text" id="q" placeholder="Search name, email, organisation, message" value="' + h(params.q || '') + '"></div>' +
        (j.items.length ? '<div class="table-wrap"><table class="list"><thead><tr><th>From</th><th>Type</th><th>About</th><th>Message</th><th>Status</th><th>When</th></tr></thead><tbody>' + j.items.map(function (e) {
          return '<tr class="clickable" data-href="#/enquiries/' + e.id + '"><td><b>' + h(e.name) + '</b><br><span class="muted">' + h(e.organisation) + (e.organisation ? ' · ' : '') + h(e.email) + '</span></td><td class="muted">' + h(e.type) + '</td><td>' + h(e.topic) + (e.product ? '<br><span class="muted">' + h(e.product) + '</span>' : '') + '</td><td class="muted">' + h(e.message.slice(0, 80)) + (e.message.length > 80 ? '…' : '') + '</td><td><span class="pill ' + e.status + '">' + e.status + '</span></td><td class="muted">' + fmtDate(e.created_at) + '</td></tr>';
        }).join('') + '</tbody></table></div>' : '<div class="empty">No enquiries match.</div>');
      shell(html, 'Enquiries', 'Messages from the contact form, product pages and careers page.', '<a class="btn" href="/api/admin/enquiries/export.csv">Download CSV</a>');
      bindRows();
      document.getElementById('q').addEventListener('keydown', function (e) { if (e.key === 'Enter') location.hash = '#/enquiries?status=' + status + '&q=' + encodeURIComponent(e.target.value); });
    });
  }
  function viewEnquiry(id) {
    api('GET', '/enquiries?status=all').then(function (j) {
      var e = j.items.filter(function (x) { return String(x.id) === String(id); })[0];
      if (!e) { toast('Enquiry not found', true); location.hash = '#/enquiries'; return; }
      var html = '<div class="enq"><div class="card"><h3>Message</h3><div class="msg">' + h(e.message) + '</div>' +
        '<div class="kv" style="margin-top:18px"><b>Name</b><span>' + h(e.name) + '</span><b>Organisation</b><span>' + h(e.organisation || '–') + '</span><b>Email</b><span><a href="mailto:' + h(e.email) + '">' + h(e.email) + '</a></span><b>Phone</b><span>' + (e.phone ? '<a href="tel:' + h(e.phone) + '">' + h(e.phone) + '</a>' : '–') + '</span><b>They are</b><span>' + h(e.type || '–') + '</span><b>About</b><span>' + h(e.topic || '–') + '</span><b>Product</b><span>' + h(e.product || '–') + '</span><b>Source</b><span>' + h(e.source) + '</span><b>Received</b><span>' + fmtDate(e.created_at) + '</span></div></div>' +
        '<div><div class="card"><h3>Status</h3><div class="field"><select id="status">' + ['new', 'read', 'replied', 'archived'].map(function (s) { return '<option' + (s === e.status ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></div><div class="field"><label>Internal notes</label><textarea id="notes">' + h(e.notes) + '</textarea></div><button class="btn primary" id="save">Save</button></div>' +
        '<div class="card"><h3>Reply</h3><p><a class="btn" href="mailto:' + h(e.email) + '?subject=' + encodeURIComponent('Re: your enquiry to Marisys') + '">Reply by email</a> ' + (e.phone ? '<a class="btn" target="_blank" rel="noopener" href="https://wa.me/' + h(e.phone.replace(/\D/g, '')) + '">WhatsApp</a>' : '') + '</p><p class="note">Replying opens your own email or WhatsApp. Mark the enquiry as replied once you have.</p></div>' +
        '<button class="btn danger" id="del">Delete enquiry</button></div></div>';
      shell(html, 'Enquiry from ' + e.name, '<a href="#/enquiries">← All enquiries</a>');
      if (e.status === 'new') api('PUT', '/enquiries/' + e.id, { status: 'read' }).then(function () { document.getElementById('status').value = 'read'; });
      document.getElementById('save').addEventListener('click', function () { api('PUT', '/enquiries/' + e.id, { status: document.getElementById('status').value, notes: document.getElementById('notes').value }).then(function () { toast('Saved'); }).catch(function (er) { toast(er.message, true); }); });
      document.getElementById('del').addEventListener('click', function () { if (!confirmDel()) return; api('DELETE', '/enquiries/' + e.id).then(function () { toast('Deleted'); location.hash = '#/enquiries'; }); });
    });
  }

  // ------------------------------------------------------------ demo requests
  var DEMO_STATUS = ['new', 'contacted', 'scheduled', 'done', 'cancelled'];
  function viewDemos() {
    var q = (location.hash.split('?')[1] || ''), params = {}; q.split('&').forEach(function (p) { if (p) params[p.split('=')[0]] = decodeURIComponent(p.split('=')[1] || ''); });
    var status = params.status || 'all';
    api('GET', '/demos?status=' + status + (params.q ? '&q=' + encodeURIComponent(params.q) : '')).then(function (j) {
      var filters = ['all'].concat(DEMO_STATUS).map(function (s) { return '<a class="btn sm' + (s === status ? ' primary' : '') + '" href="#/demos?status=' + s + '">' + s.charAt(0).toUpperCase() + s.slice(1) + '</a>'; }).join('');
      var html = '<div class="filters">' + filters + '<input type="text" id="q" placeholder="Search name, email, organisation, courses" value="' + h(params.q || '') + '"></div>' +
        (j.items.length ? '<div class="table-wrap"><table class="list"><thead><tr><th>From</th><th>Product</th><th>Where</th><th>Seats</th><th>Dates wanted</th><th>Status</th><th>Received</th></tr></thead><tbody>' + j.items.map(function (e) {
          return '<tr class="clickable" data-href="#/demos/' + e.id + '"><td><b>' + h(e.name) + '</b><br><span class="muted">' + h(e.organisation) + (e.organisation ? ' · ' : '') + h(e.org_type) + '</span></td><td>' + h(e.product) + '</td><td>' + (e.mode === 'onsite' ? 'On site' + (e.city ? ', ' + h(e.city) : '') : 'Online') + '</td><td>' + h(e.seats) + '</td><td>' + h(e.date_1) + (e.date_2 ? '<br><span class="muted">or ' + h(e.date_2) + '</span>' : '') + '</td><td><span class="pill ' + e.status + '">' + e.status + '</span></td><td class="muted">' + fmtDate(e.created_at) + '</td></tr>';
        }).join('') + '</tbody></table></div>' : '<div class="empty">No demo requests match.</div>');
      shell(html, 'Demo requests', 'Bookings from the <a href="/demo" target="_blank">demo page</a>. Confirm a date with the client, then mark it scheduled.', '<a class="btn" href="/api/admin/demos/export.csv">Download CSV</a>');
      bindRows();
      document.getElementById('q').addEventListener('keydown', function (e) { if (e.key === 'Enter') location.hash = '#/demos?status=' + status + '&q=' + encodeURIComponent(e.target.value); });
    });
  }
  function viewDemo(id) {
    api('GET', '/demos?status=all').then(function (j) {
      var e = j.items.filter(function (x) { return String(x.id) === String(id); })[0];
      if (!e) { toast('Not found', true); location.hash = '#/demos'; return; }
      var html = '<div class="enq"><div class="card"><h3>Request</h3>' +
        '<div class="kv"><b>Name</b><span>' + h(e.name) + '</span><b>Organisation</b><span>' + h(e.organisation || '–') + '</span><b>They are</b><span>' + h(e.org_type || '–') + '</span><b>Email</b><span><a href="mailto:' + h(e.email) + '">' + h(e.email) + '</a></span><b>Phone</b><span>' + (e.phone ? '<a href="tel:' + h(e.phone) + '">' + h(e.phone) + '</a>' : '–') + '</span><b>Product</b><span>' + h(e.product || '–') + '</span><b>Where</b><span>' + (e.mode === 'onsite' ? 'On site' + (e.city ? ', ' + h(e.city) : '') : 'Online') + '</span><b>Seats</b><span>' + h(e.seats || '–') + '</span><b>Courses</b><span>' + h(e.courses || '–') + '</span><b>Dates wanted</b><span>' + h(e.date_1) + (e.date_2 ? ' or ' + h(e.date_2) : '') + (e.time_slot ? ', ' + h(e.time_slot) : '') + '</span><b>Received</b><span>' + fmtDate(e.created_at) + '</span></div>' +
        (e.message ? '<div class="msg" style="margin-top:18px">' + h(e.message) + '</div>' : '') + '</div>' +
        '<div><div class="card"><h3>Progress</h3><div class="field"><label>Status</label><select id="status">' + DEMO_STATUS.map(function (s) { return '<option' + (s === e.status ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></div><div class="field"><label>Confirmed date and time</label><input type="text" id="sched" value="' + h(e.scheduled_at) + '" placeholder="e.g. 2026-12-20 11:00"></div><div class="field"><label>Internal notes</label><textarea id="notes">' + h(e.notes) + '</textarea></div><button class="btn primary" id="save">Save</button></div>' +
        '<div class="card"><h3>Reply</h3><p><a class="btn" href="mailto:' + h(e.email) + '?subject=' + encodeURIComponent('Your Marisys demonstration' + (e.product ? ': ' + e.product : '')) + '&body=' + encodeURIComponent('Dear ' + e.name + ',\n\nThank you for your request. We can demonstrate ' + (e.product || 'the product') + ' on ' + e.date_1 + (e.time_slot ? ' (' + e.time_slot + ')' : '') + '.\n\n') + '">Reply by email</a> ' + (e.phone ? '<a class="btn" target="_blank" rel="noopener" href="https://wa.me/' + h(e.phone.replace(/\D/g, '')) + '?text=' + encodeURIComponent('Hello ' + e.name + ', this is Marisys about your demo request for ' + (e.product || 'our product') + '.') + '">WhatsApp</a>' : '') + '</p></div>' +
        '<button class="btn danger" id="del">Delete request</button></div></div>';
      shell(html, 'Demo request from ' + e.name, '<a href="#/demos">← All demo requests</a>');
      document.getElementById('save').addEventListener('click', function () { api('PUT', '/demos/' + e.id, { status: document.getElementById('status').value, notes: document.getElementById('notes').value, scheduled_at: document.getElementById('sched').value }).then(function () { toast('Saved'); }).catch(function (er) { toast(er.message, true); }); });
      document.getElementById('del').addEventListener('click', function () { if (!confirmDel()) return; api('DELETE', '/demos/' + e.id).then(function () { toast('Deleted'); location.hash = '#/demos'; }); });
    });
  }

  // ------------------------------------------------------------ backups
  function viewBackups() {
    api('GET', '/backups').then(function (j) {
      var html = '<div class="form-grid"><div>' + (j.items.length ? '<div class="table-wrap"><table class="list"><thead><tr><th>Backup</th><th>Size</th><th>Made</th><th></th></tr></thead><tbody>' + j.items.map(function (b) { return '<tr><td>' + h(b.name) + '</td><td class="muted">' + Math.round(b.size / 1024) + ' KB</td><td class="muted">' + fmtDate(b.created_at) + '</td><td style="text-align:right"><a class="btn sm" href="/api/admin/backups/' + encodeURIComponent(b.name) + '">Download</a></td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="empty">No backups yet.</div>') + '</div>' +
        '<div class="card"><h3>About backups</h3><p>A copy of the database (all content, enquiries, accounts and settings) is made every night and kept for 14 days in <code>' + h(j.dir) + '</code>. Uploaded files live in <code>public/uploads</code>; copy that folder as well when you move the site.</p><p>To restore, stop the server, replace <code>data/marisys.db</code> with a backup file, and start it again.</p><button class="btn primary" id="mk">Make a backup now</button></div></div>';
      shell(html, 'Backups', 'Database copies you can download.');
      document.getElementById('mk').addEventListener('click', function () { api('POST', '/backups').then(function () { toast('Backup made'); viewBackups(); }).catch(function (er) { toast(er.message, true); }); });
    });
  }

  // ------------------------------------------------------------ generic list
  function viewList(res) {
    var cfg = R[res];
    api('GET', '/resources/' + res).then(function (j) {
      var rows = j.items.map(function (it) {
        return '<tr class="clickable" data-href="#/r/' + res + '/' + it.id + '">' + cfg.columns.map(function (c) { return '<td>' + cell(c, it[c.key]) + '</td>'; }).join('') + '<td style="text-align:right"><a class="btn sm" href="#/r/' + res + '/' + it.id + '">Edit</a></td></tr>';
      }).join('');
      var html = j.items.length ? '<div class="table-wrap"><table class="list"><thead><tr>' + cfg.columns.map(function (c) { return '<th>' + h(c.label) + '</th>'; }).join('') + '<th></th></tr></thead><tbody>' + rows + '</tbody></table></div>' : '<div class="empty">Nothing here yet. <a href="#/r/' + res + '/new">Add the first ' + cfg.single.toLowerCase() + '</a>.</div>';
      shell(html, cfg.title, cfg.desc, '<a class="btn primary" href="#/r/' + res + '/new">+ New ' + cfg.single.toLowerCase() + '</a>');
      bindRows();
    });
  }
  function cell(c, v) {
    if (c.type === 'thumb') return v ? '<span class="thumb" style="background-image:url(\'' + h(v) + '\')"></span>' : '<span class="thumb"></span>';
    if (c.type === 'bool') return v ? '<span class="pill on">Yes</span>' : '<span class="pill off">No</span>';
    if (c.type === 'date') return '<span class="muted">' + fmtDate(v) + '</span>';
    if (c.type === 'status') { var m = { available: ['on', 'Available'], coming_soon: ['soon', 'Coming soon'], development: ['dev', 'In development'], draft: ['off', 'Draft'] }[v] || ['read', v]; return '<span class="pill ' + m[0] + '">' + m[1] + '</span>'; }
    return h(String(v == null ? '' : v).slice(0, 70));
  }

  // ------------------------------------------------------------ field rendering
  function iconOptions(sel) { return state.meta.icons.map(function (i) { return '<option' + (i === sel ? ' selected' : '') + '>' + i + '</option>'; }).join(''); }
  function renderField(f, value, path) {
    var id = 'f_' + path.replace(/[^a-z0-9]/gi, '_');
    var lab = '<label for="' + id + '">' + h(f.label) + (f.required ? ' *' : '') + (f.hint ? ' <span class="hint">' + h(f.hint) + '</span>' : '') + '</label>';
    var v = value == null ? '' : value, inner;
    switch (f.type) {
      case 'textarea': inner = '<textarea id="' + id + '" data-path="' + path + '">' + h(v) + '</textarea>'; break;
      case 'markdown': inner = '<div class="md-wrap"><textarea id="' + id + '" class="md" data-path="' + path + '">' + h(v) + '</textarea><div class="md-preview prose" id="' + id + '_pv" hidden></div></div><p class="note">Markdown: <code>## Heading</code>, <code>**bold**</code>, <code>- list item</code>, <code>[link](https://…)</code>, <code>![picture](/uploads/…)</code> · <button type="button" class="btn sm" data-preview="' + id + '">Preview</button></p>'; break;
      case 'password': inner = '<input type="password" id="' + id + '" data-path="' + path + '" data-type="password" autocomplete="new-password" value="">'; break;
      case 'product': inner = '<select id="' + id + '" data-path="' + path + '"><option value="">— none —</option>' + state.meta.products.map(function (p) { return '<option value="' + h(p.name) + '"' + (p.name === v || p.slug === v ? ' selected' : '') + '>' + h(p.name) + '</option>'; }).join('') + '</select>'; break;
      case 'products': inner = '<div class="checks" data-path="' + path + '" data-type="products">' + (state.meta.products.length ? state.meta.products.map(function (p) { return '<label class="chk"><input type="checkbox" value="' + h(p.slug) + '"' + ((Array.isArray(v) ? v : []).indexOf(p.slug) >= 0 ? ' checked' : '') + '> ' + h(p.name) + '</label>'; }).join('') : '<span class="muted">No products yet.</span>') + '</div>'; break;
      case 'number': inner = '<input type="number" id="' + id + '" data-path="' + path + '" value="' + h(v) + '">'; break;
      case 'check': return '<div class="field check"><input type="checkbox" id="' + id + '" data-path="' + path + '" data-type="check"' + (v && v !== '0' ? ' checked' : '') + '><label for="' + id + '">' + h(f.label) + '</label></div>';
      case 'select': {
        var opts = f.options === 'categories' ? [['', '— none —']].concat(state.meta.categories.map(function (c) { return [c.id, c.name]; })) : f.options;
        inner = '<select id="' + id + '" data-path="' + path + '">' + opts.map(function (o) { return '<option value="' + h(o[0]) + '"' + (String(o[0]) === String(v) ? ' selected' : '') + '>' + h(o[1]) + '</option>'; }).join('') + '</select>'; break;
      }
      case 'icon': inner = '<select id="' + id + '" data-path="' + path + '">' + iconOptions(v || 'anchor') + '</select>'; break;
      case 'slug': inner = '<input type="text" id="' + id + '" data-path="' + path + '" data-slug-from="' + (f.from || '') + '" value="' + h(v) + '" placeholder="made from the ' + (f.from || 'name') + ' if left empty">'; break;
      case 'lines': inner = '<textarea id="' + id + '" data-path="' + path + '" data-type="lines">' + h((Array.isArray(v) ? v : []).join('\n')) + '</textarea>'; break;
      case 'rows': inner = '<textarea id="' + id + '" class="md" data-path="' + path + '" data-type="rows">' + h((Array.isArray(v) ? v : []).map(function (r) { return (r || []).join(' | '); }).join('\n')) + '</textarea>'; break;
      case 'image': inner = '<div class="img-field"><div class="prev" id="' + id + '_prev" style="' + (v && !/\.(mp4|webm|pdf)(\?|$)/i.test(v) ? 'background-image:url(\'' + h(v) + '\')' : '') + '">' + (v ? '' : 'no file') + '</div><div class="inp"><input type="text" id="' + id + '" data-path="' + path + '" data-type="image" value="' + h(v) + '" placeholder="/uploads/… or https://…"><div class="btns"><button type="button" class="btn sm" data-pick="' + id + '">Choose from library</button><button type="button" class="btn sm" data-upload="' + id + '">Upload</button></div></div></div>'; break;
      case 'items': return '<div class="field"><label>' + h(f.label) + '</label><div class="items" data-items="' + path + '">' + (Array.isArray(v) ? v : []).map(function (it, i) { return renderItem(f, it, path, i); }).join('') + '</div><button type="button" class="btn sm items-add" data-add="' + path + '">+ Add</button></div>';
      default: inner = '<input type="text" id="' + id + '" data-path="' + path + '" value="' + h(v) + '">';
    }
    return '<div class="field">' + lab + inner + '</div>';
  }
  // Unsaved changes: warn before leaving a form that was edited.
  var dirty = false;
  function markDirty() { dirty = true; }
  function clearDirty() { dirty = false; }
  window.addEventListener('beforeunload', function (e) { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

  function renderItem(f, it, path, i) {
    var p = path + '.' + i;
    return '<div class="item" data-item="' + p + '" draggable="true"><div class="item-bar"><b title="Drag to reorder" style="cursor:grab">⋮⋮ ' + h(f.label.replace(/\s*\(.*$/, '')) + ' ' + (i + 1) + '</b><div class="btns"><button type="button" class="btn sm" data-move="-1" title="Move up">↑</button><button type="button" class="btn sm" data-move="1" title="Move down">↓</button><button type="button" class="btn sm danger" data-remove="1">Remove</button></div></div>' + renderFields(f.fields, it || {}, p) + '</div>';
  }
  function renderFields(fields, obj, prefix) {
    var out = '', i = 0;
    while (i < fields.length) {
      var f = fields[i];
      if (f.section) { out += '<h3 style="margin-top:8px">' + h(f.section) + '</h3>'; i++; continue; }
      if (f.row) {
        var n = f.row, group = [];
        while (i < fields.length && fields[i].row === n && group.length < n) { group.push(fields[i]); i++; }
        out += '<div class="row' + n + '">' + group.map(function (g) { return renderField(g, obj[g.key], prefix ? prefix + '.' + g.key : g.key); }).join('') + '</div>';
        continue;
      }
      out += renderField(f, obj[f.key], prefix ? prefix + '.' + f.key : f.key); i++;
    }
    return out;
  }
  // Read values out of the DOM back into an object, following the schema.
  function collect(fields, root, prefix) {
    var obj = {};
    fields.forEach(function (f) {
      if (f.section) return;
      var path = prefix ? prefix + '.' + f.key : f.key;
      if (f.type === 'items') {
        var box = root.querySelector('[data-items="' + path + '"]'); obj[f.key] = [];
        if (box) Array.prototype.forEach.call(box.children, function (itemEl) { obj[f.key].push(collect(f.fields, itemEl, itemEl.getAttribute('data-item'))); });
        return;
      }
      var el = root.querySelector('[data-path="' + path + '"]'); if (!el) return;
      if (f.type === 'products') { obj[f.key] = Array.prototype.map.call(el.querySelectorAll('input:checked'), function (c) { return c.value; }); return; }
      if (f.type === 'password') { if (el.value) obj[f.key] = el.value; return; }
      if (f.type === 'check') obj[f.key] = el.checked ? 1 : 0;
      else if (f.type === 'lines') obj[f.key] = el.value.split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
      else if (f.type === 'rows') obj[f.key] = el.value.split('\n').filter(function (s) { return s.trim(); }).map(function (s) { return s.split('|').map(function (c) { return c.trim(); }); });
      else if (f.type === 'number') obj[f.key] = el.value === '' ? 0 : Number(el.value);
      else obj[f.key] = el.value;
    });
    return obj;
  }
  // Items: add, remove, move. We collect, change, and re-render just that list.
  function bindDynamic(root, schemaFor) {
    root.addEventListener('click', function (e) {
      var add = e.target.closest('[data-add]'), rm = e.target.closest('[data-remove]'), mv = e.target.closest('[data-move]'), pick = e.target.closest('[data-pick]'), up = e.target.closest('[data-upload]');
      if (add) { var p = add.getAttribute('data-add'), f = schemaFor(p), box = root.querySelector('[data-items="' + p + '"]'), cur = collectList(f, box, p); cur.push({}); rerenderList(f, box, p, cur); }
      if (rm || mv) {
        var itemEl = e.target.closest('.item'), box2 = itemEl.parentElement, p2 = box2.getAttribute('data-items'), f2 = schemaFor(p2), list = collectList(f2, box2, p2), idx = Array.prototype.indexOf.call(box2.children, itemEl);
        if (rm) list.splice(idx, 1);
        else { var to = idx + Number(mv.getAttribute('data-move')); if (to < 0 || to >= list.length) return; var tmp = list[idx]; list[idx] = list[to]; list[to] = tmp; }
        rerenderList(f2, box2, p2, list);
      }
      if (pick) openMediaPicker(function (url) { setImage(pick.getAttribute('data-pick'), url); });
      if (up) uploadForField(up.getAttribute('data-upload'));
      var pv = e.target.closest('[data-preview]');
      if (pv) {
        var ta = document.getElementById(pv.getAttribute('data-preview')), pane = document.getElementById(ta.id + '_pv');
        if (!pane.hidden) { pane.hidden = true; ta.hidden = false; pv.textContent = 'Preview'; return; }
        api('POST', '/preview', { text: ta.value }).then(function (j) { pane.innerHTML = j.html || '<p class="muted">Nothing to show.</p>'; pane.hidden = false; ta.hidden = true; pv.textContent = 'Edit'; });
      }
    });
    // Drag an item by its title bar to reorder it.
    var dragging = null;
    root.addEventListener('dragstart', function (e) { var it = e.target.closest('.item'); if (!it) return; dragging = it; it.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; });
    root.addEventListener('dragend', function () { if (dragging) dragging.classList.remove('dragging'); dragging = null; });
    root.addEventListener('dragover', function (e) {
      var over = e.target.closest('.item'); if (!dragging || !over || over === dragging || over.parentElement !== dragging.parentElement) return;
      e.preventDefault();
      var r = over.getBoundingClientRect(), after = e.clientY > r.top + r.height / 2;
      over.parentElement.insertBefore(dragging, after ? over.nextSibling : over);
    });
    root.addEventListener('drop', function (e) {
      if (!dragging) return; e.preventDefault();
      var box = dragging.parentElement, p = box.getAttribute('data-items'), f = schemaFor(p);
      if (f) rerenderList(f, box, p, collectList(f, box, p));
      markDirty();
    });
    root.addEventListener('input', markDirty);
    root.addEventListener('change', markDirty);
    root.addEventListener('input', function (e) {
      var from = e.target.getAttribute('data-path');
      if (from) { var slugEl = root.querySelector('[data-slug-from="' + from + '"]'); if (slugEl && (!slugEl.value || slugEl.getAttribute('data-auto') === '1')) { slugEl.value = slugify(e.target.value); slugEl.setAttribute('data-auto', '1'); } }
      if (e.target.hasAttribute('data-slug-from') && e.isTrusted) e.target.removeAttribute('data-auto');
      if (e.target.getAttribute('data-type') === 'image') { var pv = document.getElementById(e.target.id + '_prev'); if (pv) { pv.style.backgroundImage = e.target.value && !/\.(mp4|webm|pdf)(\?|$)/i.test(e.target.value) ? 'url(\'' + e.target.value + '\')' : ''; pv.textContent = e.target.value ? '' : 'no file'; } }
    });
    function collectList(f, box, p) { var out = []; Array.prototype.forEach.call(box.children, function (el) { out.push(collect(f.fields, el, el.getAttribute('data-item'))); }); return out; }
    function rerenderList(f, box, p, list) { box.innerHTML = list.map(function (it, i) { return renderItem(f, it, p, i); }).join(''); }
  }
  // Find the schema for a dotted path like "lists.1.items".
  function schemaFinder(fields) {
    return function (path) {
      var parts = path.split('.'), cur = fields, f = null;
      for (var i = 0; i < parts.length; i++) {
        if (/^\d+$/.test(parts[i])) continue;
        f = cur.filter(function (x) { return x.key === parts[i]; })[0];
        if (!f) return null;
        cur = f.fields || [];
      }
      return f;
    };
  }
  function setImage(id, url) { var el = document.getElementById(id); if (!el) return; el.value = url; el.dispatchEvent(new Event('input', { bubbles: true })); }
  // Pick a file; pictures go through a crop step first. cb(url) gets the uploaded address.
  function pickAndUpload(cb) {
    var inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*,video/mp4,video/webm,application/pdf';
    inp.addEventListener('change', function () {
      var file = inp.files[0]; if (!file) return;
      var send = function (blob, name) {
        var fd = new FormData(); fd.append('files', blob, name || file.name);
        toast('Uploading…');
        api('POST', '/media', fd, true).then(function (j) { cb(j.items[0].url); toast('Uploaded'); }).catch(function (er) { toast(er.message, true); });
      };
      if (/^image\/(jpeg|png|webp)$/.test(file.type)) cropImage(file, send); else send(file);
    });
    inp.click();
  }
  function uploadForField(id) { pickAndUpload(function (url) { setImage(id, url); }); }
  // A simple crop and resize step on a canvas: choose a shape, drag the frame, upload.
  function cropImage(file, done) {
    var url = URL.createObjectURL(file), img = new Image();
    img.onload = function () {
      var RATIOS = [['free', 'Free'], ['16:9', 'Wide 16:9'], ['16:10', 'Screenshot 16:10'], ['4:3', '4:3'], ['1:1', 'Square'], ['1200:630', 'Share image']];
      modal('<div class="bar"><h3>Crop ' + h(file.name) + '</h3><div><button class="btn sm" id="cr-skip">Use as is</button> <button class="btn sm" id="cr-close">Cancel</button></div></div>' +
        '<div class="filters">' + RATIOS.map(function (r, i) { return '<button type="button" class="btn sm' + (i === 0 ? ' primary' : '') + '" data-ratio="' + r[0] + '">' + r[1] + '</button>'; }).join('') + '<span class="note">Drag the frame to move it; drag its corner to resize. Pictures are scaled to at most 1920 px.</span></div>' +
        '<div class="crop-stage" id="cr-stage"><canvas id="cr-canvas"></canvas><div class="crop-box" id="cr-box"><i></i></div></div>' +
        '<p style="margin-top:14px"><button class="btn primary" id="cr-ok">Crop and upload</button></p>');
      var stage = document.getElementById('cr-stage'), canvas = document.getElementById('cr-canvas'), box = document.getElementById('cr-box');
      var maxW = Math.min(820, stage.clientWidth || 820), scale = Math.min(1, maxW / img.width, 520 / img.height);
      canvas.width = Math.round(img.width * scale); canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      stage.style.width = canvas.width + 'px'; stage.style.height = canvas.height + 'px';
      var ratio = 0, b = { x: 0, y: 0, w: canvas.width, h: canvas.height };
      function apply() { box.style.left = b.x + 'px'; box.style.top = b.y + 'px'; box.style.width = b.w + 'px'; box.style.height = b.h + 'px'; }
      function fit() {
        if (!ratio) { b = { x: 0, y: 0, w: canvas.width, h: canvas.height }; return apply(); }
        var w = canvas.width, hh = w / ratio; if (hh > canvas.height) { hh = canvas.height; w = hh * ratio; }
        b = { x: (canvas.width - w) / 2, y: (canvas.height - hh) / 2, w: w, h: hh }; apply();
      }
      fit();
      document.querySelectorAll('[data-ratio]').forEach(function (bt) { bt.addEventListener('click', function () { document.querySelectorAll('[data-ratio]').forEach(function (x) { x.classList.remove('primary'); }); bt.classList.add('primary'); var r = bt.getAttribute('data-ratio'); ratio = r === 'free' ? 0 : Number(r.split(':')[0]) / Number(r.split(':')[1]); fit(); }); });
      var drag = null;
      box.addEventListener('pointerdown', function (e) { e.preventDefault(); drag = { mode: e.target.tagName === 'I' ? 'resize' : 'move', sx: e.clientX, sy: e.clientY, b: Object.assign({}, b) }; box.setPointerCapture(e.pointerId); });
      box.addEventListener('pointermove', function (e) {
        if (!drag) return; var dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
        if (drag.mode === 'move') { b.x = Math.max(0, Math.min(canvas.width - b.w, drag.b.x + dx)); b.y = Math.max(0, Math.min(canvas.height - b.h, drag.b.y + dy)); }
        else { var w = Math.max(40, Math.min(canvas.width - b.x, drag.b.w + dx)), hh = ratio ? w / ratio : Math.max(40, Math.min(canvas.height - b.y, drag.b.h + dy)); if (ratio && b.y + hh > canvas.height) { hh = canvas.height - b.y; w = hh * ratio; } b.w = w; b.h = hh; }
        apply();
      });
      box.addEventListener('pointerup', function () { drag = null; });
      document.getElementById('cr-close').addEventListener('click', function () { closeModal(); URL.revokeObjectURL(url); });
      document.getElementById('cr-skip').addEventListener('click', function () { closeModal(); URL.revokeObjectURL(url); done(file); });
      document.getElementById('cr-ok').addEventListener('click', function () {
        var sx = b.x / scale, sy = b.y / scale, sw = b.w / scale, sh = b.h / scale, out = Math.min(1, 1920 / Math.max(sw, sh));
        var c = document.createElement('canvas'); c.width = Math.round(sw * out); c.height = Math.round(sh * out);
        c.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
        var type = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        c.toBlob(function (blob) { closeModal(); URL.revokeObjectURL(url); done(blob, file.name.replace(/\.\w+$/, '') + (type === 'image/png' ? '.png' : '.jpg')); }, type, 0.88);
      });
    };
    img.src = url;
  }
  function openMediaPicker(cb) {
    api('GET', '/media').then(function (j) {
      modal('<div class="bar"><h3>Choose a file</h3><div><button class="btn sm" id="pk-upload">Upload new</button> <button class="btn sm" id="pk-close">Close</button></div></div>' + (j.items.length ? '<div class="media-grid">' + j.items.map(function (m) { return '<div class="media-item" data-url="' + h(m.url) + '"><div class="th" style="' + (m.kind === 'image' ? 'background-image:url(\'' + h(m.url) + '\')' : '') + '">' + (m.kind !== 'image' ? m.kind : '') + '</div><div class="nm">' + h(m.filename) + '</div></div>'; }).join('') + '</div>' : '<div class="empty">The library is empty. Upload a file first.</div>'));
      document.getElementById('pk-close').addEventListener('click', closeModal);
      document.getElementById('pk-upload').addEventListener('click', function () { pickAndUpload(function (url) { closeModal(); cb(url); }); });
      document.querySelectorAll('.media-item').forEach(function (el) { el.addEventListener('click', function () { closeModal(); cb(el.getAttribute('data-url')); }); });
    });
  }

  // ------------------------------------------------------------ generic form
  function viewForm(res, id) {
    var cfg = R[res], isNew = id === 'new';
    (isNew ? Promise.resolve({ item: Object.assign({}, cfg.defaults) }) : api('GET', '/resources/' + res + '/' + id)).then(function (j) {
      var it = j.item;
      var html = '<form id="rform"><div class="form-grid"><div><div class="card">' + renderFields(cfg.fields, it, '') + '</div></div>' +
        '<div class="aside"><div class="card"><h3>Publish</h3>' + renderFields(cfg.aside, it, '') + '<button class="btn primary" type="submit" style="width:100%;justify-content:center">' + (isNew ? 'Create' : 'Save changes') + '</button>' +
        (!isNew && it.slug && { products: '/products/', solutions: '/solutions/', industries: '/industries/', news: '/news/', pages: '/', careers: '/careers/' }[res] ? '<p style="margin:12px 0 0"><a href="' + ({ products: '/products/', solutions: '/solutions/', industries: '/industries/', news: '/news/', pages: '/', careers: '/careers/' }[res]) + h(it.slug) + '" target="_blank">View on the website ↗</a></p>' : '') + '</div>' +
        (!isNew ? '<button class="btn danger" type="button" id="del" style="width:100%;justify-content:center">Delete ' + cfg.single.toLowerCase() + '</button>' : '') + '</div></div></form>';
      shell(html, isNew ? 'New ' + cfg.single.toLowerCase() : (it.name || it.title || it.question || it.email || cfg.single), '<a href="#/r/' + res + '">← ' + cfg.title + '</a>');
      var form = document.getElementById('rform'), allFields = cfg.fields.concat(cfg.aside);
      bindDynamic(form, schemaFinder(allFields));
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var data = collect(allFields, form, '');
        var missing = allFields.filter(function (f) { return f.required && !String(data[f.key] || '').trim(); });
        if (missing.length) return toast('Please fill in: ' + missing.map(function (f) { return f.label; }).join(', '), true);
        if (isNew) { Object.keys(cfg.defaults).forEach(function (k) { if (!(k in data)) data[k] = cfg.defaults[k]; }); }
        var btn = form.querySelector('button[type=submit]'); btn.disabled = true;
        (isNew ? api('POST', '/resources/' + res, data) : api('PUT', '/resources/' + res + '/' + id, data))
          .then(function (r) { toast('Saved'); clearDirty(); if (isNew) location.hash = '#/r/' + res + '/' + r.item.id; else btn.disabled = false; })
          .catch(function (er) { toast(er.message, true); btn.disabled = false; });
      });
      var del = document.getElementById('del');
      if (del) del.addEventListener('click', function () { if (!confirmDel()) return; api('DELETE', '/resources/' + res + '/' + id).then(function () { toast('Deleted'); location.hash = '#/r/' + res; }).catch(function (er) { toast(er.message, true); }); });
    }).catch(function (er) { toast(er.message, true); });
  }

  // ------------------------------------------------------------ blocks
  function viewBlocks() {
    api('GET', '/blocks').then(function (j) {
      var html = '<div class="table-wrap"><table class="list"><thead><tr><th>Section</th><th>Items</th><th>Last edited</th><th></th></tr></thead><tbody>' + j.blocks.map(function (b) { return '<tr class="clickable" data-href="#/blocks/' + b.key + '"><td><b>' + h(b.title) + '</b><br><span class="muted">' + b.key + '</span></td><td>' + b.data.length + '</td><td class="muted">' + fmtDate(b.updated_at) + '</td><td style="text-align:right"><a class="btn sm" href="#/blocks/' + b.key + '">Edit</a></td></tr>'; }).join('') + '</tbody></table></div>';
      shell(html, 'Site sections', 'The fixed lists on the home, solutions, products, about and contact pages. Headlines and contact details are under Settings.');
      bindRows();
    });
  }
  function viewBlock(key) {
    api('GET', '/blocks/' + key).then(function (j) {
      var b = j.block, fields = B[key] || [{ key: 'title', label: 'Title', type: 'text' }, { key: 'text', label: 'Text', type: 'textarea' }];
      var schema = [{ key: 'data', label: b.title, type: 'items', fields: fields }];
      shell('<form id="bform"><div class="card">' + renderFields(schema, { data: b.data }, '') + '</div><button class="btn primary" type="submit">Save changes</button></form>', b.title, '<a href="#/blocks">← Site sections</a>');
      var form = document.getElementById('bform');
      bindDynamic(form, schemaFinder(schema));
      form.addEventListener('submit', function (e) { e.preventDefault(); var data = collect(schema, form, '').data; api('PUT', '/blocks/' + key, { title: b.title, data: data }).then(function () { toast('Saved'); clearDirty(); }).catch(function (er) { toast(er.message, true); }); });
    });
  }

  // ------------------------------------------------------------ media
  function viewMedia() {
    api('GET', '/media').then(function (j) {
      var html = '<div class="drop" id="drop">Drop files here, or <label style="display:inline;color:var(--sea);cursor:pointer">choose files<input type="file" id="files" multiple accept="image/*,video/mp4,video/webm,application/pdf" style="display:none"></label>. Pictures, MP4/WebM video and PDF, up to 60 MB each.</div>' +
        (j.items.length ? '<div class="media-grid">' + j.items.map(function (m) { return '<div class="media-item" data-id="' + m.id + '" data-url="' + h(m.url) + '" data-alt="' + h(m.alt) + '"><div class="th" style="' + (m.kind === 'image' ? 'background-image:url(\'' + h(m.url) + '\')' : '') + '">' + (m.kind !== 'image' ? m.kind.toUpperCase() : '') + '</div><div class="nm" title="' + h(m.filename) + '">' + h(m.filename) + '</div></div>'; }).join('') + '</div>' : '<div class="empty">No files yet.</div>');
      shell(html, 'Media library', 'Pictures, videos and documents used across the site. Click a file for its address.');
      var drop = document.getElementById('drop');
      function send(files) { if (!files.length) return; var fd = new FormData(); Array.prototype.forEach.call(files, function (f) { fd.append('files', f); }); toast('Uploading ' + files.length + ' file(s)…'); api('POST', '/media', fd, true).then(function () { toast('Uploaded'); viewMedia(); }).catch(function (er) { toast(er.message, true); }); }
      document.getElementById('files').addEventListener('change', function (e) { send(e.target.files); });
      ['dragenter', 'dragover'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('over'); }); });
      ['dragleave', 'drop'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('over'); }); });
      drop.addEventListener('drop', function (e) { send(e.dataTransfer.files); });
      document.querySelectorAll('.media-item').forEach(function (el) {
        el.addEventListener('click', function () {
          var url = el.getAttribute('data-url'), id = el.getAttribute('data-id');
          modal('<div class="bar"><h3>' + h(url.split('/').pop()) + '</h3><button class="btn sm" id="m-close">Close</button></div>' + (/\.(jpg|jpeg|png|webp|gif|svg)(\?|$)/i.test(url) ? '<img src="' + h(url) + '" style="max-width:100%;max-height:50vh;border-radius:10px;display:block;margin-bottom:14px">' : '') +
            '<div class="field"><label>Address (copy this into a picture field)</label><input type="text" readonly value="' + h(url) + '" onclick="this.select()"></div><div class="field"><label>Description (alt text)</label><input type="text" id="m-alt" value="' + h(el.getAttribute('data-alt')) + '"></div><button class="btn primary" id="m-save">Save</button> <button class="btn danger" id="m-del">Delete file</button>');
          document.getElementById('m-close').addEventListener('click', closeModal);
          document.getElementById('m-save').addEventListener('click', function () { api('PUT', '/media/' + id, { alt: document.getElementById('m-alt').value }).then(function () { toast('Saved'); closeModal(); viewMedia(); }); });
          document.getElementById('m-del').addEventListener('click', function () { if (!confirmDel('Delete this file? Pages using it will show a blank where it was.')) return; api('DELETE', '/media/' + id).then(function () { toast('Deleted'); closeModal(); viewMedia(); }); });
        });
      });
    });
  }

  // ------------------------------------------------------------ settings
  function viewSettings() {
    api('GET', '/settings').then(function (j) {
      var s = j.settings;
      var html = '<form id="sform">' + SETTINGS.map(function (sec) {
        return '<div class="card"><h3>' + h(sec.section) + '</h3>' + sec.fields.map(function (f) {
          var k = f[0], label = f[1], type = f[2] || 'text', v = s[k] || '';
          if (type === 'toggle') return '<div class="field check"><input type="checkbox" id="s_' + k + '" data-key="' + k + '" data-type="toggle"' + (v === '1' ? ' checked' : '') + '><label for="s_' + k + '">' + h(label) + '</label></div>';
          if (type === 'image') return renderField({ key: k, label: label, type: 'image' }, v, 's.' + k).replace('data-path="s.' + k + '"', 'data-path="s.' + k + '" data-key="' + k + '"');
          if (type === 'textarea') return '<div class="field"><label for="s_' + k + '">' + h(label) + '</label><textarea id="s_' + k + '" data-key="' + k + '">' + h(v) + '</textarea></div>';
          return '<div class="field"><label for="s_' + k + '">' + h(label) + '</label><input type="text" id="s_' + k + '" data-key="' + k + '" value="' + h(v) + '"></div>';
        }).join('') + (sec.notify ? '<p class="note" id="notify-status">Checking what is configured…</p><p><button type="button" class="btn" id="notify-test">Send a test to every channel</button> <span class="note">Save the settings first.</span></p><div id="notify-result"></div>' : '') + '</div>';
      }).join('') + '<button class="btn primary" type="submit">Save settings</button></form>';
      shell(html, 'Settings', 'Site name, hero text, contact details, social links, notifications and which sections are shown.');
      var form = document.getElementById('sform');
      bindDynamic(form, function () { return null; });
      form.addEventListener('submit', function (e) {
        e.preventDefault(); var out = {};
        form.querySelectorAll('[data-key]').forEach(function (el) { out[el.getAttribute('data-key')] = el.getAttribute('data-type') === 'toggle' ? (el.checked ? '1' : '0') : el.value; });
        api('PUT', '/settings', { settings: out }).then(function () { toast('Settings saved'); clearDirty(); }).catch(function (er) { toast(er.message, true); });
      });
      api('GET', '/notify/status').then(function (st) { document.getElementById('notify-status').innerHTML = 'Email (SMTP in .env): <b>' + (st.email ? 'configured' : 'not configured') + '</b> · WhatsApp (tokens in .env): <b>' + (st.whatsapp ? 'configured' : 'not configured') + '</b> · Webhook: <b>' + (s.notify_webhook_url ? 'set' : 'not set') + '</b>'; });
      document.getElementById('notify-test').addEventListener('click', function () {
        var btn = this; btn.disabled = true; btn.textContent = 'Sending…';
        api('POST', '/notify/test').then(function (j) {
          document.getElementById('notify-result').innerHTML = '<ul style="margin:10px 0 0;padding-left:18px">' + j.results.map(function (r) { return '<li><b>' + r.channel + '</b>: ' + (r.ok ? 'sent' : (r.skipped ? 'skipped (' + h(r.reason) + ')' : 'failed: ' + h(r.reason))) + '</li>'; }).join('') + '</ul>';
        }).catch(function (er) { toast(er.message, true); }).then(function () { btn.disabled = false; btn.textContent = 'Send a test to every channel'; });
      });
    });
  }

  // ------------------------------------------------------------ users
  function viewUsers() {
    api('GET', '/users').then(function (j) {
      var html = '<div class="form-grid"><div class="table-wrap"><table class="list"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Last sign-in</th><th></th></tr></thead><tbody>' + j.items.map(function (u) { return '<tr><td><b>' + h(u.name) + '</b></td><td>' + h(u.email) + '</td><td>' + h(u.role) + '</td><td class="muted">' + fmtDate(u.last_login_at) + '</td><td style="text-align:right"><button class="btn sm" data-edit="' + u.id + '">Edit</button> ' + (u.id !== state.user.id ? '<button class="btn sm danger" data-del="' + u.id + '">Remove</button>' : '') + '</td></tr>'; }).join('') + '</tbody></table></div>' +
        '<div class="card"><h3 id="u-title">Add a user</h3><form id="uform"><input type="hidden" name="id"><div class="field"><label>Name</label><input type="text" name="name" required></div><div class="field"><label>Email</label><input type="email" name="email" required></div><div class="field"><label>Password <span class="hint">(leave blank to keep when editing)</span></label><input type="password" name="password" autocomplete="new-password"></div><div class="field"><label>Role</label><select name="role"><option value="admin">Admin</option><option value="editor">Editor</option></select></div><button class="btn primary" type="submit">Save</button> <button class="btn" type="button" id="u-reset">Clear</button></form></div></div>';
      shell(html, 'Users', 'People who can sign in to this admin panel. Use "Edit" on your own account to change your password.');
      var form = document.getElementById('uform');
      function reset() { form.reset(); form.id.value = ''; document.getElementById('u-title').textContent = 'Add a user'; }
      document.getElementById('u-reset').addEventListener('click', reset);
      document.querySelectorAll('[data-edit]').forEach(function (b) { b.addEventListener('click', function () { var u = j.items.filter(function (x) { return String(x.id) === b.getAttribute('data-edit'); })[0]; form.id.value = u.id; form.name.value = u.name; form.email.value = u.email; form.role.value = u.role; form.password.value = ''; document.getElementById('u-title').textContent = 'Edit ' + u.name; form.name.focus(); }); });
      document.querySelectorAll('[data-del]').forEach(function (b) { b.addEventListener('click', function () { if (!confirmDel('Remove this user?')) return; api('DELETE', '/users/' + b.getAttribute('data-del')).then(function () { toast('Removed'); viewUsers(); }).catch(function (er) { toast(er.message, true); }); }); });
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var data = { name: form.name.value, email: form.email.value, role: form.role.value }; if (form.password.value) data.password = form.password.value;
        var id = form.id.value;
        if (!id && !data.password) return toast('A password is needed for a new user.', true);
        (id ? api('PUT', '/users/' + id, data) : api('POST', '/users', data)).then(function () { toast('Saved'); viewUsers(); }).catch(function (er) { toast(er.message, true); });
      });
    });
  }

  // ------------------------------------------------------------ start
  api('GET', '/auth/me').then(function (j) { state.user = j.user; boot(); }).catch(function () { renderLogin(); });
})();
