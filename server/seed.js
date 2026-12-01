// Seeds the database with the site's starting content. Safe to run more than once:
// it only fills tables that are empty, unless run with --reset.
require('dotenv').config();
const bcrypt = require('bcryptjs');
const { db, setSetting, setBlock, serialiseRow } = require('./db');

const RESET = process.argv.includes('--reset');

const SEED_IMG = {
  display: '/uploads/seed/display.jpg',
  arpa: '/uploads/seed/arpa.jpg',
  exercise: '/uploads/seed/exercise.jpg',
  station: '/uploads/seed/station.jpg',
};

// Stock photographs (Unsplash). Each is only a URL: change any of them in Admin → Media / the record.
const STOCK = {
  ship: 'https://images.unsplash.com/photo-1494412574643-ff11b0a4bdfc?auto=format&fit=crop&w=1600&q=80',
  port: 'https://images.unsplash.com/photo-1578575437130-527eed3abbec?auto=format&fit=crop&w=1600&q=80',
  ocean: 'https://images.unsplash.com/photo-1505142468610-359e7d316be0?auto=format&fit=crop&w=1600&q=80',
  classroom: 'https://images.unsplash.com/photo-1524178232363-1fb2b075b655?auto=format&fit=crop&w=1600&q=80',
  dashboard: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=1600&q=80',
  harbour: 'https://images.unsplash.com/photo-1559827260-dc66d52bef19?auto=format&fit=crop&w=1600&q=80',
  waves: 'https://images.unsplash.com/photo-1500375592092-40eb2168fd21?auto=format&fit=crop&w=1600&q=80',
  engineering: 'https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?auto=format&fit=crop&w=1600&q=80',
  containers: 'https://images.unsplash.com/photo-1494412651409-8963ce7935a7?auto=format&fit=crop&w=1600&q=80',
  night: 'https://images.unsplash.com/photo-1520443240718-fce21901db79?auto=format&fit=crop&w=1600&q=80',
};

function count(table) { return db.prepare(`SELECT COUNT(*) c FROM ${table}`).get().c; }
function insert(table, row) {
  const r = serialiseRow(table, row);
  const keys = Object.keys(r);
  db.prepare(`INSERT INTO ${table} (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})`).run(...keys.map(k => r[k]));
}

if (RESET) {
  for (const t of ['products', 'product_categories', 'solutions', 'industries', 'pages', 'faqs', 'news', 'team', 'careers', 'testimonials', 'clients', 'blocks', 'settings']) {
    db.prepare(`DELETE FROM ${t}`).run();
  }
  console.log('Content tables cleared (users, enquiries and media were kept).');
}

// ------------------------------------------------------------------ admin user
if (count('users') === 0) {
  const email = process.env.ADMIN_EMAIL || 'admin@marisys.com';
  const password = process.env.ADMIN_PASSWORD || 'Marisys@2026';
  db.prepare('INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)')
    .run(process.env.ADMIN_NAME || 'Administrator', email.toLowerCase(), bcrypt.hashSync(password, 10), 'admin');
  console.log(`Admin user created: ${email} (password from ADMIN_PASSWORD, or the default). Change it after the first login.`);
}

// ------------------------------------------------------------------ settings
{
  // Settings: any key that is missing is added (so new keys reach existing databases).
  const existing = new Set(db.prepare('SELECT key FROM settings').all().map(r => r.key));
  const s = {
    site_name: 'Marisys',
    site_tagline: 'Marine Technology',
    site_description: 'Marisys designs simulators, software and systems for the maritime world: training institutes, shipping companies, ports and marine businesses.',
    hero_kicker: 'Marine technology',
    hero_title: 'Technology for *safer, smarter* seafaring.',
    hero_lead: 'Marisys designs simulators, software and systems for the maritime world: for the institutes that train seafarers, the companies that run ships, the ports that move cargo, and the businesses that serve them.',
    hero_video_url: 'https://videos.pexels.com/video-files/1918465/1918465-hd_1920_1080_24fps.mp4',
    hero_video_poster: STOCK.ocean,
    contact_email: 'hello@marisys.com',
    contact_phone: '+91 00000 00000',
    contact_whatsapp: '910000000000',
    contact_address: 'Your office address, City, India',
    contact_hours: 'Monday to Saturday, 9:30 to 18:00 IST',
    contact_map_url: '',
    reply_time: 'two working days',
    social_linkedin: '',
    social_youtube: '',
    social_facebook: '',
    social_instagram: '',
    social_x: '',
    footer_note: 'Simulators, software and systems for the maritime world. Designed, built and supported in India.',
    seo_title_suffix: ' · Marisys',
    analytics_id: '',
    show_news: '1',
    show_team: '1',
    show_testimonials: '1',
    show_clients: '1',
    newsletter_enabled: '1',
    show_case_studies: '1',
    notify_email: '',
    notify_whatsapp_to: '',
    notify_webhook_url: '',
    og_image: '',
    google_site_verification: '',
    portal_enabled: '1',
    portal_intro: 'Manuals, software updates and release notes for the Marisys products your organisation owns. Sign in with the account we gave you.',
    demo_intro: 'See a Marisys product working on your own PCs or online. Tell us when suits you and we will confirm within two working days.',
  };
  for (const [k, v] of Object.entries(s)) if (!existing.has(k)) setSetting(k, v);
}

