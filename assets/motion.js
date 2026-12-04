/* Autonomy Labs motion kit. Phone first; mouse effects only where there is a mouse. No library.
   Off for visitors who ask for less motion, and the page is complete without it.
   Rules: autonomus-prime/references/motion/site-motion-standard.md */
(function () {
  var d = document.documentElement, $ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  window.__rv = 1;

  /* works for everyone, motion or not: back to top */
  var up = document.querySelector('.totop');
  if (up) up.addEventListener('click', function (e) { e.preventDefault(); scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }); });
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches || !d.classList.contains('motion');

  /* A picture that fails on a bad network: no question-mark box. The blurred stand-in stays and we try again,
     after 2, 6, 15 and 30 seconds and whenever the phone is back online. */
  var BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', WAIT = [2, 6, 15, 30], lost = [];
  function retry(i) {
    var k = lost.indexOf(i); if (k < 0) return;
    lost.splice(k, 1); clearTimeout(i._w);
    i.loading = 'eager'; i.src = i._src + (i._src.indexOf('?') < 0 ? '?' : '&') + 'r=' + i._r;
  }
  function failed(i) {
    if (lost.indexOf(i) >= 0 || i.src.indexOf('data:') === 0) return;
    if (!i._src) i._src = i.getAttribute('src');
    i._r = (i._r || 0) + 1;
    i.removeAttribute('srcset'); i.src = BLANK; lost.push(i);
    if (i._r <= WAIT.length) i._w = setTimeout(function () { retry(i); }, WAIT[i._r - 1] * 1000);
  }
  document.addEventListener('error', function (e) { if (e.target.tagName === 'IMG') failed(e.target); }, true);
  $('img').forEach(function (i) { if (i.complete && !i.naturalWidth && i.currentSrc) failed(i); });
  addEventListener('online', function () { lost.slice().forEach(retry); });

  /* swipe rows: fetch every phone screen as soon as the page itself has loaded, so they are there before the visitor is */
  function fetchRows() { $('.swipe img,.cases img').forEach(function (i) { if (i.offsetParent) i.loading = 'eager'; }); }

  var rows = calm ? [] : $('.swipe,.cases').map(function (r) { return { el: r, cards: $('.pframe', r) }; });
  var ticking = false;
  function frame() {
    ticking = false;
    var y = scrollY, vh = innerHeight;
    if (up) up.classList.toggle('on', y > vh * 1.5);
    /* swipe rows: the card in the middle is full size, its neighbours a touch smaller */
    rows.forEach(function (row) {
      var r = row.el.getBoundingClientRect(); if (r.bottom < 0 || r.top > vh) { row.cards.forEach(function (c) { c.classList.remove('live'); }); return; }
      var scrolls = row.el.scrollWidth > row.el.clientWidth + 4, best = null, bd = 1e9;
      var max = row.el.scrollWidth - row.el.clientWidth, lead = max > 0 ? row.el.scrollLeft / max : 0.5;
      var focus = r.left + r.width * (0.36 + lead * 0.28);
      row.cards.forEach(function (c) {
        var b = c.parentNode.getBoundingClientRect(), o = (b.left + b.width / 2 - focus) / r.width;
        if (Math.abs(o) < bd) { bd = Math.abs(o); best = c; }
        o = Math.max(-1, Math.min(1, o));
        c.style.transform = scrolls ? 'scale(' + (1 - Math.abs(o) * 0.07).toFixed(3) + ')' : '';
      });
      row.cards.forEach(function (c) { c.classList.toggle('live', scrolls && c === best); });
      wake();
    });
  }
  function ask() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', ask, { passive: true });
  rows.forEach(function (r) { r.el.addEventListener('scroll', ask, { passive: true }); });

  /* The phone plays the client's own page, twice, then rests at the top. Moved step by step from script, not by a
     CSS animation: iPhone Safari did not draw the lower part of a tall picture inside a CSS animation, so it went black. */
  var reel = false;
  function ease(k) { return k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; }
  function play(now) {
    var busy = false;
    $('.pan').forEach(function (f) {
      var i = f.firstElementChild, on = f.classList.contains('live');
      if (!on) { if (f._t) { f._t = 0; f._n = 0; i.style.transform = ''; } return; }
      if (!i.complete || !i.naturalWidth) { busy = true; return; }
      if (f._n >= 2) return;
      if (!f._t) { f._t = now; f._n = 0; f._m = Math.max(0, i.offsetHeight - f.clientHeight - 1); }
      var m = f._m, go = Math.max(3.2, m / 95), t = (now - f._t) / 1000, y;
      if (t < 0.9) y = 0;
      else if (t < 0.9 + go) y = ease((t - 0.9) / go) * m;
      else if (t < 2.3 + go) y = m;
      else if (t < 2.3 + go * 1.8) y = (1 - ease((t - 2.3 - go) / (go * 0.8))) * m;
      else { y = 0; f._n++; f._t = now; }
      i.style.transform = y ? 'translate3d(0,' + (-y).toFixed(2) + 'px,0)' : '';
      busy = true;
    });
    if (busy && !document.hidden) requestAnimationFrame(play); else reel = false;
  }
  function wake() { if (!calm) $('.pframe.live').forEach(lengthen); if (!calm && !reel) { reel = true; requestAnimationFrame(play); } }
  document.addEventListener('visibilitychange', wake);
  /* start once the page has loaded, so nothing here delays it */
  function start() { fetchRows(); (window.requestIdleCallback || function (f) { setTimeout(f, 120); })(function () { ask(); wake(); }, { timeout: 600 }); }
  if (document.readyState === 'complete') start(); else addEventListener('load', start);
  if (calm) return;
  $('.pframe img').forEach(function (i) { i.addEventListener('load', wake); });

  /* swap in the full-length picture only for the phone being looked at, and only when it is ready to draw */
  function lengthen(f) {
    var i = f.firstElementChild, src = i.getAttribute('data-tall');
    /* each phone waits only for its own first picture, never for the other phones */
    if (!src || f._want || f._tries > 4 || !i.complete || !i.naturalWidth || lost.indexOf(i) >= 0) return;
    f._want = 1;
    var big = new Image();
    big.onload = function () {
      var go = function () { i.src = big.src; i._src = ''; i.removeAttribute('data-tall'); i.width = big.naturalWidth; i.height = big.naturalHeight; f.classList.add('pan'); wake(); };
      if (big.decode) big.decode().then(go, go); else go();
    };
    big.onerror = function () { f._tries = (f._tries || 0) + 1; setTimeout(function () { f._want = 0; wake(); }, 2000 * f._tries); };
    big.fetchPriority = 'low';
    big.src = src + (f._tries ? '?r=' + f._tries : '');
  }


  if ('IntersectionObserver' in window) {
    var seen = new IntersectionObserver(function (es) { es.forEach(function (e) { e.target.classList.toggle('live', e.isIntersecting); }); wake(); }, { threshold: 0.45 });
    $('.hphone .pframe').forEach(function (f) { seen.observe(f); });
  }

  /* reveals, once each; numbers count up when their row arrives */
  function count(b) {
    var m = /^([\d,]+)(.*)$/.exec(b.textContent), to = +m[1].replace(/,/g, ''), t0 = performance.now();
    (function step(t) {
      var k = Math.min(1, (t - t0) / 1100), e = 1 - Math.pow(1 - k, 4);
      b.textContent = Math.round(to * e).toLocaleString('en-GB') + m[2];
      if (k < 1) requestAnimationFrame(step);
    })(t0);
  }
  var io = new IntersectionObserver(function (es) {
    var n = 0;
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      e.target.style.setProperty('--d', Math.min(n++, 4) * 0.1 + 's'); /* arrive together, rise one after another */
      e.target.classList.add('in'); io.unobserve(e.target);
      var num = e.target.querySelector('[data-count]'); if (num) count(num);
    });
  }, { rootMargin: '0px 0px -10% 0px' });
  $('[data-reveal]').forEach(function (el) { io.observe(el); });

  /* only with a real mouse */
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  $('[data-magnet]').forEach(function (b) {
    var zone = 70;
    addEventListener('pointermove', function (e) {
      var r = b.getBoundingClientRect(), ox = b._x || 0, oy = b._y || 0;
      var cx = r.left - ox + r.width / 2, cy = r.top - oy + r.height / 2, dx = e.clientX - cx, dy = e.clientY - cy;
      var inside = Math.abs(dx) < r.width / 2 + zone && Math.abs(dy) < r.height / 2 + zone;
      b._x = inside ? Math.max(-12, Math.min(12, dx * 0.16)) : 0; b._y = inside ? Math.max(-9, Math.min(9, dy * 0.22)) : 0;
      b.style.transform = inside ? 'translate(' + b._x.toFixed(1) + 'px,' + b._y.toFixed(1) + 'px)' : '';
    }, { passive: true });
  });
  $('[data-spot]').forEach(function (s) {
    s.addEventListener('pointermove', function (e) {
      var r = s.getBoundingClientRect(); s.style.setProperty('--mx', e.clientX - r.left + 'px'); s.style.setProperty('--my', e.clientY - r.top + 'px');
    }, { passive: true });
  });
  $('[data-tilt]').forEach(function (t) {
    t.addEventListener('pointermove', function (e) {
      var r = t.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      t.style.transform = 'perspective(1100px) rotateY(' + (x * 7).toFixed(2) + 'deg) rotateX(' + (y * -6).toFixed(2) + 'deg)';
    }, { passive: true });
    t.addEventListener('pointerleave', function () { t.style.transform = ''; });
  });
})();
