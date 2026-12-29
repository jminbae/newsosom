/* 소솜피부과 홈페이지 2번 시안 피드백
   질문은 questions.json, 저장소 연결 값은 config.js에 있습니다.
   불러오거나 입력받은 글은 모두 textContent와 value로만 화면에 넣습니다. */
(function () {
  'use strict';

  /* ---------- 환경 ---------- */

  var CFG = window.DECIDE_CONFIG || {};
  var TOKEN = (new URLSearchParams(location.search).get('k') || '').trim();
  var BASE = String(CFG.url || '').replace(/\/+$/, '');
  var SERVER = !!(BASE && CFG.key && TOKEN);
  var STORE_KEY = 'sosom-decide:' + (TOKEN || 'local');
  var NOTES_KEY = 'free.notes';
  var MAX_FILE = 15728640;
  var FILE_TYPES = {
    jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp',
    heic: 'image/heic', heif: 'image/heif', svg: 'image/svg+xml', pdf: 'application/pdf'
  };
  var PAGE_FIELDS = [
    { key: 'good', label: '좋은 점' },
    { key: 'change', label: '바꿀 점' },
    { key: 'remove', label: '뺄 것' },
    { key: 'add', label: '더할 것' }
  ];
  var TEXT = {
    saved: '저장됨',
    saving: '저장 중',
    failed: '저장하지 못했습니다. 다시 누르면 저장합니다.',
    offline: '연결하지 못했습니다. 누르면 다시 연결합니다.',
    long: '글이 너무 길어 저장하지 못했습니다. 줄여 주십시오.',
    local: '이 기기에만 저장됩니다'
  };

  var TEXT_UNKNOWN = '주소가 맞지 않습니다. 받으신 주소를 다시 눌러 주십시오.';

  var $ = function (id) { return document.getElementById(id); };
  var main = $('main');
  var uid = 0;

  /* ---------- 작은 도구 ---------- */

  function h(tag, attrs) {
    var el = document.createElement(tag), k, v, i, c;
    if (attrs) {
      for (k in attrs) {
        v = attrs[k];
        if (v == null || v === false) continue;
        if (k === 'class') el.className = v;
        else el.setAttribute(k, v === true ? '' : v);
      }
    }
    for (i = 2; i < arguments.length; i++) {
      c = arguments[i];
      if (c == null || c === false) continue;
      if (Array.isArray(c)) c.forEach(function (x) { if (x != null && x !== false) el.append(x); });
      else el.append(c);
    }
    return el;
  }

  function clone(v) { return v == null ? v : JSON.parse(JSON.stringify(v)); }

  function findBy(list, key, value) {
    for (var i = 0; i < (list || []).length; i++) if (list[i][key] === value) return list[i];
    return null;
  }

  function fmtSize(n) {
    if (!n && n !== 0) return '';
    if (n < 1048576) return Math.max(1, Math.round(n / 1024)) + 'KB';
    return (Math.round(n / 104857.6) / 10) + 'MB';
  }

  function reducedMotion() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function isWide() {
    return window.matchMedia && window.matchMedia('(min-width: 900px)').matches;
  }

  function fit(ta) {
    ta.style.height = 'auto';
    ta.style.height = (ta.scrollHeight + 2) + 'px';
  }

  function fitAll(root) {
    Array.prototype.forEach.call(root.querySelectorAll('textarea'), fit);
  }

  /* 서버가 돌려준 값과 이 기기의 값을 견줄 때 씁니다(열쇠 순서와 무관하게 같은 글이 나옵니다). */
  function canon(v) {
    if (v == null) return 'null';
    if (typeof v !== 'object') return JSON.stringify(v);
    if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
    return '{' + Object.keys(v).sort().map(function (k) { return JSON.stringify(k) + ':' + canon(v[k]); }).join(',') + '}';
  }

  function showDialog(d) {
    clearTimeout(advanceTimer);
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
    document.documentElement.classList.add('locked');
    /* 휴대폰의 뒤로 가기가 질문을 떠나지 않고 이 창만 닫도록 방문 기록에 한 칸을 넣습니다. */
    try { if (!(history.state && history.state.ov)) history.pushState({ ov: 1 }, ''); } catch (e) { /* 기록을 못 쓰면 그대로 둡니다 */ }
  }

  /* 단추로 창을 닫았을 때 위에서 넣은 한 칸을 되돌립니다. */
  function popOverlay() {
    try { if (history.state && history.state.ov && !document.querySelector('dialog[open]')) history.back(); } catch (e) { /* 위와 같습니다 */ }
  }

  function closeDialog(d) {
    if (d.close) d.close(); else { d.removeAttribute('open'); d.dispatchEvent(new Event('close')); }
  }

  /* 뒤로 가기로 화면이 바뀌면 열려 있던 크게 보기와 의견 창을 닫습니다. */
  function closeOverlays() {
    Array.prototype.forEach.call(document.querySelectorAll('dialog[open]'), closeDialog);
    document.documentElement.classList.remove('locked');
  }

  /* ---------- 질문 ---------- */

  var sections = [];
  var items = [];
  var byId = Object.create(null);
  var secById = Object.create(null);
  var hasScope = false;
  var captures;
  var documents;
  var documentReview;

  function indexQuestions(q) {
    sections = (q && q.sections) || [];
    sections.forEach(function (s) {
      secById[s.id] = s;
      s.items = s.items || [];
      s.items.forEach(function (it) {
        it.sec = s;
        byId[it.id] = it;
        if (!it.parent) items.push(it);
      });
      s.items = s.items.filter(function (it) { return !it.parent; });
    });
    /* 「꼭 필요한 것」 표시가 일부 질문에만 있을 때만 범위를 고르게 합니다. */
    var n = items.filter(function (it) { return it.essential; }).length;
    hasScope = n > 0 && n < items.length;
  }

  /* ---------- 저장 ---------- */

  var store = { answers: {}, pending: {}, scope: 'essential' };
  var timers = {};
  var inflight = {};
  var sentValue = {};
  var failedKeys = {};
  var offline = false;
  var carried = Object.create(null);   /* 지난번에 열었을 때 보내지 못하고 남은 저장: 열쇠 → 그때의 시각 */
  var loading = 0;
  var loadDirty = null;                /* 불러오는 동안 이 화면에서 바뀐 열쇠 */
  var TIMEOUT = 20000;

  function readStore() {
    try {
      var s = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
      if (s && typeof s === 'object') {
        if (s.answers && typeof s.answers === 'object') store.answers = s.answers;
        if (s.pending && typeof s.pending === 'object') store.pending = s.pending;
        if (s.scope === 'all' || s.scope === 'essential') store.scope = s.scope;
      }
    } catch (e) { /* 저장 공간을 못 쓰는 브라우저에서도 화면은 동작합니다 */ }
    Object.keys(store.pending).forEach(function (k) {
      var p = store.pending[k];
      if (!p || typeof p !== 'object') { delete store.pending[k]; return; }
      if (p.t) carried[k] = p.t;
    });
  }

  function writeStore() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch (e) { /* 위와 같습니다 */ }
  }

  function headers(type) {
    return { apikey: CFG.key, Authorization: 'Bearer ' + CFG.key, 'Content-Type': type };
  }

  /* 20초 안에 답이 없으면 끊습니다. 끊긴 저장은 실패한 저장이 되어 다시 보냅니다. */
  function rpc(name, payload, keepalive) {
    var ctl = window.AbortController ? new AbortController() : null;
    var timer = ctl ? setTimeout(function () { ctl.abort(); }, TIMEOUT) : 0;
    return fetch(BASE + '/rest/v1/rpc/' + name, {
      method: 'POST',
      headers: headers('application/json'),
      body: JSON.stringify(payload),
      keepalive: !!keepalive,
      signal: ctl ? ctl.signal : undefined
    }).then(function (r) {
      if (r.ok) return r.json();
      return r.json().catch(function () { return {}; }).then(function (j) {
        var e = new Error((j && j.message) || ('http ' + r.status));
        throw e;
      });
    }).then(function (v) {
      clearTimeout(timer);
      return v;
    }, function (e) {
      clearTimeout(timer);
      throw e;
    });
  }

  function setAnswer(key, value, delay) {
    var before = store.answers[key], old = store.pending[key];
    if (value == null) delete store.answers[key]; else store.answers[key] = value;
    /* t: 이 기기에서 바꾼 시각, b: 바꾸기 전 값. 다른 기기에서 더 나중에 바꾼 답을 덮어쓰지 않으려고 둡니다. */
    if (SERVER) store.pending[key] = { v: value == null ? null : value, t: Date.now(), b: old ? old.b : canon(before) };
    if (loadDirty) loadDirty[key] = true;
    writeStore();
    paintProgress();
    if (!SERVER) return;
    clearTimeout(timers[key]);
    delete timers[key];
    if (delay) {
      timers[key] = setTimeout(function () { delete timers[key]; send(key); }, delay);
      paintSave();
    } else {
      send(key);
    }
    retryFailed(key);
  }

  function send(key, keepalive) {
    var p = store.pending[key];
    if (!p) return;
    var body = JSON.stringify(p.v);
    if (inflight[key]) {
      /* 화면을 떠나는 중에 더 새 값이 있으면 기다리지 않고 한 번 더 보냅니다. */
      if (keepalive && sentValue[key] !== body) {
        rpc('decide_save', { p_token: TOKEN, p_key: key, p_value: p.v }, true).catch(function () {});
      }
      return;
    }
    inflight[key] = true;
    sentValue[key] = body;
    delete failedKeys[key];
    paintSave();
    rpc('decide_save', { p_token: TOKEN, p_key: key, p_value: p.v }, keepalive).then(function () {
      inflight[key] = false;
      var cur = store.pending[key];
      if (cur && JSON.stringify(cur.v) === body) {
        delete store.pending[key];
        writeStore();
      } else if (cur && !timers[key]) {
        send(key);
      }
      /* 처음에 불러오지 못했다면, 저장이 되는 지금 다시 불러옵니다. */
      if (offline) retryNow();
      paintSave();
    }, function (e) {
      inflight[key] = false;
      if (e.message === 'unknown_token') { renderPlain(TEXT_UNKNOWN); return; }
      failedKeys[key] = /too_large/.test(e.message) ? 'long' : 'failed';
      paintSave();
    });
  }

  function retryFailed(except) {
    Object.keys(failedKeys).forEach(function (k) { if (k !== except) send(k); });
  }

  function flushAll(keepalive) {
    if (!SERVER) return;
    Object.keys(timers).forEach(function (k) { clearTimeout(timers[k]); delete timers[k]; });
    Object.keys(store.pending).forEach(function (k) { send(k, keepalive); });
  }

  function endLoad() {
    var d = loadDirty || {};
    if (--loading <= 0) { loading = 0; loadDirty = null; }
    return d;
  }

  function loadServer() {
    loading++;
    if (!loadDirty) loadDirty = Object.create(null);
    return rpc('decide_load', { p_token: TOKEN }).then(function (d) {
      var dirty = endLoad();
      if (d === null) return 'unknown';
      var a = (d && d.answers && typeof d.answers === 'object') ? d.answers : {};
      var ts = Date.parse(d && d.updated_at);
      Object.keys(store.pending).forEach(function (k) {
        var p = store.pending[k];
        /* 지난번에 남은 저장인데, 그 뒤에 다른 기기에서 같은 답을 바꿨으면 서버 값을 따릅니다. */
        if (p.t && carried[k] === p.t && !inflight[k] && ts > p.t && p.b !== undefined && canon(a[k]) !== p.b) {
          delete store.pending[k];
          delete failedKeys[k];
          return;
        }
        if (p.v == null) delete a[k]; else a[k] = p.v;
      });
      /* 불러오는 동안 이 화면에서 바꾼 답은 이 화면의 값을 지킵니다. */
      Object.keys(dirty).forEach(function (k) {
        if (store.pending[k]) return;
        if (store.answers[k] == null) delete a[k]; else a[k] = store.answers[k];
      });
      store.answers = a;
      offline = false;
      writeStore();
      return 'ok';
    }, function () {
      endLoad();
      offline = true;
      return 'offline';
    });
  }

  function saveState() {
    if (!SERVER) return 'local';
    var failed = Object.keys(failedKeys);
    if (failed.length) return failed.some(function (k) { return failedKeys[k] === 'long'; }) ? 'long' : 'failed';
    if (offline) return 'offline';
    if (Object.keys(store.pending).length) return 'saving';
    return 'saved';
  }

  /* 저장이 잘 되는 동안에는 아무것도 보이지 않습니다. 오래 걸리면 「저장 중」, 실패하면 누를 수 있는 한 줄이 나옵니다. */
  var lastSaveState = '';
  var softTimer = 0;
  function paintSave() {
    var st = saveState(), el = $('save-state'), soft = $('save-soft');
    var warn = st === 'failed' || st === 'offline' || st === 'long';
    el.textContent = warn ? TEXT[st] : '';
    $('top-warn').hidden = !warn;
    if (st === 'saving') {
      if (!softTimer && !soft.textContent) {
        softTimer = setTimeout(function () {
          softTimer = 0;
          if (saveState() === 'saving') soft.textContent = TEXT.saving;
        }, 1200);
      }
    } else {
      clearTimeout(softTimer);
      softTimer = 0;
      soft.textContent = '';
    }
    if (st !== lastSaveState && warn) $('live').textContent = TEXT[st];
    lastSaveState = st;
  }

  function retryNow() {
    if (offline) {
      loadServer().then(function (r) {
        if (r === 'unknown') { renderPlain(TEXT_UNKNOWN); return; }
        if (r === 'ok') {
          flushAll();
          var a = document.activeElement;
          var typing = (a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA')) || document.querySelector('dialog[open]');
          if (!typing) render();
        }
        paintSave();
      });
    } else {
      flushAll();
    }
    paintSave();
  }

  /* ---------- 답의 모양 ---------- */

  function tidy(m) {
    var out = {}, k, v;
    for (k in m) {
      v = m[k];
      if (v == null) continue;
      if (typeof v === 'string' && !v.trim()) continue;
      if (Array.isArray(v) && !v.length && k !== 'rows') continue;
      out[k] = v;
    }
    return out;
  }

  function normalize(item, m) {
    var o = tidy(m);
    if (item.type === 'copy' && o.pick === 'custom' && !o.text) delete o.pick;
    if (item.type === 'choice') {
      if (o.pick === 'other' && !findBy(item.options, 'id', 'other')) { if (!o.text) delete o.pick; }
      else delete o.text;
    }
    if (item.type === 'confirm' && o.state && o.state !== 'edit') o.text = item.text;
    if (item.type === 'confirm' && !o.state) delete o.text;
    if (item.type === 'list' && o.rows && !o.rows.length && !(item.seed || []).length) delete o.rows;
    return Object.keys(o).length ? o : null;
  }

  function readAnswer(item) {
    var answer = store.answers[item.id];
    if (answer && item.retiredText && answer.text === item.retiredText) {
      return answer.note ? { note: answer.note } : null;
    }
    return answer;
  }

  function answered(item) {
    return !!readAnswer(item) || !!(item.companion && readAnswer(byId[item.companion]));
  }

  function reviewed(item) {
    if (!item.companion) return answered(item);
    return [item, byId[item.companion]].every(function (part) {
      var answer = readAnswer(part);
      return answer && (answer.text || answer.pick === 'blank');
    });
  }

  function questionAnswers(item) {
    var parts = item.companion ? [item, byId[item.companion]] : [item];
    return parts.reduce(function (lines, part) {
      var answer = readAnswer(part);
      if (!answer) return lines;
      var values = answerLines(part, answer);
      if (item.companion && values.length) return lines.concat((part.label || part.title) + ' · ' + values.join('\n'));
      return lines.concat(values);
    }, []);
  }

  function answerLines(item, v) {
    var L = [], t = item.type, o;
    if (t === 'design') {
      if (v.pick) { o = findBy(item.options, 'n', v.pick); L.push('시안 ' + v.pick + (o ? ' ' + o.name : '')); }
    } else if (t === 'copy' || t === 'text') {
      if (v.text) L.push(v.text);
      else if (t === 'copy' && v.pick === 'blank') L.push('이 문구를 뺍니다');
    } else if (t === 'confirm') {
      if (v.state === 'ok') L.push('맞습니다');
      else if (v.state === 'remove') L.push('뺍니다');
      else if (v.state === 'edit') L.push('고침: ' + (v.text || ''));
    } else if (t === 'choice') {
      o = findBy(item.options, 'id', v.pick);
      if (o) L.push(o.label);
      else if (v.pick === 'other' && v.text) L.push((item.otherLabel || '그 밖에') + ': ' + v.text);
    } else if (t === 'scale') {
      if (v.pick && item[v.pick]) L.push(item[v.pick]);
    } else if (t === 'multi') {
      o = (v.picks || []).map(function (id) { var x = findBy(item.options, 'id', id); return x ? x.label : ''; }).filter(Boolean);
      if (o.length) L.push(o.join(', '));
      if (v.other) L.push('그 밖에: ' + v.other);
    } else if (t === 'order') {
      o = (v.order || []).map(function (id, i) { var x = findBy(item.items, 'id', id); return x ? (i + 1) + ' ' + x.label : ''; }).filter(Boolean);
      if (o.length) L.push(o.join(', '));
    } else if (t === 'list') {
      (v.rows || []).forEach(function (r) {
        var line = item.columns.map(function (c) { return r[c.key]; }).filter(Boolean).join(' / ');
        if (line) L.push(line);
      });
      if (v.rows && !v.rows.length) L.push('모두 뺐습니다');
      if (v.unchecked && v.unchecked.length) L.push('확인 전 ' + v.unchecked.length + '줄');
    } else if (t === 'page') {
      PAGE_FIELDS.forEach(function (f) { if (v[f.key]) L.push(f.label + ': ' + v[f.key]); });
    } else if (t === 'upload') {
      (v.files || []).forEach(function (f) { L.push(f.name); });
    }
    if (v.note) L.push('덧붙임: ' + v.note);
    return L;
  }

  /* ---------- 길 ---------- */

  var cur = { v: 'home' };
  var backToSum = null;
  var advanceTimer = 0;
  var lastTap = 0;

  function scopeList() {
    return (!hasScope || store.scope === 'all') ? items : items.filter(function (it) { return it.essential; });
  }

  function navList(item) {
    var list = scopeList();
    return cur.inSection || list.indexOf(item) < 0 ? item.sec.items : list;
  }

  function firstOpen(list) {
    for (var i = 0; i < list.length; i++) if (!reviewed(list[i])) return list[i];
    return null;
  }

  function parseRoute() {
    var s = location.hash.replace(/^#/, ''), m, id;
    if ((m = /^review=([a-z]+)(?:&at=([a-z0-9]+))?$/.exec(s)) && documents && Object.hasOwn(documents, m[1])) {
      return { v: 'doc', page: m[1], target: m[2] };
    }
    if ((m = /^brief(?:&at=([a-z]+(?:-[a-z]+)*))?$/.exec(s))) return { v: 'brief', target: m[1] };
    if ((m = /^q=([^&]+)(&section)?$/.exec(s))) {
      try { id = decodeURIComponent(m[1]); } catch (e) { id = m[1]; }
      if (byId[id]) return { v: 'q', item: byId[byId[id].parent || id], inSection: !!m[2] };
    }
    if ((m = /^s=(.+)$/.exec(s)) && secById[m[1]]) return { v: 's', sec: secById[m[1]] };
    if (s === 'sum') return { v: 'sum' };
    if (s === 'form') return { v: 'home' };
    return { v: 'doc', page: 'home' };
  }

  function goTo(hash) {
    if (location.hash.replace(/^#/, '') === hash) render(); else location.hash = hash;
  }

  function step(dir) {
    clearTimeout(advanceTimer);
    if (cur.v !== 'q') return;
    if (backToSum) { goTo('sum'); return; }
    var list = navList(cur.item);
    var t = list[list.indexOf(cur.item) + dir];
    var inSection = list === cur.item.sec.items;
    var end = inSection ? 's=' + cur.item.sec.id : (dir > 0 ? 'sum' : '');
    goTo(t ? 'q=' + t.id + (inSection ? '&section' : '') : end);
  }

  function start() {
    var t = firstOpen(scopeList());
    goTo(t ? 'q=' + t.id : 'sum');
  }

  function paintProgress() {
    var list = cur.v === 'q' ? navList(cur.item) : scopeList();
    var done = list.filter(reviewed).length;
    $('progress-text').textContent = done + ' / ' + list.length;
    $('bar').setAttribute('aria-valuetext', list.length + '개 가운데 ' + done + '개 끝남');
    $('bar-fill').style.width = (list.length ? done / list.length * 100 : 0) + '%';
    $('bar').setAttribute('aria-valuenow', list.length ? (done / list.length).toFixed(2) : '0');
  }

  function paintFoot() {
    var foot = $('foot'), edit = $('edit-review');
    if (cur.v !== 'q') { foot.hidden = true; return; }
    foot.hidden = false;
    edit.hidden = !openReview;
    foot.classList.toggle('with-edit', !!openReview);
    if (openReview) edit.textContent = cur.item.companion ? '두 줄 수정'
      : (cur.item.type === 'copy' ? '문구 수정' : (cur.item.type === 'confirm' ? '문구 확인' : '답변 쓰기'));
    var list = navList(cur.item), i = list.indexOf(cur.item), done = answered(cur.item);
    var prev = $('prev'), next = $('next');
    prev.hidden = !!backToSum || i <= 0;
    next.textContent = backToSum ? '답변 정리'
      : i === list.length - 1 ? (list === cur.item.sec.items ? '질문 목록' : '답변 정리')
      : (done || document.body.classList.contains('review-mode') ? '다음' : '건너뛰기');
    next.className = 'btn' + (!done && !backToSum && !document.body.classList.contains('review-mode') ? ' is-soft' : '');
  }

  /* ---------- 화면 틀 ---------- */

  function mount(view, focusEl) {
    main.replaceChildren(view);
    view.classList.add('view');
    window.scrollTo(0, 0);
    fitAll(view);
    if (focusEl) { try { focusEl.focus({ preventScroll: true }); } catch (e) { focusEl.focus(); } }
  }

  var firstRender = true;
  var disposeView;
  var reviewMedia = matchMedia('(min-width:960px)');
  var openReview;

  function render() {
    clearTimeout(advanceTimer);
    if (disposeView) disposeView();
    openReview = null;
    flushAll();
    cur = parseRoute();
    if (cur.v !== 'q' || (backToSum && backToSum !== cur.item.id)) backToSum = null;
    document.body.className = 'on-' + (cur.v === 'brief' ? 'doc' : cur.v)
      + (cur.v === 'q' && (cur.item.type === 'design' || cur.item.type === 'list') ? ' is-broad' : '');
    $('top').hidden = false;
    var view, head;
    if (cur.v === 'doc') view = documentReview.view(cur.page, cur.target);
    else if (cur.v === 'brief') view = documentReview.briefView(cur.target);
    else if (cur.v === 'q') view = viewQuestion(cur.item);
    else if (cur.v === 's') view = viewSection(cur.sec);
    else if (cur.v === 'sum') view = viewSummary();
    else view = viewHome();
    document.body.classList.toggle('review-mode', !!view.querySelector('.review-question'));
    head = view.querySelector('h1');
    mount(view, firstRender ? null : head);
    disposeView = view.dispose;
    firstRender = false;
    paintProgress();
    paintFoot();
    paintSave();
    if (view.afterMount) view.afterMount();
  }

  function renderPlain(text) {
    if (disposeView) disposeView();
    disposeView = null;
    openReview = null;
    $('top').hidden = true;
    $('foot').hidden = true;
    document.body.className = 'on-plain';
    main.replaceChildren(h('p', { class: 'plain' }, text));
  }

  /* ---------- 첫 화면 ---------- */

  function reviewLayout(previewPath, title, content, question) {
    var route = previewPath.split(':');
    var page = route[0], spot = route[1], data = captures[page];
    if (!data) return content;

    var src = 'full-pages/' + page;
    var capture = h('picture', null,
      h('source', { media: reviewMedia.media, srcset: src + '-pc.jpg?v=3', width: data.pc.width, height: data.pc.height }),
      h('img', { class: 'review-capture', src: src + '-mobile.jpg?v=3', width: data.mobile.width, height: data.mobile.height,
        alt: title + ' · 2번 시안 전체 페이지' + (spot ? ', 해당 위치에 테두리 표시' : '') }));
    var sheet = h('div', { class: 'review-page' }, capture);
    var markers = {};
    ['mobile', 'pc'].forEach(function (mode) {
      var size = data[mode], rect = size.spots[spot];
      if (!rect) return;
      var marker = h('span', { class: 'review-mark review-mark-' + mode, 'aria-hidden': 'true' });
      marker.style.left = rect[0] / size.width * 100 + '%';
      marker.style.top = rect[1] / size.height * 100 + '%';
      marker.style.width = rect[2] / size.width * 100 + '%';
      marker.style.height = rect[3] / size.height * 100 + '%';
      sheet.append(marker);
      markers[mode] = marker;
    });

    var preview = h('figure', { class: 'review-panel', 'aria-label': '2번 시안 전체 페이지' }, sheet);
    var wide = reviewMedia.matches;
    content.classList.add('review-content');
    var layout = h('div', { class: 'review-grid' + (question ? ' review-question' : '') });
    var context;
    if (question && !wide) {
      context = h('div', { class: 'review-context' },
        h('a', { href: '#s=' + question.sec.id }, question.sec.title),
        h('h1', { tabindex: '-1' }, title));
      var done = h('button', { class: 'review-done', type: 'button', autofocus: true }, '완료');
      var group = content.querySelector('.question-intro');
      group.append(done);
      var editor = h('dialog', { class: 'review-editor', 'aria-labelledby': 'q-title', id: 'review-editor' }, content);
      done.addEventListener('click', function () { closeDialog(editor); });
      editor.addEventListener('close', function () {
        document.documentElement.classList.remove('locked');
        flushAll();
        popOverlay();
      });
      openReview = function () {
        showDialog(editor);
        fitAll(editor);
      };
      layout.append(context, preview, editor);
    } else layout.append(content, preview);

    if (question) layout.afterMount = function () {
      var header = $('top').offsetHeight;
      var footer = $('foot').offsetHeight;
      layout.style.setProperty('--review-top', header + 'px');

      var marker = markers[wide ? 'pc' : 'mobile'];
      if (!marker) return;
      var bounds = marker.getBoundingClientRect();
      var room = window.innerHeight - header - footer - (context ? context.offsetHeight : 0);
      var pageOffset = bounds.top - sheet.getBoundingClientRect().top;
      var intro = pageOffset + Math.min(bounds.height, 60) < room - 24
        ? pageOffset : Math.max(32, Math.min(room * .57, room - Math.min(bounds.height, 110) - 24));
      window.scrollTo(0, Math.max(0, window.scrollY + bounds.top - header - (context ? context.offsetHeight : 0) - intro));
    };
    return layout;
  }

  function viewHome() {
    var mainQuestions = hasScope ? items.filter(function (it) { return it.essential; }) : items;
    var open = firstOpen(mainQuestions);
    var done = mainQuestions.filter(reviewed).length;
    var go = h('button', { type: 'button', class: 'btn' },
      !open ? '답변 정리 보기' : (done ? '문구 검토 이어서' : '주요 문구 검토'));
    go.addEventListener('click', function () {
      store.scope = 'essential';
      writeStore();
      start();
    });

    var pages = h('ul', { class: 'rows home-pages' });
    var resources = h('ul', { class: 'home-resources' });
    sections.forEach(function (section) {
      var link = h('a', { href: '#s=' + section.id }, section.title);
      if (section.preview) {
        var answeredCount = section.items.filter(reviewed).length;
        link.className = 'row-link';
        if (answeredCount) link.append(h('span', { class: 'num' }, '답변 ' + answeredCount + '개'));
        pages.append(h('li', null, link));
      } else resources.append(h('li', null, link));
    });
    resources.append(h('li', null, h('a', { href: '#sum' }, '답변 정리')));

    var note = h('button', { type: 'button', class: 'quiet' }, '전체 의견 남기기');
    note.addEventListener('click', openNotes);
    resources.append(h('li', null, note));

    return h('section', { class: 'home' },
      h('div', { class: 'home-intro' },
        h('p', { class: 'home-brand' }, '소솜피부과'),
        h('h1', { class: 'home-title', tabindex: '-1' }, '2번 시안 검토'),
        go,
        h('p', { class: 'home-line' }, SERVER ? '답변은 자동으로 저장됩니다.' : '미리보기의 답변은 이 브라우저에만 저장됩니다.')),
      h('h2', { class: 'home-pages-title' }, '페이지별 검토'),
      pages, resources);
  }

  /* ---------- 구역 ---------- */

  function viewSection(sec) {
    var box = h('div');
    var group = null, ul = null;
    sec.items.forEach(function (it) {
      if (!ul || (it.group || '') !== group) {
        group = it.group || '';
        if (group) box.append(h('h2', { class: 'rows-head' }, group));
        ul = h('ul', { class: 'rows' });
        box.append(ul);
      }
      var v = answered(it);
      var line = v ? questionAnswers(it)[0] : '';
      ul.append(h('li', null, h('a', { class: 'row-link' + (v ? ' is-done' : ''), href: '#q=' + it.id + '&section' },
        h('span', { class: 'row-title' }, it.title),
        v ? h('span', { class: 'row-answer' }, line || '답변함') : null)));
    });

    return h('section', { class: 'sec' + (sec.preview ? ' with-review' : '') },
      h('h1', { class: 'page-title', tabindex: '-1' }, sec.title),
      sec.lead ? h('p', { class: 'lead' }, sec.lead) : null,
      sec.preview ? reviewLayout(sec.preview, sec.title, box) : box);
  }

  /* ---------- 질문 한 화면 ---------- */

  function viewQuestion(item) {
    var noteOpen = false;
    function contextFor(question) {
      var model = clone(readAnswer(question)) || {};
      return {
        item: question,
        model: model,
        commit: function (delay) {
          setAnswer(question.id, normalize(question, model), delay || 0);
          paintFoot();
        },
        advance: function () {
          if (Date.now() - lastTap > 900 || noteOpen || document.querySelector('dialog[open]')) return;
          clearTimeout(advanceTimer);
          advanceTimer = setTimeout(function () { step(1); }, 520);
        }
      };
    }
    var ctx = contextFor(item), model = ctx.model;
    backToSum = backToSum === item.id ? item.id : null;

    var where = h('a', { class: 'q-where', href: '#s=' + item.sec.id }, item.sec.title + (item.group ? ' · ' + item.group : ''));
    var preview = item.preview || item.sec.preview;
    var mobileReview = preview && !reviewMedia.matches;
    var title = h(mobileReview ? 'h2' : 'h1', { class: 'q-title', id: 'q-title', tabindex: '-1' }, item.title);
    var view = h('article', { class: 'q q-' + item.type });
    var intro = h('div', { class: 'question-intro' }, mobileReview ? null : where, title,
      item.help ? h('p', { class: 'q-help' }, item.help) : null,
      item.image ? photo(item.image) : null);

    var body;
    if (item.companion) {
      var first = copyEditor(ctx);
      var second = copyEditor(contextFor(byId[item.companion]));
      body = h('div', { class: 'paired-copy' }, first.field, second.field,
        h('details', { class: 'copy-candidates paired-candidates' },
          h('summary', null, '문구 후보'),
          h('div', { class: 'candidate-group' }, h('p', null, '첫째 줄'), first.candidates),
          h('div', { class: 'candidate-group' }, h('p', null, '둘째 줄'), second.candidates)));
    } else body = TYPES[item.type] ? TYPES[item.type](ctx, view) : h('p', { class: 'q-help' }, '이 질문은 지금 열 수 없습니다.');
    body.classList.add('q-body');
    var content = h('div', { class: 'question-content' }, intro, body);
    if (preview) {
      view.classList.add('with-review');
      var layout = reviewLayout(preview, item.title, content, item);
      view.append(layout);
      view.afterMount = layout.afterMount;
    } else view.append(content);

    if (item.type !== 'text' && item.type !== 'page') {
      var toggle = h('button', { type: 'button', class: 'quiet note-open', 'aria-expanded': 'false' }, '덧붙일 말');
      var f = field('덧붙일 말', model.note, { multiline: true, rows: 2, hideLabel: true });
      var openNote = function (focus) {
        noteOpen = true;
        clearTimeout(advanceTimer);
        toggle.hidden = true;
        f.el.hidden = false;
        fit(f.input);
        if (focus) f.input.focus();
      };
      f.el.hidden = true;
      f.input.addEventListener('input', function () { model.note = f.input.value; ctx.commit(700); });
      toggle.addEventListener('click', function () { openNote(true); });
      content.append(h('div', { class: 'note' }, toggle, f.el));
      if (model.note) openNote(false);
    }
    return view;
  }

  function photo(src) {
    var img = h('img', { class: 'q-photo', src: src, alt: '', loading: 'lazy', decoding: 'async' });
    img.addEventListener('error', function () { img.remove(); });
    return img;
  }

  function field(label, value, o) {
    o = o || {};
    var id = 'f' + (++uid);
    var input = h(o.multiline ? 'textarea' : 'input', {
      id: id, class: 'inp', placeholder: o.placeholder || null,
      rows: o.multiline ? String(o.rows || 3) : null,
      type: o.multiline ? null : 'text', autocomplete: 'off'
    });
    input.value = value || '';
    if (o.multiline) input.addEventListener('input', function () { fit(input); });
    var el = h('div', { class: 'field' }, h('label', { 'for': id, class: 'lab' + (o.hideLabel ? ' sr' : '') }, label), input);
    return { el: el, input: input };
  }

  /* 하나만 고르는 단추 묶음. 고르면 onPick(값)을 부릅니다. */
  function radios(options, picked, onPick, cls) {
    var name = 'g' + (++uid);
    var group = h('div', { class: 'opts ' + (cls || ''), role: 'radiogroup', 'aria-labelledby': 'q-title' });
    var labels = [];
    function sync() {
      labels.forEach(function (l) { l.classList.toggle('on', l.firstChild.checked); });
    }
    options.forEach(function (o) {
      var input = h('input', { type: 'radio', name: name, value: String(o.value) });
      input.checked = picked === o.value;
      input.addEventListener('click', function () { sync(); onPick(o.value); });
      var lab = h('label', { class: 'opt' }, input,
        h('span', { class: 'opt-text' }, o.label),
        o.sub ? h('span', { class: 'opt-sub' }, o.sub) : null,
        h('span', { class: 'tick', 'aria-hidden': 'true' }));
      labels.push(lab);
      group.append(lab);
    });
    sync();
    return group;
  }

  var TYPES = {};

  /* 고쳐 쓰거나 직접 쓴 글을 질문별, 선택지별로 기억합니다. 화면을 닫기 전까지 남습니다. */
  var drafts = Object.create(null);
  function draftsOf(id) { return drafts[id] || (drafts[id] = Object.create(null)); }

  TYPES.choice = function (c) {
    var item = c.item, m = c.model;
    var opts = item.options.map(function (o) { return { value: o.id, label: o.label }; });
    if (!item.allowOther || findBy(item.options, 'id', 'other')) {
      return h('div', null, radios(opts, m.pick, function (v) { m.pick = v; c.commit(); c.advance(); }));
    }

    var mem = draftsOf(item.id);
    var sel = m.pick || null;
    var keep = sel && sel !== 'other' ? sel : null;   /* 「그 밖에」가 비어 있는 동안 지킬 앞선 답 */
    if (sel === 'other') mem.other = m.text || '';
    opts.push({ value: 'other', label: item.otherLabel || '그 밖에' });
    var f = field(item.otherLabel || '그 밖에', mem.other, { hideLabel: true, placeholder: item.otherPlaceholder });
    f.el.hidden = sel !== 'other';

    function apply() {
      if (sel !== 'other') { m.pick = sel; delete m.text; keep = sel; return; }
      if (f.input.value.trim()) { m.pick = 'other'; m.text = f.input.value; }
      else if (keep) { m.pick = keep; delete m.text; }
      else { delete m.pick; delete m.text; }
    }

    f.input.addEventListener('input', function () { mem.other = f.input.value; apply(); c.commit(700); });
    f.input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); step(1); }
    });
    var group = radios(opts, sel, function (v) {
      sel = v;
      f.el.hidden = v !== 'other';
      apply();
      c.commit();
      if (v !== 'other') { c.advance(); return; }
      clearTimeout(advanceTimer);
      f.input.focus();
      f.el.scrollIntoView({ block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' });
    });
    return h('div', null, group, f.el);
  };

  TYPES.scale = function (c) {
    var opts = ['low', 'mid', 'high'].map(function (k) { return { value: k, label: c.item[k] }; });
    return h('div', null, radios(opts, c.model.pick, function (v) { c.model.pick = v; c.commit(); c.advance(); }, 'seg'));
  };

  TYPES.confirm = function (c) {
    var item = c.item, m = c.model;
    var long = item.text.length > 110;
    var sentence = h('p', { class: 'sentence' + (long ? ' is-long' : '') }, item.text);
    var f = field('고쳐 쓰기', m.state === 'edit' ? (m.text || '') : item.text, { multiline: true, rows: 3 });
    f.el.hidden = m.state !== 'edit';
    f.input.addEventListener('input', function () { m.text = f.input.value; c.commit(700); });
    var group = radios([
      { value: 'ok', label: '맞습니다' },
      { value: 'edit', label: '고칩니다' },
      { value: 'remove', label: '뺍니다' }
    ], m.state, function (v) {
      m.state = v;
      if (v === 'edit') {
        m.text = f.input.value;
        f.el.hidden = false;
        fit(f.input);
        c.commit();
        f.input.focus();
      } else {
        f.el.hidden = true;
        c.commit();
        c.advance();
      }
    }, 'seg');
    return h('div', null, sentence, h('div', { class: 'pin' }, group, f.el));
  };

  function copyEditor(c) {
    var item = c.item, m = c.model;
    var current = findBy(item.options, 'id', 'current');
    var initial = m.pick === 'blank' ? '' : (m.text || current.text);
    var label = item.label || (item.parent ? item.title : '');
    var f = field(label || '문구 수정', initial, { multiline: true, rows: label ? 1 : 2 });

    function save(delay) {
      var text = f.input.value;
      var match = findBy(item.options, 'text', text);
      m.pick = !text.trim() ? 'blank' : (match ? match.id : 'custom');
      m.text = text;
      c.commit(delay);
    }

    f.input.addEventListener('input', function () { save(700); });
    var candidates = item.options.map(function (option) {
        var button = h('button', { type: 'button', class: 'copy-candidate' },
          h('span', { class: 'copy-candidate-label' }, option.from), option.text);
        button.addEventListener('click', function () {
          f.input.value = option.text;
          save();
          button.closest('details').open = false;
          fit(f.input);
          f.input.focus();
        });
        return button;
    });
    return { field: f.el, candidates: candidates };
  }

  TYPES.copy = function (c) {
    var editor = copyEditor(c);
    return h('div', { class: 'copy-editor' }, editor.field,
      h('details', { class: 'copy-candidates' }, h('summary', null, '문구 후보'), editor.candidates));
  };

  TYPES.text = function (c) {
    var item = c.item, m = c.model;
    var f = field(item.title, m.text, { multiline: !!item.multiline, rows: 5, placeholder: item.placeholder, hideLabel: true });
    f.input.classList.add('inp-big');
    f.input.addEventListener('input', function () { m.text = f.input.value; c.commit(700); });
    if (!item.multiline) {
      f.input.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && !e.isComposing) {
          e.preventDefault();
          if (!f.input.closest('dialog[open]')) step(1);
        }
      });
    }
    return h('div', null, f.el);
  };

  TYPES.multi = function (c) {
    var item = c.item, m = c.model;
    m.picks = (m.picks || []).slice();
    var group = h('div', { class: 'opts', role: 'group', 'aria-labelledby': 'q-title' });
    var labels = [];
    var otherOff = null;   /* 「없습니다」를 고르면 「그 밖에」도 풉니다 */
    function sync() {
      labels.forEach(function (l) {
        l.firstChild.checked = m.picks.indexOf(l.firstChild.value) >= 0;
        l.classList.toggle('on', l.firstChild.checked);
      });
    }
    item.options.forEach(function (o) {
      var input = h('input', { type: 'checkbox', value: o.id });
      input.addEventListener('change', function () {
        var on = input.checked;
        m.picks = m.picks.filter(function (id) { return id !== o.id; });
        if (on && o.exclusive) { m.picks = []; if (otherOff) otherOff(); }
        if (on && !o.exclusive) {
          m.picks = m.picks.filter(function (id) { var x = findBy(item.options, 'id', id); return x && !x.exclusive; });
        }
        if (on) m.picks.push(o.id);
        m.picks = item.options.map(function (x) { return x.id; }).filter(function (id) { return m.picks.indexOf(id) >= 0; });
        sync();
        c.commit();
      });
      var lab = h('label', { class: 'opt' }, input, h('span', { class: 'opt-text' }, o.label), h('span', { class: 'tick', 'aria-hidden': 'true' }));
      labels.push(lab);
      group.append(lab);
    });
    var out = h('div', null, h('p', { class: 'q-hint' }, '여러 개 고르셔도 됩니다'), group);
    if (item.allowOther) {
      var mem = draftsOf(item.id);
      if (m.other) mem.other = m.other;
      var f = field('그 밖에', mem.other, { hideLabel: true });
      var oin = h('input', { type: 'checkbox', value: '' });
      var olab = h('label', { class: 'opt' }, oin, h('span', { class: 'opt-text' }, '그 밖에'), h('span', { class: 'tick', 'aria-hidden': 'true' }));
      oin.checked = !!m.other;
      otherOff = function () {
        oin.checked = false;
        olab.classList.remove('on');
        f.el.hidden = true;
        delete m.other;
      };
      olab.classList.toggle('on', oin.checked);
      f.el.hidden = !oin.checked;
      oin.addEventListener('change', function () {
        if (!oin.checked) { otherOff(); c.commit(); return; }
        olab.classList.add('on');
        f.el.hidden = false;
        if (f.input.value.trim()) {
          m.other = f.input.value;
          m.picks = m.picks.filter(function (id) { var x = findBy(item.options, 'id', id); return x && !x.exclusive; });
          sync();
          c.commit();
        }
        f.input.focus();
        f.el.scrollIntoView({ block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' });
      });
      f.input.addEventListener('input', function () {
        mem.other = f.input.value;
        m.other = f.input.value;
        if (f.input.value.trim()) {
          m.picks = m.picks.filter(function (id) { var x = findBy(item.options, 'id', id); return x && !x.exclusive; });
          sync();
        }
        c.commit(700);
      });
      group.append(olab);
      out.append(f.el);
    }
    sync();
    return out;
  };

  TYPES.order = function (c) {
    var item = c.item, m = c.model;
    var known = item.items.map(function (x) { return x.id; });
    var order = (m.order || []).filter(function (id) { return known.indexOf(id) >= 0; });
    known.forEach(function (id) { if (order.indexOf(id) < 0) order.push(id); });
    var ol = h('ol', { class: 'order' });
    var keep = h('button', { type: 'button', class: 'quiet' }, '지금 순서가 좋습니다');

    function move(id, dir) {
      var i = order.indexOf(id), j = i + dir;
      if (j < 0 || j >= order.length) return;
      order.splice(i, 1);
      order.splice(j, 0, id);
      m.order = order.slice();
      c.commit();
      keep.hidden = true;
      paint(id, dir);
      $('live').textContent = findBy(item.items, 'id', id).label + ', ' + (j + 1) + '번째';
    }

    function paint(focusId, dir) {
      var focus = null;
      ol.replaceChildren();
      order.forEach(function (id, i) {
        var x = findBy(item.items, 'id', id);
        var up = h('button', { type: 'button', class: 'move', 'aria-label': x.label + ' 위로' }, '위로');
        var down = h('button', { type: 'button', class: 'move', 'aria-label': x.label + ' 아래로' }, '아래로');
        up.disabled = i === 0;
        down.disabled = i === order.length - 1;
        up.addEventListener('click', function () { move(id, -1); });
        down.addEventListener('click', function () { move(id, 1); });
        ol.append(h('li', { class: 'order-row' },
          h('span', { class: 'num' }, String(i + 1)),
          h('span', { class: 'order-label' }, x.label),
          up, down));
        if (id === focusId) focus = dir < 0 ? (up.disabled ? down : up) : (down.disabled ? up : down);
      });
      if (focus) focus.focus();
    }
    paint();

    keep.hidden = !!m.order;
    keep.addEventListener('click', function () {
      m.order = order.slice();
      c.commit();
      keep.hidden = true;
      c.advance();
    });
    return h('div', null, ol, keep);
  };

  TYPES.page = function (c) {
    var item = c.item, m = c.model;
    var out = h('div');
    var d = store.answers['design.' + item.page] || store.answers['design.overall'];
    var n = d && d.pick;
    if (n) {
      out.append(h('div', { class: 'page-shot' },
        picture(n, item.page, ''),
        h('a', { class: 'quiet', href: draftUrl(n, item.page), target: '_blank', rel: 'noopener noreferrer' }, '실제 화면 열기')));
    }
    PAGE_FIELDS.forEach(function (p) {
      var f = field(p.label, m[p.key], { multiline: true, rows: 1 });
      f.input.addEventListener('input', function () { m[p.key] = f.input.value; c.commit(700); });
      out.append(f.el);
    });
    return out;
  };

  TYPES.list = function (c) {
    var item = c.item, m = c.model;
    var cols = item.columns;
    var saved = store.answers[item.id] && Array.isArray(m.rows);
    var rows;
    if (saved) {
      rows = m.rows.map(function (r, i) { return { data: r, seed: (m.unchecked || []).indexOf(i) >= 0 }; });
    } else {
      rows = (item.seed || []).map(function (r) { return { data: clone(r), seed: true }; });
    }
    if (!rows.length) rows.push({ data: {}, seed: false });

    var box = h('div', { class: 'list' + (cols.length <= 3 ? ' is-tight' : ''), style: '--cols:' + cols.length });
    var confirmAll = h('button', { type: 'button', class: 'quiet' }, '이대로 맞습니다');
    var add = h('button', { type: 'button', class: 'quiet' }, '줄 추가');
    var undo = null;

    /* 뺀 줄 자리의 「되돌리기」는 몇 초 뒤, 또는 다른 일을 하면 사라집니다. */
    function clearUndo() {
      if (!undo) return;
      clearTimeout(undo.timer);
      var had = undo.el.contains(document.activeElement);
      undo.el.remove();
      undo = null;
      if (had && add.isConnected) add.focus();
    }

    function save(delay) {
      var out = [], un = [];
      rows.forEach(function (r) {
        var data = {}, any = false;
        cols.forEach(function (col) {
          var v = r.data[col.key] == null ? '' : String(r.data[col.key]);
          data[col.key] = v;
          if (v.trim()) any = true;
        });
        if (!any) return;
        if (r.seed) un.push(out.length);
        out.push(data);
      });
      m.rows = out;
      m.unchecked = un;
      c.commit(delay);
      paintMarks();
    }

    function paintMarks() {
      var anySeed = rows.some(function (r) { return r.seed; });
      confirmAll.hidden = !anySeed;
      rows.forEach(function (r) { if (r.mark) r.mark.hidden = !r.seed; });
    }

    function rowEl(r) {
      var mark = h('span', { class: 'mark' }, '확인 전');
      var del = h('button', { type: 'button', class: 'quiet' }, '빼기');
      var el = h('div', { class: 'list-row', role: 'group' });
      cols.forEach(function (col, i) {
        var f = field(col.label, r.data[col.key], { placeholder: col.placeholder || col.label });
        if (i === 0) f.el.classList.add('is-first');
        f.input.addEventListener('input', function () {
          clearUndo();
          r.data[col.key] = f.input.value;
          r.seed = false;
          save(700);
        });
        el.append(f.el);
      });
      del.setAttribute('aria-label', '이 줄 빼기');
      del.addEventListener('click', function () {
        clearUndo();
        var at = rows.indexOf(r);
        var back = h('button', { type: 'button', class: 'quiet' }, '되돌리기');
        var slot = h('div', { class: 'list-undo' }, back);
        back.addEventListener('click', function () {
          clearTimeout(undo.timer);
          undo = null;
          rows.splice(Math.min(at, rows.length), 0, r);
          slot.replaceWith(el);
          save();
          del.focus();
        });
        rows.splice(at, 1);
        el.replaceWith(slot);
        undo = { el: slot, timer: setTimeout(clearUndo, 7000) };
        save();
        back.focus();
        $('live').textContent = '뺐습니다';
      });
      el.append(h('div', { class: 'list-end' }, mark, del));
      r.mark = mark;
      r.el = el;
      return el;
    }

    rows.forEach(function (r) { box.append(rowEl(r)); });

    add.addEventListener('click', function () {
      clearUndo();
      var r = { data: {}, seed: false };
      rows.push(r);
      box.append(rowEl(r));
      r.el.querySelector('input').focus();
    });
    confirmAll.addEventListener('click', function () {
      clearUndo();
      rows.forEach(function (r) { r.seed = false; });
      save();
      c.advance();
    });
    paintMarks();
    return h('div', null, box, h('div', { class: 'list-actions' }, add, confirmAll));
  };

  TYPES.upload = function (c) {
    var item = c.item, m = c.model;
    m.files = (m.files || []).slice();
    var ul = h('ul', { class: 'files' });
    var busy = [];

    function fileRow(name, meta, state, onRemove) {
      var st = h('span', { class: 'file-state' }, state || '');
      var del = onRemove ? h('button', { type: 'button', class: 'quiet', 'aria-label': name + ' 빼기' }, '빼기') : null;
      if (del) del.addEventListener('click', onRemove);
      var li = h('li', { class: 'file' },
        h('span', { class: 'file-name' }, name),
        h('span', { class: 'file-meta' }, meta ? h('span', null, meta) : null, st),
        del);
      li.state = st;
      return li;
    }

    function paint() {
      ul.replaceChildren();
      m.files.forEach(function (f) {
        ul.append(fileRow(f.name, fmtSize(f.size), '보냈습니다', function () {
          m.files = m.files.filter(function (x) { return x !== f; });
          c.commit();
          paint();
        }));
      });
      busy.forEach(function (b) { ul.append(b.li); });
    }

    function extOf(file) {
      var e = (/\.([A-Za-z0-9]+)$/.exec(file.name) || [])[1];
      e = e ? e.toLowerCase() : '';
      if (FILE_TYPES[e]) return e;
      for (var k in FILE_TYPES) if (FILE_TYPES[k] === file.type) return k;
      return '';
    }

    function take(file) {
      var ext = extOf(file);
      var b = { li: null };
      function drop() { busy = busy.filter(function (x) { return x !== b; }); paint(); }
      if (!ext) { b.li = fileRow(file.name, '', '사진이나 PDF만 보낼 수 있습니다', drop); busy.push(b); paint(); return; }
      if (file.size > MAX_FILE) { b.li = fileRow(file.name, fmtSize(file.size), '15MB가 넘어 보낼 수 없습니다', drop); busy.push(b); paint(); return; }
      b.li = fileRow(file.name, fmtSize(file.size), '올리는 중');
      busy.push(b);
      paint();
      var safe = Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.' + ext;
      var xhr = new XMLHttpRequest();
      xhr.open('POST', BASE + '/storage/v1/object/decide-uploads/' + encodeURIComponent(TOKEN) + '/' + safe);
      var hd = headers(FILE_TYPES[ext]);
      Object.keys(hd).forEach(function (k) { xhr.setRequestHeader(k, hd[k]); });
      xhr.upload.onprogress = function (e) {
        if (e.lengthComputable) b.li.state.textContent = '올리는 중 ' + Math.round(e.loaded / e.total * 100) + '%';
      };
      function fail() {
        b.li = fileRow(file.name, fmtSize(file.size), '올리지 못했습니다. 다시 골라 주십시오.', drop);
        paint();
      }
      xhr.onerror = fail;
      xhr.onabort = fail;
      xhr.onload = function () {
        if (xhr.status < 200 || xhr.status >= 300) { fail(); return; }
        busy = busy.filter(function (x) { return x !== b; });
        var done = { name: file.name, path: TOKEN + '/' + safe, size: file.size, type: FILE_TYPES[ext] };
        if (ul.isConnected) {
          m.files.push(done);
          c.commit();
          paint();
          return;
        }
        /* 올리는 동안 다른 화면으로 갔다면 가장 최근 답에 덧붙입니다. */
        var latest = clone(store.answers[item.id]) || {};
        latest.files = (latest.files || []).concat(done);
        setAnswer(item.id, latest);
        if (cur.v === 'q' && cur.item === item) render();
      };
      xhr.send(file);
    }

    var input = h('input', { type: 'file', class: 'sr', accept: item.accept || 'image/*,application/pdf', multiple: item.multiple ? true : null });
    input.disabled = !SERVER;
    input.addEventListener('change', function () {
      Array.prototype.forEach.call(input.files || [], take);
      input.value = '';
    });
    var pick = h('label', { class: 'btn is-soft file-pick' + (SERVER ? '' : ' is-off') }, input, '사진 고르기');
    paint();
    return h('div', null, pick,
      SERVER ? null : h('p', { class: 'q-help' }, '사진은 주소가 연결된 뒤에 보내실 수 있습니다.'),
      ul);
  };

  /* ---------- 시안 고르기 ---------- */

  function shotUrl(n, page, kind) { return 'shots/c' + n + '-' + page + '-' + kind + '.jpg'; }

  function draftUrl(n, page) {
    return '../newsosom' + n + '/index.html' + (page && page !== 'home' ? '#' + page : '');
  }

  function picture(n, page, alt) {
    var img = h('img', { src: shotUrl(n, page, 'm'), width: '390', height: '844', alt: alt, loading: 'lazy', decoding: 'async' });
    var pic = h('picture', null,
      h('source', { media: '(min-width: 900px)', srcset: shotUrl(n, page, 'd'), width: '1200', height: '750' }),
      img);
    img.addEventListener('error', function () { pic.hidden = true; });
    return pic;
  }

  TYPES.design = function (c, view) {
    var item = c.item, m = c.model;
    var name = 'g' + (++uid);
    var row = h('div', { class: 'shots', role: 'radiogroup', 'aria-labelledby': 'q-title' });
    var count = h('p', { class: 'shots-count', 'aria-hidden': 'true' });
    var cells = [], labels = [];

    function sync() {
      labels.forEach(function (l) {
        l.firstChild.checked = Number(l.firstChild.value) === m.pick;
        l.classList.toggle('on', l.firstChild.checked);
      });
    }

    function choose(n) {
      m.pick = n;
      sync();
      c.commit();
      c.advance();
    }

    item.options.forEach(function (o, i) {
      var input = h('input', { type: 'radio', name: name, value: String(o.n) });
      input.addEventListener('click', function () { choose(o.n); });
      var lab = h('label', { class: 'shot' }, input,
        picture(o.n, item.page, '시안 ' + o.n + ' ' + o.name),
        h('span', { class: 'tick', 'aria-hidden': 'true' }));
      var big = h('button', { type: 'button', class: 'quiet', 'aria-label': o.name + ' 크게 보기' }, '크게 보기');
      big.addEventListener('click', function () {
        openViewer(item, i, function () { return m.pick; }, choose, big);
      });
      var cell = h('div', { class: 'shot-cell' }, lab,
        h('div', { class: 'shot-cap' },
          h('span', { class: 'shot-name' }, h('span', { class: 'num' }, String(o.n)), ' ' + o.name),
          h('span', { class: 'shot-links' },
            h('a', { class: 'quiet wide-only', href: draftUrl(o.n, item.page), target: '_blank', rel: 'noopener noreferrer' }, '실제 화면 열기'),
            big)));
      labels.push(lab);
      cells.push(cell);
      row.append(cell);
    });
    sync();

    function nearest() {
      var mid = row.scrollLeft + row.clientWidth / 2, best = 0, dist = Infinity;
      cells.forEach(function (cell, i) {
        var d = Math.abs(cell.offsetLeft - row.offsetLeft + cell.offsetWidth / 2 - mid);
        if (d < dist) { dist = d; best = i; }
      });
      return best;
    }
    var ticking = false;
    function paintCount() {
      ticking = false;
      count.textContent = (nearest() + 1) + ' / ' + cells.length;
    }
    row.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; requestAnimationFrame(paintCount); }
    }, { passive: true });
    count.textContent = '1 / ' + cells.length;

    view.afterMount = function () {
      var i = item.options.map(function (o) { return o.n; }).indexOf(m.pick);
      if (i > 0 && !isWide()) {
        var cell = cells[i];
        row.scrollLeft = cell.offsetLeft - row.offsetLeft - (row.clientWidth - cell.offsetWidth) / 2;
      }
      paintCount();
    };
    return h('div', null, row, count);
  };

  function openViewer(item, index, getPick, choose, opener) {
    var n = item.options.length;
    var title = h('p', { class: 'viewer-title' });
    var live = h('a', { class: 'quiet', target: '_blank', rel: 'noopener noreferrer' }, '실제 화면 열기');
    var close = h('button', { type: 'button', class: 'quiet' }, '닫기');
    var body = h('div', { class: 'viewer-body' });
    var prev = h('button', { type: 'button', class: 'btn-text', 'aria-label': '이전 시안' }, '이전');
    var next = h('button', { type: 'button', class: 'btn-text', 'aria-label': '다음 시안' }, '다음');
    var pick = h('button', { type: 'button', class: 'btn' });
    var d = h('dialog', { class: 'viewer', 'aria-label': '크게 보기' },
      h('div', { class: 'viewer-top' }, title, live, close),
      body,
      h('div', { class: 'viewer-foot' }, prev, pick, next));

    function img(kind, w, ht, o) {
      var el = h('img', { class: 'viewer-img is-' + kind, src: shotUrl(o.n, item.page, kind), width: String(w), height: String(ht), alt: '시안 ' + o.n + ' ' + o.name, decoding: 'async' });
      el.addEventListener('error', function () { el.remove(); });
      return el;
    }

    function show(i) {
      index = (i + n) % n;
      var o = item.options[index];
      title.textContent = '시안 ' + o.n + ' ' + o.name;
      live.href = draftUrl(o.n, item.page);
      var shots = [img('d', 1200, 750, o), img('d2', 1200, 750, o)];
      var phone = img('m', 390, 844, o);
      body.replaceChildren.apply(body, isWide() ? shots.concat(phone) : [phone].concat(shots));
      body.scrollTop = 0;
      var on = getPick() === o.n;
      pick.textContent = on ? '고른 시안입니다' : '이 시안으로';
      pick.className = 'btn' + (on ? ' is-soft' : '');
    }

    prev.addEventListener('click', function () { show(index - 1); });
    next.addEventListener('click', function () { show(index + 1); });
    close.addEventListener('click', function () { closeDialog(d); });
    pick.addEventListener('click', function () {
      var o = item.options[index];
      closeDialog(d);
      choose(o.n);
    });
    d.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') show(index - 1);
      else if (e.key === 'ArrowRight') show(index + 1);
      else if (e.key === 'Escape' && !d.showModal) closeDialog(d);
    });
    d.addEventListener('close', function () {
      d.remove();
      document.documentElement.classList.remove('locked');
      popOverlay();
      if (opener && opener.isConnected) opener.focus();
    });
    document.body.append(d);
    show(index);
    showDialog(d);
    close.focus();
  }

  /* ---------- 정리 ---------- */

  function summaryText() {
    var out = ['소솜피부과 홈페이지 검토 의견'];
    var feedback = documentReview.feedback();
    var mapped = new Set(feedback.map(function (entry) { return entry.key; }));
    feedback.forEach(function (entry) {
      out.push('', '[' + entry.pageTitle + '] ' + entry.heading);
      if (entry.change) out.push(entry.changeLabel + ' · ' + entry.change);
      if (entry.note) out.push((entry.noteLabel || '코멘트') + ' · ' + entry.note);
    });
    sections.forEach(function (s) {
      var lines = [];
      s.items.forEach(function (it) {
        if (!answered(it) || mapped.has(it.id) || mapped.has(it.companion)) return;
        var L = questionAnswers(it);
        L = L.join('\n').split('\n');
        lines.push(it.title + ':' + (L.length > 1 ? '\n  ' + L.join('\n  ') : ' ' + (L[0] || '')));
      });
      if (lines.length) out.push('', '[' + s.title + ']', lines.join('\n'));
    });
    var note = store.answers[NOTES_KEY];
    if (note && note.text) out.push('', '[의견]', note.text);
    return out.join('\n');
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      var ta = h('textarea', { class: 'sr' });
      ta.value = text;
      document.body.append(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      ta.remove();
      if (ok) resolve(); else reject(new Error('copy'));
    });
  }

  function viewSummary() {
    var feedback = documentReview.feedback();
    var mapped = new Set(feedback.map(function (entry) { return entry.key; }));
    var view = h('section', { class: 'sum' }, h('h1', { class: 'page-title', tabindex: '-1' }, '의견 정리'));
    var legacy = items.filter(function (it) { return answered(it) && !mapped.has(it.id) && !mapped.has(it.companion); });
    var total = legacy.length + feedback.length;
    var note = store.answers[NOTES_KEY];

    if (!total && !(note && note.text)) {
      view.append(h('p', { class: 'lead' }, '아직 답하신 것이 없습니다.'));
    } else {
      var copy = h('button', { type: 'button', class: 'btn is-soft' }, '내용 복사');
      copy.addEventListener('click', function () {
        copyText(summaryText()).then(function () {
          copy.textContent = '복사했습니다';
        }, function () {
          copy.textContent = '복사하지 못했습니다';
        }).then(function () {
          setTimeout(function () { copy.textContent = '내용 복사'; }, 2200);
        });
      });
      view.append(copy);
    }

    view.append(h('a', { class: 'quiet document-legacy-link', href: '#form' }, '별도 확인 질문과 자료'));

    var pageBlocks = new Map();
    feedback.forEach(function (entry) {
      if (!pageBlocks.has(entry.page)) {
        var block = h('div', { class: 'sum-sec' }, h('h2', { class: 'sum-head' }, entry.pageTitle));
        pageBlocks.set(entry.page, block);
        view.append(block);
      }
      pageBlocks.get(entry.page).append(h('div', { class: 'sum-item' },
        h('p', { class: 'sum-q' }, entry.heading),
        entry.change ? h('p', { class: 'sum-a' }, entry.changeLabel + ' · ' + entry.change) : null,
        entry.note ? h('p', { class: 'sum-a' }, (entry.noteLabel || '코멘트') + ' · ' + entry.note) : null,
        h('a', { class: 'quiet', href: '#' + (entry.route || 'review=' + entry.page + '&at=' + entry.id) }, '위치 보기')));
    });

    sections.forEach(function (s) {
      var done = s.items.filter(function (it) { return legacy.indexOf(it) >= 0; });
      if (!done.length) return;
      var block = h('div', { class: 'sum-sec' }, h('h2', { class: 'sum-head' }, s.title));
      done.forEach(function (it) {
        var edit = h('a', { class: 'quiet', href: '#q=' + it.id, 'aria-label': it.title + ' 고치기' }, '고치기');
        edit.addEventListener('click', function () { backToSum = it.id; });
        block.append(h('div', { class: 'sum-item' },
          h('p', { class: 'sum-q' }, it.title),
          h('p', { class: 'sum-a' }, questionAnswers(it).join('\n')),
          edit));
      });
      view.append(block);
    });

    if (note && note.text) {
      var editNote = h('button', { type: 'button', class: 'quiet' }, '고치기');
      editNote.addEventListener('click', openNotes);
      view.append(h('div', { class: 'sum-sec' }, h('h2', { class: 'sum-head' }, '의견'),
        h('div', { class: 'sum-item' }, h('p', { class: 'sum-a' }, note.text), editNote)));
    } else {
      var addNote = h('button', { type: 'button', class: 'quiet sum-notes' }, '의견 남기기');
      addNote.addEventListener('click', openNotes);
      view.append(addNote);
    }
    return view;
  }

  /* ---------- 의견 남기기 ---------- */

  function openNotes() {
    var d = $('notes'), f = $('notes-field');
    var v = store.answers[NOTES_KEY];
    f.value = (v && v.text) || '';
    showDialog(d);
    fit(f);
    f.focus();
  }

  function wireNotes() {
    var d = $('notes'), f = $('notes-field');
    $('notes-close').addEventListener('click', function () { closeDialog(d); });
    f.addEventListener('input', function () {
      fit(f);
      setAnswer(NOTES_KEY, f.value.trim() ? { text: f.value } : null, 700);
    });
    d.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !d.showModal) closeDialog(d);
    });
    d.addEventListener('close', function () {
      document.documentElement.classList.remove('locked');
      popOverlay();
      flushAll();
      if (cur.v === 'sum') render();
    });
  }

  /* ---------- 시작 ---------- */

  function wire() {
    $('prev').addEventListener('click', function () { step(-1); });
    $('next').addEventListener('click', function () { step(1); });
    $('edit-review').addEventListener('click', function () { if (openReview) openReview(); });
    reviewMedia.addEventListener('change', function () {
      if (cur.v !== 'doc' && cur.v !== 'brief' && (cur.v !== 'q' || !(cur.item.preview || cur.item.sec.preview))) return;
      closeOverlays();
      render();
    });
    $('save-state').addEventListener('click', retryNow);
    wireNotes();
    /* 고른 뒤 넘어가기 전에 다른 곳을 누르면 넘어가지 않습니다. */
    document.addEventListener('pointerdown', function () { lastTap = Date.now(); clearTimeout(advanceTimer); }, true);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') lastTap = Date.now();
    }, true);
    document.addEventListener('focusout', function (e) {
      var t = e.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA') && Object.keys(timers).length) flushAll();
    });
    window.addEventListener('hashchange', function () { closeOverlays(); render(); });
    window.addEventListener('popstate', function () { if (!(history.state && history.state.ov)) closeOverlays(); });
    window.addEventListener('pagehide', function () { flushAll(true); });
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') flushAll(true);
      else if (SERVER) retryNow();
    });
    window.addEventListener('online', function () { if (SERVER) retryNow(); });
  }

  function boot() {
    readStore();
    try { if (history.state && history.state.ov) history.replaceState(null, ''); } catch (e) { /* 방문 기록을 못 쓰는 브라우저 */ }
    if (reducedMotion()) document.documentElement.classList.add('still');
    Promise.all(['questions.json?v=7', 'full-pages/positions.json?v=3', 'full-pages/review.json?v=3'].map(function (path) {
      return fetch(path, { cache: 'no-cache' }).then(function (r) {
        if (!r.ok) throw new Error(path);
        return r.json();
      });
    })).then(function (data) {
      indexQuestions(data[0]);
      captures = data[1];
      documents = data[2];
      documentReview = window.makeDocumentReview({
        element: h, field: field, fit: fit, fitAll: fitAll, media: reviewMedia, connected: SERVER,
        captures: captures, documents: documents,
        title: function (page) { return secById[page].title; },
        question: function (id) { return byId[id]; },
        get: function (key) { return byId[key] ? readAnswer(byId[key]) : store.answers[key]; },
        save: function (key, value) { setAnswer(key, value, 700); },
        go: goTo, openDialog: showDialog, closeDialog: closeDialog,
        closeFeedback: function () {
          document.documentElement.classList.remove('locked');
          flushAll();
          popOverlay();
        }
      });
      return SERVER ? loadServer() : 'ok';
    }).then(function (r) {
      if (r === 'unknown') {
        renderPlain(TEXT_UNKNOWN);
        return;
      }
      wire();
      render();
      if (r === 'ok') flushAll();
    }).catch(function () {
      renderPlain('화면을 불러오지 못했습니다. 다시 열어 주십시오.');
    });
  }

  boot();
})();
