// HỨNG BIA CÔNG TY — logic game
(() => {
const $ = id => document.getElementById(id);
const cv = $('screen'), ctx = cv.getContext('2d');
let W = 0, H = 0, DPR = 1, SAFE_T = 0, SAFE_B = 0;

// ---------- MỐC ĐIỂM: đổi cosplay & quay mặt ----------
const MILESTONES = [
  { at: 0,   costume: 0, front: false, cap: 'Hứng bia đi anh ơi, em đang thay đồ... 🙈' },
  { at: 100, costume: 1, front: false, cap: 'Dạ chủ nhân muốn uống thêm không ạ?' },
  { at: 200, costume: 2, front: true,  cap: 'Em y tá chuyên trị... say xỉn! 💉' },
  { at: 300, costume: 3, front: false, cap: 'Gió thổi bay tà áo dài... lộ chân lông lá 🍃' },
  { at: 400, costume: 4, front: true,  cap: 'Nóng quá anh ơi 🥵' },
  { at: 500, costume: 5, front: true,  cap: 'Anh mà thắng thì dẫn em đi đâu cũng được', hostel: true },
  { at: 600, costume: 6, front: true,  cap: 'Grào! Em là khủng long nhỏ dễ thương 🦖' },
  { at: 700, costume: 7, front: true,  cap: 'Siêu nhân sịp đỏ đến giải cứu bia!' },
];
const CRATE_SLOTS = 20, MAX_LIVES = 3;

// ---------- NẠN NHÂN (đồng nghiệp) ----------
const DEFAULT_VICTIM = { id: 'demo', name: 'Nạn nhân bí ẩn', face: null, acc: 'glasses', body: 'bia', av: DEFAULT_AV, fixed: true };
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
  const s = size / 34; c.scale(s, s); c.translate(0, -HEAD_Y);
  drawHead(c, BODIES[v.body] || BODIES.bia, true, img, v.acc, v.av);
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
function draftAv() {
  const av = { hairColor: DEFAULT_AV.hairColor };
  for (const [k, id] of Object.entries(AV_SEL)) av[k] = $(id).value;
  return av;
}
function drawDraft() {
  const hasPhoto = !!draftImg;
  $('fStyleBox').classList.toggle('hidden', !hasPhoto);
  ['avNote', 'avRow1', 'avRow2'].forEach(id => $(id).classList.toggle('hidden', hasPhoto));
  const v = { body: $('fBody').value, acc: $('fAcc').value, av: hasPhoto ? null : draftAv() };
  const img = draftImg;
  if (img && !img.complete) { img.onload = drawDraft; return; }
  drawPortrait($('preview').getContext('2d'), 120, v, img);
}
function processFace() {
  if (!draftRaw) { draftFace = null; draftImg = null; drawDraft(); return; }
  const c = document.createElement('canvas'); c.width = c.height = draftRaw.width;
  c.getContext('2d').drawImage(draftRaw, 0, 0);
  if ($('fStyle').value === 'cartoon') caricature(c);
  draftFace = c.toDataURL('image/jpeg', 0.85);
  draftImg = new Image(); draftImg.onload = drawDraft; draftImg.src = draftFace;
}
$('addBtn').onclick = () => {
  $('addForm').classList.remove('hidden'); $('addBtn').classList.add('hidden');
  $('fName').value = ''; $('fFile').value = ''; $('fStyle').value = 'cartoon';
  draftRaw = null; draftFace = null; draftImg = null; drawDraft();
};
$('cancelBtn').onclick = () => { $('addForm').classList.add('hidden'); $('addBtn').classList.remove('hidden'); };
$('fAcc').onchange = $('fBody').onchange = drawDraft;
$('fStyle').onchange = processFace;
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
  const v = { id: 'v' + Date.now(), name, face: draftFace, acc: $('fAcc').value, body: $('fBody').value, av: draftFace ? null : draftAv() };
  victims.push(v); selId = v.id; localStorage.setItem('hb_sel', selId);
  saveVictims(); renderVictims(); $('cancelBtn').onclick();
};

// ---------- KÍCH THƯỚC ----------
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
  const stageH = Math.round(Math.min(H * 0.4, W * 0.95));
  const crateW = Math.max(110, Math.min(W * 0.32, 210)), crateH = crateW * 0.36;
  const crateY = H - SAFE_B - crateH - 12;
  L = {
    stageH, crateW, crateH, crateY, groundY: crateY + crateH,
    bottleH: Math.max(46, Math.min(W * 0.14, 84)),
    charX: W > 700 ? W * 0.62 : W * 0.7,
    charH: stageH - SAFE_T - 54,
  };
  if (G) { G.crate.x = Math.min(Math.max(G.crate.x, crateW / 2), W - crateW / 2); G.crate.tx = G.crate.x; }
}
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
    crate: { x: W / 2, tx: W / 2, kv: 0 },
    mi: 0, ch: { costume: 0, front: false, turn: -1, next: null, cap: MILESTONES[0].cap, hostel: false },
    banner: null,
  };
  updateHud();
}

