/* 꼬마 큐레이터 미술관: 첫 화면과 화면 바꾸기 */
(function () {
  'use strict';
  var KK = window.KK;
  if (!KK || KK.failed) return;
  var html = KK.html;

  // 주소 끝의 이름으로 화면을 나눈다: #artist 아이, #teacher 선생님, #show 전시
  var VIEWS = ['artist', 'teacher', 'show'];
  function route() {
    var h = String(location.hash || '').replace(/^#/, '');
    return VIEWS.indexOf(h) >= 0 ? h : 'start';
  }

  /* 첫 화면에 작게 뜨는 도슨트 인사. 한 번 닫으면 이 창을 닫을 때까지 다시 뜨지 않는다. */
  var HELLO = '꼬마 큐레이터 친구들, 안녕! 우리 함께 작품을 전시해 볼까?';
  var helloSeen = false;   // 페이지를 열 때마다 한 번 뜬다
  function seenHello() { return helloSeen; }
  function HelloPop() {
    KK.useStore();
    var st = KK.useState(!seenHello()), open = st[0], setOpen = st[1];
    if (!open) return null;
    var close = function () {
      KK.voice.stop();
      helloSeen = true;
      setOpen(false);
    };
    var talking = KK.voice.key === 'hello';
    return html`<div class="hello-back" onClick=${function (e) { if (e.target === e.currentTarget) close(); }}>
      <div class="hello-pop" role="dialog" aria-modal="true" aria-label="도슨트 인사">
        <span class="docent-bob"><${KK.Docent} mood=${talking ? 'talk' : 'idle'} /></span>
        <p class="hello-say">${HELLO}</p>
        <div class="hello-btns">
          <${KK.SayBtn} text=${HELLO} id="hello" label="듣기" />
          <button type="button" class="kid blue" onClick=${close}>좋아!</button>
        </div>
        <button type="button" class="round plain hello-close" aria-label="닫기" onClick=${close}><${KK.Icon} name="x" size="22" /></button>
      </div>
    </div>`;
  }

  function StartView() {
    var S = KK.useStore();
    var ex = S.exhibit;
    var ready = S.phase === 'ready';
    var t = KK.sel.tally();
    var hung = KK.sel.showList().length;
    var kids = t.none + t.draft + t.done;
    var line = !ready ? '미술관 문을 열고 있어요…'
      : !kids ? '선생님 페이지에서 아이 이름을 먼저 넣어 주세요.'
      : hung ? '작품 ' + hung + '점이 걸려 있어요.' : '아직 걸린 작품이 없어요.';
    return html`<main class="view start">
      <span class="paper p1" aria-hidden="true"></span>
      <span class="paper p2" aria-hidden="true"></span>
      <span class="paper p3" aria-hidden="true"></span>
      <header class="start-head">
        <img class="start-cover" src="img/cover.png" alt="" draggable=${false} />
        <h1 class="display start-title" aria-label="꼬마 큐레이터 미술관">
          <span class="st-small" aria-hidden="true">꼬마 큐레이터</span>
          <span class="st-big" aria-hidden="true"><span class="st-c c1">미</span><span class="st-c c2">술</span><span class="st-c c3">관</span></span>
        </h1>
        ${ready && kids && ex.title
          ? html`<div class="ticket" role="status">
              <span class="ticket-tag">지금 전시 중</span>
              <strong class="display ticket-title">${ex.title}</strong>
              <span class="ticket-count"><${KK.Icon} name="image" size="22" />${hung ? '작품 ' + hung + '점' : '아직 걸린 작품이 없어요'}</span>
            </div>`
          : html`<p class="start-line" role="status">${line}</p>`}
      </header>
      <nav class="doors" aria-label="어디로 갈까요">
        <button type="button" class="door to-artist" onClick=${function () { location.hash = 'artist'; }}>
          <span class="door-ico door-pic"><${KK.Icon} name="camera" size="34" /></span>
          <span class="door-text"><span class="door-title">작품 올리기</span><span class="door-sub">내 작품을 찍고 이야기해요</span></span>
        </button>
        <button type="button" class="door to-show" onClick=${function () { location.hash = 'show'; }}>
          <span class="door-ico door-pic"><${KK.Icon} name="bulb" size="34" /></span>
          <span class="door-text"><span class="door-title">전시 보기</span><span class="door-sub">불을 켜고 우리 반 미술관에 들어가요</span></span>
        </button>
        <button type="button" class="door to-teacher" onClick=${function () { location.hash = 'teacher'; }}>
          <span class="door-ico"><${KK.Icon} name="lock" size="36" /></span>
          <span class="door-text"><span class="door-title">선생님</span><span class="door-sub">명단, 확인, 발표 준비</span></span>
        </button>
      </nav>
      ${ready && html`<${HelloPop} />`}
    </main>`;
  }

  function App() {
    KK.useStore();
    var r = KK.useState(route()), view = r[0], setView = r[1];
    KK.useEffect(function () {
      var on = function () {
        KK.voice.stop();
        KK.mic.stop();
        setView(route());
      };
      window.addEventListener('hashchange', on);
      return function () { window.removeEventListener('hashchange', on); };
    }, []);
    var View = view === 'artist' ? KK.ArtistView : view === 'teacher' ? KK.TeacherView : view === 'show' ? KK.ShowView : StartView;
    return html`<div class="app">
      <${View} key=${view} />
      <${KK.Notice} />
      <${KK.Toasts} />
    </div>`;
  }

  var root = document.getElementById('app');
  root.textContent = '';
  KK.render(html`<${App} />`, root);
  KK.loadCaps();
})();
