/* 꼬마 큐레이터 미술관: 공통 도구, 그림 단추, 아이 표시 */
(function () {
  'use strict';
  var KK = (window.KK = {});
  var P = window.preact, HK = window.preactHooks, HTM = window.htm;

  if (!P || !HK || !HTM) {
    KK.failed = true;
    var root = document.getElementById('app');
    if (root) {
      root.textContent = '';
      var p = document.createElement('p');
      p.className = 'boot';
      p.textContent = '화면을 불러오지 못했어요. 인터넷 연결을 확인하고 다시 열어 주세요.';
      root.appendChild(p);
    }
    return;
  }

  var html = (KK.html = HTM.bind(P.h));
  KK.render = P.render;
  KK.useState = HK.useState;
  KK.useEffect = HK.useEffect;
  KK.useRef = HK.useRef;

  /* ---------- 작은 도구 ---------- */
  KK.uid = function (p) {
    return (p || 'x') + Date.now().toString(36).slice(-5) + Math.random().toString(36).slice(2, 7);
  };
  KK.cx = function () {
    var out = [];
    for (var i = 0; i < arguments.length; i++) {
      var a = arguments[i];
      if (!a) continue;
      if (typeof a === 'string') out.push(a);
      else for (var k in a) if (a[k]) out.push(k);
    }
    return out.join(' ');
  };
  KK.clamp = function (n, a, b) { return Math.max(a, Math.min(b, n)); };
  KK.calm = function () {
    try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
  };

  /* ---------- 다시 그리기 알림 ---------- */
  var subs = [], queued = false;
  KK.sub = function (fn) {
    subs.push(fn);
    return function () { var i = subs.indexOf(fn); if (i >= 0) subs.splice(i, 1); };
  };
  KK.ver = 0;
  KK.emit = function () {
    KK.ver++;
    if (queued) return;
    queued = true;
    Promise.resolve().then(function () {
      queued = false;
      subs.slice().forEach(function (fn) { try { fn(); } catch (e) { console.error(e); } });
    });
  };
  KK.useStore = function () {
    var set = KK.useState(0)[1];
    var seen = KK.ver;
    KK.useEffect(function () {
      var bump = function () { set(function (n) { return n + 1; }); };
      var off = KK.sub(bump);
      if (KK.ver !== seen) bump();     // 그리는 사이에 바뀐 것이 있으면 한 번 더 그린다
      return off;
    }, []);
    return KK.S;
  };

  /* ---------- Claude가 주는 기능 ---------- */
  var CAP_NAMES = ['db', 'user', 'assets', 'sample', 'tts', 'dictation'];
  KK.caps = {};
  KK.inClaude = !!(window.claude && typeof window.claude.use === 'function');
  KK.loadCaps = function () {
    return Promise.all(CAP_NAMES.map(function (name) {
      var asked = KK.inClaude
        ? Promise.resolve().then(function () { return window.claude.use(name); })
        : Promise.resolve(null);
      return asked
        .then(function (ns) { KK.caps[name] = ns || null; }, function () { KK.caps[name] = null; })
        .then(function () {
          if (KK.onCap) { try { KK.onCap(name); } catch (e) { console.error(e); } }
          KK.emit();
        });
    }));
  };

  /* ---------- 미술관과 조명 ---------- */
  KK.STYLES = [
    { id: 'modern', name: '현대 미술관', desc: '물감이 흐르는 흰 벽에 액자로 걸어요' },
    { id: 'palace', name: '궁전 미술관', desc: '깃발이 걸린 동화 속 성이에요' },
    { id: 'forest', name: '숲속 미술관', desc: '나무 사이 빨랫줄에 집게로 걸어요' },
    { id: 'hanok', name: '한옥 갤러리', desc: '기와 아래 마루에서 족자로 걸어요' }
  ];

  /* 장면 그림. wall은 작품을 걸 수 있는 뒷벽 자리: [왼쪽, 위, 오른쪽, 아래], 그림 크기에 대한 %.
     그림을 바꾸면 이 숫자만 다시 재면 된다. top은 위쪽 줄에 매달아 거는 장면. */
  KK.SCENES = {
    modern: { src: 'img/scene-modern.png', w: 1536, h: 1024, wall: [15.6, 18.6, 84.4, 74.7], bg: '#ffffff' },
    palace: { src: 'img/scene-palace.png', w: 1536, h: 1024, wall: [14.6, 20.5, 85.4, 63.0], bg: '#fdf4da' },
    forest: { src: 'img/scene-forest.png', w: 1536, h: 1024, wall: [13.0, 26.5, 87.0, 71.3], bg: '#e1f2fb', top: true },
    hanok: { src: 'img/scene-hanok.png', w: 1536, h: 1024, wall: [17.0, 22.5, 83.0, 69.8], bg: '#fffbee' }
  };
  KK.sceneOf = function (id) { return KK.SCENES[id] || KK.SCENES.modern; };

  /* 화면 크기에 맞춰 장면 그림을 가득 채우고, 뒷벽 자리가 화면 어디에 오는지 px로 돌려준다.
     pad.top, pad.bottom은 위 단추와 아래 단추가 차지하는 높이. */
  KK.stage = function (W, H, sc, pad) {
    var s = Math.max(W / sc.w, H / sc.h);
    var iw = sc.w * s, ih = sc.h * s;
    var ox = (W - iw) / 2;
    var top = pad.top, bottom = H - pad.bottom;
    var mid = (sc.wall[1] + sc.wall[3]) / 200 * ih;
    var oy = KK.clamp((top + bottom) / 2 - mid, H - ih, 0);
    var side = Math.max(16, W * 0.03);
    var l = Math.max(ox + sc.wall[0] / 100 * iw, side), r = Math.min(ox + sc.wall[2] / 100 * iw, W - side);
    var t = Math.max(oy + sc.wall[1] / 100 * ih, top), b = Math.min(oy + sc.wall[3] / 100 * ih, bottom);
    return { iw: iw, ih: ih, ox: ox, oy: oy, l: l, t: t, w: Math.max(0, r - l), h: Math.max(0, b - t), below: Math.max(0, bottom - b) };
  };
  KK.LIGHTS = [
    { id: 'bright', name: '환하게' },
    { id: 'warm', name: '따뜻하게' }
  ];
  KK.STATUS_WORD = { none: '아직', draft: '하는 중', done: '다 했어요' };

  /* ---------- 그림 단추 (선 그림) ---------- */
  var ICONS = {
    back: function () { return html`<path d="M15 5l-7 7 7 7" />`; },
    next: function () { return html`<path d="M9 5l7 7-7 7" />`; },
    up: function () { return html`<path d="M5 15l7-7 7 7" />`; },
    down: function () { return html`<path d="M5 9l7 7 7-7" />`; },
    x: function () { return html`<path d="M6 6l12 12M18 6L6 18" />`; },
    check: function () { return html`<path d="M5 12.5l4.5 4.5L19 7.5" />`; },
    plus: function () { return html`<path d="M12 5v14M5 12h14" />`; },
    camera: function () {
      return html`<path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2.2l1.4-2h5.8l1.4 2h2.2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z" /><circle cx="12" cy="13" r="3.5" />`;
    },
    image: function () {
      return html`<rect x="4" y="5" width="16" height="14" rx="2" /><path d="M4 16l4.5-4.5 3.5 3.5 3-3 5 5" /><circle cx="9" cy="9.5" r="1.3" />`;
    },
    mic: function () {
      return html`<rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" />`;
    },
    speaker: function () {
      return html`<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" /><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" />`;
    },
    stop: function () { return html`<rect x="7" y="7" width="10" height="10" rx="1.5" />`; },
    trash: function () {
      return html`<path d="M5 7h14M10 7V5h4v2M7 7l.8 12h8.4L17 7M10 10.5v5.5M14 10.5v5.5" />`;
    },
    pencil: function () {
      return html`<path d="M5 19l.8-3.8L16.2 4.8a1.6 1.6 0 0 1 2.3 0l.7.7a1.6 1.6 0 0 1 0 2.3L8.8 18.2zM14.5 6.5l3 3" />`;
    },
    lock: function () {
      return html`<rect x="6" y="11" width="12" height="9" rx="2" /><path d="M8.5 11V8a3.5 3.5 0 0 1 7 0v3" />`;
    },
    heart: function () {
      return html`<path d="M12 20s-7-4.6-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.4-7 10-7 10z" />`;
    },
    wow: function () {
      return html`<path d="M12 4c.7 4.9 2.6 6.8 7.5 7.5-4.9.7-6.8 2.6-7.5 7.5-.7-4.9-2.6-6.8-7.5-7.5C9.400 10.800 11.300 8.900 12 4z" />`;
    },
    ask: function () {
      return html`<path d="M5 6.500A1.500 1.500 0 0 1 6.500 5h11A1.500 1.500 0 0 1 19 6.500v8a1.500 1.500 0 0 1-1.500 1.500H11l-4 3.500V16h-.5A1.500 1.500 0 0 1 5 14.500z" /><path d="M10 8.800a2 2 0 1 1 2.800 1.900c-.5.300-.8.600-.8 1.200M12 13.700v.100" />`;
    },
    grid: function () {
      return html`<rect x="4" y="4" width="7" height="7" rx="1.500" /><rect x="13" y="4" width="7" height="7" rx="1.500" /><rect x="4" y="13" width="7" height="7" rx="1.500" /><rect x="13" y="13" width="7" height="7" rx="1.500" />`;
    },
    play: function () { return html`<path d="M8 5.500v13l11-6.500z" />`; },
    bulb: function () {
      return html`<path d="M9 17.500h6M10 20.500h4M12 3.500a6 6 0 0 0-3.600 10.800c.6.5 1.100 1.200 1.100 2v.2h5v-.2c0-.8.5-1.500 1.100-2A6 6 0 0 0 12 3.500z" />`;
    },
    user: function () { return html`<circle cx="12" cy="8.500" r="3.500" /><path d="M5 20a7 7 0 0 1 14 0" />`; },
    eye: function () {
      return html`<path d="M2.500 12s3.500-6.500 9.500-6.500 9.500 6.500 9.500 6.500-3.500 6.500-9.500 6.500S2.500 12 2.500 12z" /><circle cx="12" cy="12" r="2.800" />`;
    },
    eyeoff: function () {
      return html`<path d="M2.500 12s3.500-6.500 9.500-6.500 9.500 6.500 9.500 6.500-3.500 6.500-9.500 6.500S2.500 12 2.500 12z" /><path d="M4 4l16 16" />`;
    },
    redo: function () { return html`<path d="M19 12a7 7 0 1 1-2.300-5.200M19 4.500V8h-3.500" />`; },
    keys: function () {
      return html`<rect x="3" y="6.500" width="18" height="11" rx="2" /><path d="M7 10.500h.100M10.300 10.500h.100M13.600 10.500h.100M17 10.500h.100M8 14h8" />`;
    },
    zoom: function () {
      return html`<circle cx="10.500" cy="10.500" r="6" /><path d="M15 15l5 5M10.500 8v5M8 10.500h5" />`;
    },
    door: function () {
      return html`<path d="M14 4h4.500A1.500 1.500 0 0 1 20 5.500v13a1.500 1.500 0 0 1-1.500 1.500H14M10 8l-4 4 4 4M6 12h9" />`;
    }
  };
  KK.Icon = function (p) {
    var s = p.size || 24;
    var draw = ICONS[p.name] || ICONS.x;
    return html`<svg class="ico" width=${s} height=${s} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${draw()}</svg>`;
  };

  /* ---------- 아이 표시: 색종이 모양 ---------- */
  KK.SHAPES = ['circle', 'square', 'triangle', 'star', 'heart', 'flower', 'drop', 'moon', 'diamond', 'cloud'];
  KK.COLORS = {
    red: '#ee7f84', orange: '#f6a566', yellow: '#f5cf5a', green: '#7fca8b',
    sky: '#86d0ef', blue: '#6f9fe8', purple: '#a892ea', pink: '#f59fc6', mute: '#d6d3ca'
  };
  var COLOR_ORDER = ['blue', 'red', 'yellow', 'green', 'pink', 'purple', 'orange', 'sky'];
  KK.symFor = function (i) {
    return KK.SHAPES[i % KK.SHAPES.length] + ':' + COLOR_ORDER[(i * 3 + Math.floor(i / KK.SHAPES.length)) % COLOR_ORDER.length];
  };
  KK.nextSym = function (sym, taken) {
    var all = [];
    KK.SHAPES.forEach(function (s) { COLOR_ORDER.forEach(function (c) { all.push(s + ':' + c); }); });
    var at = all.indexOf(sym);
    for (var k = 1; k <= all.length; k++) {
      var cand = all[(at + k) % all.length];
      if (!taken[cand]) return cand;
    }
    return all[(at + 1) % all.length];
  };
  function shape(kind, c) {
    switch (kind) {
      case 'square': return html`<rect x="6" y="6" width="36" height="36" rx="7" fill=${c} />`;
      case 'triangle': return html`<path d="M24 9L41 39H7z" fill=${c} stroke=${c} stroke-width="6" stroke-linejoin="round" />`;
      case 'star': return html`<path d="M24 5l5.300 12.700 13.700 1.100-10.400 9 3.200 13.400L24 34l-11.800 7.200 3.200-13.400-10.400-9 13.700-1.100z" fill=${c} stroke=${c} stroke-width="3" stroke-linejoin="round" />`;
      case 'heart': return html`<path d="M24 41C10 31 5 24 5 16.500 5 10.700 9.500 6.500 15 6.500c3.600 0 6.900 1.900 9 4.900 2.100-3 5.400-4.900 9-4.900 5.500 0 10 4.200 10 10C43 24 38 31 24 41z" fill=${c} />`;
      case 'flower': return html`<circle cx="24" cy="12.500" r="8.500" fill=${c} /><circle cx="35" cy="20.500" r="8.500" fill=${c} /><circle cx="30.800" cy="33.300" r="8.500" fill=${c} /><circle cx="17.200" cy="33.300" r="8.500" fill=${c} /><circle cx="13" cy="20.500" r="8.500" fill=${c} /><circle cx="24" cy="24" r="6" fill="#ffffff" />`;
      case 'drop': return html`<path d="M24 5S9 22 9 30.500C9 38 15.700 43 24 43s15-5 15-12.500C39 22 24 5 24 5z" fill=${c} />`;
      case 'moon': return html`<path d="M30.500 6.900A19 19 0 1 0 41 33.500 15.500 15.500 0 0 1 30.500 6.900z" fill=${c} />`;
      case 'diamond': return html`<path d="M24 7l17 17-17 17L7 24z" fill=${c} stroke=${c} stroke-width="5" stroke-linejoin="round" />`;
      case 'cloud': return html`<path d="M14 38a9 9 0 0 1-1.300-17.900A12 12 0 0 1 35.600 17 10.500 10.500 0 0 1 35 38z" fill=${c} />`;
      default: return html`<circle cx="24" cy="24" r="19" fill=${c} />`;
    }
  }
  KK.Sym = function (p) {
    var parts = String(p.sym || 'circle:blue').split(':');
    var c = KK.COLORS[parts[1]] || KK.COLORS.blue;
    var s = p.size || 48;
    return html`<svg class="sym" width=${s} height=${s} viewBox="0 0 48 48" aria-hidden="true">${shape(parts[0], c)}</svg>`;
  };

  /* ---------- 미술관 표시와 도슨트 ---------- */
  KK.Logo = function (p) {
    var s = p.size || 64;
    return html`<svg class="logo" width=${s} height=${s} viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="49" cy="15" r="10" fill="#f7d676" stroke="#d9a53c" stroke-width="2.500" />
      <rect x="9" y="30" width="34" height="28" rx="4" fill="#8ec5ec" stroke="#4f95d0" stroke-width="2.500" />
      <path d="M26 9L46 30H6z" fill="#f5a3a8" stroke="#d9737c" stroke-width="2.500" stroke-linejoin="round" />
      <rect x="21" y="41" width="10" height="17" rx="2" fill="#ffffff" stroke="#4f95d0" stroke-width="2.500" />
    </svg>`;
  };
  // AI 도슨트: 그림 다섯 장(idle, talk, listen, think, hello). 말할 때는 기본 위에 입 벌린 그림을 깜박인다.
  KK.Docent = function (p) {
    var mood = p.mood || 'idle';
    var base = mood === 'talk' ? 'idle' : mood;
    return html`<span class=${KK.cx('docent-pic', p.class, { 'is-talking': mood === 'talk' })} aria-hidden="true">
      <img src=${'img/docent-' + base + '.png'} alt="" draggable=${false} />
      ${mood === 'talk' && html`<img class="docent-open" src="img/docent-talk.png" alt="" draggable=${false} />`}
    </span>`;
  };
})();
