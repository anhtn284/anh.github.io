// HỨNG BIA CÔNG TY — logic game
(() => {
const $ = id => document.getElementById(id);
const cv = $('screen'), ctx = cv.getContext('2d');
let W = 0, H = 0, DPR = 1, SAFE_T = 0, SAFE_B = 0;

// ---------- MỐC ĐIỂM: đổi cosplay & quay mặt ----------
// Trước mốc nổ gen: "filter anime" (em gái tai mèo). Nổ gen = tắt filter, lộ đồng nghiệp thật.
// Kiểu "búp bê Nga": mặc chồng nhiều lớp, mỗi mốc bỏ một lớp ngoài, bên trong là một bộ khác (vẫn kín).
const MILESTONES = [
  { at: 0,    costume: 9,  front: false, strain: 0.05, cap: 'Lạnh quá anh ơi, em mặc hơi nhiều lớp... 🥶' },
  { at: 100,  costume: 10, front: false, strain: 0.12, cap: 'Bỏ một lớp rồi nè... vẫn còn nhiều lắm 😏' },
  { at: 200,  costume: 8,  front: true,  strain: 0.25, cap: 'Hoodie mèo đây anh! Nhìn gì mà nhìn 😾' },
  { at: 300,  costume: 1,  front: true,  strain: 0.4,  cap: 'Dạ chủ nhân muốn uống thêm không ạ? (hóp bụng...)' },
  { at: 400,  costume: 2,  front: true,  strain: 0.6,  cap: 'Em y tá chuyên trị... say xỉn! 💉 (khuy sắp bung...)' },
  { at: 500,  costume: 5,  front: true,  strain: 0.85, cap: 'Anh mà thắng thì dẫn em đi đâu cũng được', hostel: true },
  { at: 600,  costume: 5,  front: true,  burst: true },
  { at: 700,  costume: 6,  front: true,  cap: 'Grào! Bên trong là khủng long nè 🦖' },
  { at: 800,  costume: 7,  front: true,  cap: 'Trong khủng long là... siêu nhân sịp đỏ!' },
  { at: 900,  costume: 3,  front: true,  cap: 'Ơ, trong siêu nhân lại là áo dài 🤔' },
  { at: 1000, costume: 11, front: true,  cap: 'Lớp trong cùng: đồ ngủ gấu 🐻 Hết lớp rồi, về ngủ thôi!' },
];
const BURST_CAPS = {
  bia: 'Hàng thật giá thật: 5 năm nhậu không nghỉ 🍺',
  que: 'Hàng thật giá thật: toàn xương với lông 🦴',
  cu:  'Hàng thật giá thật: 70 tuổi vẫn nhậu đều 👴',
};
const CRATE_SLOTS = 20, MAX_LIVES = 3;

// ---------- NẠN NHÂN (đồng nghiệp) ----------
const DEFAULT_VICTIM = { id: 'demo', name: 'Nạn nhân bí ẩn', face: null, acc: 'glasses', body: 'bia', av: DEFAULT_AV, anime: DEFAULT_ANIME, fixed: true };
let victims = [], selId = localStorage.getItem('hb_sel') || 'demo';
const imgCache = {};
function loadVictims() {
  try { victims = JSON.parse(localStorage.getItem('hb_victims') || '[]'); } catch (e) { victims = []; }
  victims = [DEFAULT_VICTIM, ...victims.filter(v => v.id !== 'demo')];
  if (!victims.find(v => v.id === selId)) selId = 'demo';
}
function saveVictims() {
  try { localStorage.setItem('hb_victims', JSON.stringify(victims.filter(v => !v.fixed))); }
  catch (e) { alert('Bộ nhớ đầy, không lưu thêm ảnh được. Hãy xoá bớt nạn nhân.'); }
}
function faceImg(v) {
  if (!v.face) return null;
  if (!imgCache[v.id]) { const im = new Image(); im.src = v.face; imgCache[v.id] = im; }
  return imgCache[v.id];
}
function drawPortrait(c, size, v, img) {
  c.clearRect(0, 0, size, size);
  c.save(); c.translate(size / 2, size / 2 + size * 0.04);
  // khung tính cả tai (thỏ/cáo cao tới HEAD_Y - 35) và tóc hai bên
  const s = size / 56; c.scale(s, s); c.translate(0, -HEAD_Y + 9);
  setAnimeStyle(v.anime || DEFAULT_ANIME);
  const toBody = fn => { c.save(); c.translate(0, HEAD_Y); c.scale(1 / (HEAD_SCALE * 0.92), 1 / HEAD_SCALE); c.translate(0, -Y.headC); fn(); c.restore(); };
  toBody(() => animeHairBack(c));
  drawHead(c, BODIES[v.body] || BODIES.bia, true, img, v.acc, v.av);
  animeWig(c);
  toBody(() => animeSideLocks(c));
  c.restore();
}
function renderVictims() {
  const box = $('victims'); box.innerHTML = '';
  for (const v of victims) {
    const d = document.createElement('div');
    d.className = 'victim' + (v.id === selId ? ' sel' : '');
    const pc = document.createElement('canvas'); pc.width = pc.height = 128;
    const im = faceImg(v);
    const paint = () => drawPortrait(pc.getContext('2d'), 128, v, im);
    paint(); if (im && !im.complete) im.onload = paint;
    d.appendChild(pc);
    d.appendChild(document.createTextNode(v.name));
    if (!v.fixed) {
      const x = document.createElement('button'); x.className = 'del'; x.textContent = '✕';
      x.onclick = e => {
        e.stopPropagation();
        if (!confirm(`Xoá "${v.name}"?`)) return;
        victims = victims.filter(o => o !== v); delete imgCache[v.id];
        if (selId === v.id) selId = 'demo';
        saveVictims(); renderVictims();
      };
      d.appendChild(x);
    }
    d.onclick = () => { selId = v.id; localStorage.setItem('hb_sel', selId); renderVictims(); };
    box.appendChild(d);
  }
}

// form thêm đồng nghiệp
let draftRaw = null, draftFace = null, draftImg = null;
const AV_SEL = { shape: 'avShape', hair: 'avHair', beard: 'avBeard', skin: 'avSkin' };
for (const [k, id] of Object.entries(AV_SEL)) {
  $(id).innerHTML = Object.entries(AV_OPTIONS[k]).map(([v, t]) => `<option value="${v}">${t}</option>`).join('');
  $(id).value = DEFAULT_AV[k];
  $(id).onchange = drawDraft;
}
const ANIME_SEL = { hair: 'anHair', style: 'anStyle', ears: 'anEars' };
for (const [k, id] of Object.entries(ANIME_SEL)) {
  $(id).innerHTML = Object.entries(ANIME_OPTIONS[k]).map(([v, t]) => `<option value="${v}">${t}</option>`).join('');
  $(id).onchange = drawDraft;
}
function draftAnime() { const o = {}; for (const [k, id] of Object.entries(ANIME_SEL)) o[k] = $(id).value; return o; }
function randomizeAnime() {
  for (const [k, id] of Object.entries(ANIME_SEL)) { const keys = Object.keys(ANIME_OPTIONS[k]); $(id).value = keys[Math.floor(Math.random() * keys.length)]; }
}
function draftAv() {
  const av = { hairColor: DEFAULT_AV.hairColor };
  for (const [k, id] of Object.entries(AV_SEL)) av[k] = $(id).value;
  return av;
}
function drawDraft() {
  const hasPhoto = !!draftImg;
  $('fStyleBox').classList.toggle('hidden', !hasPhoto);
  ['avNote', 'avRow1', 'avRow2'].forEach(id => $(id).classList.toggle('hidden', hasPhoto));
  const v = { body: $('fBody').value, acc: $('fAcc').value, av: hasPhoto ? null : draftAv(), anime: draftAnime() };
  const img = draftImg;
  if (img && !img.complete) { img.onload = drawDraft; return; }
  drawPortrait($('preview').getContext('2d'), 120, v, img);
}
function processFace() {
  if (!draftRaw) { draftFace = null; draftImg = null; drawDraft(); return; }
  const c = document.createElement('canvas'); c.width = c.height = draftRaw.width;
  c.getContext('2d').drawImage(draftRaw, 0, 0);
  const st = $('fStyle').value;
  if (st !== 'photo') caricature(c, st === 'cartoon');
  draftFace = c.toDataURL('image/jpeg', 0.85);
  draftImg = new Image(); draftImg.onload = drawDraft; draftImg.src = draftFace;
}
$('addBtn').onclick = () => {
  $('addForm').classList.remove('hidden'); $('addBtn').classList.add('hidden');
  $('fName').value = ''; $('fFile').value = ''; $('fStyle').value = 'distort';
  draftRaw = null; draftFace = null; draftImg = null; randomizeAnime(); drawDraft();
};
$('cancelBtn').onclick = () => { $('addForm').classList.add('hidden'); $('addBtn').classList.remove('hidden'); };
$('fAcc').onchange = $('fBody').onchange = drawDraft;
$('fStyle').onchange = processFace;
$('anRandom').onclick = () => { randomizeAnime(); drawDraft(); };
$('fFile').onchange = e => {
  const file = e.target.files[0]; if (!file) return;
  const url = URL.createObjectURL(file), im = new Image();
  im.onload = () => {
    const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
    const side = Math.min(im.width, im.height);
    const sx = (im.width - side) / 2, sy = Math.max(0, (im.height - side) * 0.3);
    c.getContext('2d').drawImage(im, sx, sy, side, side, 0, 0, S, S);
    draftRaw = c; URL.revokeObjectURL(url); processFace();
  };
  im.src = url;
};
$('saveBtn').onclick = () => {
  const name = $('fName').value.trim() || 'Đồng nghiệp ' + victims.length;
  const v = { id: 'v' + Date.now(), name, face: draftFace, acc: $('fAcc').value, body: $('fBody').value, av: draftFace ? null : draftAv(), anime: draftAnime() };
  victims.push(v); selId = v.id; localStorage.setItem('hb_sel', selId);
  saveVictims(); renderVictims(); $('cancelBtn').onclick();
};

// ---------- KÍCH THƯỚC & BỐ CỤC ----------
function measureSafe() {
  const p = document.createElement('div');
  p.style.cssText = 'position:fixed;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom);visibility:hidden';
  document.body.appendChild(p);
  const cs = getComputedStyle(p); SAFE_T = parseFloat(cs.paddingTop) || 0; SAFE_B = parseFloat(cs.paddingBottom) || 0;
  p.remove();
}
let L = {};
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2.5);
  W = window.innerWidth; H = window.innerHeight;
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  measureSafe();
  const pad = 14, landscape = W > H * 1.05;
  let frame, board;
  if (landscape) {
    const top = SAFE_T + pad, bot = H - SAFE_B - pad, fw = Math.min(W * 0.32, (bot - top) * 0.6);
    frame = { x: W - pad - fw, y: top, w: fw, h: bot - top };
    board = { x: pad, y: top, w: frame.x - pad * 2 - 6, h: bot - top };
  } else {
    frame = { x: pad, y: SAFE_T + pad, w: W - pad * 2, h: Math.round(Math.min(H * 0.37, W * 0.95)) };
    const by = frame.y + frame.h + 18;
    board = { x: pad, y: by, w: W - pad * 2, h: H - SAFE_B - pad - by };
  }
  const tall = frame.w / frame.h < 0.8;
  const crateW = Math.max(100, Math.min(board.w * 0.3, 200)), crateH = crateW * 0.36;
  const crateY = board.y + board.h - crateH - 12;
  const charH = tall ? frame.h * 0.66 : frame.h - 14;
  L = {
    frame, board, tall, crateW, crateH, crateY, groundY: crateY + crateH,
    bottleH: Math.max(40, Math.min(board.w * 0.13, board.h * 0.12, 80)),
    charX: tall ? frame.x + frame.w / 2 : frame.x + frame.w * 0.72,
    charFoot: frame.y + frame.h - 6, charH,
  };
  if (G) { G.crate.x = clampCrate(G.crate.x); G.crate.tx = G.crate.x; }
}
function clampCrate(x) { return Math.min(Math.max(x, L.board.x + L.crateW / 2), L.board.x + L.board.w - L.crateW / 2); }
window.addEventListener('resize', resize);