// ------------------------------------------------------------------ content blocks
{
  // Blocks: any block that is missing is added.
  const have = new Set(db.prepare('SELECT key FROM blocks').all().map(r => r.key));
  const setBlockIfMissing = (k, t, d) => { if (!have.has(k)) setBlock(k, t, d); };
  setBlockIfMissing('glance', 'Home: the strip under the hero', [
    { icon: 'shield', title: 'Standards first', text: 'Designed around IMO, STCW and IEC requirements.' },
    { icon: 'monitor', title: 'Everyday hardware', text: 'Software that runs on the PCs you already have.' },
    { icon: 'check', title: 'Tested in depth', text: 'Automated tests on every release of our software.' },
    { icon: 'pin', title: 'Made in India', text: 'Designed, built and supported in India.' },
  ]);
  setBlockIfMissing('stats', 'Home: numbers', [
    { value: '39', suffix: '', label: 'Marked exercises in RA-301X' },
    { value: '80', suffix: '+', label: 'Targets tracked at once' },
    { value: '8', suffix: '', label: 'Standards we design to' },
    { value: '100', suffix: '%', label: 'Designed and built in India' },
  ]);
  setBlockIfMissing('why', 'Home: why Marisys', [
    { icon: 'book', title: 'Built from the course or the operation', text: 'We start from what people must learn or do, and design the technology to fit it, not the other way round.' },
    { icon: 'shield', title: 'Grounded in the standards', text: 'IMO resolutions, the STCW Code and IEC standards shape what we build and how we check it.' },
    { icon: 'check', title: 'Checked, not guessed', text: 'Calculations are tested against worked examples and published data before anything reaches you.' },
    { icon: 'monitor', title: 'Simple to run', text: 'Software that installs quickly, runs on standard PCs and works on your own network.' },
    { icon: 'doc', title: 'Properly documented', text: 'Full manuals for the people who use, teach with and look after what we deliver.' },
    { icon: 'refresh', title: 'Support that lasts', text: 'We install, train your people and stay with you, with updates as standards and needs change.' },
  ]);
  setBlockIfMissing('standards', 'Home: standards and frameworks', [
    { title: 'STCW Convention and Code', text: 'Training, certification and watchkeeping' },
    { title: 'IMO Model Courses', text: 'Course structure and outcomes' },
    { title: 'COLREGs', text: 'Preventing collisions at sea' },
    { title: 'SOLAS Chapter V', text: 'Safety of navigation' },
    { title: 'IMO MSC.192(79)', text: 'Radar equipment performance' },
    { title: 'IMO A.823(19)', text: 'Automatic radar plotting aids' },
    { title: 'IEC 62388', text: 'Shipborne radar testing' },
    { title: 'IEC 62288', text: 'Presentation on navigation displays' },
    { title: 'ISM Code', text: 'Safe management of ships' },
    { title: 'IMO e-Navigation', text: 'Data and display harmonisation' },
  ]);
  setBlockIfMissing('process', 'Home: how we work', [
    { title: 'Understand', text: 'We learn your work first: the course, the vessel or the operation, the people involved and the rules that apply.' },
    { title: 'Design', text: 'We agree in writing what will be built, how it will be checked and when, and what it will cost.' },
    { title: 'Build and test', text: 'We build in stages you can see and try, and test each stage against what was agreed.' },
    { title: 'Deliver and support', text: 'We install, hand over with training and documentation, and stay with you after.' },
  ]);
  setBlockIfMissing('tech', 'Solutions: how we build', [
    { icon: 'globe', title: 'Web technology', text: 'Modern browser-based software that runs on any up-to-date PC, with nothing to install on each machine.' },
    { icon: 'offline', title: 'Works offline', text: 'Systems that keep working on a local network or on board, without depending on an internet connection.' },
    { icon: 'db', title: 'Safe records', text: 'Records kept in more than one place, with backups and exports, so nothing is lost when a PC fails.' },
    { icon: 'chart', title: 'Simulation engines', text: 'Ship motion, radar and sensor models built from published data and tested against it.' },
    { icon: 'check', title: 'Automated testing', text: 'Hundreds of automated checks run on each release, from calculations to the screens.' },
    { icon: 'doc', title: 'Documentation', text: 'Manuals written for each kind of user, kept up to date with the software.' },
  ]);
  setBlockIfMissing('engage', 'Solutions: ways to work with us', [
    { label: 'Products', title: 'Ready to use', text: 'Our own products, ready to install and use, with set-up and training included.', points: ['Fixed scope and price', 'Quick to start', 'Updates included'], link: '/products', link_text: 'See products', highlight: false },
    { label: 'Custom projects', title: 'Built for you', text: 'A system designed and built around your organisation, from requirements to handover.', points: ['Agreed scope and stages', 'You see progress as it is built', 'Full documentation'], link: '/contact?topic=A+custom+project', link_text: 'Discuss a project', highlight: true },
    { label: 'Partnership', title: 'Long term', text: 'Ongoing support and development, as your courses, fleet or operation grow.', points: ['Support when you need it', 'Improvements over time', 'One team that knows your system'], link: '/contact', link_text: 'Talk to us', highlight: false },
  ]);
  setBlockIfMissing('values', 'About: what we value', [
    { title: 'Built around real work', text: 'We design from the course, the vessel or the operation, not from a list of features.' },
    { title: 'Checked, not guessed', text: 'We test what we build against published standards, data and worked examples.' },
    { title: 'Honest about limits', text: 'We say clearly what our products do and do not do, so you can rely on them.' },
    { title: 'Simple to use', text: 'Clear screens and plain language, for people who have other work to do.' },
    { title: 'Documented in full', text: 'Every product comes with manuals written for the people who use it.' },
    { title: 'Here after delivery', text: 'We install, train and support what we deliver, and improve it with you.' },
  ]);
  setBlockIfMissing('mission', 'About: mission and vision', [
    { icon: 'target', title: 'Our mission', text: 'To make the training and the tools of the maritime industry better, so that seafarers are better prepared and ships are run more safely.' },
    { icon: 'eye', title: 'Our vision', text: 'Marine technology designed and built in India, used by institutes, shipping companies and ports at home and abroad.' },
  ]);
  setBlockIfMissing('story', 'About: our story', [
    { text: 'Much of the technology used in maritime training and operations is expensive, closed and hard to adapt. Institutes wait years to upgrade, and companies make do with tools that were never designed for the way they work.' },
    { text: 'Marisys was started to change that. We combine maritime knowledge with modern software engineering to build systems that are accurate, practical to run and made to fit the people who use them: simulators for the training room, software for the office and the fleet, and systems for the port.' },
    { text: 'Our first product, the ClosePoint RA-301X radar and ARPA simulator, shows how we work: built around the course it serves, checked against the standards and textbooks, used on real courses alongside working instructors, and documented in full for the people who use it, teach with it and look after it.' },
  ]);
  setBlockIfMissing('buying', 'Products: from first look to first use', [
    { title: 'Demonstration', text: 'See the product working, online or at your premises.' },
    { title: 'Proposal', text: 'A written quote for your number of stations and needs.' },
    { title: 'Installation', text: 'We set it up on your computers and network.' },
    { title: 'Training', text: 'Your people learn to use and look after it.' },
    { title: 'Support', text: 'Help and updates once it is in use.' },
  ]);
  setBlockIfMissing('standard_included', 'Products: what comes as standard', [
    { icon: 'tool', title: 'Installation', text: 'Set up on your own computers and network by our team.' },
    { icon: 'user', title: 'Training', text: 'Hands-on familiarisation for the people who will use it.' },
    { icon: 'doc', title: 'Manuals', text: 'Full documentation for users, instructors and administrators.' },
    { icon: 'refresh', title: 'Updates and support', text: 'Improvements and help when you need it.' },
  ]);
  setBlockIfMissing('next_steps', 'Contact: what happens next', [
    { title: 'We read your message', text: 'and reply within two working days.' },
    { title: 'We arrange a call', text: 'to understand what you need.' },
    { title: 'We send a proposal', text: 'or arrange a demonstration.' },
  ]);
  setBlockIfMissing('simulator_range', 'Simulators: the range compared', [
    { name: 'ClosePoint RA-301X', type: 'Radar and ARPA', courses: 'Radar observer (ROC); Radar navigation, operational and management level', imo: 'IMO Model Courses 1.07 and 1.08', covers: ['Radar set-up and controls', 'ARPA acquisition, vectors, CPA and TCPA', 'Trial manoeuvre', 'Manual plotting', 'Parallel indexing and radar navigation', 'Collision avoidance in restricted visibility'], stations: 'Instructor station plus any number of trainee PCs', status: 'available', link: '/products/ra-301x' },
    { name: 'ECDIS trainer', type: 'ECDIS', courses: 'ECDIS generic; type-specific familiarisation', imo: 'IMO Model Course 1.27', covers: ['Chart handling and updates', 'Route planning and monitoring', 'Safety settings and alarms', 'Sensors and their failures', 'Voyage recording'], stations: 'Instructor station plus trainee PCs', status: 'development', link: '' },
    { name: 'Bridge and ship handling', type: 'Bridge', courses: 'Bridge team and resource management; ship handling', imo: 'IMO Model Courses 1.22 and 1.39', covers: ['Full bridge with radar, ECDIS and conning', 'Ship handling in ports and channels', 'Bridge team exercises', 'Emergency and blackout scenarios'], stations: 'Bridge room with projection; part-task PCs', status: 'development', link: '' },
    { name: 'GMDSS trainer', type: 'Communications', courses: 'GMDSS general and restricted operator', imo: 'IMO Model Courses 1.25 and 1.26', covers: ['DSC on VHF, MF and HF', 'Distress, urgency and safety traffic', 'Inmarsat and NAVTEX', 'EPIRB and SART procedures'], stations: 'Instructor station plus trainee PCs', status: 'planned', link: '' },
    { name: 'Engine room', type: 'Engineering', courses: 'Engine room resource management; machinery operation', imo: 'IMO Model Course 2.07', covers: ['Main engine and auxiliaries', 'Alarms and fault finding', 'Start-up, manoeuvring and shutdown', 'Team exercises'], stations: 'Instructor station plus trainee PCs', status: 'planned', link: '' },
  ]);
}

