/* 소솜피부과 시안 4 「지면」
   코드로 그린 이미지 세 가지: 천의 주름(cloth), 벽에 든 빛(light), 물결(water).
   WebGL 컨텍스트 하나로 그려서 각 이미지 틀의 2D 캔버스에 옮깁니다.
   화면 밖이거나 탭이 가려지면 그리지 않습니다. WebGL을 못 쓰면 CSS 배경이 그대로 보입니다. */
(function () {
  'use strict';

  var RM = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var DPR = Math.min(window.devicePixelRatio || 1, 1.75);

  var VERT = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';

  var HEAD = [
    '#ifdef GL_FRAGMENT_PRECISION_HIGH',
    'precision highp float;',
    '#else',
    'precision mediump float;',
    '#endif',
    'uniform vec2 uRes;uniform float uK;uniform float uT;uniform float uSeed;',
    'uniform vec4 uA;uniform vec4 uB;uniform vec2 uM;uniform float uDark;',
    'float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}',
    'float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);',
    ' return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}',
    'float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+vec2(17.1,9.2);a*=.5;}return s;}',
    'float fbm2(vec2 p){return .6*vn(p)+.4*vn(p*2.07+vec2(5.3,1.7));}',
    /* 필름 입자: 화면 픽셀 기준이라 해상도를 낮춰 그려도 굵기가 비슷합니다 */
    'vec3 grain(vec3 c,vec2 cp,float amt){float g=hash(floor(cp*1.6)+fract(uT*.61)*113.)-.5;',
    ' float g2=hash(floor(cp*.8)+fract(uT*.37)*71.)-.5;return c+(g*.7+g2*.3)*amt;}'
  ].join('\n');

  /* ── 천 ──────────────────────────────────────────────
     한 점(폴대 끝)에서 퍼져 내려오는 주름입니다. uA = (꼭짓점 x, y, 주름 수, 굴곡 크기)
     uB = (확대, 요철 세기, 가로 처짐, 그림자 깊이) */
  var CLOTH = HEAD + [
    'uniform sampler2D uText;uniform float uTextOn;uniform vec2 uTextOff;',
    'float H(vec2 p){',
    ' float t=uT;',
    ' vec2 d=p-uA.xy;float r=length(d);float ang=atan(d.x,-d.y);',
    ' float n1=fbm(p*uA.w+vec2(uSeed,t*.028));',
    /* 주름마다 깊이가 다릅니다 */
    ' float wv=fbm2(vec2(ang*2.6+uSeed,r*1.2-t*.018));',
    ' float ph=ang*uA.z+(n1-.5)*5.6+r*.7;',
    ' float open=smoothstep(.0,.9,r);',
    ' float a=sin(ph+.4*sin(t*.15+r*2.2));',
    /* 능선은 둥글고 골은 좁게 */
    ' float ridge=a*.5+.5;ridge=ridge*ridge*(3.-2.*ridge);',
    ' float b=sin(ph*2.07+(wv-.5)*6.+1.3-t*.07);',
    ' float h=(ridge-.5)*(.5+.75*wv)*open;',
    ' h+=b*.15*open*(1.-.5*ridge);',
    ' h+=(n1-.5)*.55;',
    ' h+=uB.z*sin(p.y*4.4+n1*5.5+t*.06+p.x*1.3)*(1.-.45*open);',
    ' return h;}',
    'void main(){',
    ' vec2 uv=gl_FragCoord.xy/uRes;float asp=uRes.x/uRes.y;',
    ' vec2 p=vec2((uv.x-.5)*asp,uv.y-.5)*uB.x;',
    ' float e=1.7*uB.x/uRes.y;',
    ' float h=H(p),hx=H(p+vec2(e,0.)),hy=H(p+vec2(0.,e));',
    ' vec2 g=vec2(hx-h,hy-h)/e;',
    ' vec3 n=normalize(vec3(-g*uB.y,1.));',
    ' vec3 L=normalize(vec3(-.58+uM.x*.3,.46+uM.y*.22,.62));',
    ' float dif=dot(n,L);',
    ' float lit=clamp((dif+.18)/1.12,0.,1.);',
    /* 빛 쪽에 더 높은 주름이 있으면 그늘이 집니다 */
    ' float hs=H(p+L.xy*.07*uB.x);',
    ' float occ=smoothstep(.05,.85,hs-h);',
    ' float ao=smoothstep(-.6,.35,h);',
    ' float sh=lit*mix(.62,1.,ao)*(1.-occ*uB.w);',
    ' sh=pow(sh,.9);',
    ' vec3 Hh=normalize(L+vec3(0.,0.,1.));',
    ' float sp=pow(max(dot(n,Hh),0.),26.)*.1;',
    ' vec3 cS=mix(vec3(.12,.16,.25),vec3(.02,.04,.09),uDark);',
    ' vec3 cM=mix(vec3(.71,.655,.56),vec3(.075,.115,.2),uDark);',
    ' vec3 cL=mix(vec3(.955,.925,.865),vec3(.34,.39,.49),uDark);',
    ' vec3 col=mix(cS,cM,smoothstep(.06,.5,sh));',
    ' col=mix(col,cL,smoothstep(.4,.9,sh));',
    ' col+=sp*mix(1.,.5,uDark);',
    /* 천 너머의 글자: 천이 가까운 골에서는 또렷하고, 부풀어 나온 능선에서는 흐려집니다 */
    ' if(uTextOn>.001){',
    '  float hn=smoothstep(-.5,.5,h);',
    '  vec2 tuv=uv+uTextOff/uRes*uK+n.xy*.006*hn;',
    '  float rad=mix(.6,9.,hn*hn)*uK/uRes.y;',
    '  float ink=0.;',
    '  for(int i=0;i<8;i++){float fi=float(i);float an=fi*2.39996+hash(gl_FragCoord.xy)*6.283;float rr=sqrt((fi+.5)/8.);',
    '   ink+=texture2D(uText,tuv+vec2(cos(an),sin(an))*rr*rad*vec2(1./asp,1.)).a;}',
    '  ink/=8.;',
    '  float vis=mix(.94,.2,hn)*(1.-occ*.35);',
    '  vec3 inkc=vec3(.07,.118,.2)*(.72+.5*sh);',
    '  col=mix(col,inkc,ink*vis*uTextOn);',
    ' }',
    ' vec2 cp=gl_FragCoord.xy/uK;',
    ' float weave=vn(vec2(cp.x*1.25,cp.y*.09)+g*3.)+vn(vec2(cp.x*.09,cp.y*1.25)-g*3.);',
    ' col*=.955+.045*weave;',
    ' float vg=smoothstep(1.25,.25,length((uv-.5)*vec2(1.,1.15)));',
    ' col*=mix(.88,1.,vg);',
    ' col=grain(col,cp,.055);',
    ' gl_FragColor=vec4(col,1.);}'
  ].join('\n');

  /* ── 벽에 든 빛 ──────────────────────────────────────
     회벽에 창으로 든 빛이 비스듬히 누워 있고, 얇은 커튼 그림자가 천천히 지나갑니다.
     uA = (빛의 x, y, 기울기, 크기)  uB = (창살 가로 칸, 세로 칸, 커튼 세기, 모서리 그늘) */
  var LIGHT = HEAD + [
    'float pane(vec2 q,float soft,float nx,float ny){',
    ' float bx=smoothstep(-.5-soft,-.5+soft,q.x)*(1.-smoothstep(.5-soft,.5+soft,q.x));',
    ' float by=smoothstep(-.78-soft,-.78+soft,q.y)*(1.-smoothstep(.78-soft,.78+soft,q.y));',
    ' float fx=abs(fract(q.x*nx+.5)-.5)/nx;float fy=abs(fract((q.y/1.56)*ny+.5)-.5)/ny*1.56;',
    ' float mx=smoothstep(.012,.012+soft*.9,fx);float my=smoothstep(.010,.010+soft*.9,fy);',
    ' return bx*by*mx*my;}',
    'void main(){',
    ' vec2 uv=gl_FragCoord.xy/uRes;float asp=uRes.x/uRes.y;',
    ' vec2 p=vec2((uv.x-.5)*asp,uv.y-.5);float t=uT;',
    ' float drift=.035*sin(t*.045+uSeed)+uM.x*.03;',
    ' vec2 s=vec2(p.x+p.y*uA.z+drift,p.y*.94-p.x*.1+uM.y*.02);',
    ' vec2 q=(s-uA.xy)/uA.w;',
    ' float soft=.03+.07*smoothstep(.9,-.9,q.y);',
    ' float win=pane(q,soft,uB.x,uB.y);',
    /* 얇은 커튼: 세로 주름이 빛을 고르지 않게 거릅니다 */
    ' float cw=fbm(vec2(q.y*.8,t*.05+uSeed));',
    ' float cur=.5+.5*sin(q.x*13.+cw*6.+t*.1);',
    ' cur=mix(1.,.62+.38*cur,uB.z);',
    ' float cloud=clamp(.84+.16*sin(t*.09+uSeed*2.)+(fbm(vec2(t*.035,uSeed))-.5)*.3,0.,1.);',
    ' float la=win*cur*cloud;',
    ' float pl=fbm(p*5.+uSeed)*.6+fbm2(p*34.+uSeed)*.4;',
    ' vec3 wS=mix(vec3(.63,.585,.52),vec3(.07,.1,.17),uDark);',
    ' vec3 wL=mix(vec3(.975,.945,.875),vec3(.52,.55,.6),uDark);',
    ' vec3 col=mix(wS,wL,la);',
    /* 빛이 닿지 않는 모서리는 남회색으로 가라앉습니다 */
    ' float cs=smoothstep(.15,1.35,length(p-vec2(.62*asp,-.62)))',
    '   *smoothstep(-.2,1.2,length(p-vec2(-.7*asp,.75))+.3);',
    ' col=mix(mix(vec3(.16,.2,.29),vec3(.01,.03,.07),uDark),col,mix(1.,clamp(cs+.25+la*.5,0.,1.),uB.w));',
    ' col*=.93+.12*pl;',
    ' vec2 cp=gl_FragCoord.xy/uK;',
    ' col=grain(col,cp,.055);',
    ' gl_FragColor=vec4(col,1.);}'
  ].join('\n');

  /* ── 물결 ────────────────────────────────────────────
     위에서 내려다본 물. 한가운데에서 동심원이 천천히 번져 나갑니다(약이 끓어오르는 한소끔).
     uA = (중심 x, y, 고리 촘촘함, 잦아드는 빠르기)  uB = (고리 세기, 잔물결, 빛 방향, 두 번째 물결) */
  var WATER = HEAD + [
    'float W(vec2 p){float t=uT;',
    ' float d=length(p-uA.xy);',
    ' float wob=fbm2(p*2.2+vec2(uSeed,t*.04))*.9;',
    ' float h=sin(d*uA.z-t*1.05+wob)*exp(-d*uA.w)*uB.x*smoothstep(.0,.07,d);',
    ' vec2 c2=uA.xy+vec2(.46,-.34);float d2=length(p-c2);',
    ' h+=sin(d2*uA.z*1.25-t*1.3+1.4)*exp(-d2*3.6)*uB.w*smoothstep(.0,.05,d2);',
    ' h+=(fbm(p*1.7+vec2(t*.04,-t*.028)+uSeed)-.5)*uB.y;',
    ' return h;}',
    'void main(){',
    ' vec2 uv=gl_FragCoord.xy/uRes;float asp=uRes.x/uRes.y;',
    ' vec2 p=vec2((uv.x-.5)*asp,uv.y-.5);',
    ' float e=1.6/uRes.y;',
    ' float h=W(p),hx=W(p+vec2(e,0.)),hy=W(p+vec2(0.,e));',
    ' vec2 g=vec2(hx-h,hy-h)/e;',
    /* 수면에 비친 방: 한쪽 위에는 밝은 창, 반대쪽은 어둡습니다. 물결이 그 경계를 흔듭니다. */
    ' vec2 wdir=normalize(vec2(-.5+uM.x*.3,.75+uM.y*.2));',
    ' float base=dot(p,wdir)*.95+uB.z;',
    ' float tilt=dot(g,wdir)*.03;',
    ' float sky=base-tilt;',
    ' float bright=smoothstep(-.55,.6,sky);',
    ' float glint=smoothstep(.02,.16,-tilt)*smoothstep(-.5,.3,base);',
    ' vec3 deep=mix(vec3(.085,.125,.205),vec3(.025,.045,.095),uDark);',
    ' vec3 mid=mix(vec3(.6,.57,.52),vec3(.17,.22,.31),uDark);',
    ' vec3 hi=mix(vec3(.94,.915,.86),vec3(.5,.54,.6),uDark);',
    ' vec3 col=mix(deep,mid,smoothstep(.0,.62,bright));',
    ' col=mix(col,hi,smoothstep(.5,1.,bright));',
    ' col=mix(col,vec3(.975,.955,.9),glint*mix(.55,.7,uDark));',
    ' float vg=smoothstep(1.2,.2,length(uv-.5));col*=mix(.84,1.,vg);',
    ' vec2 cp=gl_FragCoord.xy/uK;',
    ' col=grain(col,cp,.05);',
    ' gl_FragColor=vec4(col,1.);}'
  ].join('\n');

  var FRAG = { cloth: CLOTH, light: LIGHT, water: WATER };

  /* 그림마다 다른 구도. 같은 종류라도 서로 다른 장면이 되게 합니다. */
  var PRESET = {
    'cloth:cover': { A: [0.22, 0.95, 9.0, 1.1], B: [1.0, 0.15, 0.06, 0.4], seed: 3.1 },
    'cloth:close': { A: [-0.62, 1.5, 17.0, 1.15], B: [0.82, 0.14, 0.04, 0.4], seed: 7.7 },
    'cloth:drape': { A: [0.05, 1.9, 22.0, 0.9], B: [1.15, 0.12, 0.03, 0.4], seed: 1.9 },
    'cloth:swag': { A: [0.7, 1.3, 14.0, 1.0], B: [1.2, 0.14, 0.045, 0.4], seed: 11.3 },
    'cloth:night': { A: [0.55, 1.0, 9.0, 1.05], B: [1.0, 0.16, 0.06, 0.45], seed: 5.3, dark: 1 },
    'light:a': { A: [0.02, 0.04, 0.42, 0.44], B: [2, 3, 0.8, 1], seed: 2.0 },
    'light:b': { A: [-0.12, -0.02, -0.3, 0.56], B: [1, 2, 1, 1], seed: 6.4 },
    'light:c': { A: [0.16, 0.1, 0.62, 0.36], B: [3, 4, 0.55, 1], seed: 9.1 },
    'light:slit': { A: [0.0, 0.0, 0.5, 0.3], B: [1, 1, 1, 1], seed: 4.2 },
    'light:night': { A: [0.1, 0.0, 0.45, 0.5], B: [2, 3, 0.8, 1], seed: 8.8, dark: 1 },
    'water:a': { A: [-0.04, 0.02, 34.0, 2.3], B: [1.0, 0.9, 0.0, 0.45], seed: 4.0 },
    'water:b': { A: [0.22, -0.16, 27.0, 1.8], B: [0.9, 0.8, 0.1, 0.7], seed: 12.5 },
    'water:still': { A: [-0.26, 0.24, 30.0, 1.5], B: [0.8, 0.45, 0.15, 0.5], seed: 2.7 },
    'water:night': { A: [0.0, 0.0, 30.0, 2.0], B: [1.0, 1.0, -0.1, 0.5], seed: 6.1, dark: 1 }
  };

  var glc = null, gl = null, progs = {}, glOK = false, lost = false;
  var plates = [];
  var t0 = performance.now();
  var running = false;

  function initGL() {
    try {
      glc = document.createElement('canvas');
      glc.width = 2; glc.height = 2;
      var opt = { antialias: false, alpha: false, depth: false, stencil: false, preserveDrawingBuffer: false, powerPreference: 'default' };
      gl = glc.getContext('webgl', opt) || glc.getContext('experimental-webgl', opt);
      if (!gl) return false;
      var buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      glc.addEventListener('webglcontextlost', function (e) { e.preventDefault(); lost = true; document.documentElement.classList.add('no-gl'); });
      glc.addEventListener('webglcontextrestored', function () {
        lost = false; progs = {};
        var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
        plates.forEach(function (p) { p.tex = null; p.dirty = true; if (p.text) p.textDirty = true; });
        document.documentElement.classList.remove('no-gl');
      });
      return true;
    } catch (e) { return false; }
  }

  function program(kind) {
    if (progs[kind]) return progs[kind];
    function sh(type, src) {
      var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { throw new Error(kind + ': ' + gl.getShaderInfoLog(s)); }
      return s;
    }
    var p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FRAG[kind]));
    gl.bindAttribLocation(p, 0, 'a');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(kind + ' link: ' + gl.getProgramInfoLog(p));
    var u = {};
    ['uRes', 'uK', 'uT', 'uSeed', 'uA', 'uB', 'uM', 'uDark', 'uText', 'uTextOn', 'uTextOff'].forEach(function (n) { u[n] = gl.getUniformLocation(p, n); });
    progs[kind] = { p: p, u: u };
    return progs[kind];
  }

  function Plate(el) {
    var parts = (el.getAttribute('data-gfx') || 'cloth:cover').split(':');
    this.el = el;
    this.kind = FRAG[parts[0]] ? parts[0] : 'cloth';
    var pre = PRESET[this.kind + ':' + (parts[1] || '')] || PRESET[this.kind + ':' + (this.kind === 'cloth' ? 'cover' : 'a')];
    this.A = pre.A.slice(); this.B = pre.B.slice();
    this.seed = pre.seed; this.dark = pre.dark || 0;
    this.maxPx = +(el.getAttribute('data-px') || 380000);
    this.fps = +(el.getAttribute('data-fps') || 30);
    this.canvas = document.createElement('canvas');
    this.canvas.setAttribute('aria-hidden', 'true');
    this.ctx = this.canvas.getContext('2d');
    el.insertBefore(this.canvas, el.firstChild);
    this.visible = false; this.last = 0; this.dirty = true; this.drawn = false;
    this.w = 0; this.h = 0; this.k = 1;
    this.m = [0, 0]; this.mt = [0, 0];
    this.tOff = 0;            /* 바람이 한 번 스칠 때 더해지는 시간 */
    this.text = null; this.tex = null; this.textDirty = false;
    this.textOn = 0; this.textOff = [0, 0];
    el.__plate = this;
  }
  Plate.prototype.measure = function () {
    var cw = this.el.clientWidth, ch = this.el.clientHeight;
    if (!cw || !ch) return false;
    var k = DPR;
    if (cw * ch * k * k > this.maxPx) k = Math.sqrt(this.maxPx / (cw * ch));
    var w = Math.max(2, Math.round(cw * k)), h = Math.max(2, Math.round(ch * k));
    if (w !== this.w || h !== this.h) {
      this.w = w; this.h = h; this.k = w / cw;
      this.canvas.width = w; this.canvas.height = h;
      this.dirty = true;
    }
    return true;
  };
  Plate.prototype.render = function (now) {
    if (!glOK || lost) return;
    if (!this.w && !this.measure()) return;
    var w = this.w, h = this.h;
    if (glc.width < w || glc.height < h) { glc.width = Math.max(glc.width, w); glc.height = Math.max(glc.height, h); }
    var pr;
    try { pr = program(this.kind); } catch (e) { glOK = false; document.documentElement.classList.add('no-gl'); if (window.console) console.warn(String(e)); return; }
    var u = pr.u;
    gl.viewport(0, 0, w, h);
    gl.useProgram(pr.p);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    var t = RM ? 14 + this.seed : (now - t0) / 1000 + 20 + this.seed * 3 + this.tOff;
    gl.uniform2f(u.uRes, w, h);
    gl.uniform1f(u.uK, this.k);
    gl.uniform1f(u.uT, t);
    gl.uniform1f(u.uSeed, this.seed);
    gl.uniform4f(u.uA, this.A[0], this.A[1], this.A[2], this.A[3]);
    gl.uniform4f(u.uB, this.B[0], this.B[1], this.B[2], this.B[3]);
    this.m[0] += (this.mt[0] - this.m[0]) * 0.04; this.m[1] += (this.mt[1] - this.m[1]) * 0.04;
    gl.uniform2f(u.uM, this.m[0], this.m[1]);
    gl.uniform1f(u.uDark, this.dark);
    if (this.kind === 'cloth') {
      var on = 0;
      if (this.text) {
        if (!this.tex) { this.tex = gl.createTexture(); this.textDirty = true; }
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.tex);
        if (this.textDirty) {
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.text);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          this.textDirty = false;
        }
        gl.uniform1i(u.uText, 0);
        on = this.textOn;
      }
      gl.uniform1f(u.uTextOn, on);
      /* 글자 위치 어긋남(CSS px). 화면 y는 아래로, 셰이더 y는 위로 자랍니다. */
      gl.uniform2f(u.uTextOff, -this.textOff[0], this.textOff[1]);
    }
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    this.ctx.drawImage(glc, 0, glc.height - h, w, h, 0, 0, w, h);
    if (!this.drawn) { this.drawn = true; this.el.classList.add('is-drawn'); }
    this.last = now; this.dirty = false;
  };

  var io = null, ro = null;

  function frame(now) {
    running = false;
    if (document.hidden) return;
    var any = false;
    for (var i = 0; i < plates.length; i++) {
      var p = plates[i];
      if (!p.visible) continue;
      any = true;
      if (RM) { if (p.dirty) p.render(now); continue; }
      if (p.dirty || now - p.last >= 1000 / p.fps - 2) p.render(now);
    }
    if (any && !RM) kick(); else if (any && RM) { /* 정지 화면: 다시 그릴 일이 생길 때만 */ }
  }
  function kick() { if (!running) { running = true; requestAnimationFrame(frame); } }

  function scan(root) {
    var els = (root || document).querySelectorAll('[data-gfx]');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el.__plate) continue;
      var p = new Plate(el);
      plates.push(p);
      if (io) io.observe(el);
      if (ro) ro.observe(el);
    }
    kick();
  }

  function start() {
    glOK = initGL();
    if (!glOK) { document.documentElement.classList.add('no-gl'); }
    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          var p = e.target.__plate; if (!p) return;
          p.visible = e.isIntersecting;
          if (p.visible) { p.measure(); p.dirty = true; }
        });
        kick();
      }, { rootMargin: '12% 0px 12% 0px' });
    }
    if ('ResizeObserver' in window) {
      ro = new ResizeObserver(function (es) {
        es.forEach(function (e) { var p = e.target.__plate; if (p && p.measure()) { p.dirty = true; } });
        kick();
      });
    }
    scan(document);
    if (!io) { plates.forEach(function (p) { p.visible = true; }); kick(); }
    document.addEventListener('visibilitychange', function () { if (!document.hidden) kick(); });
  }

  window.SosomGfx = {
    scan: scan,
    kick: kick,
    get: function (el) { return el && el.__plate; },
    ok: function () { return glOK && !lost; },
    reduced: RM,
    /* 천 너머로 비칠 글자 그림을 넘깁니다 */
    setText: function (el, canvas) {
      var p = el && el.__plate; if (!p) return;
      p.text = canvas; p.textDirty = true; p.dirty = true; kick();
    },
    pointer: function (el, x, y) { var p = el && el.__plate; if (p) { p.mt[0] = x; p.mt[1] = y; } },
    dirty: function (el) { var p = el && el.__plate; if (p) { p.dirty = true; kick(); } }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
