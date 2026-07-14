/* DELK Detailing — main.js
   Lenis smooth scroll + GSAP ScrollTrigger + IO reveals (fail-to-visible),
   prieš/po slider, darbo įrašų rail, callbar, mailto forma. */
(function () {
  'use strict';
  document.documentElement.classList.add('js');

  var staticCap = /[?&]static/.test(location.search);
  if (staticCap) document.documentElement.classList.add('static-cap');
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches || staticCap;
  var isTouch = window.matchMedia('(pointer: coarse)').matches;

  /* ---------- Lenis + GSAP wiring ---------- */
  var lenis = null;
  function initSmooth() {
    if (reduceMotion || isTouch || typeof Lenis === 'undefined') return;
    lenis = new Lenis({ lerp: 0.11, wheelMultiplier: 1, smoothWheel: true, smoothTouch: false });
    if (typeof gsap !== 'undefined' && typeof ScrollTrigger !== 'undefined') {
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add(function (time) { lenis.raf(time * 1000); });
      gsap.ticker.lagSmoothing(0);
    } else {
      function raf(time) { lenis.raf(time); requestAnimationFrame(raf); }
      requestAnimationFrame(raf);
    }
  }

  /* smooth anchors (nav offset) */
  function initAnchors() {
    document.querySelectorAll('a[href^="#"]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        var id = a.getAttribute('href');
        if (id.length < 2) return;
        var el = document.querySelector(id);
        if (!el) return;
        e.preventDefault();
        var y = el.getBoundingClientRect().top + window.scrollY - 70;
        if (lenis) { lenis.scrollTo(y, { duration: 1.1 }); }
        else { window.scrollTo({ top: y, behavior: reduceMotion ? 'auto' : 'smooth' }); }
      });
    });
  }

  /* ---------- nav scrolled state ---------- */
  function initNav() {
    var nav = document.getElementById('nav');
    if (!nav) return;
    var update = function () {
      nav.classList.toggle('is-scrolled', window.scrollY > 24);
    };
    window.addEventListener('scroll', update, { passive: true });
    update();
  }

  /* ---------- reveals: IO + window.load/visibility safety ---------- */
  function initReveals() {
    var els = Array.prototype.slice.call(document.querySelectorAll('.rev'));
    if (!els.length) return;
    if (reduceMotion || !('IntersectionObserver' in window)) {
      els.forEach(function (el) { el.classList.add('is-in'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
    els.forEach(function (el) { io.observe(el); });

    function revealInView() {
      els.forEach(function (el) {
        var r = el.getBoundingClientRect();
        if (r.top < window.innerHeight && r.bottom > 0) el.classList.add('is-in');
      });
    }
    window.addEventListener('load', revealInView);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) revealInView();
    });
    setTimeout(revealInView, 2500); /* paskutinis saugiklis */
  }

  /* ---------- hero parallax (subtilus) ---------- */
  function initParallax() {
    if (reduceMotion || typeof gsap === 'undefined' || typeof ScrollTrigger === 'undefined') return;
    gsap.registerPlugin(ScrollTrigger);
    if (window.matchMedia('(max-width: 820px)').matches) return;
    var img = document.querySelector('.hero-img-wrap img');
    if (!img) return;
    gsap.set(img, { height: '110%', marginTop: '-5%' });
    gsap.fromTo(img, { yPercent: -2.5 }, {
      yPercent: 2.5, ease: 'none', force3D: false,
      scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: 0.6 }
    });
  }

  /* ---------- prieš/po slideriai ---------- */
  function initBA() {
    document.querySelectorAll('[data-ba]').forEach(function (ba) {
      var pos = parseFloat(ba.getAttribute('aria-valuenow')) || 38;

      function setPos(p) {
        pos = Math.max(2, Math.min(98, p));
        ba.style.setProperty('--pos', pos + '%');
        ba.setAttribute('aria-valuenow', Math.round(pos));
      }
      setPos(pos);

      var dragging = false;
      function posFromEvent(e) {
        var rect = ba.getBoundingClientRect();
        var x = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left;
        return (x / rect.width) * 100;
      }

      ba.addEventListener('pointerdown', function (e) {
        if (e.pointerType === 'touch') {
          /* liečiant — tempti tik už rankenos, kad neblokuotų vertikalaus slinkimo */
          if (!e.target.closest('.ba-grip')) return;
        }
        dragging = true;
        ba.setPointerCapture(e.pointerId);
        setPos(posFromEvent(e));
      });
      ba.addEventListener('pointermove', function (e) {
        if (!dragging) return;
        setPos(posFromEvent(e));
      });
      ['pointerup', 'pointercancel'].forEach(function (ev) {
        ba.addEventListener(ev, function () { dragging = false; });
      });

      ba.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowLeft') { setPos(pos - 3); e.preventDefault(); }
        if (e.key === 'ArrowRight') { setPos(pos + 3); e.preventDefault(); }
      });
    });
  }

  /* ---------- rail: counter + progress + hint ---------- */
  function initRail() {
    var rail = document.querySelector('[data-rail]');
    if (!rail) return;
    var cards = rail.querySelectorAll('.rail-card');
    var count = document.querySelector('[data-rail-count]');
    var bar = document.querySelector('[data-rail-bar]');
    var hint = document.querySelector('[data-rail-hint]');
    var total = cards.length;
    var hintHidden = false;

    function pad(n) { return (n < 10 ? '0' : '') + n; }

    function update() {
      var max = rail.scrollWidth - rail.clientWidth;
      var p = max > 0 ? rail.scrollLeft / max : 0;
      if (bar) bar.style.transform = 'scaleX(' + p + ')';
      var idx = Math.min(total, Math.max(1, Math.round(p * (total - 1)) + 1));
      if (count) count.textContent = pad(idx) + ' / ' + pad(total);
      if (!hintHidden && rail.scrollLeft > 40 && hint) {
        hint.classList.add('is-hidden');
        hintHidden = true;
      }
    }
    rail.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();
  }

  /* ---------- video kortelės: autoplay matomumo zonoje ---------- */
  function initVideos() {
    var vids = document.querySelectorAll('.rail-media video');
    if (!vids.length) return;
    if (!('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        var v = en.target;
        if (en.isIntersecting && en.intersectionRatio > 0.4) {
          var pr = v.play();
          if (pr && pr.catch) pr.catch(function () {});
          v.closest('.rail-media').classList.add('is-playing');
        } else {
          v.pause();
        }
      });
    }, { threshold: [0, 0.4, 1] });
    vids.forEach(function (v) { io.observe(v); });
  }

  /* ---------- sticky call bar ---------- */
  function initCallbar() {
    var bar = document.querySelector('[data-callbar]');
    var hero = document.querySelector('.hero');
    var contact = document.getElementById('kontaktai');
    if (!bar || !hero) return;
    var heroGone = false, contactSeen = false;
    function apply() { bar.classList.toggle('is-on', heroGone && !contactSeen); }
    if (!('IntersectionObserver' in window)) return;
    new IntersectionObserver(function (en) {
      heroGone = !en[0].isIntersecting; apply();
    }, { threshold: 0.05 }).observe(hero);
    if (contact) {
      new IntersectionObserver(function (en) {
        contactSeen = en[0].isIntersecting; apply();
      }, { threshold: 0.15 }).observe(contact);
    }
  }

  /* ---------- forma → mailto ---------- */
  function initForm() {
    var form = document.getElementById('uzklausa');
    if (!form) return;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var ok = true;
      [['f-name', 'Įrašykite vardą'], ['f-tel', 'Įrašykite telefono numerį']].forEach(function (pair) {
        var input = document.getElementById(pair[0]);
        var field = input.closest('.field');
        var err = field.querySelector('.f-err');
        if (!input.value.trim()) {
          field.classList.add('has-err');
          if (err) err.textContent = pair[1];
          if (ok) input.focus();
          ok = false;
        } else {
          field.classList.remove('has-err');
          if (err) err.textContent = '';
        }
      });
      if (!ok) return;

      var name = document.getElementById('f-name').value.trim();
      var tel = document.getElementById('f-tel').value.trim();
      var msg = document.getElementById('f-msg').value.trim();
      var body = 'Vardas: ' + name + '\nTelefonas: ' + tel + (msg ? '\n\n' + msg : '') + '\n\n— Užklausa iš delk svetainės';
      var href = 'mailto:poliravimassilute@gmail.com'
        + '?subject=' + encodeURIComponent('Registracija — ' + name)
        + '&body=' + encodeURIComponent(body);
      window.location.href = href;
      var okEl = form.querySelector('.form-ok');
      if (okEl) okEl.hidden = false;
    });
  }

  /* ---------- metai ---------- */
  var yearEl = document.querySelector('[data-year]');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  function boot() {
    initSmooth();
    initAnchors();
    initNav();
    initReveals();
    initParallax();
    initBA();
    initRail();
    initVideos();
    initCallbar();
    initForm();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