// ------------------------------------------------------------------ categories and products
if (count('product_categories') === 0) {
  insert('product_categories', { slug: 'simulators', name: 'Simulators', description: 'Training simulators for maritime institutes and training departments.', sort: 1 });
  insert('product_categories', { slug: 'software', name: 'Software', description: 'Applications for institutes, fleets, ports and marine businesses.', sort: 2 });
  insert('product_categories', { slug: 'hardware', name: 'Hardware', description: 'Consoles, controls and classroom equipment.', sort: 3 });
}

if (count('products') === 0) {
  const cat = db.prepare("SELECT id FROM product_categories WHERE slug = 'simulators'").get().id;
  insert('products', {
    slug: 'ra-301x',
    name: 'ClosePoint RA-301X',
    model_code: 'RA-301X',
    category_id: cat,
    tagline: 'Radar observer (ROC) and ARPA simulator',
    summary: 'Radar observer (ROC) and ARPA simulator for maritime training institutes: trainee displays, an instructor station and 39 marked exercises.',
    description: `A radar and ARPA trainer for the classroom. Each trainee has a full radar display with ARPA and AIS; the instructor runs, watches and assesses the class from one station. It runs in a web browser on the classroom's own PCs.

The exercises follow the order of a radar course, from switching on and setting up the radar to collision avoidance in restricted visibility. Every exercise is briefed, timed where it should be, and marked against tolerances the institute sets.`,
    status: 'available',
    featured: 1,
    sort: 1,
    hero_image: SEED_IMG.display,
    images: [
      { url: SEED_IMG.display, caption: "The trainee's radar display" },
      { url: SEED_IMG.arpa, caption: 'The ARPA trial manoeuvre' },
      { url: SEED_IMG.exercise, caption: 'An exercise with its briefing and marking' },
      { url: SEED_IMG.station, caption: 'The instructor station' },
    ],
    video_url: '',
    brochure_url: '',
    key_facts: [
      { value: '39', label: 'Marked exercises' },
      { value: '40 + 40', label: 'Tracked and AIS targets' },
      { value: '7', label: 'Own-ship models' },
      { value: '4', label: 'Real Indian port areas' },
    ],
    courses_title: 'Built for radar and ARPA courses',
    courses_intro: 'The exercises follow the order of a radar course, from switching on and setting up the radar to collision avoidance in restricted visibility.',
    courses: [
      { title: 'Radar observer (ROC)', text: 'Radar principles, setting up the picture, manual plotting, position fixing and collision avoidance by radar.', tag: '6 ROC exercises' },
      { title: 'Radar navigation, operational level', text: 'Acquisition and tracking, vectors, CPA and TCPA, trial manoeuvres, and the errors and limits of the ARPA.', tag: 'IMO Model Course 1.07' },
      { title: 'Radar navigation, management level', text: 'Assessing complex traffic, restricted visibility, radar navigation and decisions under pressure.', tag: 'IMO Model Course 1.08' },
    ],
    highlights: [
      { icon: 'radar', title: 'Radar display', text: 'Every control of a ship\'s radar, with a picture that behaves like the real one.', points: ['X and S band, three pulse lengths', 'Range scales 0.25 to 96 NM', 'Gain, sea, rain, tuning, brilliance', 'EBL, VRM, parallel index lines, trails'] },
      { icon: 'target', title: 'ARPA and AIS', text: 'Acquire, track and assess targets with the symbols of the international standards.', points: ['Manual and automatic acquisition', 'Guard and exclusion zones', 'CPA and TCPA limits and alarms', 'Trial manoeuvre with a delay'] },
      { icon: 'sun', title: 'A real-looking picture', text: 'The radar shows more than ships, as at sea.', points: ['Sea and rain clutter', 'Land shadows and blind sectors', 'False and second-trace echoes', 'SART and racon responses'] },
      { icon: 'monitor', title: 'Instructor station', text: 'One station to run the whole class.', points: ['Live view of every display', 'Send faults to any display', 'Change weather and visibility', 'Run examinations'] },
      { icon: 'chart', title: 'Assessment and debrief', text: 'Every exercise recorded, with the assessor in charge.', points: ['Full replay of each exercise', 'Marked against your tolerances', 'Guided debrief with key moments', 'Progress of each trainee'] },
      { icon: 'robot', title: 'Robot student', text: 'Demonstrates any exercise on the projector.', points: ['Five levels of skill', 'Explains each step and the rule', 'Stops at each reason to teach', 'Makes and loses marks for mistakes'] },
    ],
    tables: [
      {
        title: '39 exercises, each briefed and marked',
        kicker: 'Exercise library',
        intro: 'Every exercise has a briefing, tasks and questions, and tells the trainee before it starts how the work will be judged.',
        columns: ['Group', 'Exercises', 'What they cover'],
        rows: [
          ['ARPA', '11', 'Setting up and acquisition, vectors, past positions, guard zones, CPA and TCPA limits, trial manoeuvre, stabilisation, sensor errors, restricted visibility, a timed test, a ship that keeps coming'],
          ['Radar navigation', '12', 'Parallel indexing, search and rescue, switching on and setting up, radar fixes, anchoring, routes, traffic separation, man overboard, safe speed, tidal streams'],
          ['Manual plotting', '10', 'Plotting by hand with the ARPA off: CPA, TCPA, true course and speed, aspect, and the effect of an alteration'],
          ['ROC', '6', 'The radar observer course: plotting relative motion, fixing by ranges and bearings, set and drift, clearing ranges, blind pilotage through a channel, collision avoidance in heavy traffic'],
        ],
      },
    ],
    lists: [
      { title: 'Own-ship models', items: [
        { name: 'Container ship, 230 m', note: 'Model tests of a benchmark hull' },
        { name: 'VLCC, loaded, 350 m', note: 'A published sample ship' },
        { name: 'Training ship, 105 m', note: 'Sea-trial turning circle' },
        { name: 'Ro-Ro passenger ferry, 112 m', note: 'A real manoeuvring booklet' },
        { name: 'Bulk carrier, loaded, 225 m', note: 'Typical of her type' },
        { name: 'Product tanker, 180 m', note: 'Typical of her type' },
        { name: 'Coaster, 90 m', note: 'Typical of her type' },
      ], note: '' },
      { title: 'Real port areas', items: [
        { name: 'Approaches to Mumbai', note: 'Coastline and land heights' },
        { name: 'Mormugao, Goa', note: 'Coastline and land heights' },
        { name: 'Approaches to Kochi', note: 'Coastline and land heights' },
        { name: 'Gulf of Kutch: Kandla and Mundra', note: 'Coastline and land heights' },
      ], note: 'Each area has depths, sea marks and tidal diamonds written for training, and is used by its own exercises.' },
    ],
    specs: [
      { name: 'Runs on', value: 'Windows PCs, in Google Chrome or Microsoft Edge' },
      { name: 'Classroom', value: 'One PC as the classroom server; no internet connection needed' },
      { name: 'Screens', value: '1366 × 768 and larger; an optional second screen for the ship controls' },
      { name: 'Radar', value: 'X and S band; 0.25 to 96 NM; three pulse lengths' },
      { name: 'ARPA and AIS', value: '40 tracked targets, 40 activated AIS targets' },
      { name: 'Exercises', value: '33 radar and ARPA, 6 ROC, examinations' },
      { name: 'Scenarios', value: '12 built in, a scenario editor for your own' },
      { name: 'Own ship', value: '7 ship models and an exercise ship' },
      { name: 'Designed with reference to', value: 'IMO MSC.192(79) and A.823(19), IEC 62388, IEC 62288, the COLREGs' },
      { name: 'Intended use', value: 'Classroom training. Not navigational equipment' },
    ],
    included: [
      { title: 'The simulator', text: 'Trainee displays, instructor station and classroom server' },
      { title: 'The manual, 181 pages', text: 'Operating, teaching and study, with radar and ARPA theory' },
      { title: 'Exercise and marking sheets', text: 'Printed from the instructor station' },
      { title: 'Set-up and familiarisation', text: 'At your institute, before the first course' },
    ],
    faqs: [
      { q: 'How many trainee displays can one classroom have?', a: 'Each display is an ordinary PC on the classroom network, and the instructor station watches all of them. Tell us your classroom size and we will advise on the set-up.' },
      { q: 'Does it need the internet?', a: 'No. One PC runs the classroom server and the other PCs connect to it over your own network.' },
      { q: 'Can we set our own pass marks and tolerances?', a: 'Yes. The institute sets the tolerances, points and pass mark at the instructor station, and every display uses them.' },
      { q: 'Can we make our own scenarios?', a: 'Yes. The instructor station has a scenario editor, and scenarios can also be written as files for more detailed situations.' },
      { q: 'What records does it keep?', a: "Every finished exercise is kept with its result, the trainee's answers and a replay of the radar picture. Records can be backed up and exported." },
    ],
    meta_title: 'ClosePoint RA-301X radar and ARPA simulator',
    meta_description: 'A radar observer (ROC) and ARPA simulator for maritime training institutes: trainee displays, an instructor station and 39 marked exercises, running in a browser on everyday PCs.',
  });
}

