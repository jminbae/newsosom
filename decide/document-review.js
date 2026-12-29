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
  var briefTitle = '담고 싶은 내용';
  var briefQuestions = [
    { id: 'signature', title: '소솜피부과의 시그니처 진료는 무엇인가요?',
      help: '홈페이지에 표기할 정확한 이름을 모두 적어 주세요.' },
    { id: 'patient-concerns', title: '그 진료를 찾는 환자분들은 어떤 고민을 이야기하나요?',
      help: '상담할 때 환자분이 실제로 쓰는 표현이 있다면 적어 주세요.' },
    { id: 'service-updates', title: '현재 홈페이지나 시안에서 추가하거나 고칠 진료가 있나요?',
      help: '새로 소개할 진료, 이름이 바뀐 진료, 현재 운영하지 않는 진료가 있으면 알려 주세요.' },
    { id: 'before-booking', title: '예약 전에 환자분들이 자주 묻는 것은 무엇인가요?',
      help: '전화나 카카오톡에서 반복해서 받는 질문과 평소 답변을 적어 주세요.' },
    { id: 'contact-channels', title: '홈페이지에 어떤 문의 채널을 넣을까요?',
      help: '전화, 카카오톡 등 환자에게 안내할 채널을 모두 적어 주세요. 공개할 전화번호와 카카오톡 채널 링크 등 연결 정보도 함께 알려 주세요.' },
    { id: 'brand-colors', title: '홈페이지에 사용할 소솜의 공식 색상이 있나요?',
      help: '대표 색상이나 함께 쓰는 색상을 알려 주세요. 팬톤(Pantone) 번호나 HEX 색상 코드가 있으면 함께 적어 주세요.' },
    { id: 'message', title: '소솜을 소개할 때 꼭 쓰고 싶은 문구나 담고 싶은 내용이 있나요?',
      help: '평소 쓰시는 표현이나 기존 안내문을 그대로 주셔도 됩니다.' }
  ];
  var previousBriefQuestions = [
    { id: 'motto', title: '소솜피부과를 한 문장으로 소개한다면?',
      help: '계속 쓰고 싶은 모토나 표어가 있으면 그대로 적어 주세요.' },
    { id: 'values', title: '진료할 때 꼭 지키는 원칙은 무엇인가요?',
      help: '상담하거나 치료를 정할 때 그 원칙을 어떻게 지키는지 한 가지 예를 들어 주세요.' },
    { id: 'add', title: '환자에게 더 안내하고 싶은 내용은 무엇인가요?',
      help: '환자가 자주 묻거나 찾기 어려워하는 정보를 적어 주세요. 예를 들어 첫 방문 준비, 시술 후 안내, 진료별 자주 묻는 질문 등이 있습니다.' }
  ];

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
      var pageFeedback = pages.flatMap(function (page) {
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
      return pageFeedback.concat(briefQuestions.concat(previousBriefQuestions).flatMap(function (question) {
        var answer = api.get('brief.' + question.id) || {};
        if (!answer.text) return [];
        return [{ page: 'brief', pageTitle: briefTitle, heading: question.title,
          change: answer.text, changeLabel: '답변',
          route: 'brief&at=' + question.id }];
      }));
    }

    function toolbar(page, pageNote) {
      var wide = api.media.matches;
      var brief = h('a', { class: 'brief-shortcut', href: '#brief',
        'aria-current': page === 'brief' ? 'page' : null }, briefTitle);
      var nav = h('nav', { class: 'document-nav', 'aria-label': '검토 메뉴' }, brief);
      var selector = null;
      if (wide) {
        nav.append(h('div', { class: 'document-pages' }, pages.map(function (id) {
          return h('a', { href: '#review=' + id, 'aria-current': id === page ? 'page' : null }, api.title(id));
        })));
      } else {
        selector = h('select', { 'aria-label': '검토할 페이지' },
          h('option', { value: '', disabled: true, hidden: true }, '페이지 선택'),
          pages.map(function (id) { return h('option', { value: id }, api.title(id)); }));
        selector.value = page === 'brief' ? '' : page;
        selector.addEventListener('change', function () { api.go('review=' + selector.value); });
      }
      var guidance = wide ? '오른쪽에서 문구 검토 · +를 눌러 구역 의견' : '하단에서 문구 검토 · +는 구역 의견';
      return h('div', { class: 'document-header' },
        h('div', { class: 'document-toolbar' }, nav,
          h('div', { class: 'document-actions' }, pageNote, h('a', { href: '#sum', class: 'quiet' }, '의견 정리'))),
        wide && page === 'brief' ? null : h('div', { class: 'document-guide' },
          selector ? h('div', { class: 'document-pages' }, selector) : null,
          page === 'brief' ? null : h('p', { class: 'document-hint' }, guidance)));
    }

    function briefView(target) {
      function questionField(question) {
        var key = 'brief.' + question.id;
        var value = api.get(key) || {};
        var input = api.field(question.title, value.text, { multiline: true, rows: 2 });
        input.input.maxLength = 2500;
        var helpId = 'brief-help-' + question.id;
        var help = h('p', { class: 'brief-help', id: helpId }, question.help);
        input.input.setAttribute('aria-describedby', helpId);
        input.input.before(help);
        var block = h('div', { class: 'brief-question', id: 'brief-' + question.id, tabindex: '-1' }, input.el);

        function saveBrief() {
          var answer = {};
          if (input.input.value.trim()) answer.text = input.input.value;
          // 예전 폼에서 이미 선택한 위치는 보관합니다.
          if (value.placement) answer.placement = value.placement;
          api.save(key, Object.keys(answer).length ? answer : null);
        }
        input.input.addEventListener('input', saveBrief);
        return block;
      }

      var previousAnswers = previousBriefQuestions.filter(function (question) {
        return (api.get('brief.' + question.id) || {}).text;
      });
      var previous = previousAnswers.length ? h('details', {
        open: previousAnswers.some(function (question) { return question.id === target; }) ? true : null
      }, h('summary', {}, '이전에 남긴 답변'), previousAnswers.map(questionField)) : null;
      var answers = h('div', { class: 'brief-list' }, briefQuestions.map(questionField));
      var review = h('section', { class: 'document-view brief-view' },
        toolbar('brief'),
        h('div', { class: 'brief-content' },
          h('h1', { class: 'page-title', tabindex: '-1' }, '홈페이지에 담고 싶은 내용'),
          h('p', { class: 'lead' }, '남기고 싶은 내용만 적어 주세요. ',
            api.connected ? '답변은 자동으로 저장됩니다.' : '미리보기의 답변은 이 브라우저에 저장됩니다.'),
          answers, previous));
      review.afterMount = function () {
        var location = target && review.querySelector('#brief-' + target);
        if (!location) return;
        location.scrollIntoView({ block: 'center' });
        location.focus({ preventScroll: true });
      };
      return review;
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

    function editor(page, entry, mark, lineName, onSave, visibleOptions) {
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
        if (onSave) onSave(entry);
      }

      if (entry.text) {
        pick = answer.pick || null;
        var initial = pick === 'blank' ? '' : (answer.text || entry.text);
        var fieldLabel = lineName && visibleOptions ? lineName + ' 수정 문구' : (lineName || '수정 문구');
        text = api.field(fieldLabel, initial, { multiline: true, rows: lineName ? 1 : 2 });
        text.input.maxLength = 3000;
        original = h('details', { class: 'document-original' }, h('summary', null, '원문 보기'), h('p', null, entry.text));
        var select = h('select', { 'aria-label': lineName ? lineName + ' 후보' : '문구 선택' },
          h('option', { value: '' }, '문구 선택'),
          h('option', { value: 'current' }, '원문 그대로'),
          candidates.map(function (option, i) { return h('option', { value: option.id }, '후보 ' + (i + 1) + ' · ' + option.text); }),
          h('option', { value: 'custom' }, '직접 수정'),
          h('option', { value: 'blank' }, '이 문구 삭제'));
        var buttons = Object.create(null);
        function syncChoice() {
          select.value = pick || '';
          Object.keys(buttons).forEach(function (value) {
            buttons[value].setAttribute('aria-pressed', String(value === pick));
          });
        }
        function choose(value) {
          if (!value) return;
          var candidate = candidates.find(function (it) { return it.id === value; });
          var deselect = visibleOptions && candidate && pick === value;
          pick = deselect ? null : value;
          if (deselect || pick === 'current') text.input.value = entry.text;
          else if (pick === 'blank') text.input.value = '';
          else if (candidate) text.input.value = candidate.text;
          syncChoice();
          api.fit(text.input);
          if (pick === 'custom') text.input.focus();
          else commit(true);
        }
        select.addEventListener('change', function () { choose(select.value); });
        options = select;
        if (visibleOptions) {
          options = h('div', { class: 'review-choices', role: 'group', 'aria-label': '문구 후보' },
            candidates.map(function (candidate) {
              var button = h('button', { type: 'button', class: 'review-choice' }, candidate.text);
              button.addEventListener('click', function () { choose(candidate.id); });
              buttons[candidate.id] = button;
              return button;
            }));
          original.append(h('div', { class: 'review-original-actions' },
            h('button', { type: 'button', class: 'quiet' }, '원문 사용'),
            h('button', { type: 'button', class: 'quiet' }, '문구 삭제')));
          original.querySelectorAll('button')[0].addEventListener('click', function () { choose('current'); });
          original.querySelectorAll('button')[1].addEventListener('click', function () { choose('blank'); });
        }
        syncChoice();
        text.input.addEventListener('input', function () {
          pick = text.input.value.trim() ? 'custom' : 'blank';
          syncChoice();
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
      var mode = wide ? 'pc' : 'mobile';
      var all = entries(page);
      var cards = new Map();
      var selectedCard;
      var dockEntry;
      var dockOrder;
      var pendingFrame;
      var observer;
      var activeButton;
      var body = h('div', { class: 'document-side' });
      var close = h('button', { type: 'button', class: 'review-done' }, '완료');
      var dialog = wide ? null : h('dialog', { class: 'document-dialog review-editor', 'aria-labelledby': 'document-edit-title' }, body);
      var rail = h('aside', { class: 'review-rail', 'aria-label': '문구 후보와 수정안' });
      var dock = h('aside', { class: 'review-dock', 'aria-label': '현재 위치의 문구 검토', hidden: true });
      var sheet = h('div', { class: 'document-canvas' }, h('picture', null,
        h('source', { media: api.media.media, srcset: 'full-pages/' + page + '-pc.jpg?v=2', width: screenshot.pc.width, height: screenshot.pc.height }),
        h('img', { src: 'full-pages/' + page + '-mobile.jpg?v=2', width: screenshot.mobile.width, height: screenshot.mobile.height,
          alt: pageTitle + ' 전체 시안' })));

      function titleFor(entry) {
        if (entry.anchor === 'hero-main') return '첫 화면 · 첫째 줄';
        if (entry.anchor === 'hero-sub') return '첫 화면 · 둘째 줄';
        var question = api.question(legacyCopy[entry.anchor]);
        if (question) return question.title;
        var section = doc.sections.find(function (it) { return it.block === entry.block; });
        return entry.title || (section ? section.title : pageTitle);
      }

      function anchorFor(entry) {
        var button = buttons[entry.id] || buttons['s' + entry.block];
        if (!button || !sheet.contains(button)) return 0;
        return button.offsetTop + Math.min(button.offsetHeight / 2, 22);
      }

      function hasReview(entry) {
        var answer = get(page, entry);
        return choices(entry).length || answer.text || answer.note || answer.pick;
      }

      function showTarget(entry, center) {
        if (activeButton) activeButton.classList.remove('is-selected');
        activeButton = buttons[entry.id] || buttons['s' + entry.block];
        if (!activeButton || !sheet.contains(activeButton)) return;
        activeButton.classList.add('is-selected');
        if (center && wide) activeButton.scrollIntoView({ block: 'center', inline: 'nearest' });
        else if (center) {
          var point = sheet.getBoundingClientRect().top + window.scrollY + anchorFor(entry);
          window.scrollTo(0, Math.max(0, point - window.innerHeight * .43));
        }
      }

      function cardBody(entry) {
        var pairedLabel = entry.anchor === 'hero-main' ? '첫째 줄' : entry.anchor === 'hero-sub' ? '둘째 줄' : null;
        var form = editor(page, entry, buttons[entry.id], pairedLabel, schedule, true);
        if (!entry.text) return h('div', { class: 'document-fields' }, form.note, relatedText(entry));
        var extras = h('details', { class: 'review-comment-options', open: !!get(page, entry).note },
          h('summary', null, '원문 · 코멘트'), form.original, form.note);
        return h('div', { class: 'document-fields' }, form.options, form.field, extras);
      }

      function addCard(entry) {
        if (cards.has(entry.id)) return cards.get(entry.id);
        var leader = h('i', { class: 'review-connector', 'aria-hidden': 'true' });
        var locate = h('button', { type: 'button', class: 'review-card-title' }, titleFor(entry));
        var card = h('section', { class: 'review-card', 'aria-label': titleFor(entry) }, leader, locate, cardBody(entry));
        locate.addEventListener('click', function () { showTarget(entry, true); });
        card.addEventListener('focusin', function () {
          if (selectedCard) selectedCard.classList.remove('is-active');
          selectedCard = card;
          card.classList.add('is-active');
          showTarget(entry, false);
        });
        var next = Array.from(rail.children).find(function (child) {
          return anchorFor(cards.get(child.dataset.entry).entry) > anchorFor(entry);
        });
        card.dataset.entry = entry.id;
        rail.insertBefore(card, next || null);
        var record = { entry: entry, card: card, leader: leader };
        cards.set(entry.id, record);
        if (observer) observer.observe(card);
        if (card.isConnected) api.fitAll(card);
        return record;
      }

      function railLayout() {
        var end = 0;
        Array.from(cards.values()).sort(function (a, b) { return anchorFor(a.entry) - anchorFor(b.entry); }).forEach(function (record) {
          var anchor = anchorFor(record.entry);
          var top = Math.max(end, anchor - 36);
          record.card.style.top = top + 'px';
          var dy = top + 20 - anchor;
          record.leader.style.top = (anchor - top) + 'px';
          record.leader.style.width = Math.hypot(30, dy) + 'px';
          record.leader.style.transform = 'rotate(' + Math.atan2(dy, 30) + 'rad)';
          end = top + record.card.offsetHeight + 12;
        });
        rail.style.minHeight = Math.max(0, end - 12) + 'px';
      }

      function mobileEntries() {
        return all.filter(hasReview).sort(function (a, b) { return anchorFor(a) - anchorFor(b); });
      }

      function showDock(entry) {
        var list = mobileEntries();
        var order = list.map(function (item) { return item.id; }).join('|');
        if (dockEntry === entry && dockOrder === order) return;
        dockEntry = entry;
        dockOrder = order;
        dock.hidden = !entry;
        view.classList.toggle('has-review-dock', !!entry);
        if (!entry) return;
        var index = list.indexOf(entry);
        function arrow(label, text, offset) {
          var other = list[index + offset];
          var button = h('button', { type: 'button', class: 'review-dock-arrow', 'aria-label': label, disabled: !other }, text);
          button.addEventListener('click', function () {
            showTarget(other, true);
            showDock(other);
            dock.querySelector('.review-dock-title').focus({ preventScroll: true });
          });
          return button;
        }
        var title = h('h2', { class: 'review-dock-title', tabindex: '-1' }, titleFor(entry));
        var controls = h('div', { class: 'review-dock-switch' }, arrow('이전 검토 항목', '‹', -1),
          h('span', { class: 'num' }, (index + 1) + ' / ' + list.length), arrow('다음 검토 항목', '›', 1));
        dock.replaceChildren(h('div', { class: 'review-dock-heading' }, title, controls), cardBody(entry));
        dock.scrollTop = 0;
        api.fitAll(dock);
      }

      function updateDock() {
        if (dialog.open || (dock.contains(document.activeElement) && document.activeElement.matches('input, textarea, select'))) return;
        var point = window.innerHeight * .43 - sheet.getBoundingClientRect().top;
        var closest;
        var distance = Infinity;
        mobileEntries().forEach(function (entry) {
          var next = Math.abs(anchorFor(entry) - point);
          if (next < distance) { closest = entry; distance = next; }
        });
        if (closest && closest !== dockEntry) showTarget(closest, false);
        showDock(closest);
      }

      function schedule() {
        if (pendingFrame) return;
        pendingFrame = requestAnimationFrame(function () {
          pendingFrame = 0;
          if (!view.isConnected) return;
          if (wide) railLayout();
          else updateDock();
        });
      }

      function relatedText(entry) {
        var related = doc.text.filter(function (item) { return entry.id === 'page' || item.block === entry.block; });
        if (!related.length) return null;
        return h('details', { class: 'document-section-texts' },
          h('summary', null, entry.id === 'page' ? '이 페이지의 문구 목록' : '이 구역의 문구 목록'),
          h('ul', null, related.map(function (item) {
            var link = h('button', { type: 'button', class: 'copy-candidate' }, item.text);
            link.addEventListener('click', function () { open(item, buttons[item.id]); });
            return h('li', null, link);
          })));
      }

      function open(entry, button, together) {
        if (wide) {
          var record = addCard(entry);
          railLayout();
          showTarget(entry, false);
          var field = record.card.querySelector('textarea');
          record.card.scrollIntoView({ block: 'nearest', inline: 'nearest' });
          if (field) field.focus({ preventScroll: true });
          return;
        }
        if (hasReview(entry) && !together) {
          showTarget(entry, false);
          showDock(entry);
          if (dialog.open) api.closeDialog(dialog);
          dock.querySelector('.review-dock-title').focus({ preventScroll: true });
          return;
        }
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
          var a = editor(page, first, buttons[first.id], '첫째 줄', schedule);
          var b = editor(page, second, buttons[second.id], '둘째 줄', schedule);
          fields = h('div', { class: 'document-fields' }, a.field, b.field,
            h('details', { class: 'document-section-texts' }, h('summary', null, '문구 후보와 원문'),
              h('p', { class: 'document-option-name' }, '첫째 줄'), a.options, a.original,
              h('p', { class: 'document-option-name' }, '둘째 줄'), b.options, b.original),
            entry === first ? a.note : b.note);
        } else {
          var selectedEditor = editor(page, entry, button, null, schedule);
          fields = h('div', { class: 'document-fields' }, selectedEditor.field, selectedEditor.options, selectedEditor.original, selectedEditor.note);
        }
        body.replaceChildren(
          h('div', { class: 'document-editor-head question-intro' },
            h('p', { class: 'document-editor-kind' }, entry.text ? '문구' : '구역 의견'),
            heading, wide ? null : close),
          fields);
        if (!entry.text) {
          var related = relatedText(entry);
          if (related) body.append(related);
        }
        if (!wide && !dialog.open) api.openDialog(dialog);
        api.fitAll(body);
        heading.focus({ preventScroll: true });
      }

      if (dialog) {
        close.addEventListener('click', function () { api.closeDialog(dialog); });
        dialog.addEventListener('close', function () {
          api.closeFeedback();
          schedule();
          if (activeButton && activeButton.isConnected) activeButton.focus({ preventScroll: true });
        });
      }

      var buttons = Object.create(null);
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
        button.addEventListener('click', function () {
          open(entry, button, entry.anchor === 'hero-main' || entry.anchor === 'hero-sub');
        });
        buttons[entry.id] = button;
        sheet.append(button);
      });

      var pageNote = h('button', { type: 'button', class: 'quiet' }, '페이지 의견');
      buttons.page = pageNote;
      pageNote.addEventListener('click', function () { open(entries(page)[0], pageNote); });

      var view = h('section', { class: 'document-view' },
        h('h1', { class: 'sr', tabindex: '-1' }, pageTitle),
        toolbar(page, pageNote),
        h('div', { class: 'document-layout' }, sheet, wide ? rail : dialog),
        wide ? null : dock);

      view.afterMount = function () {
        if (wide) {
          if (typeof ResizeObserver !== 'undefined') {
            observer = new ResizeObserver(schedule);
            observer.observe(sheet);
          }
          all.filter(hasReview).forEach(addCard);
          railLayout();
        } else {
          window.addEventListener('scroll', schedule, { passive: true });
          updateDock();
        }
        window.addEventListener('resize', schedule);
        var target = selected && buttons[selected];
        var entry = selected && entries(page).find(function (item) { return item.id === selected; });
        if (!entry) return;
        var location = target || (entry.block && buttons['s' + entry.block]);
        if (location) location.scrollIntoView({ block: 'center' });
        open(entry, location);
      };
      view.dispose = function () {
        window.removeEventListener('resize', schedule);
        window.removeEventListener('scroll', schedule);
        if (observer) observer.disconnect();
        if (pendingFrame) cancelAnimationFrame(pendingFrame);
      };
      return view;
    }

    return { view: view, briefView: briefView, feedback: feedback };
  };
}());
