/* 소솜피부과 시안 5 「산책」
   쪽 전환(천천히 사라지고 나타남), 스크롤에 맞춰 나타나기, 첫 화면 사진 바꾸기,
   가운데 한 장이 또렷한 공간 사진 넘기기, 사진 창 속 느린 이동, 연도 굴러 올라오기 */
(function () {
  'use strict';

  var root = document.documentElement;
  var main = document.querySelector('main');
  var top = document.querySelector('.top');
  var nav = document.getElementById('nav');
  var menuBtn = document.getElementById('menu-btn');
  var quick = document.getElementById('quick');
  var pages = {};
  var still = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var current = null;
  var timer = null;

  function each(list, fn) { Array.prototype.forEach.call(list, fn); }

  each(document.querySelectorAll('.page'), function (p) { pages[p.id] = p; });

  /* ── 스크롤에 맞춰 나타나기: 한 번에 보이는 것들은 0.12초씩 차례로 ── */
  var io = null;
  if ('IntersectionObserver' in window && !still) {
    io = new IntersectionObserver(function (entries) {
      var n = 0;
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        var own = parseFloat(e.target.getAttribute('data-d')) || 0;
        e.target.style.setProperty('--dl', (own * 100 + Math.min(n, 4) * 120) + 'ms');
        e.target.classList.add('in');
        io.unobserve(e.target);
        if (!own) n += 1;
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  }
  function arm(page) {
    each(page.querySelectorAll('[data-rv]'), function (el) {
      if (!io) { el.classList.add('in'); return; }
      el.classList.remove('in');
      el.style.removeProperty('--dl');
      io.observe(el);
    });
  }

  /* ── 연도 굴러 올라오기: 세 해 앞에서부터 올라와 그 해에 멈춥니다 ── */
  if (io) {
    each(document.querySelectorAll('.yr'), function (el) {
      var y = parseInt(el.textContent, 10);
      if (!y) return;
      var inner = document.createElement('span');
      inner.className = 'yr-in';
      inner.setAttribute('aria-hidden', 'true');
      for (var k = 3; k >= 0; k -= 1) {
        var s = document.createElement('span');
        s.textContent = String(y - k);
        inner.appendChild(s);
      }
      el.textContent = '';
      /* 같은 해가 바로 아래 문장에 적혀 있어, 화면 낭독기는 이 큰 숫자를 건너뜁니다 */
      el.setAttribute('aria-hidden', 'true');
      el.appendChild(inner);
    });
  }

  /* ── 쪽 전환 ── */
  function route() {
    var h = '';
    try { h = decodeURIComponent(location.hash.replace(/^#/, '')); } catch (err) { h = ''; }
    var parts = h.split(':');
    var known = Object.prototype.hasOwnProperty.call(pages, parts[0]);
    return { id: known ? parts[0] : 'home', anchor: known ? parts[1] : null };
  }
  function jump(anchor, smooth) {
    var el = anchor ? document.getElementById(anchor) : null;
    if (el) {
      /* 접힌 곳 안에 있는 자리로 갈 때는 먼저 펼칩니다 */
      var d = el.closest ? el.closest('details') : null;
      if (d) d.open = true;
    }
    root.style.scrollBehavior = smooth && !still ? 'smooth' : 'auto';
    if (el) { el.scrollIntoView(); } else { window.scrollTo(0, 0); }
    root.style.scrollBehavior = '';
  }
  function swap(r) {
    Object.keys(pages).forEach(function (k) { pages[k].classList.toggle('on', k === r.id); });
    current = r.id;
    /* 쪽마다 검색 결과에 보일 제목을 따로 둡니다(각 쪽의 data-title) */
    document.title = pages[r.id].getAttribute('data-title') || '소솜피부과';
    each(nav.querySelectorAll('[data-nav]'), function (a) {
      if (a.getAttribute('href') === '#' + r.id) { a.setAttribute('aria-current', 'page'); }
      else { a.removeAttribute('aria-current'); }
    });
    jump(r.anchor, false);
    arm(pages[r.id]);
    onScroll();
    /* 카카오맵 약도는 진료 안내 쪽이 보이는 때에 그 크기에 맞춰 그립니다(index.html의 지도 자리 참고) */
    if (r.id === 'visit' && typeof window.sosomMap === 'function') window.sosomMap();
  }
  function go(first) {
    var r = route();
    closeMenu();
    if (r.id === current) { jump(r.anchor, true); return; }
    clearTimeout(timer);
    if (first || still) { swap(r); return; }
    main.classList.add('out');
    timer = setTimeout(function () {
      swap(r);
      void main.offsetWidth;
      main.classList.remove('out');
    }, 460);
  }

  /* ── 사진 창 속 느린 이동: 창은 그대로이고 안의 사진만 조금 늦게 따라옵니다 ── */
  var pars = document.querySelectorAll('[data-par]');
  function parallax() {
    if (still) return;
    var vh = window.innerHeight || 1;
    each(pars, function (fig) {
      if (!fig.offsetParent) return;
      var b = fig.getBoundingClientRect();
      if (b.bottom < -80 || b.top > vh + 80) return;
      var p = ((b.top + b.height / 2) - vh / 2) / (vh / 2 + b.height / 2);
      if (p > 1) p = 1; else if (p < -1) p = -1;
      var img = fig.querySelector('img');
      if (img) img.style.setProperty('--py', (-p * b.height * 0.07).toFixed(1) + 'px');
    });
  }

  /* ── 머리 줄 바탕, 맨 위로 단추 ── */
  var ticking = false;
  function onScroll() {
    var y = window.pageYOffset;
    top.classList.toggle('solid', y > 40);
    if (quick) quick.classList.toggle('far', y > 700);
    parallax();
  }
  function onScrollRaf() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () { ticking = false; onScroll(); });
  }
  window.addEventListener('scroll', onScrollRaf, { passive: true });
  window.addEventListener('resize', function () {
    if (window.innerWidth > 820) closeMenu();
    onScrollRaf();
  });
  if (quick) {
    var topBtn = quick.querySelector('[data-top]');
    if (topBtn) {
      topBtn.addEventListener('click', function () {
        root.style.scrollBehavior = still ? 'auto' : 'smooth';
        window.scrollTo(0, 0);
        root.style.scrollBehavior = '';
      });
    }
  }

  /* ── 휴대폰 메뉴 ── */
  function setMenu(open) {
    nav.classList.toggle('open', open);
    top.classList.toggle('menu-open', open);
    menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    menuBtn.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴');
    document.body.style.overflow = open ? 'hidden' : '';
  }
  function closeMenu() { setMenu(false); }
  menuBtn.addEventListener('click', function () {
    setMenu(!nav.classList.contains('open'));
  });
  nav.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('a')) closeMenu();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeMenu();
  });

  /* ── 첫 화면 사진 바꾸기: 한 장에 6초, 1.5초에 걸쳐 겹쳐 바뀝니다 ── */
  var slides = document.querySelectorAll('.hero .slide');
  var at = 0;
  if (slides.length > 1 && !still) {
    setInterval(function () {
      if (document.hidden || current !== 'home' || window.pageYOffset > window.innerHeight) return;
      slides[at].classList.remove('on');
      at = (at + 1) % slides.length;
      slides[at].classList.add('on');
      /* 글자 자리가 짙은 사진이면 글자를 밝게 바꿉니다 */
      slides[at].parentNode.classList.toggle('dk', slides[at].getAttribute('data-tone') === 'dark');
    }, 6000);
  }

  /* ── 공간 사진 넘기기: 가운데 한 장만 또렷하고, 5초마다 저절로 넘어갑니다 ── */
  each(document.querySelectorAll('[data-stage]'), function (stage) {
    var track = stage.querySelector('.stage-track');
    var rooms = stage.querySelectorAll('.room');
    var n = rooms.length;
    if (!track || n < 3) return;
    /* 이 사진 줄이 놓인 쪽이 열려 있을 때만 저절로 넘어갑니다 */
    var owner = stage.closest ? stage.closest('.page') : null;
    var half = Math.floor(n / 2);
    var cur = 0;
    var seen = false;
    var hover = false;
    var auto = null;
    var drag = null;
    var moved = false;

    function paint() {
      each(rooms, function (room, i) {
        var d = ((i - cur) % n + n) % n;
        if (d > half) d -= n;
        var a = Math.abs(d);
        room.style.setProperty('--d', d);
        room.style.setProperty('--sc', a === 0 ? 1 : 0.75);
        room.style.setProperty('--op', a === 0 ? 1 : (a === 1 ? 0.3 : 0));
        room.classList.toggle('now', a === 0);
        if (a === 0) { room.removeAttribute('aria-hidden'); } else { room.setAttribute('aria-hidden', 'true'); }
      });
    }
    function step(dir) {
      cur = ((cur + dir) % n + n) % n;
      paint();
    }
    function play() {
      clearInterval(auto);
      if (still) return;
      auto = setInterval(function () {
        if (!seen || hover || drag || document.hidden || (owner && current !== owner.id)) return;
        step(1);
      }, 5000);
    }

    stage.classList.add('live');
    paint();
    play();

    each(stage.querySelectorAll('.stage-nav button'), function (b) {
      b.addEventListener('click', function () {
        step(b.getAttribute('data-dir') === '-1' ? -1 : 1);
        play();
      });
    });

    stage.addEventListener('mouseenter', function () { hover = true; });
    stage.addEventListener('mouseleave', function () { hover = false; });

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        es.forEach(function (e) { seen = e.isIntersecting; });
      }, { threshold: 0.3 }).observe(stage);
    } else {
      seen = true;
    }

    /* 끌어서 넘기기. 옆 사진을 누르면 그 사진이 가운데로 옵니다. */
    track.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      drag = { x: e.clientX, y: e.clientY, dx: 0, id: e.pointerId, lock: false };
      moved = false;
    });
    track.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      var dx = e.clientX - drag.x;
      var dy = e.clientY - drag.y;
      if (!drag.lock) {
        if (Math.abs(dx) < 8) return;
        if (Math.abs(dy) > Math.abs(dx)) { drag = null; return; }
        drag.lock = true;
        moved = true;
        track.classList.add('drag');
        try { track.setPointerCapture(e.pointerId); } catch (err) { /* 일부 브라우저에서는 잡지 못해도 그대로 둡니다 */ }
      }
      drag.dx = dx;
      track.style.transform = 'translate3d(' + (dx * 0.6).toFixed(1) + 'px,0,0)';
    });
    function end(e) {
      if (!drag || (e && e.pointerId !== drag.id)) return;
      var dx = drag.dx;
      var locked = drag.lock;
      drag = null;
      if (!locked) return;
      track.classList.remove('drag');
      track.style.transform = '';
      if (Math.abs(dx) > 48) { step(dx < 0 ? 1 : -1); play(); }
    }
    track.addEventListener('pointerup', end);
    track.addEventListener('pointercancel', end);
    track.addEventListener('click', function (e) {
      if (moved) { moved = false; return; }
      var room = e.target.closest ? e.target.closest('.room') : null;
      if (!room || room.classList.contains('now')) return;
      var d = parseInt(room.style.getPropertyValue('--d'), 10);
      if (d) { step(d > 0 ? 1 : -1); play(); }
    });
  });

  /* 본문으로 바로 가기: #main은 쪽 이름이 아니므로 주소를 바꾸지 않고 본문으로 초점만 옮깁니다. */
  var skip=document.querySelector('.skip');
  if(skip){skip.addEventListener('click',function(e){
    e.preventDefault();
    var m=document.getElementById('main');
    m.setAttribute('tabindex','-1');
    m.focus({preventScroll:true});
    window.scrollTo(0,0);
  });}

  window.addEventListener('hashchange', function () { go(false); });
  window.__sosom = true;
  go(true);
  /* 첫 사진이 아주 천천히 제자리로 가라앉습니다 */
  requestAnimationFrame(function () {
    requestAnimationFrame(function () { root.classList.add('go'); });
  });
})();