// ------------------------------------------------------------------ solutions
if (count('solutions') === 0) {
  const sols = [
    {
      slug: 'simulation-and-training', name: 'Simulation and training', icon: 'simulator', image: SEED_IMG.display, sort: 1,
      lead: 'For maritime training institutes and training departments.',
      summary: 'Simulators and training systems for maritime institutes, built around the courses they teach.',
      intro: 'Simulators let trainees practise what they will do on board, in situations that would be unsafe or impossible to set up at sea. We build simulators that work the way a real instrument does, and give the instructor everything needed to run, watch and assess a class.',
      body: `### A range built course by course

Our simulator range starts from the courses institutes actually run. The first member of the range, the ClosePoint RA-301X radar and ARPA simulator, is in use today. Further simulators in the range are designed on the same platform: a browser-based trainee display, one instructor station for the whole classroom, an exercise library written for the syllabus, and recorded, marked assessment.

### The same platform for every simulator

Every Marisys simulator shares a classroom server, instructor tools, scenario editor, ship and sensor models, and a records system. That means one set of PCs, one network and one way of working for instructors, whichever course is being taught.

### What an institute gets

More practice time per trainee, consistent and recorded assessment, situations an instructor can choose and repeat, and manuals for operating, teaching and study.`,
      bullets: ['Navigation and bridge simulators', 'Radar, ARPA and AIS trainers', 'Instructor stations and classroom networks', 'Exercise libraries with briefings and marking', 'Records, replay, assessment and debrief', 'Manuals for operating, teaching and study'],
      typical_work: ['A simulator for a new STCW course', 'Upgrading an older trainer', 'Exercises written for your syllabus'],
      benefits: ['More practice time per trainee', 'Consistent, recorded assessment', 'Situations you choose and repeat'],
      modules: [
        { title: 'Radar and ARPA', text: 'ROC and ARPA courses: IMO Model Courses 1.07 and 1.08.', status: 'Available now: ClosePoint RA-301X' },
        { title: 'ECDIS', text: 'Chart handling, route planning and monitoring, alarms and sensors.', status: 'In development' },
        { title: 'Bridge and ship handling', text: 'Full-mission and part-task bridge training on the same platform.', status: 'In development' },
        { title: 'GMDSS and communications', text: 'Radio procedures and distress, urgency and safety traffic.', status: 'Planned' },
        { title: 'Engine room', text: 'Machinery operation, alarms and fault finding.', status: 'Planned' },
      ],
    },
    {
      slug: 'training-institute-software', name: 'Training institute software', icon: 'school', image: STOCK.classroom, sort: 2,
      lead: 'For institutes, academies and in-house training departments.',
      summary: 'Admissions, batches, certificates and records for maritime training institutes, in one system.',
      intro: 'A training institute runs on records: admissions, batches, attendance, assessments, certificates, payments and the files an audit will ask for. We build institute management software that keeps all of it in one place, so staff spend less time re-typing and more time teaching.',
      body: `### From enquiry to certificate

Candidates are captured from the first enquiry, booked onto batches, checked for prerequisites, marked present, assessed and certified, with every step recorded. Certificates are numbered, printed and verifiable.

### Built for maritime compliance

Course approvals, instructor qualifications, batch sizes and records retention follow the rules an institute works under. Reports are designed for the inspections and audits institutes actually face.

### Connected to the simulators

Results from Marisys simulators flow straight into the trainee's record, so assessment, attendance and certification are one story rather than three spreadsheets.`,
      bullets: ['Admissions, batches and course management', 'Attendance, assessment and results', 'Certificate printing and verification', 'Payments, accounts and reports', 'Instructor and approval records', 'Candidate and company portals'],
      typical_work: ['An admin system for an institute', 'A certificate verification portal', 'Reports from scattered spreadsheets'],
      benefits: ['Less paperwork and re-typing', 'Information you can trust', 'Clear records for audits'],
      modules: [
        { title: 'Admissions and batches', text: 'Enquiries, bookings, prerequisites and batch planning.', status: '' },
        { title: 'Certificates', text: 'Numbered certificates with QR verification.', status: '' },
        { title: 'Finance', text: 'Fees, receipts, dues and accounts exports.', status: '' },
        { title: 'Portals', text: 'Candidate and company logins for bookings and documents.', status: '' },
      ],
    },
    {
      slug: 'fleet-management', name: 'Fleet management software', icon: 'fleet', image: STOCK.ship, sort: 3,
      lead: 'For shipping companies, ship managers and owners.',
      summary: 'Software for the office and the ship: crew, documents, maintenance, safety and voyages, working online and offline.',
      intro: 'Ship management is a long chain of records and decisions between the office and the vessel. We build fleet management software that connects the two: crew and certificates, planned maintenance, safety management, documents and voyage data, with ship-side modules that keep working without a connection and sync when one is available.',
      body: `### Office and ship, one system

The same information is available ashore and on board. Ship-side modules run on the vessel's own network and exchange data with the office when a link is available, so a slow or absent connection never stops the work.

### Modules that fit together

Crew management, certificates and expiries, planned maintenance and spares, safety management and audits, document control, voyage reporting and performance. Start with what matters most and add modules as the fleet needs them.

### Reports people will read

Dashboards for superintendents and managers, expiry alerts for crew and certificates, and exports for the auditors, the flag and the class.`,
      bullets: ['Crew management and certificates', 'Planned maintenance and spares', 'Safety management and audits (ISM)', 'Document control and circulars', 'Voyage reporting and performance', 'Office and ship synchronisation'],
      typical_work: ['A crew and document system for a fleet', 'A planned maintenance system', 'Dashboards for superintendents'],
      benefits: ['One source of truth ashore and on board', 'Expiries and defects seen early', 'Audits and inspections prepared faster'],
      modules: [
        { title: 'Crew', text: 'Crew lists, contracts, certificates, expiries and planning.', status: '' },
        { title: 'Maintenance', text: 'Planned maintenance, running hours, defects and spares.', status: '' },
        { title: 'Safety', text: 'ISM procedures, checklists, audits and non-conformities.', status: '' },
        { title: 'Voyage', text: 'Noon reports, consumption, performance and emissions.', status: '' },
      ],
    },
    {
      slug: 'port-and-terminal-systems', name: 'Port and terminal systems', icon: 'port', image: STOCK.port, sort: 4,
      lead: 'For ports, terminals and marine services.',
      summary: 'Systems that help people plan, watch and record the work of a port.',
      intro: 'Ports run on coordination between many teams: vessel traffic, berths, pilots, tugs, cargo and gate. We build operations software that gives each team the information it needs and gives managers one picture of the whole port.',
      body: `### Planning and operations

Berth planning, vessel calls, pilot and tug scheduling, and the daily operations log, kept in one system with the history to show what was planned and what happened.

### A control-room picture

Live dashboards for the control room and management, built from the port's own data and, where available, AIS.

### Records and reporting

Operations records, tariffs and billing inputs, and statistics for the authorities and for the board.`,
      bullets: ['Vessel call and berth planning', 'Pilot, tug and service scheduling', 'Operations logs and shift handover', 'Control-room dashboards with AIS', 'Statistics, tariffs and billing inputs', 'Training for port staff'],
      typical_work: ['A berth planning and vessel call system', 'A dashboard for the control room', 'Statistics from operations records'],
      benefits: ['Fewer phone calls and spreadsheets', 'One picture of the port', 'Records that stand up to scrutiny'],
      modules: [],
    },
    {
      slug: 'navigation-technology', name: 'Navigation technology', icon: 'radar', image: STOCK.night, sort: 5,
      lead: 'Radar, ARPA, AIS and the bridge.',
      summary: 'Radar, ARPA, AIS and bridge systems knowledge, put to work in training and in operations.',
      intro: "We work closely with the systems on a ship's bridge and the performance standards behind them. That knowledge goes into our simulators, and into tools that help officers and trainers understand what their instruments are telling them.",
      body: `### Models built from published data

Our radar, ARPA and ship-motion models are built from the performance standards and from published manoeuvring data, and tested against worked examples before they reach a trainee.

### Content for teaching

Teaching material on radar and ARPA, real coastlines for radar training, and exercise sets written to the IMO model courses.

### Tools for the bridge team

Decision-support and familiarisation tools for navigation equipment, built with the same engines that power our simulators.`,
      bullets: ['Radar and ARPA behaviour and limits', 'AIS data and its presentation', 'Ship handling and manoeuvring data', 'Collision avoidance by radar', 'Radar navigation and parallel indexing', 'Bridge alerts and their management'],
      typical_work: ['Ship models from manoeuvring data', 'Real coastlines for radar training', 'Teaching material on radar and ARPA'],
      benefits: ['Training that matches the real bridge', 'Officers who know their instruments', 'Content checked against the standards'],
      modules: [],
    },
    {
      slug: 'custom-maritime-software', name: 'Custom maritime software', icon: 'code', image: STOCK.dashboard, sort: 6,
      lead: 'For any maritime organisation with a problem to solve.',
      summary: 'Applications, portals and integrations designed around the way your organisation works.',
      intro: 'When no product fits, we design and build one. Web and desktop applications, mobile tools for the field, client portals, and integrations with the systems you already use, from a single tool to a complete system.',
      body: `### How a custom project runs

We start by understanding the work, agree in writing what will be built and how it will be checked, build in stages you can see and try, and hand over with training and documentation.

### What we build

Operations and records systems, inspection and survey tools, document and certificate portals, reporting from existing data, websites with enquiry handling, and integrations between systems that do not talk to each other today.

### Afterwards

We support what we deliver and improve it with you as the organisation changes.`,
      bullets: ['Web and desktop applications', 'Mobile tools for inspections and the field', 'Client and seafarer portals', 'Integrations with existing systems', 'Reporting and dashboards', 'Websites and enquiry handling'],
      typical_work: ['An inspection app for surveyors', 'A document portal for seafarers', 'An integration between two systems'],
      benefits: ['Software that fits your work', 'Full documentation and training', 'One team that knows your system'],
      modules: [],
    },
    {
      slug: 'training-facilities', name: 'Training facilities', icon: 'building', image: SEED_IMG.station, sort: 7,
      lead: 'Rooms and spaces for practical training.',
      summary: 'Planning and fitting out labs, bridge rooms and practical training areas for institutes.',
      intro: 'Good equipment needs the right room around it. We help institutes plan and fit out the spaces where practical training happens, so that the layout, the equipment and the course requirements work together from the first day.',
      body: `### From a drawing to a working room

Room layouts, trainee consoles, instructor positions, projection, networks and PCs, specified and installed as one job.

### Bridge mock-ups and practical areas

Bridge mock-ups for practical sessions and assessment, and areas for the practical parts of safety and operations courses.

### One partner for room and software

The room, the hardware and the simulators are planned together, so nothing is bought twice and nothing is missed.`,
      bullets: ['Simulator rooms and trainee consoles', 'Instructor positions and projection', 'Bridge mock-ups', 'Practical training areas', 'Equipment lists and layouts', 'Networks and PCs for training rooms'],
      typical_work: ['A new simulator room', 'A bridge mock-up for practicals', 'Re-planning an existing lab'],
      benefits: ['Rooms that suit the course', 'Equipment that fits together', 'One partner for room and software'],
      modules: [],
    },
  ];
  for (const s of sols) insert('solutions', s);
}

