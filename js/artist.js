/* 꼬마 큐레이터 미술관: 아이 페이지. 한 화면에 한 가지만 한다. */
(function () {
  'use strict';
  var KK = window.KK;
  if (!KK || KK.failed) return;
  var html = KK.html, useState = KK.useState, useEffect = KK.useEffect;

  function hasPhoto(w) { return !!(w && (w.imgId || w.img || w.demoPic)); }
  function resumeStep(w) {
    if (!hasPhoto(w)) return 'shoot';
    if (w.status === 'done') return 'label';
    var qa = w.qa || [];
    var open = qa.some(function (x) { return !x.done; });
    return (qa.length < 3 || open) ? 'talk' : 'label';
  }
  function joinWords(qa) {
    return (qa || []).map(function (x) { return (x.a || '').trim(); }).filter(Boolean).join(' ');
  }

  var STEPS = ['shoot', 'talk', 'label', 'done'];
  var MARKS = [['circle', '사진 찍기'], ['square', '이야기하기'], ['triangle', '이름 짓기'], ['star', '끝']];
  function StepMarks(p) {
    var at = STEPS.indexOf(p.step);
    return html`<ol class="marks" aria-label="순서">
      ${MARKS.map(function (m, i) {
        return html`<li key=${m[0]} class=${KK.cx('mark', { 'is-now': i === at })}>
          <${KK.Sym} sym=${m[0] + ':' + (i <= at ? 'blue' : 'mute')} size="26" /><span class="sr">${m[1]}</span>
        </li>`;
      })}
    </ol>`;
  }

  /* 예시 아이들 얼굴 그림(img/face-아이번호.svg)과 뒷배경 물감 색. 그림이 없는 아이는 원래 표시를 쓴다. */
  var FACES = {
    demo7: '#fbd9dc', demo8: '#ffe0cc', demo9: '#cfe9f8', demo1: '#fde9a8', demo2: '#cfe9f8',
    demo3: '#ffe0cc', demo4: '#e3dcff', demo5: '#fbd9dc', demo6: '#d7f0d7'
  };
  KK.FACES = FACES;   // 선생님 페이지에서도 같은 얼굴을 쓴다
  var BLOBS = ['58% 42% 55% 45% / 47% 58% 42% 53%', '42% 58% 38% 62% / 55% 40% 60% 45%',
    '62% 38% 46% 54% / 40% 52% 48% 60%', '50% 50% 42% 58% / 58% 46% 54% 42%'];
  function Face(p) {
    var bg = FACES[p.id];
    if (!bg) return html`<${KK.Sym} sym=${p.sym} size="76" />`;
    return html`<span class="who-face" style=${'--bg:' + bg + ';--blob:' + BLOBS[p.n % 4]}>
      <i aria-hidden="true"></i><img src=${'img/face-' + p.id + '.svg'} alt="" draggable=${false} />
    </span>`;
  }

  /* ---------- 1. 나 고르기 ---------- */
  function WhoStep(p) {
    var kids = KK.sel.kids();
    if (!kids.length) {
      return html`<div class="a-center">
        <h1 class="display a-title">아직 친구 이름이 없어요</h1>
        <p class="a-sub">선생님 페이지에서 이름을 먼저 넣어 주세요.</p>
        <button type="button" class="kid" onClick=${function () { location.hash = 'teacher'; }}>선생님 페이지로</button>
      </div>`;
    }
    return html`<div class="who">
      <h1 class="display a-title">누가 왔나요?</h1>
      <p class="a-sub">내 얼굴을 찾아 눌러요</p>
      <div class="who-grid">
        ${kids.map(function (c, i) {
          var st = KK.sel.status(c.id);
          return html`<button type="button" key=${c.id} class=${'who-card is-' + st} onClick=${function () { p.onPick(c.id); }}>
            <${Face} id=${c.id} sym=${c.sym} n=${i} />
            <span class="who-name">${c.name}</span>
            ${st === 'done' && html`<span class="who-badge"><${KK.Icon} name="check" size="18" /><span class="sr">다 했어요</span></span>`}
          </button>`;
        })}
      </div>
    </div>`;
  }

  /* ---------- 2. 작품 찍기 ---------- */
  function ShootStep(p) {
    var pk = useState(null), pick = pk[0], setPick = pk[1];
    var bs = useState(false), busy = bs[0], setBusy = bs[1];
    var er = useState(''), err = er[0], setErr = er[1];
    useEffect(function () {
      return function () { if (pick) URL.revokeObjectURL(pick.url); };
    }, [pick]);

    var onFile = function (e) {
      var f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!f) return;
      setErr('');
      setPick({ file: f, url: URL.createObjectURL(f) });
    };
    var use = function () {
      if (!pick || busy) return;
      setBusy(true);
      KK.media.keep(pick.file, p.child.id).then(function (img) {
        if (p.work) KK.act.patchWork(p.child.id, img, 0);
        else KK.act.startWork(p.child.id, img);
        p.onDone();
      }, function () {
        setBusy(false);
        setPick(null);
        setErr('사진을 읽지 못했어요. 다시 찍어 볼까요?');
      });
    };

    if (pick) {
      return html`<div class="shoot">
        <h1 class="display a-title">이 사진이 좋아요?</h1>
        <div class="shoot-preview"><img src=${pick.url} alt="방금 고른 사진" /></div>
        <div class="row-actions">
          <button type="button" class="kid green" disabled=${busy} onClick=${use}>
            <${KK.Icon} name="check" size="32" />${busy ? '올리는 중이에요' : '이 사진이 좋아요'}
          </button>
          <button type="button" class="kid" disabled=${busy} onClick=${function () { setPick(null); }}>다시 찍기</button>
        </div>
      </div>`;
    }
    return html`<div class="shoot">
      <h1 class="display a-title">작품을 찍어요</h1>
      <p class="a-sub">작품이 화면에 다 들어오게 찍어요</p>
      <div class="row-actions">
        <label class="kid blue" for="shoot-cam">
          <input class="sr" id="shoot-cam" type="file" accept="image/*" capture="environment" onChange=${onFile} />
          <${KK.Icon} name="camera" size="36" />사진 찍기
        </label>
        <label class="kid" for="shoot-pick">
          <input class="sr" id="shoot-pick" type="file" accept="image/*" onChange=${onFile} />
          <${KK.Icon} name="image" size="36" />사진 고르기
        </label>
      </div>
      ${err && html`<p class="warn">${err}</p>`}
      <p class="grown-note">선생님께: 작품만 찍어요. 아이 얼굴이나 이름표가 나오지 않게 해 주세요.</p>
    </div>`;
  }

  /* ---------- 3. AI 도슨트와 이야기 ---------- */
  function TalkStep(p) {
    var work = p.work;
    var qa = work.qa || [];
    var idx = -1;
    for (var i = 0; i < qa.length; i++) { if (!qa[i].done) { idx = i; break; } }
    var cur = idx >= 0 ? qa[idx] : null;
    var need = !cur && qa.length < 3;
    var allDone = !cur && qa.length >= 3;
    var ty = useState(!KK.mic.ok()), typing = ty[0], setTyping = ty[1];
    var cl = useState(false), closing = cl[0], setClosing = cl[1];

    // 다음 질문 받기
    useEffect(function () {
      if (!need) return;
      var alive = true;
      KK.ai.nextQuestion(work, qa).then(function (q) {
        if (!alive) return;
        var latest = (KK.S.works[work.id] || {}).qa || [];
        if (latest.length !== qa.length) return;
        KK.act.patchWork(work.id, { qa: latest.concat([{ q: q.text, a: '', done: false, ai: !!q.ai }]) }, 0);
      });
      return function () { alive = false; };
    }, [need, qa.length, work.id]);

    // 새 질문은 바로 읽어 준다
    useEffect(function () {
      if (cur && cur.q) KK.voice.say(cur.q, 'ask' + idx);
    }, [idx, cur ? cur.q : '']);

    useEffect(function () { if (allDone) p.onDone(); }, [allDone]);

    var setAnswer = function (text) {
      var w = KK.S.works[work.id];
      if (!w) return;
      var list = (w.qa || []).slice();
      if (!list[idx]) return;
      list[idx] = Object.assign({}, list[idx], { a: text });
      KK.act.patchWork(work.id, { qa: list });
    };
    var mic = KK.useMic(function (t) {
      var w = KK.S.works[work.id];
      var q = w && (w.qa || [])[idx];
      if (q) setAnswer(((q.a || '') + t).replace(/^\s+/, '').slice(0, 300));
    });
    var finish = function (skip) {
      if (!cur || closing) return;
      setClosing(true);
      KK.voice.stop();
      Promise.resolve(mic.on ? mic.stop() : null).then(function () {
        var w = KK.S.works[work.id];
        var list = ((w && w.qa) || []).slice();
        if (list[idx]) {
          list[idx] = Object.assign({}, list[idx], { a: skip ? '' : (list[idx].a || '').trim(), done: true });
          var patch = { qa: list };
          if (list.length >= 3 && list.every(function (x) { return x.done; })) patch.words = joinWords(list);
          KK.act.patchWork(work.id, patch, 0);
        }
        setClosing(false);
      });
    };

    var n = Math.min((cur ? idx : qa.length) + 1, 3);
    var answer = cur ? (cur.a || '') : '';
    var talking = KK.voice.key.indexOf('ask') === 0;
    var hint = mic.on ? '말해 보세요' : '여기에 내 말이 적혀요';

    return html`<div class="talk">
      <div class="talk-art"><${KK.Art} work=${work} eager=${true} /></div>
      <div class="talk-side">
        <div class="docent">
          <${KK.Docent} mood=${!cur ? 'think' : mic.on ? 'listen' : talking ? 'talk' : 'idle'} />
          <div class="bubble">
            <p class="bubble-tag">${cur && cur.ai === false ? '도슨트의 질문' : 'AI 도슨트의 질문'} ${n} / 3</p>
            <p class="bubble-q">${cur ? cur.q : '무엇을 물어볼까 생각하고 있어요'}</p>
            ${cur && html`<${KK.SayBtn} text=${cur.q} id=${'ask' + idx} label="질문 다시 듣기" class="bubble-say" />`}
          </div>
        </div>
        <div class=${KK.cx('answer', { 'is-live': mic.on })}>
          ${typing
            ? html`<textarea id="talk-answer" class="answer-input" rows="3" maxlength="300" aria-label="아이의 대답"
                placeholder="아이가 한 말을 그대로 적어 주세요" value=${answer} disabled=${!cur}
                onInput=${function (e) { setAnswer(e.target.value); }}></textarea>`
            : html`<p class=${KK.cx('answer-text', { 'is-empty': !answer && !mic.partial })}>
                ${answer}${mic.partial ? html`<span class="partial"> ${mic.partial}</span>` : null}${!answer && !mic.partial ? hint : null}
              </p>`}
        </div>
        <div class="row-actions">
          ${!typing && html`<${KK.MicBtn} mic=${mic} kind="big" />`}
          <button type="button" class="kid blue" disabled=${!cur || closing || (!answer.trim() && !mic.partial)}
            onClick=${function () { finish(false); }}>다 말했어요</button>
        </div>
        <div class="minor">
          ${KK.mic.ok() && html`<button type="button" class="link" onClick=${function () { mic.stop(); setTyping(!typing); }}>
            ${typing ? '말로 하기' : '글자로 쓰기'}</button>`}
          <button type="button" class="link" disabled=${!cur || closing} onClick=${function () { finish(true); }}>이 질문 넘어가기</button>
        </div>
      </div>
    </div>`;
  }

  /* ---------- 4. 이름표 ---------- */
  function LabelStep(p) {
    var work = p.work;
    var ed = useState(false), editing = ed[0], setEditing = ed[1];
    var mic = KK.useMic(function (t) {
      var w = KK.S.works[work.id];
      if (w) KK.act.patchWork(work.id, { title: ((w.title || '') + t).replace(/^\s+/, '').slice(0, 40) });
    });
    var words = work.words || '';
    return html`<div class="label-step">
      <div class="label-art"><${KK.Art} work=${work} eager=${true} /></div>
      <div class="label-side">
        <h1 class="display a-title">작품 이름을 지어요</h1>
        <div class="cap cap-edit">
          <div class="cap-title-row">
            <input id="label-title" class="cap-title-input" type="text" maxlength="40" placeholder="작품 이름" aria-label="작품 이름"
              value=${work.title || ''} onInput=${function (e) { KK.act.patchWork(work.id, { title: e.target.value }); }} />
            <${KK.MicBtn} mic=${mic} label="이름 말하기" />
          </div>
          ${mic.on && html`<p class="partial-line">${mic.partial || '듣고 있어요'}</p>`}
          <p class="cap-artist">작가 ${p.child.name}</p>
          ${editing
            ? html`<textarea id="label-words" class="cap-words-input" rows="4" maxlength="600" aria-label="작가의 말"
                value=${words} onInput=${function (e) { KK.act.patchWork(work.id, { words: e.target.value }); }}></textarea>`
            : html`<p class=${KK.cx('cap-words', { 'is-empty': !words })}>${words || '작가의 말이 아직 없어요'}</p>`}
          <div class="cap-tools">
            <${KK.SayBtn} text=${words} id="words" label="작가의 말 듣기" class="plain" />
            <button type="button" class="round plain" aria-label=${editing ? '고치기 끝내기' : '작가의 말 고치기'}
              onClick=${function () { setEditing(!editing); }}><${KK.Icon} name=${editing ? 'check' : 'pencil'} /></button>
          </div>
        </div>
        <button type="button" class="kid green wide" onClick=${p.onSubmit}><${KK.Icon} name="check" size="32" />다 했어요</button>
        <div class="minor">
          <button type="button" class="link" onClick=${p.onReshoot}>사진 다시 찍기</button>
          <button type="button" class="link" onClick=${p.onRetalk}>이야기 다시 하기</button>
        </div>
      </div>
    </div>`;
  }

  /* ---------- 5. 끝 ---------- */
  var BITS = [
    ['star:yellow', 6, 10, 90, -12], ['circle:pink', 80, 6, 120, 0], ['triangle:blue', 84, 60, 110, 18],
    ['flower:red', 3, 62, 130, 0], ['heart:pink', 40, 1, 70, 10], ['drop:sky', 90, 34, 80, -20],
    ['square:orange', 18, 84, 84, 14], ['moon:yellow', 64, 86, 96, -8], ['diamond:purple', 1, 36, 72, 6]
  ];
  function DoneStep(p) {
    useEffect(function () {
      KK.sfx.bell();
      var t = setTimeout(p.onNext, 15000);
      return function () { clearTimeout(t); };
    }, []);
    return html`<div class="finish">
      <div class="bits" aria-hidden="true">
        ${BITS.map(function (b, i) {
          var style = 'left:' + b[1] + '%;top:' + b[2] + '%;width:' + b[3] + 'px;--turn:' + b[4] + 'deg;--wait:' + (i * 60) + 'ms';
          return html`<span class="bit" key=${i} style=${style}><${KK.Sym} sym=${b[0]} size="100%" /></span>`;
        })}
      </div>
      <div class="finish-body">
        <${KK.Docent} mood="hello" class="finish-docent" />
        <h1 class="display finish-title">다 했어요!</h1>
        <p class="finish-sub">${p.child ? p.child.name + ' 작가의 작품을 ' : ''}선생님께 보냈어요</p>
        <button type="button" class="kid" onClick=${p.onNext}>다음 친구</button>
      </div>
    </div>`;
  }

  /* ---------- 아이 페이지 ---------- */
  KK.ArtistView = function () {
    var S = KK.useStore();
    var st = useState({ step: 'who', kid: '' }), ses = st[0], setSes = st[1];
    var child = S.children[ses.kid];
    var work = S.works[ses.kid];
    var go = function (step, kid) {
      KK.voice.stop();
      KK.mic.stop();
      setSes({ step: step, kid: kid === undefined ? ses.kid : kid });
    };

    var step = ses.step;
    if (step !== 'who' && step !== 'done' && !child) step = 'who';
    if ((step === 'talk' || step === 'label') && !hasPhoto(work)) step = 'shoot';

    var body;
    if (S.phase !== 'ready') {
      body = html`<div class="a-center"><p class="a-sub">미술관 문을 열고 있어요…</p></div>`;
    } else if (S.readOnly) {
      body = html`<div class="a-center"><h1 class="display a-title">지금은 볼 수만 있어요</h1>
        <p class="a-sub">선생님 계정으로 열어야 작품을 올릴 수 있어요.</p></div>`;
    } else if (step === 'who') {
      body = html`<${WhoStep} onPick=${function (id) { go(resumeStep(KK.S.works[id]), id); }} />`;
    } else if (step === 'shoot') {
      body = html`<${ShootStep} key=${ses.kid} child=${child} work=${work}
        onDone=${function () { go(resumeStep(KK.S.works[ses.kid])); }} />`;
    } else if (step === 'talk') {
      body = html`<${TalkStep} key=${ses.kid} child=${child} work=${work} onDone=${function () { go('label'); }} />`;
    } else if (step === 'label') {
      body = html`<${LabelStep} key=${ses.kid} child=${child} work=${work}
        onSubmit=${function () { KK.act.submitWork(work.id); go('done'); }}
        onReshoot=${function () { go('shoot'); }}
        onRetalk=${function () { KK.act.patchWork(work.id, { qa: [], words: '', status: 'draft' }, 0); go('talk'); }} />`;
    } else {
      body = html`<${DoneStep} child=${child} onNext=${function () { go('who', ''); }} />`;
    }

    var forceShoot = ses.step === 'shoot';
    return html`<main class=${'view artist step-' + step}>
      <header class="a-top">
        <button type="button" class="round" aria-label=${step === 'who' ? '처음 화면으로' : '이름 고르기로'}
          onClick=${function () { if (step === 'who') location.hash = ''; else go('who', ''); }}>
          <${KK.Icon} name="back" />
        </button>
        ${child && step !== 'who' && html`<span class="who-chip">${FACES[child.id]
          ? html`<img class="chip-face" src=${'img/face-' + child.id + '.svg'} alt="" draggable=${false} />`
          : html`<${KK.Sym} sym=${child.sym} size="34" />`}${child.name}</span>`}
        ${step !== 'who' && html`<${StepMarks} step=${step} />`}
        ${forceShoot && hasPhoto(work) && html`<button type="button" class="btn small quiet" onClick=${function () { go(resumeStep(work)); }}>그대로 둘래요</button>`}
      </header>
      <section class="a-body">${body}</section>
    </main>`;
  };
})();
