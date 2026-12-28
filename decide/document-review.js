/* 페이지 전체 캡처 위에서 문구와 구역의 피드백을 받습니다. */
(function () {
  'use strict';

  var legacyCopy = {
    'hero-main': 'review.copy.hero',
    'hero-sub': 'review.copy.hero_sub',
    'hero-location': 'review.copy.hero_location',
    'home-name': 'review.copy.name',
    'principle-first': 'review.copy.principle',
    'contour-lead': 'review.copy.contour',
    'skin-lead': 'review.copy.skin',
    'vitiligo-lead': 'review.copy.vitiligo',
    'visit-lead': 'review.copy.visit'
  };

  window.makeDocumentReview = function (api) {
    var h = api.element;
    var pages = Object.keys(api.documents);

    function entries(page) {
      var doc = api.documents[page];
      return [{ id: 'page', title: '페이지 전체', block: 0 }].concat(doc.sections, doc.text);
    }

    function legacyKey(page, entry) {
      return entry.id === 'page' ? 'review.detail.' + page : legacyCopy[entry.anchor];
    }

    function storageKey(page, entry) {
      return legacyKey(page, entry) || 'document.' + page + '.' + entry.id;
    }

    function get(page, entry) {
      return api.get(storageKey(page, entry)) || {};
    }

    function save(page, entry, value) {
      api.save(storageKey(page, entry), value);
    }

    function feedback() {
      return pages.flatMap(function (page) {
        return entries(page).flatMap(function (entry) {
          var answer = get(page, entry);
          var note = entry.id === 'page' ? answer.text : answer.note;
          var change = entry.text && (answer.pick === 'blank' ? '문구 삭제' : answer.text);
          if (!note && !change) return [];
          return [{ page: page, id: entry.id, heading: entry.title || entry.text,
            pageTitle: api.title(page), change: change, changeLabel: answer.pick === 'current' ? '원문 유지' : '수정',
            note: note, key: legacyKey(page, entry) }];
        });
      });
    }

    function position(el, box, size) {
      var left = Math.max(0, box[0]), top = Math.max(0, box[1]);
      var right = Math.min(size.width, box[0] + box[2]), bottom = Math.min(size.height, box[1] + box[3]);
      if (right <= left || bottom <= top) return false;
      el.style.left = left / size.width * 100 + '%';
      el.style.top = top / size.height * 100 + '%';
      el.style.width = (right - left) / size.width * 100 + '%';
      el.style.height = (bottom - top) / size.height * 100 + '%';
      return true;
    }

    function choices(entry) {
      var question = api.question(legacyCopy[entry.anchor]);
      return (question ? question.options : []).filter(function (option) { return option.id !== 'current'; });
    }

    function editor(page, entry, mark, lineName) {
      var answer = get(page, entry);
      var wholePage = entry.id === 'page';
      var text = null;
      var options = null;
      var original = null;
      var pick = null;
      var candidates = entry.text ? choices(entry) : [];
      var noteLabel = wholePage ? '페이지 의견' : (lineName ? lineName + ' 코멘트' : '코멘트');
      var note = api.field(noteLabel, wholePage ? answer.text : answer.note, {
        multiline: true, rows: 2, placeholder: '문구, 사진 또는 배치에 대한 의견'
      });
      note.input.maxLength = 2000;

      function commit(choose) {
        var value = {};
        var comment = note.input.value;
        if (wholePage) value.text = comment;
        else value.note = comment;
        if (text) {
          var draft = text.input.value;
          if (pick === 'blank' || (!draft.trim() && choose)) value.pick = 'blank';
          else if (pick || draft !== entry.text) {
            value.pick = pick || 'custom';
            value.text = draft;
          }
        }
        Object.keys(value).forEach(function (key) {
          if (key !== 'pick' && !value[key].trim()) delete value[key];
        });
        save(page, entry, Object.keys(value).length ? value : null);
        if (mark) mark.classList.toggle('has-feedback', !!Object.keys(value).length);
      }

      if (entry.text) {
        pick = answer.pick || null;
        var initial = pick === 'blank' ? '' : (answer.text || entry.text);
        text = api.field(lineName || '수정 문구', initial, { multiline: true, rows: lineName ? 1 : 2 });
        text.input.maxLength = 3000;
        original = h('details', { class: 'document-original' }, h('summary', null, '원문 보기'), h('p', null, entry.text));
        options = h('select', { 'aria-label': lineName ? lineName + ' 후보' : '문구 선택' },
          h('option', { value: '' }, '문구 선택'),
          h('option', { value: 'current' }, '원문 그대로'),
          candidates.map(function (option, i) { return h('option', { value: option.id }, '후보 ' + (i + 1) + ' · ' + option.text); }),
          h('option', { value: 'custom' }, '직접 수정'),
          h('option', { value: 'blank' }, '이 문구 삭제'));
        if (pick && Array.from(options.options).some(function (option) { return option.value === pick; })) options.value = pick;
        options.addEventListener('change', function () {
          if (!options.value) return;
          pick = options.value;
          var candidate = candidates.find(function (it) { return it.id === pick; });
          if (pick === 'current') text.input.value = entry.text;
          else if (pick === 'blank') text.input.value = '';
          else if (candidate) text.input.value = candidate.text;
          api.fit(text.input);
          if (pick === 'custom') text.input.focus();
          else commit(true);
        });
        text.input.addEventListener('input', function () {
          pick = text.input.value.trim() ? 'custom' : 'blank';
          options.value = pick;
          commit(true);
        });
      }

      note.input.addEventListener('input', function () { commit(false); });
      return { field: text && text.el, options: options, original: original, note: note.el };
    }

    function view(page, selected) {
      var screenshot = api.captures[page];
      var doc = api.documents[page];
      var pageTitle = api.title(page);
      var wide = api.media.matches;
      var activeButton;
      var body = h('div', { class: 'document-side' });
      var close = h('button', { type: 'button', class: 'review-done' }, '완료');
      var dialog = wide ? null : h('dialog', { class: 'document-dialog review-editor', 'aria-labelledby': 'document-edit-title' }, body);
      var panel = wide ? h('aside', { class: 'document-inspector', 'aria-label': '문구 수정과 코멘트' }, body) : dialog;
      var sheet = h('div', { class: 'document-canvas' }, h('picture', null,
        h('source', { media: api.media.media, srcset: 'full-pages/' + page + '-pc.jpg?v=2', width: screenshot.pc.width, height: screenshot.pc.height }),
        h('img', { src: 'full-pages/' + page + '-mobile.jpg?v=2', width: screenshot.mobile.width, height: screenshot.mobile.height,
          alt: pageTitle + ' 전체 시안' })));

      function open(entry, button) {
        if (activeButton) activeButton.classList.remove('is-selected');
        activeButton = button;
        if (button) button.classList.add('is-selected');
        var section = doc.sections.find(function (it) { return it.block === entry.block; });
        var paired = entry.anchor === 'hero-main' || entry.anchor === 'hero-sub';
        var title = paired ? '첫 화면 문구 두 줄' : (entry.title || (section ? section.title : pageTitle));
        var heading = h('h2', { id: 'document-edit-title', tabindex: '-1' }, title);
        var fields;
        if (paired) {
          var first = doc.text.find(function (it) { return it.anchor === 'hero-main'; });
          var second = doc.text.find(function (it) { return it.anchor === 'hero-sub'; });
          var a = editor(page, first, buttons[first.id], '첫째 줄');
          var b = editor(page, second, buttons[second.id], '둘째 줄');
          fields = h('div', { class: 'document-fields' }, a.field, b.field,
            h('details', { class: 'document-section-texts' }, h('summary', null, '문구 후보와 원문'),
              h('p', { class: 'document-option-name' }, '첫째 줄'), a.options, a.original,
              h('p', { class: 'document-option-name' }, '둘째 줄'), b.options, b.original),
            entry === first ? a.note : b.note);
        } else {
          var selectedEditor = editor(page, entry, button);
          fields = h('div', { class: 'document-fields' }, selectedEditor.field, selectedEditor.options, selectedEditor.original, selectedEditor.note);
        }
        body.replaceChildren(
          h('div', { class: 'document-editor-head question-intro' },
            h('p', { class: 'document-editor-kind' }, entry.text ? '문구' : '구역 의견'),
            heading, wide ? null : close),
          fields);
        if (!entry.text) {
          var related = doc.text.filter(function (item) { return entry.id === 'page' || item.block === entry.block; });
          if (related.length) body.append(h('details', { class: 'document-section-texts' },
            h('summary', null, entry.id === 'page' ? '이 페이지의 문구 목록' : '이 구역의 문구 목록'),
            h('ul', null, related.map(function (item) {
              var link = h('button', { type: 'button', class: 'copy-candidate' }, item.text);
              link.addEventListener('click', function () {
                var target = buttons[item.id];
                if (wide && target) target.scrollIntoView({ block: 'center' });
                open(item, target || button);
              });
              return h('li', null, link);
            }))));
        }
        if (!wide && !dialog.open) api.openDialog(dialog);
        api.fitAll(body);
        heading.focus({ preventScroll: true });
      }

      if (dialog) {
        close.addEventListener('click', function () { api.closeDialog(dialog); });
        dialog.addEventListener('close', function () {
          api.closeFeedback();
          if (activeButton && activeButton.isConnected) activeButton.focus({ preventScroll: true });
        });
      }

      var buttons = Object.create(null);
      var mode = wide ? 'pc' : 'mobile';
      doc.sections.concat(doc.text).forEach(function (entry) {
        var box = entry.positions[mode];
        if (!box) return;
        var isText = !!entry.text;
        var answer = get(page, entry);
        var button = h('button', {
          type: 'button', class: 'document-target ' + (isText ? 'document-text' : 'document-section'),
          'aria-label': (isText ? '문구 수정: ' : '구역 의견: ') + (entry.text || entry.title)
        }, isText ? null : '+');
        if (choices(entry).length) button.classList.add('has-options');
        if (answer.text || answer.note || answer.pick) button.classList.add('has-feedback');
        if (isText) {
          if (!position(button, box, screenshot[mode])) return;
        } else {
          button.style.top = box[4] / screenshot[mode].height * 100 + '%';
        }
        button.addEventListener('click', function () { open(entry, button); });
        buttons[entry.id] = button;
        sheet.append(button);
      });

      var selector = h('select', { 'aria-label': '검토할 페이지' }, pages.map(function (id) {
        return h('option', { value: id }, api.title(id));
      }));
      selector.value = page;
      selector.addEventListener('change', function () { api.go('review=' + selector.value); });
      var nav = h('nav', { class: 'document-pages', 'aria-label': '페이지 선택' },
        wide ? pages.map(function (id) {
          return h('a', { href: '#review=' + id, 'aria-current': id === page ? 'page' : null }, api.title(id));
        }) : selector);
      var pageNote = h('button', { type: 'button', class: 'quiet' }, '페이지 의견');
      buttons.page = pageNote;
      pageNote.addEventListener('click', function () { open(entries(page)[0], pageNote); });

      body.append(h('p', { class: 'document-empty' }, '문장을 누르면 글을 고칠 수 있습니다. 구역의 +를 누르면 사진이나 배치에 의견을 남길 수 있습니다.'));
      var view = h('section', { class: 'document-view' },
        h('h1', { class: 'sr', tabindex: '-1' }, pageTitle),
        h('div', { class: 'document-toolbar' }, nav,
          h('div', { class: 'document-actions' }, pageNote, h('a', { href: '#sum', class: 'quiet' }, '의견 정리'))),
        h('p', { class: 'document-hint' }, '문장을 눌러 수정 · +를 눌러 구역 의견'),
        h('div', { class: 'document-layout' }, sheet, panel));

      view.afterMount = function () {
        var target = selected && buttons[selected];
        var entry = selected && entries(page).find(function (item) { return item.id === selected; });
        if (!entry) return;
        var location = target || (entry.block && buttons['s' + entry.block]);
        if (location) location.scrollIntoView({ block: 'center' });
        open(entry, location);
      };
      return view;
    }

    return { view: view, feedback: feedback };
  };
}());