// ------------------------------------------------------------------ industries
if (count('industries') === 0) {
  const inds = [
    { slug: 'training-institutes', name: 'Maritime training institutes', icon: 'school', image: STOCK.classroom, sort: 1,
      summary: 'Institutes running STCW courses need equipment that matches the syllabus, works for a whole class and records what each trainee did.',
      bullets: ['Navigation and bridge simulators', 'Assessment and debrief tools', 'Admissions and records software', 'Simulator rooms and bridge mock-ups'],
      challenges: ['Equipment that matches the approved syllabus', 'Records for every trainee and every batch', 'Inspections and course approvals', 'Classrooms that must work every day'],
      body: `Institutes are where Marisys started. Our simulators are built for the courses institutes actually run, our institute software keeps admissions, batches and certificates in order, and we plan the rooms the training happens in.

A typical engagement starts with one course and one classroom, and grows from there as the institute adds courses and seats.` },
    { slug: 'shipping-companies', name: 'Shipping companies and ship managers', icon: 'fleet', image: STOCK.ship, sort: 2,
      summary: 'Companies need their officers well trained and their records in order, ashore and on board.',
      bullets: ['Fleet management software', 'Crew and certificate management', 'In-house training on navigation equipment', 'Reports for managers and auditors'],
      challenges: ['Office and ship working from different information', 'Certificate and survey expiries', 'Audits, inspections and vetting', 'Officers who must know their equipment'],
      body: `For ship managers and owners we build fleet management software that joins the office and the vessel, and we provide training tools so that officers know the equipment on their bridge.

Modules can be introduced one at a time, starting with the records that cause the most work today.` },
    { slug: 'ports-and-terminals', name: 'Ports and terminals', icon: 'port', image: STOCK.port, sort: 3,
      summary: 'Ports run on planning and coordination, often across many teams and systems.',
      bullets: ['Planning and scheduling tools', 'Operations records', 'Dashboards for the control room', 'Training for port staff'],
      challenges: ['Many teams and many systems', 'Berths, pilots and tugs to coordinate', 'Statistics for the authorities', 'A live picture of the port'],
      body: `We build operations software for ports and terminals: vessel calls, berth planning, pilot and tug scheduling, operations logs and control-room dashboards, with the records to show what was planned and what happened.` },
    { slug: 'shipyards-and-marine-engineering', name: 'Shipyards and marine engineering', icon: 'yard', image: STOCK.engineering, sort: 4,
      summary: 'Yards and engineering firms handle complex projects with many documents and stages.',
      bullets: ['Project and document tracking', 'Custom engineering tools', 'Training for new equipment', 'Reports for clients'],
      challenges: ['Projects with hundreds of documents', 'Stages, approvals and handovers', 'Tools that do not talk to each other'],
      body: `For yards and engineering firms we build project and document tracking, engineering calculators and reporting tools, and we integrate systems that were never designed to work together.` },
    { slug: 'consultancies-and-surveyors', name: 'Marine consultancies and surveyors', icon: 'survey', image: STOCK.harbour, sort: 5,
      summary: 'Consultancies and surveyors need tools that keep up with their clients and their inspections.',
      bullets: ['Client and job management', 'Inspection records and reports', 'Online portals for clients', 'Websites and enquiry handling'],
      challenges: ['Inspections recorded in the field', 'Reports produced quickly and consistently', 'Clients who want to see progress'],
      body: `We build inspection and survey apps that work offline in the field, report generators that produce consistent documents, and client portals that show the status of every job.` },
    { slug: 'academies-and-universities', name: 'Maritime academies and universities', icon: 'academy', image: STOCK.waves, sort: 6,
      summary: 'Academies teach theory and practice together, and need tools for both.',
      bullets: ['Simulators for practical sessions', 'Teaching material and study aids', 'Laboratory planning', 'Student records'],
      challenges: ['Large cohorts and limited lab time', 'Theory and practice to connect', 'Laboratories to plan and equip'],
      body: `For academies we provide simulators for practical sessions, teaching material, laboratory planning, and student records that connect the classroom and the simulator.` },
  ];
  for (const i of inds) insert('industries', i);
}

