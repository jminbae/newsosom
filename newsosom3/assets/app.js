/* 시안 3 「결」
   1) 쪽 전환: 지금 쪽이 서서히 내려가며 사라진 뒤 새 쪽이 서서히 올라오며 나타납니다.
   2) 등장: .rv 덩어리는 아래에서 올라오고, data-lines 글은 한 줄씩 가려진 틀 안에서 올라옵니다.
   3) 메뉴 줄: 맨 위에서는 투명하고, 내리는 동안에는 숨고, 올리면 반투명한 바탕과 함께 다시 나옵니다.
   4) 스크롤에 묶인 것: 흐르는 큰 글자, 띠 사진, 공간 구역의 사진 바뀜.
   5) 손으로 넘기는 사진 줄, 글자 링크의 글자 바꿔치기, 휴대폰 메뉴.
   이 파일이 돌지 않아도 글과 사진은 모두 보입니다. */
(function () {
  'use strict';

  var d = document.documentElement;
  var ids = ['home', 'about', 'contour', 'skin', 'vitiligo', 'equipment', 'visit'];
  var OUT = 400; /* 사라지는 시간(ms). 나타나는 시간은 style.css의 main 전환 시간입니다. */
  var SITE = '잠실역 피부과 소솜피부과 | 안면윤곽·백반증';
  var rm = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var anim = d.classList.contains('anim') && 'IntersectionObserver' in window;
  var navs = [].slice.call(document.querySelectorAll('[data-nav]'));
  var btn = document.getElementById('menu-btn');
  var timer = 0;
  var lastY = 0;
  var ticking = false;

  function all(sel, root) { return [].slice.call((root || document).querySelectorAll(sel)); }
  function scrollY() { return window.pageYOffset || d.scrollTop || 0; }
  function shown(el) { return !!(el && el.offsetParent !== null); }

  function parse() {
    var h = (location.hash || '#home').slice(1).split(':');
    return { page: ids.indexOf(h[0]) < 0 ? 'home' : h[0], sub: h[1] || '' };
  }

  function mark(page) {
    navs.forEach(function (a) {
      if (a.getAttribute('href') === '#' + page) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    var el = document.getElementById(page);
    var t = el ? el.getAttribute('data-title') : '';
    document.title = t || SITE; /* 쪽마다의 제목은 index.html의 data-title에 적혀 있습니다. */
  }

  /* 카카오 약도는 진료 안내 쪽이 보일 때 한 번만 그립니다. 그리는 함수는 index.html의 지도 자리에 있습니다. */
  function drawMap() {
    if (typeof window.__sosomMap === 'function') { try { window.__sosomMap(); } catch (e) {} }
  }

  /* ── 스크롤에 묶인 움직임 ── */
  var flow = document.querySelector('.flow-track');
  var bands = all('.wide');

  function frame() {
    ticking = false;
    if (rm) return;
    var vh = window.innerHeight || 1;
    if (flow && shown(flow)) {
      var fr = flow.parentNode.getBoundingClientRect();
      if (fr.bottom > 0 && fr.top < vh) {
        var fp = (vh - fr.top) / (vh + fr.height);
        flow.style.transform = 'translate3d(' + (-fp * 26).toFixed(2) + '%,0,0)';
      }
    }
    bands.forEach(function (el) {
      if (!shown(el)) return;
      var r = el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) return;
      var p = ((r.top + r.height / 2) - vh / 2) / (vh / 2 + r.height / 2);
      el.style.setProperty('--p', Math.max(-1, Math.min(1, p)).toFixed(3));
    });
  }

  function onScroll() {
    var y = scrollY();
    d.classList.toggle('scrolled', y > 40);
    if (y < 160 || y < lastY - 5) d.classList.remove('bar-hide');
    else if (y > lastY + 5) d.classList.add('bar-hide');
    lastY = y;
    if (!ticking) {
      ticking = true;
      if (window.requestAnimationFrame) window.requestAnimationFrame(frame); else setTimeout(frame, 16);
    }
  }

  function place(sub, smooth) {
    var el = sub ? document.getElementById(sub) : null;
    var how = smooth && !rm ? 'smooth' : 'auto';
    if (el && shown(el)) {
      el.scrollIntoView({ behavior: how, block: 'start' });
    } else {
      window.scrollTo({ top: 0, left: 0, behavior: how });
    }
    lastY = scrollY();
    onScroll();
  }

  /* ── 등장 ── */
  var io = null;

  function esc(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  /* 글을 화면에 놓인 줄대로 나눕니다. 안에 다른 태그가 있으면 나누지 않고 통째로 보여 줍니다. */
  function splitLines(el) {
    var html = el.innerHTML;
    var br = el.querySelector('br');
    var keepBr = br ? getComputedStyle(br).display !== 'none' : false;
    var parts = html.split(/<br\s*\/?>/i);
    if (parts.join('').indexOf('<') >= 0) return false;
    if (!keepBr) parts = [parts.join(' ')];
    el.__html = html;
    var tmp = document.createElement('div');
    el.innerHTML = parts.map(function (p) {
      tmp.innerHTML = p;
      return (tmp.textContent || '').trim().split(/\s+/).map(function (w) {
        return '<span class="w">' + esc(w) + '</span>';
      }).join(' ');
    }).join('<br>');
    var lines = [];
    var top = null;
    all('.w', el).forEach(function (w) {
      var t = w.offsetTop;
      if (top === null || Math.abs(t - top) > 3) { lines.push([]); top = t; }
      lines[lines.length - 1].push(w.textContent);
    });
    el.innerHTML = lines.map(function (l, i) {
      return '<span class="ln"><span class="li" style="transition-delay:' + (i * 90) + 'ms">' + esc(l.join(' ')) + '</span></span>';
    }).join('');
    return lines.length;
  }

  function restore(el) {
    if (el.__html != null) { el.innerHTML = el.__html; el.__html = null; }
    el.classList.remove('sp', 'go-in');
    el.classList.add('done');
  }

  function playLines(el, delay) {
    var n = splitLines(el);
    if (!n) { el.classList.add('done'); return; }
    el.classList.add('sp');
    void el.offsetWidth;
    setTimeout(function () { el.classList.add('go-in'); }, delay || 0);
    clearTimeout(el.__t);
    el.__t = setTimeout(function () { restore(el); }, (delay || 0) + 1500 + n * 90);
  }

  if (anim) {
    io = new IntersectionObserver(function (entries) {
      var n = 0;
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var el = en.target;
        io.unobserve(el);
        var wait = Math.min(n, 5) * 100;
        n += 1;
        if (el.hasAttribute('data-lines')) {
          playLines(el, wait);
        } else {
          el.style.transitionDelay = wait + 'ms';
          el.classList.add('in');
        }
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.08 });
    all('.rv, [data-lines]').forEach(function (el) { io.observe(el); });

    /* 줄을 나눈 채로 화면 폭이 바뀌면 글이 넘칠 수 있으므로 원래 글로 되돌립니다. */
    window.addEventListener('resize', function () {
      all('[data-lines].sp').forEach(function (el) { clearTimeout(el.__t); restore(el); });
    });
  }

  /* 쪽을 새로 열 때마다 맨 위 글이 차례로 다시 올라오게 합니다. */
  function replayHead(page) {
    if (!io) return;
    var root = document.getElementById(page);
    if (!root) return;
    all('.hero-txt .rv, .hero-txt [data-lines], .phead-txt .rv, .phead-txt [data-lines]', root).forEach(function (el) {
      clearTimeout(el.__t);
      if (el.__html != null) { el.innerHTML = el.__html; el.__html = null; }
      el.classList.remove('in', 'sp', 'go-in', 'done');
      el.style.transitionDelay = '';
      io.observe(el);
    });
  }

  function show(r) {
    d.setAttribute('data-page', r.page);
    mark(r.page);
    drawMap();
    replayHead(r.page);
    place(r.sub, false);
  }

  function setMenu(open) {
    d.classList.toggle('menu-open', open);
    if (open) d.classList.remove('bar-hide');
    if (btn) btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  function go() {
    var r = parse();
    setMenu(false);
    if (r.page === d.getAttribute('data-page') && !d.classList.contains('leaving')) {
      mark(r.page);
      place(r.sub, true);
      return;
    }
    if (rm) { show(r); return; }
    d.classList.add('leaving');
    clearTimeout(timer);
    timer = setTimeout(function () {
      show(parse());
      void d.offsetWidth; /* 보이지 않는 상태를 한 번 그린 뒤에 나타나게 합니다. */
      d.classList.remove('leaving');
    }, OUT);
  }

  window.addEventListener('hashchange', go);
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);

  /* 지금 주소와 같은 링크를 다시 누르면 주소가 바뀌지 않으므로 직접 자리를 옮깁니다. */
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target : null;
    if (!t) return;
    if (t.closest('[data-top]')) {
      window.scrollTo({ top: 0, left: 0, behavior: rm ? 'auto' : 'smooth' });
      return;
    }
    var a = t.closest('a[href^="#"]');
    if (!a) return;
    var href = a.getAttribute('href');
    if (href === location.hash || (href === '#home' && !location.hash)) {
      e.preventDefault();
      go();
    }
  });

  if (btn) {
    btn.addEventListener('click', function () {
      setMenu(!d.classList.contains('menu-open'));
    });
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') setMenu(false);
  });
  window.addEventListener('resize', function () {
    if (window.innerWidth > 820) setMenu(false);
  });

  /* ── 글자 링크: 올리면 글자가 위로 빠지고 같은 글자가 아래에서 들어옵니다. ── */
  if (!rm) {
    all('.go').forEach(function (a) {
      if (a.children.length) return;
      var t = a.textContent;
      a.setAttribute('aria-label', t);
      a.innerHTML = '<span class="sw" aria-hidden="true"><span>' + esc(t) + '</span><span>' + esc(t) + '</span></span>';
    });
  }

  /* ── 공간: 글 세 덩어리가 지나가는 동안 왼쪽 사진이 겹쳐 바뀝니다. ── */
  all('[data-swap]').forEach(function (box) {
    var items = all('li', box);
    var imgs = items.map(function (li) { return li.querySelector('img'); });
    if (!('IntersectionObserver' in window) || items.length < 2 || imgs.indexOf(null) >= 0) return;
    var stage = document.createElement('div');
    stage.className = 'space-stage';
    stage.setAttribute('aria-hidden', 'true');
    var copies = imgs.map(function (img) {
      var c = img.cloneNode(false);
      c.alt = '';
      c.removeAttribute('loading');
      stage.appendChild(c);
      return c;
    });
    box.insertBefore(stage, box.firstChild);
    box.classList.add('swap-on');
    function set(i) {
      items.forEach(function (li, k) { li.classList.toggle('on', k === i); });
      copies.forEach(function (c, k) { c.classList.toggle('on', k === i); });
    }
    set(0);
    var sw = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) set(items.indexOf(en.target));
      });
    }, { rootMargin: '-46% 0px -46% 0px', threshold: 0 });
    items.forEach(function (li) { sw.observe(li); });
  });

  /* ── 사진 줄: 마우스로 잡아 끌어 넘깁니다. 손가락과 키보드는 브라우저의 가로 스크롤을 그대로 씁니다. ── */
  all('[data-drag]').forEach(function (el) {
    var down = false, moved = false, sx = 0, sl = 0;
    el.addEventListener('dragstart', function (e) { e.preventDefault(); });
    el.addEventListener('mousedown', function (e) {
      if (e.button !== 0) return;
      down = true; moved = false; sx = e.clientX; sl = el.scrollLeft;
    });
    window.addEventListener('mousemove', function (e) {
      if (!down) return;
      var dx = e.clientX - sx;
      if (Math.abs(dx) > 3) { moved = true; el.classList.add('dragging'); }
      el.scrollLeft = sl - dx;
    });
    window.addEventListener('mouseup', function () {
      down = false;
      el.classList.remove('dragging');
    });
    el.addEventListener('click', function (e) {
      if (moved) { e.preventDefault(); e.stopPropagation(); }
    }, true);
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

  window.__sosomReady = true;

  /* 첫 표시 */
  var first = parse();
  mark(first.page);
  drawMap();
  if (first.sub) {
    window.addEventListener('load', function () { place(first.sub, false); });
  }
  lastY = scrollY();
  onScroll();
})();
