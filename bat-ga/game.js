/* ===== Ném Vòng Bắt Gà – logic game =====
   Chế độ: cổ điển (qua màn), theo giờ (90 giây), 2 người đấu (chung một đàn gà).
   Ném vòng: nhấn giữ, hất tay về phía con gà rồi thả. Hất càng mạnh vòng bay càng xa. */
'use strict';

(() => {
  const $ = (id) => document.getElementById(id);
  const screen = $('screen');
  const sctx = screen.getContext('2d');
  // thế giới game (pixel thật), dùng chung cho mọi khung nhìn
  const low = document.createElement('canvas');
  const ctx = low.getContext('2d');
  // bản sao cho từng khung nhìn (vẽ thêm phần riêng của mỗi người)
  const vlow = document.createElement('canvas');
  const vctx = vlow.getContext('2d');

  let W = 240, H = 180, SCALE = 4, DPR = 1;
  let grassTop = 140, groundY = 150;
  let bg = null, fg = null;

  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[(Math.random() * arr.length) | 0];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const store = {
    num(k) { try { return +(localStorage.getItem(k) || 0); } catch (e) { return 0; } },
    set(k, v) { try { localStorage.setItem(k, String(v)); } catch (e) { /* bỏ qua */ } },
  };
  const fmt = (n) => n.toLocaleString('vi-VN');
  const fmtTime = (t) => { const s = Math.ceil(t); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

  const TYPES = {
    hen:     { score: 500,  speed: 42 },
    rooster: { score: 1000, speed: 62 },
    golden:  { score: 2500, speed: 88 },
    // gà siêu anh hùng: ném trúng 2 lần, điểm nhân đôi
    cap:     { score: 1000, speed: 66, hp: 2, mult: 2, name: 'Gà Đội Trưởng' },
    iron:    { score: 1000, speed: 74, hp: 2, mult: 2, name: 'Gà Người Sắt' },
    spider:  { score: 1000, speed: 80, hp: 2, mult: 2, name: 'Gà Người Nhện' },
    // boss cuối lượt: ném trúng 5 lần, sống 10 giây
    beo:     { score: 10000, speed: 46, hp: 5, size: 2, name: 'BEO' },
    nhot:    { score: 10000, speed: 46, hp: 5, size: 2, name: 'NHÓT' },
  };
  const HERO_CHANCE = 0.05;
  const BOSS_LIFE = 10;
  const BOSS_RINGS = 8;        // chế độ cổ điển: số vòng cho lượt boss
  const VS_LEN = 90;           // 2 người đấu: 90 giây
  const TIME_LEN = 45;         // ném theo giờ: 45 giây
  const TIME_TOTAL = 200;      // ném theo giờ: tổng số gà trong cả lượt
  const TIME_LIFE = 3;         // mỗi con gà chỉ ở lại 3 giây
  const modeLen = () => (S.mode === 'time' ? TIME_LEN : VS_LEN);
  const FLICK = 0.32;          // hất 1 chiều cao màn hình/giây → vòng bay ~1/3 màn hình
  const RING_COL = [['#f8c800', '#e02010'], ['#ffffff', '#2068f8']];
  // 2 người: mỗi người thuộc một đội; màu vòng, màu chữ theo đội
  const TEAMS = [
    { name: 'Beo', css: '#fc7460' },
    { name: 'Nhót', css: '#68a8fc' },
  ];
  let p1Team = store.num('batga_team') === 1 ? 1 : 0;   // đội của người 1; người 2 là đội còn lại
  const teamOf = (player) => (S.mode === 'versus' ? (player === 0 ? p1Team : 1 - p1Team) : 0);
  const teamName = (player) => 'Đội ' + TEAMS[teamOf(player)].name;

  const TAUNTS = ['Lêu lêu!', 'Hụt rồi nhé!', 'Bắt được tui đâu!', 'Cục ta cục tác!', 'Lêu lêu ~'];
  const DOG_LINES = ['Hứ!', 'Chậc chậc...', 'Tay mơ quá!', 'Gà thôi mà cũng hụt?', 'Ném thế à?', 'Haizz...'];

  /* ================= Khung nhìn (1 người: 1 khung, 2 người: 2 khung) ================= */
  let views = [];
  let layout = 'opposite';            // 2 người: side (chung màn hình, máy tính) | opposite (đối diện, iPad)
  const viewsEl = $('views');

  function makeView(player) {
    const el = document.createElement('div');
    el.className = 'view';
    el.innerHTML = '<div class="vtag"></div><div class="vbub"></div><div class="vmsg hidden"></div><div class="vhud"></div>';
    viewsEl.appendChild(el);
    return {
      player, el, hintT: 0,
      hud: el.querySelector('.vhud'), bub: el.querySelector('.vbub'),
      msg: el.querySelector('.vmsg'), tag: el.querySelector('.vtag'),
      x: 0, y: 0, w: 0, h: 0, rot: 0, m: [1, 0, 0, 1, 0, 0], pw: 0, ph: 0,
    };
  }

  function setupViews(mode) {
    clearBubbles();
    viewsEl.innerHTML = '';
    views = mode === 'versus' && !shared() ? [makeView(0), makeView(1)] : [makeView(0)];
    document.body.classList.toggle('vs', views.length > 1);
    document.body.classList.toggle('menu', mode === 'menu');
    views.forEach((v) => buildHud(v, mode));
    resize();
  }

  // đặt khung nhìn vào màn hình; rot = hướng người chơi nhìn (0, 90, 180, 270)
  function place(v, x, y, w, h, rot) {
    Object.assign(v, { x, y, w, h, rot });
    let m;
    if (rot === 0) m = [1, 0, 0, 1, x, y];
    else if (rot === 180) m = [-1, 0, 0, -1, x + w, y + h];
    else if (rot === 90) m = [0, 1, -1, 0, x + w, y];   // người ngồi cạnh trái
    else m = [0, -1, 1, 0, x, y + h];                    // người ngồi cạnh phải
    v.m = m;
    const sideways = rot === 90 || rot === 270;
    v.pw = sideways ? h : w;
    v.ph = sideways ? w : h;
    v.el.style.width = v.pw + 'px';
    v.el.style.height = v.ph + 'px';
    v.el.style.transform = 'matrix(' + m.join(',') + ')';
    v.el.classList.toggle('single', views.length === 1);
  }

  function layoutViews() {
    const vw = window.innerWidth, vh = window.innerHeight;
    if (views.length === 1) { place(views[0], 0, 0, vw, vh, 0); return; }
    if (vh >= vw) {
      // máy dựng đứng: người 1 ngồi phía trên (quay ngược), người 2 phía dưới
      const hh = Math.floor(vh / 2);
      place(views[0], 0, 0, vw, hh, 180);
      place(views[1], 0, hh, vw, vh - hh, 0);
    } else {
      // máy nằm ngang: hai người ngồi ở hai đầu máy
      const hw = Math.floor(vw / 2);
      place(views[0], 0, 0, hw, vh, 90);
      place(views[1], hw, 0, vw - hw, vh, 270);
    }
  }

  function resize() {
    if (!views.length) return;
    DPR = Math.min(window.devicePixelRatio || 1, 3);
    layoutViews();
    const v0 = views[0];
    const devW = Math.round(v0.pw * DPR), devH = Math.round(v0.ph * DPR);
    // cạnh nhỏ của mỗi khung ≈ 180 pixel game; hệ số phóng nguyên → pixel sắc nét
    SCALE = Math.max(1, Math.round(Math.min(devW, devH) / 180));
    W = Math.ceil(devW / SCALE);
    H = Math.ceil(devH / SCALE);
    low.width = vlow.width = W;
    low.height = vlow.height = H;
    screen.width = Math.round(window.innerWidth * DPR);
    screen.height = Math.round(window.innerHeight * DPR);
    screen.style.width = window.innerWidth + 'px';
    screen.style.height = window.innerHeight + 'px';

    const hudCss = v0.hud.offsetHeight;
    groundY = H - Math.ceil(hudCss * DPR / SCALE) - 4;
    grassTop = groundY - 16;
    ({ bg, fg } = Scene.build(W, H, grassTop, groundY));
    for (const c of S.chickens) {
      c.x = clamp(c.x, 12, W - 12);
      if (c.state === 'fly') c.y = clamp(c.y, 14, grassTop - 6);
    }
    KB.x = clamp(KB.x || W / 2, 8, W - 8);
    KB.y = clamp(KB.y || H * 0.4, 8, grassTop - 4);
  }

  /* ================= Trạng thái ================= */
  const newPlayer = () => ({ score: 0, caught: 0, combo: 0, best: 0 });
  const S = {
    mode: 'menu', state: 'menu', paused: false,
    round: 1, results: [], next: 0, rings: 3, waveTime: 0, waveMax: 1,
    timeLeft: 0, elapsed: 0, spawnT: 0, lastTick: 0, lastTaunt: 0,
    players: [newPlayer(), newPlayer()],
    chickens: [], thrown: [], parts: [], pops: [], poops: [], spawned: 0, dog: null, timer: 0, flash: 0,
    hiClassic: store.num('batga_hi'), hiTime: store.num('batga_hi_time'),
  };
  const KB = { x: 0, y: 0, charging: false, t: 0 };   // người chơi bàn phím (2 người, cạnh nhau)
  const keys = new Set();
  const drags = new Map();                              // pointerId → đang cầm vòng

  const timed = () => S.mode === 'time' || S.mode === 'versus';
  // 2 người trên máy tính: một màn hình chung, người 1 (bàn phím) ném từ góc trái, người 2 (chuột) từ nửa phải
  function shared() { return S.mode === 'versus' && layout === 'side'; }
  const KB_ORIGIN = () => ({ x: Math.round(W * 0.22), y: groundY - 4 });
  function need() { return Math.min(9, 6 + Math.floor((S.round - 1) / 2)); }
  function speedMul() {
    if (S.mode === 'classic') return Math.min(2.1, 1 + 0.12 * (S.round - 1));
    if (timed()) return 0.9 + 0.6 * Math.min(1, S.elapsed / modeLen());
    return 0.8;
  }
  function comboMult(c) { return c >= 10 ? 4 : c >= 6 ? 3 : c >= 3 ? 2 : 1; }

  function chooseType() {
    const lvl = S.mode === 'classic' ? S.round : 1 + S.elapsed / 20;
    const r = Math.random();
    const pg = Math.min(0.15, 0.06 + 0.012 * lvl);
    const pr = Math.min(0.45, 0.25 + 0.04 * lvl);
    if (Math.random() < HERO_CHANCE) return pick(['cap', 'iron', 'spider']);
    if (r < pg) return 'golden';
    if (r < pg + pr) return 'rooster';
    return 'hen';
  }

  function makeChicken(idx, demo = false) {
    const type = demo ? pick(['hen', 'rooster', 'golden']) : chooseType();
    const sp = TYPES[type].speed * speedMul();
    const ang = rand(-Math.PI * 0.85, -Math.PI * 0.15);
    return {
      idx, type, demo,
      x: rand(30, W - 30), y: grassTop + 10,
      vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, speed: sp,
      state: 'rise', t: 0, turnT: rand(0.5, 1.5), anim: rand(0, 1),
      face: Math.random() < 0.5 ? -1 : 1, ring: null,
      life: S.mode === 'time' && !demo ? TIME_LIFE : timed() ? Math.max(4, rand(6, 9) - S.elapsed * 0.03) : null,
      hp: TYPES[type].hp || 1, maxHp: TYPES[type].hp || 1, size: 1, hurtT: 0, tags: null,
    };
  }

  // boss Beo hoặc Nhót: to gấp đôi, đội vương miện, ném 5 lần mới bắt được
  function makeBoss(type = pick(['beo', 'nhot']), side = 0) {
    const c = makeChicken(-1);
    const sp = TYPES[type].speed * speedMul();
    Object.assign(c, {
      type, boss: true, size: 2, hp: 5, maxHp: 5, speed: sp,
      x: side ? W / 2 + side * W / 4 : W / 2 + rand(-W / 5, W / 5),
      vx: (side || (Math.random() < 0.5 ? -1 : 1)) * sp * 0.6, vy: -sp * 0.8,
      life: timed() ? BOSS_LIFE : null,
    });
    c.tags = say(c, 'BOSS ' + TYPES[type].name, BOSS_LIFE + 2, -37, null, 'name');
    S.bossOut = true;
    Sfx.boss();
    return c;
  }

  function resetWorld() {
    S.chickens = []; S.thrown = []; S.parts = []; S.pops = []; S.poops = []; S.dog = null; S.spawned = 0; S.bossOut = false;
    S.players = [newPlayer(), newPlayer()];
    drags.clear(); KB.charging = false;
    clearBubbles();
  }

  /* ================= Chế độ cổ điển ================= */
  function startClassic() {
    S.mode = 'classic';
    setupViews('classic');
    resetWorld();
    $('modeLabel').textContent = 'MÀN 1';
    S.round = 1;
    startRound();
  }

  function startRound() {
    S.results = new Array(10).fill(null);
    S.next = 0; S.bossOut = false; S.bossCaught = false; S.ringsMax = 3;
    S.chickens = []; S.thrown = []; S.dog = null;
    $('modeLabel').textContent = 'MÀN ' + S.round;
    updateHud();
    viewMsg('MÀN ' + S.round, 'Cần bắt ' + need() + '/10 con gà');
    Sfx.roundStart();
    S.state = 'intro'; S.timer = 1.8;
  }

  function startWave() {
    const n = S.round >= 3 && S.next <= 8 ? 2 : 1;
    S.chickens = [];
    for (let i = 0; i < n; i++) S.chickens.push(makeChicken(S.next + i));
    S.next += n;
    S.rings = S.ringsMax = 3;
    S.waveMax = S.waveTime = Math.max(4.5, 8 - 0.35 * (S.round - 1)) + (n === 2 ? 1.5 : 0);
    S.state = 'play';
    Sfx.cluck();
    updateHud();
  }

  // cuối mỗi màn cổ điển: boss bay ra 10 giây, có 8 vòng
  function startBossWave() {
    S.chickens = [makeBoss()];
    S.rings = S.ringsMax = BOSS_RINGS;
    S.waveMax = S.waveTime = BOSS_LIFE;
    S.state = 'play';
    updateHud();
  }

  function endWave() {
    if (S.chickens.some((c) => c.escaped)) {
      S.state = 'dog';
      S.dog = { x: W / 2, y: grassTop + 30, t: 0, mood: Math.random() < 0.5 ? 'sneer' : 'sneer2', line: pick(DOG_LINES), said: false };
      S.timer = 2.2;
    } else {
      S.state = 'wavePause';
      S.timer = 0.7;
    }
  }

  function afterWave() {
    S.dog = null;
    clearBubbles();
    if (S.next < 10) startWave();
    else if (!S.bossOut) startBossWave();
    else endRound();
  }

  function endRound() {
    const caught = S.results.filter(Boolean).length;
    if (caught >= need() || S.bossCaught) {
      let sub = 'Bắt được ' + caught + '/10 con';
      if (S.bossCaught && caught < need()) sub = 'Bắt được BOSS, qua màn luôn!';
      if (caught === 10) {
        const bonus = 10000 * Math.min(S.round, 5);
        S.players[0].score += bonus;
        sub = 'HOÀN HẢO! Thưởng ' + fmt(bonus) + ' điểm';
        Sfx.perfect();
      }
      updateHud();
      viewMsg('QUA MÀN!', sub);
      Sfx.roundClear();
      S.state = 'roundEnd'; S.timer = 2.4;
    } else {
      const score = S.players[0].score;
      const newHi = score > S.hiClassic;
      if (newHi) { S.hiClassic = score; store.set('batga_hi', score); }
      S.state = 'over';
      S.dog = { x: W / 2, y: grassTop + 30, t: 0, mood: 'laugh', line: 'Ha ha ha! Về tập thêm đi!', said: false, stay: true };
      Sfx.gameOver();
      showResults(2200, 'THUA RỒI!', [
        'Màn ' + S.round + ': bắt được ' + caught + '/10 con, cần ' + need() + ' con.',
      ], score, newHi ? '★ KỶ LỤC MỚI! ★' : 'KỶ LỤC: ' + fmt(S.hiClassic));
    }
  }

  function updateClassic(dt) {
    if (S.state === 'play') {
      S.waveTime -= dt;
      // vòng còn đang bay hoặc đang rơi (còn cơ hội trúng) thì chưa hết lượt
      const inAir = S.thrown.some((r) => r.state === 'fly' || (r.state === 'drop' && r.y < grassTop));
      if (S.waveTime <= 0 || (S.rings <= 0 && !inAir)) {
        let changed = false;
        for (const c of S.chickens) {
          if (c.state === 'fly' || c.state === 'rise') { startTaunt(c); if (c.idx >= 0) S.results[c.idx] = false; changed = true; }
        }
        if (changed) updateHud();
      }
      if (S.chickens.every((c) => c.state === 'landed' || c.state === 'gone')) endWave();
    } else if (S.state === 'intro') {
      S.timer -= dt;
      if (S.timer <= 0) { hideViewMsg(); startWave(); }
    } else if (S.state === 'wavePause' || S.state === 'dog') {
      S.timer -= dt;
      if (S.timer <= 0) afterWave();
    } else if (S.state === 'roundEnd') {
      S.timer -= dt;
      if (S.timer <= 0) { hideViewMsg(); S.round++; startRound(); }
    }
  }

  /* ================= Theo giờ & 2 người ================= */
  function startTimed(mode) {
    S.mode = mode;
    setupViews(mode);
    resetWorld();
    $('modeLabel').textContent = mode === 'time' ? 'THEO GIỜ' : '2 NGƯỜI';
    S.timeLeft = modeLen(); S.elapsed = 0; S.spawnT = 0; S.lastTick = 0; S.spawned = 0;
    KB.x = W / 2; KB.y = H * 0.4;
    S.state = 'countdown'; S.timer = 3.6; S.lastCount = 0;
    updateHud();
  }

  function updateTimed(dt) {
    if (S.state === 'countdown') {
      S.timer -= dt;
      const n = Math.ceil(S.timer - 0.6);
      if (n > 0 && n !== S.lastCount) { S.lastCount = n; viewMsg(String(n), S.mode === 'versus' ? teamName(0) + ' đấu ' + teamName(1) : 'Hất tay để ném vòng!'); Sfx.countBeep(); }
      if (n <= 0 && S.lastCount !== 0) { S.lastCount = 0; viewMsg('BẮT!'); Sfx.go(); }
      if (S.timer <= 0) { hideViewMsg(); S.state = 'play'; }
      return;
    }
    if (S.state === 'play') {
      S.timeLeft -= dt; S.elapsed += dt;
      const sec = Math.ceil(S.timeLeft);
      if (sec <= 10 && sec !== S.lastTick && sec > 0) { S.lastTick = sec; Sfx.tick(); }
      S.spawnT -= dt;
      if (!S.bossOut && S.timeLeft <= BOSS_LIFE) {
        // 2 người: cả Beo lẫn Nhót cùng bay ra
        if (S.mode === 'versus') S.chickens.push(makeBoss('beo', -1), makeBoss('nhot', 1));
        else S.chickens.push(makeBoss());
      }
      if (S.mode === 'time') {
        // 200 con gà rải đều trong thời gian còn lại
        const remaining = TIME_TOTAL - S.spawned;
        if (remaining > 0 && S.spawnT <= 0) {
          S.chickens.push(makeChicken(-1));
          S.spawned++;
          S.spawnT = Math.max(0.05, S.timeLeft / remaining) * rand(0.5, 1.5);
          if (Math.random() < 0.15) Sfx.cluck();
        }
        const flying = S.chickens.some((c) => catchable(c));
        if (S.spawned >= TIME_TOTAL && !flying) { endTimed(); }
      } else {
        const target = Math.min(5, 3 + Math.floor(S.elapsed / 30)) + 1;
        const alive = S.chickens.filter(catchable).length;
        if (alive < target && S.spawnT <= 0) {
          S.chickens.push(makeChicken(-1));
          S.spawnT = rand(0.3, 0.9);
          if (Math.random() < 0.4) Sfx.cluck();
        }
      }
      if (S.state === 'play' && S.timeLeft <= 0) { S.timeLeft = 0; endTimed(); }
      updateHud();
    } else if (S.state === 'end') {
      S.timer -= dt;
      if (S.timer <= 0 && !S.shown) { S.shown = true; S.mode === 'versus' ? showVersusResults() : showTimeResults(); }
    }
    S.chickens = S.chickens.filter((c) => c.state !== 'landed' && c.state !== 'gone');
  }

  function endTimed() {
    S.state = 'end'; S.timer = 2.4; S.shown = false;
    drags.clear(); KB.charging = false;
    for (const c of S.chickens) if (c.state === 'fly' || c.state === 'rise') { if (S.mode === 'time') startPoop(c); else startTaunt(c); }
    let line, mood = 'sneer';
    if (S.mode === 'versus') {
      const [a, b] = S.players;
      line = a.score === b.score ? 'Hoà à? Hai người đều tay mơ!' : 'Hứ! Thắng thì cũng thường thôi.';
      Sfx.win();
    } else {
      const n = S.players[0].caught;
      if (n < 20) { mood = 'laugh'; line = 'Ha ha! Có ' + n + ' con thôi á?'; Sfx.gameOver(); }
      else if (n < 50) { line = 'Cũng tàm tạm...'; Sfx.roundClear(); }
      else { mood = 'sneer2'; line = 'Hứ... ăn may thôi!'; Sfx.win(); }
    }
    S.dog = { x: W / 2, y: grassTop + 30, t: 0, mood, line, said: false, stay: true };
    viewMsg('HẾT GIỜ!');
  }

  function showTimeResults() {
    const p = S.players[0];
    const newHi = p.score > S.hiTime;
    if (newHi) { S.hiTime = p.score; store.set('batga_hi_time', p.score); }
    hideViewMsg();
    showResults(0, 'HẾT GIỜ!', [
      'Bắt được ' + p.caught + '/' + S.spawned + ' con gà trong ' + TIME_LEN + ' giây.',
      'Combo dài nhất: ' + p.best + ' con liên tiếp.',
    ], p.score, newHi ? '★ KỶ LỤC MỚI! ★' : 'KỶ LỤC: ' + fmt(S.hiTime));
  }

  function showVersusResults() {
    for (const v of views) {
      const me = S.players[v.player], op = S.players[1 - v.player];
      let res, cls, lines;
      if (shared()) {
        const [a, b] = S.players;
        const w = a.score > b.score ? 0 : 1;
        res = a.score === b.score ? 'HOÀ!' : teamName(w).toUpperCase() + ' THẮNG!';
        cls = a.score === b.score ? '' : 't' + teamOf(w);
        lines = [
          teamName(0) + ' (bàn phím): ' + a.caught + ' con · ' + fmt(a.score) + ' điểm',
          teamName(1) + ' (chuột): ' + b.caught + ' con · ' + fmt(b.score) + ' điểm',
        ];
      } else {
        res = me.score === op.score ? 'HOÀ!' : me.score > op.score ? 'THẮNG!' : 'THUA!';
        cls = res === 'THẮNG!' ? 'win' : res === 'THUA!' ? 'lose' : '';
        lines = [
          teamName(v.player) + ' (bạn): ' + me.caught + ' con · ' + fmt(me.score) + ' điểm',
          teamName(1 - v.player) + ': ' + op.caught + ' con · ' + fmt(op.score) + ' điểm',
        ];
      }
      v.msg.innerHTML = '';
      const t = document.createElement('div');
      t.className = 'vres ' + cls;
      t.textContent = res;
      v.msg.appendChild(t);
      for (const line of lines) {
        const d = document.createElement('div');
        d.className = 'vsub';
        d.textContent = line;
        v.msg.appendChild(d);
      }
      const row = document.createElement('div');
      row.className = 'vbtns';
      const again = document.createElement('button');
      again.className = 'big'; again.textContent = 'ĐẤU LẠI';
      again.addEventListener('click', () => { Sfx.unlock(); startTimed('versus'); });
      const menu = document.createElement('button');
      menu.className = 'link'; menu.textContent = 'Menu';
      menu.addEventListener('click', showMenu);
      row.append(again, menu);
      v.msg.appendChild(row);
      v.msg.classList.remove('hidden');
    }
  }

  /* ================= Ném vòng ================= */
  function canThrow() {
    if (S.state !== 'play' || S.paused) return false;
    return S.mode !== 'classic' || S.rings > 0;
  }

  function throwRing(owner, ox, oy, tx, ty) {
    if (!canThrow()) return false;
    if (S.mode === 'classic') S.rings--;
    const dist = Math.hypot(tx - ox, ty - oy);
    S.thrown.push({
      owner, sx: ox, sy: oy, tx, ty, x: ox, y: oy, p: 0, dur: 0.16 + dist / 1000,
      arc: Math.min(28, dist * 0.15), state: 'fly', r: 13, spin: 0, vx: 0, vy: 0, c: null,
    });
    Sfx.throwRing();
    updateHud();
    return true;
  }

  // điểm cổ gà
  function neckOf(c) { const k = c.size || 1; return { x: c.x + 4 * c.face * k, y: c.y - k }; }

  // vòng trúng cổ: gà thường bị bắt ngay; gà siêu anh hùng / boss phải trúng nhiều lần
  function ringHits(c, r) {
    if (c.hp > 1) {
      c.hp--; c.hurtT = 0.35;
      r.state = 'drop'; r.ignore = c; r.hit = true;
      r.vx = (r.x < c.x ? -1 : 1) * rand(40, 70); r.vy = -90;
      feathers(c, 4);
      Sfx.bonk();
      if (c.boss) say(c, pick(['Á!', 'Đau quá!', 'Chưa đâu!', 'Còn ' + c.hp + ' lần nữa!']), 0.7, -54);
      else say(c, 'Còn ' + c.hp + ' lần!', 0.7, -20);
      return;
    }
    hitChicken(c, r);
  }
  function catchable(c) { return !c.demo && (c.state === 'fly' || c.state === 'rise' || c.state === 'poop'); }

  function updateRings(dt) {
    for (const r of S.thrown) {
      if (r.state === 'fly') {
        r.p = Math.min(1, r.p + dt / r.dur);
        const e = r.p;
        r.x = r.sx + (r.tx - r.sx) * e;
        r.y = r.sy + (r.ty - r.sy) * e - Math.sin(Math.PI * e) * r.arc;
        r.r = 13 - 6 * e;
        r.spin += dt * 18;
        if (r.p > 0.6) {
          for (const c of S.chickens) {
            if (!catchable(c)) continue;
            if (r.ignore === c) continue;
            const n = neckOf(c);
            if (Math.hypot(n.x - r.x, n.y - r.y) < 9 * c.size) { ringHits(c, r); break; }
          }
        }
        if (r.state === 'fly' && r.p >= 1) {
          r.state = 'drop'; r.vx = rand(-20, 20); r.vy = -30;
          Sfx.miss();
        }
      } else if (r.state === 'drop') {
        r.vy += 380 * dt; r.x += r.vx * dt; r.y += r.vy * dt; r.spin += dt * 10;
        // vòng hụt rơi xuống vẫn có thể tròng trúng cổ con gà bên dưới
        if (r.vy > 0 && r.y < grassTop) {
          for (const c of S.chickens) {
            if (!catchable(c)) continue;
            if (r.ignore === c) continue;
            const n = neckOf(c);
            if (Math.abs(n.x - r.x) < 7 * c.size && Math.abs(n.y - r.y) < 5 * c.size) {
              const last = c.hp <= 1;
              ringHits(c, r);
              if (last) say(c, pick(['Hên quá!', 'Rơi trúng luôn!', 'Ối giời!']), 0.9, -22);
              break;
            }
          }
        }
      } else if (r.state === 'stuck') {
        const n = neckOf(r.c), k = r.c.size || 1;
        r.x = n.x; r.y = n.y + ((r.c.flip ? -2 : 0) + 1) * k;
      }
    }
    for (const r of S.thrown) {
      // vòng rơi hẳn xuống đất mà không trúng con nào → mất combo
      if (r.state === 'drop' && r.y > H + 20 && !r.hit) {
        S.players[r.owner].combo = 0;
        if (timed()) updateHud();
      }
    }
    S.thrown = S.thrown.filter((r) => !(r.state === 'drop' && r.y > H + 20) && !(r.state === 'stuck' && r.c.state === 'landed'));
  }

  function hitChicken(c, r) {
    r.state = 'stuck'; r.c = c;
    c.state = 'caught'; c.t = 0; c.ring = r;
    const pl = S.players[r.owner];
    pl.caught++;
    let mult = 1;
    if (timed()) {
      pl.combo++;
      pl.best = Math.max(pl.best, pl.combo);
      mult = comboMult(pl.combo);
    } else {
      if (c.idx >= 0) S.results[c.idx] = true;
    }
    const typeMult = TYPES[c.type].mult || 1;
    const pts = TYPES[c.type].score * typeMult * mult;
    pl.score += pts;
    unsay(c.tags); c.tags = null;
    if (typeMult > 1) S.pops.push({ x: c.x, y: c.y - 20, t: 0, text: 'x' + typeMult, color: '#58f858' });
    if (c.boss) {
      say(c, 'Bắt được BOSS ' + TYPES[c.type].name + '!', 1.4, -30);
      Sfx.win();
      if (S.mode === 'classic') S.bossCaught = true;   // bắt được boss là qua màn luôn
    }
    const col = S.mode === 'versus' ? TEAMS[teamOf(r.owner)].css : (c.type === 'golden' ? '#f8d030' : '#ffffff');
    S.pops.push({ x: c.x, y: c.y - 14 * c.size, t: 0, text: '+' + pts, color: col });
    if (mult > 1) {
      S.pops.push({ x: c.x, y: c.y - 7, t: 0, text: 'x' + mult, color: '#f8d030' });
      Sfx.combo(mult);
    }
    if (S.mode === 'time' && c.type === 'golden') {
      S.timeLeft += 5;
      say(c, '+5 giây!', 0.9, -14);
      Sfx.bonus();
    }
    feathers(c, c.boss ? 30 : 10);
    S.flash = c.boss ? 0.2 : 0.08;
    Sfx.catch();
    updateHud();
  }

  function feathers(c, n) {
    const pal = Sprites.CHICKEN_PAL[c.type];
    for (let i = 0; i < n; i++) {
      S.parts.push({ x: c.x + rand(-5, 5), y: c.y + rand(-4, 4), vx: rand(-50, 50), vy: rand(-60, 10), t: 0, life: rand(0.8, 1.5), col: pick([pal.L, pal.B, pal.W]) });
    }
  }

  /* ================= Gà ================= */
  // ném theo giờ: gà hết 3 giây mà chưa bị bắt thì ị một bãi rồi bay đi
  function startPoop(c) {
    c.state = 'poop'; c.t = 0; c.escaped = true; c.pooped = false;
  }
  const POOP_SAY = ['Ị nè!', 'Tặng bạn nè!', 'Bộp!', 'Lêu lêu!'];

  const BOSS_TAUNTS = ['Boss đâu dễ bắt!', 'Lêu lêu, hẹn gặp lại!', 'Còn non lắm!'];
  function startTaunt(c) {
    c.state = 'taunt'; c.t = 0; c.escaped = true;
    c.tauntDur = c.boss ? 1.6 : S.mode === 'classic' ? 1.2 : 0.8;
  }

  function updateChicken(c, dt) {
    c.t += dt;
    c.anim += dt * (c.state === 'caught' ? 16 : 8);
    if (c.hurtT > 0) c.hurtT -= dt;
    const k = c.size || 1, ex = 11 * (k - 1);
    const top = 14 + ex, bottom = grassTop - 6 - ex;
    switch (c.state) {
      case 'rise':
        c.x += c.vx * 0.4 * dt; c.y -= 70 * dt;
        if (c.y < grassTop - 18 - ex) c.state = 'fly';
        if (c.life != null && S.mode === 'time' && S.state === 'play') c.life -= dt;
        break;
      case 'poop':
        // đứng vỗ cánh tại chỗ, ị, rồi bay mất
        c.y += Math.sin(c.t * 30) * 0.2;
        if (!c.pooped && c.t > 0.25) {
          c.pooped = true;
          S.poops.push({ x: c.x - 7 * c.face, y: c.y + 6, vy: 10, t: 0, landed: false });
          Sfx.plop();
          if (Math.random() < 0.12) say(c, pick(POOP_SAY), 0.7, -14);
        }
        if (c.t > 0.6) { c.state = 'flee'; c.vy = -170; c.vx = rand(-30, 30); }
        break;
      case 'fly': {
        c.x += c.vx * dt; c.y += c.vy * dt;
        if (c.x < 12 * k) { c.x = 12 * k; c.vx = Math.abs(c.vx); }
        if (c.x > W - 12 * k) { c.x = W - 12 * k; c.vx = -Math.abs(c.vx); }
        if (c.y < top) { c.y = top; c.vy = Math.abs(c.vy); }
        if (c.y > bottom) { c.y = bottom; c.vy = -Math.abs(c.vy); }
        c.turnT -= dt;
        if (c.turnT <= 0) {
          const ang = Math.atan2(c.vy, c.vx) + rand(-1.6, 1.6);
          c.vx = Math.cos(ang) * c.speed; c.vy = Math.sin(ang) * c.speed;
          c.turnT = rand(0.5, 1.6) / Math.sqrt(speedMul());
        }
        if (Math.abs(c.vx) > 3) c.face = c.vx > 0 ? 1 : -1;
        if (c.life != null && S.state === 'play') {
          c.life -= dt;
          if (c.life <= 0) { if (S.mode === 'time') startPoop(c); else startTaunt(c); }
        }
        if (!c.demo && Math.random() < dt * 0.6) Sfx.flap();
        break;
      }
      case 'caught':
        c.x += Math.sin(c.t * 40) * 0.3;
        if (c.t > 0.6) { c.state = 'fall'; c.vy = -20; c.flip = true; }
        break;
      case 'fall':
        c.vy += 300 * dt; c.y += c.vy * dt;
        if (c.y > grassTop + 8) { c.state = 'landed'; Sfx.thud(); }
        break;
      case 'taunt':
        if (!c.said) {
          c.said = true;
          say(c, c.boss ? pick(BOSS_TAUNTS) : pick(TAUNTS), c.tauntDur, -14 * k);
          const now = performance.now();
          if (now - S.lastTaunt > 900) { S.lastTaunt = now; Sfx.taunt(); }
        }
        if (c.t > c.tauntDur) { c.state = 'flee'; c.vy = -170; c.vx = rand(-30, 30); }
        break;
      case 'flee':
        c.x += c.vx * dt; c.y += c.vy * dt;
        if (c.vx) c.face = c.vx > 0 ? 1 : -1;
        if (c.y < -30) c.state = 'gone';
        break;
    }
  }

  /* ================= Bong bóng thoại & thông báo (HTML) ================= */
  const bubbles = [];
  // kind 'name': bảng tên đi theo boss cho tới khi boss bị bắt hoặc bay mất
  function say(obj, text, dur, dy, onlyView, kind) {
    const out = [];
    for (const v of views) {
      if (onlyView && v !== onlyView) continue;
      const el = document.createElement('div');
      el.className = 'bubble' + (kind ? ' ' + kind : '');
      el.textContent = text;
      v.bub.appendChild(el);
      const b = { el, obj, v, until: performance.now() + dur * 1000, dy, kind };
      bubbles.push(b); out.push(b);
    }
    return out;
  }
  function unsay(list) {
    for (const b of list || []) {
      b.el.remove();
      const i = bubbles.indexOf(b);
      if (i >= 0) bubbles.splice(i, 1);
    }
  }
  function clearBubbles() { while (bubbles.length) bubbles.pop().el.remove(); }
  function updateBubbles() {
    const now = performance.now();
    const k = SCALE / DPR;
    for (let i = bubbles.length - 1; i >= 0; i--) {
      const b = bubbles[i];
      const gone = b.kind === 'name' && !['rise', 'fly', 'poop'].includes(b.obj.state);
      if ((now > b.until && !b.obj.stay) || gone) { b.el.remove(); bubbles.splice(i, 1); continue; }
      const half = b.el.offsetWidth / 2 + 4;
      const x = clamp(b.obj.x * k, half, b.v.pw - half);
      const y = Math.max((b.obj.y + b.dy) * k, b.el.offsetHeight + 34);
      b.el.style.left = x + 'px';
      b.el.style.top = y + 'px';
    }
  }

  function viewMsg(text, sub) {
    for (const v of views) {
      v.msg.innerHTML = '<div class="vbig"></div><div class="vsub"></div>';
      v.msg.firstChild.textContent = text;
      v.msg.lastChild.textContent = sub || '';
      v.msg.classList.remove('hidden');
    }
  }
  function hideViewMsg() { for (const v of views) v.msg.classList.add('hidden'); }

  function hint(v) {
    const now = performance.now();
    if (now - v.hintT < 1800) return;
    v.hintT = now;
    const obj = { x: W / 2, y: groundY - 8 };
    say(obj, 'Giữ vòng rồi hất tay lên để ném!', 1.4, 0, v);
    Sfx.whiff();
  }

  /* ================= Toàn màn hình ================= */
  const de = document.documentElement;
  const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isApp = /BatGaApp/.test(navigator.userAgent);   // chạy trong app iOS đóng gói
  const fsSupported = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
  const standalone = isApp || navigator.standalone || matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;
  const fsOn = () => document.fullscreenElement || document.webkitFullscreenElement;
  function goFullscreen() {
    if (!fsSupported) return;
    try {
      const r = (de.requestFullscreen || de.webkitRequestFullscreen).call(de, { navigationUI: 'hide' });
      if (r && r.catch) r.catch(() => {});
    } catch (e) { /* trình duyệt không cho */ }
  }

  /* ================= Điều khiển: hất tay (chuột / cảm ứng) ================= */
  function viewAt(sx, sy) {
    return views.find((v) => sx >= v.x && sx < v.x + v.w && sy >= v.y && sy < v.y + v.h);
  }
  function toWorld(v, sx, sy) {
    const m = v.m, dx = sx - m[4], dy = sy - m[5];
    const k = DPR / SCALE;
    return { x: (m[0] * dx + m[1] * dy) * k, y: (m[2] * dx + m[3] * dy) * k };
  }
  // vị trí cầm vòng: theo ngón tay nhưng luôn ở dải cỏ phía dưới
  function holdPos(p, player) {
    let lo = 6, hi = W - 6;
    if (shared()) { if (player === 1) lo = Math.round(W / 2) + 6; else hi = Math.round(W / 2) - 6; }
    return { x: clamp(p.x, lo, hi), y: clamp(p.y, grassTop + 4, groundY - 3) };
  }

  function velocity(samples) {
    const last = samples[samples.length - 1];
    let old = null;
    for (let i = samples.length - 2; i >= 0; i--) {
      old = samples[i];
      if (last.t - old.t > 80) break;
    }
    if (!old) return null;
    const dt = Math.max(12, last.t - old.t) / 1000;
    return { vx: (last.x - old.x) / dt, vy: (last.y - old.y) / dt };
  }

  // tính đường bay từ cú hất; null nếu chưa đủ mạnh hoặc không hất lên
  function flickOf(samples, player) {
    const v = velocity(samples);
    if (!v) return null;
    const sp = Math.hypot(v.vx, v.vy);
    if (sp < H * 0.3 || v.vy > -0.35 * sp) return null;
    const o = holdPos(samples[samples.length - 1], player);
    const dist = clamp((sp / H) * FLICK * H, 30, Math.hypot(W, H) * 1.2);
    return { ox: o.x, oy: o.y, tx: o.x + (v.vx / sp) * dist, ty: o.y + (v.vy / sp) * dist };
  }

  function addSample(d, e) {
    const evs = (e.getCoalescedEvents && e.getCoalescedEvents()) || [];
    for (const ev of (evs.length ? evs : [e])) {
      const p = toWorld(d.v, ev.clientX, ev.clientY);
      d.samples.push({ x: p.x, y: p.y, t: ev.timeStamp || performance.now() });
    }
    while (d.samples.length > 40) d.samples.shift();
  }

  screen.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    Sfx.unlock();
    const v = viewAt(e.clientX, e.clientY);
    if (!v || !canThrow()) return;
    let player = v.player;
    if (shared()) player = e.pointerType === 'mouse' ? 1 : (e.clientX < window.innerWidth / 2 ? 0 : 1);
    const d = { v, player, samples: [] };
    addSample(d, e);
    drags.set(e.pointerId, d);
    try { screen.setPointerCapture(e.pointerId); } catch (err) { /* bỏ qua */ }
  });
  window.addEventListener('pointermove', (e) => {
    const d = drags.get(e.pointerId);
    if (d) addSample(d, e);
  });
  window.addEventListener('pointerup', (e) => {
    const d = drags.get(e.pointerId);
    if (!d) return;
    drags.delete(e.pointerId);
    // nhấc tay ngay khi đang hất: giữ vận tốc lúc hất; đã dừng tay lâu: tính cả lúc dừng
    const lastS = d.samples[d.samples.length - 1];
    if ((e.timeStamp || performance.now()) - lastS.t > 110) addSample(d, e);
    if (!canThrow()) return;
    const f = flickOf(d.samples, d.player);
    if (!f) { hint(d.v); return; }
    throwRing(d.player, f.ox, f.oy, f.tx, f.ty);
  });
  window.addEventListener('pointercancel', (e) => drags.delete(e.pointerId));

  /* ================= Điều khiển: bàn phím (người chơi bên trái) ================= */
  const kbActive = () => S.mode === 'versus' && layout === 'side';
  const KEYMAP = { KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyS: [0, 1] };
  const kbPower = () => 0.5 - 0.5 * Math.cos((KB.t * Math.PI * 2) / 1.2);

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape' || e.code === 'KeyP') { togglePause(); return; }
    if (!kbActive()) return;
    if (KEYMAP[e.code] || e.code === 'Space') e.preventDefault();
    keys.add(e.code);
    if (e.code === 'Space' && !e.repeat && canThrow()) { Sfx.unlock(); KB.charging = true; KB.t = 0; }
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
    if (e.code === 'Space' && KB.charging) {
      KB.charging = false;
      if (!kbActive()) return;
      const o = KB_ORIGIN();
      const f = 0.6 + 0.8 * kbPower();     // 0.5 lực = ném đúng tâm
      throwRing(0, o.x, o.y, o.x + (KB.x - o.x) * f, o.y + (KB.y - o.y) * f);
    }
  });
  window.addEventListener('blur', () => { keys.clear(); KB.charging = false; });

  function updateKeyboard(dt) {
    if (!kbActive()) return;
    let dx = 0, dy = 0;
    for (const k of keys) if (KEYMAP[k]) { dx += KEYMAP[k][0]; dy += KEYMAP[k][1]; }
    const sp = H * 0.9;
    KB.x = clamp(KB.x + dx * sp * dt, 8, W - 8);
    KB.y = clamp(KB.y + dy * sp * dt, 8, grassTop - 4);
    if (KB.charging) KB.t += dt;
  }

  /* ================= Vòng lặp chính ================= */
  function update(dt) {
    S.flash = Math.max(0, S.flash - dt);
    if (S.mode === 'menu') {
      while (S.chickens.length < 3) {
        const c = makeChicken(-1, true);
        c.y = rand(30, grassTop - 30); c.state = 'fly';
        S.chickens.push(c);
      }
      S.chickens.forEach((c) => updateChicken(c, dt));
      return;
    }
    for (const c of S.chickens) updateChicken(c, dt);
    updateRings(dt);
    updateKeyboard(dt);
    if (S.mode === 'classic') updateClassic(dt); else updateTimed(dt);

    const d = S.dog;
    if (d) {
      d.t += dt;
      d.y += (grassTop - 20 - d.y) * Math.min(1, dt * 8);
      if (!d.said && d.t > 0.35) {
        d.said = true;
        say(d, d.line, 1.6, -18);
        if (d.mood === 'laugh') Sfx.dogLaugh(); else Sfx.hmph();
      }
    }
    for (const p of S.parts) { p.t += dt; p.vy += 60 * dt; p.vx *= 0.97; p.x += p.vx * dt + Math.sin(p.t * 8) * 0.3; p.y += p.vy * dt; }
    S.parts = S.parts.filter((p) => p.t < p.life);
    for (const p of S.poops) {
      p.t += dt;
      if (!p.landed) {
        p.vy += 260 * dt; p.y += p.vy * dt;
        if (p.y >= grassTop + 9) { p.y = grassTop + 9; p.landed = true; p.t = 0; Sfx.splat(); }
      }
    }
    S.poops = S.poops.filter((p) => !p.landed || p.t < 4);
    for (const p of S.pops) { p.t += dt; p.y -= 18 * dt; }
    S.pops = S.pops.filter((p) => p.t < 1);
  }

  function drawChicken(c) {
    if (c.state === 'landed' || c.state === 'gone') return;
    const k = c.size || 1;
    let img, dy = 0, face = c.face;
    if (c.state === 'taunt') {
      const f = ((c.t * 6) | 0) % 2;
      img = Sprites.chicken(c.type, f ? 'taunt2' : 'taunt'); dy = 1 - f; face = 1;
    } else if (c.state === 'caught') img = Sprites.chicken(c.type, ((c.anim | 0) % 2) ? 'panic' : 2);
    else if (c.state === 'fall' || c.hurtT > 0) img = Sprites.chicken(c.type, 'panic');
    else img = Sprites.chicken(c.type, [0, 1, 2, 1][(c.anim | 0) % 4]);
    const shake = c.hurtT > 0 ? (((c.hurtT * 40) | 0) % 2 ? 1 : -1) : 0;
    ctx.save();
    ctx.translate(Math.round(c.x) + shake, Math.round(c.y) + dy * k);
    ctx.scale(face * k, c.flip ? -k : k);
    ctx.drawImage(img, -11, -11);
    if (c.boss) drawCrown(ctx);
    ctx.restore();
    if (c.maxHp > 1 && ['rise', 'fly', 'poop', 'taunt'].includes(c.state)) drawHp(c);
  }

  // vương miện của boss (toạ độ trong khung 22x22 của sprite)
  function drawCrown(g) {
    const px = Sprites.px, y = -8;
    px(g, 1, y, '#000', 9, 5);
    px(g, 2, y + 1, '#f8d030', 7, 3);
    px(g, 2, y - 1, '#000', 1, 2); px(g, 5, y - 2, '#000', 1, 3); px(g, 8, y - 1, '#000', 1, 2);
    px(g, 2, y, '#f8d030', 1, 1); px(g, 5, y - 1, '#f8d030', 1, 2); px(g, 8, y, '#f8d030', 1, 1);
    px(g, 5, y + 2, '#e02010', 1, 1);
  }

  // thanh máu: số lần còn phải ném trúng
  function drawHp(c) {
    const px = Sprites.px, k = c.size || 1;
    const w = c.maxHp * 4 - 1;
    const x = Math.round(c.x - w / 2), y = Math.round(c.y - 13 * k - (c.boss ? 8 : 4));
    px(ctx, x - 1, y - 1, '#000', w + 2, 5);
    for (let i = 0; i < c.maxHp; i++) px(ctx, x + i * 4, y, i < c.hp ? (c.boss ? '#e02010' : '#58f858') : '#444', 3, 3);
  }

  // vẽ vòng pixel; front: chỉ nửa trước (true) / nửa sau (false) / cả vòng (undefined)
  function drawRing(g, r, front) {
    let rx = r.r, ry = r.r * 0.42;
    if (r.state === 'stuck') { const k = (r.c && r.c.size) || 1; rx = 6 * k; ry = 2.4 * k; }
    if (r.state === 'drop') rx = Math.max(2, Math.abs(Math.cos(r.spin)) * 9);
    const cols = RING_COL[teamOf(r.owner || 0)];
    const steps = Math.ceil(rx * 8);
    const spin = r.state === 'fly' ? r.spin : 0;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2 + spin;
        if (front !== undefined && (Math.sin(a) > 0) !== front) continue;
        const x = Math.round(r.x + Math.cos(a) * rx), y = Math.round(r.y + Math.sin(a) * ry);
        if (pass === 0) { g.fillStyle = '#000'; g.fillRect(x - 1, y - 1, 3, 3); }
        else { g.fillStyle = cols[Math.floor((i / steps) * 8) % 2]; g.fillRect(x, y, 1, 1); }
      }
    }
  }

  // bãi phân pixel: viên rơi xuống, đáp xuống cỏ thành đống xoắn
  function drawPoop(p) {
    const px = Sprites.px;
    const x = Math.round(p.x), y = Math.round(p.y);
    if (!p.landed) {
      px(ctx, x - 2, y - 2, '#000', 4, 4);
      px(ctx, x - 1, y - 1, '#7c4410', 2, 2);
      return;
    }
    if (p.t > 3 && ((p.t * 10) | 0) % 2) return;   // nhấp nháy rồi biến mất
    const rows = ['...kk...', '..kbbk..', '.kbBbbk.', '.kkkkkk.', 'kbbBbbbk', 'kbbbbbbk', '.kkkkkk.'];
    const col = { k: '#000', b: '#7c4410', B: '#c07830' };
    rows.forEach((r, j) => {
      for (let i = 0; i < r.length; i++) if (col[r[i]]) px(ctx, x - 4 + i, y - 6 + j, col[r[i]], 1, 1);
    });
  }

  function drawWorld() {
    ctx.drawImage(bg, 0, 0);
    for (const r of S.thrown) if (r.state === 'stuck') drawRing(ctx, r, false);
    for (const c of S.chickens) drawChicken(c);
    for (const r of S.thrown) if (r.state === 'stuck') drawRing(ctx, r, true);
    if (S.dog) {
      const mood = S.dog.mood === 'laugh' ? (((S.dog.t * 5) | 0) % 2 ? 'laugh' : 'sneer') : S.dog.mood;
      const shake = S.dog.mood === 'laugh' ? (((S.dog.t * 10) | 0) % 2) : 0;
      ctx.drawImage(Sprites.dog(mood), Math.round(S.dog.x - 18), Math.round(S.dog.y - 17 - shake));
    }
    ctx.drawImage(fg, 0, 0);
    for (const p of S.parts) { ctx.fillStyle = p.col; ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 1); }
    for (const p of S.poops) drawPoop(p);
    // 2 người chia đôi: vòng đang bay vẽ riêng từng khung (vòng đối thủ bay từ phía đối thủ xuống)
    const split = views.length > 1;
    for (const r of S.thrown) if (r.state !== 'stuck' && !(split && r.state === 'fly')) drawRing(ctx, r);
    for (const p of S.pops) {
      if (p.t > 0.8 && ((p.t * 20) | 0) % 2) continue;
      Sprites.text(ctx, p.text, Math.round(p.x - Sprites.textWidth(p.text) / 2), Math.round(p.y), p.color);
    }
    if (S.flash > 0) { ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fillRect(0, 0, W, H); }
  }

  function dotted(g, x0, y0, x1, y1, arc, col) {
    const n = Math.max(4, Math.floor(Math.hypot(x1 - x0, y1 - y0) / 6));
    for (let i = 1; i < n; i++) {
      const e = i / n;
      const x = Math.round(x0 + (x1 - x0) * e), y = Math.round(y0 + (y1 - y0) * e - Math.sin(Math.PI * e) * arc);
      g.fillStyle = '#000'; g.fillRect(x, y + 1, 1, 1);
      g.fillStyle = col; g.fillRect(x, y, 1, 1);
    }
  }
  function reticle(g, x, y, col) {
    const px = Sprites.px;
    x = Math.round(x); y = Math.round(y);
    for (const [dx, dy, w, h] of [[-5, 0, 3, 1], [3, 0, 3, 1], [0, -5, 1, 3], [0, 3, 1, 3]]) {
      px(g, x + dx, y + dy + 1, '#000', w, h);
      px(g, x + dx, y + dy, col, w, h);
    }
  }

  // phần riêng của mỗi người: vòng đang cầm, đường ngắm, tâm ngắm bàn phím
  function drawViewOverlay(v) {
    const g = vctx;
    const own = v.player;
    if (views.length > 1) {
      for (const r of S.thrown) {
        if (r.state !== 'fly') continue;
        if (r.owner === own) { drawRing(g, r); continue; }
        // vòng của đối thủ: xuất phát từ mép trên (phía người ngồi đối diện) rồi bay xuống đích
        const e = r.p, sx = W - r.sx, sy = -14;
        drawRing(g, Object.assign({}, r, {
          x: sx + (r.tx - sx) * e,
          y: sy + (r.ty - sy) * e - Math.sin(Math.PI * e) * r.arc * 0.4,
          r: 7 + 2 * e,
        }));
      }
    }
    for (const d of drags.values()) {
      if (d.v !== v || !canThrow()) continue;
      const last = d.samples[d.samples.length - 1];
      const h = holdPos(last, d.player);
      const f = flickOf(d.samples, d.player);
      if (f) dotted(g, f.ox, f.oy, f.tx, f.ty, Math.min(28, Math.hypot(f.tx - f.ox, f.ty - f.oy) * 0.15), '#ffffff');
      drawRing(g, { x: h.x, y: h.y, r: 12, state: 'held', owner: d.player });
      if (f) reticle(g, f.tx, f.ty, '#ffffff');
    }
    if (kbActive() && own === 0 && (S.state === 'play' || S.state === 'countdown')) {
      const o = KB_ORIGIN();
      reticle(g, KB.x, KB.y, TEAMS[teamOf(0)].css);
      drawRing(g, { x: o.x, y: o.y, r: 11, state: 'held', owner: 0 });
      if (KB.charging) {
        const p = kbPower();
        const bx = Math.round(o.x + 16), by = Math.round(o.y - 34), bh = 30;
        Sprites.px(g, bx - 1, by - 1, '#000', 6, bh + 2);
        Sprites.px(g, bx, by + Math.round(bh * 0.42), '#3c8c3c', 4, Math.round(bh * 0.16));
        const fill = Math.round(bh * p);
        Sprites.px(g, bx, by + bh - fill, Math.abs(p - 0.5) < 0.08 ? '#58f858' : '#f8d030', 4, fill);
        // vạch "đúng lực" luôn hiện trên thanh
        Sprites.px(g, bx - 2, by + Math.round(bh * 0.42), '#ffffff', 8, 1);
        Sprites.px(g, bx - 2, by + Math.round(bh * 0.58), '#ffffff', 8, 1);
        const f = 0.6 + 0.8 * p;
        dotted(g, o.x, o.y, o.x + (KB.x - o.x) * f, o.y + (KB.y - o.y) * f, 10, TEAMS[teamOf(0)].css);
      }
    }
    if (S.mode === 'classic' && S.state === 'play') {
      const frac = clamp(S.waveTime / S.waveMax, 0, 1);
      const bw = 40, bx = Math.round(W / 2 - bw / 2), by = groundY + 3;
      Sprites.px(g, bx - 1, by - 1, '#000', bw + 2, 4);
      Sprites.px(g, bx, by, frac > 0.3 ? '#f8d030' : '#e02010', Math.round(bw * frac), 2);
    }
  }

  function render() {
    drawWorld();
    sctx.setTransform(1, 0, 0, 1, 0, 0);
    if (views.length > 1) { sctx.fillStyle = '#000'; sctx.fillRect(0, 0, screen.width, screen.height); }
    for (const v of views) {
      vctx.drawImage(low, 0, 0);
      drawViewOverlay(v);
      sctx.save();
      sctx.beginPath();
      sctx.rect(v.x * DPR, v.y * DPR, v.w * DPR, v.h * DPR);
      sctx.clip();
      const m = v.m;
      sctx.setTransform(m[0] * SCALE, m[1] * SCALE, m[2] * SCALE, m[3] * SCALE, m[4] * DPR, m[5] * DPR);
      sctx.imageSmoothingEnabled = false;
      sctx.drawImage(vlow, 0, 0);
      sctx.restore();
    }
    if (views.length > 1) {
      // vạch chia đôi màn hình
      const b = views[1];
      sctx.fillStyle = '#000';
      const t = Math.round(3 * DPR);
      if (b.y > 0) sctx.fillRect(0, b.y * DPR - t, screen.width, t * 2);
      else sctx.fillRect(b.x * DPR - t, 0, t * 2, screen.height);
    }
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!S.paused) { update(dt); render(); updateBubbles(); }
    requestAnimationFrame(frame);
  }

  /* ================= HUD ================= */
  function buildHud(v, mode) {
    const html = {
      menu: '',
      classic:
        '<div class="box"><div class="lbl">VÒNG</div><div class="ringIcons"></div></div>' +
        '<div class="box grow"><div class="marks"></div><div class="lbl needLabel"></div></div>' +
        '<div class="box"><div class="num score">000000</div><div class="lbl">ĐIỂM</div></div>',
      time:
        '<div class="box"><div class="num time">1:30</div><div class="lbl">THỜI GIAN</div></div>' +
        '<div class="box grow"><div class="num caught">0</div><div class="lbl combo">CON GÀ</div></div>' +
        '<div class="box"><div class="num score">000000</div><div class="lbl">ĐIỂM</div></div>',
      shared:
        '<div class="box grow t' + teamOf(0) + '"><div class="num s0">0</div><div class="lbl c0"></div></div>' +
        '<div class="box"><div class="num time">1:30</div><div class="lbl">GIỜ</div></div>' +
        '<div class="box grow t' + teamOf(1) + '"><div class="num s1">0</div><div class="lbl c1"></div></div>',
      versus:
        '<div class="box"><div class="num time">1:30</div><div class="lbl">GIỜ</div></div>' +
        '<div class="box grow me"><div class="num score">0</div><div class="lbl combo">BẠN</div></div>' +
        '<div class="box opp"><div class="num oscore">0</div><div class="lbl oname">ĐỐI THỦ</div></div>',
    }[mode === 'versus' && shared() ? 'shared' : mode];
    v.hud.innerHTML = html;
    v.hud.classList.toggle('hidden', mode === 'menu');
    v.el.classList.toggle('t0', mode === 'versus' && teamOf(v.player) === 0);
    v.el.classList.toggle('t1', mode === 'versus' && teamOf(v.player) === 1);
    v.tag.textContent = mode === 'versus' && !shared() ? teamName(v.player).toUpperCase() : '';
  }

  function updateHud() {
    for (const v of views) {
      const q = (c) => v.hud.querySelector('.' + c);
      const pl = S.players[v.player];
      if (S.mode === 'classic') {
        const ri = q('ringIcons');
        ri.innerHTML = '';
        for (let i = 0; i < (S.ringsMax || 3); i++) {
          const d = document.createElement('div');
          d.className = 'ring-ico' + (i >= S.rings ? ' used' : '');
          ri.appendChild(d);
        }
        const m = q('marks');
        m.innerHTML = '';
        const cur = S.chickens.map((c) => c.idx);
        for (let i = 0; i < 10; i++) {
          const d = document.createElement('div');
          const r = S.results[i];
          d.className = 'mark' + (r === true ? ' caught' : r === false ? ' miss' : '') +
            (r == null && cur.includes(i) && S.state === 'play' ? ' cur' : '') + (i === need() - 1 ? ' need' : '');
          m.appendChild(d);
        }
        q('needLabel').textContent = 'CẦN BẮT ' + need() + ' CON';
        q('score').textContent = String(pl.score).padStart(6, '0');
      } else if (S.mode === 'time') {
        const t = q('time');
        t.textContent = fmtTime(S.timeLeft);
        t.classList.toggle('warn', S.timeLeft <= 10);
        q('caught').textContent = pl.caught;
        q('combo').textContent = pl.combo >= 3 ? 'COMBO ' + pl.combo + ' · x' + comboMult(pl.combo) : 'CON GÀ · CÒN ' + (TIME_TOTAL - S.spawned);
        q('score').textContent = String(pl.score).padStart(6, '0');
      } else if (S.mode === 'versus' && shared()) {
        const t = q('time');
        t.textContent = fmtTime(S.timeLeft);
        t.classList.toggle('warn', S.timeLeft <= 10);
        S.players.forEach((p, i) => {
          q('s' + i).textContent = fmt(p.score);
          q('c' + i).textContent = teamName(i).toUpperCase() + (i ? ' · CHUỘT · ' : ' · BÀN PHÍM · ') + p.caught + ' CON' + (p.combo >= 3 ? ' · x' + comboMult(p.combo) : '');
        });
      } else if (S.mode === 'versus') {
        const op = S.players[1 - v.player];
        const t = q('time');
        t.textContent = fmtTime(S.timeLeft);
        t.classList.toggle('warn', S.timeLeft <= 10);
        q('score').textContent = fmt(pl.score);
        q('oscore').textContent = fmt(op.score);
        q('oname').textContent = teamName(1 - v.player).toUpperCase();
        q('combo').textContent = teamName(v.player).toUpperCase() + ' · ' + pl.caught + ' CON' + (pl.combo >= 3 ? ' · x' + comboMult(pl.combo) : '');
      }
    }
  }

  /* ================= Menu, kết quả, tạm dừng ================= */
  const overlays = ['title', 'vsSetup', 'gameover', 'paused', 'iosTip'];
  function showOnly(id) { for (const o of overlays) $(o).classList.toggle('hidden', o !== id); }

  function showMenu() {
    Sfx.unlock();
    S.mode = 'menu'; S.state = 'menu'; S.paused = false;
    setupViews('menu');
    resetWorld();
    $('hiClassic').textContent = fmt(S.hiClassic);
    $('hiTime').textContent = fmt(S.hiTime);
    showOnly('title');
  }

  let resultsTimer = null;
  function showResults(delay, title, lines, score, hiText) {
    clearTimeout(resultsTimer);
    const mode = S.mode;
    resultsTimer = setTimeout(() => {
      if (S.mode !== mode) return;
      $('goTitle').textContent = title;
      const box = $('goLines');
      box.innerHTML = '';
      for (const l of lines) { const p = document.createElement('p'); p.textContent = l; box.appendChild(p); }
      $('goScore').textContent = fmt(score);
      $('goHi').textContent = hiText;
      showOnly('gameover');
    }, delay);
  }

  function startMode(mode) {
    Sfx.unlock();
    // điện thoại / máy tính bảng: tự vào toàn màn hình để vuốt tay không làm thoát trình duyệt
    if (isTouch && !standalone && !fsOn()) goFullscreen();
    // iPhone (Safari không cho web toàn màn hình): nhắc cách chống thoát một lần
    if (needIosTip()) { pendingMode = mode; store.set('batga_tip', 1); showOnly('iosTip'); return; }
    if (document.activeElement) document.activeElement.blur();
    showOnly(null);
    clearTimeout(resultsTimer);
    if (mode === 'classic') startClassic();
    else startTimed(mode);
  }

  document.querySelectorAll('button.mode').forEach((b) => b.addEventListener('click', () => {
    const m = b.dataset.mode;
    if (m === 'versus') { Sfx.unlock(); renderLayoutChoice(); showOnly('vsSetup'); }
    else startMode(m);
  }));

  // chọn bố cục 2 người: tự đoán theo thiết bị
  const isTouch = (navigator.maxTouchPoints || 0) > 0 && window.matchMedia('(pointer: coarse)').matches;
  let pendingMode = null;
  const needIosTip = () => isIOS && !standalone && !fsSupported && !store.num('batga_tip');
  $('iosTipOk').addEventListener('click', () => { const m = pendingMode; pendingMode = null; if (m) startMode(m); else showMenu(); });
  let vsLayout = isTouch ? 'opposite' : 'side';
  const CTRL_TEXT = {
    opposite: 'Đặt máy nằm giữa hai người. Mỗi người chạm, giữ và hất vòng trên nửa màn hình của mình.\nHai nửa cùng hiện một đàn gà chung (nhìn từ hai phía): ai tròng cổ trước thì được con đó. Vòng của bạn bay từ dưới lên, vòng của đối thủ bay từ trên xuống.',
    side: 'Một màn hình chung, hai người cùng ném vào một đàn gà.\nNgười 1 – bàn phím, ném từ góc trái: W A S D di chuyển tâm ngắm, giữ Space để lấy lực, thả ra đúng lúc thanh lực ở vạch trắng để ném trúng tâm.\nNgười 2 – chuột, ném từ nửa phải: nhấn giữ, hất chuột về phía con gà rồi thả.',
  };
  function renderTeamChoice() {
    document.querySelectorAll('#vsSetup .teams button').forEach((b) => b.classList.toggle('on', +b.dataset.team === p1Team));
    const who = vsLayout === 'side' ? ['Người 1 (bàn phím)', 'Người 2 (chuột)'] : ['Người 1', 'Người 2'];
    $('teamP1').textContent = who[0] + ' chọn đội:';
    $('teamNote').textContent = who[1] + ' là Đội ' + TEAMS[1 - p1Team].name + '.';
  }
  document.querySelectorAll('#vsSetup .teams button').forEach((b) => b.addEventListener('click', () => {
    p1Team = +b.dataset.team;
    store.set('batga_team', p1Team);
    renderTeamChoice();
  }));
  function renderLayoutChoice() {
    renderTeamChoice();
    document.querySelectorAll('#vsSetup .seg button').forEach((b) => b.classList.toggle('on', b.dataset.layout === vsLayout));
    $('ctrlText').textContent = CTRL_TEXT[vsLayout];
  }
  document.querySelectorAll('#vsSetup .seg button').forEach((b) => b.addEventListener('click', () => { vsLayout = b.dataset.layout; renderLayoutChoice(); }));
  $('vsStart').addEventListener('click', () => { layout = vsLayout; startMode('versus'); });
  $('vsBack').addEventListener('click', () => showOnly('title'));

  $('againBtn').addEventListener('click', () => startMode(S.mode === 'menu' ? 'classic' : S.mode));
  $('menuBtn').addEventListener('click', showMenu);

  const muteBtn = $('muteBtn');
  function renderMute() { muteBtn.textContent = Sfx.isMuted() ? '♪ TẮT' : '♪ BẬT'; }
  muteBtn.addEventListener('click', () => { Sfx.unlock(); Sfx.setMuted(!Sfx.isMuted()); renderMute(); });
  renderMute();

  // nút toàn màn hình (máy tính, iPad, Android; iPhone dùng "Thêm vào MH chính")
  const fsBtn = $('fsBtn');
  if (fsSupported && !standalone) fsBtn.classList.remove('hidden');
  fsBtn.addEventListener('click', () => {
    Sfx.unlock();
    if (fsOn()) { try { (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch (e) { /* bỏ qua */ } }
    else goFullscreen();
  });
  const renderFs = () => { fsBtn.textContent = fsOn() ? '⛶ THOÁT' : '⛶ TOÀN MH'; setTimeout(resize, 100); };
  document.addEventListener('fullscreenchange', renderFs);
  document.addEventListener('webkitfullscreenchange', renderFs);

  // lưu sẵn để chơi không cần mạng (khi chạy trên web thật)
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    try { navigator.serviceWorker.register('sw.js').catch(() => {}); } catch (e) { /* bỏ qua */ }
  }

  function pause() {
    if (S.mode === 'menu' || S.paused || S.state === 'over' || S.state === 'end') return;
    S.paused = true; Sfx.suspend();
    drags.clear(); KB.charging = false; keys.clear();
    showOnly('paused');
  }
  function resume() {
    Sfx.unlock(); Sfx.resume();
    showOnly(null);
    S.paused = false; last = performance.now();
  }
  function togglePause() { if (S.paused) resume(); else pause(); }
  $('pauseBtn').addEventListener('click', pause);
  $('pauseBtn2').addEventListener('click', pause);
  $('resumeBtn').addEventListener('click', resume);
  $('quitBtn').addEventListener('click', showMenu);
  // chơi lại chế độ hiện tại từ đầu
  $('restartBtn').addEventListener('click', () => {
    S.paused = false; Sfx.resume(); last = performance.now();
    startMode(S.mode);
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  window.addEventListener('pagehide', pause);

  // chặn cuộn, phóng to, chạm đúp trên iOS
  document.addEventListener('touchmove', (e) => { if (!e.target.closest('.overlay')) e.preventDefault(); }, { passive: false });
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('dblclick', (e) => e.preventDefault());
  document.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 200));
  if (window.visualViewport) window.visualViewport.addEventListener('resize', resize);

  // hình gà trong menu
  document.querySelectorAll('canvas.icon').forEach((cv) => {
    cv.width = 22; cv.height = 22;
    cv.getContext('2d').drawImage(Sprites.chicken(cv.dataset.type, 1), 0, 0);
  });
  if (isIOS && !standalone) $('iosHint').style.display = 'block';
  if (/Windows/.test(navigator.userAgent) && /^https?:$/.test(location.protocol) && location.hostname !== '127.0.0.1' && window.top === window) $('dlWin').style.display = 'block';

  // cho kiểm thử tự động
  window.__game = { S, KB, makeBoss, startBossWave, TYPES, get W() { return W; }, get H() { return H; }, get views() { return views; }, neckOf, throwRing, flickOf, startMode, get layout() { return layout; }, setLayout(l) { vsLayout = l; } };

  showMenu();
  requestAnimationFrame(frame);
})();