// ------------------------------------------------------------------ pages
if (count('pages') === 0) {
  insert('pages', { slug: 'privacy', title: 'Privacy policy', lead: 'How Marisys handles the information you give us.', show_in_footer: 1,
    body: `## What we collect

When you send us a message through this website we keep your name, organisation, email address, phone number and the message itself, so that we can reply. If you subscribe to updates we keep your email address until you unsubscribe.

## How we use it

To answer your enquiry, to arrange demonstrations and proposals you have asked for, and to keep a record of our correspondence. We do not sell or share your details with third parties for marketing.

## Cookies

The public website sets no tracking cookies of its own. The admin panel sets a login cookie for staff.

## Your rights

You may ask us at any time what information we hold about you, and ask us to correct or delete it. Write to the email address on the contact page.` });
  insert('pages', { slug: 'terms', title: 'Terms of use', lead: 'The terms on which this website is provided.', show_in_footer: 1,
    body: `## The website

This website describes Marisys, its products and services. Product descriptions and specifications are a summary; the agreed specification for any purchase is the one in the written proposal.

## Simulators are for training

Marisys simulators are classroom training systems. They are not navigational equipment and must not be used for navigation.

## Content

Text, images and designs on this site belong to Marisys or are used with permission. Please ask before reusing them.` });
}

