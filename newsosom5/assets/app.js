/* 소솜피부과 시안 5 「안개」
   하는 일: 쪽 바꾸기(#이름), 휴대폰 메뉴, 첫 화면에서 머리를 사진 위에 얹기, 화면에 들어올 때 천천히 나타나기. */
(function () {
  var doc = document.documentElement;
  var pages = [].slice.call(document.querySelectorAll('.page'));
  var navLinks = [].slice.call(document.querySelectorAll('[data-nav]'));
  var menuBtn = document.getElementById('menu-btn');
  var SUFFIX = '소솜피부과 (시안 5 · 안개)';

  function closeMenu() {
    document.body.classList.remove('menu-open');
    if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false');
  }

  function onScroll() {
    document.body.classList.toggle('scrolled', window.pageYOffset > 24);
  }

  function show() {
    var parts = (location.hash || '#home').slice(1).split(':');
    var page = document.getElementById(parts[0]);
    if (!page || !page.classList.contains('page')) page = document.getElementById('home');
    pages.forEach(function (p) { p.hidden = (p !== page); });
    navLinks.forEach(function (a) {
      if (a.getAttribute('href') === '#' + page.id) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    closeMenu();
    document.body.classList.toggle('is-home', page.id === 'home');
    document.title = page.id === 'home' ? SUFFIX : page.getAttribute('data-title') + ' | ' + SUFFIX;
    var target = parts[1] && document.getElementById(parts[1]);
    if (target && page.contains(target)) {
      /* 접어 둔 약력 안의 자리로 갈 때는 먼저 펼칩니다. */
      for (var el = target; el && el !== page; el = el.parentNode) {
        if (el.tagName === 'DETAILS') el.open = true;
      }
      target.scrollIntoView();
    } else {
      window.scrollTo(0, 0);
    }
    onScroll();
  }
  window.addEventListener('hashchange', show);
  window.addEventListener('scroll', onScroll, { passive: true });
  show();

  /* 지금 보는 쪽의 메뉴를 다시 눌러도 휴대폰 메뉴가 닫히게 합니다. */
  [].forEach.call(document.querySelectorAll('.nav a'), function (a) { a.addEventListener('click', closeMenu); });

  if (menuBtn) {
    menuBtn.addEventListener('click', function () {
      var open = document.body.classList.toggle('menu-open');
      menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }

  /* 화면에 들어올 때 한 번 천천히 나타납니다. */
  var items = [].slice.call(document.querySelectorAll('[data-rv]'));
  if (!('IntersectionObserver' in window)) {
    doc.classList.add('rv-all');
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.04 });
    items.forEach(function (el) { io.observe(el); });
  }
  doc.classList.add('rv-ready');
})();
