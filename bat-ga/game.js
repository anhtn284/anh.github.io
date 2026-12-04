/* ===== Ném Vòng Bắt Gà – logic game ===== */
'use strict';

(() => {
  const $ = (id) => document.getElementById(id);
  const screen = $('screen');
  const sctx = screen.getContext('2d');

  // Canvas độ phân giải thấp (pixel thật của game)
  const low = document.createElement('canvas');
  const ctx = low.getContext('2d');

  let W = 240, H = 180, SCALE = 4, DPR = 1;
  let grassTop = 140, groundY = 150;
  let bg = null, fg = null;

  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[(Math.random() * arr.length) | 0];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  const TYPES = {
    hen:     { score: 500,  speed: 42 },
    rooster: { score: 1000, speed: 62 },
    golden:  { score: 2500, speed: 88 },
  };
  const TYPE_NAMES = { hen: 'GÀ MÁI', rooster: 'GÀ TRỐNG', golden: 'GÀ VÀNG' };

  const TAUNTS = ['Lêu lêu!', 'Hụt rồi nhé!', 'Bắt được tui đâu!', 'Cục ta cục tác!', 'Lêu lêu ~'];
  const DOG_LINES = ['Hứ!', 'Chậc chậc...', 'Tay mơ quá!', 'Gà thôi mà cũng hụt?', 'Ném thế à?', 'Haizz...'];

  /* ---------------- Kích thước & bố cục (hợp iPhone/iPad) ---------------- */
  function resize() {
    const vw = window.innerWidth, vh = window.innerHeight;
    DPR = Math.min(window.devicePixelRatio || 1, 3);
    const devW = Math.round(vw * DPR), devH = Math.round(vh * DPR);
    // Cạnh nhỏ nhất của màn hình ≈ 180 pixel game; hệ số phóng là số nguyên → pixel sắc nét
    SCALE = Math.max(1, Math.round(Math.min(devW, devH) / 180));
    W = Math.ceil(devW / SCALE);
    H = Math.ceil(devH / SCALE);
    low.width = W; low.height = H;
    screen.width = devW; screen.height = devH;
    screen.style.width = vw + 'px';
    screen.style.height = vh + 'px';

    const hudCss = $('hud').offsetHeight || 60;
    const hudLow = Math.ceil(hudCss * DPR / SCALE);
    groundY = H - hudLow - 4;
    grassTop = groundY - 16;
    buildBackground();
    // giữ gà trong khung khi xoay màn hình
    for (const c of S.chickens) {
      c.x = clamp(c.x, 12, W - 12);
      if (c.state === 'fly') c.y = clamp(c.y, 14, grassTop - 6);
    }
  }

  /* ---------------- Nền cảnh pixel ---------------- */
  function buildBackground() {
    bg = Sprites.makeCanvas(W, H);
    const b = bg.getContext('2d');
    const { disc, outlinedDisc, px } = Sprites;
    // trời
    const bands = ['#3cbcfc', '#54c4fc', '#68ccfc', '#80d4fc', '#a4e4fc'];
    const bandH = Math.ceil(grassTop / bands.length);
    bands.forEach((c, i) => px(b, 0, i * bandH, c, W, bandH + 1));
    // mặt trời
    disc(b, W - 26, 22, 10, 10, '#fce4a0');
    disc(b, W - 26, 22, 8, 8, '#fcfcd0');
    // mây
    const rng = mulberry(7);
    for (let i = 0; i < Math.max(3, W / 70); i++) {
      const cx = rng() * W, cy = 18 + rng() * grassTop * 0.35;
      for (let j = 0; j < 4; j++) disc(b, cx + j * 7 - 10, cy + (j % 2 ? -3 : 0), 7, 5, '#ffffff');
      px(b, cx - 16, cy + 2, '#ffffff', 34, 3);
    }
    // đồi xa
    for (let x = 0; x < W; x++) {
      const h = 26 + Math.sin(x / 23) * 6 + Math.sin(x / 9 + 1) * 2;
      px(b, x, grassTop - h, '#58d854', 1, h);
      const h2 = 14 + Math.sin(x / 31 + 2) * 5;
      px(b, x, grassTop - h2, '#00a844', 1, h2);
    }
    px(b, 0, grassTop, '#00a844', W, H - grassTop);
    // hàng rào gỗ
    const fy = grassTop - 12;
    px(b, 0, fy + 2, '#000', W, 3); px(b, 0, fy + 3, '#c87c3c', W, 1);
    px(b, 0, fy + 7, '#000', W, 3); px(b, 0, fy + 8, '#c87c3c', W, 1);
    for (let x = 3; x < W; x += 14) {
      px(b, x, fy - 1, '#000', 4, 14);
      px(b, x + 1, fy, '#e0a060', 2, 13);
    }
    // chuồng gà bên phải
    if (W > 150) drawCoop(b, W - 52, grassTop);
    // cây bên trái
    drawTree(b, 18, grassTop);

    // tiền cảnh: cỏ cao (vẽ đè lên gà để gà như chui từ bụi ra)
    fg = Sprites.makeCanvas(W, H);
    const f = fg.getContext('2d');
    px(f, 0, grassTop + 6, '#000', W, 1);
    px(f, 0, grassTop + 7, '#00a800', W, groundY - grassTop);
    const r2 = mulberry(3);
    const base = grassTop + 8;
    // các ngọn cỏ hình tam giác, viền đen ở đỉnh
    for (let pass = 0; pass < 2; pass++) {
      for (let x0 = (pass ? 2 : 0); x0 < W + 4; x0 += 4) {
        const peak = (pass ? 6 : 9) + ((r2() * 6) | 0);
        const col = pass ? '#58d854' : '#00a800';
        for (let dx = -3; dx <= 3; dx++) {
          const h = peak - Math.abs(dx) * 2;
          if (h <= 0) continue;
          const x = x0 + dx;
          px(f, x, base - h, '#000', 1, 1);
          px(f, x, base - h + 1, col, 1, h);
        }
      }
    }
    px(f, 0, base, '#00a800', W, groundY - base);
    for (let x = 0; x < W; x += 2) px(f, x + ((r2() * 2) | 0), base + 1 + ((r2() * (groundY - base - 1)) | 0), '#58d854', 1, 1);
    // đất
    px(f, 0, groundY, '#000', W, 1);
    px(f, 0, groundY + 1, '#a0602c', W, H - groundY);
    for (let i = 0; i < W * (H - groundY) / 25; i++) {
      px(f, (r2() * W) | 0, groundY + 2 + ((r2() * (H - groundY)) | 0), '#7c4410', 2, 1);
    }
  }

  function drawTree(b, x, base) {
    const { disc, outlinedDisc, px } = Sprites;
    const th = Math.min(base - 30, 70);
    px(b, x - 4, base - th, '#000', 9, th);
    px(b, x - 3, base - th, '#8c4c18', 7, th);
    px(b, x - 1, base - th, '#b06828', 2, th);
    const cy = base - th - 4;
    outlinedDisc(b, x - 10, cy + 6, 12, 10, '#00a844');
    outlinedDisc(b, x + 10, cy + 4, 13, 11, '#00a844');
    outlinedDisc(b, x, cy - 8, 15, 12, '#00a844');
    disc(b, x - 10, cy + 6, 12, 10, '#00a844');
    disc(b, x + 10, cy + 4, 13, 11, '#00a844');
    disc(b, x - 3, cy - 10, 9, 7, '#58d854');
    disc(b, x + 10, cy + 1, 6, 5, '#58d854');
  }

  function drawCoop(b, x, base) {
    const { px } = Sprites;
    const w = 34, h = 22;
    const y = base - h;
    // mái
    for (let i = 0; i < 12; i++) {
      px(b, x - 3 + i, y - i, '#000', w + 6 - i * 2, 1);
      px(b, x - 2 + i, y - i, i % 3 === 0 ? '#a01808' : '#d82800', w + 4 - i * 2, 1);
    }
    px(b, x, y, '#000', w, h);
    px(b, x + 1, y + 1, '#c84c0c', w - 2, h - 1);
    for (let i = 3; i < w - 2; i += 4) px(b, x + i, y + 1, '#a03808', 1, h - 1);
    // cửa
    px(b, x + 12, y + 8, '#000', 10, h - 8);
    px(b, x + 13, y + 9, '#3c1c00', 8, h - 9);
    px(b, x + 2, y + 5, '#000', 7, 6);
    px(b, x + 3, y + 6, '#fce4a0', 5, 4);
  }

  function mulberry(a) {
    return () => {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function loadHi() { try { return +(localStorage.getItem('batga_hi') || 0); } catch (e) { return 0; } }

  /* ---------------- Trạng thái game ---------------- */
  const S = {
    state: 'title', // title | intro | play | wavePause | dog | roundEnd | gameover
    round: 1, score: 0, hi: loadHi(),
    results: [], next: 0, rings: 3, waveTime: 0,
    chickens: [], thrown: [], parts: [], pops: [], dog: null,
    timer: 0, paused: false, flash: 0, shake: 0,
  };

  function need() { return Math.min(9, 6 + Math.floor((S.round - 1) / 2)); }
  function speedMul() { return Math.min(2.1, 1 + 0.12 * (S.round - 1)); }
  function pairs() { return S.round >= 3; }

  function chooseType() {
    const r = Math.random();
    const pg = Math.min(0.15, 0.06 + 0.012 * S.round);
    const pr = Math.min(0.45, 0.25 + 0.04 * S.round);
    if (r < pg) return 'golden';
    if (r < pg + pr) return 'rooster';
    return 'hen';
  }

  function makeChicken(idx, demo = false) {
    const type = demo ? pick(['hen', 'rooster', 'golden']) : chooseType();
    const sp = TYPES[type].speed * (demo ? 0.8 : speedMul());
    const ang = rand(-Math.PI * 0.85, -Math.PI * 0.15);
    return {
      idx, type, demo,
      x: rand(30, W - 30), y: grassTop + 10,
      vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, speed: sp,
      state: 'rise', t: 0, turnT: rand(0.5, 1.5), anim: rand(0, 1),
      face: Math.random() < 0.5 ? -1 : 1, ring: null,
    };
  }

  function newGame() {
    S.round = 1; S.score = 0;
    startRound();
  }

  function startRound() {
    S.results = new Array(10).fill(null);
    S.next = 0;
    S.chickens = []; S.thrown = []; S.dog = null;
    $('roundLabel').textContent = 'MÀN ' + S.round;
    updateHud();
    showBanner('MÀN ' + S.round, 'Cần bắt ' + need() + '/10 con gà');
    Sfx.roundStart();
    S.state = 'intro'; S.timer = 1.8;
  }

  function startWave() {
    const n = pairs() && S.next <= 8 ? 2 : 1;
    S.chickens = [];
    for (let i = 0; i < n; i++) S.chickens.push(makeChicken(S.next + i));
    S.next += n;
    S.rings = 3;
    S.waveTime = Math.max(4, 7.5 - 0.35 * (S.round - 1)) + (n === 2 ? 1.5 : 0);
    S.state = 'play';
    Sfx.cluck();
    updateHud();
  }

  function endWave() {
    const escaped = S.chickens.some((c) => c.escaped);
    if (escaped) {
      S.state = 'dog';
      S.dog = { x: clamp(W / 2, 30, W - 30), y: grassTop + 30, t: 0, mood: Math.random() < 0.5 ? 'sneer' : 'sneer2', line: pick(DOG_LINES), said: false };
      S.timer = 2.2;
    } else {
      S.state = 'wavePause';
      S.timer = 0.7;
    }
  }

  function afterWave() {
    S.dog = null;
    clearBubbles();
    if (S.next >= 10) endRound(); else startWave();
  }

  function endRound() {
    const caught = S.results.filter(Boolean).length;
    if (caught >= need()) {
      let sub = 'Bắt được ' + caught + '/10 con';
      if (caught === 10) {
        const bonus = 10000 * Math.min(S.round, 5);
        S.score += bonus;
        sub = 'HOÀN HẢO! Thưởng ' + bonus.toLocaleString('vi-VN') + ' điểm';
        Sfx.perfect();
      }
      updateHud();
      showBanner('QUA MÀN!', sub);
      Sfx.roundClear();
      S.state = 'roundEnd'; S.timer = 2.4;
    } else {
      gameOver(caught);
    }
  }

  function gameOver(caught) {
    S.state = 'gameover';
    const newHi = S.score > S.hi;
    if (newHi) { S.hi = S.score; try { localStorage.setItem('batga_hi', String(S.hi)); } catch (e) { /* bỏ qua */ } }
    S.dog = { x: W / 2, y: grassTop + 30, t: 0, mood: 'laugh', line: 'Ha ha ha! Về tập thêm đi!', said: false, stay: true };
    Sfx.gameOver();
    setTimeout(() => {
      if (S.state !== 'gameover') return;
      $('goReason').textContent = 'Màn ' + S.round + ': bắt được ' + caught + '/10 con, cần ' + need() + ' con.';
      $('goScore').textContent = S.score.toLocaleString('vi-VN');
      $('goHi').textContent = newHi ? '★ KỶ LỤC MỚI! ★' : 'KỶ LỤC: ' + S.hi.toLocaleString('vi-VN');
      $('gameover').classList.remove('hidden');
    }, 2200);
  }

  /* ---------------- Ném vòng ---------------- */
  function throwRing(tx, ty) {
    if (S.state !== 'play' || S.rings <= 0) return;
    S.rings--;
    const sx = W / 2, sy = H + 8;
    const dist = Math.hypot(tx - sx, ty - sy);
    S.thrown.push({ sx, sy, tx, ty, x: sx, y: sy, p: 0, dur: 0.16 + dist / 1100, state: 'fly', r: 14, spin: 0, vx: 0, vy: 0, c: null });
    Sfx.throwRing();
    updateHud();
  }

  // điểm cổ gà trong toạ độ màn hình
  function neckOf(c) { return { x: c.x + 4 * c.face, y: c.y - 1 }; }

  function catchable(c) { return !c.demo && (c.state === 'fly' || c.state === 'rise'); }

  function updateRings(dt) {
    for (const r of S.thrown) {
      if (r.state === 'fly') {
        r.p = Math.min(1, r.p + dt / r.dur);
        const e = r.p;
        r.x = r.sx + (r.tx - r.sx) * e;
        r.y = r.sy + (r.ty - r.sy) * e - Math.sin(Math.PI * e) * 22;
        r.r = 14 - 7 * e;
        r.spin += dt * 18;
        if (r.p > 0.6) {
          for (const c of S.chickens) {
            if (!catchable(c)) continue;
            const n = neckOf(c);
            if (Math.hypot(n.x - r.x, n.y - r.y) < 9) { hitChicken(c, r); break; }
          }
        }
        if (r.state === 'fly' && r.p >= 1) {
          r.state = 'drop'; r.vx = rand(-20, 20); r.vy = -30;
          Sfx.miss();
        }
      } else if (r.state === 'drop') {
        r.vy += 380 * dt; r.x += r.vx * dt; r.y += r.vy * dt; r.spin += dt * 10;
      } else if (r.state === 'stuck') {
        const n = neckOf(r.c);
        r.x = n.x; r.y = n.y + (r.c.flip ? -2 : 0) + 1;
      }
    }
    S.thrown = S.thrown.filter((r) => !(r.state === 'drop' && r.y > H + 20) && !(r.state === 'stuck' && r.c.state === 'landed'));
  }

  function hitChicken(c, r) {
    r.state = 'stuck'; r.c = c;
    c.state = 'caught'; c.t = 0; c.ring = r;
    S.results[c.idx] = true;
    const pts = TYPES[c.type].score;
    S.score += pts;
    S.pops.push({ x: c.x, y: c.y - 14, t: 0, text: '+' + pts, color: c.type === 'golden' ? '#f8d030' : '#ffffff' });
    feathers(c, 10);
    S.flash = 0.08;
    Sfx.catch();
    updateHud();
  }

  function feathers(c, n) {
    const pal = Sprites.CHICKEN_PAL[c.type];
    for (let i = 0; i < n; i++) {
      S.parts.push({ x: c.x + rand(-5, 5), y: c.y + rand(-4, 4), vx: rand(-50, 50), vy: rand(-60, 10), t: 0, life: rand(0.8, 1.5), col: pick([pal.L, pal.B, pal.W]) });
    }
  }

  /* ---------------- Cập nhật gà ---------------- */
  function updateChicken(c, dt) {
    c.t += dt;
    c.anim += dt * (c.state === 'caught' ? 16 : 8);
    const top = 14, bottom = grassTop - 6;
    switch (c.state) {
      case 'rise':
        c.x += c.vx * 0.4 * dt; c.y -= 70 * dt;
        if (c.y < grassTop - 18) c.state = 'fly';
        break;
      case 'fly': {
        c.x += c.vx * dt; c.y += c.vy * dt;
        if (c.x < 12) { c.x = 12; c.vx = Math.abs(c.vx); }
        if (c.x > W - 12) { c.x = W - 12; c.vx = -Math.abs(c.vx); }
        if (c.y < top) { c.y = top; c.vy = Math.abs(c.vy); }
        if (c.y > bottom) { c.y = bottom; c.vy = -Math.abs(c.vy); }
        c.turnT -= dt;
        if (c.turnT <= 0) {
          const ang = Math.atan2(c.vy, c.vx) + rand(-1.6, 1.6);
          c.vx = Math.cos(ang) * c.speed; c.vy = Math.sin(ang) * c.speed;
          c.turnT = rand(0.5, 1.6) / Math.sqrt(speedMul());
        }
        if (Math.abs(c.vx) > 3) c.face = c.vx > 0 ? 1 : -1;
        if (((c.anim * 1.5) | 0) % 6 === 0 && Math.random() < dt * 3) Sfx.flap();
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
        if (!c.said) { c.said = true; say(c, pick(TAUNTS), 1.1, -14); Sfx.taunt(); }
        if (c.t > 1.2) { c.state = 'flee'; c.vy = -170; c.vx = rand(-30, 30); }
        break;
      case 'flee':
        c.x += c.vx * dt; c.y += c.vy * dt;
        if (c.vx) c.face = c.vx > 0 ? 1 : -1;
        if (c.y < -30) c.state = 'gone';
        break;
    }
  }

  /* ---------------- Bong bóng thoại (HTML, chữ Việt rõ nét) ---------------- */
  const bubbles = [];
  function say(obj, text, dur, dy) {
    const el = document.createElement('div');
    el.className = 'bubble';
    el.textContent = text;
    $('bubbles').appendChild(el);
    bubbles.push({ el, obj, until: performance.now() + dur * 1000, dy });
  }
  function clearBubbles() { while (bubbles.length) bubbles.pop().el.remove(); }
  function updateBubbles() {
    const now = performance.now();
    const k = SCALE / DPR;
    for (let i = bubbles.length - 1; i >= 0; i--) {
      const b = bubbles[i];
      if (now > b.until && !b.obj.stay) { b.el.remove(); bubbles.splice(i, 1); continue; }
      let x = b.obj.x * k, y = (b.obj.y + b.dy) * k;
      const half = b.el.offsetWidth / 2 + 4;
      x = clamp(x, half, window.innerWidth - half);
      b.el.style.left = x + 'px';
      b.el.style.top = Math.max(y, b.el.offsetHeight + 40) + 'px';
    }
  }

  /* ---------------- Vòng lặp chính ---------------- */
  function update(dt) {
    S.flash = Math.max(0, S.flash - dt);

    if (S.state === 'title') {
      // gà bay tự do làm nền màn hình chờ
      while (S.chickens.length < 3) { const c = makeChicken(-1, true); c.y = rand(30, grassTop - 30); c.state = 'fly'; S.chickens.push(c); }
      S.chickens.forEach((c) => updateChicken(c, dt));
      return;
    }

    for (const c of S.chickens) updateChicken(c, dt);
    updateRings(dt);

    if (S.state === 'play') {
      S.waveTime -= dt;
      const ringsInAir = S.thrown.some((r) => r.state === 'fly');
      const outOfRings = S.rings <= 0 && !ringsInAir;
      if (S.waveTime <= 0 || outOfRings) {
        for (const c of S.chickens) {
          if (c.state === 'fly' || c.state === 'rise') {
            c.state = 'taunt'; c.t = 0; c.escaped = true;
            S.results[c.idx] = false;
          }
        }
        updateHud();
      }
      const done = S.chickens.every((c) => c.state === 'landed' || c.state === 'gone');
      if (done) endWave();
    } else if (S.state === 'intro') {
      S.timer -= dt;
      if (S.timer <= 0) { hideBanner(); startWave(); }
    } else if (S.state === 'wavePause') {
      S.timer -= dt;
      if (S.timer <= 0) afterWave();
    } else if (S.state === 'dog' || S.state === 'gameover') {
      const d = S.dog;
      if (d) {
        d.t += dt;
        const target = grassTop - 20;
        d.y += (target - d.y) * Math.min(1, dt * 8);
        if (!d.said && d.t > 0.35) {
          d.said = true;
          say(d, d.line, 1.6, -18);
          if (d.mood === 'laugh') Sfx.dogLaugh(); else Sfx.hmph();
        }
      }
      if (S.state === 'dog') {
        S.timer -= dt;
        if (S.timer <= 0) afterWave();
      }
    } else if (S.state === 'roundEnd') {
      S.timer -= dt;
      if (S.timer <= 0) { hideBanner(); S.round++; startRound(); }
    }

    for (const p of S.parts) { p.t += dt; p.vy += 60 * dt; p.vx *= 0.97; p.x += p.vx * dt + Math.sin(p.t * 8) * 0.3; p.y += p.vy * dt; }
    S.parts = S.parts.filter((p) => p.t < p.life);
    for (const p of S.pops) { p.t += dt; p.y -= 18 * dt; }
    S.pops = S.pops.filter((p) => p.t < 1);
  }

  function drawChicken(c) {
    if (c.state === 'landed' || c.state === 'gone') return;
    let img, w = 22, h = 22;
    if (c.state === 'taunt') {
      img = Sprites.chicken(c.type, ((c.t * 6) | 0) % 2 ? 'taunt2' : 'taunt');
      h = 20;
      const bob = ((c.t * 6) | 0) % 2;
      ctx.drawImage(img, Math.round(c.x - w / 2), Math.round(c.y - h / 2 - bob));
      return;
    }
    if (c.state === 'caught' || c.state === 'fall') img = Sprites.chicken(c.type, c.state === 'caught' ? (((c.anim | 0) % 2) ? 'panic' : 2) : 'panic');
    else img = Sprites.chicken(c.type, [0, 1, 2, 1][(c.anim | 0) % 4]);
    ctx.save();
    ctx.translate(Math.round(c.x), Math.round(c.y));
    ctx.scale(c.face, c.flip ? -1 : 1);
    ctx.drawImage(img, -11, -11);
    ctx.restore();
  }

  function drawRing(r, front) {
    let rx = r.r, ry = r.r * 0.42;
    if (r.state === 'stuck') { rx = 6; ry = 2.4; }
    if (r.state === 'drop') rx = Math.max(2, Math.abs(Math.cos(r.spin)) * 9);
    const steps = Math.ceil(rx * 8);
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2 + (r.state === 'fly' ? r.spin : 0);
      const isFront = Math.sin(a) > 0;
      if (front !== undefined && isFront !== front) continue;
      const x = Math.round(r.x + Math.cos(a) * rx), y = Math.round(r.y + Math.sin(a) * ry);
      const seg = Math.floor((i / steps) * 8) % 2;
      ctx.fillStyle = '#000';
      ctx.fillRect(x - 1, y - 1, 3, 3);
    }
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2 + (r.state === 'fly' ? r.spin : 0);
      const isFront = Math.sin(a) > 0;
      if (front !== undefined && isFront !== front) continue;
      const x = Math.round(r.x + Math.cos(a) * rx), y = Math.round(r.y + Math.sin(a) * ry);
      const seg = Math.floor((i / steps) * 8) % 2;
      ctx.fillStyle = seg ? '#e02010' : '#f8c800';
      ctx.fillRect(x, y, 1, 1);
    }
  }

  function draw() {
    ctx.drawImage(bg, 0, 0);

    // vòng bị kẹt: nửa sau vẽ trước con gà
    for (const r of S.thrown) if (r.state === 'stuck') drawRing(r, false);
    for (const c of S.chickens) drawChicken(c);
    for (const r of S.thrown) if (r.state === 'stuck') drawRing(r, true);

    if (S.dog) {
      const img = Sprites.dog(S.dog.mood === 'laugh' ? (((S.dog.t * 5) | 0) % 2 ? 'laugh' : 'sneer') : S.dog.mood);
      const shake = S.dog.mood === 'laugh' ? (((S.dog.t * 10) | 0) % 2) : 0;
      ctx.drawImage(img, Math.round(S.dog.x - 18), Math.round(S.dog.y - 17 - shake));
    }

    ctx.drawImage(fg, 0, 0);

    for (const p of S.parts) { ctx.fillStyle = p.col; ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 1); }
    for (const r of S.thrown) if (r.state !== 'stuck') drawRing(r);
    for (const p of S.pops) {
      if (p.t > 0.8 && ((p.t * 20) | 0) % 2) continue;
      Sprites.text(ctx, p.text, Math.round(p.x - Sprites.textWidth(p.text) / 2), Math.round(p.y), p.color);
    }

    if (S.flash > 0) { ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(0, 0, W, H); }

    // thời gian còn lại: thanh nhỏ phía trên cỏ
    if (S.state === 'play') {
      const maxT = Math.max(4, 7.5 - 0.35 * (S.round - 1)) + (S.chickens.length === 2 ? 1.5 : 0);
      const frac = clamp(S.waveTime / maxT, 0, 1);
      const bw = 40, bx = Math.round(W / 2 - bw / 2), by = groundY + 3;
      Sprites.px(ctx, bx - 1, by - 1, '#000', bw + 2, 4);
      Sprites.px(ctx, bx, by, frac > 0.3 ? '#f8d030' : '#e02010', Math.round(bw * frac), 2);
    }

    // phóng lên màn hình thật, giữ pixel sắc nét
    sctx.imageSmoothingEnabled = false;
    sctx.drawImage(low, 0, 0, W * SCALE, H * SCALE);
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!S.paused) { update(dt); draw(); updateBubbles(); }
    requestAnimationFrame(frame);
  }

  /* ---------------- HUD ---------------- */
  function updateHud() {
    const ri = $('ringIcons');
    ri.innerHTML = '';
    for (let i = 0; i < 3; i++) {
      const d = document.createElement('div');
      d.className = 'ring-ico' + (i >= S.rings ? ' used' : '');
      ri.appendChild(d);
    }
    const m = $('marks');
    m.innerHTML = '';
    const cur = S.chickens.filter((c) => !c.demo && c.idx >= 0).map((c) => c.idx);
    for (let i = 0; i < 10; i++) {
      const d = document.createElement('div');
      const r = S.results[i];
      d.className = 'mark' + (r === true ? ' caught' : r === false ? ' miss' : '') +
        (r == null && cur.includes(i) && S.state === 'play' ? ' cur' : '') + (i === need() - 1 ? ' need' : '');
      m.appendChild(d);
    }
    $('needLabel').textContent = 'CẦN BẮT ' + need() + ' CON';
    $('score').textContent = String(S.score).padStart(6, '0');
  }

  function showBanner(t, sub) {
    $('bannerText').textContent = t;
    $('bannerSub').textContent = sub || '';
    $('banner').classList.remove('hidden');
  }
  function hideBanner() { $('banner').classList.add('hidden'); }

  /* ---------------- Điều khiển (chạm / chuột) ---------------- */
  function toLow(e) {
    const k = SCALE / DPR;
    return { x: e.clientX / k, y: e.clientY / k };
  }
  screen.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    Sfx.unlock();
    const p = toLow(e);
    throwRing(p.x, p.y);
  });
  // chặn cuộn, phóng to, chạm đúp trên iOS
  document.addEventListener('touchmove', (e) => { if (!e.target.closest('.overlay')) e.preventDefault(); }, { passive: false });
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('dblclick', (e) => e.preventDefault());
  let lastTouch = 0;
  document.addEventListener('touchend', (e) => {
    const now = Date.now();
    if (now - lastTouch < 350 && !e.target.closest('button')) e.preventDefault();
    lastTouch = now;
  }, { passive: false });
  document.addEventListener('contextmenu', (e) => e.preventDefault());

  $('startBtn').addEventListener('click', () => {
    Sfx.unlock();
    $('title').classList.add('hidden');
    S.chickens = [];
    newGame();
  });
  $('againBtn').addEventListener('click', () => {
    Sfx.unlock();
    $('gameover').classList.add('hidden');
    clearBubbles();
    newGame();
  });
  const muteBtn = $('muteBtn');
  function renderMute() { muteBtn.textContent = Sfx.isMuted() ? '♪ TẮT' : '♪ BẬT'; }
  muteBtn.addEventListener('click', () => { Sfx.unlock(); Sfx.setMuted(!Sfx.isMuted()); renderMute(); });
  renderMute();

  // tạm dừng khi chuyển ứng dụng / khoá máy
  function pause() {
    if (S.state === 'title' || S.state === 'gameover' || S.paused) return;
    S.paused = true; Sfx.suspend();
    $('paused').classList.remove('hidden');
  }
  $('resumeBtn').addEventListener('click', () => {
    Sfx.unlock(); Sfx.resume();
    $('paused').classList.add('hidden');
    S.paused = false; last = performance.now();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  window.addEventListener('pagehide', pause);

  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 200));
  if (window.visualViewport) window.visualViewport.addEventListener('resize', resize);

  // Hình gà trong bảng điểm của màn hình chờ
  document.querySelectorAll('canvas.icon').forEach((cv) => {
    cv.width = 22; cv.height = 22;
    cv.getContext('2d').drawImage(Sprites.chicken(cv.dataset.type, 1), 0, 0);
  });
  $('hiTitle').textContent = S.hi.toLocaleString('vi-VN');
  const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (isIOS && !navigator.standalone) $('iosHint').style.display = 'block';

  // cho phép kiểm thử tự động
  window.__game = { S, get W() { return W; }, get H() { return H; }, neckOf, throwRing };

  resize();
  updateHud();
  requestAnimationFrame(frame);
})();