// ------------------------------------------------------------------ faqs
if (count('faqs') === 0) {
  const faqs = [
    ['What does Marisys do?', 'We design and build technology for the maritime industry: simulators and training systems for institutes, software for training institutes, shipping companies, ports and marine businesses, and help with planning training facilities.'],
    ['Is Marisys only a simulator company?', 'No. Simulators are one part of what we do. We also build fleet management software, training institute management systems, port operations tools and custom maritime applications.'],
    ['Do you build custom software as well as products?', 'Yes. Alongside our own products we take on custom projects, from a single tool to a complete system, designed around how your organisation works.'],
    ['Can we see a product working before we decide?', 'Yes. We arrange demonstrations online or at your premises, on your own computers where possible, so you can see how it would work for you.'],
    ['Do your products need special hardware?', 'Our software is designed to run on standard Windows PCs and a local network. Where a product needs anything more, we say so clearly in its specification.'],
    ['Do you provide installation and training?', 'Yes. We install what we deliver, train the people who will use it, and provide manuals and ongoing support.'],
    ['How do we start?', 'Send us a message through the contact page with a few lines about what you need. We will arrange a call to understand it and then come back with a proposal.'],
  ];
  faqs.forEach(([q, a], i) => insert('faqs', { question: q, answer: a, scope: 'home', sort: i + 1 }));
}

