/* 시안 4 · 지면
   1) 쪽 전환: 지금 쪽이 0.3초에 사라진 뒤 새 쪽이 0.6초에 나타납니다. 스크롤 위치는 보이지 않는 동안 옮깁니다.
   2) 화면에 들어오는 글은 아래에서 올라오고, 사진은 펼쳐지며, 큰 문장은 한 줄씩 올라옵니다.
   3) 머리 줄은 맨 위에서 투명하고, 내려가면 흐린 종이색 바탕이 생기며, 내릴 때 숨고 올릴 때 나옵니다.
   4) 창문 효과: 큰 사진이 틀 안에서 스크롤보다 조금 느리게 움직입니다.
   5) 소솜 이야기의 「걸어온 길」: 화면에 붙은 채 연도가 차례로 바뀝니다(컴퓨터 화면).
   6) 병원 공간 사진 줄을 마우스로 끌어 넘깁니다.
   7) 좁은 화면의 세 줄 버튼 메뉴, 떠 있는 연락 단추. */
(function () {
  'use strict';

  var d = document.documentElement;
  var ids = ['home', 'about', 'contour', 'skin', 'vitiligo', 'equipment', 'visit'];
  /* 쪽별 제목과 설명: 검색 결과와 공유 화면에 보이는 글입니다. 시안이 달라도 값은 같습니다. */
  var titles = {
    home: '잠실역 피부과 소솜피부과 | 안면윤곽·백반증',
    about: '잠실 소솜피부과 의료진 | 김협·배준열 원장',
    contour: '잠실 윤곽보톡스·스컬트라·필러 | 소솜피부과',
    skin: '잠실 리프팅·기미·모공·홍조·스킨젯 | 소솜피부과',
    vitiligo: '잠실 백반증 엑시머 레이저 | 소솜피부과',
    equipment: '피부과 레이저 장비 안내 | 잠실 소솜피부과',
    visit: '소솜피부과 진료시간·주차 | 잠실역 8번 출구'
  };
  var descs = {
    home: '잠실에서 피부과를 찾으신다면, 2008년부터 진료해 온 소솜피부과입니다. 안면윤곽·피부·백반증 진료, 잠실역 8번 출구 잠실시그마타워 4층.',
    about: '진료받기 전에 누가 보는지 확인해 보십시오. 2008년부터 잠실에서 이어 온 소솜피부과의 김협·배준열 원장 약력과 병원 공간입니다.',
    contour: '잠실에서 윤곽보톡스를 알아보신다면, 시술 원리와 기간, 부작용부터 확인하십시오. 스컬트라·필러도 잠실역 소솜피부과에서 진료합니다.',
    skin: '기미, 홍조, 모공, 탄력 고민은 원인에 따라 치료가 다릅니다. 잠실역 8번 출구 소솜피부과가 피부 타입과 생활 습관을 함께 살핍니다.',
    vitiligo: '흰 반점, 백반증인지 먼저 확인하십시오. 2008년부터 잠실에서 백반증을 진료해 온 소솜피부과입니다. 엑시머 레이저·전신 광선치료.',
    equipment: '리프팅, 색소, 홍조, 백반증 치료에 어떤 장비를 쓰는지 궁금하시다면 확인하십시오. 잠실 소솜피부과의 장비와 각 장비의 쓰임, 주의사항입니다.',
    visit: '잠실역 8번 출구 잠실시그마타워 4층. 월·화·수·금 9:30~18:30, 토 9:30~15:00, 목·일 휴진. 토요일 초진 불가. 예약 02-420-3234'
  };
  var metaDesc = document.querySelector('meta[name="description"]');
  var reduce = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var anim = d.classList.contains('anim') && 'IntersectionObserver' in window;
  var bar = document.getElementById('bar');
  var btn = document.getElementById('menu-btn');
  var navLinks = document.querySelectorAll('[data-nav]');
  var pxFigs = document.querySelectorAll('.px');
  var path = document.querySelector('[data-path]');
  var pathItems = path ? path.querySelectorAll('.path-list li') : [];
  var pathMarks = path ? path.querySelectorAll('.path-marks span') : [];
  var pathImg = path ? path.querySelector('.path-fig img') : null;
  var OUT_MS = 300;
  var turn = 0;
  var lastY = 0;
  var ticking = false;
  var quiet = 0;          /* 쪽을 옮긴 직후에는 머리 줄을 숨기지 않습니다 */

  function scrollY() { return window.pageYOffset || d.scrollTop || 0; }

  function parse() {
    var h = (location.hash || '#home').slice(1).split(':');
    return { page: ids.indexOf(h[0]) < 0 ? 'home' : h[0], sub: h[1] || '' };
  }

  function setMeta(page) {
    document.title = titles[page] || titles.home;
    if (metaDesc) metaDesc.setAttribute('content', descs[page] || descs.home);
  }

  function markNav(page) {
    for (var i = 0; i < navLinks.length; i++) {
      var a = navLinks[i];
      if (a.getAttribute('href') === '#' + page) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    }
  }

  /* 걸어온 길: 컴퓨터 화면에서 움직임을 쓸 수 있을 때만 붙박이로 바꿉니다 */
  function pathMode() {
    d.classList.toggle('pathfx', !!path && anim && window.innerWidth > 820 && window.innerHeight > 560);
  }

  function setStep(n) {
    for (var i = 0; i < pathItems.length; i++) pathItems[i].classList.toggle('on', i === n);
    for (var j = 0; j < pathMarks.length; j++) pathMarks[j].classList.toggle('on', j === n);
  }

  function frame() {
    ticking = false;
    var y = scrollY();
    var vh = window.innerHeight || 1;

    if (bar) {
      bar.classList.toggle('solid', y > 24);
      if (Date.now() < quiet || y < 300 || d.classList.contains('menu-open')) bar.classList.remove('away');
      else if (y > lastY + 6) bar.classList.add('away');
      else if (y < lastY - 6) bar.classList.remove('away');
    }
    d.classList.toggle('scrolled', y > vh * 0.8);
    lastY = y;

    if (!anim) return;

    /* 창문 효과 */
    var amp = window.innerWidth > 820 ? 0.08 : 0.04;
    for (var i = 0; i < pxFigs.length; i++) {
      var f = pxFigs[i];
      var r = f.getBoundingClientRect();
      if (!r.height || r.bottom < -80 || r.top > vh + 80) continue;
      var p = (r.top + r.height / 2 - vh / 2) / (vh / 2 + r.height / 2);
      if (p < -1) p = -1; else if (p > 1) p = 1;
      f.style.setProperty('--py', (-p * amp * r.height).toFixed(1) + 'px');
    }

    /* 걸어온 길 */
    if (path && d.classList.contains('pathfx')) {
      var pr = path.getBoundingClientRect();
      if (pr.height) {
        var total = pr.height - vh;
        var q = total > 0 ? -pr.top / total : 0;
        if (q < 0) q = 0; else if (q > 1) q = 1;
        var n = Math.min(pathItems.length - 1, Math.floor(q * pathItems.length));
        setStep(n);
        if (pathImg) pathImg.style.scale = (1 + q * 0.16).toFixed(3);
      }
    }
  }

  function onScroll() {
    if (ticking) return;
    ticking = true;
    (window.requestAnimationFrame || setTimeout)(frame);
  }

  function place(route, smooth) {
    var el = route.sub ? document.getElementById(route.sub) : null;
    quiet = Date.now() + 900;
    if (el) {
      if (smooth && !reduce && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      else el.scrollIntoView();
    } else if (smooth && !reduce && window.scrollTo) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      window.scrollTo(0, 0);
    }
    lastY = scrollY();
    onScroll();
  }

  function show(route, smooth) {
    d.setAttribute('data-page', route.page);
    setMeta(route.page);
    markNav(route.page);
    place(route, smooth);
    /* 지도는 진료 안내 쪽이 보여 폭을 잴 수 있을 때 그립니다(index.html의 지도 자리에 있는 함수) */
    if (route.page === 'visit' && window.__sosomMap) window.__sosomMap();
  }

  function closeMenu() {
    d.classList.remove('menu-open');
    if (btn) btn.setAttribute('aria-expanded', 'false');
  }

  function go() {
    var route = parse();
    var mine = ++turn;
    var same = route.page === d.getAttribute('data-page');
    closeMenu();
    if (reduce || same) {
      d.classList.remove('leaving');
      show(route, same);
      return;
    }
    d.classList.add('leaving');
    setTimeout(function () {
      if (mine !== turn) return;
      show(route, false);
      void d.offsetWidth;            /* 새 쪽이 투명한 상태에서 시작하도록 한 번 그립니다 */
      d.classList.remove('leaving');
    }, OUT_MS);
  }

  window.__sosomRouter = true;
  window.addEventListener('hashchange', go);
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', function () { pathMode(); onScroll(); });

  /* 처음 열 때 */
  (function () {
    var route = parse();
    d.setAttribute('data-page', route.page);
    setMeta(route.page);
    markNav(route.page);
    pathMode();
    setStep(0);
    onScroll();
    if (route.sub) window.addEventListener('load', function () { place(route, false); });
  })();

  /* 세 줄 버튼 메뉴 */
  if (btn) {
    btn.addEventListener('click', function () {
      var open = !d.classList.contains('menu-open');
      d.classList.toggle('menu-open', open);
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    var nav = document.getElementById('nav');
    if (nav) nav.addEventListener('click', function (e) {
      if (e.target && e.target.closest && e.target.closest('a')) closeMenu();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeMenu();
    });
    window.addEventListener('resize', function () {
      if (window.innerWidth > 820) closeMenu();
    });
  }

  /* 맨 위로 */
  var topBtn = document.querySelector('[data-top]');
  if (topBtn) topBtn.addEventListener('click', function () {
    quiet = Date.now() + 900;
    if (!reduce && window.scrollTo) window.scrollTo({ top: 0, behavior: 'smooth' });
    else window.scrollTo(0, 0);
  });

  /* 바닥글이 보이면 떠 있는 단추를 감춥니다 */
  var foot = document.querySelector('.foot');
  if (foot && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      d.classList.toggle('at-foot', entries[entries.length - 1].isIntersecting);
    }, { rootMargin: '0px 0px -80px 0px' }).observe(foot);
  }

  /* 병원 공간 사진 줄: 마우스로 끌어 넘기기 (손가락은 브라우저 기본 스크롤을 씁니다) */
  var reels = document.querySelectorAll('.reel');
  for (var r = 0; r < reels.length; r++) (function (reel) {
    var down = false, startX = 0, startL = 0;
    reel.addEventListener('mousedown', function (e) {
      down = true; startX = e.pageX; startL = reel.scrollLeft;
      reel.classList.add('drag');
      e.preventDefault();
    });
    window.addEventListener('mousemove', function (e) {
      if (down) reel.scrollLeft = startL - (e.pageX - startX);
    });
    window.addEventListener('mouseup', function () {
      if (!down) return;
      down = false;
      reel.classList.remove('drag');
    });
  })(reels[r]);

  /* 서서히 나타나기 */
  var items = document.querySelectorAll('.rv, .ph, .lines.rise');
  if (anim) {
    for (var i = 0; i < items.length; i++) {
      var el = items[i], n = 0, s = el.previousElementSibling;
      if (!el.classList.contains('rv')) continue;
      while (s) { if (s.classList.contains('rv') || s.classList.contains('ph')) n++; s = s.previousElementSibling; }
      if (n) el.style.transitionDelay = Math.min(n, 4) * 150 + 'ms';
    }
    var io = new IntersectionObserver(function (entries) {
      for (var k = 0; k < entries.length; k++) {
        if (entries[k].isIntersecting) {
          entries[k].target.classList.add('in');
          io.unobserve(entries[k].target);
        }
      }
    }, { threshold: 0.06, rootMargin: '0px 0px -12% 0px' });
    /* 사진은 위쪽이 가려진 채 시작하므로, 틀이 화면에 들어서는 때에 맞춰 따로 살핍니다 */
    var ioPh = new IntersectionObserver(function (entries) {
      for (var k = 0; k < entries.length; k++) {
        if (entries[k].isIntersecting) {
          entries[k].target.classList.add('in');
          ioPh.unobserve(entries[k].target);
        }
      }
    }, { threshold: 0, rootMargin: '0px 0px 6% 0px' });
    for (var j = 0; j < items.length; j++) {
      if (items[j].classList.contains('ph')) ioPh.observe(items[j]);
      else io.observe(items[j]);
    }
  } else {
    for (var m = 0; m < items.length; m++) items[m].classList.add('in');
  }
  /* 본문으로 바로 가기: #main은 쪽 이름이 아니므로 주소를 바꾸지 않고 본문으로 초점만 옮깁니다. */
  var skip=document.querySelector('.skip');
  if(skip){skip.addEventListener('click',function(e){
    e.preventDefault();
    var m=document.getElementById('main');
    m.setAttribute('tabindex','-1');
    m.focus({preventScroll:true});
    window.scrollTo(0,0);
  });}

  window.__sosomReady = true;
})();