// ---------- TRẠNG THÁI GAME ----------
let G = null, state = 'menu', last = 0, T = 0;
function newGame() {
  const v = victims.find(o => o.id === selId) || DEFAULT_VICTIM;
  G = {
    victim: v, face: faceImg(v),
    score: 0, bottles: 0, lives: MAX_LIVES, slots: [],
    items: [], parts: [], floats: [],
    spawnT: 1.0, slowT: 0, shake: 0, time: 0,
    crate: { x: L.board.x + L.board.w / 2, tx: L.board.x + L.board.w / 2, kv: 0 },
    mi: 0,
    ch: { costume: MILESTONES[0].costume, front: false, turn: -1, next: null, cap: MILESTONES[0].cap, hostel: false,
          strain: MILESTONES[0].strain, burst: null, bodyT: 0, anime: true },
    banner: null,
  };
  updateHud();
}

function rnd(a, b) { return a + Math.random() * (b - a); }
function pick(a) { return a[Math.floor(Math.random() * a.length)]; }

function spawn() {
  const s = G.score, r = Math.random(), bd = L.board;
  let kind;
  if (s < 40) kind = r < 0.08 ? 'panty' : 'beer';
  else if (r < 0.05) kind = 'gold';
  else if (r < 0.11) kind = 'panty';
  else if (r < 0.15) kind = 'ice';
  else if (r < 0.15 + Math.min(0.07, s * 0.0001 + 0.03)) kind = 'deadline';
  else if (r < 0.26 && s > 150) kind = 'boss';
  else kind = 'beer';
  const size = kind === 'beer' || kind === 'gold' || kind === 'panty' ? L.bottleH : L.bottleH * 0.8;
  const m = size * 0.5 + 10;
  const speed = bd.h * (0.42 + Math.min(s, 900) * 0.00065) * rnd(0.9, 1.12);
  G.items.push({
    kind, brand: kind === 'gold' ? 'gold' : pick(BRAND_KEYS),
    x: rnd(bd.x + m, bd.x + bd.w - m), y: bd.y - size * 0.3, vy: speed, size,
    rot: rnd(-0.25, 0.25), vr: rnd(-0.5, 0.5),
  });
}

