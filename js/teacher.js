/* 꼬마 큐레이터 미술관: 선생님 페이지 (관리자 모드) */
(function () {
  'use strict';
  var KK = window.KK;
  if (!KK || KK.failed) return;
  var html = KK.html, useState = KK.useState, useEffect = KK.useEffect;
  var WORD = KK.STATUS_WORD;

  var TABS = [
    { id: 'prep', name: '준비' },
    { id: 'together', name: '함께 정하기' },
    { id: 'check', name: '확인' },
    { id: 'present', name: '발표' },
    { id: 'past', name: '지난 전시' }
  ];

  // 날짜를 '12월 1일'처럼
  KK.dayWord = function (t) {
    var d = new Date(t || Date.now());
    return (d.getMonth() + 1) + '월 ' + d.getDate() + '일';
  };

  // 아이 표시: 얼굴 그림이 있는 아이는 얼굴으로, 없으면 원래 모양으로
  function hasFace(c) { return !!(KK.FACES && c && KK.FACES[c.id]); }
  function Mark(p) {
    var s = Number(p.size) || 34;
    if (!hasFace(p.c)) return html`<${KK.Sym} sym=${p.c.sym} size=${p.size} />`;
    return html`<img class="mark-face" src=${'img/face-' + p.c.id + '.svg'} alt="" draggable=${false}
      style=${'width:' + Math.round(s * 1.2) + 'px;height:' + Math.round(s * 1.14) + 'px'} />`;
  }

  function Chip(p) {
    return html`<span class=${'chip ' + p.status}>${p.status === 'done' && html`<${KK.Icon} name="check" size="16" />`}${WORD[p.status]}</span>`;
  }

  /* ---------- 잠금 ---------- */
  function Lock(p) {
    var st = useState(''), code = st[0], setCode = st[1];
    var bd = useState(false), bad = bd[0], setBad = bd[1];
    var press = function (d) {
      if (code.length >= 4) return;
      var next = code + d;
      setBad(false);
      if (next.length === 4) {
        if (next === p.pin) { p.onOpen(); return; }
        setBad(true);
        setCode('');
        return;
      }
      setCode(next);
    };
    return html`<div class="lock">
      <div class="lock-box">
        <${KK.Icon} name="lock" size="40" />
        <h1 class="display lock-title">선생님만 들어가요</h1>
        <p class=${KK.cx('lock-sub', { 'is-bad': bad })} role="status">${bad ? '번호가 달라요. 다시 눌러 주세요.' : '잠금 번호 네 자리를 눌러 주세요.'}</p>
        <div class="lock-dots" aria-label=${code.length + '자리 눌렀어요'}>
          ${[0, 1, 2, 3].map(function (i) { return html`<span key=${i} class=${KK.cx('lock-dot', { 'is-on': i < code.length })}></span>`; })}
        </div>
        <div class="lock-pad">
          ${['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(function (d) {
            return html`<button type="button" key=${d} class="lock-key" onClick=${function () { press(d); }}>${d}</button>`;
          })}
          <button type="button" class="lock-key is-word" onClick=${function () { location.hash = ''; }}>나가기</button>
          <button type="button" class="lock-key" onClick=${function () { press('0'); }}>0</button>
          <button type="button" class="lock-key is-word" onClick=${function () { setCode(code.slice(0, -1)); }}>지우기</button>
        </div>
      </div>
    </div>`;
  }

  /* ---------- 준비 ---------- */
  function DeviceCard() {
    var S = KK.S, c = KK.caps;
    var hd = useState(''), heard = hd[0], setHeard = hd[1];
    var ai = useState(''), aiNote = ai[0], setAiNote = ai[1];
    var mic = KK.useMic(function (t) { setHeard(function (h) { return (h + t).replace(/^\s+/, ''); }); });
    var wait = function (v) { return v === undefined; };
    var rows = [
      ['저장', wait(c.db) ? '확인 중' : !S.live ? '안 돼요' : S.readOnly ? '보기만 돼요' : '돼요', S.live && !S.readOnly],
      ['사진 올리기', wait(c.assets) ? '확인 중' : c.assets ? '돼요' : '작게 줄여 저장해요', !!c.assets],
      ['AI 도슨트', wait(c.sample) ? '확인 중' : KK.ai.ok() ? '돼요' : '정해 둔 질문을 써요', KK.ai.ok()],
      ['읽어 주기', wait(c.tts) ? '확인 중' : KK.voice.ok() ? '돼요' : '안 돼요', KK.voice.ok()],
      ['말하기', wait(c.dictation) ? '확인 중' : KK.mic.ok() ? '돼요' : '글자로 적어요', KK.mic.ok()]
    ];
    var askAi = function () {
      setAiNote('AI에게 물어보는 중이에요…');
      KK.ai.ping().then(function () { setAiNote('AI가 대답했어요.'); }, function (e) { setAiNote(KK.ai.msg(e)); });
    };
    return html`<section class="card">
      <h2 class="card-title">이 기기 점검</h2>
      <p class="hint">수업 전에 기기마다 한 번씩 눌러 보세요. 처음 누를 때 허락을 묻는 창이 뜰 수 있어요.</p>
      <ul class="device-list">
        ${rows.map(function (r) {
          return html`<li key=${r[0]}><span>${r[0]}</span><span class=${KK.cx('device-state', { 'is-ok': r[2] })}>${r[1]}</span></li>`;
        })}
      </ul>
      <div class="row-wrap">
        ${KK.voice.ok() && html`<button type="button" class="btn small" onClick=${function () { KK.voice.say('소리가 잘 들리나요?', 'test'); }}>
          <${KK.Icon} name="speaker" size="20" />소리 들어 보기</button>`}
        ${KK.ai.ok() && html`<button type="button" class="btn small" onClick=${askAi}>AI 불러 보기</button>`}
        ${mic.ok && html`<button type="button" class=${KK.cx('btn', 'small', { 'is-rec': mic.on })} onClick=${mic.toggle}>
          <${KK.Icon} name=${mic.on ? 'stop' : 'mic'} size="20" />${mic.on ? '말하기 멈추기' : '말해 보기'}</button>`}
      </div>
      ${aiNote && html`<p class="hint" role="status">${aiNote}</p>`}
      ${(heard || mic.partial) && html`<p class="hint" role="status">들은 말: ${heard} ${mic.partial}</p>`}
    </section>`;
  }

  /* 읽어 주는 목소리: 들어 보고 고른다 */
  var VOICE_WORD = { buttery: '부드러운', airy: '가벼운', glassy: '맑은', rounded: '둥근' };
  var RATES = [[0.8, '천천히'], [0.9, '조금 천천히'], [1, '보통']];
  function VoiceCard() {
    var ex = KK.S.exhibit, V = KK.voice;
    var both = V.hasClaude() && V.hasDevice();
    var device = V.usesDevice();
    var list = V.deviceVoices();
    var cur = V.deviceVoice();
    var ua = String(navigator.userAgent || '');
    // Windows에서는 Edge에만 자연스러운 한국어 목소리가 들어 있다
    var tryEdge = device && /Windows/i.test(ua) && !/Edg\//.test(ua) && !(cur && cur.good);
    var brief = function (name) { return String(name).replace(/^Microsoft\s+/i, '').replace(/\s+-\s+.*$/, ''); };
    var note = ((cur ? '지금 읽는 목소리: ' + brief(cur.name) + '. ' : '') +
      (tryEdge ? 'Windows에서는 Microsoft Edge로 열면 더 자연스러운 목소리로 읽을 수 있어요.' : '')).trim();
    var rate = V.rate();
    var test = function () { V.say('이 그림에는 무엇이 있어? 천천히 이야기해 줘.', 'voice-test'); };
    if (!V.hasClaude() && !V.hasDevice()) return null;
    return html`<section class="card">
      <h2 class="card-title">읽어 주는 목소리</h2>
      <p class="hint">질문과 작가의 말을 읽어 주는 목소리예요. 들어 보고 골라 주세요.</p>
      ${both && html`<div class="seg" role="group" aria-label="목소리 종류">
        <button type="button" class=${KK.cx('seg-btn', { 'is-on': !device })} aria-pressed=${!device} onClick=${function () { V.setLocal({ device: false }); }}>Claude 목소리</button>
        <button type="button" class=${KK.cx('seg-btn', { 'is-on': device })} aria-pressed=${device} onClick=${function () { V.setLocal({ device: true }); }}>이 기기 목소리</button>
      </div>`}
      ${!device && html`<div class="seg" role="group" aria-label="Claude 목소리">
        ${V.NAMES.map(function (n) {
          var on = (V.NAMES.indexOf(ex.voice) >= 0 ? ex.voice : 'airy') === n;
          return html`<button type="button" key=${n} class=${KK.cx('seg-btn', { 'is-on': on })} aria-pressed=${on}
            onClick=${function () { V.stop(true); KK.act.setExhibit({ voice: n }, 0); }}>${VOICE_WORD[n]}</button>`;
        })}
      </div>`}
      ${!device && html`<p class="hint">한국어에서는 네 목소리가 비슷하게 들릴 수 있어요.</p>`}
      ${device && (list.length
        ? html`<label class="field" for="voice-pick"><span class="field-label">이 기기의 한국어 목소리 (이 기기에만 적용돼요)</span>
            <select id="voice-pick" class="pick" value=${V.local.name} onChange=${function (e) { V.setLocal({ name: e.target.value }); }}>
              <option value="">가장 자연스러운 목소리로</option>
              ${list.map(function (v) { return html`<option key=${v.name} value=${v.name}>${v.name}${v.good ? ' · 자연스러워요' : v.poor ? ' · 기계 소리가 나요' : ''}</option>`; })}
            </select></label>`
        : html`<p class="hint">이 기기에서 고를 수 있는 한국어 목소리를 찾지 못했어요. 기기가 고르는 목소리로 읽어요.</p>`)}
      ${device && note && html`<p class="hint">${note}</p>`}
      <h3 class="sub-title">빠르기</h3>
      <div class="seg" role="group" aria-label="빠르기">
        ${RATES.map(function (r) {
          var on = Math.abs(rate - r[0]) < 0.03;
          return html`<button type="button" key=${r[0]} class=${KK.cx('seg-btn', { 'is-on': on })} aria-pressed=${on}
            onClick=${function () { V.stop(true); KK.act.setExhibit({ rate: r[0] }, 0); }}>${r[1]}</button>`;
        })}
      </div>
      <div class="row-wrap">
        <button type="button" class="btn small" onClick=${test}><${KK.Icon} name="speaker" size="20" />들어 보기</button>
      </div>
    </section>`;
  }

  function PrepTab(p) {
    var S = KK.S, ex = S.exhibit;
    var nm = useState(''), names = nm[0], setNames = nm[1];
    var pn = useState(''), pinDraft = pn[0], setPinDraft = pn[1];
    var kids = KK.sel.kids();
    var add = function (e) {
      e.preventDefault();
      var list = names.split(/[\s,，、]+/).map(function (x) { return x.trim().slice(0, 10); }).filter(Boolean);
      if (!list.length) return;
      KK.act.addChildren(list);
      setNames('');
    };
    var savePin = function (e) {
      e.preventDefault();
      if (!/^\d{4}$/.test(pinDraft)) return;
      p.onPin(pinDraft);
      KK.act.setExhibit({ pin: pinDraft }, 0);
      setPinDraft('');
      KK.toast('잠금 번호를 정했어요.');
    };
    var empty = !kids.length && !Object.keys(S.works).length;

    return html`<div class="t-grid">
      <section class="card">
        <h2 class="card-title">전시</h2>
        <label class="field" for="ex-title"><span class="field-label">전시 제목</span>
          <input id="ex-title" type="text" maxlength="30" placeholder="우리 반 미술관" value=${ex.title}
            onInput=${function (e) { KK.act.setExhibit({ title: e.target.value }); }} /></label>
        <label class="field" for="ex-team"><span class="field-label">기획한 사람들</span>
          <input id="ex-team" type="text" maxlength="40" placeholder="해바라기반 꼬마 큐레이터들" value=${ex.team}
            onInput=${function (e) { KK.act.setExhibit({ team: e.target.value }); }} /></label>
        <label class="field" for="ex-greet"><span class="field-label">전시 인사말</span>
          <textarea id="ex-greet" rows="3" maxlength="200" placeholder="불을 켜면 읽어 주는 말이에요" value=${ex.greeting}
            onInput=${function (e) { KK.act.setExhibit({ greeting: e.target.value }); }}></textarea></label>
        <div class="row-wrap"><${KK.SayBtn} text=${ex.greeting} id="greet-test" label="인사말 들어 보기" class="plain" /></div>
      </section>

      <section class="card tall">
        <h2 class="card-title">아이 명단 <span class="count">${kids.length}명</span></h2>
        <p class="hint">성을 뺀 이름만 적어요. 여러 명은 띄어쓰기나 쉼표로 나눠요. 표시를 누르면 다른 모양으로 바뀌어요.</p>
        <form class="add-row" onSubmit=${add}>
          <input id="kid-names" type="text" aria-label="넣을 이름" placeholder="서연 민준 하은" value=${names}
            onInput=${function (e) { setNames(e.target.value); }} />
          <button type="submit" class="btn primary"><${KK.Icon} name="plus" size="20" />넣기</button>
        </form>
        <ul class="kid-list">
          ${kids.map(function (c) {
            return html`<li key=${c.id} class="kid-row">
              ${hasFace(c)
                ? html`<span class="sym-btn"><${Mark} c=${c} size="40" /></span>`
                : html`<button type="button" class="sym-btn" aria-label=${c.name + ' 표시 바꾸기'} onClick=${function () { KK.act.nextSym(c.id); }}>
                <${KK.Sym} sym=${c.sym} size="40" /></button>`}
              <input type="text" id=${'kid-' + c.id} aria-label="이름" maxlength="10" value=${c.name}
                onInput=${function (e) { KK.act.updateChild(c.id, { name: e.target.value }); }} />
              <${KK.Twice} icon=${true} label=${c.name + ' 지우기'} again="한 번 더 누르면 작품도 지워져요" onConfirm=${function () { KK.act.removeChild(c.id); }} />
            </li>`;
          })}
        </ul>
        ${!kids.length && html`<p class="empty">아직 아무도 없어요. 위에 이름을 적고 넣기를 눌러요.</p>`}
      </section>

      <${DeviceCard} />
      <${VoiceCard} />

      <section class="card">
        <h2 class="card-title">아이 태블릿과 잠금</h2>
        <p class="hint">아이 태블릿에서도 이 미술관을 선생님 계정으로 열고, 첫 화면에서 작품 올리기를 눌러 주세요.</p>
        <p class="hint">${ex.pin ? '지금 잠금 번호가 걸려 있어요. 선생님 페이지에 들어올 때 물어봐요.' : '잠금 번호를 정하면 아이들이 선생님 페이지에 들어오지 못해요.'}</p>
        <form class="add-row" onSubmit=${savePin}>
          <input id="pin-new" type="text" inputmode="numeric" maxlength="4" aria-label="새 잠금 번호 네 자리" placeholder="숫자 네 자리"
            value=${pinDraft} onInput=${function (e) { setPinDraft(e.target.value.replace(/\D/g, '').slice(0, 4)); }} />
          <button type="submit" class="btn" disabled=${pinDraft.length !== 4}>${ex.pin ? '번호 바꾸기' : '번호 정하기'}</button>
          ${ex.pin && html`<button type="button" class="btn quiet" onClick=${function () { KK.act.setExhibit({ pin: '' }, 0); }}>잠금 풀기</button>`}
        </form>
      </section>

      <section class="card">
        <h2 class="card-title">전시 비우기</h2>
        ${ex.demo && html`<p class="hint">지금은 화면을 미리 보기 위한 예시 전시가 들어 있어요.</p>`}
        ${!empty && html`<p class="hint">비우기 전에 '지난 전시'에서 이번 전시를 보관해 두면 나중에 다시 볼 수 있어요.</p>`}
        <div class="row-wrap">
          ${empty && html`<button type="button" class="btn" onClick=${function () { KK.act.seedDemo(); KK.toast('예시 전시를 넣었어요.'); }}>예시로 채워 보기</button>`}
          ${!empty && html`<${KK.Twice} label="모두 지우고 새 전시 시작" again="한 번 더 누르면 이름과 작품이 모두 지워져요"
            onConfirm=${function () { KK.act.clearAll(); KK.toast('전시를 비웠어요.'); }} />`}
        </div>
      </section>
    </div>`;
  }

  /* ---------- 함께 정하기 ---------- */
  function MiniScene(p) {
    return html`<span class="scene-thumb" aria-hidden="true">
      <img src=${KK.sceneOf(p.style).src} alt="" loading="lazy" draggable=${false} />
    </span>`;
  }
  function TogetherTab() {
    var S = KK.S, ex = S.exhibit;
    var bs = useState(false), busy = bs[0], setBusy = bs[1];
    var er = useState(''), err = er[0], setErr = er[1];
    var ask = function () {
      setBusy(true);
      setErr('');
      var titles = Object.keys(S.works).map(function (id) { return S.works[id].title; });
      KK.ai.themeIdeas(ex.interest, titles).then(function (ideas) {
        setBusy(false);
        KK.act.setExhibit({ ideas: ideas }, 0);
      }, function (e) {
        setBusy(false);
        setErr(KK.ai.msg(e));
      });
    };
    var ideas = ex.ideas;
    return html`<div class="together">
      <section class="card roomy">
        <h2 class="display card-big">어떤 전시를 열까요?</h2>
        <label class="field" for="ex-interest"><span class="field-label">요즘 우리 반이 좋아하는 것 (선생님이 적어요)</span>
          <input id="ex-interest" type="text" maxlength="200" placeholder="비 오는 날 산책, 공룡, 색깔 섞기" value=${ex.interest}
            onInput=${function (e) { KK.act.setExhibit({ interest: e.target.value }); }} /></label>
        ${KK.ai.ok()
          ? html`<div class="row-wrap"><button type="button" class="btn primary" disabled=${busy} onClick=${ask}>${busy ? '생각하고 있어요…' : '생각 질문 받기'}</button></div>`
          : html`<p class="hint">이 기기에서는 AI 질문을 받을 수 없어요. 아이들과 이야기해서 제목을 정해 주세요.</p>`}
        ${err && html`<p class="warn" role="status">${err}</p>`}
        ${ideas && html`<div class="ideas">
          <p class="ideas-tag">AI 도슨트가 묻는 말</p>
          <ol class="idea-list">
            ${(ideas.questions || []).map(function (q, i) {
              return html`<li key=${i}><span class="idea-q">${q}</span><${KK.SayBtn} text=${q} id=${'idea' + i} class="plain" /></li>`;
            })}
          </ol>
          <p class="ideas-tag">제목은 이렇게 지을 수도 있어요 (AI가 지은 예시)</p>
          <div class="row-wrap">
            ${(ideas.titles || []).map(function (t, i) {
              return html`<button type="button" key=${i} class="btn quiet" onClick=${function () { KK.act.setExhibit({ title: t }, 0); }}>${t}</button>`;
            })}
          </div>
        </div>`}
        <label class="field" for="ex-title-big"><span class="field-label">우리가 정한 전시 제목</span>
          <input id="ex-title-big" class="big-input" type="text" maxlength="30" placeholder="우리 반 미술관" value=${ex.title}
            onInput=${function (e) { KK.act.setExhibit({ title: e.target.value }); }} /></label>
      </section>

      <section class="card roomy">
        <h2 class="display card-big">어떤 미술관으로 할까요?</h2>
        <div class="style-grid">
          ${KK.STYLES.map(function (s) {
            var on = ex.style === s.id;
            return html`<button type="button" key=${s.id} class=${KK.cx('style-card', { 'is-on': on })} aria-pressed=${on}
              onClick=${function () { KK.act.setExhibit({ style: s.id }, 0); }}>
              <${MiniScene} style=${s.id} />
              <span class="style-row">
                <img class="style-ico" src=${'img/museum-' + s.id + '.png'} alt="" loading="lazy" draggable=${false} />
                <span class="style-text"><span class="style-name">${s.name}</span><span class="style-desc">${s.desc}</span></span>
              </span>
            </button>`;
          })}
        </div>
        <h3 class="sub-title">조명</h3>
        <div class="seg" role="group" aria-label="조명">
          ${KK.LIGHTS.map(function (l) {
            var on = ex.light === l.id;
            return html`<button type="button" key=${l.id} class=${KK.cx('seg-btn', { 'is-on': on })} aria-pressed=${on}
              onClick=${function () { KK.act.setExhibit({ light: l.id }, 0); }}>${l.name}</button>`;
          })}
        </div>
      </section>
    </div>`;
  }

  /* ---------- 확인 · 고치기 ---------- */
  function WorkEditor(p) {
    var S = KK.S;
    var c = S.children[p.id];
    var w = S.works[p.id];
    var bs = useState(false), busy = bs[0], setBusy = bs[1];
    useEffect(function () {
      var on = function (e) { if (e.key === 'Escape') { e.preventDefault(); p.onClose(); } };
      window.addEventListener('keydown', on);
      return function () { window.removeEventListener('keydown', on); };
    }, []);
    if (!c) return null;

    var onFile = function (e) {
      var f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!f) return;
      setBusy(true);
      KK.media.keep(f, p.id).then(function (img) {
        if (KK.S.works[p.id]) KK.act.patchWork(p.id, img, 0);
        else KK.act.startWork(p.id, img);
        setBusy(false);
      }, function () {
        setBusy(false);
        KK.toast('사진을 읽지 못했어요. 다른 사진으로 해 보세요.');
      });
    };
    var setQa = function (i, a) {
      var list = (KK.S.works[p.id].qa || []).slice();
      list[i] = Object.assign({}, list[i], { a: a });
      KK.act.patchWork(p.id, { qa: list });
    };
    var status = KK.sel.status(p.id);

    return html`<div class="modal-back" onClick=${function (e) { if (e.target === e.currentTarget) p.onClose(); }}>
      <div class="modal" role="dialog" aria-modal="true" aria-label=${c.name + ' 작품 고치기'}>
        <header class="modal-head">
          <span class="who-chip is-flat"><${Mark} c=${c} size="34" />${c.name}</span>
          <${Chip} status=${status} />
          <button type="button" class="round plain push" aria-label="닫기" onClick=${p.onClose}><${KK.Icon} name="x" /></button>
        </header>
        ${!w && html`<div class="modal-empty">
          <p class="empty">아직 작품을 올리지 않았어요.</p>
          <label class="btn primary" for="ed-photo-new">
            <input class="sr" id="ed-photo-new" type="file" accept="image/*" onChange=${onFile} />${busy ? '올리는 중이에요' : '선생님이 사진 올리기'}</label>
        </div>`}
        ${w && html`<div class="modal-body">
          <div class="ed-art">
            <div class="ed-pic"><${KK.Art} work=${w} eager=${true} /></div>
            <label class="btn small" for="ed-photo">
              <input class="sr" id="ed-photo" type="file" accept="image/*" onChange=${onFile} />
              <${KK.Icon} name="image" size="20" />${busy ? '올리는 중이에요' : '사진 바꾸기'}</label>
            <p class="hint">얼굴이나 이름표가 찍혔으면 사진을 바꿔 주세요.</p>
          </div>
          <div class="ed-form">
            <label class="field" for="ed-title"><span class="field-label">작품 이름</span>
              <input id="ed-title" type="text" maxlength="40" value=${w.title || ''}
                onInput=${function (e) { KK.act.patchWork(p.id, { title: e.target.value }); }} /></label>
            <label class="field" for="ed-words"><span class="field-label">작가의 말 (아이가 한 말 그대로, 잘못 받아 적힌 곳만 고쳐요)</span>
              <textarea id="ed-words" rows="4" maxlength="600" value=${w.words || ''}
                onInput=${function (e) { KK.act.patchWork(p.id, { words: e.target.value }); }}></textarea></label>
            ${(w.qa || []).length > 0 && html`<div class="ed-qa">
              <p class="field-label">도슨트와 나눈 이야기</p>
              ${(w.qa || []).map(function (x, i) {
                return html`<label class="qa-row" key=${i} for=${'ed-qa-' + i}>
                  <span class="qa-q">${x.q}</span>
                  <input id=${'ed-qa-' + i} type="text" maxlength="300" value=${x.a || ''} placeholder="대답이 없어요"
                    onInput=${function (e) { setQa(i, e.target.value); }} />
                </label>`;
              })}
            </div>`}
            <div class="row-wrap">
              ${status === 'done'
                ? html`<button type="button" class="btn small" onClick=${function () { KK.act.returnWork(p.id); }}><${KK.Icon} name="redo" size="20" />다시 하도록 돌려보내기</button>`
                : html`<button type="button" class="btn small primary" onClick=${function () { KK.act.submitWork(p.id); }}><${KK.Icon} name="check" size="20" />다 했어요로 바꾸기</button>`}
              <button type="button" class="btn small" aria-pressed=${!!w.hidden} onClick=${function () { KK.act.patchWork(p.id, { hidden: !w.hidden }, 0); }}>
                <${KK.Icon} name=${w.hidden ? 'eye' : 'eyeoff'} size="20" />${w.hidden ? '발표에 다시 넣기' : '발표에서 빼기'}</button>
              <${KK.Twice} label="작품 지우기" onConfirm=${function () { KK.act.deleteWork(p.id); p.onClose(); }} />
            </div>
          </div>
        </div>`}
      </div>
    </div>`;
  }

  function CheckTab(p) {
    var S = KK.S;
    var kids = KK.sel.kids();
    var t = KK.sel.tally();
    if (!kids.length) {
      return html`<section class="card"><p class="empty">아직 명단이 없어요. 준비에서 아이 이름을 먼저 넣어 주세요.</p></section>`;
    }
    return html`<div class="check">
      <div class="tally" role="status">
        <span class="tally-item"><b>${t.done}</b>다 했어요</span>
        <span class="tally-item"><b>${t.draft}</b>하는 중</span>
        <span class="tally-item"><b>${t.none}</b>아직</span>
      </div>
      <div class="kid-cards">
        ${kids.map(function (c) {
          var w = S.works[c.id];
          var st = KK.sel.status(c.id);
          var src = KK.media.src(w);
          return html`<button type="button" key=${c.id} class=${'kid-card is-' + st} onClick=${function () { p.onOpen(c.id); }}>
            <span class="kid-thumb">
              ${src ? html`<img src=${src} alt="" loading="lazy" />` : html`<${Mark} c=${c} size="56" />`}
              ${w && w.hidden && html`<span class="kid-hidden"><${KK.Icon} name="eyeoff" size="16" />발표에서 뺌</span>`}
            </span>
            <span class="kid-meta">
              <span class="kid-name"><${Mark} c=${c} size="24" />${c.name}</span>
              <span class="kid-title">${(w && w.title) || (w ? '이름 없는 작품' : '작품 없음')}</span>
              <${Chip} status=${st} />
            </span>
          </button>`;
        })}
      </div>
    </div>`;
  }

  /* ---------- 발표 ---------- */
  function PresentTab() {
    var S = KK.S;
    var list = KK.sel.orderAll();
    var shown = list.filter(function (w) { return !w.hidden; });
    var waiting = KK.sel.kids().filter(function (c) { return KK.sel.status(c.id) !== 'done'; });
    return html`<div class="present">
      <section class="card">
        <h2 class="card-title">발표 순서 <span class="count">${shown.length}점</span></h2>
        ${!list.length && html`<p class="empty">아직 다 한 작품이 없어요. 아이들이 다 했어요를 누르면 여기에 나와요.</p>`}
        <ol class="order-list">
          ${list.map(function (w, i) {
            var src = KK.media.src(w);
            return html`<li key=${w.id} class=${KK.cx('order-row', { 'is-hidden': w.hidden })}>
              <span class="order-num">${w.hidden ? '빼기' : (shown.indexOf(w) + 1)}</span>
              <span class="order-thumb">${src && html`<img src=${src} alt="" loading="lazy" />`}</span>
              <span class="order-text"><b>${w.title || '이름 없는 작품'}</b><span>작가 ${KK.sel.artist(w)}</span></span>
              <button type="button" class="round plain" aria-label="앞으로 옮기기" disabled=${i === 0} onClick=${function () { KK.act.move(w.id, -1); }}><${KK.Icon} name="up" /></button>
              <button type="button" class="round plain" aria-label="뒤로 옮기기" disabled=${i === list.length - 1} onClick=${function () { KK.act.move(w.id, 1); }}><${KK.Icon} name="down" /></button>
              <button type="button" class="round plain" aria-pressed=${!!w.hidden} aria-label=${w.hidden ? '발표에 다시 넣기' : '발표에서 빼기'}
                onClick=${function () { KK.act.patchWork(w.id, { hidden: !w.hidden }, 0); }}><${KK.Icon} name=${w.hidden ? 'eyeoff' : 'eye'} /></button>
            </li>`;
          })}
        </ol>
        ${waiting.length > 0 && html`<p class="hint">아직 준비하고 있어요: ${waiting.map(function (c) { return c.name; }).join(', ')}</p>`}
      </section>
      <section class="card start-card">
        <h2 class="display card-big">${S.exhibit.title || '우리 반 미술관'}</h2>
        <p class="hint">큰 화면에 띄우고 시작해요. 불 켜기를 누르면 전시가 열려요.</p>
        <button type="button" class="kid blue" onClick=${function () { location.hash = 'show'; }}>
          <${KK.Icon} name="play" size="30" />발표 시작</button>
      </section>
    </div>`;
  }

  /* ---------- 지난 전시 ---------- */
  function PastTab() {
    var S = KK.S;
    var now = KK.sel.showList();
    var past = KK.sel.archives();
    var full = past.length >= 10;
    var keep = function () {
      var r = KK.act.archive();
      if (r === 'ok') KK.toast('\'' + (S.exhibit.title || '우리 반 미술관') + '\' 전시를 보관했어요.');
      else if (r === 'full') KK.toast('지난 전시는 10개까지 보관해요. 하나를 지우고 다시 눌러 주세요.');
    };
    return html`<div class="past">
      <section class="card">
        <h2 class="card-title">이번 전시 보관하기</h2>
        <p class="hint">지금 걸린 작품 ${now.length}점을 발표 순서 그대로, 이름표와 작가의 말까지 담아 둬요. 보관한 뒤 '전시 비우기'로 새 전시를 시작해도 여기에 남아 있어요.</p>
        <div class="row-wrap">
          <button type="button" class="btn primary" disabled=${!now.length || full} onClick=${keep}>
            <${KK.Icon} name="plus" size="20" />이번 전시 보관하기</button>
        </div>
        ${!now.length && html`<p class="hint">지금 걸린 작품이 없어서 보관할 수 없어요.</p>`}
        ${full && html`<p class="hint">10개까지 보관할 수 있어요. 아래에서 하나를 지워 주세요.</p>`}
      </section>
      <section class="card">
        <h2 class="card-title">지난 전시 <span class="count">${past.length}개</span></h2>
        ${!past.length && html`<p class="empty">아직 보관한 전시가 없어요.</p>`}
        <ul class="past-list">
          ${past.map(function (a) {
            var first = KK.sel.archiveList(a.id)[0];
            var src = KK.media.src(first);
            return html`<li key=${a.id} class="past-row">
              <span class="past-thumb">${src && html`<img src=${src} alt="" loading="lazy" />`}</span>
              <span class="past-text"><b>${a.title}</b><span>${KK.dayWord(a.savedAt)} 보관 · 작품 ${a.count || 0}점</span></span>
              <span class="past-btns">
                <button type="button" class="btn small primary" onClick=${function () { KK.act.viewArchive(a.id); }}>
                  <${KK.Icon} name="play" size="20" />보기</button>
                <${KK.Twice} icon=${true} label=${a.title + ' 지우기'} onConfirm=${function () { KK.act.dropArchive(a.id); }} />
              </span>
            </li>`;
          })}
        </ul>
      </section>
    </div>`;
  }

  /* ---------- 선생님 페이지 ---------- */
  var OPEN_KEY = 'kkoma-teacher-open';
  KK.TeacherView = function () {
    var S = KK.useStore();
    var tb = useState('prep'), tab = tb[0], setTab = tb[1];
    var op = useState(function () {
      try { return sessionStorage.getItem(OPEN_KEY) || ''; } catch (e) { return ''; }
    }), opened = op[0], setOpened = op[1];
    var ed = useState(''), editing = ed[0], setEditing = ed[1];
    var pin = S.exhibit.pin;

    if (S.phase !== 'ready') {
      return html`<main class="view teacher"><p class="boot">선생님 페이지를 열고 있어요…</p></main>`;
    }
    var remember = function (code) {
      try { sessionStorage.setItem(OPEN_KEY, code); } catch (e) { /* 이번 한 번만 열어 둔다 */ }
      setOpened(code);
    };
    if (pin && opened !== pin) {
      return html`<main class="view teacher"><${Lock} pin=${pin} onOpen=${function () { remember(pin); }} /></main>`;
    }

    var body = tab === 'prep' ? html`<${PrepTab} onPin=${remember} />`
      : tab === 'together' ? html`<${TogetherTab} />`
      : tab === 'check' ? html`<${CheckTab} onOpen=${setEditing} />`
      : tab === 'past' ? html`<${PastTab} />`
      : html`<${PresentTab} />`;
    var t = KK.sel.tally();

    return html`<main class="view teacher">
      <header class="t-head">
        <button type="button" class="round plain" aria-label="처음 화면으로" onClick=${function () { location.hash = ''; }}><${KK.Icon} name="back" /></button>
        <h1 class="display t-title">선생님</h1>
        <nav class="tabs" aria-label="선생님 페이지">
          ${TABS.map(function (x) {
            return html`<button type="button" key=${x.id} class=${KK.cx('tab', { 'is-on': tab === x.id })} aria-current=${tab === x.id ? 'page' : null}
              onClick=${function () { KK.voice.stop(); setTab(x.id); }}>${x.name}${x.id === 'check' && t.done > 0 ? html`<span class="tab-count">${t.done}</span>` : null}</button>`;
          })}
        </nav>
      </header>
      <section class="t-body">${body}</section>
      ${editing && html`<${WorkEditor} id=${editing} onClose=${function () { setEditing(''); }} />`}
    </main>`;
  };
})();
