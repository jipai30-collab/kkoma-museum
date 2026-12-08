/* 예시 전시: 화면을 미리 볼 때 쓰는 임시 내용. 그림은 간단한 도형으로 그린다. */
(function (root) {
  'use strict';

  var INK = '#2a2f3a';
  function svg(body) {
    return "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 300' width='400' height='300'>" + body + '</svg>';
  }
  function flower(x, y, color) {
    var out = '', pts = [[0, -15], [14, -5], [9, 12], [-9, 12], [-14, -5]];
    pts.forEach(function (p) {
      out += "<circle cx='" + (x + p[0]) + "' cy='" + (y + p[1]) + "' r='11' fill='" + color + "' stroke='" + INK + "' stroke-width='2.5'/>";
    });
    return out + "<circle cx='" + x + "' cy='" + y + "' r='8' fill='#ffcb3d' stroke='" + INK + "' stroke-width='2.5'/>";
  }
  function dots(list, r, fill) {
    return list.map(function (p) {
      return "<circle cx='" + p[0] + "' cy='" + p[1] + "' r='" + r + "' fill='" + fill + "' stroke='" + INK + "' stroke-width='3'/>";
    }).join('');
  }
  function leaf(x, y, turn, color) {
    return "<g transform='translate(" + x + ' ' + y + ') rotate(' + turn + ")'><ellipse rx='34' ry='20' fill='" + color + "' stroke='" + INK + "' stroke-width='3'/>" +
      "<path d='M-34 0h68' stroke='" + INK + "' stroke-width='2.5'/></g>";
  }
  function twinkle(x, y, s) {
    var a = Math.round(s * 3) / 10, b = Math.round(s * 7) / 10;
    return "<path d='M" + x + ' ' + (y - s) + 'l' + a + ' ' + b + ' ' + b + ' ' + a + ' ' + (-b) + ' ' + a + ' ' + (-a) + ' ' + b + ' ' +
      (-a) + ' ' + (-b) + ' ' + (-b) + ' ' + (-a) + ' ' + b + ' ' + (-a) + "z' fill='#ffe9a0'/>";
  }

  var PICS = {
    flowers: svg(
      "<rect width='400' height='300' fill='#fffdf4'/>" +
      "<rect y='212' width='400' height='88' fill='#9fd18a'/>" +
      "<circle cx='338' cy='56' r='30' fill='#ffcb3d' stroke='" + INK + "' stroke-width='3'/>" +
      "<g stroke='#3f9b4b' stroke-width='5' stroke-linecap='round'><path d='M70 240V160'/><path d='M150 226V134'/><path d='M228 244V156'/><path d='M304 230V140'/></g>" +
      flower(70, 150, '#f48fb1') + flower(150, 124, '#b39ddb') + flower(228, 146, '#ff8a65') + flower(304, 130, '#f06292') +
      "<path d='M190 70l-26-18v36zM190 70l26-18v36z' fill='#7cc6ec' stroke='" + INK + "' stroke-width='3' stroke-linejoin='round'/>"
    ),
    sea: svg(
      "<rect width='400' height='300' fill='#cfeaf7'/>" +
      "<circle cx='80' cy='70' r='34' fill='#ffcb3d' stroke='" + INK + "' stroke-width='3'/>" +
      "<rect y='150' width='400' height='150' fill='#3f8fd6'/>" +
      "<g fill='none' stroke='#bfe3f7' stroke-width='5' stroke-linecap='round'>" +
      "<path d='M-10 192q25-18 50 0t50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0'/>" +
      "<path d='M-30 228q25-18 50 0t50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0'/>" +
      "<path d='M-10 264q25-18 50 0t50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0'/></g>" +
      "<path d='M285 150V100' stroke='" + INK + "' stroke-width='4' stroke-linecap='round'/>" +
      "<path d='M289 106l30 36h-30z' fill='#ffffff' stroke='" + INK + "' stroke-width='3' stroke-linejoin='round'/>" +
      "<path d='M246 150h78l-16 24h-46z' fill='#e4523b' stroke='" + INK + "' stroke-width='3' stroke-linejoin='round'/>"
    ),
    tree: svg(
      "<rect width='400' height='300' fill='#fffdf4'/>" +
      "<rect y='238' width='400' height='62' fill='#a9d48f'/>" +
      "<rect x='186' y='168' width='28' height='84' fill='#8a5a3a' stroke='" + INK + "' stroke-width='3'/>" +
      dots([[200, 108], [150, 150], [250, 150]], 56, '#5faf5a') +
      dots([[176, 92], [216, 82], [200, 126], [142, 150], [238, 146], [266, 168], [168, 176]], 12, '#3f7be0')
    ),
    rain: svg(
      "<rect width='400' height='300' fill='#dce6f0'/>" +
      "<g stroke='#5b8fd6' stroke-width='4' stroke-linecap='round'>" +
      "<path d='M60 110l-8 22M110 124l-8 22M300 112l-8 22M346 130l-8 22M52 176l-8 22M330 190l-8 22M96 214l-8 22'/></g>" +
      "<path d='M96 86a26 26 0 0 1 8-51 38 38 0 0 1 70-4 30 30 0 0 1 22 55z' fill='#f7f9fc' stroke='" + INK + "' stroke-width='3' stroke-linejoin='round'/>" +
      "<ellipse cx='110' cy='276' rx='54' ry='10' fill='#9dbbe0'/><ellipse cx='296' cy='282' rx='40' ry='8' fill='#9dbbe0'/>" +
      "<path d='M200 196v58q0 16-15 16' fill='none' stroke='" + INK + "' stroke-width='5' stroke-linecap='round'/>" +
      "<path d='M118 198a82 74 0 0 1 164 0z' fill='#ffcb3d' stroke='" + INK + "' stroke-width='3' stroke-linejoin='round'/>"
    ),
    rainbow: svg(
      "<rect width='400' height='300' fill='#fffdf4'/>" +
      "<g fill='none' stroke-width='18'>" +
      "<path d='M52 250a148 148 0 0 1 296 0' stroke='#e4523b'/>" +
      "<path d='M70 250a130 130 0 0 1 260 0' stroke='#ff9140'/>" +
      "<path d='M88 250a112 112 0 0 1 224 0' stroke='#ffcb3d'/>" +
      "<path d='M106 250a94 94 0 0 1 188 0' stroke='#5faf5a'/>" +
      "<path d='M124 250a76 76 0 0 1 152 0' stroke='#3f7be0'/></g>" +
      "<rect y='246' width='400' height='54' fill='#a9d48f'/>"
    ),
    snowman: svg(
      "<rect width='400' height='300' fill='#dcebf7'/>" +
      "<rect y='236' width='400' height='64' fill='#ffffff'/>" +
      "<g fill='#ffffff'><circle cx='50' cy='50' r='6'/><circle cx='116' cy='112' r='5'/><circle cx='332' cy='70' r='6'/><circle cx='296' cy='150' r='5'/>" +
      "<circle cx='70' cy='184' r='5'/><circle cx='352' cy='204' r='6'/><circle cx='176' cy='36' r='5'/><circle cx='252' cy='44' r='4'/></g>" +
      "<path d='M150 204l-38-26M250 204l38-26' stroke='#8a5a3a' stroke-width='5' stroke-linecap='round'/>" +
      "<circle cx='200' cy='214' r='58' fill='#ffffff' stroke='" + INK + "' stroke-width='3'/>" +
      "<circle cx='200' cy='128' r='42' fill='#ffffff' stroke='" + INK + "' stroke-width='3'/>" +
      "<rect x='170' y='56' width='60' height='36' fill='#3a4254' stroke='" + INK + "' stroke-width='3'/>" +
      "<rect x='152' y='88' width='96' height='11' rx='3' fill='#3a4254' stroke='" + INK + "' stroke-width='3'/>" +
      "<circle cx='186' cy='122' r='5' fill='" + INK + "'/><circle cx='214' cy='122' r='5' fill='" + INK + "'/>" +
      "<path d='M200 132l32 8-32 7z' fill='#ff9140' stroke='" + INK + "' stroke-width='2.5' stroke-linejoin='round'/>" +
      "<path d='M166 160q34 16 68 0' fill='none' stroke='#e4523b' stroke-width='11' stroke-linecap='round'/>" +
      "<circle cx='200' cy='200' r='5' fill='#e4523b'/><circle cx='200' cy='224' r='5' fill='#e4523b'/>"
    ),
    leaves: svg(
      "<rect width='400' height='300' fill='#fdf3df'/>" +
      "<path d='M16 50q160 44 368 4' fill='none' stroke='#8a5a3a' stroke-width='9' stroke-linecap='round'/>" +
      leaf(86, 116, 20, '#ff9140') + leaf(180, 152, -28, '#e4523b') + leaf(276, 118, 40, '#ffcb3d') + leaf(326, 200, -12, '#ff9140') +
      leaf(120, 226, 58, '#ffcb3d') + leaf(230, 240, 8, '#e4523b') + leaf(58, 262, -36, '#c9772e')
    ),
    night: svg(
      "<rect width='400' height='300' fill='#27325c'/>" +
      "<circle cx='304' cy='76' r='40' fill='#ffd95a' stroke='" + INK + "' stroke-width='3'/>" +
      "<circle cx='292' cy='66' r='7' fill='#f2c23e'/><circle cx='316' cy='92' r='5' fill='#f2c23e'/>" +
      twinkle(56, 60, 12) + twinkle(196, 46, 10) + twinkle(230, 138, 9) + twinkle(44, 150, 8) + twinkle(352, 168, 10) + twinkle(176, 104, 7) +
      "<path d='M0 300V236q100-50 200-10t200-16v90z' fill='#3d7a5a' stroke='" + INK + "' stroke-width='3' stroke-linejoin='round'/>" +
      "<rect x='84' y='160' width='70' height='54' fill='#f7d08a' stroke='" + INK + "' stroke-width='3'/>" +
      "<path d='M72 162l47-40 47 40z' fill='#e4523b' stroke='" + INK + "' stroke-width='3' stroke-linejoin='round'/>" +
      "<rect x='108' y='176' width='22' height='22' fill='#ffe9a0' stroke='" + INK + "' stroke-width='2.5'/>"
    )
  };
  // 예시 그림은 저장소에 넣지 않고 이름만 적어 둔다. 보여 줄 때 여기서 꺼낸다.
  var made = {};
  // 실제 작품 사진으로 바꾼 예시 (사진 크기도 함께)
  var FILES = {
    snowman: { src: 'img/demo-snowman.jpg', w: 640, h: 640 },
    leaves: { src: 'img/demo-leaves.jpg', w: 452, h: 605 }
  };
  function pic(key) {
    if (FILES[key]) return FILES[key].src;
    if (!PICS[key]) return '';
    return made[key] || (made[key] = 'data:image/svg+xml;utf8,' + encodeURIComponent(PICS[key]));
  }

  function build(now) {
    now = now || Date.now();
    var kids = [
      ['demo7', '이슬', 'heart:red'], ['demo8', '이솔', 'diamond:orange'], ['demo9', '아영', 'square:green'],
      ['demo1', '서연', 'flower:pink'], ['demo2', '민준', 'star:blue'], ['demo3', '하은', 'drop:sky'],
      ['demo4', '도윤', 'cloud:purple'], ['demo5', '지우', 'moon:yellow'], ['demo6', '시우', 'triangle:green']
    ];
    var children = {};
    kids.forEach(function (k, i) { children[k[0]] = { name: k[1], sym: k[2], n: i + 1, at: now + i, demo: true }; });

    function work(id, artist, pic, title, qa, done, i) {
      return {
        childId: id, artist: artist, title: title, qa: qa,
        words: done ? qa.map(function (x) { return x.a; }).filter(Boolean).join(' ') : '',
        status: done ? 'done' : 'draft', hidden: false, imgId: '', img: '', demoPic: pic, w: 400, h: 300,
        at: now + i, doneAt: done ? now + 100 + i : 0, demo: true
      };
    }
    var works = {
      demo1: work('demo1', '서연', 'flowers', '봄 꽃밭', [
        { q: '이 그림에는 무엇이 있어?', a: '꽃이 많이 피었어요.', done: true },
        { q: '위에 있는 파란 것은 뭐야?', a: '나비가 놀러 왔어요.', done: true },
        { q: '꽃밭에 가면 어떤 기분이야?', a: '기분이 좋아요.', done: true }], true, 1),
      demo2: work('demo2', '민준', 'tree', '파란 사과 나무', [
        { q: '이 나무에는 무엇이 달려 있어?', a: '파란 사과가 달렸어요.', done: true },
        { q: '사과는 왜 파란색으로 칠했어?', a: '사과가 파란색이면 더 시원할 것 같아요.', done: true },
        { q: '이 나무 옆에 있으면 어떨 것 같아?', a: '바람이 불 것 같아요.', done: true }], true, 2),
      demo3: work('demo3', '하은', 'sea', '여름 바다', [
        { q: '바다 위에 무엇이 떠 있어?', a: '빨간 배가 있어요.', done: true },
        { q: '배는 어디로 가고 있어?', a: '멀리 가 보고 싶어요.', done: true },
        { q: '바다를 보면 어떤 소리가 들려?', a: '철썩철썩 소리가 나요.', done: true }], true, 3),
      demo4: work('demo4', '도윤', 'rain', '비 오는 날', [
        { q: '하늘에서 무엇이 내려와?', a: '비가 와요.', done: true },
        { q: '노란 우산은 누구 거야?', a: '내 우산이에요.', done: true },
        { q: '비 오는 날에는 무엇을 했어?', a: '물웅덩이를 밟았어요.', done: true }], true, 4),
      demo5: work('demo5', '지우', 'rainbow', '', [
        { q: '여기 둥근 줄들은 뭐야?', a: '무지개예요.', done: true }], false, 5),
      demo7: work('demo7', '이슬', 'leaves', '가을 낙엽', [
        { q: '이 그림에는 무엇이 있어?', a: '낙엽이 좋아요.', done: true },
        { q: '머리에 붙인 건 뭐야?', a: '내 머리카락도 꼭 낙엽처럼 알록달록했으면 좋겠어요.', done: true },
        { q: '이 친구는 어떤 기분일까?', a: '', done: true }], true, 6),
      demo8: work('demo8', '이솔', 'snowman', '눈사람 친구', [
        { q: '이 그림에는 누가 서 있어?', a: '눈사람이 있어요.', done: true },
        { q: '머리 위에 있는 까만 것은 뭐야?', a: '춥지 말라고 모자를 씌워 줬어요.', done: true },
        { q: '눈사람이랑 무엇을 하고 싶어?', a: '같이 눈싸움하고 싶어요.', done: true }], true, 7),
      demo9: work('demo9', '아영', 'night', '별이 뜬 밤', [
        { q: '하늘에 무엇이 떠 있어?', a: '달이랑 별이 떠 있어요.', done: true },
        { q: '노란 달은 무엇을 보고 있어?', a: '우리 집을 보고 있어요.', done: true },
        { q: '밤하늘을 보면 어떤 기분이야?', a: '잠이 솔솔 와요.', done: true }], true, 8)
    };
    Object.keys(works).forEach(function (id) {
      var f = FILES[works[id].demoPic];
      if (f) { works[id].w = f.w; works[id].h = f.h; }
    });
    return {
      exhibit: {
        title: '내가 좋아하는 계절', interest: '', team: '해바라기반 꼬마 큐레이터들',
        greeting: '우리 미술관에 온 걸 환영해요! 천천히 보고 궁금한 건 물어봐 주세요.',
        style: 'modern', light: 'bright', order: ['demo7', 'demo8', 'demo9', 'demo1', 'demo3', 'demo2', 'demo4'], ideas: null, pin: '', demo: true
      },
      children: children,
      works: works,
      questions: {
        demoq1: { workId: 'demo2', text: '이 사과는 왜 파란색이야?', answer: '시원해 보이라고 파란색으로 칠했어.', at: now + 200 },
        demoq2: { workId: 'demo8', text: '눈사람 이름은 뭐야?', answer: '', at: now + 201 }
      },
      reacts: {
        demor1: { workId: 'demo2', kind: 'heart', at: now + 300 }, demor2: { workId: 'demo2', kind: 'heart', at: now + 301 },
        demor3: { workId: 'demo2', kind: 'wow', at: now + 302 }, demor4: { workId: 'demo1', kind: 'heart', at: now + 303 },
        demor5: { workId: 'demo3', kind: 'wow', at: now + 304 }, demor6: { workId: 'demo7', kind: 'heart', at: now + 305 },
        demor7: { workId: 'demo7', kind: 'wow', at: now + 306 }, demor8: { workId: 'demo8', kind: 'wow', at: now + 307 },
        demor9: { workId: 'demo9', kind: 'heart', at: now + 308 }
      }
    };
  }

  var DEMO = { build: build, pic: pic, FILES: FILES };
  if (typeof module !== 'undefined' && module.exports) module.exports = DEMO;
  if (root && root.KK && !root.KK.failed) root.KK.DEMO = DEMO;
})(typeof window !== 'undefined' ? window : null);
