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

  /* 첫 화면 문구 후보(검토용) */
  var heroes = [
    ['한 분의 피부를<br>오래 봅니다.', '소솜피부과는 2008년부터 잠실에서 진료해 왔습니다. 오래 치료해야 하는 백반증도, 해마다 조금씩 달라지는 얼굴도 긴 시간을 두고 살핍니다.'],
    ['평생 믿고 맡길 수 있는,<br>내 인생 피부과', '김협 원장이 진료실에서 지켜 온 다짐입니다. 2008년부터 잠실에서 백반증과 안면윤곽, 피부를 진료합니다.'],
    ['십 년 뒤를 기준으로<br>진료합니다.', '오늘 한 번의 변화보다 십 년 뒤의 피부와 얼굴을 먼저 생각합니다. 가족에게 권할 수 없는 시술은 하지 않습니다.'],
    ['과하지 않게,<br>자연스럽게.', '주름을 다 지우지 않고 표정을 남깁니다. 필요한 만큼만 권하고, 변화는 경과를 보면서 천천히 쌓아 갑니다.'],
    ['나의 인생 피부과,<br>소솜', '2008년부터 잠실에서 백반증과 안면윤곽, 피부를 진료합니다. 오래 다니실 수 있는 피부과가 되려고 합니다.']
  ];
  var heroBtns = [].slice.call(document.querySelectorAll('[data-hero]'));
  heroBtns.forEach(function (b) {
    b.addEventListener('click', function () {
      var h = heroes[+b.getAttribute('data-hero')];
      document.getElementById('hero-h').innerHTML = h[0];
      document.getElementById('hero-p').textContent = h[1];
      heroBtns.forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
    });
  });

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