function rnd(a, b) { return a + Math.random() * (b - a); }
function pick(a) { return a[Math.floor(Math.random() * a.length)]; }

function spawn() {
  const s = G.score;
  const r = Math.random();
  let kind;
  if (s < 40) kind = r < 0.08 ? 'panty' : 'beer';
  else if (r < 0.05) kind = 'gold';
  else if (r < 0.11) kind = 'panty';
  else if (r < 0.15) kind = 'ice';
  else if (r < 0.15 + Math.min(0.07, s * 0.0001 + 0.03)) kind = 'deadline';
  else if (r < 0.26 && s > 150) kind = 'boss';
  else kind = 'beer';
  const size = kind === 'beer' || kind === 'gold' || kind === 'panty' ? L.bottleH : L.bottleH * 0.8;
  const m = size * 0.5 + 6;
  const speed = (H - L.stageH) * (0.42 + Math.min(s, 800) * 0.0007) * rnd(0.9, 1.12);
  G.items.push({
    kind, brand: kind === 'gold' ? 'gold' : pick(BRAND_KEYS),
    x: rnd(m, W - m), y: L.stageH - size * 0.3, vy: speed, size,
    rot: rnd(-0.25, 0.25), vr: rnd(-0.5, 0.5),
  });
}

function addFloat(text, x, y, color = '#ffe27a', size = 22) {
  G.floats.push({ text, x, y, color, size, t: 0 });
}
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
    G.slots = [];
    Sound.full();
    addFloat('ĐỦ KÉT! +50', G.crate.x, L.crateY - 60, '#69f0ae', 28);
    addScore(50);
  }
}
function startTurn(m) {
  const ch = G.ch;
  const reveal = m.front && !ch.front;
  ch.next = m; ch.turn = 0; ch.turnDur = reveal ? 1.4 : 0.9; ch.reveal = reveal;
  if (reveal) Sound.drumroll(); else Sound.bonus();
}
function finishSwap() {
  const ch = G.ch, m = ch.next;
  ch.costume = m.costume; ch.front = m.front; ch.cap = m.cap; if (m.hostel) ch.hostel = true;
  const cosName = COSTUMES[m.costume].name;
  if (ch.reveal) { Sound.cymbal(); G.banner = { text: 'LỘ MẶT: ' + G.victim.name.toUpperCase() + '!', t: 0 }; }
  else if (m.hostel) { Sound.cymbal(); G.banner = { text: '+500 ĐIỂM!', t: 0 }; }
  else G.banner = { text: 'ĐỔI ĐỒ: ' + cosName, t: 0 };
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
  const isBottle = it.kind === 'beer' || it.kind === 'gold' || it.kind === 'panty';
  if (!isBottle) return;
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

  // két bia
  const c = G.crate;
  if (c.kv) c.tx += c.kv * W * 1.3 * dt;
  c.tx = Math.min(Math.max(c.tx, L.crateW / 2), W - L.crateW / 2);
  c.x += (c.tx - c.x) * Math.min(1, dt * 20);

  // sinh vật phẩm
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
    const p = G.parts[i]; p.life -= dt; p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += dt * 8;
    if (p.y > L.groundY) { p.y = L.groundY; p.vy *= -0.3; p.vx *= 0.6; }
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
  if (G.banner) { G.banner.t += dt; if (G.banner.t > 2.2) G.banner = null; }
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
  const fs = Math.max(13, Math.min(18, w * 0.085));
  c.font = `800 ${fs}px -apple-system, sans-serif`;
  const lines = wrapText(c, text, w - 20), lh = fs * 1.25, h = lines.length * lh + 18;
  c.fillStyle = '#fff'; c.strokeStyle = '#3a1a05'; c.lineWidth = 2.5;
  c.beginPath(); c.roundRect(x, y, w, h, 14); c.fill(); c.stroke();
  c.beginPath(); c.moveTo(x + w - 18, y + h - 2); c.lineTo(tailX, tailY); c.lineTo(x + w - 38, y + h - 2); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = '#fff'; c.fillRect(x + w - 37, y + h - 4, 18, 4);
  c.fillStyle = '#3a1a05'; c.textAlign = 'left'; c.textBaseline = 'top';
  lines.forEach((l, i) => c.fillText(l, x + 10, y + 9 + i * lh));
  return h;
}

