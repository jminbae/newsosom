/* 소솜피부과 시안 2 「결」 — 선 그림 엔진
   canvas 2D로 가는 선 수백 가닥을 그립니다. 외부 라이브러리를 쓰지 않습니다.
   - 화면 밖에 있거나 탭이 가려지면 그리지 않습니다.
   - 해상도 배율은 1.75까지만 씁니다.
   - prefers-reduced-motion이면 완성된 정지 화면을 한 번만 그립니다. */
(function () {
  'use strict';
  var W = window, D = document;
  var RM = !!(W.matchMedia && W.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var DPR = Math.min(W.devicePixelRatio || 1, 1.75);
  var COL = { paper: '#F4EFE6', paper2: '#EAE3D6', ink: '#14223A', terra: '#B4553A' };

  function rgba(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function sstep(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function easeOut(t) { return 1 - Math.pow(1 - t, 3); }
  function easeIO(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

  /* ── 잡음 함수 (Perlin, 씨앗 고정) ── */
  var perm = new Uint8Array(512);
  (function () {
    var p = [], i, s = 20081;
    for (i = 0; i < 256; i++) p[i] = i;
    function r() { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }
    for (i = 255; i > 0; i--) { var j = (r() * (i + 1)) | 0, t = p[i]; p[i] = p[j]; p[j] = t; }
    for (i = 0; i < 512; i++) perm[i] = p[i & 255];
  })();
  function fd(t) { return t * t * t * (t * (t * 6 - 15) + 10); }
  function grad(hash, x, y, z) {
    var h = hash & 15, u = h < 8 ? x : y, v = h < 4 ? y : (h === 12 || h === 14) ? x : z;
    return ((h & 1) === 0 ? u : -u) + ((h & 2) === 0 ? v : -v);
  }
  function noise(x, y, z) {
    var fx = Math.floor(x), fy = Math.floor(y), fz = Math.floor(z);
    var X = fx & 255, Y = fy & 255, Z = fz & 255;
    x -= fx; y -= fy; z -= fz;
    var u = fd(x), v = fd(y), w = fd(z);
    var A = perm[X] + Y, AA = perm[A] + Z, AB = perm[A + 1] + Z, B = perm[X + 1] + Y, BA = perm[B] + Z, BB = perm[B + 1] + Z;
    return lerp(
      lerp(lerp(grad(perm[AA], x, y, z), grad(perm[BA], x - 1, y, z), u), lerp(grad(perm[AB], x, y - 1, z), grad(perm[BB], x - 1, y - 1, z), u), v),
      lerp(lerp(grad(perm[AA + 1], x, y, z - 1), grad(perm[BA + 1], x - 1, y, z - 1), u), lerp(grad(perm[AB + 1], x, y - 1, z - 1), grad(perm[BB + 1], x - 1, y - 1, z - 1), u), v), w);
  }
  function rnd(i) { var x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

  /* ── 한 개의 rAF로 모든 그림과 스크롤 값을 돌립니다 ── */
  var items = [], tracks = [], raf = 0;
  function frame(ts) {
    raf = 0;
    if (D.hidden) return;
    var again = false, i, it, k;
    for (i = 0; i < tracks.length; i++) {
      k = tracks[i];
      if (!k.near) continue;
      if (k.step()) again = true;
    }
    for (i = 0; i < items.length; i++) {
      it = items[i];
      if (!it.visible) continue;
      if (it.live || it.dirty) {
        it.dirty = false;
        it.draw(ts);
        if (it.live) again = true;
      }
    }
    if (again) kick();
  }
  function kick() { if (!raf) raf = W.requestAnimationFrame(frame); }
  W.addEventListener('scroll', kick, { passive: true });
  D.addEventListener('visibilitychange', kick);
  var rsT = 0;
  W.addEventListener('resize', function () {
    clearTimeout(rsT);
    rsT = setTimeout(function () { for (var i = 0; i < items.length; i++) items[i].dirty = true; kick(); }, 120);
  });

  var io = ('IntersectionObserver' in W) ? new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      var l = e.target.__gyL, on = e.isIntersecting, i, o;
      if (!l) return;
      e.target.__gyOn = on;
      for (i = 0; i < l.length; i++) {
        o = l[i];
        if (o.isTrack) o.near = on;
        else { o.visible = on; if (on) o.dirty = true; }
      }
    });
    kick();
  }, { rootMargin: '140px 0px 140px 0px' }) : null;
  // 한 요소에 그림과 스크롤 값이 함께 붙을 수 있어 목록으로 관리합니다
  function observe(el, o) {
    if (!el.__gyL) { el.__gyL = []; if (io) io.observe(el); }
    else if (io) { if (o.isTrack) o.near = !!el.__gyOn; else o.visible = !!el.__gyOn; }
    el.__gyL.push(o);
  }

  /* ── 스크롤 진행값: 부드럽게 따라갑니다 ── */
  function Track(el, fn, o) {
    this.el = el; this.fn = fn; this.o = o || {}; this.cur = -1; this.near = !io; this.isTrack = true;
  }
  Track.prototype.target = function () {
    var r = this.el.getBoundingClientRect(), vh = W.innerHeight, m = this.o.mode || 'through';
    if (m === 'pin') return clamp(-r.top / Math.max(1, r.height - vh), 0, 1);           // 고정 구간
    if (m === 'leave') return clamp(-r.top / Math.max(1, r.height), 0, 1);               // 위로 빠져나가는 동안
    if (m === 'enter') {                                                                 // 들어오는 동안
      var a = vh * (this.o.from == null ? 0.92 : this.o.from), b = vh * (this.o.to == null ? 0.3 : this.o.to);
      return clamp((a - r.top) / Math.max(1, a - b), 0, 1);
    }
    return clamp((vh - r.top) / (vh + r.height), 0, 1);                                  // 지나가는 동안
  };
  Track.prototype.step = function () {
    var t = this.target();
    if (this.cur < 0 || RM) { this.cur = t; this.fn(t); return false; }
    var d = t - this.cur;
    if (Math.abs(d) < 0.0004) { if (d !== 0) { this.cur = t; this.fn(t); } return false; }
    this.cur += d * (this.o.ease || 0.11);
    this.fn(this.cur);
    return true;
  };
  function track(el, fn, o) {
    var t = new Track(el, fn, o);
    tracks.push(t);
    observe(el, t);
    kick();
    return t;
  }

  /* ── 그림의 공통 바탕 ── */
  function Item(cv) {
    this.cv = cv; this.ctx = cv.getContext && cv.getContext('2d');
    this.visible = !io; this.dirty = true; this.live = false; this.w = 0; this.h = 0; this.p = 0; this.t0 = -1;
  }
  Item.prototype.fit = function () {
    var w = this.cv.clientWidth, h = this.cv.clientHeight;
    if (!w || !h) return false;
    if (w !== this.w || h !== this.h) {
      this.w = w; this.h = h;
      this.cv.width = Math.round(w * DPR); this.cv.height = Math.round(h * DPR);
      this.geo = { w: w, h: h, m: Math.min(w, h), M: Math.max(w, h), mob: w < 700, tall: h > w * 1.15 };
    }
    return true;
  };
  Item.prototype.set = function (p) { if (p !== this.p) { this.p = p; this.dirty = true; kick(); } };
  function add(it) {
    if (!it.ctx) return it;
    items.push(it);
    observe(it.cv, it);
    var box = it.cv.parentNode;
    if (box && box.classList) box.classList.add('fx-on');
    kick();
    return it;
  }

  /* ── 흐름선: 나란한 선 수백 가닥을 높이 함수만큼 밀어 굴곡을 만듭니다 ── */
  function Field(cv, preset, opt) {
    Item.call(this, cv);
    this.pr = preset; this.o = opt || {};
    this.dark = cv.getAttribute('data-tone') === 'dark';
    this.live = !RM && preset.live !== false;
    this.introDur = (!RM && this.o.intro) ? this.o.intro : 0;
    this.mx = -9999; this.my = -9999; this.ma = 0; this.mt = 0;
    if (this.o.mouse && !RM && W.matchMedia && W.matchMedia('(hover: hover) and (pointer: fine)').matches) this.bindMouse();
  }
  Field.prototype = Object.create(Item.prototype);
  Field.prototype.bindMouse = function () {
    var self = this, host = this.o.mouse;
    host.addEventListener('pointermove', function (e) {
      var r = self.cv.getBoundingClientRect();
      self.tx = e.clientX - r.left; self.ty = e.clientY - r.top; self.mt = 1;
      if (self.mx < -9000) { self.mx = self.tx; self.my = self.ty; }
    }, { passive: true });
    host.addEventListener('pointerleave', function () { self.mt = 0; }, { passive: true });
  };
  /* 가려지는 선을 지우는 입체 그림: 앞줄부터 그리며 열마다 가장 높은 자리를 기억합니다 */
  Field.prototype.drawRelief = function (ts) {
    var g = this.geo, pr = this.pr, ctx = this.ctx, w = g.w, h = g.h, p = this.p;
    var el = (ts - this.t0) / 1000;
    var time = RM ? 6 : el * (pr.speed || 1) + (pr.t0 || 0);
    var k = this.introDur ? Math.min(1, el / this.introDur) : 1;
    var ink = this.dark ? COL.paper : COL.ink;
    var gap = typeof pr.gap === 'function' ? pr.gap(g, p) : (pr.gap || 5);
    var step = pr.step || (g.mob ? 5 : 6);
    var padT = (pr.padT == null ? 0.04 : pr.padT) * h, padB = (pr.padB == null ? 0.4 : pr.padB) * h;
    var n = Math.ceil((h + padT + padB) / gap), cols = Math.ceil(w / step) + 2;
    var slope = Math.tan(typeof pr.angle === 'function' ? pr.angle(g, p) : (pr.angle || 0));
    var key = n + 'x' + cols + 'x' + w + 'x' + h, i, j, x, y, d, u;
    // 움직이지 않는 굴곡은 크기가 바뀔 때만 계산합니다
    if (this.key !== key) {
      this.key = key; this.S = new Float32Array(n * cols); this.hor = new Float32Array(cols); this.nh = new Float32Array(cols);
      if (pr.base) for (i = 0; i < n; i++) { d = (i * gap - padT) / h; for (j = 0; j < cols; j++) this.S[i * cols + j] = pr.base((j * step) / w, d, g); }
    }
    var S = this.S, hor = this.hor, nh = this.nh;
    for (j = 0; j < cols; j++) hor[j] = 1e9;
    if (pr.pre) pr.pre(g, p, time, this);
    var A = pr.A ? pr.A(g, p, time) : 0, B = pr.B ? pr.B(g, p, time) : 0, flow = pr.flow, dyn = pr.dyn;
    var acc = pr.accent != null ? Math.round(n * (typeof pr.accent === 'function' ? pr.accent(g) : pr.accent)) : -1;
    var baseA = (pr.alpha || 0.6) * (this.dark ? 0.8 : 1), baseW = pr.width || 0.9;

    var useM = false, mx = 0, my = 0, R = 0, push = 0;
    if (this.o.mouse && this.mx > -9000) {
      this.mx += (this.tx - this.mx) * 0.12; this.my += (this.ty - this.my) * 0.12;
      this.ma += (this.mt - this.ma) * 0.05;
      if (this.ma > 0.004) { useM = true; mx = this.mx; my = this.my; R = Math.min(210, g.m * 0.28); push = R * 0.16 * this.ma; }
    }

    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.lineJoin = 'round'; ctx.lineCap = 'butt';
    var q, mm, pen, py = 0, ph = 0, vis, dx, dy, dist, f, t, isAcc, accPath = null;
    for (i = n - 1; i >= 0; i--) {
      q = 1;
      if (k < 1) {
        // 등장: 위에서 아래로 차례로, 한 가닥씩 왼쪽에서 오른쪽으로 그어집니다
        q = clamp((k - (i / n) * 0.58 - rnd(i) * 0.05) / 0.36, 0, 1);
        if (q > 0) q = easeOut(q);
      }
      mm = q < 1 ? Math.floor((cols - 1) * q) : cols - 1;
      d = (i * gap - padT) / h;
      isAcc = (i === acc);
      ctx.beginPath(); pen = false;
      for (j = 0; j < cols; j++) {
        x = j * step; u = x / w;
        y = i * gap - padT + slope * (x - w * 0.5) - (dyn ? dyn(u, d, g, p, time) : A * S[i * cols + j]) - (flow ? B * flow(u, d, time, g) : 0);
        if (useM) {
          dx = x - mx; dy = y - my; dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < R) { f = 1 - dist / R; y += (dy < 0 ? -1 : 1) * f * f * push * (0.35 + 0.65 * Math.min(1, Math.abs(dy) / 26)); }
        }
        vis = y < hor[j] - 0.35;
        nh[j] = y < hor[j] ? y : hor[j];
        if (j <= mm && y > -40 && y < h + 40) {
          if (vis) {
            if (!pen) {
              if (j > 0 && py > ph && ph < 1e8 && hor[j] < 1e8) { t = clamp((py - ph) / ((py - ph) - (y - hor[j])), 0, 1); ctx.moveTo(x - step + step * t, py + (y - py) * t); ctx.lineTo(x, y); }
              else ctx.moveTo(x, y);
              pen = true;
            } else ctx.lineTo(x, y);
          } else if (pen) {
            if (y > hor[j] && py < ph) { t = clamp((py - ph) / ((py - ph) - (y - hor[j])), 0, 1); ctx.lineTo(x - step + step * t, py + (y - py) * t); }
            pen = false;
          }
        } else pen = false;
        py = y; ph = hor[j];
      }
      // 덜 그어진 가닥은 뒤의 선을 가리지 않습니다
      if (q >= 1) { t = hor; hor = nh; nh = t; } else { for (j = 0; j <= mm; j++) if (nh[j] < hor[j]) hor[j] = nh[j]; }
      if (q <= 0) continue;
      if (isAcc) { ctx.strokeStyle = COL.terra; ctx.lineWidth = baseW + 0.7; ctx.globalAlpha = 1; }
      else {
        ctx.strokeStyle = ink; ctx.lineWidth = baseW;
        ctx.globalAlpha = baseA * (pr.vary ? (0.74 + 0.26 * rnd(i * 3 + 1)) : 1) * (q < 1 ? 0.3 + 0.7 * q : 1) * (pr.haze ? lerp(pr.haze, 1, sstep(0, 0.5, i / n)) : 1);
      }
      ctx.stroke();
    }
    this.hor = hor; this.nh = nh;
    ctx.globalAlpha = 1;
    if (pr.after) pr.after(ctx, g, p, time, this);
  };
  Field.prototype.introDurLeft = function (ts) { return this.introDur && (ts - this.t0) / 1000 < this.introDur + 0.1; };
  Field.prototype.draw = function (ts) {
    if (!this.fit()) return;
    var g = this.geo, pr = this.pr, ctx = this.ctx, w = g.w, h = g.h, p = this.p;
    if (this.t0 < 0) this.t0 = ts;
    if (pr.relief) {
      // 넓은 입체 그림은 한 프레임 걸러 그려 부담을 줄입니다(아주 느린 움직임이라 차이가 보이지 않습니다)
      this.skip = !this.skip;
      if (this.skip && this.live && this.drawn && !this.introDurLeft(ts) && this.ma < 0.01 && this.p === this.lastP) return;
      this.drawn = true; this.lastP = this.p;
      return this.drawRelief(ts);
    }
    var el = (ts - this.t0) / 1000;
    var time = RM ? 6 : el * (pr.speed || 1) + (pr.t0 || 0);
    var k = this.introDur ? Math.min(1, el / this.introDur) : 1;
    var ink = this.dark ? COL.paper : COL.ink;

    // 마우스: 천천히 따라오고 천천히 사라집니다
    var useM = false, mx = 0, my = 0, R = 0, R2 = 0, push = 0;
    if (this.o.mouse && this.mx > -9000) {
      this.mx += (this.tx - this.mx) * 0.14; this.my += (this.ty - this.my) * 0.14;
      this.ma += (this.mt - this.ma) * 0.06;
      if (this.ma > 0.004) { useM = true; mx = this.mx; my = this.my; R = Math.min(230, g.m * 0.3); R2 = R * R; push = R * 0.22 * this.ma; }
    }

    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';

    var ang = typeof pr.angle === 'function' ? pr.angle(g, p) : (pr.angle || 0);
    var ca = Math.cos(ang), sa = Math.sin(ang);
    var padS = (pr.padS != null ? pr.padS : 0.22) * g.M, padL = 24;
    var L = Math.abs(w * ca) + Math.abs(h * sa) + padL * 2;
    var S = Math.abs(w * sa) + Math.abs(h * ca) + padS * 2;
    var gap = typeof pr.gap === 'function' ? pr.gap(g, p) : (pr.gap || 5);
    var n = Math.ceil(S / gap);
    var step = pr.step || (g.mob ? 9 : 12), m = Math.ceil(L / step);
    var cx = w / 2, cy = h / 2;
    var acc = pr.accent != null ? Math.round(n * (typeof pr.accent === 'function' ? pr.accent(g) : pr.accent)) : -1;
    var baseA = (pr.alpha || 0.56) * (this.dark ? 0.8 : 1), baseW = pr.width || 0.85;
    var i, j, s, t, x, y, d, px, py, q, mm, pass, isAcc, dx, dy, d2, f, dist;
    var disp = pr.disp, warp = pr.warp;

    if (pr.dash) ctx.setLineDash(pr.dash);
    for (pass = 0; pass < 2; pass++) {
      if (pass === 1 && acc < 0) break;
      for (i = (pass ? acc : 0); i < (pass ? acc + 1 : n); i++) {
        isAcc = (i === acc);
        if (!pass && isAcc) continue;
        s = -S / 2 + i * gap;
        q = 1;
        if (k < 1) {
          // 등장: 위에서 아래로 차례로, 한 가닥씩 왼쪽에서 오른쪽으로 그어집니다
          q = clamp((k - (i / n) * 0.6 - rnd(i) * 0.05) / 0.35, 0, 1);
          if (q <= 0) continue;
          q = easeOut(q);
        }
        mm = q < 1 ? Math.max(2, Math.floor(m * q)) : m;
        ctx.beginPath();
        for (j = 0; j <= mm; j++) {
          t = -L / 2 + j * step;
          var ss = warp ? warp(s, t / L + 0.5, g, p, time, S) : s;
          x = cx + ca * t - sa * ss; y = cy + sa * t + ca * ss;
          d = disp ? disp(x, y, time, p, g, i / n) : 0;
          x -= sa * d; y += ca * d;
          if (useM) {
            dx = x - mx; dy = y - my; d2 = dx * dx + dy * dy;
            if (d2 < R2) { dist = Math.sqrt(d2) + 0.001; f = 1 - dist / R; f = f * f * push; x += dx / dist * f; y += dy / dist * f; }
          }
          if (j === 0) ctx.moveTo(x, y);
          else ctx.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2);
          px = x; py = y;
        }
        ctx.lineTo(px, py);
        if (isAcc) { ctx.strokeStyle = COL.terra; ctx.lineWidth = baseW + 0.55; ctx.globalAlpha = 1; }
        else {
          ctx.strokeStyle = ink;
          ctx.lineWidth = baseW;
          ctx.globalAlpha = baseA * (pr.vary ? (0.72 + 0.28 * rnd(i * 3 + 1)) : 1) * (q < 1 ? 0.35 + 0.65 * q : 1);
        }
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    if (pr.dash) ctx.setLineDash([]);
    if (pr.after) pr.after(ctx, g, p, time, this);
  };

  /* ── 등고선 고리: 사진 자리와 나이테 그림에 씁니다 ── */
  function Rings(cv, o) {
    Item.call(this, cv);
    this.o = o || {};
    this.dark = cv.getAttribute('data-tone') === 'dark';
    this.live = !RM && !!this.o.live;
  }
  Rings.prototype = Object.create(Item.prototype);
  Rings.prototype.draw = function (ts) {
    if (!this.fit()) return;
    var g = this.geo, ctx = this.ctx, o = this.o, w = g.w, h = g.h;
    if (this.t0 < 0) this.t0 = ts;
    var time = RM ? 3 : (ts - this.t0) / 1000;
    var ink = this.dark ? COL.paper : COL.ink;
    var cx = (o.cx == null ? 0.5 : o.cx) * w, cy = (o.cy == null ? 0.5 : o.cy) * h;
    var gap = o.gap || 4.4, seed = o.seed || 1, amp = o.amp == null ? 0.2 : o.amp, fq = o.freq || 1.1;
    var far = Math.max(Math.hypot(cx, cy), Math.hypot(w - cx, cy), Math.hypot(cx, h - cy), Math.hypot(w - cx, h - cy)) * 1.25;
    var n = Math.ceil(far / gap), pIn = this.p, show = o.grow ? Math.ceil(n * clamp(pIn, 0, 1)) : n;
    var acc = o.accentIndex != null ? o.accentIndex : (o.accent != null ? Math.round(n * o.accent) : -1);
    var sx = o.sx || 1, sy = o.sy || 1, drift = o.live ? time * 0.03 : 0;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.lineJoin = 'round';
    var k, a, r, rr, pts, j, x, y, c, s2, first;
    for (k = 1; k <= show; k++) {
      r = k * gap;
      pts = Math.max(24, Math.min(220, Math.round(r * 0.55)));
      ctx.beginPath(); first = true;
      var x0 = 0, y0 = 0, pxx = 0, pyy = 0;
      for (j = 0; j <= pts; j++) {
        a = j / pts * Math.PI * 2; c = Math.cos(a); s2 = Math.sin(a);
        rr = r * (1 + amp * noise(c * fq + seed * 7.3, s2 * fq + seed * 1.7, k * 0.021 + drift)
          + amp * 0.35 * noise(c * fq * 2.6 + seed, s2 * fq * 2.6, k * 0.05 + drift * 1.4));
        x = cx + c * rr * sx; y = cy + s2 * rr * sy;
        if (first) { ctx.moveTo(x, y); first = false; } else ctx.quadraticCurveTo(pxx, pyy, (pxx + x) / 2, (pyy + y) / 2);
        pxx = x; pyy = y;
      }
      ctx.closePath();
      if (k === acc) { ctx.strokeStyle = COL.terra; ctx.lineWidth = 1.5; ctx.globalAlpha = 1; }
      else { ctx.strokeStyle = ink; ctx.lineWidth = (k % (o.major || 6) === 0) ? 1.05 : 0.7; ctx.globalAlpha = (o.alpha || 0.6) * (k % (o.major || 6) === 0 ? 1 : 0.72); }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    if (o.after) o.after(ctx, g, this.p, time, this);
  };

  /* ── 자유 그림: 그리는 함수를 넘겨받습니다 (텐트, 소솜 세기) ── */
  function Custom(cv, drawFn, o) {
    Item.call(this, cv);
    this.fn = drawFn; this.o = o || {};
    this.dark = cv.getAttribute('data-tone') === 'dark';
    this.live = !RM && !!this.o.live;
  }
  Custom.prototype = Object.create(Item.prototype);
  Custom.prototype.draw = function (ts) {
    if (!this.fit()) return;
    if (this.t0 < 0) this.t0 = ts;
    var ctx = this.ctx;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    this.fn(ctx, this.geo, this.p, RM ? 4 : (ts - this.t0) / 1000, this);
    ctx.globalAlpha = 1;
  };

  W.Gyeol = {
    RM: RM, DPR: DPR, COL: COL, rgba: rgba, clamp: clamp, lerp: lerp, sstep: sstep, easeOut: easeOut, easeIO: easeIO,
    noise: noise, rnd: rnd, kick: kick, track: track, add: add,
    Field: Field, Rings: Rings, Custom: Custom,
    refresh: function () { for (var i = 0; i < items.length; i++) items[i].dirty = true; for (var j = 0; j < tracks.length; j++) tracks[j].cur = -1; kick(); }
  };
})();
