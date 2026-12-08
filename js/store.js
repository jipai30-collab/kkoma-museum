/* 꼬마 큐레이터 미술관: 저장소. 전시 하나를 모든 기기가 실시간으로 함께 본다. */
(function () {
  'use strict';
  var KK = window.KK;
  if (!KK || KK.failed) return;

  var DEFAULT_EX = {
    title: '', interest: '', team: '', greeting: '', style: 'modern', light: 'bright',
    order: [], ideas: null, pin: '', demo: false,
    voice: 'airy', rate: 0.9          // 읽어 주는 목소리(Claude 목소리 이름)와 빠르기
  };
  var NAMES = ['children', 'works', 'questions', 'reacts'];
  var ARCH = ['archives', 'archworks'];   // 지난 전시는 '전시 비우기'로 지워지지 않는다
  var ARCH_MAX = 10;
  var LS_KEY = 'kkoma-museum-local-v1';

  var S = (KK.S = {
    phase: 'loading',     // loading → ready
    live: false,          // 저장소에 이어져 있음
    readOnly: false,      // 볼 수만 있음
    canWrite: null,
    slow: false,          // 10초 안에 못 불러옴
    saveError: '',
    exhibit: Object.assign({}, DEFAULT_EX),
    children: {}, works: {}, questions: {}, reacts: {},
    archives: {}, archworks: {},   // 지난 전시: 전시 정보 / 그 전시에 걸렸던 작품
    viewing: '',                   // 지금 다시 보는 지난 전시 id (없으면 지금 전시)
    flags: { aiOff: false, ttsOff: false, micOff: false }
  });

  var db = null;
  var sync = {};       // 문서 경로 → { dirty, saving, timer, tries, getBody }
  var first = {};

  function plain(o) { return JSON.parse(JSON.stringify(o)); }
  function busy(path) { var s = sync[path]; return !!(s && (s.dirty || s.saving)); }

  /* ---------- 저장: 입력하고 0.6초 뒤, 문서마다 한 번에 하나씩 ---------- */
  var told = 0;
  function saveFailed(e) {
    var code = (e && e.code) || 'unavailable';
    if (code === 'revoked' || code === 'not_granted' || (code === 'invalid_argument' && S.canWrite !== true)) S.readOnly = true;
    S.saveError = code;
    KK.emit();
    if (Date.now() - told > 8000 && KK.toast) {
      told = Date.now();
      KK.toast(code === 'quota_exceeded'
        ? '저장 공간이 가득 찼어요. 선생님 페이지에서 지난 전시를 지워 주세요.'
        : S.readOnly ? '이 계정으로는 볼 수만 있어요. 저장되지 않아요.' : '저장이 안 됐어요. 잠시 뒤에 다시 해 볼게요.');
    }
  }
  function slot(path) {
    return sync[path] || (sync[path] = { dirty: false, saving: false, timer: 0, tries: 0, getBody: null });
  }
  function flush(path) {
    var s = sync[path];
    if (!s || s.saving || !s.dirty) return Promise.resolve();
    clearTimeout(s.timer);
    s.dirty = false;
    s.saving = true;
    var job;
    try {
      var body = s.getBody();
      var ref = db.doc(path);
      job = body === null ? ref.delete() : ref.set(plain(body));
    } catch (e) { job = Promise.reject(e); }
    return job.then(function () {
      s.saving = false;
      s.tries = 0;
      if (S.saveError) { S.saveError = ''; KK.emit(); }
      if (s.dirty) return flush(path);
    }, function (e) {
      s.saving = false;
      var code = e && e.code;
      if ((code === 'unavailable' || !code) && s.tries < 1) {
        s.tries++;
        s.dirty = true;
        s.timer = setTimeout(function () { flush(path); }, 1200 + Math.random() * 1500);
        return;
      }
      s.tries = 0;
      saveFailed(e);
    });
  }
  function queue(path, getBody, delay) {
    if (!S.live) { saveLocalSoon(); return; }
    if (S.readOnly) return;
    var s = slot(path);
    s.dirty = true;
    s.getBody = getBody;
    clearTimeout(s.timer);
    s.timer = setTimeout(function () { flush(path); }, delay == null ? 600 : delay);
  }
  KK.flushAll = function () {
    Object.keys(sync).forEach(function (k) { if (sync[k].dirty && !sync[k].saving) flush(k); });
  };

  /* ---------- 저장소가 없을 때: 이 기기에만 잠깐 담아 둔다 ---------- */
  var lsTimer = 0;
  function saveLocalSoon() {
    clearTimeout(lsTimer);
    lsTimer = setTimeout(function () {
      try {
        localStorage.setItem(LS_KEY, JSON.stringify({
          exhibit: S.exhibit, children: S.children, works: S.works, questions: S.questions, reacts: S.reacts,
          archives: S.archives, archworks: S.archworks
        }));
      } catch (e) { /* 담지 못해도 화면은 그대로 쓴다 */ }
    }, 400);
  }
  function loadLocal() {
    try {
      var raw = localStorage.getItem(LS_KEY);
      if (!raw) return;
      var d = JSON.parse(raw);
      S.exhibit = normEx(d.exhibit);
      NAMES.concat(ARCH).forEach(function (n) { S[n] = (d[n] && typeof d[n] === 'object') ? d[n] : {}; });
    } catch (e) { /* 없으면 빈 전시로 시작 */ }
  }

  /* ---------- 불러오기 ---------- */
  function normEx(d) {
    var e = Object.assign({}, DEFAULT_EX, d || {});
    if (!Array.isArray(e.order)) e.order = [];
    if (!e.style) e.style = 'modern';
    if (!e.light) e.light = 'bright';
    return e;
  }
  function gotFirst(name) {
    first[name] = true;
    if (first.exhibit && first.children && first.works && S.phase !== 'ready') { S.phase = 'ready'; S.slow = false; }
  }

  KK.initData = function () {
    db = KK.caps.db;
    if (!db) {
      S.live = false;
      loadLocal();
      // 버셀 등 Claude 밖에서 처음 열면 예시 전시를 한 번 저절로 채운다 (기기마다 한 번)
      var SEEDED = 'kkoma-demo-seeded-v2';
      var seeded = false;
      try { seeded = localStorage.getItem(SEEDED) === '1'; } catch (e) { seeded = false; }
      var empty = !Object.keys(S.children).length && !Object.keys(S.works).length;
      if (!KK.inClaude && !seeded && empty && KK.DEMO) {
        A.seedDemo();
        try { localStorage.setItem(SEEDED, '1'); } catch (e) { /* 다음에 또 채운다 */ }
      }
      S.phase = 'ready';
      KK.emit();
      return;
    }
    S.live = true;
    var slowTimer = setTimeout(function () {
      if (S.phase !== 'ready') { S.slow = true; KK.emit(); }
    }, 10000);
    var fail = function (e) {
      clearTimeout(slowTimer);
      S.phase = 'ready';
      S.slow = true;
      S.saveError = (e && e.code) || 'unavailable';
      if (e && (e.code === 'revoked' || e.code === 'not_granted')) S.readOnly = true;
      KK.emit();
    };
    try {
      db.doc('exhibit/main').onSnapshot(function (snap) {
        gotFirst('exhibit');
        if (!busy('exhibit/main')) S.exhibit = normEx(snap.exists ? snap.data() : null);
        if (S.phase === 'ready') clearTimeout(slowTimer);
        KK.emit();
      }, fail);
      NAMES.forEach(function (name) {
        var cap = (name === 'questions' || name === 'reacts') ? 1000 : 300;
        db.collection(name).limit(cap).onSnapshot(function (qs) {
          gotFirst(name);
          var map = S[name], seen = {};
          qs.docs.forEach(function (d) {
            seen[d.id] = 1;
            if (busy(name + '/' + d.id)) return;
            var body = d.data();
            if (body) map[d.id] = Object.assign({}, body, { id: d.id });
          });
          Object.keys(map).forEach(function (id) {
            if (!seen[id] && !busy(name + '/' + id)) delete map[id];
          });
          if (S.phase === 'ready') clearTimeout(slowTimer);
          KK.emit();
        }, fail);
      });
      // 지난 전시: 못 불러와도 지금 전시는 그대로 쓴다
      ARCH.forEach(function (name) {
        db.collection(name).limit(name === 'archives' ? 50 : 600).onSnapshot(function (qs) {
          var map = S[name], seen = {};
          qs.docs.forEach(function (d) {
            seen[d.id] = 1;
            if (busy(name + '/' + d.id)) return;
            var body = d.data();
            if (body) map[d.id] = Object.assign({}, body, { id: d.id });
          });
          Object.keys(map).forEach(function (id) {
            if (!seen[id] && !busy(name + '/' + id)) delete map[id];
          });
          KK.emit();
        }, function () {});
      });
    } catch (e) { fail(e); }
  };

  KK.onCap = function (name) {
    if (name === 'db') KK.initData();
    if (name === 'dictation' && KK.mic) KK.mic.wire();
    if (name === 'user' && KK.caps.user) {
      KK.caps.user.can('data.write').then(function (v) {
        S.canWrite = v;
        if (v === false) S.readOnly = true;
        KK.emit();
      }, function () {});
    }
  };

  try {
    document.addEventListener('visibilitychange', function () { if (document.hidden) KK.flushAll(); });
  } catch (e) { /* 없어도 된다 */ }

  /* ---------- 바꾸기 ---------- */
  var A = (KK.act = {});

  function put(name, id, patch, delay) {
    S[name][id] = Object.assign({ id: id }, S[name][id], patch);
    queue(name + '/' + id, function () {
      var it = S[name][id];
      if (!it) return null;
      var body = Object.assign({}, it);
      delete body.id;
      return body;
    }, delay);
    KK.emit();
  }
  function drop(name, id) {
    delete S[name][id];
    queue(name + '/' + id, function () { return S[name][id] ? bodyOf(name, id) : null; }, 0);
    KK.emit();
  }
  function bodyOf(name, id) { var b = Object.assign({}, S[name][id]); delete b.id; return b; }

  A.setExhibit = function (patch, delay) {
    S.exhibit = Object.assign({}, S.exhibit, patch);
    queue('exhibit/main', function () { return S.exhibit; }, delay);
    KK.emit();
  };

  A.addChildren = function (names) {
    var kids = KK.sel.kids();
    var n = kids.reduce(function (m, c) { return Math.max(m, c.n || 0); }, 0);
    var taken = {};
    kids.forEach(function (c) { taken[c.sym] = 1; });
    var count = kids.length;
    names.forEach(function (name, i) {
      var sym = KK.symFor(count + i);
      if (taken[sym]) sym = KK.nextSym(sym, taken);
      taken[sym] = 1;
      put('children', KK.uid('c'), { name: name, sym: sym, n: n + i + 1, at: Date.now() + i }, 100 + i * 120);
    });
  };
  A.updateChild = function (id, patch) {
    put('children', id, patch);
    if (patch.name != null && S.works[id]) put('works', id, { artist: patch.name });
  };
  A.nextSym = function (id) {
    var taken = {};
    KK.sel.kids().forEach(function (c) { if (c.id !== id) taken[c.sym] = 1; });
    put('children', id, { sym: KK.nextSym(S.children[id].sym, taken) });
  };
  A.removeChild = function (id) {
    if (S.works[id]) A.deleteWork(id);
    drop('children', id);
  };

  A.startWork = function (childId, img) {
    var c = S.children[childId] || {};
    put('works', childId, Object.assign({
      childId: childId, artist: c.name || '', title: '', words: '', qa: [],
      status: 'draft', hidden: false, at: Date.now(), doneAt: 0
    }, img), 0);
  };
  A.patchWork = function (id, patch, delay) { if (S.works[id]) put('works', id, patch, delay); };
  A.submitWork = function (id) {
    if (!S.works[id]) return;
    put('works', id, { status: 'done', doneAt: Date.now() }, 0);
    if (S.exhibit.order.indexOf(id) < 0) A.setExhibit({ order: S.exhibit.order.concat([id]) }, 0);
  };
  A.returnWork = function (id) { if (S.works[id]) put('works', id, { status: 'draft' }, 0); };
  A.deleteWork = function (id) {
    var w = S.works[id];
    if (!w) return;
    var imgId = w.imgId;
    drop('works', id);
    if (S.exhibit.order.indexOf(id) >= 0) {
      A.setExhibit({ order: S.exhibit.order.filter(function (x) { return x !== id; }) }, 0);
    }
    if (imgId && KK.caps.assets && !keptImg(imgId)) KK.caps.assets.delete(imgId).catch(function () {});
  };
  // 지난 전시에 보관된 사진은 지우지 않는다
  function keptImg(imgId, skipArchive) {
    return Object.keys(S.archworks).some(function (k) {
      var a = S.archworks[k];
      return a.imgId === imgId && a.archiveId !== skipArchive;
    });
  }

  /* ---------- 지난 전시 보관 ---------- */
  // 지금 걸린 작품(발표 순서, 뺄 것 제외)과 이름표, 작가의 말을 그대로 옮겨 담는다
  A.archive = function () {
    var list = sel.showList();
    if (!list.length) return 'empty';
    if (Object.keys(S.archives).length >= ARCH_MAX) return 'full';
    var ex = S.exhibit;
    var aid = KK.uid('a');
    put('archives', aid, {
      title: ex.title || '우리 반 미술관', team: ex.team || '', greeting: ex.greeting || '',
      style: ex.style || 'modern', light: ex.light || 'bright', count: list.length, savedAt: Date.now()
    }, 0);
    list.forEach(function (w, i) {
      put('archworks', aid + '-' + i, {
        archiveId: aid, n: i, title: w.title || '', artist: sel.artist(w), words: w.words || '',
        imgId: w.imgId || '', img: w.img || '', demoPic: w.demoPic || '', w: w.w || 0, h: w.h || 0
      }, 150 + i * 120);
    });
    return 'ok';
  };
  A.dropArchive = function (aid) {
    if (S.viewing === aid) S.viewing = '';
    var imgs = [];
    Object.keys(S.archworks).forEach(function (k) {
      var a = S.archworks[k];
      if (a.archiveId !== aid) return;
      if (a.imgId) imgs.push(a.imgId);
      drop('archworks', k);
    });
    drop('archives', aid);
    if (!KK.caps.assets) return;
    imgs.forEach(function (id) {
      var inUse = Object.keys(S.works).some(function (k) { return S.works[k].imgId === id; });
      if (!inUse && !keptImg(id, aid)) KK.caps.assets.delete(id).catch(function () {});
    });
  };
  A.viewArchive = function (aid) {
    S.viewing = S.archives[aid] ? aid : '';
    KK.emit();
    location.hash = 'show';
  };

  A.react = function (workId, kind) { put('reacts', KK.uid('r'), { workId: workId, kind: kind, at: Date.now() }, 0); };
  A.ask = function (workId, text) {
    text = String(text || '').trim().slice(0, 200);
    if (text) put('questions', KK.uid('q'), { workId: workId, text: text, answer: '', at: Date.now() }, 0);
  };
  A.answer = function (qid, text) { if (S.questions[qid]) put('questions', qid, { answer: String(text || '').slice(0, 300) }); };
  A.dropQuestion = function (qid) { drop('questions', qid); };

  A.move = function (id, dir) {
    var order = KK.sel.orderAll().map(function (w) { return w.id; });
    var i = order.indexOf(id), j = i + dir;
    if (i < 0 || j < 0 || j >= order.length) return;
    order.splice(j, 0, order.splice(i, 1)[0]);
    A.setExhibit({ order: order }, 200);
  };

  A.seedDemo = function () {
    if (!KK.DEMO) return;
    var d = KK.DEMO.build();
    var i = 0;
    A.setExhibit(Object.assign({}, d.exhibit, { pin: S.exhibit.pin }), 0);
    NAMES.forEach(function (name) {
      Object.keys(d[name]).forEach(function (id) { put(name, id, d[name][id], 150 + (i++) * 140); });
    });
  };

  A.clearAll = function () {
    var jobs = [];
    NAMES.forEach(function (name) { Object.keys(S[name]).forEach(function (id) { jobs.push(name + '/' + id); }); });
    var imgs = Object.keys(S.works).map(function (id) { return S.works[id].imgId; })
      .filter(function (id) { return id && !keptImg(id); });
    NAMES.forEach(function (name) { S[name] = {}; });
    S.exhibit = Object.assign({}, DEFAULT_EX, { pin: S.exhibit.pin });
    KK.emit();
    if (!S.live) { saveLocalSoon(); return Promise.resolve(); }
    if (S.readOnly) return Promise.resolve();
    queue('exhibit/main', function () { return S.exhibit; }, 0);
    jobs.forEach(function (path) {
      var s = slot(path);
      clearTimeout(s.timer);
      s.dirty = true;
      s.getBody = function () { return null; };
    });
    var at = 0;
    function worker() {
      if (at >= jobs.length) return Promise.resolve();
      return flush(jobs[at++]).then(worker);
    }
    var all = Promise.all([worker(), worker(), worker()]);
    if (KK.caps.assets) {
      all = all.then(function () {
        return imgs.reduce(function (p, id) {
          return p.then(function () { return KK.caps.assets.delete(id).catch(function () {}); });
        }, Promise.resolve());
      });
    }
    return all;
  };

  /* ---------- 읽기 ---------- */
  var sel = (KK.sel = {});
  sel.kids = function () {
    return Object.keys(S.children).map(function (id) { return S.children[id]; })
      .sort(function (a, b) { return (a.n || 0) - (b.n || 0) || (a.at || 0) - (b.at || 0); });
  };
  sel.status = function (childId) {
    var w = S.works[childId];
    return !w ? 'none' : (w.status === 'done' ? 'done' : 'draft');
  };
  sel.artist = function (w) {
    var c = S.children[w.childId || w.id];
    return (c && c.name) || w.artist || '';
  };
  // 다 한 작품을 발표 순서대로 (숨긴 것도 넣는다)
  sel.orderAll = function () {
    var order = S.exhibit.order || [];
    return Object.keys(S.works).map(function (id) { return S.works[id]; })
      .filter(function (w) { return w.status === 'done'; })
      .sort(function (a, b) {
        var ia = order.indexOf(a.id), ib = order.indexOf(b.id);
        if (ia < 0) ia = 1e6;
        if (ib < 0) ib = 1e6;
        return ia - ib || (a.doneAt || 0) - (b.doneAt || 0);
      });
  };
  sel.showList = function () { return sel.orderAll().filter(function (w) { return !w.hidden; }); };
  sel.counts = function (workId) {
    var c = { heart: 0, wow: 0, ask: 0 };
    Object.keys(S.reacts).forEach(function (id) {
      var r = S.reacts[id];
      if (r.workId === workId && c[r.kind] != null) c[r.kind]++;
    });
    Object.keys(S.questions).forEach(function (id) { if (S.questions[id].workId === workId) c.ask++; });
    return c;
  };
  sel.asks = function (workId) {
    return Object.keys(S.questions).map(function (id) { return S.questions[id]; })
      .filter(function (q) { return q.workId === workId; })
      .sort(function (a, b) { return (a.at || 0) - (b.at || 0); });
  };
  sel.archives = function () {
    return Object.keys(S.archives).map(function (id) { return S.archives[id]; })
      .sort(function (a, b) { return (b.savedAt || 0) - (a.savedAt || 0); });
  };
  sel.archiveList = function (aid) {
    return Object.keys(S.archworks).map(function (id) { return S.archworks[id]; })
      .filter(function (w) { return w.archiveId === aid; })
      .sort(function (a, b) { return (a.n || 0) - (b.n || 0); });
  };
  sel.tally = function () {
    var t = { none: 0, draft: 0, done: 0 };
    sel.kids().forEach(function (c) { t[sel.status(c.id)]++; });
    return t;
  };
})();
