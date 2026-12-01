# Marisys website

The Marisys marine technology website: a public site, a REST API and an admin panel, in one Node.js app.

- **Public site**: home, solutions (seven areas, each with its own page), industries (six, each with a page), products (filterable, with detailed product pages: gallery, lightbox, video, key facts, courses, highlights, tables, lists, specifications, FAQ), about, careers (with open application), news and insights, contact, privacy and terms, sitemap and robots. Mobile friendly, with scroll animations, animated counters, an animated hero and an optional background video.
- **Admin panel** at `/admin`: dashboard, enquiries inbox (status, notes, CSV export), and editors for products, categories, solutions, industries, site sections, news, pages, FAQ, team, careers, testimonials, clients, media library (upload pictures, video, PDF), subscribers, settings and users.
- **Backend**: Express, SQLite (one file, no database server), EJS templates, JWT login cookie, rate limiting, honeypot spam check, optional email notification for enquiries.

## Run it

```bash
npm install
cp .env.example .env     # then edit JWT_SECRET and the admin password
npm start
```

Needs Node.js 22.13 or newer. Open http://localhost:3000 for the site and http://localhost:3000/admin for the admin panel.

The first start creates the database (`data/marisys.db`), seeds the starting content and creates the admin user from `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env` (default `admin@marisys.com` / `Marisys@2026`). **Change the password after the first login** (Admin → Users → Edit).

Other commands:

```bash
npm run dev          # restart on file changes
npm test             # smoke tests on a temporary database
npm run seed:reset   # put the starting content back (keeps users, enquiries and media)
```

## Editing the site

Almost all text and pictures come from the admin panel:

| Where | What |
|---|---|
| Settings | Site name, hero headline and lead, hero video, contact details, WhatsApp, social links, which sections are shown |
| Site sections | The fixed lists: strip under the hero, numbers, why Marisys, standards, process, technology, ways to work, values, mission, story, buying steps, what comes as standard, contact next steps |
| Products | Every product page section. Only real products belong here; use the status **Draft** to hide one and **Coming soon** or **In development** for announced ones |
| Solutions, Industries | The seven solution areas and six industries, with their detail pages |
| News, Pages, FAQ, Team, Careers, Testimonials, Clients | As named. Team, testimonials and clients only appear when they have entries |
| Media library | Upload pictures, MP4/WebM video and PDFs, then paste the address into any picture field (or use "Choose from library") |

Long text fields take Markdown (`## Heading`, `**bold**`, `- list`, `[link](url)`, `![picture](/uploads/...)`).

### Pictures and video

The seed uses the four product screenshots from the design (in `public/uploads/seed/`) and stock photographs linked from Unsplash for solution and industry pages, plus a stock video link for the hero. Those outside links are placeholders: replace them with your own pictures from the media library. If an outside picture cannot load, the page shows a drawn fallback instead of a broken image.

## Email notifications

Enquiries are always stored in the admin panel. To also receive an email for each one, set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` and `NOTIFY_EMAIL` in `.env`.

## Deploying

Any host that runs Node 22.13 or newer works (the app uses the SQLite module built into Node, so nothing needs compiling). Set `NODE_ENV=production`, a long random `JWT_SECRET`, `SITE_URL` (used in the sitemap and links) and keep the `data/` and `public/uploads/` folders on persistent storage: they hold the database and uploaded files.

With Docker:

```bash
docker build -t marisys-site .
docker run -p 3000:3000 -e JWT_SECRET=change-me -e ADMIN_PASSWORD=change-me -v marisys-data:/app/data -v marisys-uploads:/app/public/uploads marisys-site
```

Put it behind HTTPS (for example Nginx or Caddy as a reverse proxy, or a platform such as Render, Railway or Fly). The login cookie is marked secure in production, so the admin panel needs HTTPS.

## Layout of the code

```
server/
  index.js          app set-up, security headers, routes
  db.js             SQLite schema and helpers
  seed.js           starting content
  routes/public.js  the website pages and the public form endpoints
  routes/api.js     the admin API (login, CRUD, media, settings, users)
  lib/              icons, markdown, mailer, auth
  views/            EJS templates (partials/ and pages/)
public/
  css/site.css      the site stylesheet (the design's CSS plus additions)
  js/site.js        menu, scroll animations, counters, gallery, forms
  admin/            the admin panel (index.html, admin.css, admin.js)
  uploads/          uploaded files (seed/ holds the product screenshots)
test/               smoke tests
```