function addFloat(text, x, y, color = '#ffe27a', size = 22) { G.floats.push({ text, x, y, color, size, t: 0 }); }
function addScore(n) {
  G.score = Math.max(0, G.score + n);
  while (G.mi + 1 < MILESTONES.length && G.score >= MILESTONES[G.mi + 1].at) {
    G.mi++; startTurn(MILESTONES[G.mi]);
  }
  updateHud();
}
function addSlots(brand, n) {
  for (let i = 0; i < n; i++) G.slots.push(brand);
  G.bottles += n;
  if (G.slots.length >= CRATE_SLOTS) {
    G.slots = []; Sound.full();
    addFloat('ĐỦ KÉT! +50', G.crate.x, L.crateY - 60, '#69f0ae', 28);
    addScore(50);
  }
}
const BURST_IDX = MILESTONES.findIndex(x => x.burst);
function startTurn(m) {
  const ch = G.ch;
  if (!m.burst && G.mi > BURST_IDX && !ch.burst && !ch.bodyT) { ch.bodyT = 1; ch.strain = 0; ch.anime = false; } // lỡ nhảy qua mốc nổ gen
  if (m.burst) { // nổ gen: không quay người, trống dồn rồi PỰC!
    ch.burst = { t: 0, popped: false, m }; Sound.drumroll();
    ch.cap = 'Ư... ư... không thở được... filter ơi cố lên 😣';
    return;
  }
  const reveal = m.front && !ch.front;
  ch.next = m; ch.turn = 0; ch.turnDur = reveal ? 1.4 : 0.7; ch.reveal = reveal;
  if (reveal) Sound.drumroll(); else Sound.bonus();
}
function finishSwap() {
  const ch = G.ch, m = ch.next;
  if (m.costume !== ch.costume) throwLayer(ch.costume);
  ch.costume = m.costume; ch.front = m.front; ch.cap = m.cap; if (m.hostel) ch.hostel = true;
  if (!ch.bodyT) ch.strain = m.strain || 0;
  if (ch.reveal) { G.zoom = { t: 0 }; Sound.cymbal(); G.banner = { text: 'LỘ MẶT: ' + G.victim.name.toUpperCase() + '!', t: 0 }; }
  else if (m.hostel) { Sound.cymbal(); G.banner = { text: '+500 ĐIỂM!', t: 0 }; }
  else G.banner = { text: 'BỎ LỚP NGOÀI! Còn ' + layersLeft() + ' lớp', t: 0 };
}
function layersLeft() { return MILESTONES.slice(G.mi + 1).filter(m => !m.burst).length; }
// lớp áo ngoài bay vèo ra khỏi khung
function throwLayer(idx) {
  const sc = L.charH / 106, x = L.charX, y = L.charFoot + Y.chest * sc, dir = Math.random() < 0.5 ? -1 : 1;
  G.parts.push({ cloth: true, color: COSTUME_COLORS[idx] || '#888', s: L.charH * 0.28, x, y, vx: dir * rnd(260, 420), vy: rnd(-520, -380), rot: 0, vr: dir * rnd(6, 10), life: 2.5, free: true });
  Sound.ice();
}
function waistPos() { return [L.charX, L.charFoot + Y.waist * (L.charH / 106)]; }
function popGen() {
  const ch = G.ch, [wx, wy] = waistPos();
  ch.burst.popped = true; ch.strain = 0; ch.front = true; ch.anime = false;
  if (G.mi === BURST_IDX) ch.cap = BURST_CAPS[G.victim.body] || BURST_CAPS.bia;
  Sound.pop(); G.shake = 0.8;
  G.banner = { text: 'TẮT FILTER! LỘ HÀNG THẬT 💥', t: 0 };
  G.zoom = { t: -0.6 }; // chờ khuy bay rồi mới zoom vào mặt thật
  for (let i = 0; i < 9; i++) G.parts.push({ btn: true, x: wx + rnd(-4, 4), y: wy + rnd(-6, 6), vx: rnd(-420, 420), vy: rnd(-520, -120), r: rnd(4, 6), rot: 0, life: 3, free: true });
  for (let i = 0; i < 10; i++) G.parts.push({ x: wx, y: wy, vx: rnd(-300, 300), vy: rnd(-380, -60), r: rnd(3, 6), c: '#e8cfa8', life: rnd(1, 1.8), rot: rnd(0, 6), free: true });
}

