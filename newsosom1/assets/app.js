/* 소솜피부과 시안 1 「밤」
   하는 일: 쪽 바꾸기(#이름), 휴대폰 메뉴, 확인 표시 끄기, 첫 화면 문구 후보, 화면에 들어올 때 천천히 나타나기. */
(function () {
  var doc = document.documentElement;
  var pages = [].slice.call(document.querySelectorAll('.page'));
  var navLinks = [].slice.call(document.querySelectorAll('[data-nav]'));
  var menuBtn = document.getElementById('menu-btn');
  var SUFFIX = '소솜피부과 (시안 1 · 밤)';

  function closeMenu() {
    document.body.classList.remove('menu-open');
    if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false');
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
    document.title = page.id === 'home' ? SUFFIX : page.getAttribute('data-title') + ' | ' + SUFFIX;
    var target = parts[1] && document.getElementById(parts[1]);
    if (target && page.contains(target)) target.scrollIntoView();
    else window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', show);
  show();

  if (menuBtn) {
    menuBtn.addEventListener('click', function () {
      var open = document.body.classList.toggle('menu-open');
      menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }

  var cleanBtn = document.getElementById('clean-btn');
  if (cleanBtn) {
    cleanBtn.addEventListener('click', function () {
      var on = document.body.classList.toggle('clean');
      cleanBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
      cleanBtn.textContent = on ? '확인 표시 켜기' : '확인 표시 끄기';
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
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
    items.forEach(function (el) { io.observe(el); });
  }
  doc.classList.add('rv-ready');
})();
