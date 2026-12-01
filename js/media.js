/* 꼬마 큐레이터 미술관: 사진, 읽어 주기, 말하기, AI 도슨트, 효과음 */
(function () {
  'use strict';
  var KK = window.KK;
  if (!KK || KK.failed) return;
  var S = KK.S;

  /* ---------- 사진 ---------- */
  function shrink(file, max, quality) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        var k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        var w = Math.max(1, Math.round(img.naturalWidth * k));
        var h = Math.max(1, Math.round(img.naturalHeight * k));
        var c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        var g = c.getContext('2d');
        g.fillStyle = '#ffffff';
        g.fillRect(0, 0, w, h);
        g.drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url);
        c.toBlob(function (b) {
          if (b) resolve({ blob: b, w: w, h: h });
          else reject(new Error('toBlob'));
        }, 'image/jpeg', quality);
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('decode')); };
      img.src = url;
    });
  }
  function toDataUrl(blob) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { resolve(String(r.result)); };
      r.onerror = function () { reject(new Error('read')); };
      r.readAsDataURL(blob);
    });
  }

  var M = (KK.media = {
    urls: {},     // 이번 방문에서 올린 사진: 사진 id → 보여 줄 주소
    blobs: {},    // 작품 id → 사진 (AI 도슨트에게 보여 줄 것)
    src: function (w) {
      if (!w) return '';
      if (w.imgId) return M.urls[w.imgId] || ('/_blob/' + w.imgId);
      if (w.img) return w.img;
      return (w.demoPic && KK.DEMO) ? KK.DEMO.pic(w.demoPic) : '';
    },
    // 긴 변 1400px로 줄여 올린다. 올릴 수 없으면 더 줄여 문서에 직접 넣는다.
    keep: function (file, workId) {
      return shrink(file, 1400, 0.85).then(function (big) {
        M.blobs[workId] = big.blob;
        var small = function () {
          return shrink(file, 700, 0.72).then(function (s) {
            return toDataUrl(s.blob).then(function (url) {
              if (url.length <= 200000) return { imgId: '', img: url, demoPic: '', w: s.w, h: s.h };
              return shrink(file, 520, 0.6).then(function (t) {
                return toDataUrl(t.blob).then(function (u) { return { imgId: '', img: u, demoPic: '', w: t.w, h: t.h }; });
              });
            });
          });
        };
        var assets = KK.caps.assets;
        if (!assets) return small();
        return assets.upload(big.blob, { type: 'image/jpeg' }).then(function (r) {
          M.urls[r.id] = r.url;
          return { imgId: r.id, img: '', demoPic: '', w: big.w, h: big.h };
        }, small);
      });
    },
    blobFor: function (w) {
      if (!w) return Promise.resolve(null);
      if (M.blobs[w.id]) return Promise.resolve(M.blobs[w.id]);
      var src = M.src(w);
      if (!src || /^data:image\/svg/.test(src)) return Promise.resolve(null);
      return fetch(src).then(function (res) { return res.blob(); }).then(function (b) {
        if (!/^image\/(jpeg|png|webp|gif)$/.test(b.type)) return null;
        M.blobs[w.id] = b;
        return b;
      }).catch(function () { return null; });
    }
  });

  /* ---------- 읽어 주기 ---------- */
  /* 읽어 주기. 목소리는 두 가지 가운데 하나를 쓴다.
     - Claude 목소리(tts 기능): 이름 네 가지와 빠르기를 전시 설정(exhibit.voice, exhibit.rate)에 둔다. 모든 기기가 같이 쓴다.
     - 이 기기 목소리(브라우저의 speechSynthesis): 기기마다 목소리가 달라서 고른 이름을 그 기기에만 적어 둔다.
       고르지 않으면 그 기기의 한국어 목소리 가운데 가장 자연스러운 것을 쓴다.
     Claude 목소리가 없는 기기(Safari, 모바일 앱 등)는 저절로 이 기기 목소리를 쓴다. */
  var VKEY = 'kkoma-voice-local-v1';
  var synth = function () { try { return window.speechSynthesis || null; } catch (e) { return null; } };

  // 이 기기 목소리가 얼마나 자연스러운지 어림한 점수. 높을수록 먼저 쓴다.
  function grade(v) {
    var n = String(v.name || '');
    var all = n + ' ' + String(v.voiceURI || '');
    if (!n || /undefined/i.test(n)) return -1;                  // 이름이 깨져 나온 항목은 쓰지 않는다
    if (/espeak/i.test(all)) return 5;
    if (/heami/i.test(n)) return 20;                            // 예전 Windows 목소리: 기계 소리가 많이 난다
    var s = 50;
    if (/natural|neural/i.test(n)) s = 90;                      // Edge와 Windows의 새 목소리
    else if (/premium|프리미엄/i.test(all)) s = 84;              // Apple 기기에 내려받은 고급 목소리
    else if (/enhanced|고품질|고급|향상/i.test(all)) s = 80;
    else if (/com\.apple/i.test(all) || /^(yuna|sora|jian|minsu|suhyun)(\W|$)/i.test(n) || /^(유나|소라|지안|민수|수현)/.test(n)) s = 72;
    else if (/^google/i.test(n)) s = 70;                        // Chrome의 온라인 목소리
    if (/sunhi/i.test(n)) s += 5;                               // 밝고 또렷한 목소리를 먼저
    return s;
  }
  // 이 기기의 한국어 목소리를 자연스러운 순서로
  function koVoices() {
    var sy = synth();
    if (!sy) return [];
    var all;
    try { all = sy.getVoices() || []; } catch (e) { return []; }
    var seen = {}, out = [];
    for (var i = 0; i < all.length; i++) {
      var v = all[i];
      if (!v || !/^ko([-_]|$)/i.test(String(v.lang || '')) || seen[v.name]) continue;
      var s = grade(v);
      if (s < 0) continue;
      seen[v.name] = 1;
      out.push({ v: v, s: s, i: i });
    }
    return out.sort(function (a, b) { return (b.s - a.s) || (a.i - b.i); });
  }
  // 지금 읽을 목소리: 이 기기에서 고른 것이 있으면 그것, 없으면 가장 자연스러운 것
  function pickVoice(localOnly) {
    var now = Date.now();
    var list = koVoices().filter(function (x) {
      if (localOnly && x.v.localService === false) return false;
      return !(V.bad[x.v.name] && now - V.bad[x.v.name] < 180000);
    });
    if (!list.length) return null;
    if (V.local.name) {
      for (var i = 0; i < list.length; i++) if (list[i].v.name === V.local.name) return list[i];
    }
    return list[0];
  }
  // 한 번에 읽을 만큼씩 문장을 묶는다. 온라인 목소리는 한 번에 오래 읽으면 중간에 끊긴다.
  var PIECE = 44;
  function pieces(text) {
    var sents = [];
    String(text).replace(/[<>&]/g, ' ').split(/\n+/).forEach(function (line) {
      (line.match(/[^\s][\s\S]*?(?:[.!?…。]+["'”’)\]]*(?=\s|$)|$)/g) || []).forEach(function (s) {
        s = s.trim();
        while (s.length > PIECE) {
          var cut = Math.max(s.lastIndexOf(',', PIECE - 1), s.lastIndexOf(' ', PIECE - 1));
          if (cut < PIECE * 0.4) cut = PIECE - 1;
          sents.push(s.slice(0, cut + 1).trim());
          s = s.slice(cut + 1).trim();
        }
        if (s) sents.push(s);
      });
    });
    var out = [];
    sents.forEach(function (s) {
      if (!/[0-9A-Za-zㄱ-ㆎ가-힣]/.test(s)) return;   // 읽을 글자가 없는 조각
      var last = out.length - 1;
      if (last >= 0 && (out[last] + ' ' + s).length <= PIECE) out[last] += ' ' + s;
      else out.push(s);
    });
    return out.length ? out : [String(text)];
  }
  var mark = function (x) { return { name: x.v.name, lang: x.v.lang, good: x.s >= 80, poor: x.s <= 20 }; };

  var V = (KK.voice = {
    key: '',
    seq: 0,
    tok: 0,
    by: '',
    bad: {},      // 소리를 내지 못한 온라인 목소리: 이름 → 그때 시각. 잠깐 쉬었다가 다시 써 본다.
    end: null,    // 지금 읽고 있는 이 기기 목소리 읽기를 끝내는 함수
    local: (function () {
      try {
        var d = JSON.parse(localStorage.getItem(VKEY) || 'null');
        if (d && typeof d === 'object') return { device: !!d.device, name: String(d.name || '') };
      } catch (e) { /* 없으면 기본값 */ }
      return { device: false, name: '' };
    })(),
    setLocal: function (patch) {
      V.stop(true);
      V.local = Object.assign({}, V.local, patch);
      try { localStorage.setItem(VKEY, JSON.stringify(V.local)); } catch (e) { /* 적어 두지 못해도 이번에는 쓴다 */ }
      KK.emit();
    },
    NAMES: ['buttery', 'airy', 'glassy', 'rounded'],
    hasClaude: function () { return !!KK.caps.tts; },
    hasDevice: function () { return !!synth(); },
    // 이 기기의 한국어 목소리 목록 (자연스러운 순서)
    deviceVoices: function () { return koVoices().map(mark); },
    // 이 기기 목소리로 읽을 때 지금 쓰는 목소리. 한국어 목소리가 없으면 null (기기가 고른다).
    deviceVoice: function () {
      var x = pickVoice(false);
      return x ? mark(x) : null;
    },
    usesDevice: function () {
      if (!V.hasDevice()) return false;
      return V.local.device || KK.caps.tts === null;
    },
    rate: function () {
      var r = Number(S.exhibit.rate);
      return isFinite(r) && r > 0 ? KK.clamp(r, 0.7, 1.5) : 0.9;
    },
    ok: function () {
      if (S.flags.ttsOff) return false;
      if (V.local.device && V.hasDevice()) return true;
      if (KK.caps.tts) return true;
      return KK.caps.tts === null && V.hasDevice();
    },
    say: function (text, key) {
      text = String(text || '').trim();
      if (!text || !V.ok()) return Promise.resolve(false);
      var my = ++V.seq;   // 새로 읽기 시작하면 앞의 읽기는 저절로 바뀐다
      if (V.end) V.end(false);
      V.key = key || 'say';
      KK.emit();
      var done = function () { if (V.seq === my) { V.key = ''; KK.emit(); } };
      var t = KK.caps.tts;
      if (t && !V.usesDevice()) {
        V.by = 'claude';
        var voice = V.NAMES.indexOf(S.exhibit.voice) >= 0 ? S.exhibit.voice : 'airy';
        return t.speak(text.slice(0, 1900), { voice: voice, rate: V.rate(), language: 'ko' }).then(function () {
          done();
          return true;
        }, function (e) {
          if (e && e.code === 'not_granted') S.flags.ttsOff = true;
          done();
          return false;
        });
      }
      V.by = 'device';
      return new Promise(function (resolve) {
        var sy = synth();
        var parts = pieces(text);
        var timer = 0;
        var settled = false;
        var finish = function (ok) {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          if (V.end === finish) V.end = null;
          done();
          resolve(ok);
        };
        V.end = finish;
        // from번째 조각부터 읽는다. 온라인 목소리가 소리를 내지 못하면 이 기기 안에 있는 목소리로 한 번 더 읽는다.
        var run = function (from, again) {
          var tok = ++V.tok;
          var live = function () { return tok === V.tok && my === V.seq && !settled; };
          var x = pickVoice(again);
          var voice = x ? x.v : null;
          var remote = !!voice && voice.localService === false;
          var at = from;
          var started = false;
          var retry = function () {
            if (!remote || again) return false;
            // 인터넷 때문일 때가 많으므로 온라인 목소리는 모두 잠깐 쉰다
            koVoices().forEach(function (o) { if (o.v.localService === false) V.bad[o.v.name] = Date.now(); });
            run(at, true);
            return true;
          };
          clearTimeout(timer);
          try {
            sy.cancel();
            V.utters = parts.slice(from).map(function (p, k) {
              var u = new SpeechSynthesisUtterance(p);
              u.lang = voice && voice.lang ? String(voice.lang).replace('_', '-') : 'ko-KR';
              if (voice) u.voice = voice;
              u.rate = V.rate();
              u.pitch = 1.4;   // 목소리를 조금 높여 어린이처럼 귀엽게
              u.onstart = function () {
                if (!live()) return;
                started = true;
                at = from + k;
                clearTimeout(timer);
              };
              u.onend = function () {
                if (!live()) return;
                at = from + k + 1;
                if (at >= parts.length) finish(true);
              };
              u.onerror = function (e) {
                if (!live()) return;
                var why = e && e.error;
                if (why === 'canceled' || why === 'interrupted' || !retry()) finish(false);
              };
              return u;
            });
            V.utters.forEach(function (u) { sy.speak(u); });
            // 온라인 목소리가 한참 시작하지 못하면(인터넷이 느리거나 끊김) 기다리지 않는다
            if (remote && !again) timer = setTimeout(function () { if (live() && !started && !retry()) finish(false); }, 6000);
          } catch (e) { finish(false); }
        };
        run(0, false);
      });
    },
    stop: function (quiet) {
      var had = !!V.key;
      V.seq++;
      V.key = '';
      if (V.end) V.end(false);
      try {
        if (had && V.by === 'claude' && KK.caps.tts) KK.caps.tts.stop().catch(function () {});
        else if (had && synth()) synth().cancel();
      } catch (e) { /* 멈출 것이 없음 */ }
      if (had && !quiet) KK.emit();
    }
  });
  // 기기 목소리 목록은 늦게 채워진다: 미리 불러 두고, 채워지면 화면을 다시 그린다
  try {
    if (synth()) {
      synth().getVoices();
      if (synth().addEventListener) synth().addEventListener('voiceschanged', function () { KK.emit(); });
    }
  } catch (e) { /* 목록 없이 쓴다 */ }

  /* ---------- 말하기 (받아쓰기) ---------- */
  // Claude 밖(예: 버셀에 올린 시연용)에서는 브라우저 받아쓰기(크롬·엣지)를 쓴다
  var WSR = null;
  try { WSR = window.SpeechRecognition || window.webkitSpeechRecognition || null; } catch (e) { WSR = null; }
  var rec = null;
  function useBrowserMic() { return !KK.inClaude && !!WSR; }
  function browserStart(target) {
    var r;
    try { r = new WSR(); } catch (e) { r = null; }
    if (!r) { MIC.on = false; if (target.onState) target.onState('idle', 'error'); KK.emit(); return; }
    rec = r;
    r.lang = 'ko-KR';
    r.interimResults = true;
    r.continuous = true;
    r.onstart = function () { MIC.on = true; if (target.onState) target.onState('listening'); KK.emit(); };
    r.onresult = function (ev) {
      var part = '';
      for (var i = ev.resultIndex; i < ev.results.length; i++) {
        var res = ev.results[i], text = (res[0] && res[0].transcript) || '';
        if (res.isFinal) { if (target.onFinal) target.onFinal(text.trim() + ' '); }
        else part += text;
      }
      if (target.onPartial) target.onPartial(part);
    };
    r.onerror = function (ev) {
      if (ev && (ev.error === 'not-allowed' || ev.error === 'service-not-allowed')) {
        S.flags.micOff = true;
        if (KK.toast) KK.toast('마이크를 쓸 수 없어요. 글자로 적어 주세요.');
      }
    };
    r.onend = function () {
      if (rec === r) rec = null;
      MIC.on = false;
      if (target.onState) target.onState('idle');
      KK.emit();
    };
    try { r.start(); } catch (e) { r.onend(); }
  }

  var MIC = (KK.mic = {
    on: false,
    target: null,
    wired: false,
    ok: function () { return (!!KK.caps.dictation || useBrowserMic()) && !S.flags.micOff; },
    wire: function () {
      var d = KK.caps.dictation;
      if (!d || MIC.wired) return;
      MIC.wired = true;
      d.onPartial(function (e) { if (MIC.target && MIC.target.onPartial) MIC.target.onPartial((e && e.text) || ''); });
      d.onFinal(function (e) { if (MIC.target && MIC.target.onFinal) MIC.target.onFinal((e && e.text) || ''); });
      d.onState(function (e) {
        MIC.on = e.state !== 'idle';
        if (MIC.target && MIC.target.onState) MIC.target.onState(e.state, e.reason);
        KK.emit();
      });
    },
    // 반드시 누른 그 자리에서 바로 불러야 한다 (앞에서 기다리면 안 됨)
    start: function (target) {
      var d = KK.caps.dictation;
      if (!d && useBrowserMic()) {
        V.stop();
        if (rec) { try { rec.abort(); } catch (e) { /* 이미 멈춤 */ } }
        MIC.target = target;
        MIC.on = true;
        browserStart(target);
        return;
      }
      if (!d) return;
      MIC.wire();
      V.stop();
      MIC.target = target;
      MIC.on = true;
      var p;
      try { p = d.start({ language: 'ko' }); } catch (e) { p = Promise.reject(e); }
      p.catch(function (e) {
        var code = e && e.code;
        if (code === 'not_granted' || code === 'unavailable') {
          S.flags.micOff = true;
          if (KK.toast) KK.toast('이 기기에서는 말하기를 쓸 수 없어요. 글자로 적어 주세요.');
        }
        MIC.on = false;
        if (target.onState) target.onState('idle', code || 'error');
        KK.emit();
      });
    },
    stop: function () {
      var d = KK.caps.dictation;
      if (!d && rec) {
        var r = rec;
        return new Promise(function (resolve) {
          var prev = r.onend;
          r.onend = function () { if (prev) prev(); resolve(); };
          try { r.stop(); } catch (e) { resolve(); }
          setTimeout(resolve, 1500);
        });
      }
      if (!d || !MIC.on) return Promise.resolve();
      return d.stop().catch(function () {});
    }
  });

  /* ---------- AI 도슨트 ---------- */
  var FALLBACK_Q = ['이 작품에는 무엇이 있어?', '가장 마음에 드는 곳은 어디야?', '이 작품 속에서는 무슨 일이 일어나고 있어?'];
  var ASK_RULES = [
    '너는 유치원 미술관의 다정한 AI 도슨트야. 사진은 만 5세 유아가 만든 미술 작품이야.',
    '작가(유아)가 자기 작품을 스스로 소개할 수 있도록, 작품에 대해 묻는 열린 질문을 한 번에 하나씩 해 줘. 질문은 모두 3번이야.',
    '규칙:',
    '- 작품이 무엇인지, 무슨 뜻인지 네가 단정하지 마. 보이는 색, 모양, 자리를 짚어서 물어봐. (예: "여기 파란색 동그라미는 뭐야?")',
    '- 잘했다, 예쁘다 같은 평가하는 말 금지. 정답이 있는 질문 금지.',
    '- 만 5세가 알아듣는 아주 쉬운 말, 다정한 반말, 한 문장 25자 안팎.',
    '- 1번은 작품 전체, 2번은 눈에 띄는 부분, 3번은 작품 속 이야기나 기분을 묻기.',
    '- 2번과 3번은 아이가 앞에서 한 대답을 이어받아 물어도 좋아. 아이의 말을 고치거나 평가하지는 마.',
    '- 답은 질문 한 문장만. 번호, 따옴표, 다른 말은 쓰지 마.'
  ].join('\n');
  var OFF_CODES = { not_granted: 1, sampling_disabled: 1, not_declared: 1, capability_disabled: 1, capability_removed: 1 };

  function tidyQuestion(text) {
    var line = String(text || '').split('\n').map(function (s) { return s.trim(); }).filter(Boolean)[0] || '';
    line = line.replace(/^\s*(질문\s*)?\d+\s*(번)?\s*[.):：:]\s*/, '').replace(/^["'“”‘’「」]+|["'“”‘’「」]+$/g, '').trim();
    return line.slice(0, 80);
  }

  var AI = (KK.ai = {
    sees: null,
    ok: function () { return !!KK.caps.sample && !S.flags.aiOff; },
    canSee: function () {
      if (AI.sees !== null) return Promise.resolve(AI.sees);
      var sample = KK.caps.sample;
      if (!sample || !sample.limits) return Promise.resolve(false);
      return sample.limits().then(function (l) { AI.sees = !!(l && l.images); return AI.sees; }, function () { return false; });
    },
    note: function (e) {
      if (e && OFF_CODES[e.code]) { S.flags.aiOff = true; KK.emit(); }
    },
    msg: function (e) {
      var c = e && e.code;
      if (c === 'rate_limited') return 'AI가 잠깐 쉬어야 해요. 조금 뒤에 다시 눌러 주세요.';
      if (OFF_CODES[c]) return '이 기기에서는 AI를 쓸 수 없어요.';
      if (c === 'refused' || c === 'image_rejected') return 'AI가 이 사진으로는 질문을 만들지 못했어요.';
      if (c === 'invalid_json' || c === 'empty_completion') return 'AI의 대답이 이상해요. 다시 눌러 주세요.';
      if (c === 'session_expired') return '로그인이 풀렸어요. 다시 로그인해 주세요.';
      return 'AI와 연결이 안 됐어요. 다시 눌러 주세요.';
    },
    // 작품을 보고 다음 질문 하나를 만든다. 안 되면 미리 정해 둔 열린 질문을 쓴다.
    nextQuestion: function (work, qa) {
      var n = qa.length;
      var plain = { text: FALLBACK_Q[n] || FALLBACK_Q[2], ai: false };
      if (!AI.ok()) return Promise.resolve(plain);
      return Promise.all([KK.media.blobFor(work), AI.canSee()]).then(function (r) {
        var blob = r[0];
        if (!blob || !r[1]) return plain;
        var title = String(S.exhibit.title || '').trim().slice(0, 60);
        var rules = ASK_RULES + (title ? '\n- 전시 제목: ' + title : '');
        var turns = [];
        if (!n) {
          turns.push({ role: 'user', content: rules + '\n\n이제 1번 질문을 해 줘.' });
        } else {
          turns.push({ role: 'user', content: rules + '\n\n이제 1번 질문을 해 줘.' });
          qa.forEach(function (x, i) {
            turns.push({ role: 'assistant', content: x.q || FALLBACK_Q[i] });
            turns.push({
              role: 'user',
              content: '아이의 대답: ' + ((x.a || '').trim() || '(대답하지 않았어)') + '\n\n이제 ' + (i + 2) + '번 질문을 해 줘.'
            });
          });
        }
        return KK.caps.sample(turns, { images: [blob], modelTier: 'quick', cache: false }).then(function (res) {
          var q = tidyQuestion(res && res.text);
          return q ? { text: q, ai: true } : plain;
        }, function (e) {
          AI.note(e);
          return plain;
        });
      }).catch(function () { return plain; });
    },
    // 전시 주제를 함께 정할 때: 열린 질문 3개와 참고용 제목 4개
    themeIdeas: function (interest, titles) {
      var sample = KK.caps.sample;
      if (!sample) return Promise.reject({ code: 'not_granted' });
      var lines = [
        "너는 유치원 미술관의 다정한 AI 도슨트야. 만 5세 유아들이 '꼬마 큐레이터'가 되어 우리 반 미술 전시의 주제와 제목을 스스로 정하려고 해.",
        '아이들이 자기 생각을 떠올리도록 돕는 열린 질문 3개와, 참고용 전시 제목 예시 4개를 만들어 줘.',
        '규칙:',
        '- 만 5세가 알아듣는 아주 쉬운 말, 다정한 반말(예: "~는 뭐야?", "~했던 적 있어?")',
        '- 질문은 한 문장, 25자 안팎. 정답이 있는 질문이나 평가하는 말(잘했다, 예쁘다) 금지',
        '- 제목은 12자 이내, 아이 말투처럼 따뜻하게'
      ];
      interest = String(interest || '').trim().slice(0, 200);
      if (interest) lines.push('- 요즘 우리 반이 좋아하는 것: ' + interest);
      titles = (titles || []).filter(Boolean).slice(0, 12);
      if (titles.length) lines.push('- 이미 모은 작품 이름: ' + titles.join(', '));
      lines.push('JSON 하나로만 답해: {"questions":["..","..",".."],"titles":["..","..","..",".."]}');
      return sample.json(lines.join('\n'), { modelTier: 'quick', cache: false }).then(function (v) {
        var qs = (v && Array.isArray(v.questions) ? v.questions : []).map(String).filter(Boolean).slice(0, 3);
        var ts = (v && Array.isArray(v.titles) ? v.titles : []).map(String).filter(Boolean).slice(0, 4);
        if (!qs.length && !ts.length) throw { code: 'invalid_json' };
        return { questions: qs, titles: ts };
      }, function (e) {
        AI.note(e);
        throw e;
      });
    },
    // 수업 전에 기기마다 한 번: 허락 창을 미리 띄우고 대답이 오는지 본다
    ping: function () {
      var sample = KK.caps.sample;
      if (!sample) return Promise.reject({ code: 'not_granted' });
      return sample('"준비됐어요"라고만 답해 줘.', { modelTier: 'quick', cache: false }).then(function (r) {
        return !!(r && r.text);
      }, function (e) { AI.note(e); throw e; });
    }
  });

  /* ---------- 효과음: 파일 없이 만든다 ---------- */
  var ctx = null;
  function audio() {
    if (ctx) return ctx;
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ctx = null; }
    return ctx;
  }
  function tone(freq, start, len, gain, type, slideTo) {
    var c = audio();
    if (!c) return;
    var t = c.currentTime + start;
    var o = c.createOscillator();
    var g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + len);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g);
    g.connect(c.destination);
    o.start(t);
    o.stop(t + len + 0.02);
  }
  KK.sfx = {
    on: true,
    play: function (fn) {
      if (!KK.sfx.on) return;
      try {
        var c = audio();
        if (!c) return;
        if (c.state === 'suspended' && c.resume) c.resume();
        fn();
      } catch (e) { /* 소리가 안 나도 그대로 쓴다 */ }
    },
    click: function () { KK.sfx.play(function () { tone(1500, 0, 0.07, 0.16, 'square', 260); }); },
    bell: function () { KK.sfx.play(function () { tone(1047, 0, 0.7, 0.14); tone(1568, 0.02, 0.5, 0.07); }); }
  };
})();
