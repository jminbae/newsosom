/* 소솜피부과 시안 1 「빛」: 쪽 바꾸기, 빛의 구멍(아치) 장면 전환, 스크롤에 묶인 그림 */
(function () {
  'use strict';
  var root = document.documentElement, body = document.body;
  var RM = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var FX = !RM;
  if (FX) root.classList.add('fx');

  function $(s, c) { return (c || document).querySelector(s); }
  function $$(s, c) { return [].slice.call((c || document).querySelectorAll(s)); }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function eio(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function eout(t) { return 1 - Math.pow(1 - t, 3); }

  var vw = window.innerWidth, vh = window.innerHeight;

  /* ───── 쪽 바꾸기 (#about, #contour:skinbotox 같은 주소) ───── */
  var pages = $$('.page'), navLinks = $$('[data-nav]'), menuBtn = $('#menu-btn');
  var BASE_TITLE = '소솜피부과 (시안 1 · 빛)';
  function closeMenu() { body.classList.remove('menu-open'); if (menuBtn) { menuBtn.setAttribute('aria-expanded', 'false'); menuBtn.textContent = '메뉴'; } }
  function show(first) {
    var parts = (location.hash || '#home').slice(1).split(':');
    var page = document.getElementById(parts[0]);
    if (!page || !page.classList.contains('page')) page = document.getElementById('home');
    pages.forEach(function (p) { p.hidden = (p !== page); p.classList.remove('on'); });
    navLinks.forEach(function (a) {
      if (a.getAttribute('href') === '#' + page.id) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    closeMenu();
    document.title = page.id === 'home' ? BASE_TITLE : page.getAttribute('data-title') + ' | ' + BASE_TITLE;
    var target = parts[1] && document.getElementById(parts[1]);
    if (target && page.contains(target)) target.scrollIntoView(); else window.scrollTo(0, 0);
    void page.offsetWidth;
    requestAnimationFrame(function () { page.classList.add('on'); });
    measure(); snap(); kick();
    if (window.SosomLight) window.SosomLight.refresh();
    if (!first && page.id === 'home' && window.SosomLight) window.SosomLight.enter();
  }

  if (menuBtn) menuBtn.addEventListener('click', function () {
    var open = body.classList.toggle('menu-open');
    menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    menuBtn.textContent = open ? '닫기' : '메뉴';
  });
  $$('.menu a').forEach(function (a) { a.addEventListener('click', closeMenu); });

  var cleanBtn = $('#clean-btn');
  if (cleanBtn) cleanBtn.addEventListener('click', function () {
    var on = body.classList.toggle('clean');
    cleanBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    cleanBtn.textContent = on ? '확인 표시 켜기' : '확인 표시 끄기';
  });

  /* ───── 빛의 구멍 ───── */
  var stages = $$('[data-stage]').map(function (el) {
    var h = (el.getAttribute('data-hole') || '0.5,0.5,0.1').split(',').map(Number);
    var m = el.getAttribute('data-hole-m'); m = m ? m.split(',').map(Number) : h;
    return { el: el, stick: $('.stick', el), over: $('.over', el), mode: el.getAttribute('data-stage'), h: h, m: m, p: 0, t: 0, last: -1, hero: !!$('#light-hero', el) };
  });
  function applyHole(s) {
    var p = s.p;
    if (Math.abs(p - s.last) < 0.0004) return;
    s.last = p;
    s.el.style.setProperty('--p', p.toFixed(4));
    var W = vw, H = s.stick.clientHeight || vh;
    var c = vw <= 760 ? s.m : s.h;
    var w0 = c[2] * 2 * W, h0 = Math.min(w0 * 1.52, H * 0.66), cx = c[0] * W, cy = c[1] * H;
    var e1, e2;
    if (s.mode === 'open') { e1 = eout(clamp(p / 0.2, 0, 1)); e2 = eio(clamp((p - 0.1) / 0.82, 0, 1)); }
    else { e1 = 1; e2 = 1 - eio(clamp(p / 0.88, 0, 1)); }
    if (e2 > 0.9995) { s.over.style.clipPath = 'none'; s.over.style.webkitClipPath = 'none'; return; }
    var l = lerp(cx - w0 / 2 * e1, -0.22 * W, e2), r = lerp(cx + w0 / 2 * e1, 1.22 * W, e2);
    var t = lerp(cy - h0 / 2 * e1, -0.26 * W, e2), b = lerp(cy + h0 / 2 * e1, H + 2, e2);
    var rad = Math.max(0, (r - l) / 2);
    var v = 'inset(' + t.toFixed(1) + 'px ' + (W - r).toFixed(1) + 'px ' + (H - b).toFixed(1) + 'px ' + l.toFixed(1) + 'px round ' + rad.toFixed(1) + 'px ' + rad.toFixed(1) + 'px 0 0)';
    s.over.style.clipPath = v; s.over.style.webkitClipPath = v;
  }

  /* ───── 스크롤에 묶인 그림 ───── */
  var scrubs = $$('[data-scrub]').map(function (el) {
    return { el: el, s: 0, v: 0, ts: 0, tv: 0, last: -1, tent: $('[data-tent]', el), beam: $('.beam', el), clip: $('.beam-clip', el), on: false };
  });
  var rail = $('.rail i'), railBox = $('.rail'), draft = $('.draft');
  var bandH = 0, docH = 1;

  function measure() {
    vw = window.innerWidth; vh = window.innerHeight;
    bandH = draft ? draft.offsetHeight : 0;
    docH = Math.max(1, root.scrollHeight - vh);
  }
  function targets() {
    var y = window.pageYOffset || 0;
    root.style.setProperty('--band', Math.max(0, bandH - y) + 'px');
    if (rail && railBox) {
      var rh = railBox.clientHeight - 64;
      rail.style.transform = 'translateY(' + (rh * clamp(y / docH, 0, 1)).toFixed(1) + 'px)';
    }
    if (!FX) return;
    for (var i = 0; i < stages.length; i++) {
      var s = stages[i];
      if (s.el.offsetParent === null) continue;
      var r = s.el.getBoundingClientRect(), total = r.height - vh;
      s.t = total > 0 ? clamp(-r.top / total, 0, 1) : 0;
    }
    for (var j = 0; j < scrubs.length; j++) {
      var c = scrubs[j];
      if (c.el.offsetParent === null) { c.on = false; continue; }
      var q = c.el.getBoundingClientRect();
      c.on = q.bottom > -80 && q.top < vh + 80;
      c.tv = clamp((vh - q.top) / (vh + q.height), 0, 1);
      c.ts = clamp((vh * 0.94 - q.top) / (vh * 0.82), 0, 1);
    }
  }
  function snap() {
    targets();
    stages.forEach(function (s) { s.p = s.t; });
    scrubs.forEach(function (c) { c.s = c.ts; c.v = c.tv; });
  }

  /* 텐트: 약해진 폴대가 스크롤에 따라 바로 서고 천이 반듯해집니다 */
  function tent(svg, s) {
    var w = 1 - clamp((s - 0.38) / 0.5, 0, 1); w = w * w * (3 - 2 * w);
    var ax = 430, ay = 170, bx = 770 + w * 22, by = 170 + w * 70;
    var mx = (ax + bx) / 2, my = Math.max(ay, by) + 46 + w * 40;
    var segs = [[[150, 500], [300, 330], [ax, ay]], [[ax, ay], [mx, my], [bx, by]], [[bx, by], [905, 330], [1050, 500]]];
    var poly = [];
    segs.forEach(function (g) { for (var i = 0; i <= 20; i++) { var t = i / 20, u = 1 - t; poly.push([u * u * g[0][0] + 2 * u * t * g[1][0] + t * t * g[2][0], u * u * g[0][1] + 2 * u * t * g[1][1] + t * t * g[2][1]]); } });
    function cy(x) { if (x < 150 || x > 1050) return 500; for (var i = 1; i < poly.length; i++) { if (poly[i][0] >= x) { var a = poly[i - 1], b = poly[i]; var k = (x - a[0]) / Math.max(.001, b[0] - a[0]); return a[1] + (b[1] - a[1]) * k; } } return 500; }
    var cloth = $('.t-cloth', svg), pole = $('.t-pole.b', svg), guy = $('.t-guy', svg), rays = $$('.rays line', svg);
    if (cloth) cloth.setAttribute('d', 'M150 500Q300 330 ' + ax + ' ' + ay + 'Q' + mx.toFixed(1) + ' ' + my.toFixed(1) + ' ' + bx.toFixed(1) + ' ' + by.toFixed(1) + 'Q905 330 1050 500');
    if (pole) { pole.setAttribute('x2', bx.toFixed(1)); pole.setAttribute('y2', by.toFixed(1)); }
    if (guy) guy.setAttribute('d', 'M' + ax + ' ' + ay + 'L92 500M' + bx.toFixed(1) + ' ' + by.toFixed(1) + 'L1108 500');
    var bodyEl = $('.t-body', svg), dark = $('.t-dark', svg);
    if (bodyEl && cloth) bodyEl.setAttribute('d', cloth.getAttribute('d') + 'Z');
    if (dark) dark.setAttribute('d', 'M' + bx.toFixed(1) + ' ' + by.toFixed(1) + 'Q905 330 1050 500H770Z');
    for (var i = 0; i < rays.length; i++) {
      var x0 = 120 + i * 108, y = 6, x = x0;
      for (; y < 500; y += 3) { x = x0 + .28 * (y - 6); if (y >= cy(x) - 1) break; }
      rays[i].setAttribute('x2', x.toFixed(1)); rays[i].setAttribute('y2', y.toFixed(1));
    }
  }

  var running = false, lastAlive = 0;
  function frame(now) {
    running = false;
    var moving = false, alive = false;
    if (FX) {
      for (var i = 0; i < stages.length; i++) {
        var s = stages[i];
        if (s.el.offsetParent === null) continue;
        var d = s.t - s.p;
        if (Math.abs(d) > 0.0006) { s.p += d * 0.13; moving = true; } else s.p = s.t;
        applyHole(s);
        if (s.hero && window.SosomLight) window.SosomLight.scroll(s.p);
      }
      for (var j = 0; j < scrubs.length; j++) {
        var c = scrubs[j];
        if (!c.on) continue;
        var ds = c.ts - c.s, dv = c.tv - c.v;
        if (Math.abs(ds) > 0.0008) { c.s += ds * 0.11; moving = true; } else c.s = c.ts;
        if (Math.abs(dv) > 0.0008) { c.v += dv * 0.11; moving = true; } else c.v = c.tv;
        var key = c.s + c.v * 3;
        if (Math.abs(key - c.last) > 0.0003) {
          c.last = key;
          c.el.style.setProperty('--s', c.s.toFixed(4));
          c.el.style.setProperty('--v', c.v.toFixed(4));
          if (c.tent) tent(c.tent, c.s);
        }
        if (c.beam) {
          alive = true;
          var x = (c.v - 0.5) * 820 + Math.sin(now / 2600) * 16;
          var tr = 'translate(' + x.toFixed(1) + ' 0)';
          c.beam.setAttribute('transform', tr);
          if (c.clip) c.clip.setAttribute('transform', tr);
        }
      }
    }
    if (moving || alive) kick();
  }
  function kick() { if (!running) { running = true; requestAnimationFrame(frame); } }

  window.addEventListener('scroll', function () { targets(); kick(); }, { passive: true });
  window.addEventListener('resize', function () { measure(); stages.forEach(function (s) { s.last = -1; }); targets(); kick(); });
  window.addEventListener('load', function () { measure(); targets(); kick(); });
  window.addEventListener('hashchange', function () { show(false); });

  /* 아이보리 화면의 빛 무늬가 마우스를 따라 조금 움직입니다 */
  if (FX) window.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') return;
    root.style.setProperty('--sx', (((e.clientX / vw) - .5) * 46).toFixed(1));
  }, { passive: true });

  /* ───── 화면에 들어올 때 드러나기 ───── */
  if (FX && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -9% 0px', threshold: 0.08 });
    $$('[data-rv], .lines, .week').forEach(function (el) { io.observe(el); });
  } else {
    $$('[data-rv], .lines, .week').forEach(function (el) { el.classList.add('in'); });
  }

  /* ───── 시작 ───── */
  measure();
  show(true);
  function begin() { root.classList.add('is-in'); if (window.SosomLight) window.SosomLight.enter(); }
  if (FX) { requestAnimationFrame(function () { requestAnimationFrame(begin); }); } else begin();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { measure(); targets(); kick(); });
})();