// ------------------------------------------------------------------ news / insights
if (count('news') === 0) {
  insert('news', { slug: 'what-a-radar-arpa-simulator-must-do', title: 'What a radar and ARPA simulator must do for an approved course', category: 'Insights', cover_image: SEED_IMG.arpa,
    excerpt: 'IMO Model Courses 1.07 and 1.08 set out what a trainee must be able to do. Here is how that shapes the design of a classroom simulator.',
    body: `The IMO model courses for radar navigation describe outcomes, not equipment. A trainee must be able to set up the radar, acquire and track targets, read CPA and TCPA, run a trial manoeuvre, and recognise the errors and limits of the ARPA. A simulator earns its place in the classroom by making each of those outcomes practicable, repeatable and assessable.

## Behave like the real instrument

The display must respond the way a real radar does: gain and clutter controls that change the picture, pulse lengths that trade range for resolution, and targets that are lost and re-acquired for the right reasons. Trainees who learn on a toy radar relearn on the bridge.

## Give the instructor the class

One instructor runs many displays. The instructor station needs a live view of every screen, a way to inject faults and change the weather, and the controls to run an examination fairly.

## Mark against the institute's standard

Tolerances, points and pass marks belong to the institute, not the software. The simulator records every exercise, marks it against those settings and keeps the replay for the debrief.

These principles shaped our first product, the ClosePoint RA-301X, and they shape every simulator that follows it.` });
  insert('news', { slug: 'one-platform-for-institute-fleet-and-port', title: 'One platform for the institute, the fleet and the port', category: 'Company', cover_image: STOCK.ship,
    excerpt: 'Why Marisys builds its simulators, institute software, fleet management and port systems on the same foundations.',
    body: `Maritime organisations rarely need only one kind of technology. An institute needs a simulator and an admissions system. A shipping company needs crew records and training tools. A port needs planning software and a control-room picture.

We build all of these on one set of foundations: browser-based applications that run on everyday PCs, work on a local network without an internet connection, keep records safely with backups and exports, and are tested automatically on every release.

The practical result is that the pieces fit together. Simulator results flow into the trainee record. The same crew data serves the office and the ship. One team knows the whole system, and one partner is responsible for it.` });
}

// ------------------------------------------------------------------ careers (unpublished examples)
if (count('careers') === 0) {
  insert('careers', { slug: 'software-engineer', title: 'Software engineer', location: 'India (office or remote)', type: 'Full time', department: 'Engineering', published: 0, sort: 1,
    summary: 'Build simulators, fleet and institute software in modern web technology.',
    body: `## About the role

You will work on the engines and screens of Marisys products: simulation models, browser-based displays, records systems and the admin tools behind them.

## What we look for

- Solid JavaScript or TypeScript, and an interest in numerical work
- Care for correctness: tests, worked examples, documentation
- Curiosity about ships, ports and the people who work with them

## How to apply

Use the form on this page and tell us about something you have built.` });
  insert('careers', { slug: 'maritime-instructor-consultant', title: 'Maritime instructor and consultant', location: 'India', type: 'Part time or contract', department: 'Maritime', published: 0, sort: 2,
    summary: 'A master mariner or instructor to shape exercises, content and assessment.',
    body: `## About the role

You will work with our engineers to write exercises, check models and screens against the standards, and shape how instructors use our products.

## What we look for

- Watchkeeping experience at sea, ideally with radar and ARPA instruction
- Familiarity with STCW and the IMO model courses
- Plain, precise writing` });
}

console.log('Seed complete.');
