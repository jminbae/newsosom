/* 소솜피부과 시안 2 「결」 — 화면 동작 */
(function () {
  'use strict';
  var W = window, D = document, G = W.Gyeol;
  var root = D.documentElement;
  function $(s, c) { return (c || D).querySelector(s); }
  function $$(s, c) { return [].slice.call((c || D).querySelectorAll(s)); }

  /* ── 검토용 띠: 확인 표시 끄기/켜기 ── */
  var cleanBtn = $('#clean-btn');
  if (cleanBtn) cleanBtn.addEventListener('click', function () {
    var on = D.body.classList.toggle('clean');
    cleanBtn.textContent = on ? '확인 표시 켜기' : '확인 표시 끄기';
    cleanBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
  function barH() { var d = $('.draft'); root.style.setProperty('--bar', (d ? d.offsetHeight : 0) + 'px'); }
  barH(); W.addEventListener('resize', barH);

  /* ── 쪽 바꾸기 (주소 뒤 #이름) ── */
  var pages = $$('.page'), navLinks = $$('[data-nav]'), menuBtn = $('#menu-btn'), topBar = $('#top');
  function closeMenu() { D.body.classList.remove('menu-open'); if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false'); }
  function show() {
    var parts = (location.hash || '#home').slice(1).split(':');
    var page = D.getElementById(parts[0]);
    if (!page || !page.classList.contains('page')) page = D.getElementById('home');
    pages.forEach(function (p) { p.classList.toggle('on', p === page); });
    navLinks.forEach(function (a) {
      if (a.getAttribute('href') === '#' + page.id) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    closeMenu();
    D.title = (page.id === 'home' ? '' : page.getAttribute('data-title') + ' | ') + '소솜피부과 (시안 2 · 결)';
    var target = parts[1] && D.getElementById(parts[1]);
    if (target && page.contains(target)) target.scrollIntoView(); else W.scrollTo(0, 0);
    var ph = $('.phead', page);
    if (ph) { ph.classList.remove('in'); W.requestAnimationFrame(function () { W.requestAnimationFrame(function () { ph.classList.add('in'); }); }); }
    if (topBar) topBar.classList.remove('stuck', 'off');
    if (G) G.refresh();
  }
  W.addEventListener('hashchange', show);
  if (menuBtn) menuBtn.addEventListener('click', function () {
    var open = D.body.classList.toggle('menu-open');
    menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
  });

  /* ── 머리: 내려가면 숨고, 올라가면 얇게 붙습니다 ── */
  var lastY = 0, tick = 0;
  function onScroll() {
    tick = 0;
    var y = W.scrollY || W.pageYOffset, th = W.innerHeight * 0.6;
    if (!topBar) return;
    if (y > th) {
      if (!topBar.classList.contains('stuck')) {
        topBar.classList.add('stuck', 'off', 'snap');
        W.requestAnimationFrame(function () { W.requestAnimationFrame(function () { topBar.classList.remove('snap'); }); });
      } else if (y < lastY - 6) topBar.classList.remove('off');
      else if (y > lastY + 6 && !D.body.classList.contains('menu-open')) topBar.classList.add('off');
    } else topBar.classList.remove('stuck', 'off');
    lastY = y;
  }
  W.addEventListener('scroll', function () { if (!tick) tick = W.requestAnimationFrame(onScroll); }, { passive: true });

  if (!G) { show(); return; } // 선 그림 엔진이 없으면 글만 보여 줍니다

  var noise = G.noise, clamp = G.clamp, lerp = G.lerp, sstep = G.sstep, COL = G.COL, RM = G.RM;
  if (RM) root.classList.add('rm');
  function para(x, y, cx, cy, rx, ry) { var dx = (x - cx) / rx, dy = (y - cy) / ry, q = 1 - dx * dx - dy * dy; return q > 0 ? q : 0; }
  function smax(a, b, k) { var h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; }
  function paperFade(ctx, cx, cy, rx, ry, a, col) {
    ctx.save(); ctx.globalAlpha = 1;
    ctx.translate(cx, cy); ctx.scale(rx, ry);
    var gr = ctx.createRadialGradient(0, 0, 0, 0, 0, 1), c = col || COL.paper;
    gr.addColorStop(0, G.rgba(c, a)); gr.addColorStop(0.55, G.rgba(c, a * 0.82)); gr.addColorStop(1, G.rgba(c, 0));
    ctx.fillStyle = gr; ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  function f1(v) { return Math.round(v * 10) / 10; }
  function spline(pts, closed) {
    var n = pts.length, d = 'M' + f1(pts[0][0]) + ' ' + f1(pts[0][1]), i, p0, p1, p2, p3;
    for (i = 0; i < (closed ? n : n - 1); i++) {
      p0 = pts[(i - 1 + n) % n]; p1 = pts[i]; p2 = pts[(i + 1) % n]; p3 = pts[(i + 2) % n];
      if (!closed) { if (i === 0) p0 = p1; if (i === n - 2) p3 = p2; }
      d += 'C' + f1(p1[0] + (p2[0] - p0[0]) / 6) + ' ' + f1(p1[1] + (p2[1] - p0[1]) / 6) + ' ' + f1(p2[0] - (p3[0] - p1[0]) / 6) + ' ' + f1(p2[1] - (p3[1] - p1[1]) / 6) + ' ' + f1(p2[0]) + ' ' + f1(p2[1]);
    }
    return d + (closed ? 'Z' : '');
  }
  function blobPts(cx, cy, R, seed, k, sx, sy) {
    var pts = [], n = 14, i, a, r;
    for (i = 0; i < n; i++) {
      a = i / n * Math.PI * 2;
      r = R * (1 + (k == null ? 0.26 : k) * noise(Math.cos(a) * 1.3 + seed * 3.1, Math.sin(a) * 1.3 + seed, seed * 0.7));
      pts.push([cx + Math.cos(a) * r * (sx || 1.12), cy + Math.sin(a) * r * (sy || 0.92)]);
    }
    return pts;
  }
  function tracePts(ctx, pts) {
    var n = pts.length, i, p0, p1, p2, p3;
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (i = 0; i < n; i++) {
      p0 = pts[(i - 1 + n) % n]; p1 = pts[i]; p2 = pts[(i + 1) % n]; p3 = pts[(i + 2) % n];
      ctx.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
    }
    ctx.closePath();
  }

  /* ════════ 선 그림의 모양들 ════════ */
  var P = {};

  // 첫 화면: 뺨에서 턱, 목으로 이어지는 굴곡. 가려지는 선을 지워 입체로 보이게 합니다.
  P.hero = {
    relief: true,
    angle: function (g) { return g.mob ? -0.05 : -0.035; },
    gap: function (g) { return g.mob ? 4.6 : 5; },
    accent: function (g) { return g.mob ? 0.62 : 0.6; },
    alpha: 0.64, width: 0.9, vary: true, haze: 0.42, padT: 0.03, padB: 0.46,
    base: function (u, d, g) {
      if (g.mob) return smax(smax(
        para(u, d, 0.92, 0.80, 0.70, 0.34),
        para(u, d, 0.42, 0.93, 0.40, 0.2) * 0.46, 0.3),
        para(u, d, 1.1, 1.22, 0.7, 0.3) * 0.62, 0.3);
      return smax(smax(
        para(u, d, 0.86, 0.80, 0.40, 0.56),
        para(u, d, 0.60, 1.00, 0.24, 0.30) * 0.5, 0.3),
        para(u, d, 1.04, 1.30, 0.42, 0.36) * 0.7, 0.3);
    },
    flow: function (u, d, t) { return noise(u * 1.5 + 4.2, d * 2.1 - 1.3, t * 0.05) + 0.3 * noise(u * 3.4 - 2.0, d * 5.0 + 7.0, t * 0.08); },
    A: function (g, p, t) { return g.h * (g.mob ? 0.34 : 0.5) * (1 - 0.86 * p) * (1 + 0.03 * Math.sin(t * 0.42)); },
    B: function (g, p) { return g.h * 0.03 * (1 - 0.5 * p); },
    after: function (ctx, g) {
      if (g.mob) paperFade(ctx, g.w * 0.3, g.h * 0.93, g.w * 1.0, g.h * 0.2, 0.86);
      else paperFade(ctx, g.w * 0.1, g.h * 0.93, g.w * 0.5, g.h * 0.3, 0.82);
    }
  };

  // 쪽 머리 그림들 ─ 같은 방식, 다른 굴곡
  function headFade(ctx, g, col) {
    if (g.mob) paperFade(ctx, g.w * 0.3, g.h * 0.86, g.w * 1.05, g.h * 0.36, 0.9, col);
    else paperFade(ctx, g.w * 0.16, g.h * 0.84, g.w * 0.56, g.h * 0.46, 0.88, col);
  }
  function reliefHead(base, o) {
    o = o || {};
    return {
      relief: true, angle: o.angle == null ? -0.03 : o.angle,
      gap: function (g) { return g.mob ? 4.8 : 5.4; },
      accent: o.accent == null ? 0.56 : o.accent, alpha: 0.6, width: 0.9, vary: true, haze: 0.45, padT: 0.03, padB: 0.5,
      base: base,
      flow: function (u, d, t) { return noise(u * 1.4 + (o.seed || 1), d * 2.0 + 2.2, t * 0.05); },
      A: function (g, p, t) { return g.h * (g.mob ? (o.Am || 0.3) : (o.A || 0.46)) * (1 + 0.03 * Math.sin(t * 0.4)); },
      B: function (g) { return g.h * 0.026; },
      after: function (ctx, g, p, t, self) { headFade(ctx, g); if (o.after) o.after(ctx, g, p, t, self); }
    };
  }
  // 소솜 이야기: 한 소솜, 두 소솜, 세 소솜 — 차례로 높아지는 세 번의 솟음
  P['h-about'] = reliefHead(function (u, d, g) {
    if (g.mob) return Math.max(para(u, d, 0.30, 0.72, 0.2, 0.2) * 0.5, para(u, d, 0.62, 0.72, 0.21, 0.22) * 0.76, para(u, d, 0.95, 0.72, 0.22, 0.25));
    return Math.max(para(u, d, 0.50, 0.9, 0.105, 0.36) * 0.42, para(u, d, 0.70, 0.9, 0.11, 0.4) * 0.7, para(u, d, 0.905, 0.9, 0.118, 0.44));
  }, { A: 0.56, Am: 0.3, seed: 3, accent: 0.52 });
  // 안면윤곽: 광대와 턱
  P['h-contour'] = reliefHead(function (u, d, g) {
    if (g.mob) return smax(para(u, d, 0.74, 0.7, 0.5, 0.3), para(u, d, 1.05, 1.0, 0.6, 0.3) * 0.8, 0.3);
    return smax(smax(para(u, d, 0.70, 0.84, 0.21, 0.52), para(u, d, 0.93, 1.0, 0.25, 0.5) * 0.74, 0.25), para(u, d, 0.52, 1.12, 0.2, 0.34) * 0.4, 0.3);
  }, { A: 0.5, Am: 0.3, seed: 6, accent: 0.6 });

  // 백반증: 선이 비어 있는 섬
  var ISL = [[0.71, 0.34, 0.115, 1], [0.895, 0.56, 0.07, 2], [0.565, 0.6, 0.05, 3], [0.80, 0.80, 0.085, 4], [0.97, 0.2, 0.06, 5]];
  var ISLM = [[0.70, 0.30, 0.2, 1], [0.30, 0.46, 0.11, 2], [0.86, 0.56, 0.13, 4]];
  P['h-vitiligo'] = {
    angle: -0.05, gap: function (g) { return g.mob ? 5 : 5.6; }, alpha: 0.5, width: 0.85, vary: true, accent: function (g) { return g.mob ? 0.43 : 0.47; },
    disp: function (x, y, t, p, g) { return g.m * 0.03 * noise(x / g.w * 1.6 + 2, y / g.h * 2.2, t * 0.05); },
    after: function (ctx, g, p, t) {
      var L = g.mob ? ISLM : ISL, i, b, pts;
      for (i = 0; i < L.length; i++) {
        b = L[i];
        pts = blobPts(b[0] * g.w, b[1] * g.h, b[2] * g.M * (1 + 0.025 * Math.sin(t * 0.3 + i)), b[3] + t * 0.004, 0.3);
        tracePts(ctx, pts);
        ctx.fillStyle = COL.paper; ctx.fill();
        ctx.setLineDash([3, 3.5]); ctx.strokeStyle = COL.ink; ctx.globalAlpha = 0.85; ctx.lineWidth = 0.9; ctx.stroke(); ctx.setLineDash([]);
        // 섬 안을 조금씩 채워 가는 빗금
        ctx.save(); ctx.clip();
        var R = b[2] * g.M * 1.3, cx = b[0] * g.w, cy = b[1] * g.h, k, n = Math.floor(R * 2 / 7), fillTo = 0.34 + 0.12 * i;
        ctx.globalAlpha = 0.62; ctx.lineWidth = 0.8; ctx.beginPath();
        for (k = 0; k < n * fillTo; k++) { var yy = cy + R - k * 7; ctx.moveTo(cx - R, yy + 12); ctx.lineTo(cx + R, yy - 12); }
        ctx.stroke(); ctx.restore(); ctx.globalAlpha = 1;
      }
      headFade(ctx, g);
    }
  };

  // 피부: 깊이에 따라 달라지는 층의 선
  function strata(x, y, t, g, k) {
    var v = y / g.h, a = sstep(0.0, 0.3, v) * (1 - sstep(0.34, 0.44, v)), b = sstep(0.36, 0.46, v) * (1 - sstep(0.68, 0.78, v));
    var fine = noise(x * 0.018, y * 0.05, t * 0.06) * 7 + noise(x * 0.06, y * 0.11, 3) * 2.4;
    var row = Math.floor(y / 30), lob = -Math.abs(Math.sin(x * 0.019 * k + row * 1.9 + noise(row, 1, 1) * 3)) * 15 + 7;
    return a * fine + b * lob;
  }
  P['h-skin'] = {
    angle: 0, gap: function (g) { return g.mob ? 5 : 5.6; }, alpha: 0.52, width: 0.85, vary: true, accent: 0.36, padS: 0.04,
    disp: function (x, y, t, p, g) { return strata(x, y, t, g, g.mob ? 1.6 : 1); },
    after: function (ctx, g) { headFade(ctx, g); }
  };

  // 진료 안내: 모든 선이 한 곳으로 모입니다
  P['h-visit'] = {
    angle: 0, gap: function (g) { return g.mob ? 7 : 8; }, alpha: 0.5, width: 0.85, vary: true, padS: 0.3,
    warp: function (s, u, g) { var c = g.mob ? 0.74 : 0.78, k = Math.abs(u - c) / (u < c ? c : 1 - c); return s * (0.035 + 0.965 * Math.pow(clamp(k, 0, 1), 1.7)) - g.h * (g.mob ? 0.08 : 0.06); },
    disp: function (x, y, t, p, g) { return g.m * 0.014 * noise(x / g.w * 2, y / g.h * 3, t * 0.06); },
    after: function (ctx, g) {
      var x = g.w * (g.mob ? 0.74 : 0.78), y = g.h * (g.mob ? 0.42 : 0.44);
      ctx.fillStyle = COL.terra; ctx.beginPath(); ctx.arc(x, y, g.mob ? 6 : 8, 0, 7); ctx.fill();
      ctx.strokeStyle = COL.ink; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, g.mob ? 17 : 24, 0, 7); ctx.stroke();
      headFade(ctx, g);
    }
  };

  // 구역 사이 띠: 선의 다발이 조였다 풀립니다
  P.seam = {
    angle: 0, gap: 5.2, alpha: 0.55, width: 0.85, vary: true, padS: 0.02, accent: 0.5,
    warp: function (s, u, g, p) { return s * (0.12 + 1.5 * Math.pow(0.5 + 0.5 * Math.sin((u * 1.25 - p * 1.6 + 0.15) * Math.PI * 2), 1.4)); },
    disp: function (x, y, t, p, g) { return 5 * noise(x / g.w * 3, y * 0.02, t * 0.08); }
  };
  P.foot = {
    angle: -0.04, gap: 9, alpha: 0.3, width: 0.8, padS: 0.1,
    disp: function (x, y, t, p, g) { return g.m * 0.12 * noise(x / g.w * 1.2 + 9, y / g.h * 1.4, t * 0.04); }
  };

  // 결 표본: 시술과 증상마다 다른 선
  function sw(o) { o.alpha = o.alpha || 0.56; o.width = o.width || 0.85; o.live = !!o.live; o.gap = o.gap || 6; o.vary = true; return o; }
  P['sw-calm'] = sw({ angle: -0.06, disp: function (x, y, t, p, g) { return 9 * noise(x / g.w * 1.6, y / g.h * 2.4, 2); } });
  P['sw-botox'] = sw({ // 왼쪽의 긴장을 오른쪽에서 절반쯤 덜어 냅니다
    angle: 0, gap: 6.5, accent: 0.5,
    disp: function (x, y, t, p, g) { var u = x / g.w; return lerp(1, 0.42, sstep(0.2, 0.9, u)) * (7 * noise(x * 0.045, y * 0.03, 4) + 3 * noise(x * 0.12, y * 0.05, 8)); }
  });
  P['sw-sculptra'] = { // 서서히 차오르는 볼륨
    relief: true, angle: 0, gap: 5, alpha: 0.6, width: 0.85, vary: true, padT: 0.02, padB: 0.4, live: false, accent: 0.62,
    base: function (u, d) { return para(u, d, 0.52, 0.84, 0.4, 0.52); },
    A: function (g) { return g.h * 0.3; }, B: function () { return 0; }
  };
  P['sw-jet'] = sw({ // 바늘 없이 가늘게 분사합니다
    angle: Math.PI / 2, gap: 7, dash: [1.5, 5], width: 1.1, alpha: 0.75, padS: 0.0,
    warp: function (s, tt) { return s * (0.06 + 1.05 * Math.pow(clamp(tt, 0, 1), 1.25)); }
  });
  P['sw-lift'] = sw({ angle: 0, gap: 5.4, accent: 0.22, padS: 0.03, disp: function (x, y, t, p, g) { return strata(x, y, 2, g, 2.4) * 0.8; } });
  P['sw-pore'] = { // 모공: 작은 오목한 자리들
    relief: true, angle: 0, gap: 5, alpha: 0.6, width: 0.85, vary: true, padT: 0.04, padB: 0.1, live: false,
    base: function (u, d, g) {
      var s = 0, i, j, cx, cy, dx, dy, asp = g.w / g.h;
      for (i = 0; i < 5; i++) for (j = 0; j < 4; j++) {
        cx = (i + 0.5 + (j % 2 ? 0.5 : 0)) / 5 + (G.rnd(i * 7 + j) - 0.5) * 0.06; cy = (j + 0.6) / 4.2 + (G.rnd(i + j * 13) - 0.5) * 0.06;
        dx = (u - cx) * asp; dy = (d - cy) * 1.9; s -= Math.exp(-(dx * dx + dy * dy) / (0.0042 * (0.6 + G.rnd(i * 3 + j * 5))));
      }
      return s;
    },
    A: function (g) { return g.h * 0.085; }, B: function () { return 0; }
  };
  function patchAfter(blobs, fn) {
    return function (ctx, g, p, t) {
      for (var i = 0; i < blobs.length; i++) {
        var b = blobs[i];
        tracePts(ctx, blobPts(b[0] * g.w, b[1] * g.h, b[2] * g.m, b[3], 0.3));
        fn(ctx, g, b, i);
      }
      ctx.globalAlpha = 1;
    };
  }
  P['sw-pigment'] = sw({ // 색소: 선이 촘촘해진 자리
    angle: -0.04, gap: 7,
    disp: function (x, y, t, p, g) { return 5 * noise(x / g.w * 2, y / g.h * 2, 6); },
    after: patchAfter([[0.34, 0.42, 0.26, 2], [0.72, 0.6, 0.2, 5], [0.62, 0.22, 0.1, 8]], function (ctx, g, b) {
      ctx.save(); ctx.clip();
      ctx.strokeStyle = COL.ink; ctx.lineWidth = 0.85; ctx.globalAlpha = 0.6; ctx.beginPath();
      for (var y = -20; y < g.h + 20; y += 2.6) { ctx.moveTo(0, y + 14); ctx.lineTo(g.w, y); }
      ctx.stroke(); ctx.restore();
    })
  });
  P['sw-red'] = sw({ // 홍조: 늘어난 혈관 한 가닥
    angle: -0.03, gap: 7,
    disp: function (x, y, t, p, g) { return 6 * noise(x / g.w * 2 + 5, y / g.h * 2, 1); },
    after: function (ctx, g) {
      ctx.strokeStyle = COL.terra; ctx.lineWidth = 1.3; ctx.beginPath();
      var x, y, first = true;
      for (x = -10; x <= g.w + 10; x += 6) { y = g.h * 0.52 + g.h * 0.26 * noise(x / g.w * 2.4 + 1.3, 0.4, 9) + 5 * Math.sin(x * 0.07); if (first) { ctx.moveTo(x, y); first = false; } else ctx.lineTo(x, y); }
      ctx.stroke();
    }
  });
  P['sw-psor'] = { // 건선: 도드라진 판
    relief: true, angle: 0, gap: 5, alpha: 0.58, width: 0.85, vary: true, padT: 0.04, padB: 0.16, live: false,
    base: function (u, d, g) {
      var asp = g.w / g.h, s = 0, L = [[0.3, 0.5, 0.17], [0.68, 0.72, 0.2], [0.72, 0.3, 0.1]], i, dx, dy, r;
      for (i = 0; i < 3; i++) { dx = (u - L[i][0]) * asp; dy = (d - L[i][1]) * 1.7; r = Math.sqrt(dx * dx + dy * dy) / (L[i][2] * (1 + 0.25 * noise(u * 5 + i, d * 5, 1))); s = Math.max(s, 1 - sstep(0.78, 1.0, r)); }
      return s + 0.12 * noise(u * 14, d * 14, 2) * s;
    },
    A: function (g) { return g.h * 0.075; }, B: function () { return 0; }
  };

  /* ── 텐트: 폴대(근육)가 바로 서면 천(피부)의 선이 팽팽해집니다 ── */
  var TS = null;
  P.tent = {
    relief: true, angle: 0,
    gap: function (g) { return g.mob ? 4.6 : 5.2; },
    accent: function (g) { return g.mob ? 0.5 : 0.55; },
    alpha: 0.66, width: 0.9, vary: true, haze: 0.5, padT: 0.02, padB: 0.12,
    pre: function (g, p, t, self) {
      var e = G.easeIO(sstep(0.1, 0.78, p)), st = self.st || (self.st = {});
      st.e = e; st.s = 1 - e;
      st.bB = g.mob ? 0.70 : 0.775;
      st.xA = g.mob ? 0.30 : 0.50; st.xB = st.bB + 0.055 * (1 - e);
      st.hA = lerp(g.mob ? 1.12 : 1.22, 1, e); st.hB = lerp(0.3, 1, e);
      st.d0 = g.mob ? 0.68 : 0.70;
      st.H = g.h * (g.mob ? 0.215 : 0.44);
      st.R = g.w * (g.mob ? 0.36 : 0.2);
      TS = st;
    },
    dyn: function (u, d, g, p, t) {
      var st = TS, w = g.w, h = g.h;
      var dy = (d - st.d0) * h * 2.3, dxA = (u - st.xA) * w, dxB = (u - st.xB) * w;
      var rA = Math.sqrt(dxA * dxA + dy * dy) / st.R, rB = Math.sqrt(dxB * dxB + dy * dy) / st.R;
      var s = st.s;
      // 팽팽하면 곧은 비탈, 느슨하면 가운데가 처집니다
      var cA = rA < 1 ? st.hA * Math.pow(1 - rA, 1 + 0.5 * s) : 0;
      var cB = rB < 1.25 ? st.hB * Math.pow(Math.max(0, 1 - rB / (1 + 0.25 * s)), 1 + 1.5 * s) : 0;
      var c = smax(cA, cB, 0.1);
      var wr = s * (0.05 * noise(u * 9 * (w / 1000) + 3, d * 15, t * 0.12) + 0.03 * noise(u * 24 * (w / 1000), d * 30, t * 0.2 + 4)) * sstep(0, 0.06, c + 0.03) * (0.4 + 0.6 * sstep(0.2, 1.4, rB + 0.4));
      return st.H * (c + wr);
    },
    after: function (ctx, g, p, t, self) {
      var st = self.st, tone = COL.paper2, w = g.w, h = g.h, y0 = st.d0 * h, i;
      // 글이 놓일 자리는 선을 덜어 냅니다
      if (g.mob) { paperFade(ctx, w * 0.5, h * 0.12, w * 0.95, h * 0.26, 0.9, tone); paperFade(ctx, w * 0.5, h * 0.88, w * 0.95, h * 0.2, 0.92, tone); }
      else { paperFade(ctx, w * 0.1, h * 0.32, w * 0.3, h * 0.2, 0.86, tone); paperFade(ctx, w * 0.12, h * 0.9, w * 0.36, h * 0.2, 0.9, tone); }
      // 폴대: 도면의 숨은선처럼 점선으로
      var poles = [[st.xA * w, st.xA * w, st.hA], [st.bB * w, st.xB * w, st.hB]];
      ctx.strokeStyle = COL.ink; ctx.fillStyle = tone; ctx.lineCap = 'butt';
      for (i = 0; i < 2; i++) {
        var bx = poles[i][0], tx = poles[i][1], ty = y0 - st.H * poles[i][2];
        ctx.lineWidth = 2; ctx.setLineDash([7, 5]); ctx.beginPath(); ctx.moveTo(bx, y0); ctx.lineTo(tx, ty + 4); ctx.stroke(); ctx.setLineDash([]);
        ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(bx - 13, y0); ctx.lineTo(bx + 13, y0); ctx.stroke();
        ctx.beginPath(); ctx.arc(tx, ty, 4.2, 0, 7); ctx.fill(); ctx.stroke();
      }
      // 이름표가 차례로 나타납니다: 천 = 피부, 그다음 폴대 = 근육
      var fs = g.mob ? 15 : 20, a1 = sstep(0.36, 0.48, p), a2 = sstep(0.54, 0.66, p);
      ctx.font = '600 ' + fs + 'px "Pretendard Variable", Pretendard, sans-serif'; ctx.textBaseline = 'middle';
      ctx.strokeStyle = COL.ink; ctx.fillStyle = COL.ink; ctx.lineWidth = 1;
      if (a1 > 0.01) {
        ctx.globalAlpha = a1;
        if (g.mob) { // 휴대폰: 왼쪽 비탈에 붙입니다
          var ux = st.xA - 0.5 * st.R / w, sy1 = y0 - P.tent.dyn(ux, st.d0, g, p, t), ly1 = y0 - st.H * 1.0;
          ctx.beginPath(); ctx.moveTo(ux * w, sy1 - 4); ctx.lineTo(ux * w, ly1 + fs * 0.85); ctx.stroke();
          ctx.beginPath(); ctx.arc(ux * w, sy1 - 3, 2.2, 0, 7); ctx.fill();
          ctx.textAlign = 'left'; ctx.fillText('천 = 피부', 20, ly1);
        } else {
          var um = (st.xA + st.xB) / 2, sy = y0 - P.tent.dyn(um, st.d0, g, p, t), ly = y0 - st.H * 0.84;
          ctx.beginPath(); ctx.moveTo(um * w, sy - 5); ctx.lineTo(um * w, ly + fs * 0.85); ctx.stroke();
          ctx.beginPath(); ctx.arc(um * w, sy - 3, 2.2, 0, 7); ctx.fill();
          ctx.textAlign = 'center'; ctx.fillText('천 = 피부', um * w, ly);
        }
      }
      if (a2 > 0.01) {
        var bx2 = st.xB * w, by2 = y0 - st.H * st.hB;
        ctx.globalAlpha = a2;
        if (g.mob) { ctx.textAlign = 'left'; ctx.fillText('폴대 = 근육', Math.min(bx2 + 12, w - 96), by2 - 16); }
        else {
          ctx.beginPath(); ctx.moveTo(bx2 + 9, by2); ctx.lineTo(bx2 + 46, by2); ctx.stroke();
          ctx.textAlign = 'left'; ctx.fillText('폴대 = 근육', bx2 + 54, by2);
        }
      }
      ctx.globalAlpha = 1;
    }
  };

  /* ── 소솜: 끓어오르는 횟수를 세는 그림 ── */
  function drawBoil(ctx, g, p, t, self) {
    var w = g.w, h = g.h, N = g.mob ? 24 : 32, top = h * 0.5, gap = (h - top + 30) / N;
    var xs = [0.2, 0.5, 0.8], sg = w * (g.mob ? 0.105 : 0.072), Hm = h * 0.4, a = [], i, j, k, x, y, q, dep, e, lab = self.labs;
    for (k = 0; k < 3; k++) { a[k] = G.easeIO(sstep(0.2 + k * 0.16, 0.42 + k * 0.16, p)); if (lab && lab[k]) lab[k].style.opacity = RM ? 1 : f1(sstep(0.5, 1, a[k]) * 100) / 100; }
    var step = g.mob ? 6 : 8;
    for (i = N - 1; i >= 0; i--) {
      dep = Math.pow(1 - i / N, 1.7);
      ctx.beginPath();
      for (x = -8, j = 0; x <= w + 8; x += step, j++) {
        q = 0;
        for (k = 0; k < 3; k++) { e = (x - xs[k] * w) / sg; q += a[k] * (0.7 + 0.15 * k) * Math.exp(-e * e) * (1 + 0.05 * Math.sin(t * 1.1 + k * 2)); }
        y = top + i * gap - q * Hm * dep - (2.2 + 4 * q) * dep * noise(x * 0.012, i * 0.3, t * 0.35);
        if (j === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      if (i === 0) { ctx.strokeStyle = COL.terra; ctx.lineWidth = 1.5; ctx.globalAlpha = 1; }
      else { ctx.strokeStyle = COL.ink; ctx.lineWidth = 0.9; ctx.globalAlpha = 0.3 + 0.42 * (1 - i / N); }
      ctx.stroke();
    }
  }

  /* ── 자외선을 반점 자리에만 쬐는 그림 ── */
  function drawUV(ctx, g, p, t) {
    var w = g.w, h = g.h, ys = h * 0.6, x1 = w * 0.34, x2 = w * 0.66, i, x, y, n = Math.floor((h - ys) / 6.5) + 1;
    function surf(x) { return ys + 7 * noise(x / w * 2.2 + 3, 0.5, 2) - 12 * Math.sin(Math.PI * x / w); }
    function inIsl(x, i) { var c = (x1 + x2) / 2, r = (x2 - x1) / 2, e = (x - c) / r, lim = 1 - e * e; return lim > 0 && i < 6.2 * Math.sqrt(lim); }
    // 살결: 반점 자리는 선이 끊깁니다
    for (i = 0; i < n; i++) {
      ctx.beginPath();
      var pen = false;
      for (x = -4; x <= w + 4; x += 4) {
        y = surf(x) + i * 6.5 + 1.6 * noise(x * 0.02, i * 0.4, 5);
        if (inIsl(x, i)) { pen = false; continue; }
        if (!pen) { ctx.moveTo(x, y); pen = true; } else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = COL.ink; ctx.lineWidth = i === 0 ? 1.3 : 0.85; ctx.globalAlpha = i === 0 ? 0.95 : 0.3 + 0.4 * (1 - i / n);
      ctx.stroke();
    }
    // 반점의 가장자리
    ctx.globalAlpha = 0.9; ctx.lineWidth = 0.9; ctx.setLineDash([3, 3.5]); ctx.beginPath();
    for (x = x1; x <= x2; x += 4) { var e = (x - (x1 + x2) / 2) / ((x2 - x1) / 2); y = surf(x) + 6.5 * 6.2 * Math.sqrt(Math.max(0, 1 - e * e)); if (x === x1) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
    ctx.stroke();
    // 빛: 반점 위로만 내려옵니다
    var k = 11;
    for (i = 0; i < k; i++) {
      x = x1 + (x2 - x1) * (i + 0.5) / k;
      ctx.beginPath(); ctx.moveTo(x, -4); ctx.lineTo(x, surf(x) - 7);
      ctx.setLineDash([2, 6]); ctx.lineDashOffset = -t * 9 - i * 3;
      if (i === (k - 1) / 2) { ctx.strokeStyle = COL.terra; ctx.lineWidth = 1.4; ctx.globalAlpha = 1; }
      else { ctx.strokeStyle = COL.ink; ctx.lineWidth = 1; ctx.globalAlpha = 0.75; }
      ctx.stroke();
    }
    ctx.setLineDash([]); ctx.lineDashOffset = 0; ctx.globalAlpha = 1;
  }

  /* ── 등고선 고리의 설정 ── */
  var R = {
    portrait: { cx: 0.54, cy: 0.38, gap: 3.6, amp: 0.15, freq: 1.15, seed: 2, sy: 1.24, major: 5, alpha: 0.62 },
    portrait2: { cx: 0.44, cy: 0.4, gap: 3.8, amp: 0.17, freq: 1.2, seed: 6, sy: 1.22, major: 5, alpha: 0.55 },
    room1: { cx: -0.15, cy: 1.1, gap: 5, amp: 0.2, freq: 1.5, seed: 3, major: 6, alpha: 0.55 },
    room2: { cx: 1.2, cy: 0.25, gap: 5, amp: 0.22, freq: 1.3, seed: 8, major: 6, alpha: 0.55 },
    room3: { cx: 0.5, cy: 1.5, gap: 5, amp: 0.18, freq: 1.7, seed: 11, major: 6, alpha: 0.55 },
    map: {
      cx: 0.7, cy: 0.46, gap: 7, amp: 0.26, freq: 1.5, seed: 9, major: 5, alpha: 0.5,
      after: function (ctx, g) { ctx.fillStyle = COL.terra; ctx.beginPath(); ctx.arc(g.w * 0.7, g.h * 0.46, 6, 0, 7); ctx.fill(); }
    },
    // 나이테: 스크롤하면 한 줄씩 늘어납니다. 열 번째 줄만 테라코타입니다.
    years: { cx: 0.46, cy: 0.5, gap: 9, amp: 0.11, freq: 0.9, seed: 4, major: 99, alpha: 0.7, grow: true, accentIndex: 10, live: true }
  };

  /* ════════ 그림 붙이기 ════════ */
  var heroField = null;
  $$('canvas[data-field]').forEach(function (cv) {
    var name = cv.getAttribute('data-field'), pr = P[name];
    if (!pr) return;
    var opt = {};
    if (name === 'hero') { opt.intro = 2.5; opt.mouse = $('#hero'); }
    var f = G.add(new G.Field(cv, pr, opt));
    cv.__f = f;
    if (name === 'hero') heroField = f;
    if (name.indexOf('h-') === 0 && !RM) { f.introDur = 1.9; f.replay = true; }
  });
  $$('canvas[data-rings]').forEach(function (cv) {
    var o = R[cv.getAttribute('data-rings')];
    if (!o) return;
    var r = G.add(new G.Rings(cv, o));
    cv.__f = r;
    if (o.grow) {
      if (RM) r.set(1);
      else { r.set(0.34); G.track(cv.closest('section') || cv, function (p) { r.set(lerp(0.34, 1, sstep(0.12, 0.62, p))); }, { mode: 'through' }); }
    }
  });
  $$('canvas[data-custom="boil"]').forEach(function (cv) {
    var it = G.add(new G.Custom(cv, drawBoil, { live: true }));
    it.labs = $$('.boil-lab li', cv.parentNode);
    if (RM) it.set(1); else G.track(cv.parentNode, function (p) { it.set(p); }, { mode: 'through' });
  });
  $$('canvas[data-custom="uv"]').forEach(function (cv) { G.add(new G.Custom(cv, drawUV, { live: true })); });

  // 첫 화면: 스크롤하면 굴곡이 풀려 곧은 선이 됩니다
  if (heroField && !RM) G.track($('#hero'), function (p) { heroField.set(p); }, { mode: 'leave', ease: 0.1 });

  // 구역 사이 띠: 선의 다발과 큰 영문이 스크롤을 따라 움직입니다
  $$('.seam').forEach(function (el) {
    var cv = $('canvas', el), mq = $('.mq', el);
    if (RM) return;
    G.track(el, function (p) {
      if (cv && cv.__f) cv.__f.set(p);
      if (mq) mq.style.transform = 'translate3d(' + f1(lerp(4, -46, p)) + '%,-50%,0)';
    }, { mode: 'through', ease: 0.09 });
  });
  $$('.foot-word').forEach(function (el) {
    if (RM) return;
    G.track(el, function (p) { el.style.transform = 'translate3d(' + f1(lerp(9, -3, p)) + '%,0,0)'; }, { mode: 'through', ease: 0.09 });
  });

  // 텐트: 화면을 고정하고 스크롤로 장면을 바꿉니다
  $$('.pin[data-pin="tent"]').forEach(function (pin) {
    var cv = $('canvas', pin), steps = $$('.steps li', pin), num = $('.ol-num', pin), f = cv && cv.__f, last = -1;
    if (!f) return;
    function apply(p) {
      f.set(p);
      if (num) { num.style.opacity = f1((1 - sstep(0.2, 0.4, p)) * 100) / 100; num.style.transform = 'translate3d(0,' + f1(-70 * sstep(0.1, 0.45, p)) + 'px,0)'; }
      var k = p < 0.34 ? 0 : p < 0.66 ? 1 : 2;
      if (k !== last) { last = k; steps.forEach(function (li, i) { li.classList.toggle('on', i === k); }); }
    }
    if (RM) { f.set(1); return; }
    apply(0);
    G.track(pin, apply, { mode: 'pin', ease: 0.085 });
  });

  /* ════════ 스크롤로 그려지는 선 그림(SVG) ════════ */
  var uid = 0;
  function capsule(B, ang, L, wb, wt, ext) {
    var a = ang * Math.PI / 180, dx = Math.sin(a), dy = -Math.cos(a), nx = Math.cos(a), ny = Math.sin(a);
    var bx = B[0] - dx * ext, by = B[1] - dy * ext, tx = B[0] + dx * (L - wt / 2), ty = B[1] + dy * (L - wt / 2);
    return 'M' + f1(bx - nx * wb / 2) + ' ' + f1(by - ny * wb / 2) + 'L' + f1(tx - nx * wt / 2) + ' ' + f1(ty - ny * wt / 2) +
      'A' + f1(wt / 2) + ' ' + f1(wt / 2) + ' 0 0 1 ' + f1(tx + nx * wt / 2) + ' ' + f1(ty + ny * wt / 2) + 'L' + f1(bx + nx * wb / 2) + ' ' + f1(by + ny * wb / 2) + 'Z';
  }
  function ab(a, b) { return ' data-a="' + Math.round(a * 1000) / 1000 + '" data-b="' + Math.round(b * 1000) / 1000 + '"'; }

  // 손등: 살결(선) 위에 흰 반점이 섬처럼 비고, 그 안으로 선이 돌아옵니다
  function handSVG() {
    var id = 'hand' + (++uid), k, s = '';
    var F = [
      { B: [196, 316], a: -7, L: 170, wb: 50, wt: 40 }, { B: [250, 304], a: -1, L: 190, wb: 52, wt: 41 },
      { B: [303, 312], a: 5, L: 172, wb: 49, wt: 39 }, { B: [352, 338], a: 13, L: 130, wb: 43, wt: 34 },
      { B: [160, 494], a: -47, L: 150, wb: 60, wt: 46, thumb: 1 }
    ];
    var palm = spline([[176, 322], [250, 294], [332, 306], [380, 342], [394, 412], [388, 492], [376, 572], [372, 668], [198, 668], [186, 606], [160, 554], [148, 488], [166, 404]], true);
    var shapes = [palm].concat(F.map(function (f) { return capsule(f.B, f.a, f.L, f.wb, f.wt, f.thumb ? 40 : 46); }));
    var isl = [blobPts(300, 458, 54, 1, 0.3), blobPts(214, 382, 23, 2, 0.3), blobPts(307, 226, 14, 3, 0.25, 1, 1.25), blobPts(249, 168, 12, 4, 0.25, 1, 1.2)];
    var islD = isl.map(function (p) { return spline(p, true); });
    function ty(x, y0) { return y0 - 11 * Math.sin(Math.PI * (x - 24) / 396); }

    s += '<svg viewBox="0 0 440 640" xmlns="http://www.w3.org/2000/svg"><defs><clipPath id="' + id + 'c">';
    shapes.forEach(function (d) { s += '<path d="' + d + '"/>'; });
    s += '</clipPath><clipPath id="' + id + 'i">';
    islD.forEach(function (d) { s += '<path d="' + d + '"/>'; });
    s += '</clipPath></defs>';
    // 바깥선: 굵게 긋고 안쪽을 종이색으로 덮어 한 덩어리의 윤곽만 남깁니다
    s += '<g fill="none" stroke="#14223A" stroke-width="3" stroke-linejoin="round">';
    shapes.forEach(function (d, n) { s += '<path class="d" d="' + d + '"' + ab(n * 0.03, n * 0.03 + 0.3) + '/>'; });
    s += '</g><g class="fillp">';
    shapes.forEach(function (d) { s += '<path d="' + d + '"/>'; });
    s += '</g>';
    // 살결
    s += '<g fill="none" stroke="#14223A" stroke-width=".75" opacity=".62" clip-path="url(#' + id + 'c)">';
    var ys = [];
    for (k = 98; k < 652; k += 6.4) ys.push(k);
    ys.forEach(function (y0, n2) {
      var d = '', x;
      for (x = 24; x <= 420; x += 22) d += (x === 24 ? 'M' : 'L') + x + ' ' + f1(ty(x, y0));
      var a = 0.24 + (n2 / ys.length) * 0.3;
      s += '<path class="d" d="' + d + '"' + ab(a, a + 0.2) + '/>';
    });
    s += '</g>';
    // 마디와 손톱
    s += '<g fill="none" stroke="#14223A" stroke-width="1" stroke-linecap="round">';
    F.forEach(function (f, fi) {
      var a = f.a * Math.PI / 180, dx = Math.sin(a), dy = -Math.cos(a), nx = Math.cos(a), ny = Math.sin(a);
      (f.thumb ? [0.5] : [0.03, 0.44, 0.72]).forEach(function (t, ti) {
        var hw = lerp(f.wb, f.wt, t) / 2 * (ti === 0 && !f.thumb ? 0.5 : 0.62), cx = f.B[0] + dx * f.L * t, cy = f.B[1] + dy * f.L * t, o;
        for (o = 0; o < (ti === 1 || f.thumb ? 2 : 1); o++) {
          var ox = dx * o * 5.5, oy = dy * o * 5.5;
          s += '<path class="d" d="M' + f1(cx - nx * hw + ox) + ' ' + f1(cy - ny * hw + oy) + 'Q' + f1(cx + dx * 6 + ox) + ' ' + f1(cy + dy * 6 + oy) + ' ' + f1(cx + nx * hw + ox) + ' ' + f1(cy + ny * hw + oy) + '"' + ab(0.2 + fi * 0.03, 0.46 + fi * 0.03) + '/>';
        }
      });
      // 손톱
      var tx = f.B[0] + dx * (f.L - f.wt / 2), tyy = f.B[1] + dy * (f.L - f.wt / 2), nw = f.wt * 0.3, nl = f.wt * 0.5, e = f.wt / 2 - 7;
      s += '<path class="d" d="M' + f1(tx - nx * nw - dx * nl) + ' ' + f1(tyy - ny * nw - dy * nl) + 'L' + f1(tx - nx * nw + dx * (e - 8)) + ' ' + f1(tyy - ny * nw + dy * (e - 8)) +
        'Q' + f1(tx + dx * (e + 6)) + ' ' + f1(tyy + dy * (e + 6)) + ' ' + f1(tx + nx * nw + dx * (e - 8)) + ' ' + f1(tyy + ny * nw + dy * (e - 8)) + 'L' + f1(tx + nx * nw - dx * nl) + ' ' + f1(tyy + ny * nw - dy * nl) +
        'Q' + f1(tx - dx * (nl + 5)) + ' ' + f1(tyy - dy * (nl + 5)) + ' ' + f1(tx - nx * nw - dx * nl) + ' ' + f1(tyy - ny * nw - dy * nl) + '"' + ab(0.26 + fi * 0.03, 0.5 + fi * 0.03) + '/>';
    });
    s += '</g>';
    // 흰 반점: 섬
    s += '<g class="isl fillp" data-a=".46" data-b=".6">';
    islD.forEach(function (d) { s += '<path d="' + d + '" stroke="#14223A" stroke-width=".9" stroke-dasharray="3 3"/>'; });
    s += '</g>';
    // 섬 안으로 돌아오는 선
    s += '<g fill="none" stroke="#14223A" stroke-width=".8" opacity=".8" clip-path="url(#' + id + 'i)">';
    var rows = [];
    isl.forEach(function (pts, ii) {
      var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      pts.forEach(function (p) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
      ys.forEach(function (yy) { if (yy > y0 - 14 && yy < y1 + 14) rows.push([ii, yy, x0 - 8, x1 + 8]); });
    });
    rows.sort(function (a, b) { return b[1] - a[1]; });
    rows.forEach(function (r, ri) {
      var d = '', x, a = 0.6 + (ri / rows.length) * 0.24, acc = (r[0] === 0 && Math.abs(r[1] - 456) < 3.3);
      for (x = r[2]; x <= r[3] + 7; x += 8) d += (x === r[2] ? 'M' : 'L') + f1(x) + ' ' + f1(ty(x, r[1]));
      s += '<path class="d" d="' + d + '"' + (acc ? ' stroke="#B4553A" stroke-width="1.5" opacity="1"' : '') + ab(a, a + 0.16) + '/>';
    });
    s += '</g></svg>';
    return s;
  }

  // 피부의 층: 깊이에 따라 선이 달라집니다
  function layersSVG() {
    var s = '', i, j, X0 = 96, X1 = 548, d;
    function wave(fn, a, b) { var d = '', x; for (x = X0; x <= X1; x += 9) d += (x === X0 ? 'M' : 'L') + x + ' ' + f1(fn(x)); d += 'L' + X1 + ' ' + f1(fn(X1)); return '<path class="d" d="' + d + '"' + ab(a, b) + '/>'; }
    s += '<svg viewBox="0 0 560 600" xmlns="http://www.w3.org/2000/svg"><g fill="none" stroke="#14223A" stroke-linecap="round" stroke-linejoin="round">';
    // 테두리
    s += '<path class="d" d="M' + X0 + ' 58V566H' + X1 + 'V58" stroke-width="1.2"' + ab(0, 0.5) + '/>';
    // 표면(살결)
    s += '<g stroke="#B4553A" stroke-width="1.6">' + wave(function (x) { return 62 + 5 * noise(x * 0.021, 1, 1) + 2.2 * noise(x * 0.11, 2, 2); }, 0.04, 0.3) + '</g>';
    // 표피 아래 경계
    s += '<g stroke-width="1.1">' + wave(function (x) { return 98 + 9 * Math.sin(x * 0.075) + 4 * noise(x * 0.03, 5, 1); }, 0.1, 0.36) + '</g>';
    // 진피: 얽힌 섬유
    s += '<g stroke-width=".8" opacity=".8">';
    for (i = 0; i < 11; i++) s += wave((function (i) { return function (x) { return 124 + i * 11.2 + 7 * noise(x * 0.012 + i * 3, i, 2) + 2.6 * Math.sin(x * 0.05 + i * 1.7); }; })(i), 0.16 + i * 0.012, 0.42 + i * 0.012);
    s += '</g>';
    s += '<path class="d" d="M' + X0 + ' 254H' + X1 + '" stroke-width="1"' + ab(0.34, 0.52) + '/>';
    // 지방: 둥근 소엽
    s += '<g stroke-width=".9">';
    for (j = 0; j < 3; j++) for (i = 0; i < 8; i++) {
      var cx = X0 + 30 + i * 56.5 + (j % 2 ? 26 : 0) + (G.rnd(i * 5 + j) - 0.5) * 8, cy = 286 + j * 50 + (G.rnd(i + j * 9) - 0.5) * 8;
      if (cx > X1 - 22) continue;
      d = spline(blobPts(cx, cy, 21, i * 3 + j * 11, 0.16, 1.18, 1), true);
      s += '<path class="d" d="' + d + '"' + ab(0.4 + j * 0.05 + i * 0.008, 0.62 + j * 0.05 + i * 0.008) + '/>';
    }
    s += '</g>';
    s += '<path class="d" d="M' + X0 + ' 424H' + X1 + '" stroke-width="1"' + ab(0.56, 0.72) + '/>';
    // 근육: 곧고 촘촘한 섬유
    s += '<g stroke-width=".8" opacity=".85">';
    for (i = 0; i < 16; i++) s += wave((function (i) { return function (x) { return 436 + i * 8.2 + 5 * Math.sin((x - X0) / (X1 - X0) * Math.PI) * (1 - i / 22) + 0.8 * noise(x * 0.03, i, 4); }; })(i), 0.64 + i * 0.012, 0.86 + i * 0.012);
    s += '</g>';
    // 층 이름
    s += '<g stroke-width="1">';
    [[62, 250], [258, 420], [428, 562]].forEach(function (r, k) { s += '<path class="d" d="M80 ' + r[0] + 'h-10V' + r[1] + 'h10"' + ab(0.12 + k * 0.24, 0.4 + k * 0.24) + '/>'; });
    s += '</g></g><g font-family="Pretendard Variable, Pretendard, sans-serif" font-size="19" font-weight="600" fill="#14223A" text-anchor="end">';
    s += '<text x="58" y="163" data-a=".2" data-b=".34">피부</text><text x="58" y="346" data-a=".46" data-b=".6">지방</text><text x="58" y="502" data-a=".7" data-b=".84">근육</text></g></svg>';
    return s;
  }

  // 그림마다: 스크롤 진행값에 따라 선이 그어집니다
  function prepDraw(svg) {
    var els = $$('.d', svg), fades = $$('[data-a]:not(.d)', svg), n = els.length, labs = $$('.lab, .dot', svg);
    els.forEach(function (el, i) {
      var a = el.getAttribute('data-a'), b = el.getAttribute('data-b');
      el.__a = a == null ? (i / n) * 0.62 : +a; el.__b = b == null ? el.__a + 0.36 : +b;
      el.setAttribute('pathLength', '1'); el.style.strokeDasharray = '1 1';
    });
    fades.forEach(function (el) { el.__a = +el.getAttribute('data-a'); el.__b = +el.getAttribute('data-b'); });
    return function (p) {
      var i, el, q;
      for (i = 0; i < n; i++) { el = els[i]; q = clamp((p - el.__a) / (el.__b - el.__a), 0, 1); el.style.strokeDashoffset = Math.round((1 - q) * 1000) / 1000; el.style.visibility = q <= 0 ? 'hidden' : 'visible'; }
      for (i = 0; i < fades.length; i++) { el = fades[i]; el.style.opacity = Math.round(clamp((p - el.__a) / (el.__b - el.__a), 0, 1) * 100) / 100; }
      for (i = 0; i < labs.length; i++) labs[i].style.opacity = Math.round(sstep(0.6, 0.85, p) * 100) / 100;
    };
  }
  $$('.fig[data-fig]').forEach(function (box) {
    var kind = box.getAttribute('data-fig');
    box.innerHTML = kind === 'hand' ? handSVG() : kind === 'layers' ? layersSVG() : '';
  });
  // 분절형·비분절형 그림의 바탕 선
  (function () {
    var gEl = D.getElementById('seg-lines'), s = '', y;
    if (!gEl) return;
    for (y = 18; y <= 204; y += 7) s += '<path class="d" d="M30 ' + y + 'H170"/><path class="d" d="M250 ' + y + 'H390"/>';
    gEl.innerHTML = s;
  })();
  $$('.fig[data-fig] svg, svg[data-draw]').forEach(function (svg) {
    if (RM) return;
    var set;
    try { set = prepDraw(svg); } catch (e) { return; }
    set(0);
    G.track(svg, set, { mode: 'enter', from: 0.96, to: svg.closest('.sticky') ? 0.1 : 0.22, ease: 0.1 });
  });

  // 연표의 눈금
  $$('.axis[data-axis]').forEach(function (ax) {
    var r = ax.getAttribute('data-axis').split(','), a = +r[0], b = +r[1], y, s = '<i class="ln"></i>';
    var marks = (ax.getAttribute('data-marks') || '').split(',').map(Number), labs = (ax.getAttribute('data-labels') || '').split(',');
    for (y = a; y <= b; y++) s += '<i class="tk" style="left:' + f1((y - a) / (b - a + 1) * 100) + '%"></i>';
    marks.forEach(function (m, i) { s += '<b class="mk' + (i === marks.length - 1 && !ax.classList.contains('sm') ? ' now' : '') + '" style="left:' + f1((m - a) / (b - a + 1) * 100) + '%">' + (labs[i] ? '<em>' + labs[i] + '</em>' : '') + '</b>'; });
    ax.innerHTML = s;
  });

  /* ════════ 등장 ════════ */
  if (!RM && 'IntersectionObserver' in W) {
    root.classList.add('anim');
    var rio = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); rio.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.04 });
    $$('.rv, .week, .axis, .vaxis, .cl-head, .name-h, .doc-h, .sec-h, .pr-txt > h2').forEach(function (el) { rio.observe(el); });
    $$('.pr-list, .plist, .yrs, .rows, .stepline').forEach(function (list) {
      $$('.rv', list).forEach(function (el, i) { el.style.setProperty('--i', i % 5); });
    });
    // 쪽 머리의 선은 쪽이 열릴 때마다 다시 그어집니다
    W.addEventListener('hashchange', function () {
      $$('.page.on canvas[data-field]').forEach(function (cv) { if (cv.__f && cv.__f.replay) cv.__f.t0 = -1; });
    });
  }

  show();

  /* ── 첫 화면 등장 연출 ── */
  if (!RM && root.classList.contains('intro')) {
    W.requestAnimationFrame(function () { W.requestAnimationFrame(function () { root.classList.add('intro-go'); }); });
    setTimeout(function () { root.classList.remove('intro'); root.classList.remove('intro-go'); }, 3700);
  } else { root.classList.remove('intro'); }
})();
