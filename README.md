# Marisys website

The Marisys marine technology website: a public site, a REST API and an admin panel, in one Node.js app.

- **Public site**: home, solutions (seven areas, each with its own page), industries (six, each with a page), products (filterable, with detailed product pages: gallery, lightbox, video, key facts, courses, highlights, tables, lists, specifications, FAQ), about, careers (with open application), news and insights, contact, privacy and terms, sitemap and robots. Mobile friendly, with scroll animations, animated counters, an animated hero and an optional background video.
- **Demo booking** at `/demo`: online or on-site, seats, courses, two preferred dates. Requests land in the admin panel with their own status flow (new, contacted, scheduled, done).
- **Case studies** at `/case-studies`: one page per installation, shown on the home page and on the product page.
- **Simulator range compared** at `/simulators`: which simulator serves which course and what is available now, in development or planned (edited under Site sections).
- **Client area** at `/portal`: institutes sign in to download manuals, software updates and release notes for the products they own.
- **Admin panel** at `/admin`: dashboard, enquiries and demo requests (status, notes, CSV export), and editors for products, categories, solutions, industries, case studies, site sections, news, pages, FAQ, team, careers, testimonials, clients, client accounts, downloads, media library (upload with crop and automatic resizing), subscribers, settings, users and backups. Markdown preview, drag-to-reorder lists and an unsaved-changes warning.
- **Alerts**: every enquiry and demo request can be sent by email (SMTP), WhatsApp (Cloud API) and to a webhook (Zapier, Make, Slack). Set recipients under Settings → Notifications and test from there.
- **Backups**: a database copy every night, kept 14 days, plus "make a backup now" and download in the admin panel.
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
| Case studies | One page per installation; appear on the home page, the product page and /case-studies |
| Client accounts, Downloads | Logins for the client area and the files each product's owners can download |
| Media library | Upload pictures (with a crop step; large pictures are scaled to 1920 px), MP4/WebM video and PDFs, then use "Choose from library" in any picture field |

Long text fields take Markdown (`## Heading`, `**bold**`, `- list`, `[link](url)`, `![picture](/uploads/...)`).

### Pictures and video

The seed uses the four product screenshots from the design (in `public/uploads/seed/`) and stock photographs linked from Unsplash for solution and industry pages, plus a stock video link for the hero. Those outside links are placeholders: replace them with your own pictures from the media library. If an outside picture cannot load, the page shows a drawn fallback instead of a broken image.

## Alerts for enquiries and demo requests

Everything is always stored in the admin panel. To be told about new ones:

- **Email**: set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` and `SMTP_FROM` in `.env`, then the recipient under Settings → Notifications (or `NOTIFY_EMAIL`).
- **WhatsApp**: create a WhatsApp Business app at developers.facebook.com, put its permanent token and phone number ID in `WHATSAPP_TOKEN` and `WHATSAPP_PHONE_ID`, and set the recipient number in Settings. The recipient must have messaged the business number once, or you use an approved template.
- **Webhook**: paste any URL in Settings. Zapier, Make and Slack incoming webhooks all work; the body is JSON with `kind`, `text` and `record`.

Settings → Notifications has a "Send a test" button that reports each channel.

## Backups and restore

A copy of the database is made nightly (and on start-up if none exists for the day) in `data/backups/`, kept for `BACKUP_KEEP_DAYS` (14). Download one from Admin → Backups or run `npm run backup`. To restore: stop the server, replace `data/marisys.db` with the backup, start again. Uploaded files are in `public/uploads/`; back that folder up too.

## Continuous integration and deploy

`.github/workflows/ci.yml` runs the tests on every push. The deploy job runs on pushes to `main` when the repository variable `DEPLOY_ENABLED` is `true` and the secrets `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_KEY` and `DEPLOY_PATH` are set: it pulls, installs, backs up and restarts the app under pm2 over SSH.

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
