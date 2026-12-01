(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  // ----- header shadow and menu on small screens
  var header = $('.site-header'), toggle = $('.menu-toggle'), links = $('#navlinks');
  function onScroll() { header.classList.toggle('scrolled', window.scrollY > 8); }
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
  if (toggle && links) {
    toggle.addEventListener('click', function () {
      var open = links.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close the menu' : 'Open the menu');
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && links.classList.contains('open')) toggle.click(); });
  }

  // ----- reveal on scroll
  var revealEls = $$('.rv');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
    revealEls.forEach(function (el) { io.observe(el); });
    // anything already in view at load
    setTimeout(function () { revealEls.forEach(function (el) { var r = el.getBoundingClientRect(); if (r.top < window.innerHeight && r.bottom > 0) el.classList.add('in'); }); }, 60);
  } else { revealEls.forEach(function (el) { el.classList.add('in'); }); }

  // ----- counters
  function animateCount(el) {
    var raw = el.getAttribute('data-count') || '', m = raw.match(/^(\d[\d,]*)(.*)$/);
    if (!m) return;
    var target = parseInt(m[1].replace(/,/g, ''), 10), rest = m[2], start = null, dur = 1400;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    function step(ts) {
      if (!start) start = ts;
      var p = Math.min(1, (ts - start) / dur), eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(target * eased).toLocaleString('en-IN') + rest;
      if (p < 1) requestAnimationFrame(step); else el.textContent = raw;
    }
    requestAnimationFrame(step);
  }
  var counters = $$('[data-count]');
  if (counters.length && 'IntersectionObserver' in window) {
    var cio = new IntersectionObserver(function (entries) { entries.forEach(function (en) { if (en.isIntersecting) { animateCount(en.target); cio.unobserve(en.target); } }); }, { threshold: 0.4 });
    counters.forEach(function (c) { cio.observe(c); });
  }

  // ----- pictures that fail to load
  function imgFallback(img) {
    if (img.hasAttribute('data-fallback-hide')) { img.style.display = 'none'; var top = img.closest('.top'); if (top) top.classList.remove('has-img'); return; }
    var box = img.closest('.pic');
    if (box) {
      box.classList.add('fallback');
      var name = img.getAttribute('data-fallback') || 'anchor';
      img.remove();
      box.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="5" r="2"/><path d="M12 7v14M5 13a7 7 0 0 0 14 0M3 13h4M17 13h4"/></svg>');
    } else img.style.display = 'none';
  }
  $$('img[data-fallback], img[data-fallback-hide]').forEach(function (img) {
    if (img.complete && img.naturalWidth === 0 && img.src) return imgFallback(img);
    img.addEventListener('error', function () { imgFallback(img); });
    if (/^https?:/.test(img.src) && img.src.indexOf(location.origin) !== 0) setTimeout(function () { if (!img.complete || img.naturalWidth === 0) imgFallback(img); }, 12000);
  });
  var hv = $('[data-hero-video]');
  if (hv) {
    hv.addEventListener('error', function () { hv.style.display = 'none'; }, true);
    var src = hv.querySelector('source'); if (src) src.addEventListener('error', function () { hv.style.display = 'none'; });
    var play = hv.play && hv.play(); if (play && play.catch) play.catch(function () {});
  }

  // ----- product filter
  var cards = $$('#pgrid .pcard'), empty = $('#empty');
  $$('.filter').forEach(function (b) {
    b.addEventListener('click', function () {
      $$('.filter').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      var f = b.getAttribute('data-filter'), shown = 0;
      cards.forEach(function (c) {
        var cat = c.getAttribute('data-cat');
        var on = f === 'all' || cat === f || cat === 'always';
        c.style.display = on ? '' : 'none';
        if (on && cat !== 'always') shown++;
      });
      if (empty) empty.style.display = shown ? 'none' : 'block';
      cards.forEach(function (c) { if (c.getAttribute('data-cat') === 'always') c.style.display = shown ? '' : 'none'; });
    });
  });

  // ----- product gallery and lightbox
  var gmain = $('#gmain'), gcap = $('#gcap'), thumbs = $$('.thumbs button');
  var lb = $('#lightbox'), lbImg = lb && lb.querySelector('img'), lbCap = lb && lb.querySelector('.cap'), lbIndex = 0;
  function slides() { return thumbs.length ? thumbs.map(function (b) { return { src: b.getAttribute('data-src'), cap: b.getAttribute('data-cap') }; }) : (gmain ? [{ src: gmain.querySelector('img') && gmain.querySelector('img').src, cap: gcap ? gcap.textContent : '' }] : []); }
  function showSlide(i) {
    var s = slides(); if (!s.length) return;
    lbIndex = (i + s.length) % s.length;
    lbImg.src = s[lbIndex].src; lbImg.alt = s[lbIndex].cap || ''; lbCap.textContent = s[lbIndex].cap || '';
  }
  function openLb(i) { if (!lb) return; showSlide(i); lb.classList.add('open'); lb.setAttribute('aria-hidden', 'false'); document.body.style.overflow = 'hidden'; }
  function closeLb() { lb.classList.remove('open'); lb.setAttribute('aria-hidden', 'true'); document.body.style.overflow = ''; }
  thumbs.forEach(function (b) {
    b.addEventListener('click', function () {
      thumbs.forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      var img = gmain.querySelector('img');
      if (img) { img.src = b.getAttribute('data-src'); img.alt = b.getAttribute('data-cap'); }
      gmain.setAttribute('aria-label', b.getAttribute('data-cap'));
      gmain.setAttribute('data-index', b.getAttribute('data-index'));
      if (gcap) gcap.textContent = b.getAttribute('data-cap');
    });
  });
  if (gmain && lb) {
    gmain.addEventListener('click', function () { openLb(parseInt(gmain.getAttribute('data-index') || '0', 10)); });
    lb.querySelector('.close').addEventListener('click', closeLb);
    lb.querySelector('.prev').addEventListener('click', function () { showSlide(lbIndex - 1); });
    lb.querySelector('.next').addEventListener('click', function () { showSlide(lbIndex + 1); });
    lb.addEventListener('click', function (e) { if (e.target === lb) closeLb(); });
    document.addEventListener('keydown', function (e) {
      if (!lb.classList.contains('open')) return;
      if (e.key === 'Escape') closeLb(); else if (e.key === 'ArrowLeft') showSlide(lbIndex - 1); else if (e.key === 'ArrowRight') showSlide(lbIndex + 1);
    });
  }

  // ----- enquiry form
  var form = $('#enquiry') || $('#demo-form');
  var endpoint = form && form.id === 'demo-form' ? '/api/demo' : '/api/enquiries';
  var cityWrap = $('#d-city-wrap');
  if (cityWrap) $$('input[name=mode]').forEach(function (r) { r.addEventListener('change', function () { cityWrap.style.display = $('input[name=mode]:checked').value === 'onsite' ? '' : 'none'; }); });
  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var btn = form.querySelector('button[type=submit]'), err = $('#ferr'), sent = $('#sent');
      err.style.display = 'none'; sent.style.display = 'none';
      var data = {}; $$('input, select, textarea', form).forEach(function (f) { if (!f.name) return; if (f.type === 'radio') { if (f.checked) data[f.name] = f.value; } else data[f.name] = f.value; });
      data.source = form.getAttribute('data-source') || 'contact';
      btn.disabled = true;
      fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
        .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
        .then(function (res) {
          if (!res.ok) { err.textContent = res.j.error || 'Something went wrong. Please try again.'; err.style.display = 'block'; return; }
          sent.style.display = 'block'; form.reset();
          sent.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        })
        .catch(function () { err.textContent = 'Could not send. Check your connection and try again.'; err.style.display = 'block'; })
        .then(function () { btn.disabled = false; });
    });
  }

  // ----- newsletter
  var nl = $('#newsletter');
  if (nl) {
    nl.addEventListener('submit', function (e) {
      e.preventDefault();
      var msg = nl.querySelector('.newsletter-msg'), email = nl.querySelector('input').value;
      fetch('/api/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: email }) })
        .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
        .then(function (res) { msg.textContent = res.ok ? 'Thank you. You are on the list.' : (res.j.error || 'Please check the address.'); msg.style.color = res.ok ? '' : '#ff9b9b'; msg.style.display = 'block'; if (res.ok) nl.reset(); })
        .catch(function () { msg.textContent = 'Could not subscribe right now.'; msg.style.display = 'block'; });
    });
  }
})();
