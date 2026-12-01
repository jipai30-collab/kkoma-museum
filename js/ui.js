/* 꼬마 큐레이터 미술관: 여러 화면이 함께 쓰는 조각 */
(function () {
  'use strict';
  var KK = window.KK;
  if (!KK || KK.failed) return;
  var html = KK.html;

  /* ---------- 알림: 화면 위 가운데, 5초 ---------- */
  KK.toasts = [];
  KK.toast = function (text) {
    var id = KK.uid('t');
    KK.toasts = KK.toasts.concat([{ id: id, text: text }]).slice(-3);
    KK.emit();
    setTimeout(function () {
      KK.toasts = KK.toasts.filter(function (t) { return t.id !== id; });
      KK.emit();
    }, 5000);
  };
  KK.Toasts = function () {
    KK.useStore();
    return html`<div class="toasts" role="status" aria-live="polite">
      ${KK.toasts.map(function (t) { return html`<div class="toast" key=${t.id}>${t.text}</div>`; })}
    </div>`;
  };

  /* ---------- 읽어 주기 단추 ---------- */
  KK.SayBtn = function (p) {
    KK.useStore();
    if (!p.text || !KK.voice.ok()) return null;
    var on = KK.voice.key === p.id;
    var click = function (e) {
      e.stopPropagation();
      if (on) KK.voice.stop();
      else KK.voice.say(p.text, p.id);
    };
    var word = on ? '그만 듣기' : (p.label || '듣기');
    if (p.kind === 'pic') {
      return html`<button type="button" class=${KK.cx('pic', p.class, { 'is-on': on })} onClick=${click}>
        <span class="pic-disc"><${KK.Icon} name=${on ? 'stop' : 'speaker'} size="30" /></span>
        <span class="pic-word">${word}</span>
      </button>`;
    }
    return html`<button type="button" class=${KK.cx('round', p.class, { 'is-on': on })} aria-label=${word} onClick=${click}>
      <${KK.Icon} name=${on ? 'stop' : 'speaker'} />
    </button>`;
  };

  /* ---------- 지우기는 두 번 ---------- */
  KK.Twice = function (p) {
    var st = KK.useState(false), armed = st[0], setArmed = st[1];
    KK.useEffect(function () {
      if (!armed) return;
      var t = setTimeout(function () { setArmed(false); }, 4000);
      return function () { clearTimeout(t); };
    }, [armed]);
    var click = function () {
      if (armed) { setArmed(false); p.onConfirm(); }
      else setArmed(true);
    };
    if (p.icon && !armed) {
      return html`<button type="button" class=${KK.cx('round', 'plain', 'danger-ico', p.class)} aria-label=${p.label} onClick=${click}>
        <${KK.Icon} name="trash" size="20" />
      </button>`;
    }
    return html`<button type="button" class=${KK.cx('btn', 'small', armed ? 'danger-on' : 'danger', p.class)} onClick=${click}>
      <${KK.Icon} name="trash" size="20" />${armed ? (p.again || '한 번 더 누르면 지워져요') : p.label}
    </button>`;
  };

  /* ---------- 말하기 ---------- */
  KK.useMic = function (onText) {
    var st = KK.useState({ on: false, partial: '' }), m = st[0], setM = st[1];
    var cb = KK.useRef(onText);
    cb.current = onText;
    var mine = KK.useRef(null);
    KK.useEffect(function () {
      return function () { if (mine.current && KK.mic.target === mine.current) KK.mic.stop(); };
    }, []);
    var start = function () {
      var target = {
        onPartial: function (t) { setM({ on: true, partial: t }); },
        onFinal: function (t) {
          cb.current(t);
          setM(function (s) { return { on: s.on, partial: '' }; });
        },
        onState: function (state) {
          if (state === 'idle') setM({ on: false, partial: '' });
          else setM(function (s) { return { on: true, partial: s.partial }; });
        }
      };
      mine.current = target;
      setM({ on: true, partial: '' });
      KK.mic.start(target);
    };
    var stop = function () { return KK.mic.stop(); };
    return {
      ok: KK.mic.ok(), on: m.on, partial: m.partial, start: start, stop: stop,
      toggle: function () { if (m.on) stop(); else start(); }
    };
  };
  KK.MicBtn = function (p) {
    var mic = p.mic;
    if (!mic.ok) return null;
    if (p.kind === 'big') {
      return html`<button type="button" class=${KK.cx('mic-big', { 'is-on': mic.on })} aria-pressed=${mic.on} onClick=${mic.toggle}>
        <span class="mic-disc"><${KK.Icon} name=${mic.on ? 'stop' : 'mic'} size="36" /></span>
        <span class="mic-word">${mic.on ? '듣고 있어요' : (p.label || '말하기')}</span>
      </button>`;
    }
    return html`<button type="button" class=${KK.cx('round', p.class, { 'is-rec': mic.on })} aria-pressed=${mic.on}
      aria-label=${mic.on ? '말하기 멈추기' : (p.label || '말하기')} onClick=${mic.toggle}>
      <${KK.Icon} name=${mic.on ? 'stop' : 'mic'} />
    </button>`;
  };

  /* ---------- 작품: 사진 비율에 맞춰 액자가 늘어난다 ---------- */
  KK.Art = function (p) {
    var w = p.work;
    var src = KK.media.src(w);
    var ar = (w && w.w && w.h) ? w.w / w.h : 4 / 3;
    ar = KK.clamp(ar, 0.45, 2.4);
    var open = src && p.onOpen ? p.onOpen : null;
    return html`<div class=${KK.cx('art', p.class)} style=${p.style || ''}>
      <div class=${'frame f-' + (p.frame || 'plain')} style=${'--ar:' + ar.toFixed(4)}>
        ${p.frame === 'hanok' && html`<svg class="scroll-string" viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden="true"><path d="M14 20L50 2L86 20" /></svg>`}
        ${src
          ? html`<img class=${KK.cx('pic-img', { 'is-open': open })} src=${src} alt=${p.alt || '작품 사진'} loading=${p.eager ? 'eager' : 'lazy'} draggable=${false} onClick=${open} />`
          : html`<div class="pic-img pic-empty">사진이 아직 없어요</div>`}
        ${open && html`<button type="button" class="zoom-btn" aria-label="크게 보기" onClick=${open}><${KK.Icon} name="zoom" size="24" /></button>`}
      </div>
    </div>`;
  };

  /* ---------- 미술관 이름표 ---------- */
  KK.Caption = function (p) {
    var w = p.work;
    return html`<div class=${KK.cx('cap', p.class)}>
      ${p.num && html`<p class="cap-num">${p.num}</p>`}
      <h2 class=${KK.cx('cap-title', { 'is-empty': !w.title })}>${w.title || '이름 없는 작품'}</h2>
      <p class="cap-artist">작가 ${KK.sel.artist(w)}</p>
      ${w.words && html`<p class="cap-words">${w.words}</p>`}
    </div>`;
  };

  /* ---------- 저장·연결 안내 ---------- */
  KK.Notice = function () {
    var S = KK.useStore();
    var text = '';
    if (!KK.inClaude) text = '시연용 화면이에요. 이 기기에만 저장되고, 도슨트는 정해 둔 질문을 해요.';
    else if (KK.caps.db === null) text = '로그인하지 않아서 저장이 안 돼요. 화면에서만 볼 수 있어요.';
    else if (S.readOnly) text = '이 계정으로는 볼 수만 있어요. 바꾼 것은 저장되지 않아요.';
    else if (S.slow && S.phase !== 'ready') text = '전시를 아직 불러오지 못했어요. 조금만 기다려 주세요.';
    else if (S.slow) text = '저장소와 이어지지 않았어요. 보이는 내용이 예전 것일 수 있어요.';
    if (!text) return null;
    return html`<p class="notice" role="status">${text}</p>`;
  };
})();
