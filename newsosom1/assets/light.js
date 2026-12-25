/* 소솜피부과 시안 1 「빛」
   창살 사이로 들어와 벽에 떨어진 오후의 빛을 GLSL로 직접 그립니다.
   - 첫 화면: 전용 WebGL 캔버스 하나
   - 사진 자리(아치 창): 숨은 WebGL 캔버스 하나를 같이 쓰고, 각 자리의 2D 캔버스에 옮겨 그립니다. */
(function () {
  'use strict';

  var RM = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var root = document.documentElement;

  var VERT = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  var FRAG = [
    'precision highp float;',
    'uniform vec2 uRes;uniform float uTime,uIn,uSeed,uScroll,uCorner,uTree,uScale,uGain,uCols;',
    'uniform vec2 uMouse,uOrigin;uniform vec3 uWall;',
    'float hash21(vec2 p){p=fract(p*vec2(234.34,435.345));p+=dot(p,p+34.23);return fract(p.x*p.y);}',
    'vec2 hash22(vec2 p){float n=hash21(p);return vec2(n,hash21(p+n+17.7));}',
    'float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);',
    ' return mix(mix(hash21(i),hash21(i+vec2(1.,0.)),f.x),mix(hash21(i+vec2(0.,1.)),hash21(i+vec2(1.,1.)),f.x),f.y);}',
    'float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vnoise(p);p=p*2.07+vec2(13.1,7.7);a*=.5;}return s;}',
    'float band(float x,float a,float b,float w){return smoothstep(a-w,a+w,x)*(1.-smoothstep(b-w,b+w,x));}',
    'vec2 sg(vec2 p,vec2 a,vec2 b){vec2 pa=p-a,ba=b-a;float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);return vec2(length(pa-ba*h),h);}',
    'const float H=0.66;',
    'float windowLight(vec2 q,float blur,float W){',
    ' float e=band(q.x,0.,W,blur)*band(q.y,0.,H,blur*.85);',
    ' float g=.0105;float m=1.;',
    ' for(int k=1;k<4;k++){float c=float(k)*.25;if(c<W-.01){m*=1.-band(q.x,c-g,c+g,blur*.9+.0015);}}',
    ' m*=1.-band(q.y,H*.615-g*.85,H*.615+g*.85,blur*.8+.0015);',
    ' return e*m;}',
    'void twig(vec2 w,vec2 a,vec2 b,float w0,float w1,float soft,inout float br,inout float d){',
    ' vec2 r=sg(w,a,b);float wd=mix(w0,w1,r.y);br=max(br,1.-smoothstep(wd,wd+.005+soft*.6,r.x));d=min(d,r.x);}',
    'float leaves(vec2 q,float t,float soft,float sc,float near,float seed){',
    ' float lv=0.;vec2 gp=q*sc;vec2 id=floor(gp);',
    ' for(int j=-1;j<=1;j++){for(int i=-1;i<=1;i++){',
    '  vec2 c=id+vec2(float(i),float(j));vec2 r=hash22(c+seed);',
    '  vec2 ctr=c+.5+(r-.5)*.9;',
    '  float ang=-.7+(r.x-.5)*2.6+sin(t*.55+r.y*6.2832)*.2;',
    '  vec2 dl=gp-ctr;float cs=cos(ang),sn=sin(ang);',
    '  dl=vec2(cs*dl.x+sn*dl.y,-sn*dl.x+cs*dl.y);',
    '  float sz=.30+.30*r.y;',
    '  float e=length(dl*vec2(1.,2.3))/sz;',
    '  float th=hash21(c*1.7+3.1+seed);',
    '  float on=smoothstep(th-.10,th+.10,near*1.25-.06);',
    '  lv=max(lv,(1.-smoothstep(.30,1.05+soft*sc*.5,e))*on);',
    ' }}',
    ' return lv;}',
    'float tree(vec2 q,float t,float soft,float W){',
    ' q.x+=(1.-W)*.82;',
    ' q+=.0035*vec2(sin(t*.62+q.y*6.),cos(t*.47+q.x*5.));',
    ' vec2 w=q;w.y+=.03*sin(q.x*7.+.8);w.x+=.018*sin(q.y*10.);',
    ' float br=0.;float d=1e3;',
    ' twig(w,vec2(1.10,.80),vec2(.52,.42),.012,.006,soft,br,d);',
    ' twig(w,vec2(.52,.42),vec2(.30,.36),.006,.002,soft,br,d);',
    ' twig(w,vec2(.78,.60),vec2(.62,.69),.005,.002,soft,br,d);',
    ' twig(w,vec2(.66,.52),vec2(.57,.22),.005,.002,soft,br,d);',
    ' twig(w,vec2(.88,.67),vec2(.86,.36),.006,.002,soft,br,d);',
    ' twig(w,vec2(.865,.47),vec2(.74,.30),.004,.0015,soft,br,d);',
    ' twig(w,vec2(.43,.395),vec2(.36,.54),.004,.0015,soft,br,d);',
    ' twig(w,vec2(.97,.72),vec2(1.0,.45),.005,.002,soft,br,d);',
    ' float near=1.-smoothstep(0.,.135,d);',
    ' float lv=max(leaves(q,t,soft,12.,near,uSeed),leaves(q+7.3,t,soft,19.,near,uSeed+5.)*.92);',
    ' return clamp(max(br*.9,lv),0.,1.);}',
    'void main(){',
    ' vec2 uv=gl_FragCoord.xy/uRes;float asp=uRes.x/uRes.y;',
    ' vec2 p=vec2(uv.x*asp,uv.y);float t=uTime;float W=uCols*.25;',
    ' float cx=uCorner*asp;float side=step(cx,p.x);',
    ' vec2 pw=p;pw.y-=side*(p.x-cx)*.55;pw.x=mix(p.x,cx+(p.x-cx)*1.7,side);',
    ' float ein=1.-pow(1.-clamp(uIn,0.,1.),3.);',
    ' vec2 o=uOrigin*vec2(asp,1.);',
    ' o.x+=-(1.-ein)*1.25*uScale+uScroll*.20+uMouse.x*.014+sin(t*.045)*.012;',
    ' o.y+=(1.-ein)*.10-uScroll*.12+uMouse.y*.008;',
    ' vec2 e1=vec2(.9205,-.3907);vec2 e2=vec2(.1908,.9816);',
    ' vec2 d=(pw-o)/uScale;float det=e1.x*e2.y-e1.y*e2.x;',
    ' vec2 q=vec2((d.x*e2.y-d.y*e2.x)/det,(e1.x*d.y-e1.y*d.x)/det);',
    ' float far=clamp(q.x/W*.62+q.y/H*.55,0.,1.4);',
    ' float blur=mix(.0026,.078,smoothstep(.05,1.25,far))+(1.-ein)*.06;',
    ' float L=windowLight(q,blur,W);',
    ' float sh=tree(q,t,blur+.008,W)*uTree;',
    ' L*=1.-sh*.76;',
    ' L*=mix(1.,.62,smoothstep(.1,1.1,q.x/W));',
    ' L*=smoothstep(0.,.55,uIn)*(.95+.05*sin(t*.19))*uGain;',
    ' float pl=fbm(p*vec2(2.6,4.6)+uSeed*3.);float fine=fbm(p*vec2(70.,55.));',
    ' vec3 wall=uWall*(.74+.52*pl)+(fine-.5)*.014;',
    ' wall*=mix(1.,.66,side);',
    ' wall*=1.-.42*pow(length((uv-vec2(.5,.52))*vec2(1.05,1.)),2.);',
    ' vec3 warm=vec3(.925,.82,.63);vec3 ivory=vec3(.972,.935,.868);',
    ' vec3 lc=mix(warm*.80,ivory,smoothstep(.12,.88,L))*(.93+.12*pl)+(fine-.5)*.028;',
    ' lc*=mix(1.,.88,side);',
    ' float bounce=windowLight(q,.26,W)*smoothstep(0.,.6,uIn)*uGain;',
    ' vec3 col=wall+vec3(.030,.036,.050)*bounce;',
    ' col=mix(col,lc,clamp(L,0.,1.)*.96);',
    ' col*=1.-.34*(1.-smoothstep(0.,.003,abs(p.x-cx)));',
    ' float g=hash21(gl_FragCoord.xy*.713+floor(t*13.)*vec2(3.7,9.1))-.5;',
    ' col+=g*.05;',
    ' gl_FragColor=vec4(col,1.);}'
  ].join('\n');

  function build(canvas) {
    var gl = null;
    try {
      gl = canvas.getContext('webgl', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'low-power' });
    } catch (e) { gl = null; }
    if (!gl) return null;
    function sh(type, src) {
      var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { if (window.console) console.warn(gl.getShaderInfoLog(s)); return null; }
      return s;
    }
    var vs = sh(gl.VERTEX_SHADER, VERT), fs = sh(gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return null;
    var pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
    gl.useProgram(pr);
    var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    var U = {};
    ['uRes', 'uTime', 'uIn', 'uSeed', 'uScroll', 'uCorner', 'uTree', 'uScale', 'uGain', 'uCols', 'uMouse', 'uOrigin', 'uWall'].forEach(function (n) { U[n] = gl.getUniformLocation(pr, n); });
    return { gl: gl, U: U };
  }

  function paint(ctx, w, h, o) {
    var gl = ctx.gl, U = ctx.U;
    gl.viewport(0, 0, w, h);
    gl.uniform2f(U.uRes, w, h);
    gl.uniform1f(U.uTime, o.time);
    gl.uniform1f(U.uIn, o.enter);
    gl.uniform1f(U.uSeed, o.seed);
    gl.uniform1f(U.uScroll, o.scroll);
    gl.uniform1f(U.uCorner, o.corner);
    gl.uniform1f(U.uTree, o.tree);
    gl.uniform1f(U.uScale, o.scale);
    gl.uniform1f(U.uGain, o.gain);
    gl.uniform1f(U.uCols, o.cols || 3);
    gl.uniform2f(U.uMouse, o.mx, o.my);
    gl.uniform2f(U.uOrigin, o.ox, o.oy);
    gl.uniform3f(U.uWall, o.wall[0], o.wall[1], o.wall[2]);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  var NAVY = [0.043, 0.082, 0.141];
  var t0 = performance.now();
  function now() { return RM ? 31.0 : (performance.now() - t0) / 1000; }

  /* ───── 첫 화면 ───── */
  var hero = document.getElementById('light-hero');
  var heroCtx = null, heroVisible = true, heroScroll = 0, heroScrollT = 0, mx = 0, my = 0, mxT = 0, myT = 0;
  var enterStart = -1, heroDirty = true, heroW = 0, heroH = 0;

  function heroParams() {
    var asp = heroW / Math.max(1, heroH);
    if (asp < 0.8) return { ox: -0.22, oy: 0.615, scale: 0.60, corner: 0.93, cols: 4 };   // 휴대폰 세로
    if (asp < 1.25) return { ox: 0.06, oy: 0.62, scale: 0.86, corner: 0.80, cols: 3 };     // 태블릿
    return { ox: 0.175, oy: 0.60, scale: 1.15, corner: 0.665, cols: 3 };                   // 데스크톱
  }
  function sizeHero() {
    if (!hero) return;
    var r = hero.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    var w = Math.max(2, Math.round(r.width * dpr)), h = Math.max(2, Math.round(r.height * dpr));
    var cap = 2400000; if (w * h > cap) { var k = Math.sqrt(cap / (w * h)); w = Math.round(w * k); h = Math.round(h * k); }
    if (w !== heroW || h !== heroH) { heroW = w; heroH = h; hero.width = w; hero.height = h; heroDirty = true; }
  }
  function drawHero() {
    var t = now();
    var enter = RM ? 1 : (enterStart < 0 ? 0 : Math.min(1, (performance.now() - enterStart) / 2300));
    heroScroll += (heroScrollT - heroScroll) * 0.12;
    mx += (mxT - mx) * 0.05; my += (myT - my) * 0.05;
    var hp = heroParams();
    paint(heroCtx, heroW, heroH, { time: t, enter: enter, seed: 1.0, scroll: heroScroll, corner: hp.corner, tree: 1.0, scale: hp.scale, cols: hp.cols, gain: 1.0, mx: mx, my: my, ox: hp.ox, oy: hp.oy, wall: NAVY });
  }

  /* ───── 사진 자리 ───── */
  var slots = [], shared = null, sharedCanvas = null;
  function initSlots() {
    var els = [].slice.call(document.querySelectorAll('canvas[data-light]'));
    if (!els.length) return;
    sharedCanvas = document.createElement('canvas'); sharedCanvas.width = 4; sharedCanvas.height = 4;
    shared = build(sharedCanvas);
    if (!shared) { root.classList.add('no-gl-slot'); return; }
    els.forEach(function (el, i) {
      var o = (el.getAttribute('data-origin') || '0.05,0.52').split(',');
      var wall = el.getAttribute('data-wall') === 'lift' ? [0.066, 0.118, 0.196] : NAVY;
      slots.push({
        el: el, c2: el.getContext('2d'), vis: false, done: false, w: 0, h: 0,
        seed: parseFloat(el.getAttribute('data-light')) || (i + 2),
        ox: parseFloat(o[0]), oy: parseFloat(o[1]),
        scale: parseFloat(el.getAttribute('data-scale')) || 0.85,
        tree: el.hasAttribute('data-tree') ? parseFloat(el.getAttribute('data-tree')) : 1,
        gain: parseFloat(el.getAttribute('data-gain')) || 1,
        cols: parseFloat(el.getAttribute('data-cols')) || 3,
        follow: el.hasAttribute('data-follow') ? (el.closest('.sec') || el) : null, sc: 0,
        wall: wall
      });
    });
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) { for (var i = 0; i < slots.length; i++) if (slots[i].el === e.target) slots[i].vis = e.isIntersecting; });
        kick();
      }, { rootMargin: '120px 0px' });
      slots.forEach(function (s) { io.observe(s.el); });
    } else { slots.forEach(function (s) { s.vis = true; }); }
  }
  function drawSlots() {
    if (!shared) return;
    var t = now();
    for (var i = 0; i < slots.length; i++) {
      var s = slots[i];
      if (!s.vis) continue;
      if (RM && s.done) continue;
      var r = s.el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      var w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
      var cap = 520000; if (w * h > cap) { var k = Math.sqrt(cap / (w * h)); w = Math.round(w * k); h = Math.round(h * k); }
      if (w !== s.w || h !== s.h) { s.w = w; s.h = h; s.el.width = w; s.el.height = h; s.done = false; }
      if (sharedCanvas.width < w || sharedCanvas.height < h) {
        sharedCanvas.width = Math.max(sharedCanvas.width, w); sharedCanvas.height = Math.max(sharedCanvas.height, h);
      }
      if (s.follow) { var fr = s.follow.getBoundingClientRect(), vh = window.innerHeight; var tp = Math.max(0, Math.min(1, (vh - fr.top) / (vh + fr.height))); s.sc += ((tp - 0.5) * 3.0 - s.sc) * (RM ? 1 : 0.2); }
      paint(shared, w, h, { time: t + s.seed * 7.3, enter: 1, seed: s.seed, scroll: s.sc, corner: 3.0, tree: s.tree, scale: s.scale, cols: s.cols, gain: s.gain, mx: mx, my: my, ox: s.ox, oy: s.oy, wall: s.wall });
      try { s.c2.drawImage(sharedCanvas, 0, sharedCanvas.height - h, w, h, 0, 0, w, h); s.done = true; s.el.classList.add('is-on'); } catch (e) { /* 그대로 대체 그림이 보입니다 */ }
    }
  }

  /* ───── 돌리기 ───── */
  var frame = 0, running = false;
  function tick() {
    running = true;
    frame++;
    if (!document.hidden) {
      if (heroCtx && heroVisible) {
        var settling = (enterStart > 0 && performance.now() - enterStart < 2600) || Math.abs(heroScrollT - heroScroll) > 0.001 || Math.abs(mxT - mx) > 0.002;
        if (heroDirty || settling || frame % 2 === 0) { drawHero(); heroDirty = false; }
      }
      if (frame % 4 === 0) drawSlots();
    }
    if (RM) { running = false; return; }
    requestAnimationFrame(tick);
  }
  function kick() { if (!running) requestAnimationFrame(tick); }

  function init() {
    if (hero) {
      heroCtx = build(hero);
      if (heroCtx) {
        root.classList.add('gl-on');
        sizeHero();
        hero.addEventListener('webglcontextlost', function (e) { e.preventDefault(); heroCtx = null; root.classList.remove('gl-on'); root.classList.add('no-gl'); });
        if ('IntersectionObserver' in window) {
          new IntersectionObserver(function (es) { heroVisible = es[0].isIntersecting; }, { rootMargin: '60px 0px' }).observe(hero);
        }
      } else { root.classList.add('no-gl'); }
    }
    initSlots();
    window.addEventListener('resize', function () { sizeHero(); slots.forEach(function (s) { s.done = false; }); kick(); });
    window.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      mxT = (e.clientX / window.innerWidth) * 2 - 1; myT = -((e.clientY / window.innerHeight) * 2 - 1);
    }, { passive: true });
    document.addEventListener('visibilitychange', function () { if (!document.hidden) kick(); });
    kick();
  }

  window.SosomLight = {
    enter: function () { if (enterStart < 0) enterStart = performance.now(); kick(); },
    scroll: function (p) { heroScrollT = p; },
    refresh: function () { sizeHero(); slots.forEach(function (s) { s.done = false; }); kick(); },
    ok: function () { return !!heroCtx; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