function catchItem(it) {
  const x = it.x, y = L.crateY - 20;
  switch (it.kind) {
    case 'beer': Sound.clink(); addSlots(it.brand, 1); addScore(10); addFloat('+10', x, y); break;
    case 'gold': Sound.bonus(); addSlots('gold', 1); addScore(20); addFloat('+20 VÀNG!', x, y, '#ffd23f', 26); break;
    case 'panty': Sound.bonus(); addSlots(it.brand, 2); addScore(20); addFloat('+2 CHAI 🩲', x, y, '#ff6fb0', 26); break;
    case 'ice': Sound.ice(); G.slowT = 5; addFloat('LẠNH! 🧊 chậm lại', x, y, '#80d8ff'); break;
    case 'deadline': Sound.bad(); G.shake = 0.35; addScore(-30); addFloat('-30 OT tối nay!', x, y, '#ff5252'); break;
    case 'boss': Sound.bad(); G.shake = 0.5; addScore(-50); addFloat('-50 Sếp tới! 😱', x, y, '#ff5252', 26); break;
  }
}
function breakItem(it) {
  if (!(it.kind === 'beer' || it.kind === 'gold' || it.kind === 'panty')) return;
  Sound.crash(); G.shake = 0.3;
  const glass = (BRANDS[it.brand] || BRANDS.heliken).glass;
  for (let i = 0; i < 14; i++) G.parts.push({ x: it.x, y: L.groundY - 4, vx: rnd(-160, 160), vy: rnd(-320, -80), r: rnd(2, 5), c: i % 3 ? glass : '#fffbe6', life: rnd(0.6, 1.1), rot: rnd(0, 6) });
  addFloat('CHOANG! 💥', it.x, L.groundY - 40, '#ff8a65');
  G.lives--; updateHud();
  if (G.lives <= 0) gameOver();
}