function render() {
  const c = ctx;
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  c.clearRect(0, 0, W, H);
  if (!G) { drawBar(c, 0, 0, W, H, T); return; }
  const shk = G.shake > 0 ? (Math.random() - 0.5) * 12 * G.shake : 0;
  c.save(); c.translate(shk, 0);

  // --- sân khấu ---
  const sh = L.stageH;
  const ch = G.ch;
  drawBar(c, 0, 0, W, sh, G.time, ch.hostel);
  if (ch.hostel) {
    const sw = Math.min(W * 0.5, 250);
    drawHostel(c, L.charX, SAFE_T + 30, W, sh - SAFE_T - 30, G.time, 12, sh - sw * 0.32 - 34, sw);
  }
  let sx = 1;
  if (ch.turn >= 0) sx = Math.max(0.04, Math.abs(Math.cos(Math.PI * ch.turn / ch.turnDur)));
  const bob = Math.sin(G.time * 3) * 0.8;
  drawCharacter(c, L.charX, sh - 8, L.charH, { body: G.victim.body, costume: ch.costume, front: ch.front, face: G.face, acc: G.victim.acc, av: G.victim.face ? null : (G.victim.av || DEFAULT_AV), sx, bob });

  const bw = Math.min(W * 0.5, 260), bx = 10, by = SAFE_T + 48;
  const bh = drawBubble(c, ch.cap, bx, by, bw, L.charX - L.charH * 0.07, sh - 8 - L.charH * 0.9);
  c.font = '700 13px -apple-system, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'top';
  c.fillStyle = 'rgba(0,0,0,.55)'; const tag = 'Nạn nhân: ' + (ch.front ? G.victim.name : '???');
  const tw = c.measureText(tag).width; c.beginPath(); c.roundRect(bx, by + bh + 8, tw + 16, 22, 11); c.fill();
  c.fillStyle = '#ffe27a'; c.fillText(tag, bx + 8, by + bh + 12);
  const next = MILESTONES[G.mi + 1];
  if (next) {
    c.fillStyle = 'rgba(255,255,255,.75)'; c.font = '600 12px -apple-system, sans-serif';
    c.fillText(`Mốc tiếp: ${next.at} điểm${next.front && !ch.front ? ' (quay mặt!)' : ''}`, bx + 2, by + bh + 36);
  }

  // --- khu hứng bia ---
  const g = c.createLinearGradient(0, sh, 0, H);
  g.addColorStop(0, '#3b1d0a'); g.addColorStop(1, '#1d0d04');
  c.fillStyle = g; c.fillRect(0, sh, W, H - sh);
  c.strokeStyle = 'rgba(255,255,255,.04)'; c.lineWidth = 1;
  for (let y = sh + 20, r = 0; y < L.groundY; y += 22, r++) {
    c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke();
    for (let x = (r % 2) * 30; x < W; x += 60) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 22); c.stroke(); }
  }
  c.fillStyle = '#6d3b14'; c.fillRect(0, sh - 4, W, 12);
  c.fillStyle = '#8d5524'; c.fillRect(0, sh - 4, W, 4);
  c.fillStyle = '#2a1405'; c.fillRect(0, L.groundY, W, H - L.groundY);
  if (G.slowT > 0) { c.fillStyle = `rgba(128,216,255,${0.08 + 0.05 * Math.sin(G.time * 6)})`; c.fillRect(0, sh, W, H - sh); }

  for (const it of G.items) {
    if (it.kind === 'beer' || it.kind === 'gold' || it.kind === 'panty') drawBottle(c, it.x, it.y, it.size, it.brand, it.rot, it.kind === 'panty', G.time);
    else if (it.kind === 'ice') drawIce(c, it.x, it.y, it.size * 0.6, it.rot);
    else if (it.kind === 'deadline') drawDeadline(c, it.x, it.y, it.size * 0.8, it.rot * 0.3);
    else drawBriefcase(c, it.x, it.y, it.size * 0.9, it.rot * 0.3);
  }
  drawCrate(c, G.crate.x, L.crateY, L.crateW, L.crateH, G.slots);
  c.fillStyle = '#fff'; c.font = '700 11px -apple-system, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'top';
  c.fillText(`${G.slots.length}/${CRATE_SLOTS}`, G.crate.x, L.crateY + L.crateH * 0.78);

  for (const p of G.parts) {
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
    c.save(); c.globalAlpha = Math.min(1, a); c.translate(W / 2, sh + 50); c.scale(sc, sc);
    c.font = `900 ${Math.min(30, W * 0.07)}px -apple-system, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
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
