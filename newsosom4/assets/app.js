/* 소솜피부과 시안 4 「지면」 — 쪽 넘김, 등장 연출, 스크롤에 묶인 장면 */
(function () {
  'use strict';
  var d = document, root = d.documentElement, body = d.body;
  var RM = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var G = window.SosomGfx || null;
  var gsap = window.gsap, ST = window.ScrollTrigger;
  var canAnim = !RM && !!gsap && !!ST;
  if (!canAnim) root.classList.remove('anim');
  else gsap.registerPlugin(ST);
  var EASE = 'expo.out';   /* cubic-bezier(.16,1,.3,1)과 같은 곡선 */

  function $(s, r) { return (r || d).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || d).querySelectorAll(s)); }
  function barH() { var b = $('#bar'); return b ? b.offsetHeight : 60; }

  /* 검토용 띠의 실제 높이를 CSS에 알려 표지 높이를 맞춥니다 */
  function setVars() {
    var s = $('#strip');
    if (s) root.style.setProperty('--strip', s.offsetHeight + 'px');
  }
  setVars();

  /* 확인 표시 켜고 끄기 */
  var cleanBtn = $('#clean-btn');
  if (cleanBtn) cleanBtn.addEventListener('click', function () {
    var on = body.classList.toggle('clean');
    cleanBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    cleanBtn.textContent = on ? '확인 표시 켜기' : '확인 표시 끄기';
  });

  /* 휴대폰 차례 */
  var menuBtn = $('#menu-btn');
  function closeMenu() { body.classList.remove('menu-open'); if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false'); }
  if (menuBtn) menuBtn.addEventListener('click', function () {
    var open = body.classList.toggle('menu-open');
    menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
  d.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMenu(); });

  /* 큰 인용문을 낱말로 나눠 한 낱말씩 올라오게 합니다 */
  if (canAnim) $$('.lines').forEach(function (el) {
    var txt = el.textContent.replace(/\s+/g, ' ').trim();
    el.setAttribute('aria-label', txt);
    el.innerHTML = txt.split(' ').map(function (w, i) {
      return '<span class="w" aria-hidden="true"><span style="--i:' + i + '">' + w + '</span></span>';
    }).join(' ');
    el.classList.add('is-split');
  });

  /* ── 화면에 들어올 때 드러나기 ── */
  var revealIO = null;
  function setupReveals(scope) {
    var els = $$('.rv,.veil,.lines,.chart,.draw-in', scope);
    if (!canAnim || !('IntersectionObserver' in window)) { els.forEach(function (e) { e.classList.add('in'); }); return; }
    if (!revealIO) revealIO = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('in'); revealIO.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.06 });
    els.forEach(function (e) { if (!e.classList.contains('in')) revealIO.observe(e); });
  }

  /* ── 표지 ── */
  var cover = $('#cover'), coverPlate = $('#cover-plate'), mast = $('.mast');
  var mastCanvas = null, baseOff = [0, 0], coverDone = false, mastTextOn = { v: 0 };

  /* 제호 글자를 표지 이미지 크기의 그림으로 옮겨 셰이더에 넘깁니다. 천 너머로 비치는 글자가 됩니다. */
  function buildMastText() {
    if (!G || !G.ok() || !coverPlate || !mast) return;
    var plate = G.get(coverPlate); if (!plate) return;
    var cw = coverPlate.clientWidth, ch = coverPlate.clientHeight;
    if (!cw || !ch) return;
    var k = Math.min(window.devicePixelRatio || 1, 1.5);
    if (cw * ch * k * k > 900000) k = Math.sqrt(900000 / (cw * ch));
    var c = mastCanvas || (mastCanvas = d.createElement('canvas'));
    c.width = Math.round(cw * k); c.height = Math.round(ch * k);
    var x = c.getContext('2d');
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, c.width, c.height);
    var cs = getComputedStyle(mast);
    x.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
    x.textBaseline = 'alphabetic'; x.fillStyle = '#000';
    x.setTransform(k, 0, 0, k, 0, 0);
    var mr = mast.getBoundingClientRect();
    var ox = mast.offsetLeft - coverPlate.offsetLeft, oy = mast.offsetTop - coverPlate.offsetTop;
    baseOff = [ox, oy];
    var probe = $('.mast-base', mast);
    var by = probe.getBoundingClientRect().bottom - mr.top;
    $$('.mast-l', mast).forEach(function (l) {
      var r = l.getBoundingClientRect();
      x.fillText(l.textContent.replace(/\s/g, ''), r.left - mr.left + ox, by + oy);
    });
    G.setText(coverPlate, c);
    plate.textOn = mastTextOn.v;
  }
  function syncMast() {
    if (!G || !coverPlate || !mast || !cover || cover.offsetParent === null) return;
    var plate = G.get(coverPlate); if (!plate || !plate.text || !plate.visible) return;
    var mr = mast.getBoundingClientRect(), pr = coverPlate.getBoundingClientRect();
    plate.textOff[0] = (mr.left - pr.left) - baseOff[0];
    plate.textOff[1] = (mr.top - pr.top) - baseOff[1];
    plate.textOn = mastTextOn.v;
  }

  function coverFinish() {
    coverDone = true;
    if (cover) cover.classList.add('done');
    root.classList.add('bar-in');
  }

  /* 등장 연출: 이미지가 아래에서 위로 드러나고, 제호 글자가 하나씩 올라옵니다 */
  var introA = null;
  function coverIntroImage() {
    if (!cover || !canAnim) return;
    introA = gsap.timeline({ defaults: { ease: EASE } })
      .set('.bar', { opacity: 1 }, 0)
      .fromTo('.bar', { yPercent: -100 }, { yPercent: 0, duration: 1.1, clearProps: 'transform' }, 0.05)
      .fromTo(coverPlate, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.9, ease: 'expo.inOut' }, 0.05);
  }
  function coverIntroType() {
    if (!cover) return;
    if (!canAnim) { mastTextOn.v = 1; coverFinish(); syncMast(); return; }
    gsap.timeline({ defaults: { ease: EASE }, onComplete: coverFinish })
      .fromTo($$('.mast .g'), { yPercent: 108, y: 0 }, { yPercent: 0, y: 0, duration: 1.45, stagger: 0.1 }, 0)
      .fromTo(mastTextOn, { v: 0 }, { v: 1, duration: 1.4, ease: 'power2.out' }, 0.75)
      .fromTo($$('.cover-head h1 .ln>span'), { yPercent: 110, y: 0 }, { yPercent: 0, y: 0, duration: 1.3, stagger: 0.13 }, 0.7)
      .fromTo($$('.cover [data-in]'), { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 1.1, stagger: 0.09, clearProps: 'transform' }, 1.0)
      .fromTo($$('.cover-toc li'), { opacity: 0, x: -14 }, { opacity: 1, x: 0, duration: 1.0, stagger: 0.07, clearProps: 'transform,opacity' }, 1.15);
  }

  /* 차례에 마우스를 올리면 표지의 천에 바람이 한 번 스칩니다 */
  function gust(el, amt) {
    var p = G && G.get(el); if (!p || !canAnim) return;
    gsap.to(p, { tOff: p.tOff + amt, duration: 2.4, ease: 'power3.out', overwrite: true });
  }
  $$('.cover-toc a').forEach(function (a) { a.addEventListener('mouseenter', function () { gust(coverPlate, 1.5); }); });

  /* 마우스가 움직이면 이미지에 드는 빛의 방향이 조금 따라옵니다 */
  if (G && !RM && window.matchMedia('(hover:hover)').matches) {
    var pend = false, px = 0, py = 0;
    window.addEventListener('mousemove', function (e) {
      px = (e.clientX / window.innerWidth) * 2 - 1; py = 1 - (e.clientY / window.innerHeight) * 2;
      if (pend) return; pend = true;
      requestAnimationFrame(function () {
        pend = false;
        $$('.plate.is-drawn').forEach(function (el) { G.pointer(el, px, py); });
      });
    }, { passive: true });
  }

  /* 진료 원칙: 항목마다 벽에 든 빛의 자리가 달라집니다 */
  var LIGHTS = [[0.16, 0.1, 0.62, 0.36], [-0.14, 0.02, 0.3, 0.42], [0.04, -0.1, 0.5, 0.5], [-0.02, 0.14, -0.26, 0.4]];
  var princN = -1;
  function setPrinc(i) {
    var el = $('#princ-plate'), n = $('#princ-n'); if (!el || i === princN) return;
    princN = i;
    var p = G && G.get(el);
    if (n) {
      n.textContent = String(i + 1);
      if (canAnim) gsap.fromTo(n, { yPercent: 22, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 1.0, ease: EASE, overwrite: true });
    }
    if (p) {
      if (canAnim) gsap.to(p.A, { 0: LIGHTS[i][0], 1: LIGHTS[i][1], 2: LIGHTS[i][2], 3: LIGHTS[i][3], duration: 2.0, ease: EASE, overwrite: true });
      else { p.A = LIGHTS[i].slice(); G.dirty(el); }
    }
  }
  $$('#princ-list li').forEach(function (li, i) { li.addEventListener('mouseenter', function () { setPrinc(i); }); });

  /* ── 쪽마다 만드는 스크롤 장면 ── */
  var mm = null;

  function scenes(page) {
    if (!canAnim) return;
    mm = gsap.matchMedia();
    mm.add({ desk: '(min-width: 901px)', mob: '(max-width: 900px)' }, function (c) {
      var desk = c.conditions.desk;
      var cleanups = [];
      var bh = barH();

      /* 표지: 내려가면 이미지는 빨리, 제호는 천천히 올라가 글자가 천 뒤로 미끄러집니다 */
      if (page.id === 'home' && cover) {
        var cst = { trigger: cover, start: 'top top+=' + bh, end: 'bottom top', scrub: true, invalidateOnRefresh: true };
        gsap.to(coverPlate, { yPercent: desk ? -10 : -6, ease: 'none', scrollTrigger: cst });
        gsap.to(mast, { y: function () { return cover.offsetHeight * (desk ? 0.22 : 0.07); }, ease: 'none', scrollTrigger: cst });
        if (desk) {
          gsap.to('.cover-head', { yPercent: -18, ease: 'none', scrollTrigger: cst });
          gsap.to('.cover-toc', { yPercent: -8, ease: 'none', scrollTrigger: cst });
        }
      }

      /* 시차: 이미지 틀마다 다른 속도 */
      $$('[data-par]', page).forEach(function (el) {
        var v = parseFloat(el.getAttribute('data-par')) || 8; if (!desk) v *= 0.5;
        gsap.fromTo(el, { yPercent: v }, { yPercent: -v, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true } });
      });

      /* 들어오면서 커지는 틀 */
      $$('[data-grow]', page).forEach(function (el) {
        var s = parseFloat(el.getAttribute('data-grow')) || 0.7;
        gsap.fromTo(el, { scale: s }, { scale: 1, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'center 55%', scrub: 0.6 } });
      });

      /* 가로로 밀려 가는 큰 글자 */
      $$('[data-slide]', page).forEach(function (el) {
        var v = parseFloat(el.getAttribute('data-slide')) || 10;
        gsap.fromTo(el, { xPercent: v }, { xPercent: -v, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: 0.5 } });
      });

      /* 선이 스크롤을 따라 그어집니다 */
      $$('[data-draw]', page).forEach(function (el) {
        var len = 1000; try { len = el.getTotalLength(); } catch (e) {}
        gsap.fromTo(el, { strokeDasharray: len, strokeDashoffset: len }, { strokeDashoffset: 0, ease: 'none',
          scrollTrigger: { trigger: el.closest('[data-draw-box]') || el, start: 'top 80%', end: 'top 30%', scrub: 0.6 } });
      });

      /* 흐르는 글자 띠 */
      $$('.mq', page).forEach(function (el) {
        var track = $('.mq-track', el); if (!track) return;
        var x = 0, boost = 0, active = false;
        var st = ST.create({ trigger: el, start: 'top bottom', end: 'bottom top',
          onToggle: function (s) { active = s.isActive; },
          onUpdate: function (s) { boost = Math.max(-16, Math.min(16, s.getVelocity() / 140)); } });
        active = st.isActive;
        var tick = function (t, dt) {
          if (!active) return;
          var w = track.scrollWidth / 2; if (!w) return;
          x -= (0.6 + Math.abs(boost)) * (Math.min(dt, 50) / 16.7);
          boost *= 0.93;
          if (x <= -w) x += w;
          track.style.transform = 'translate3d(' + x.toFixed(2) + 'px,0,0)';
        };
        gsap.ticker.add(tick);
        cleanups.push(function () { gsap.ticker.remove(tick); track.style.transform = ''; });
      });

      /* 차례: 화면을 붙잡아 두고 펼침면이 가로로 넘어갑니다(데스크톱) */
      var hz = $('.hz', page);
      if (hz && desk) {
        var track = $('.hz-track', hz);
        var dist = function () { return Math.max(0, track.scrollWidth - window.innerWidth); };
        var bar = $('.hz-prog i', hz), cnt = $('.hz-count b', hz);
        var tw = gsap.to(track, { x: function () { return -dist(); }, ease: 'none',
          scrollTrigger: { trigger: hz, pin: true, scrub: 0.8, start: 'top top+=' + bh, end: function () { return '+=' + dist(); }, invalidateOnRefresh: true, anticipatePin: 1,
            onUpdate: function (s) {
              if (bar) bar.style.transform = 'scaleX(' + s.progress.toFixed(4) + ')';
              if (cnt) { var t = '0' + Math.min(3, Math.max(1, Math.round(s.progress * 2.4 + 0.6))); if (cnt.textContent !== t) cnt.textContent = t; }
            } } });
        $$('[data-hx]', hz).forEach(function (el) {
          var v = parseFloat(el.getAttribute('data-hx')) || 10;
          gsap.fromTo(el, { xPercent: v }, { xPercent: -v, ease: 'none', scrollTrigger: { trigger: el.closest('.sp') || el, containerAnimation: tw, start: 'left right', end: 'right left', scrub: true } });
        });
        $$('.sp', hz).forEach(function (sp) {
          ST.create({ trigger: sp, containerAnimation: tw, start: 'left 78%', onEnter: function () { sp.classList.add('in'); } });
        });
        cleanups.push(function () { if (bar) bar.style.transform = ''; });
      } else if (hz) {
        $$('.sp', hz).forEach(function (sp) { ST.create({ trigger: sp, start: 'top 82%', onEnter: function () { sp.classList.add('in'); } }); });
      }

      /* 진료 원칙: 휴대폰에서는 읽는 위치에 따라 빛이 옮겨 갑니다 */
      if (!desk) $$('#princ-list li', page).forEach(function (li, i) {
        ST.create({ trigger: li, start: 'top 62%', end: 'bottom 62%', onToggle: function (s) { if (s.isActive) setPrinc(i); } });
      });

      /* 텐트 그림: 스크롤에 따라 폴대가 바로 서고 천이 반듯해집니다 */
      var tent = $('#tent', page);
      if (tent) {
        var tsec = tent.closest('.tent-sec') || tent;
        gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: desk
            ? { trigger: tsec, start: 'top 45%', end: 'bottom 85%', scrub: 0.8 }
            : { trigger: tsec, start: 'top top', end: 'bottom 80%', scrub: 0.8 } })
          .to('#tent-cloth', { attr: { d: tent.getAttribute('data-to-cloth') } }, 0)
          .to('#tent-pole-a', { attr: { y2: 110 } }, 0)
          .to('#tent-pole-b', { attr: { y2: 110 } }, 0)
          .to('#tent-guy-a', { attr: { y1: 110 } }, 0)
          .to('#tent-guy-b', { attr: { y1: 110 } }, 0)
          .to('.tent-tag-a', { y: 48 }, 0)
          .to('.tent-tag-b', { y: -66 }, 0)
          .fromTo('.tent-after', { opacity: 0 }, { opacity: 1 }, 0.55);
      }

      return function () { cleanups.forEach(function (f) { f(); }); };
    });
  }

  /* ── 쪽 넘김 ── */
  var pages = $$('.page'), navLinks = $$('[data-nav]');
  var current = null, first = true, turning = false;
  var turnEl = null;

  function parse() {
    var parts = (location.hash || '#home').slice(1).split(':');
    var page = d.getElementById(parts[0]);
    if (!page || !page.classList.contains('page')) page = d.getElementById('home');
    return { page: page, anchor: parts[1] };
  }
  function toAnchor(page, id, smooth) {
    var t = id && d.getElementById(id);
    if (t && page.contains(t)) {
      var y = t.getBoundingClientRect().top + window.pageYOffset - barH() - 20;
      window.scrollTo({ top: y, behavior: smooth && !RM ? 'smooth' : 'auto' });
    } else window.scrollTo({ top: 0, behavior: smooth && !RM ? 'smooth' : 'auto' });
  }
  function swap(r) {
    if (mm) { mm.revert(); mm = null; }
    pages.forEach(function (p) { p.hidden = (p !== r.page); });
    current = r.page;
    navLinks.forEach(function (a) {
      if (a.getAttribute('href') === '#' + r.page.id) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    closeMenu();
    d.title = (r.page.id === 'home' ? '소솜피부과' : r.page.getAttribute('data-title') + ' | 소솜피부과') + ' (시안 4 · 지면)';
    body.setAttribute('data-page', r.page.id);
    window.scrollTo(0, 0);
    if (r.page.id === 'home' && !coverDone && !first) { mastTextOn.v = 1; coverFinish(); }
    setupReveals(r.page);
    scenes(r.page);
    if (canAnim) ST.refresh();
    if (r.anchor) toAnchor(r.page, r.anchor, false);
    if (G) G.kick();
    if (r.page.id === 'home') setTimeout(function () { buildMastText(); syncMast(); }, 60);
  }
  function show() {
    var r = parse();
    if (r.page === current) { toAnchor(r.page, r.anchor, true); closeMenu(); return; }
    if (first || !canAnim) { swap(r); first = false; return; }
    if (turning) { swap(r); return; }
    turning = true;
    if (!turnEl) { turnEl = d.createElement('div'); turnEl.className = 'turn'; turnEl.setAttribute('aria-hidden', 'true'); turnEl.innerHTML = '<span class="num"></span><b></b>'; body.appendChild(turnEl); }
    turnEl.firstChild.textContent = r.page.getAttribute('data-folio') || '01';
    turnEl.lastChild.textContent = r.page.id === 'home' ? '소솜피부과' : r.page.getAttribute('data-title');
    closeMenu();
    gsap.timeline({ onComplete: function () { turning = false; turnEl.style.visibility = 'hidden'; } })
      .set(turnEl, { visibility: 'visible' })
      .fromTo(turnEl, { clipPath: 'inset(0% 0% 0% 100%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.6, ease: 'power3.inOut' })
      .fromTo(turnEl.children, { yPercent: 40, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.7, stagger: 0.06, ease: EASE }, 0.15)
      .add(function () { swap(r); }, 0.64)
      .to(turnEl, { clipPath: 'inset(0% 100% 0% 0%)', duration: 0.9, ease: 'power3.inOut' }, 0.85);
  }
  window.addEventListener('hashchange', show);

  /* ── 시작 ── */
  function boot() {
    window.__sosomReady = true;
    show();
    var atHome = current && current.id === 'home' && window.pageYOffset < 40;
    if (atHome) coverIntroImage();
    var go = function () {
      setVars();
      buildMastText();
      if (atHome) coverIntroType(); else { mastTextOn.v = 1; coverFinish(); if (canAnim) gsap.set('.bar', { opacity: 1 }); }
      if (canAnim) ST.refresh();
    };
    /* 제호 글꼴이 준비된 뒤 글자를 올립니다. 오래 걸리면 기다리지 않습니다. */
    var waited = false;
    var once = function () { if (waited) return; waited = true; go(); };
    if (d.fonts && d.fonts.load) {
      Promise.all([d.fonts.load('500 120px "Bodoni Moda"', 'SOM'), d.fonts.load('400 40px "Noto Serif KR"', '한')]).then(once, once);
      setTimeout(once, 1300);
      d.fonts.ready.then(function () { setVars(); buildMastText(); if (canAnim) ST.refresh(); });
    } else once();

    if (canAnim) {
      gsap.ticker.add(syncMast);
      /* 바닥의 큰 제호는 쪽이 바뀌어도 남아 있으므로 한 번만 만듭니다 */
      var fm = $('.foot-mast span');
      if (fm) gsap.fromTo(fm, { xPercent: 3 }, { xPercent: -3, ease: 'none', scrollTrigger: { trigger: '.foot', start: 'top bottom', end: 'bottom bottom', scrub: 0.6 } });
    }
    var rt = 0;
    window.addEventListener('resize', function () {
      clearTimeout(rt);
      rt = setTimeout(function () { setVars(); buildMastText(); syncMast(); }, 180);
    });
  }
  boot();
})();