function update(dt) {
  G.time += dt;
  const slow = G.slowT > 0 ? 0.5 : 1;
  G.slowT = Math.max(0, G.slowT - dt); G.shake = Math.max(0, G.shake - dt);

  const c = G.crate;
  if (c.kv) c.tx += c.kv * W * 1.3 * dt;
  c.tx = clampCrate(c.tx);
  c.x += (c.tx - c.x) * Math.min(1, dt * 20);

  G.spawnT -= dt * slow;
  if (G.spawnT <= 0) {
    spawn();
    if (G.score > 250 && Math.random() < Math.min(0.35, G.score * 0.0004)) spawn();
    G.spawnT = Math.max(0.36, 1.0 - G.score * 0.0008) * rnd(0.75, 1.25);
  }

  for (let i = G.items.length - 1; i >= 0; i--) {
    const it = G.items[i];
    const prevBottom = it.y + it.size / 2;
    it.y += it.vy * dt * slow; it.rot += it.vr * dt * slow;
    const bottom = it.y + it.size / 2;
    if (prevBottom <= L.crateY + 6 && bottom >= L.crateY && Math.abs(it.x - c.x) < L.crateW / 2) {
      G.items.splice(i, 1); catchItem(it); if (state !== 'play') return; continue;
    }
    if (bottom >= L.groundY) { G.items.splice(i, 1); breakItem(it); if (state !== 'play') return; }
  }

  for (let i = G.parts.length - 1; i >= 0; i--) {
    const p = G.parts[i]; p.life -= dt; p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += dt * (p.vr || (p.btn ? 14 : 8));
    const floor = p.free ? H + 20 : L.groundY;
    if (p.y > floor) { p.y = floor; p.vy *= -0.3; p.vx *= 0.6; }
    if (p.life <= 0) G.parts.splice(i, 1);
  }
  for (let i = G.floats.length - 1; i >= 0; i--) { G.floats[i].t += dt; if (G.floats[i].t > 1.1) G.floats.splice(i, 1); }

  const ch = G.ch;
  if (ch.turn >= 0) {
    const before = ch.turn < ch.turnDur / 2;
    ch.turn += dt;
    if (before && ch.turn >= ch.turnDur / 2) finishSwap();
    if (ch.turn >= ch.turnDur) ch.turn = -1;
  }
  if (ch.burst) {
    const b = ch.burst; b.t += dt;
    if (!b.popped) ch.strain = Math.min(1.4, ch.strain + dt * 0.6);
    if (b.t >= 1.1 && !b.popped) popGen();
    if (b.popped) ch.bodyT = Math.min(1, (b.t - 1.1) / 1.0);
    if (b.t > 2.3) { ch.bodyT = 1; ch.burst = null; }
  }
  if (G.banner) { G.banner.t += dt; if (G.banner.t > 2.2) G.banner = null; }
  if (G.zoom) { G.zoom.t += dt; if (G.zoom.t > 2.5) G.zoom = null; }
}

