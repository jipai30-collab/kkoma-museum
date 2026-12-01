/* 꼬마 큐레이터 미술관: 전시 화면. 불을 켜고, 작품을 한 점씩 본다. */
(function () {
  'use strict';
  var KK = window.KK;
  if (!KK || KK.failed) return;
  var html = KK.html, useState = KK.useState, useEffect = KK.useEffect, useRef = KK.useRef;

  // 장면: 그림을 화면에 가득 채운다. 자리(g)는 KK.stage가 계산한다.
  function Scene(p) {
    var sc = p.scene, g = p.g;
    var style = 'background-color:' + sc.bg + ';';
    if (g) {
      style += 'background-image:url(' + sc.src + ');background-size:' + g.iw.toFixed(1) + 'px ' + g.ih.toFixed(1) +
        'px;background-position:' + g.ox.toFixed(1) + 'px ' + g.oy.toFixed(1) + 'px;';
    }
    return html`<div class=${'scene style-' + p.style} style=${style}>
      <span class="tint" aria-hidden="true"></span>
      ${p.children}
    </div>`;
  }

  // 전시 띠의 크기를 잰다
  function useBox(ref, dep) {
    var st = useState({ w: 0, h: 0 }), box = st[0], setBox = st[1];
    useEffect(function () {
      var el = ref.current;
      if (!el) return;
      var read = function () {
        var w = el.clientWidth, h = el.clientHeight;
        setBox(function (b) { return (b.w === w && b.h === h) ? b : { w: w, h: h }; });
      };
      read();
      if (window.ResizeObserver) {
        var ro = new ResizeObserver(read);
        ro.observe(el);
        return function () { ro.disconnect(); };
      }
      window.addEventListener('resize', read);
      return function () { window.removeEventListener('resize', read); };
    }, [dep]);
    return box;
  }

  /* ---------- 크게 보기: 주변이 어두워지고, 위의 전등이 켜지며 빛줄기가 작품에 내려온다 ----------
     전등은 화면 위 가운데에 달고, 빛줄기는 전구에서 작품 윗변까지 늘린다. 자리는 화면 크기(box)로 계산한다. */
  function Zoom(p) {
    var w = p.work, src = KK.media.src(w);
    var ar = KK.clamp((w.w && w.h) ? w.w / w.h : 4 / 3, 0.45, 2.4);
    useEffect(function () {
      var t = setTimeout(function () { KK.sfx.click(); }, KK.calm() ? 0 : 240);
      return function () { clearTimeout(t); };
    }, []);
    var W = p.box.w || 1, H = p.box.h || 1;
    var px = function (n) { return Math.round(n) + 'px'; };
    var lampW = KK.clamp(Math.min(H * 0.153, W * 0.3), 84, 240), lampH = lampW * 0.75;   // 전등 그림은 4:3
    var bulb = lampH * 0.76;                                                            // 전구 가운데 높이
    var mat = Math.round(KK.clamp(Math.min(W, H) * 0.022, 10, 26));                     // 흰 여백
    var top = Math.max(H * 0.2, lampH + H * 0.05), bottom = H - Math.max(78, H * 0.105);
    var side = Math.max(14, W * 0.03);
    var pw = Math.max(40, Math.min(W - 2 * side - 2 * mat, (bottom - top - 2 * mat) * ar)), ph = pw / ar;
    var ow = pw + 2 * mat, oh = ph + 2 * mat;
    var ax = (W - ow) / 2, ay = top + (bottom - top - oh) / 2;
    var lampStyle = 'width:' + px(lampW);
    var beamStyle = 'left:' + px(ax - ow * 0.02) + ';top:' + px(bulb) + ';width:' + px(ow * 1.04) + ';height:' + px(Math.max(24, ay - bulb + oh * 0.05));
    var picStyle = 'left:' + px(ax) + ';top:' + px(ay) + ';width:' + px(pw) + ';height:' + px(ph) + ';border-width:' + mat + 'px';
    return html`<div class="zoom-back" role="dialog" aria-modal="true" aria-label="작품 크게 보기" onClick=${p.onClose}>
      <img class="zoom-beam" src="img/light-beam.png" alt="" style=${beamStyle} draggable=${false} />
      <img class="zoom-lamp" src="img/light-lamp-off.png" alt="" style=${lampStyle} draggable=${false} />
      <img class="zoom-lamp is-on" src="img/light-lamp.png" alt="" style=${lampStyle} draggable=${false} />
      <figure class="zoom-fig">
        <span class="zoom-pic" style=${picStyle}>
          ${src && html`<img class="zoom-img" src=${src} alt=${(w.title || '작품') + ', 작가 ' + KK.sel.artist(w)} draggable=${false} />`}
          <span class="zoom-shine" aria-hidden="true"></span>
        </span>
        <figcaption class="zoom-cap" style=${'top:' + px(ay + oh + 16)}><strong>${w.title || '이름 없는 작품'}</strong><span>작가 ${KK.sel.artist(w)}</span></figcaption>
      </figure>
      <button type="button" class="round zoom-close" aria-label="작게 보기" onClick=${p.onClose}><${KK.Icon} name="x" /></button>
    </div>`;
  }

  /* ---------- 불 켜기 ---------- */
  function Lights(p) {
    var st = useState(false), opening = st[0], setOpening = st[1];
    var open = function () {
      if (opening) return;
      setOpening(true);
      KK.sfx.click();
      setTimeout(p.onLit, 2700);
    };
    return html`<div class=${KK.cx('lights', { 'is-opening': opening })}>
      <img class="lights-beam" src="img/light-beam.png" alt="" draggable=${false} />
      <img class="lights-lamp" src="img/light-lamp-off.png" alt="" draggable=${false} />
      <img class="lights-lamp is-on" src="img/light-lamp.png" alt="" draggable=${false} />
      <button type="button" class="lights-btn" onClick=${open}>
        <${KK.Icon} name="bulb" size="44" /><span>불 켜기</span>
      </button>
      <p class="lights-hint">불을 켜 볼까요?</p>
    </div>`;
  }

  /* ---------- 궁금해요 ---------- */
  function AskItem(p) {
    var q = p.q;
    var op = useState(false), open = op[0], setOpen = op[1];
    var mic = KK.useMic(function (t) {
      var cur = KK.S.questions[q.id];
      if (cur) KK.act.answer(q.id, ((cur.answer || '') + t).replace(/^\s+/, ''));
    });
    return html`<li class="ask-item">
      <div class="ask-q">
        <p>${q.text}</p>
        <${KK.SayBtn} text=${q.text} id=${'q' + q.id} label="질문 듣기" class="plain" />
      </div>
      ${(q.answer || open)
        ? html`<div class="ask-a">
            <p class="ask-a-tag">작가의 대답</p>
            ${open
              ? html`<div class="ask-row">
                  <input type="text" id=${'ans-' + q.id} maxlength="300" aria-label="작가의 대답" placeholder="작가가 한 말을 그대로 적어요"
                    value=${q.answer || ''} onInput=${function (e) { KK.act.answer(q.id, e.target.value); }} />
                  <${KK.MicBtn} mic=${mic} label="대답 말하기" />
                  <button type="button" class="round plain" aria-label="대답 다 했어요" onClick=${function () { mic.stop(); setOpen(false); }}><${KK.Icon} name="check" /></button>
                </div>`
              : html`<div class="ask-q">
                  <p>${q.answer}</p>
                  <${KK.SayBtn} text=${q.answer} id=${'a' + q.id} label="대답 듣기" class="plain" />
                </div>`}
            ${mic.on && html`<p class="partial-line">${mic.partial || '듣고 있어요'}</p>`}
          </div>`
        : html`<button type="button" class="btn small" onClick=${function () { setOpen(true); }}>작가가 대답하기</button>`}
    </li>`;
  }

  function AskSheet(p) {
    var w = p.work;
    var tx = useState(''), text = tx[0], setText = tx[1];
    var mic = KK.useMic(function (t) { setText(function (v) { return (v + t).replace(/^\s+/, '').slice(0, 200); }); });
    var list = KK.sel.asks(w.id);
    var send = function (e) {
      if (e) e.preventDefault();
      var v = text.trim();
      if (!v) return;
      mic.stop();
      KK.act.ask(w.id, v);
      KK.sfx.bell();
      setText('');
    };
    return html`<div class="sheet-back" onClick=${function (e) { if (e.target === e.currentTarget) p.onClose(); }}>
      <aside class="sheet" role="dialog" aria-modal="true" aria-label="궁금해요">
        <header class="sheet-head">
          <h2 class="display sheet-title">궁금해요</h2>
          <button type="button" class="round plain push" aria-label="닫기" onClick=${p.onClose}><${KK.Icon} name="x" /></button>
        </header>
        <p class="sheet-sub">${w.title || '이름 없는 작품'}, 작가 ${KK.sel.artist(w)}</p>
        <ul class="ask-list">
          ${list.map(function (q) { return html`<${AskItem} key=${q.id} q=${q} />`; })}
        </ul>
        ${!list.length && html`<p class="empty">아직 질문이 없어요. 작가에게 궁금한 것을 물어봐요.</p>`}
        <form class="ask-form" onSubmit=${send}>
          <input id="ask-new" type="text" maxlength="200" aria-label="작가에게 물어볼 말" placeholder="예: 이 사과는 왜 파란색이야?"
            value=${text} onInput=${function (e) { setText(e.target.value); }} />
          <${KK.MicBtn} mic=${mic} label="질문 말하기" />
          <button type="submit" class="btn primary" disabled=${!text.trim()}>남기기</button>
        </form>
        ${mic.on && html`<p class="partial-line">${mic.partial || '듣고 있어요'}</p>`}
      </aside>
    </div>`;
  }

  /* ---------- 전시 화면 ---------- */
  KK.ShowView = function () {
    var S = KK.useStore();
    // 지난 전시를 다시 볼 때는 보관한 내용으로 보여 준다 (좋아요·궁금해요는 지금 전시에만)
    var arc = S.viewing && S.archives[S.viewing] ? S.archives[S.viewing] : null;
    var ex = arc ? Object.assign({}, S.exhibit, { title: arc.title, team: arc.team, greeting: arc.greeting, style: arc.style, light: arc.light }) : S.exhibit;
    var list = arc ? KK.sel.archiveList(arc.id) : KK.sel.showList();
    var total = list.length + 2;              // 제목 벽, 작품들, 모든 작품
    var deck = useRef(null);
    var ix = useState(0), i = ix[0], setI = ix[1];
    var lt = useState(false), lit = lt[0], setLit = lt[1];
    var sh = useState(''), sheet = sh[0], setSheet = sh[1];
    var pp = useState(''), pop = pp[0], setPop = pp[1];
    var zm = useState(''), zoom = zm[0], setZoom = zm[1];
    var box = useBox(deck, S.phase);
    // 전시 화면을 나가면 다시 지금 전시를 보여 준다
    useEffect(function () { return function () { if (KK.S.viewing) KK.S.viewing = ''; }; }, []);

    var go = function (n) {
      n = KK.clamp(n, 0, total - 1);
      var el = deck.current && deck.current.children[n];
      if (el) el.scrollIntoView({ behavior: KK.calm() ? 'auto' : 'smooth', inline: 'center', block: 'nearest' });
    };

    useEffect(function () {
      var el = deck.current;
      if (!el) return;
      var raf = 0;
      var on = function () {
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(function () {
          if (el.clientWidth) setI(Math.round(el.scrollLeft / el.clientWidth));
        });
      };
      el.addEventListener('scroll', on, { passive: true });
      return function () { el.removeEventListener('scroll', on); cancelAnimationFrame(raf); };
    }, [S.phase]);

    useEffect(function () { KK.voice.stop(); setZoom(''); }, [i]);

    useEffect(function () {
      var on = function (e) {
        if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
        if (zoom) {
          if (e.key === 'Escape') { e.preventDefault(); setZoom(''); }
          return;
        }
        if (sheet) {
          if (e.key === 'Escape') { e.preventDefault(); setSheet(''); }
          return;
        }
        if (!lit) return;
        if (e.key === 'ArrowRight') go(i + 1);
        else if (e.key === 'ArrowLeft') go(i - 1);
      };
      window.addEventListener('keydown', on);
      return function () { window.removeEventListener('keydown', on); };
    }, [i, sheet, lit, total, zoom]);

    if (S.phase !== 'ready') {
      return html`<main class="view show is-dark"><p class="boot on-dark">미술관 문을 열고 있어요…</p></main>`;
    }

    var cur = i >= 1 && i <= list.length ? list[i - 1] : null;
    var counts = cur && !arc ? KK.sel.counts(cur.id) : null;
    var react = function (kind) {
      if (!cur || arc) return;
      KK.act.react(cur.id, kind);
      KK.sfx.bell();
      setPop(kind);
      setTimeout(function () { setPop(''); }, 500);
    };
    var onLit = function () {
      setLit(true);
      var hello = [ex.title, ex.greeting].filter(Boolean).join('. ');
      if (hello) setTimeout(function () { KK.voice.say(hello, 'greet'); }, 300);
    };
    var sheetWork = sheet && !arc ? S.works[sheet] : null;
    var zoomWork = zoom ? (list.filter(function (w) { return w.id === zoom; })[0] || null) : null;

    // 장면 그림 위에서 작품을 걸 자리. 벽이 넓으면 이름표를 옆에, 좁으면 아래에 둔다.
    var sc = KK.sceneOf(ex.style);
    var g = box.w ? KK.stage(box.w, box.h, sc, { top: 64, bottom: box.w <= 520 ? 118 : 140 }) : null;
    var stack = g ? !(g.w >= 620 && g.w / g.h >= 1.55) : false;
    var px = function (n) { return Math.round(n) + 'px'; };
    var rect = g ? 'left:' + px(g.l) + ';top:' + px(g.t) + ';width:' + px(g.w) + ';height:' + px(g.h) : '';
    var tall = g ? 'left:' + px(g.l) + ';top:' + px(g.t) + ';width:' + px(g.w) + ';height:' + px(g.h + g.below) : '';
    var under = g ? 'top:' + px(g.t + g.h + 14) : '';
    var navTop = g && !stack ? 'top:' + px(g.t + g.h / 2 - 32) : '';
    // 세로로 쌓을 때 작품이 차지할 높이: 벽 높이를 넘지 않고, 사진 비율만큼만
    var slotOf = function (w) {
      var ar = KK.clamp((w.w && w.h) ? w.w / w.h : 4 / 3, 0.45, 2.4);
      return 'flex-basis:' + px(Math.min(g.h, g.w / ar + 72));
    };
    // 모든 작품: 벽에 다 들어가는 가장 큰 크기를 고른다
    var tw = 140;
    if (g && list.length) {
      var best = 0;
      for (var rows = 1; rows <= 6; rows++) {
        var cols = Math.ceil(list.length / rows);
        var cand = Math.min((g.w - 16 - 16 * (cols - 1)) / cols, ((g.h - 64 - 14 * (rows - 1)) / rows - 28) * 4 / 3);
        if (cand > best) best = cand;
      }
      tw = Math.floor(KK.clamp(best, 92, 360));
    }

    return html`<main class=${KK.cx('view', 'show', 'light-' + ex.light, lit ? 'is-lit' : 'is-dark', stack ? 'is-stack' : 'is-side', { 'is-zoom': !!zoomWork })}>
      <div class="deck" ref=${deck}>
        <section class="slide" aria-label="전시 제목">
          <${Scene} style=${ex.style} scene=${sc} g=${g}>
            ${g && html`<div class="wall-text" style=${rect}>
              ${arc && html`<p class="wall-past">지난 전시 · ${KK.dayWord(arc.savedAt)}</p>`}
              <h1 class="display wall-title">${ex.title || '우리 반 미술관'}</h1>
              ${ex.team && html`<p class="wall-team">${ex.team}</p>`}
              ${ex.greeting && html`<p class="wall-greet">${ex.greeting}</p>`}
            </div>`}
            ${g && lit && html`<div class="wall-go" style=${under}>
              ${list.length
                ? html`<button type="button" class="kid blue" onClick=${function () { go(1); }}>작품 보러 가기<${KK.Icon} name="next" size="30" /></button>`
                : html`<p class="wall-empty">아직 걸린 작품이 없어요. 작품 올리기에서 작품을 올리고 다 했어요를 눌러요.</p>`}
            </div>`}
          <//>
        </section>
        ${list.map(function (w, n) {
          return html`<section class="slide" key=${w.id} aria-label=${(n + 1) + '번째 작품'}>
            <${Scene} style=${ex.style} scene=${sc} g=${g}>
              ${g && html`<div class=${KK.cx('hang', stack ? 'is-stack' : 'is-side', { 'is-top': sc.top })} style=${stack ? tall : rect}>
                <${KK.Art} work=${w} frame=${ex.style} eager=${Math.abs(n + 1 - i) <= 1} style=${stack ? slotOf(w) : ''}
                  alt=${(w.title || '작품') + ', 작가 ' + KK.sel.artist(w)} onOpen=${function () { KK.voice.stop(); setZoom(w.id); }} />
                <${KK.Caption} work=${w} num=${(n + 1) + ' / ' + list.length} />
              </div>`}
            <//>
          </section>`;
        })}
        <section class="slide" aria-label="모든 작품">
          <${Scene} style=${ex.style} scene=${sc} g=${g}>
            ${g && html`<div class="wall-all" style=${rect}>
              <h2 class="display wall-all-title">${list.length ? '모든 작품' : '아직 걸린 작품이 없어요'}</h2>
              <div class="wall-grid"><div class="wall-list" style=${'--tw:' + tw + 'px'}>
                ${list.map(function (w, n) {
                  var src = KK.media.src(w);
                  return html`<button type="button" key=${w.id} class="wall-item" onClick=${function () { go(n + 1); }}>
                    <span class="wall-thumb">${src && html`<img src=${src} alt="" loading="lazy" />`}</span>
                    <span class="wall-name">${n + 1}. ${w.title || '이름 없는 작품'}</span>
                  </button>`;
                })}
              </div></div>
            </div>`}
          <//>
        </section>
      </div>

      <div class="show-top">
        <button type="button" class="pill" onClick=${function () { S.viewing = ''; location.hash = arc ? 'teacher' : ''; }}><${KK.Icon} name="door" size="20" />나가기</button>
        <div class="show-right">
          ${lit && list.length > 0 && i !== total - 1 && html`<button type="button" class="pill" onClick=${function () { go(total - 1); }}>
            <${KK.Icon} name="grid" size="20" />모든 작품</button>`}
        </div>
      </div>

      ${lit && html`<button type="button" class="nav prev" aria-label="앞 작품" style=${navTop} disabled=${i <= 0} onClick=${function () { go(i - 1); }}><${KK.Icon} name="back" size="32" /></button>`}
      ${lit && html`<button type="button" class="nav next" aria-label="다음 작품" style=${navTop} disabled=${i >= total - 1} onClick=${function () { go(i + 1); }}><${KK.Icon} name="next" size="32" /></button>`}

      ${lit && cur && html`<div class="dock">
        <${KK.SayBtn} kind="pic" class="main" text=${[cur.title, '작가 ' + KK.sel.artist(cur), cur.words].filter(Boolean).join('. ')} id=${'cap' + cur.id} label="작가의 말" />
        ${!arc && html`<button type="button" class=${KK.cx('pic', { 'is-pop': pop === 'heart' })} onClick=${function () { react('heart'); }}>
          <span class="pic-disc"><${KK.Icon} name="heart" size="30" /><span class="pic-count">${counts.heart}</span></span>
          <span class="pic-word">좋아요</span>
        </button>
        <button type="button" class=${KK.cx('pic', { 'is-pop': pop === 'wow' })} onClick=${function () { react('wow'); }}>
          <span class="pic-disc"><${KK.Icon} name="wow" size="30" /><span class="pic-count">${counts.wow}</span></span>
          <span class="pic-word">놀라워요</span>
        </button>
        <button type="button" class="pic" onClick=${function () { KK.voice.stop(); setSheet(cur.id); }}>
          <span class="pic-disc"><${KK.Icon} name="ask" size="30" /><span class="pic-count">${counts.ask}</span></span>
          <span class="pic-word">궁금해요</span>
        </button>`}
      </div>`}

      ${!lit && html`<${Lights} onLit=${onLit} />`}
      ${zoomWork && html`<span class="zoom-dim" aria-hidden="true"></span>`}
      ${zoomWork && html`<${Zoom} work=${zoomWork} box=${box} onClose=${function () { setZoom(''); }} />`}
      ${sheetWork && html`<${AskSheet} work=${sheetWork} onClose=${function () { KK.voice.stop(); setSheet(''); }} />`}
    </main>`;
  };
})();