// ---------- VẼ ----------
function wrapText(c, text, maxW) {
  const words = text.split(' '), lines = []; let line = '';
  for (const w of words) {
    const t = line ? line + ' ' + w : w;
    if (c.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
  }
  if (line) lines.push(line); return lines;
}
function drawBubble(c, text, x, y, w, tailX, tailY) {
  const fs = Math.max(12, Math.min(17, w * 0.08));
  c.font = `800 ${fs}px -apple-system, sans-serif`;
  const lines = wrapText(c, text, w - 20), lh = fs * 1.25, h = lines.length * lh + 16;
  c.fillStyle = '#fff'; c.strokeStyle = '#3a1a05'; c.lineWidth = 2.5;
  c.beginPath(); c.roundRect(x, y, w, h, 14); c.fill(); c.stroke();
  const ax = Math.min(Math.max(tailX, x + 30), x + w - 12);
  c.beginPath(); c.moveTo(ax - 18, y + h - 2); c.lineTo(tailX, tailY); c.lineTo(ax - 4, y + h - 2); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = '#fff'; c.fillRect(ax - 17, y + h - 4, 12, 4);
  c.fillStyle = '#3a1a05'; c.textAlign = 'left'; c.textBaseline = 'top';
  lines.forEach((l, i) => c.fillText(l, x + 10, y + 8 + i * lh));
  return h;
}
function elastic(t) { return t >= 1 ? 1 : 1 - Math.exp(-6 * t) * Math.cos(t * Math.PI * 2.5); }

function drawStage(c) {
  const f = L.frame, ch = G.ch;
  drawFrame(c, f);
  c.save(); c.beginPath(); c.roundRect(f.x, f.y, f.w, f.h, 22); c.clip();
  drawBar(c, f.x, f.y, f.w, f.h, G.time, true);
  const bw = L.tall ? f.w - 20 : Math.min(f.w * 0.5, 260), bx = f.x + 10, by = f.y + (L.tall ? 12 : 44);
  if (ch.hostel) {
    const sw = L.tall ? f.w * 0.8 : Math.min(f.w * 0.48, 250);
    drawHostel(c, L.charX, f.y + 20, L.tall ? f.w * 1.4 : f.w, f.h - 20, G.time, f.x + 10, f.y + f.h - sw * 0.32 - (L.tall ? f.h * 0.45 : 30), sw);
  }
  let sx = 1;
  if (ch.turn >= 0 && ch.reveal) sx = Math.max(0.04, Math.abs(Math.cos(Math.PI * ch.turn / ch.turnDur)));
  else if (ch.turn >= 0) sx = 1 + Math.sin(ch.turn * 40) * 0.04 * (1 - ch.turn / ch.turnDur);
  const real = BODIES[G.victim.body] || BODIES.bia;
  const B = ch.bodyT > 0 ? mixBody(BODIES.slim, real, elastic(ch.bodyT)) : BODIES.slim;
  const glitching = ch.burst && !ch.burst.popped && ch.burst.t > 0.4;
  const showAnime = ch.anime && !(glitching && Math.random() < (ch.burst.t - 0.4) * 0.8);
  const shakeX = ch.burst && !ch.burst.popped ? Math.sin(G.time * 60) * ch.burst.t * 2 : 0;
  // phóng to mặt khi quay lại
  let zk = 0;
  if (G.zoom) {
    const t = G.zoom.t;
    zk = t < 0 ? 0 : t < 0.35 ? t / 0.35 : t < 2.1 ? 1 : Math.max(0, 1 - (t - 2.1) / 0.4);
    zk = zk * zk * (3 - 2 * zk);
  }
  const sc = L.charH / 106, hx = L.charX, hy = L.charFoot + Y.headC * sc;
  if (zk > 0) {
    // vạch tốc độ kiểu manga
    const cx0 = f.x + f.w / 2, cy0 = f.y + f.h * 0.45;
    c.save(); c.globalAlpha = 0.5 * zk; c.strokeStyle = '#fff';
    for (let i = 0; i < 48; i++) {
      const a = i / 48 * Math.PI * 2 + G.time * 0.3, r0 = f.h * 0.3, r1 = f.h * 1.2;
      c.lineWidth = 1 + (i % 3);
      c.beginPath(); c.moveTo(cx0 + Math.cos(a) * r0, cy0 + Math.sin(a) * r0); c.lineTo(cx0 + Math.cos(a) * r1, cy0 + Math.sin(a) * r1); c.stroke();
    }
    c.restore();
    const Z = 1 + (Math.min(f.h * 0.5, f.w * 0.5) / (15.6 * sc) - 1) * zk;
    const tx = hx + (cx0 - hx) * zk, ty = hy + (cy0 - hy) * zk;
    c.save(); c.translate(tx, ty); c.scale(Z, Z); c.translate(-hx, -hy);
  }
  drawCharacter(c, L.charX + shakeX, L.charFoot, L.charH, {
    B, costume: ch.costume, front: ch.front, face: G.face, acc: G.victim.acc,
    av: G.victim.face ? null : (G.victim.av || DEFAULT_AV), sx, bob: Math.sin(G.time * 3) * 0.6,
    anime: showAnime, animeStyle: G.victim.anime || DEFAULT_ANIME, strain: ch.strain, t: G.time, bellyOut: ch.costume === 5 ? Math.min(1, ch.bodyT * 1.2) : 0,
  });
  if (zk > 0) c.restore();
  c.globalAlpha = 1 - zk * 0.85;
  if (glitching) {
    c.fillStyle = 'rgba(0,255,200,.12)';
    for (let i = 0; i < 6; i++) c.fillRect(f.x, f.y + Math.random() * f.h, f.w, 2 + Math.random() * 6);
    c.font = '900 14px monospace'; c.textAlign = 'center'; c.fillStyle = '#ff3355';
    c.fillText('⚠ FILTER ERROR ⚠', L.charX + (Math.random() - 0.5) * 6, L.charFoot - L.charH * 0.5);
  }
  const headY = L.charFoot - L.charH * 0.9;
  const bh = drawBubble(c, ch.cap, bx, by, bw, L.charX - L.charH * 0.06, headY);
  c.font = '700 12px -apple-system, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'top';
  const tag = 'Nạn nhân: ' + (ch.front ? G.victim.name : '???') + ' · còn ' + layersLeft() + ' lớp', tw = c.measureText(tag).width;
  c.fillStyle = 'rgba(0,0,0,.6)'; c.beginPath(); c.roundRect(bx, by + bh + 6, tw + 16, 20, 10); c.fill();
  c.fillStyle = '#ffe27a'; c.fillText(tag, bx + 8, by + bh + 10);
  const next = MILESTONES[G.mi + 1];
  if (next && !L.tall) {
    c.fillStyle = 'rgba(255,255,255,.8)'; c.font = '600 11px -apple-system, sans-serif';
    c.fillText(`Mốc tiếp: ${next.at} điểm${next.front && !ch.front ? ' (quay mặt!)' : ''}${next.burst ? ' (tắt filter?!)' : ''}`, bx + 2, by + bh + 32);
  }
  c.globalAlpha = 1;
  if (zk > 0.5) { // tên nạn nhân to giữa khung khi zoom
    c.globalAlpha = (zk - 0.5) * 2;
    const fs = Math.min(26, f.w * 0.07);
    c.font = `900 ${fs}px -apple-system, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'bottom';
    c.lineWidth = 5; c.strokeStyle = '#3a1a05'; c.fillStyle = '#ffd23f';
    const txt = G.victim.name.toUpperCase();
    c.strokeText(txt, f.x + f.w / 2, f.y + f.h - 10); c.fillText(txt, f.x + f.w / 2, f.y + f.h - 10);
    c.globalAlpha = 1;
  }
  c.restore();
}

function render() {
  const c = ctx;
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  c.fillStyle = '#04301f'; c.fillRect(0, 0, W, H);
  if (!G) return;
  const shk = G.shake > 0 ? (Math.random() - 0.5) * 12 * G.shake : 0;
  c.save(); c.translate(shk, 0);

  drawStage(c);

  const bd = L.board;
  drawBoard(c, bd);
  c.save(); c.beginPath(); c.roundRect(bd.x, bd.y, bd.w, bd.h, 22); c.clip();
  if (G.slowT > 0) { c.fillStyle = `rgba(128,216,255,${0.08 + 0.05 * Math.sin(G.time * 6)})`; c.fillRect(bd.x, bd.y, bd.w, bd.h); }
  drawGlass(c, bd.x + 30, bd.y + 14, Math.min(bd.h * 0.24, 120), G.slots.length / CRATE_SLOTS);
  c.font = `900 ${Math.min(32, bd.w * 0.08)}px "Arial Black", -apple-system, sans-serif`; c.textAlign = 'right'; c.textBaseline = 'top';
  c.fillStyle = '#e02020'; c.fillText(G.score, bd.x + bd.w - 18, bd.y + 14);
  drawCaps(c, bd.x + 16, bd.y + bd.h - 22, 10, Math.max(0, G.lives), MAX_LIVES);

  for (const it of G.items) {
    if (it.kind === 'beer' || it.kind === 'gold' || it.kind === 'panty') drawBottle(c, it.x, it.y, it.size, it.brand, it.rot, it.kind === 'panty', G.time);
    else if (it.kind === 'ice') drawIce(c, it.x, it.y, it.size * 0.6, it.rot);
    else if (it.kind === 'deadline') drawDeadline(c, it.x, it.y, it.size * 0.8, it.rot * 0.3);
    else drawBriefcase(c, it.x, it.y, it.size * 0.9, it.rot * 0.3);
  }
  c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(G.crate.x, L.groundY + 2, L.crateW * 0.55, 5, 0, 0, Math.PI * 2); c.fill();
  drawCrate(c, G.crate.x, L.crateY, L.crateW, L.crateH, G.slots);
  c.fillStyle = '#fff'; c.font = '700 11px -apple-system, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'top';
  c.fillText(`${G.slots.length}/${CRATE_SLOTS}`, G.crate.x, L.crateY + L.crateH * 0.78);
  c.restore();

  for (const p of G.parts) {
    if (p.btn) { drawButton(c, p.x, p.y, p.r, p.rot); continue; }
    if (p.cloth) { drawCloth(c, p.x, p.y, p.s, p.rot, p.color); continue; }
    c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.globalAlpha = Math.min(1, p.life * 2);
    c.fillStyle = p.c; c.beginPath(); c.moveTo(-p.r, 0); c.lineTo(0, -p.r * 0.6); c.lineTo(p.r, p.r * 0.4); c.closePath(); c.fill();
    c.restore();
  }
  for (const f of G.floats) {
    c.globalAlpha = Math.max(0, 1 - f.t / 1.1);
    c.font = `900 ${f.size}px -apple-system, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 4; c.strokeStyle = 'rgba(0,0,0,.7)'; c.strokeText(f.text, f.x, f.y - f.t * 50);
    c.fillStyle = f.color; c.fillText(f.text, f.x, f.y - f.t * 50);
    c.globalAlpha = 1;
  }
  if (G.banner) {
    const b = G.banner, a = b.t < 0.2 ? b.t / 0.2 : Math.max(0, 1 - (b.t - 1.6) / 0.6);
    const sc = 1 + Math.max(0, 0.3 - b.t) * 1.5;
    c.save(); c.globalAlpha = Math.min(1, a); c.translate(bd.x + bd.w / 2, bd.y + bd.h * 0.38); c.scale(sc, sc);
    c.font = `900 ${Math.min(30, bd.w * 0.07)}px -apple-system, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 6; c.strokeStyle = '#a0410d'; c.strokeText(b.text, 0, 0); c.fillStyle = '#ffd23f'; c.fillText(b.text, 0, 0);
    c.restore();
  }
  c.restore();
}

function loop(ts) {
  const dt = Math.min(0.05, (ts - last) / 1000 || 0); last = ts; T += dt;
  if (state === 'play') update(dt);
  render();
  requestAnimationFrame(loop);
}

// ---------- ĐIỀU KHIỂN ----------
function pointer(e) { if (state === 'play' && G) G.crate.tx = e.clientX; }
cv.addEventListener('pointerdown', pointer);
cv.addEventListener('pointermove', pointer);
window.addEventListener('keydown', e => {
  if (!G) return;
  if (e.key === 'ArrowLeft' || e.key === 'a') G.crate.kv = -1;
  if (e.key === 'ArrowRight' || e.key === 'd') G.crate.kv = 1;
  if (e.key === 'Escape' || e.key === 'p') { state === 'play' ? pause() : state === 'pause' && resume(); }
});
window.addEventListener('keyup', e => {
  if (!G) return;
  if ((e.key === 'ArrowLeft' || e.key === 'a') && G.crate.kv < 0) G.crate.kv = 0;
  if ((e.key === 'ArrowRight' || e.key === 'd') && G.crate.kv > 0) G.crate.kv = 0;
});
document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'play') pause(); });

// ---------- MÀN HÌNH ----------
function show(id) { ['menu', 'pause', 'over'].forEach(o => $(o).classList.toggle('hidden', o !== id)); $('hud').classList.toggle('hidden', id === 'menu'); }
function updateHud() {
  $('scoreBox').textContent = G.score + ' điểm';
  $('livesBox').textContent = '🍺'.repeat(Math.max(0, G.lives)) + '💥'.repeat(MAX_LIVES - Math.max(0, G.lives));
}
function start() { Sound.unlock(); newGame(); state = 'play'; show(null); }
function pause() { state = 'pause'; show('pause'); }
function resume() { state = 'play'; show(null); }
function gameOver() {
  state = 'over'; Sound.over();
  const hi = +(localStorage.getItem('hb_hi') || 0);
  $('finalScore').textContent = G.score; $('finalBottles').textContent = G.bottles;
  if (G.score > hi) { localStorage.setItem('hb_hi', G.score); $('newHi').textContent = '🏆 KỶ LỤC MỚI!'; }
  else $('newHi').textContent = 'Kỷ lục: ' + hi;
  show('over');
}
function toMenu() { state = 'menu'; $('hiScore').textContent = localStorage.getItem('hb_hi') || 0; renderVictims(); show('menu'); }

$('startBtn').onclick = start;
$('againBtn').onclick = start;
$('menuBtn').onclick = toMenu;
$('quitBtn').onclick = toMenu;
$('resumeBtn').onclick = resume;
$('pauseBtn').onclick = pause;
$('muteBtn').onclick = () => { $('muteBtn').textContent = Sound.toggle() ? '🔇' : '🔊'; };
$('muteBtn').textContent = Sound.muted ? '🔇' : '🔊';

const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = window.navigator.standalone || matchMedia('(display-mode: standalone)').matches;
if (!isIOS || standalone) $('iosHint').classList.add('hidden');

// Cho phép xem thử nhanh: ?score=500
const qs = new URLSearchParams(location.search);

resize(); loadVictims(); toMenu();
if (qs.has('score')) { start(); addScore(+qs.get('score') || 0); }
requestAnimationFrame(loop);
})();
