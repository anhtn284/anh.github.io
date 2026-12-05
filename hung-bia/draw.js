// Vẽ nhân vật, trang phục cosplay, chai bia, két bia và phông nền
// Toạ độ nhân vật: gốc (0,0) ở giữa bàn chân, trục y hướng lên là số âm, cao ~106 đơn vị.

const BASE_SKIN = '#f0c08a';
let SKIN = BASE_SKIN, SKIN_DARK = '#d79f68';
const HAIR_DOT = '#2b1a0e';
let SMOOTH = false; // chế độ 'filter anime': da mịn, không lông

// Tỉ lệ người thật: cao 106 đơn vị ≈ 7 đầu. Mốc dọc cơ thể (y âm là hướng lên):
const Y = { headC: -98.5, chin: -91, neck: -92, sh: -86, pit: -80, chest: -77, waist: -66, hip: -56, crotch: -52, knee: -29, calf: -21, ankle: -5 };
const HEAD_SCALE = 7.8 / 13; // tỉ lệ ~7 đầu

const BODIES = {
  // sw: vai, ch: ngực, ww: eo/bụng, hw: hông, th: đùi, kn: gối, cf: bắp chân, an: cổ chân, ua: bắp tay, fa: cẳng tay, nk: cổ
  bia: { sw: 12.5, ch: 11.5, ww: 14.5, hw: 11.5, th: 5.6, kn: 3.4, cf: 3.9, an: 1.9, ua: 3.6, fa: 3.0, nk: 3.2, belly: true, hair: '#1d140c', label: 'Bụng bia' },
  que: { sw: 10.5, ch: 8.6, ww: 7.4, hw: 8.2, th: 3.9, kn: 2.5, cf: 2.9, an: 1.5, ua: 2.5, fa: 2.1, nk: 2.4, hair: '#1d140c', label: 'Gầy que' },
  cu:  { sw: 11, ch: 10, ww: 11, hw: 10, th: 4.6, kn: 3.0, cf: 3.2, an: 1.8, ua: 2.9, fa: 2.5, nk: 2.8, old: true, hair: '#cfcfcf', label: 'Ông cụ' },
  // dáng "thon gọn sexy" nhờ gen nịt bụng (trước khi nổ gen)
  slim: { sw: 11, ch: 10.2, ww: 6.6, hw: 10.6, th: 4.8, kn: 2.7, cf: 3.3, an: 1.6, ua: 2.6, fa: 2.2, nk: 2.5, hair: '#1d140c' },
};
const BODY_KEYS = ['sw', 'ch', 'ww', 'hw', 'th', 'kn', 'cf', 'an', 'ua', 'fa', 'nk'];
function mixBody(a, b, t) {
  const o = { ...b };
  for (const k of BODY_KEYS) o[k] = a[k] + (b[k] - a[k]) * t;
  o.belly = b.belly && t > 0.5; o.old = b.old && t > 0.9; o.hair = b.hair;
  return o;
}
// tô màu có đổ bóng: tối ở mép, sáng lệch trái (ánh đèn từ trái)
function shadeGrad(c, color, x0, x1) {
  const g = c.createLinearGradient(x0, 0, x1, 0);
  g.addColorStop(0, shade(color, -0.25)); g.addColorStop(0.28, shade(color, 0.1));
  g.addColorStop(0.55, color); g.addColorStop(1, shade(color, -0.32));
  return g;
}

// đường cong mượt qua các điểm
function smoothPath(c, pts) {
  c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
    c.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
  }
  const l = pts[pts.length - 1]; c.lineTo(l[0], l[1]); c.closePath();
}
function torsoPath(c, B) {
  const half = s => [
    [s * B.nk, Y.neck + 2], [s * (B.nk + 3), Y.sh - 0.3], [s * (B.sw - 1.5), Y.sh], [s * B.sw, Y.sh + 3],
    [s * B.ch, Y.pit], [s * B.ch, Y.chest + 3], [s * B.ww, Y.waist], [s * B.ww * (B.belly ? 0.98 : 1), Y.waist + 5],
    [s * B.hw, Y.hip], [s * (B.hw - 0.5), Y.crotch],
  ];
  const L = half(-1), R = half(1).reverse();
  smoothPath(c, [[0, Y.neck + 2.5], ...L, [0, Y.crotch + 1], ...R]);
}
function torsoW(B) { return Math.max(B.sw, B.ww, B.hw, B.ch) + 1; }
function torsoBand(c, B, color, y0, y1) {
  c.save(); torsoPath(c, B); c.clip();
  const w = torsoW(B);
  c.fillStyle = shadeGrad(c, color, -w, w); c.fillRect(-40, y0, 80, y1 - y0);
  c.restore();
}
function legX(B) { return B.hw * 0.45; }
function legPts(B, s, grow = 0) {
  const kx = s * B.hw * 0.42, ax = s * B.hw * 0.4, g = grow;
  return [
    [s * 0.2, Y.hip], [s * (B.hw + g), Y.hip], [s * (B.hw - 0.2 + g), Y.crotch + 6],
    [kx + s * (B.kn + g), Y.knee], [kx + s * (B.cf + 0.6 + g), Y.calf], [ax + s * (B.an + g), Y.ankle], [ax + s * (B.an + g), -0.5],
    [ax - s * (B.an + g), -0.5], [ax - s * (B.an + g), Y.ankle], [kx - s * (B.cf * 0.85 + g), Y.calf + 1],
    [kx - s * (B.kn + g), Y.knee], [s * (B.th * 0.15 - g), Y.crotch + 4], [s * (0.2 - g), Y.crotch],
  ];
}
function legPath(c, B, s, grow = 0) { smoothPath(c, legPts(B, s, grow)); }

function legHairIn(c, B, s, yTop = Y.crotch) {
  if (SMOOTH) return;
  c.save(); legPath(c, B, s, 0.8); c.clip();
  c.strokeStyle = HAIR_DOT; c.lineWidth = 0.38; c.lineCap = 'round';
  const kx = s * B.hw * 0.42; let k = 0;
  for (let y = yTop + 1; y < Y.ankle - 1; y += 2.1) {
    const w = y < Y.knee ? B.th * 0.8 : B.cf * 0.9;
    for (let j = -1; j <= 1; j += 2) {
      k++; const xx = kx + j * w * 0.3 + (((k * 37) % 9) / 9 - 0.5) * w * 0.4, d = k % 2 ? 1 : -1;
      c.beginPath(); c.moveTo(xx, y); c.quadraticCurveTo(xx + d * 1, y - 0.5, xx + d * 0.3, y - 1.4); c.stroke();
    }
  }
  c.restore();
}
function drawOneLeg(c, B, s) {
  const cx = s * B.hw * 0.42;
  c.fillStyle = shadeGrad(c, SKIN, cx - B.th - 1, cx + B.th + 1); c.strokeStyle = SKIN_DARK; c.lineWidth = 0.45; c.lineJoin = 'round';
  legPath(c, B, s); c.fill(); c.stroke();
  const kx = s * B.hw * 0.42;
  c.beginPath(); c.arc(kx, Y.knee + 0.5, B.kn * 0.55, Math.PI * 0.2, Math.PI * 0.8); c.stroke(); // xương bánh chè
  legHairIn(c, B, s);
}
function drawLegs(c, B) { for (const s of [-1, 1]) drawOneLeg(c, B, s); }
function fillLegs(c, B, color, yTop = -200, yBot = 10, grow = 0.5) {
  c.save(); c.beginPath(); c.rect(-40, yTop, 80, yBot - yTop); c.clip();
  for (const s of [-1, 1]) { const cx = s * B.hw * 0.42; c.fillStyle = shadeGrad(c, color, cx - B.th - 1.5, cx + B.th + 1.5); legPath(c, B, s, grow); c.fill(); }
  c.restore();
}
function legHair(c, x, y0, y1, w) {
  if (SMOOTH) return;
  c.strokeStyle = HAIR_DOT; c.lineWidth = 0.4; c.lineCap = 'round';
  let k = 0;
  for (let y = y0; y < y1; y += 1.6) { const off = ((k * 37) % 7) / 7 - 0.5; k++; const xx = x + off * w; c.beginPath(); c.moveTo(xx, y); c.lineTo(xx + (k % 2 ? 0.8 : -0.8), y - 1); c.stroke(); }
}
function hairTuft(c, x, y, n = 6, len = 3, dir = 1) {
  if (SMOOTH) return;
  c.strokeStyle = HAIR_DOT; c.lineWidth = 0.45; c.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (i / (n - 1) - 0.5) * 2.2;
    c.beginPath(); c.moveTo(x, y);
    c.quadraticCurveTo(x + Math.cos(a) * len * 0.6 + dir * 0.5, y + Math.sin(a) * len * 0.6, x + Math.cos(a) * len, y + Math.sin(a) * len);
    c.stroke();
  }
}
// bàn chân đàn ông to bè; giày cao gót thì ngón chân thò ra
function feet(c, B, color, heel = false) {
  for (const s of [-1, 1]) {
    const x = s * (B.hw * 0.4 + 0.8), fw = SMOOTH ? 2.5 : 3.6;
    if (heel && !SMOOTH) {
      c.fillStyle = SKIN; c.beginPath(); c.ellipse(x, -1.3, fw, 1.6, 0, 0, Math.PI * 2); c.fill();
      dots(c, '#d98e68', [[x + s * (fw - 0.6), -1.6], [x + s * (fw - 1.7), -1.9], [x + s * (fw - 2.7), -2]], 0.55);
      c.fillStyle = color; c.beginPath(); c.ellipse(x - s * 1, -1.1, fw * 0.62, 1.3, 0, 0, Math.PI * 2); c.fill();
      c.fillRect(x - s * (fw * 0.62 + 0.3) - 0.5, -1.2, 1, 2.4);
    } else {
      c.fillStyle = color; c.beginPath(); c.ellipse(x, -1.3, fw, 1.7, 0, 0, Math.PI * 2); c.fill();
    }
  }
}

// ---------- TAY ----------
function armPoints(B, pose, s) {
  const S = [s * (B.sw - 2), Y.sh + 2.2], out = Math.max(B.ww, B.ch, B.hw);
  if (pose === 'up') return [S, [s * (B.sw + 7), Y.headC - 3], [s * 3.2, Y.headC - 6]];
  if (pose === 'hip' && s === 1) return [S, [B.sw + 8.5, Y.waist - 2], [Math.max(B.ww, B.hw) + 1, Y.hip - 3]];
  return [S, [s * (out + 2.6), Y.waist + 0.5], [s * (out + 3.6), Y.crotch - 2]];
}
function taper(c, a, b, w1, w2, color) {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d;
  c.fillStyle = color; c.beginPath();
  c.moveTo(a[0] + nx * w1 / 2, a[1] + ny * w1 / 2); c.lineTo(b[0] + nx * w2 / 2, b[1] + ny * w2 / 2);
  c.lineTo(b[0] - nx * w2 / 2, b[1] - ny * w2 / 2); c.lineTo(a[0] - nx * w1 / 2, a[1] - ny * w1 / 2); c.closePath(); c.fill();
  c.beginPath(); c.arc(a[0], a[1], w1 / 2, 0, Math.PI * 2); c.arc(b[0], b[1], w2 / 2, 0, Math.PI * 2); c.fill();
  // bóng đổ một bên + vệt sáng bên kia cho tay có khối
  const sx = nx > 0 ? 1 : -1;
  c.strokeStyle = 'rgba(0,0,0,.16)'; c.lineWidth = Math.min(w1, w2) * 0.3; c.lineCap = 'round';
  c.beginPath(); c.moveTo(a[0] + sx * nx * w1 * 0.3, a[1] + sx * ny * w1 * 0.3); c.lineTo(b[0] + sx * nx * w2 * 0.3, b[1] + sx * ny * w2 * 0.3); c.stroke();
  c.strokeStyle = 'rgba(255,255,255,.18)'; c.lineWidth = Math.min(w1, w2) * 0.18;
  c.beginPath(); c.moveTo(a[0] - sx * nx * w1 * 0.22, a[1] - sx * ny * w1 * 0.22); c.lineTo(b[0] - sx * nx * w2 * 0.22, b[1] - sx * ny * w2 * 0.22); c.stroke();
}
function lerpP(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
function drawArms(c, B, cos) {
  const pose = cos.pose || 'down';
  for (const s of [-1, 1]) {
    const [S, E, W] = armPoints(B, pose, s);
    taper(c, S, E, B.ua, B.ua * 0.78, SKIN);
    taper(c, E, W, B.fa, B.fa * 0.65, SKIN);
    // bàn tay
    const ang = Math.atan2(W[1] - E[1], W[0] - E[0]);
    c.save(); c.translate(W[0], W[1]); c.rotate(ang);
    c.fillStyle = SKIN; c.strokeStyle = SKIN_DARK; c.lineWidth = 0.35;
    c.beginPath(); c.ellipse(2.4, 0, 2.8, B.fa * 0.48, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.beginPath(); c.ellipse(1.6, -s * B.fa * 0.45, 1.4, 0.7, -s * 0.6, 0, Math.PI * 2); c.fill(); c.stroke();
    c.restore();
    if (pose !== 'up') legHair(c, (E[0] + W[0]) / 2, Math.min(E[1], W[1]) + 1, Math.max(E[1], W[1]) - 1, B.fa * 0.5);
    const sl = cos.sleeve;
    if (sl && sl.len > 0) {
      const w = 1.3;
      if (sl.len <= 1) { const e = lerpP(S, E, sl.len); taper(c, S, e, B.ua + w, B.ua * (1 - 0.22 * sl.len) + w, sl.color); if (sl.cuff) { c.fillStyle = sl.cuff; c.beginPath(); c.arc(e[0], e[1], (B.ua + w) / 2, 0, Math.PI * 2); c.fill(); } }
      else { taper(c, S, E, B.ua + w, B.ua * 0.78 + w, sl.color); const e = lerpP(E, W, sl.len - 1); taper(c, E, e, B.fa + w, B.fa * 0.7 + w, sl.color); }
    }
    if (pose === 'up') hairTuft(c, s * (B.ch - 0.3), Y.pit + 0.5, 9, 2.8, s * 0.5); // lông nách
  }
}

function withHead(c, fn) {
  c.save(); c.translate(0, Y.headC); c.scale(HEAD_SCALE * 0.92, HEAD_SCALE); c.translate(0, -HEAD_Y); fn(); c.restore();
}

const HEAD_Y = -90, HEAD_R = 13;
function drawHead(c, B, front, face, acc, av) {
  const SK = (av && av.skin) || SKIN;
  c.fillStyle = SK; c.fillRect(-3.5, -80, 7, 6);
  if (!front) {
    c.fillStyle = SK;
    c.beginPath(); c.ellipse(-HEAD_R, HEAD_Y + 1, 2.5, 3.5, 0, 0, Math.PI * 2); c.ellipse(HEAD_R, HEAD_Y + 1, 2.5, 3.5, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = (!face && av && av.hairColor) || B.hair; c.beginPath(); c.arc(0, HEAD_Y, HEAD_R, 0, Math.PI * 2); c.fill();
    const bald = B.old || (!face && av && av.hair === 'hoi');
    c.fillStyle = SK; c.beginPath(); c.ellipse(0, HEAD_Y - 7, bald ? 8 : 3.5, bald ? 5 : 2.2, 0, 0, Math.PI * 2); c.fill(); // hói
    return;
  }
  c.save(); c.beginPath(); c.arc(0, HEAD_Y, HEAD_R, 0, Math.PI * 2); c.clip();
  if (face && face.complete && face.naturalWidth) {
    c.drawImage(face, -HEAD_R, HEAD_Y - HEAD_R, HEAD_R * 2, HEAD_R * 2);
    c.restore();
    c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 0.8; c.beginPath(); c.arc(0, HEAD_Y, HEAD_R, 0, Math.PI * 2); c.stroke();
  } else {
    c.restore();
    drawAvatarFace(c, av || DEFAULT_AV);
  }
  drawAccessory(c, acc);
}
function drawAccessory(c, acc) {
  const y = HEAD_Y - 3;
  if (acc === 'mask') {
    c.save();
    c.beginPath();
    c.moveTo(-14, y - 3); c.quadraticCurveTo(-8, y - 8, 0, y - 3); c.quadraticCurveTo(8, y - 8, 14, y - 3);
    c.quadraticCurveTo(13, y + 6, 6, y + 5); c.quadraticCurveTo(2, y + 4, 0, y + 1);
    c.quadraticCurveTo(-2, y + 4, -6, y + 5); c.quadraticCurveTo(-13, y + 6, -14, y - 3); c.closePath();
    c.ellipse(-6, y, 3.4, 2, 0, 0, Math.PI * 2); c.ellipse(6, y, 3.4, 2, 0, 0, Math.PI * 2);
    c.fillStyle = '#6a1b9a'; c.fill('evenodd');
    c.strokeStyle = '#f5c518'; c.lineWidth = 0.8; c.stroke();
    // lông vũ
    c.fillStyle = '#ff4fa3';
    c.beginPath(); c.ellipse(15, y - 10, 2.5, 8, 0.5, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#fff'; c.lineWidth = 0.4; c.beginPath(); c.moveTo(12, y - 3); c.lineTo(18, y - 17); c.stroke();
    c.restore();
  } else {
    c.fillStyle = '#111';
    c.beginPath(); c.roundRect(-12, y - 3.5, 10.5, 7, 3); c.roundRect(1.5, y - 3.5, 10.5, 7, 3); c.fill();
    c.strokeStyle = '#111'; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(-1.5, y - 1.5); c.lineTo(1.5, y - 1.5); c.moveTo(-12, y - 2); c.lineTo(-13.5, y - 3); c.moveTo(12, y - 2); c.lineTo(13.5, y - 3); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 0.8;
    c.beginPath(); c.moveTo(-10, y - 1.5); c.lineTo(-7.5, y - 2.5); c.moveTo(3.5, y - 1.5); c.lineTo(6, y - 2.5); c.stroke();
  }
}

// ---------- TRANG PHỤC ----------
function dots(c, color, pts, r) { c.fillStyle = color; for (const [x, y] of pts) { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); } }
function chestHair(c) { hairTuft(c, -2.5, Y.chest - 3, 6, 2.2); hairTuft(c, 2.5, Y.chest - 3, 6, 2.2); hairTuft(c, 0, Y.chest + 1, 5, 1.8); }
function skirt(c, B, color, yTop, yBot, flare) {
  if (SMOOTH) yBot = Math.max(yBot, Y.knee + 3);
  const w0 = Math.max(B.hw, B.ww * 0.95) + 0.6, w1 = w0 + flare;
  c.save(); c.beginPath(); for (const s of [-1, 1]) legPath(c, B, s, 0.3); c.clip();
  c.fillStyle = 'rgba(0,0,0,.22)'; c.fillRect(-40, yBot - 1, 80, 3.5); c.restore();
  c.fillStyle = shadeGrad(c, color, -w1, w1); c.beginPath();
  c.moveTo(-w0, yTop); c.lineTo(w0, yTop); c.lineTo(w1, yBot); c.quadraticCurveTo(0, yBot + 1.5, -w1, yBot); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 0.5;
  for (const t of [-0.55, -0.15, 0.3, 0.7]) { c.beginPath(); c.moveTo(t * w0, yTop + 2); c.lineTo(t * w1 * 1.02, yBot); c.stroke(); }
  return w1;
}
function bellyDetail(c, B, f) {
  if (!f || SMOOTH) return;
  c.strokeStyle = SKIN_DARK; c.lineWidth = 0.5;
  if (B.belly) { c.beginPath(); c.arc(0, Y.waist + 2, 0.8, 0, Math.PI * 2); c.stroke(); c.beginPath(); c.moveTo(-B.ww * 0.7, Y.waist + 7); c.quadraticCurveTo(0, Y.waist + 10, B.ww * 0.7, Y.waist + 7); c.stroke(); }
  c.beginPath(); c.arc(-B.ch * 0.45, Y.chest + 1, B.ch * 0.3, Math.PI * 0.15, Math.PI * 0.85); c.arc(B.ch * 0.45, Y.chest + 1, B.ch * 0.3, Math.PI * 0.15, Math.PI * 0.85); c.stroke();
}

const COSTUMES = [
  { id: 'quemua', name: 'Ba lỗ quần đùi hoa', pose: 'down',
    body(c, B, f) {
      c.save(); torsoPath(c, B); c.clip();
      c.fillStyle = '#efece0'; c.fillRect(-40, Y.pit - 3, 80, Y.hip + 1 - (Y.pit - 3));
      c.fillRect(-B.ch * 0.55 - 1.2, Y.sh - 4, 2.6, 10); c.fillRect(B.ch * 0.55 - 1.4, Y.sh - 4, 2.6, 10);
      c.fillRect(-B.ch * 0.55, Y.pit - 6, B.ch * 1.1, 4);
      c.restore();
      if (f) { c.fillStyle = SKIN; c.beginPath(); c.ellipse(0, Y.pit - 3, B.ch * 0.35, 2.6, 0, 0, Math.PI); c.fill(); chestHair(c); }
      dots(c, SKIN, [[-B.ww * 0.3, Y.waist - 3], [B.ww * 0.35, Y.waist + 4], [B.ch * 0.15, Y.chest + 4]], 1.1);
      c.fillStyle = 'rgba(200,160,40,.35)'; c.beginPath(); c.ellipse(-2, Y.waist + 2, 4, 2.4, 0.3, 0, Math.PI * 2); c.fill();
      fillLegs(c, B, '#c62828', Y.hip - 3, Y.crotch + 12, 0.7);
      c.fillStyle = '#c62828'; c.fillRect(-B.hw - 0.5, Y.hip - 3, B.hw * 2 + 1, 7);
      const fl = [[-B.hw + 2, Y.hip - 1], [-legX(B), Y.crotch + 6], [legX(B), Y.crotch + 3], [2, Y.hip], [legX(B) + 1, Y.crotch + 9], [-legX(B) - 1, Y.crotch + 10]];
      dots(c, '#fff', fl, 1); dots(c, '#ffd23f', fl, 0.4);
      feet(c, B, '#3b7dd8');
    } },
  { id: 'maid', name: 'Người hầu', pose: 'down', sleeve: { color: '#222', len: 0.4, cuff: '#fff' },
    body(c, B, f) {
      torsoBand(c, B, '#222', Y.neck, Y.hip);
      const hem = SMOOTH ? Y.knee + 3 : Y.crotch + 11;
      const w1 = skirt(c, B, '#222', Y.hip - 2, hem, 5);
      c.fillStyle = '#fff'; for (let x = -w1; x < w1; x += 2.2) { c.beginPath(); c.arc(x + 1.1, hem + 0.3, 1.2, 0, Math.PI); c.fill(); }
      if (f) {
        c.fillRect(-B.ww * 0.5 - 1, Y.waist, B.ww + 2, hem - 2 - Y.waist);
        c.fillRect(-3, Y.chest - 2, 6, Y.waist - Y.chest + 2);
        c.beginPath(); c.moveTo(-3.5, Y.neck + 2); c.lineTo(0, Y.sh + 2.5); c.lineTo(3.5, Y.neck + 2); c.lineTo(4, Y.sh + 0.5); c.lineTo(0, Y.sh + 4.5); c.lineTo(-4, Y.sh + 0.5); c.fill();
      } else {
        c.beginPath(); c.ellipse(-4.5, Y.waist + 1, 4.5, 2.6, -0.3, 0, Math.PI * 2); c.ellipse(4.5, Y.waist + 1, 4.5, 2.6, 0.3, 0, Math.PI * 2); c.fill();
        c.fillRect(-2.5, Y.waist + 2, 1.6, 9); c.fillRect(0.9, Y.waist + 2, 1.6, 9);
      }
      fillLegs(c, B, '#fff', Y.ankle - 3, 0, 0.3);
      feet(c, B, '#111');
    },
    hat(c) { withHead(c, () => { c.fillStyle = '#fff'; for (let a = -2.5; a <= -0.6; a += 0.38) { c.beginPath(); c.arc(Math.cos(a) * 13, HEAD_Y + Math.sin(a) * 13, 2.4, 0, Math.PI * 2); c.fill(); } }); } },
  { id: 'nurse', name: 'Y tá cũn cỡn', pose: 'hip', sleeve: { color: '#fafafa', len: 0.35, cuff: '#ff7eb3' },
    body(c, B, f) {
      torsoBand(c, B, '#fafafa', Y.neck, Y.hip);
      const hem = SMOOTH ? Y.knee + 3 : Y.crotch + 6;
      const w1 = skirt(c, B, '#fafafa', Y.hip - 2, hem, 2.5);
      c.fillStyle = '#ff7eb3'; c.fillRect(-w1, hem - 0.5, w1 * 2, 1.2); c.fillRect(-B.ww - 1, Y.waist + 3, B.ww * 2 + 2, 1.6);
      if (f) {
        c.fillStyle = '#e53935'; c.fillRect(-B.ch * 0.55 - 2, Y.chest - 0.7, 4, 1.4); c.fillRect(-B.ch * 0.55 - 0.7, Y.chest - 2, 1.4, 4);
        dots(c, '#ff7eb3', [[0, Y.chest - 4], [0, Y.chest + 1], [0, Y.waist - 4], [0, Y.waist + 1]], 0.6);
        c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-B.nk - 1, Y.neck + 2); c.lineTo(0, Y.sh + 4); c.lineTo(B.nk + 1, Y.neck + 2); c.fill();
        c.fillStyle = SKIN; c.beginPath(); c.moveTo(-1.6, Y.neck + 2.4); c.lineTo(0, Y.sh + 2.5); c.lineTo(1.6, Y.neck + 2.4); c.fill();
      }
      feet(c, B, '#fff', true);
    },
    hat(c) { withHead(c, () => {
      c.fillStyle = '#fff';
      c.beginPath(); c.moveTo(-9, HEAD_Y - 10); c.lineTo(-7, HEAD_Y - 18); c.lineTo(7, HEAD_Y - 18); c.lineTo(9, HEAD_Y - 10); c.closePath(); c.fill();
      c.fillStyle = '#e53935'; c.fillRect(-3, HEAD_Y - 15.5, 6, 2); c.fillRect(-1, HEAD_Y - 17.5, 2, 6);
    }); } },
  { id: 'aodai', name: 'Áo dài hở chân', pose: 'down', sleeve: { color: '#ec5c9b', len: 2 },
    body(c, B, f) {
      if (SMOOTH) fillLegs(c, B, '#fbfbf7', Y.hip, Y.ankle + 1, 1.2);
      torsoBand(c, B, '#ec5c9b', Y.neck, Y.crotch + 2);
      const w0 = Math.max(B.hw, B.ww) * 0.7;
      c.fillStyle = '#ec5c9b';
      c.beginPath(); c.moveTo(-w0, Y.hip - 2); c.lineTo(w0, Y.hip - 2);
      c.quadraticCurveTo(B.hw + 6, Y.knee, B.hw + 16, Y.calf + 6); c.lineTo(B.hw + 10, Y.calf + 9);
      c.quadraticCurveTo(B.hw, Y.knee + 4, -w0 * 0.3, Y.hip - 2); c.closePath(); c.fill();
      dots(c, '#ffe066', [[-B.ch * 0.4, Y.chest], [B.ww * 0.3, Y.waist], [-2, Y.waist + 6], [B.hw + 7, Y.knee + 6], [B.hw + 2, Y.knee - 6]], 1);
      c.fillStyle = '#c2185b'; c.fillRect(-B.nk - 0.3, Y.neck - 0.5, B.nk * 2 + 0.6, 3);
      feet(c, B, '#8d5524');
    },
    hat(c) { withHead(c, () => {
      c.fillStyle = '#e9d8a6';
      c.beginPath(); c.moveTo(-24, HEAD_Y - 6); c.lineTo(0, HEAD_Y - 27); c.lineTo(24, HEAD_Y - 6); c.closePath(); c.fill();
      c.strokeStyle = '#c9b27c'; c.lineWidth = 0.6;
      for (let i = 1; i < 4; i++) { const y = HEAD_Y - 6 - i * 5, w = 24 * (1 - i * 5 / 21); c.beginPath(); c.moveTo(-w, y); c.lineTo(w, y); c.stroke(); }
    }); } },
  { id: 'haiday', name: '2 dây hở nách', pose: 'up',
    body(c, B, f) {
      torsoBand(c, B, '#e01e37', Y.chest - 3, Y.hip);
      c.strokeStyle = '#e01e37'; c.lineWidth = 0.7;
      c.beginPath(); c.moveTo(-B.ch * 0.5, Y.chest - 2.5); c.lineTo(-B.ch * 0.55, Y.sh + 0.5); c.moveTo(B.ch * 0.5, Y.chest - 2.5); c.lineTo(B.ch * 0.55, Y.sh + 0.5); c.stroke();
      if (f) chestHair(c);
      skirt(c, B, '#111', Y.hip - 2, Y.crotch + 6, 1.2);
      feet(c, B, '#e01e37', true);
    },
    hat(c) { withHead(c, () => { dots(c, '#ff3d7f', [[-10, HEAD_Y - 9], [-13, HEAD_Y - 6], [-8, HEAD_Y - 5], [-12, HEAD_Y - 11]], 2.2); dots(c, '#ffd23f', [[-10.5, HEAD_Y - 8]], 1.2); }); } },
  { id: 'dahoi', name: 'Dạ hội xẻ tà', pose: 'hip',
    body(c, B, f) {
      torsoBand(c, B, '#d4a017', Y.chest - 3, Y.hip);
      skirt(c, B, '#d4a017', Y.hip - 2, -1, 5);
      const lx = legX(B);
      if (!SMOOTH) { c.save(); c.beginPath(); c.moveTo(lx - B.cf - 3, 0); c.lineTo(lx + 0.5, Y.knee - 8); c.lineTo(lx + B.cf + 5, 0); c.clip();
      drawOneLeg(c, B, 1); c.restore(); }
      for (let i = 0; i < 40; i++) dots(c, 'rgba(255,255,255,.7)', [[((i * 53) % 28) - 14, Y.chest + ((i * 29) % 75)]], 0.35);
      if (f) chestHair(c);
      feet(c, B, '#f5c518', true);
    },
    after(c, B) {
      c.fillStyle = '#ff6fb0';
      for (let i = 0; i <= 16; i++) { const t = i / 16, x = -B.sw - 1 + t * (B.sw * 2 + 2), y = Y.sh + 1 + Math.sin(t * Math.PI) * 4; c.beginPath(); c.arc(x, y, 1.9, 0, Math.PI * 2); c.fill(); }
      for (let i = 0; i < 10; i++) { c.beginPath(); c.arc(-B.sw - 2 - (i % 2) * 0.8, Y.sh + 2 + i * 3, 1.8, 0, Math.PI * 2); c.fill(); }
    },
    hat(c) { withHead(c, () => {
      c.fillStyle = '#f5c518';
      c.beginPath(); c.moveTo(-8, HEAD_Y - 11); c.lineTo(-6, HEAD_Y - 17); c.lineTo(-3, HEAD_Y - 13); c.lineTo(0, HEAD_Y - 19);
      c.lineTo(3, HEAD_Y - 13); c.lineTo(6, HEAD_Y - 17); c.lineTo(8, HEAD_Y - 11); c.closePath(); c.fill();
      dots(c, '#e53935', [[0, HEAD_Y - 14]], 1.2);
    }); } },
  { id: 'dino', name: 'Khủng long bơm hơi', pose: 'down', sleeve: { color: '#43a047', len: 2 },
    behind(c, B) { c.fillStyle = '#43a047'; c.beginPath(); c.moveTo(B.hw, Y.crotch); c.quadraticCurveTo(B.hw + 16, Y.knee + 6, B.hw + 24, -3); c.lineTo(B.hw - 1, Y.knee); c.fill(); },
    body(c, B, f) {
      fillLegs(c, B, '#43a047', -200, 10, 1.3);
      const rx = Math.max(B.ww, B.sw, B.hw) + 4;
      c.fillStyle = '#43a047'; c.beginPath(); c.ellipse(0, Y.waist + 1, rx, 22, 0, 0, Math.PI * 2); c.fill();
      if (f) { c.fillStyle = '#c5e1a5'; c.beginPath(); c.ellipse(0, Y.waist + 3, rx * 0.62, 16, 0, 0, Math.PI * 2); c.fill(); }
      else { c.fillStyle = '#2e7d32'; for (let y = Y.sh; y < Y.crotch; y += 5.5) { c.beginPath(); c.moveTo(-2.4, y); c.lineTo(0, y - 4); c.lineTo(2.4, y); c.fill(); } }
      c.fillStyle = '#fff';
      for (const s of [-1, 1]) for (let k = -1; k <= 1; k++) { const x = s * (B.hw * 0.4 + 0.8) + k * 1.6; c.beginPath(); c.moveTo(x - 0.7, 0); c.lineTo(x, -2); c.lineTo(x + 0.7, 0); c.fill(); }
    },
    hat(c, B, f) { withHead(c, () => {
      c.strokeStyle = '#43a047'; c.lineWidth = 5; c.beginPath(); c.arc(0, HEAD_Y, HEAD_R + 2, 0, Math.PI * 2); c.stroke();
      if (!f) { c.fillStyle = '#43a047'; c.beginPath(); c.arc(0, HEAD_Y, HEAD_R + 2, 0, Math.PI * 2); c.fill(); }
      c.fillStyle = '#2e7d32';
      for (let a = -2.6; a <= -0.5; a += 0.42) { const x = Math.cos(a) * 16, y = HEAD_Y + Math.sin(a) * 16; c.beginPath(); c.moveTo(x - 2.5, y + 1); c.lineTo(x + Math.cos(a) * 5, y + Math.sin(a) * 5); c.lineTo(x + 2.5, y + 1); c.fill(); }
      if (f) { c.fillStyle = '#fff'; for (let x = -10; x <= 10; x += 4) { c.beginPath(); c.moveTo(x - 1.6, HEAD_Y - 13); c.lineTo(x, HEAD_Y - 9.5); c.lineTo(x + 1.6, HEAD_Y - 13); c.fill(); } }
    }); } },
  { id: 'hero', name: 'Siêu nhân sịp đỏ', pose: 'hip', sleeve: { color: '#1e4fd8', len: 2 },
    behind(c, B, f) { if (f) heroCape(c, B); },
    body(c, B, f) {
      fillLegs(c, B, '#1e4fd8', -200, 10, 0.4);
      torsoBand(c, B, '#1e4fd8', -200, 10);
      c.fillStyle = '#e53935';
      c.beginPath(); c.moveTo(-B.hw - 0.6, Y.hip - 3); c.lineTo(B.hw + 0.6, Y.hip - 3); c.lineTo(B.hw, Y.crotch + 3); c.lineTo(2, Y.crotch + 5); c.lineTo(-2, Y.crotch + 5); c.lineTo(-B.hw, Y.crotch + 3); c.fill();
      fillLegs(c, B, '#e53935', Y.calf + 6, 0, 0.8);
      c.fillStyle = '#ffd23f'; c.fillRect(-B.hw - 0.8, Y.hip - 4.5, B.hw * 2 + 1.6, 2);
      if (f) {
        c.beginPath(); c.arc(0, Y.chest, 4.2, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#e53935'; c.font = 'bold 6px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('B', 0, Y.chest + 0.3);
      }
      feet(c, B, '#e53935');
    },
    after(c, B, f) { if (!f) heroCape(c, B); } },
  { id: 'hoodie', name: 'Hoodie mèo hồng', pose: 'down', sleeve: { color: '#f6b8c8', len: 2, cuff: '#fbd3dd' },
    body(c, B, f) {
      fillLegs(c, B, '#fafafa', Y.calf - 2, Y.ankle + 1, 0.5);
      const w1 = skirt(c, B, '#5b4a7a', Y.hip - 1, SMOOTH ? Y.knee + 3 : Y.crotch + 8, 3);
      c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 0.4;
      torsoBand(c, B, '#f6b8c8', Y.neck, Y.crotch + 1);
      if (f) {
        c.fillStyle = 'rgba(0,0,0,.08)'; c.beginPath(); c.roundRect(-B.ww * 0.75 - 1, Y.waist + 2, B.ww * 1.5 + 2, 7, 2); c.fill();
        c.strokeStyle = '#fff'; c.lineWidth = 0.5; c.beginPath(); c.moveTo(-1.5, Y.neck + 2); c.lineTo(-2, Y.chest); c.moveTo(1.5, Y.neck + 2); c.lineTo(2, Y.chest); c.stroke();
        dots(c, '#fff', [[-2, Y.chest], [2, Y.chest]], 0.5);
        c.fillStyle = '#e99aae'; c.beginPath(); c.ellipse(0, Y.neck + 2.2, B.nk * 1.7, 1.6, 0, 0, Math.PI); c.fill();
      } else {
        c.fillStyle = '#e99aae'; c.beginPath(); c.moveTo(-B.sw * 0.7, Y.sh); c.quadraticCurveTo(0, Y.chest + 6, B.sw * 0.7, Y.sh); c.fill();
      }
      feet(c, B, '#fafafa');
    } },
  { id: 'aophao', name: 'Áo phao + mũ bảo hiểm', pose: 'down', color: '#d84315', sleeve: { color: '#d84315', len: 2, cuff: '#3e2723' },
    body(c, B, f) {
      fillLegs(c, B, '#37474f', -200, 10, 1.2);
      const g = { ...B, ww: B.ww + 3, ch: B.ch + 2, sw: B.sw + 1.5, hw: B.hw + 2.5 };
      torsoBand(c, g, '#d84315', Y.neck - 2, Y.crotch + 6);
      c.fillStyle = '#d84315'; c.fillRect(-g.hw, Y.hip, g.hw * 2, Y.crotch + 6 - Y.hip);
      c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 0.6;
      for (let y = Y.sh + 4; y < Y.crotch + 6; y += 5) { c.beginPath(); c.moveTo(-g.ww - 1, y); c.quadraticCurveTo(0, y + 1.6, g.ww + 1, y); c.stroke(); }
      c.fillStyle = '#bf360c'; c.fillRect(-B.nk - 2, Y.neck - 3, B.nk * 2 + 4, 5);
      if (f) { c.strokeStyle = '#ffd23f'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(0, Y.neck); c.lineTo(0, Y.crotch + 6); c.stroke(); }
      feet(c, B, '#3e2723');
    },
    hat(c, B, f) { withHead(c, () => {
      c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(0, HEAD_Y - 2, 15, Math.PI, 0); c.closePath(); c.fill();
      c.fillStyle = '#f9a825'; c.fillRect(-16, HEAD_Y - 3, 32, 2.5);
      c.strokeStyle = '#333'; c.lineWidth = 1; c.beginPath(); c.moveTo(-13, HEAD_Y); c.quadraticCurveTo(0, HEAD_Y + 18, 13, HEAD_Y); c.stroke();
      if (f) { c.fillStyle = '#90caf9'; c.beginPath(); c.roundRect(-8, HEAD_Y + 3, 16, 9, 3); c.fill(); }
    }); } },
  { id: 'aomua', name: 'Áo mưa tiện lợi', pose: 'down', color: '#64b5f6', sleeve: { color: 'rgba(100,181,246,.85)', len: 2 },
    body(c, B, f) {
      fillLegs(c, B, '#fafafa', Y.calf - 2, Y.ankle + 1, 0.5);
      const w0 = Math.max(B.sw, B.ww) + 1.5;
      c.fillStyle = 'rgba(100,181,246,.85)';
      c.beginPath(); c.moveTo(-B.nk - 1.5, Y.neck); c.lineTo(B.nk + 1.5, Y.neck); c.lineTo(w0, Y.sh + 2);
      c.lineTo(w0 + 7, Y.calf + 2); c.quadraticCurveTo(0, Y.calf + 5, -w0 - 7, Y.calf + 2); c.lineTo(-w0, Y.sh + 2); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 0.6;
      for (const x of [-0.6, -0.2, 0.25, 0.65]) { c.beginPath(); c.moveTo(x * w0, Y.chest); c.lineTo(x * (w0 + 7), Y.calf + 2); c.stroke(); }
      if (f) dots(c, '#fff', [[0, Y.chest - 2], [0, Y.waist - 3], [0, Y.hip - 4]], 0.7);
      feet(c, B, '#1565c0');
    },
    hat(c, B, f) { withHead(c, () => {
      c.strokeStyle = 'rgba(100,181,246,.9)'; c.lineWidth = 5; c.beginPath(); c.arc(0, HEAD_Y, HEAD_R + 2.5, Math.PI * 0.85, Math.PI * 2.15); c.stroke();
      if (!f) { c.fillStyle = 'rgba(100,181,246,.9)'; c.beginPath(); c.arc(0, HEAD_Y, HEAD_R + 2.5, 0, Math.PI * 2); c.fill(); }
    }); } },
  { id: 'gau', name: 'Đồ ngủ gấu', pose: 'down', color: '#8d5a3b', sleeve: { color: '#8d5a3b', len: 2, cuff: '#d7b48f' },
    behind(c, B, f) { if (!f) return; },
    body(c, B, f) {
      fillLegs(c, B, '#8d5a3b', -200, 10, 1);
      torsoBand(c, B, '#8d5a3b', -200, 10);
      if (f) { c.fillStyle = '#d7b48f'; c.beginPath(); c.ellipse(0, Y.waist, B.ww * 0.6 + 1, 11, 0, 0, Math.PI * 2); c.fill(); dots(c, '#5d3a24', [[0, Y.chest], [0, Y.waist - 4], [0, Y.waist + 2]], 0.7); }
      else { c.fillStyle = '#5d3a24'; c.beginPath(); c.arc(0, Y.crotch - 2, 2.6, 0, Math.PI * 2); c.fill(); }
      feet(c, B, '#5d3a24');
    },
    hat(c, B, f) { withHead(c, () => {
      c.fillStyle = '#8d5a3b';
      for (const s of [-1, 1]) { c.beginPath(); c.arc(s * 11, HEAD_Y - 13, 5, 0, Math.PI * 2); c.fill(); }
      c.strokeStyle = '#8d5a3b'; c.lineWidth = 5; c.beginPath(); c.arc(0, HEAD_Y, HEAD_R + 2.5, 0, Math.PI * 2); c.stroke();
      if (!f) { c.beginPath(); c.arc(0, HEAD_Y, HEAD_R + 2.5, 0, Math.PI * 2); c.fill(); }
      c.fillStyle = '#d7b48f'; for (const s of [-1, 1]) { c.beginPath(); c.arc(s * 11, HEAD_Y - 13, 2.6, 0, Math.PI * 2); c.fill(); }
    }); } },
];
function heroCape(c, B) {
  c.fillStyle = '#c62828';
  c.beginPath(); c.moveTo(-B.sw, Y.sh); c.lineTo(B.sw, Y.sh); c.quadraticCurveTo(B.sw + 11, Y.hip, B.sw + 9, -3);
  c.quadraticCurveTo(0, -6, -B.sw - 9, -3); c.quadraticCurveTo(-B.sw - 11, Y.hip, -B.sw, Y.sh); c.fill();
}

function drawCharacter(c, cx, footY, height, o) {
  const B = o.B || BODIES[o.body] || BODIES.bia, cos = COSTUMES[o.costume] || COSTUMES[0], f = o.front;
  const s = height / 106;
  SMOOTH = !!o.anime;
  if (o.anime) setAnimeStyle(o.animeStyle);
  SKIN = (o.av && o.av.skin) || BASE_SKIN; SKIN_DARK = shade(SKIN, -0.14);
  c.save(); c.translate(cx, footY); c.scale(s * (o.sx ?? 1), s);
  if (o.bob) c.translate(0, o.bob);
  c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(0, 0, 20, 2.5, 0, 0, Math.PI * 2); c.fill();
  cos.behind?.(c, B, f);
  drawLegs(c, B);
  // cổ
  const ng = c.createLinearGradient(0, Y.neck - 1.5, 0, Y.neck + 4.5); ng.addColorStop(0, shade(SKIN, -0.3)); ng.addColorStop(1, SKIN);
  c.fillStyle = ng; c.fillRect(-B.nk, Y.neck - 1.5, B.nk * 2, 6);
  if (o.anime && f) animeHairBack(c);
  const tw = torsoW(B);
  c.fillStyle = shadeGrad(c, SKIN, -tw, tw); c.strokeStyle = SKIN_DARK; c.lineWidth = 0.45; torsoPath(c, B); c.fill(); c.stroke();
  bellyDetail(c, B, f);
  cos.body(c, B, f);
  if (o.anime) { c.fillStyle = '#222'; c.fillRect(-B.nk - 0.2, Y.neck + 0.6, B.nk * 2 + 0.4, 1.5); dots(c, '#ff7eb3', [[0, Y.neck + 2.4]], 0.7); }
  if (o.strain > 0) drawStrain(c, B, f, o.strain, o.t || 0);
  if (o.bellyOut > 0 && f && B.belly) drawBellyOut(c, B, o.bellyOut);
  drawArms(c, B, cos);
  if (B.old) { c.strokeStyle = '#6d4c2f'; c.lineWidth = 1.4; const h = armPoints(B, cos.pose, -1)[2]; c.beginPath(); c.moveTo(h[0] - 1.5, h[1] - 1); c.lineTo(h[0] - 3, 0); c.stroke(); }
  cos.after?.(c, B, f);
  if (o.anime) {
    if (!f) animeHairBack(c);
    withHead(c, () => { if (f) { drawHead(c, B, true, o.face, o.acc, o.av); animeWig(c); } else drawAnimeHead(c, false); });
    if (f) animeSideLocks(c);
  } else withHead(c, () => drawHead(c, B, f, o.face, o.acc, o.av));
  cos.hat?.(c, B, f);
  c.restore();
  SKIN = BASE_SKIN; SKIN_DARK = shade(SKIN, -0.14); SMOOTH = false;
}

// ---------- BIA ----------
const BRANDS = {
  heliken: { glass: '#1e6b2a', label: '#f1efe4', text: '#13692a', cap: '#c8102e', name: 'Heliken' },
  halida:  { glass: '#7a4a1a', label: '#1d4fa3', text: '#ffffff', cap: '#1d4fa3', name: 'HALIDA' },
  hanoi:   { glass: '#5e3510', label: '#c8102e', text: '#ffffff', cap: '#d4a017', name: 'HÀ NỘI' },
  saigon:  { glass: '#2f7d36', label: '#b81d24', text: '#f5c518', cap: '#b81d24', name: 'SÀI GÒN' },
  b333:    { glass: '#6b3d12', label: '#0e3d91', text: '#f2c230', cap: '#f2c230', name: '333' },
  gold:    { glass: '#d9a400', label: '#fff3b0', text: '#a06a00', cap: '#fff3b0', name: 'VÀNG' },
};
const BRAND_KEYS = ['heliken', 'halida', 'hanoi', 'saigon', 'b333'];

function drawBottle(c, x, y, h, brand, rot = 0, panty = false, t = 0) {
  const b = BRANDS[brand] || BRANDS.heliken;
  const bw = h * 0.34, nw = h * 0.13;
  c.save(); c.translate(x, y); c.rotate(rot);
  if (brand === 'gold') { c.shadowColor = '#ffd23f'; c.shadowBlur = h * 0.4; }
  c.fillStyle = b.glass;
  c.beginPath();
  c.moveTo(-nw / 2, -h * 0.45); c.lineTo(-nw / 2, -h * 0.27);
  c.bezierCurveTo(-nw / 2, -h * 0.18, -bw / 2, -h * 0.2, -bw / 2, -h * 0.08);
  c.lineTo(-bw / 2, h * 0.45); c.quadraticCurveTo(-bw / 2, h * 0.5, -bw / 2 + 3, h * 0.5);
  c.lineTo(bw / 2 - 3, h * 0.5); c.quadraticCurveTo(bw / 2, h * 0.5, bw / 2, h * 0.45);
  c.lineTo(bw / 2, -h * 0.08); c.bezierCurveTo(bw / 2, -h * 0.2, nw / 2, -h * 0.18, nw / 2, -h * 0.27);
  c.lineTo(nw / 2, -h * 0.45); c.closePath(); c.fill();
  c.shadowBlur = 0;
  c.fillStyle = b.cap; c.fillRect(-nw * 0.6, -h * 0.5, nw * 1.2, h * 0.06);
  c.fillStyle = b.label; c.fillRect(-bw / 2, -h * 0.01, bw, h * 0.28);
  c.fillRect(-nw / 2, -h * 0.36, nw, h * 0.06);
  c.fillStyle = b.text; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = `900 ${h * 0.1}px sans-serif`;
  const tw = c.measureText(b.name).width, sc = Math.min(1, (bw * 0.9) / tw);
  c.save(); c.translate(0, h * 0.13); c.scale(sc, 1); c.fillText(b.name, 0, 0); c.restore();
  c.fillStyle = 'rgba(255,255,255,.28)'; c.fillRect(-bw / 2 + bw * 0.12, -h * 0.06, bw * 0.12, h * 0.48);
  if (panty) drawPanty(c, 0, -h * 0.33, h * 0.5, Math.sin(t * 6) * 0.35);
  c.restore();
}
function drawPanty(c, x, y, w, swing) {
  c.save(); c.translate(x, y); c.rotate(swing);
  c.fillStyle = '#ff6fb0';
  c.beginPath(); c.moveTo(-w / 2, 0); c.lineTo(w / 2, 0); c.quadraticCurveTo(w * 0.35, w * 0.35, w * 0.08, w * 0.62);
  c.lineTo(-w * 0.08, w * 0.62); c.quadraticCurveTo(-w * 0.35, w * 0.35, -w / 2, 0); c.fill();
  c.fillStyle = '#fff'; for (let i = 0; i < 7; i++) { c.beginPath(); c.arc(-w / 2 + (i + 0.5) * w / 7, 0, w * 0.05, 0, Math.PI * 2); c.fill(); }
  c.fillStyle = '#e91e63'; c.beginPath(); c.arc(0, w * 0.12, w * 0.07, 0, Math.PI * 2); c.fill();
  c.restore();
}
function drawIce(c, x, y, s, rot) {
  c.save(); c.translate(x, y); c.rotate(rot);
  c.fillStyle = 'rgba(180,230,255,.9)'; c.strokeStyle = '#e8f8ff'; c.lineWidth = 2;
  c.beginPath(); c.roundRect(-s / 2, -s / 2, s, s, s * 0.2); c.fill(); c.stroke();
  c.fillStyle = 'rgba(255,255,255,.8)'; c.fillRect(-s * 0.3, -s * 0.3, s * 0.15, s * 0.4);
  c.restore();
}
function drawDeadline(c, x, y, s, rot) {
  c.save(); c.translate(x, y); c.rotate(rot);
  c.fillStyle = '#8d6e63'; c.beginPath(); c.roundRect(-s * 0.4, -s * 0.5, s * 0.8, s, 3); c.fill();
  c.fillStyle = '#fff'; c.fillRect(-s * 0.33, -s * 0.38, s * 0.66, s * 0.82);
  c.fillStyle = '#9e9e9e'; c.fillRect(-s * 0.12, -s * 0.55, s * 0.24, s * 0.12);
  c.fillStyle = '#e53935'; c.font = `900 ${s * 0.16}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText('DEAD', 0, -s * 0.12); c.fillText('LINE', 0, s * 0.06);
  c.fillStyle = '#bbb'; for (let i = 0; i < 3; i++) c.fillRect(-s * 0.25, s * 0.18 + i * s * 0.07, s * 0.5, s * 0.025);
  c.restore();
}
function drawBriefcase(c, x, y, s, rot) {
  c.save(); c.translate(x, y); c.rotate(rot);
  c.strokeStyle = '#3e2723'; c.lineWidth = s * 0.08; c.beginPath(); c.roundRect(-s * 0.18, -s * 0.45, s * 0.36, s * 0.2, 3); c.stroke();
  c.fillStyle = '#6d4c41'; c.beginPath(); c.roundRect(-s * 0.5, -s * 0.3, s, s * 0.62, 5); c.fill();
  c.fillStyle = '#ffd23f'; c.fillRect(-s * 0.08, -s * 0.12, s * 0.16, s * 0.12);
  c.fillStyle = '#fff'; c.font = `900 ${s * 0.2}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('SẾP', 0, s * 0.15);
  c.restore();
}

// ---------- KÉT BIA ----------
function drawCrate(c, x, y, w, h, slots) {
  // y = mép trên của két; slots = mảng tên hãng trong két (tối đa 20)
  const cols = 10, cw = w / cols, nh = h * 0.5;
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < cols; i++) {
      const k = row * cols + i; if (k >= slots.length) continue;
      const b = BRANDS[slots[k]] || BRANDS.heliken;
      const bx = x - w / 2 + cw * (i + 0.5), by = y - (row === 0 ? nh * 0.55 : nh * 0.15);
      c.fillStyle = row === 0 ? shade(b.glass, -0.3) : b.glass;
      c.fillRect(bx - cw * 0.18, by, cw * 0.36, nh);
      c.fillStyle = b.cap; c.fillRect(bx - cw * 0.23, by - 3, cw * 0.46, 4);
    }
  }
  c.fillStyle = '#c62828'; c.beginPath(); c.roundRect(x - w / 2, y, w, h, 6); c.fill();
  c.fillStyle = '#e53935'; c.fillRect(x - w / 2, y, w, h * 0.16);
  c.fillStyle = '#8e1b1b';
  const gw = w * 0.12, gh = h * 0.2;
  for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) {
    if (r === 0 && (i === 2 || i === 3)) continue;
    c.beginPath(); c.roundRect(x - w / 2 + w * 0.06 + i * (w * 0.88 / 6) + (w * 0.88 / 6 - gw) / 2, y + h * 0.3 + r * h * 0.34, gw, gh, 3); c.fill();
  }
  c.fillStyle = '#fff'; c.font = `900 ${h * 0.24}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText('BIA', x, y + h * 0.4);
}
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const f = v => Math.max(0, Math.min(255, Math.round(v * (1 + amt))));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

// ---------- PHÔNG NỀN ----------
function drawBar(c, x, y, w, h, t, noPoster) {
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#8a4a1c'); g.addColorStop(1, '#4a2208');
  c.fillStyle = g; c.fillRect(x, y, w, h);
  c.fillStyle = '#3a1a06'; c.fillRect(x, y + h * 0.88, w, h * 0.12);
  // dây đèn
  c.strokeStyle = '#222'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, y + 18);
  for (let i = 0; i <= 10; i++) c.quadraticCurveTo(x + w * (i - 0.5) / 10, y + 30, x + w * i / 10, y + 18);
  c.stroke();
  const cols = ['#ff5252', '#ffd23f', '#69f0ae', '#40c4ff'];
  for (let i = 0; i < 20; i++) {
    const on = Math.floor(t * 3 + i) % 3 !== 0;
    c.fillStyle = on ? cols[i % 4] : '#555';
    c.beginPath(); c.arc(x + w * (i + 0.5) / 20, y + 25 + (i % 2) * 2, 3, 0, Math.PI * 2); c.fill();
  }
  if (noPoster) return;
  // biển bia hơi
  c.save(); c.translate(x + w * 0.04, y + h * 0.6); c.rotate(-0.05);
  c.fillStyle = '#ffd23f'; c.fillRect(0, 0, w * 0.24, h * 0.2);
  c.fillStyle = '#c62828'; c.font = `900 ${h * 0.07}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText('BIA HƠI', w * 0.12, h * 0.065); c.font = `800 ${h * 0.055}px sans-serif`; c.fillText('10K/CỐC', w * 0.12, h * 0.14);
  c.restore();
}
function drawHostel(c, cx, y, w, h, t, signX, signY, signW) {
  const bw = Math.min(w * 0.62, h * 1.1), bx = cx - bw / 2, top = y + h * 0.12, bot = y + h * 0.9;
  c.fillStyle = '#7c8b99'; c.fillRect(bx, top, bw, bot - top);
  c.fillStyle = '#5f6b77'; c.fillRect(bx - 4, top - 6, bw + 8, 8);
  c.fillStyle = '#a0aab4';
  [[0.1, 0.25, 0.15, 0.1], [0.75, 0.55, 0.2, 0.12], [0.35, 0.8, 0.12, 0.08]].forEach(([px, py, pw, ph]) => {
    c.beginPath(); c.ellipse(bx + bw * px, top + (bot - top) * py, bw * pw / 2, h * ph / 2, 0.3, 0, Math.PI * 2); c.fill();
  });
  const ww = bw * 0.16, wh = h * 0.15;
  for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) {
    const wx = bx + bw * (0.08 + i * 0.235), wy = top + h * (0.08 + r * 0.3);
    c.fillStyle = (i + r) % 3 === 1 ? '#ffe9a6' : '#2b3a4a'; c.fillRect(wx, wy, ww, wh);
    if (i === 0 && r === 1) { c.strokeStyle = '#ddd'; c.lineWidth = 1; c.beginPath(); c.moveTo(wx + 2, wy + 2); c.lineTo(wx + ww * 0.6, wy + wh * 0.5); c.lineTo(wx + ww * 0.4, wy + wh - 2); c.stroke(); }
    if (i === 3 && r === 0) { c.save(); c.translate(wx + ww, wy); c.rotate(0.5); c.fillStyle = '#5d4037'; c.fillRect(0, 0, ww * 0.5, wh); c.restore(); }
  }
  // biển hiệu sập xệ: treo lệch một bên, đèn neon chập chờn
  const sw = signW, sh = sw * 0.32;
  c.save(); c.translate(signX, signY); c.rotate(-0.09 + Math.sin(t * 1.5) * 0.015);
  c.strokeStyle = '#444'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(4, 0); c.lineTo(10, -14); c.stroke();
  c.fillStyle = '#1c2a5a'; c.fillRect(0, 0, sw, sh);
  c.strokeStyle = '#6b6b6b'; c.lineWidth = 3; c.strokeRect(0, 0, sw, sh);
  c.strokeStyle = '#3d2a14'; c.lineWidth = 1; c.beginPath(); c.moveTo(sw * 0.7, 0); c.lineTo(sw * 0.78, sh * 0.45); c.lineTo(sw * 0.74, sh); c.stroke();
  c.fillStyle = '#fff'; c.font = `800 ${sh * 0.22}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText('★ HOSTEL ★', sw / 2, sh * 0.2);
  const txt = 'ĐÂU CŨM ĐƯỢT';
  c.font = `900 ${sh * 0.42}px sans-serif`;
  const tw = c.measureText(txt).width, sc = Math.min(1, sw * 0.92 / tw);
  c.save(); c.translate(sw / 2, sh * 0.63); c.scale(sc, 1);
  let px = -tw / 2; c.textAlign = 'left';
  for (let i = 0; i < txt.length; i++) {
    const ch = txt[i], cw = c.measureText(ch).width;
    const flick = (i === 3 || i === 8) && Math.sin(t * 17 + i) > 0.3;
    c.fillStyle = flick ? '#5a4a10' : '#ffe14d';
    c.shadowColor = flick ? 'transparent' : '#ffb300'; c.shadowBlur = flick ? 0 : 8;
    c.fillText(ch, px, 0); px += cw;
  }
  c.restore();
  c.shadowBlur = 0;
  c.fillStyle = '#fff8e1'; c.font = `700 ${sh * 0.13}px sans-serif`; c.textAlign = 'center';
  c.fillText('Điều hoà: có (hỏng) · Wifi: chập chờn', sw / 2, sh + sh * 0.16);
  c.restore();
}

// ---------- MẶT BIẾM HOẠ TỰ VẼ ----------
const DEFAULT_AV = { shape: 'tron', hair: 'dinh', beard: 'ria', skin: '#f0c08a', hairColor: '#1d140c' };
const AV_OPTIONS = {
  shape: { tron: 'Mặt tròn', dai: 'Mặt dài', vuong: 'Mặt vuông' },
  hair: { dinh: 'Đầu đinh', hoi: 'Hói', xoan: 'Tóc xoăn', ngoi: 'Rẽ ngôi giữa', dai: 'Tóc dài', moi: 'Đầu moi' },
  beard: { none: 'Không râu', ria: 'Ria mép', quai: 'Râu quai nón', de: 'Râu dê' },
  skin: { '#f0c08a': 'Da sáng', '#d9a066': 'Da ngăm', '#a8703f': 'Da đen sạm' },
};
function avFacePath(c, shape) {
  c.beginPath();
  if (shape === 'dai') c.ellipse(0, HEAD_Y + 1, 10.5, 14, 0, 0, Math.PI * 2);
  else if (shape === 'vuong') c.roundRect(-12.5, HEAD_Y - 12, 25, 26, 6);
  else c.ellipse(0, HEAD_Y + 0.5, 13, 13, 0, 0, Math.PI * 2);
}
function drawAvatarFace(c, av) {
  const sk = av.skin || SKIN, hc = av.hairColor || '#1d140c', y = HEAD_Y, ink = '#2a1608';
  const ex = av.shape === 'dai' ? 10.5 : 12.5;
  // tai vểnh
  c.fillStyle = sk; c.strokeStyle = ink; c.lineWidth = 0.7;
  for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * (ex + 1.5), y + 1, 3, 4.2, s * 0.3, 0, Math.PI * 2); c.fill(); c.stroke(); }
  if (av.hair === 'dai') { c.fillStyle = hc; c.beginPath(); c.roundRect(-ex - 3, y - 10, ex * 2 + 6, 26, 6); c.fill(); }
  c.fillStyle = sk; avFacePath(c, av.shape); c.fill(); c.lineWidth = 0.9; c.stroke();
  c.save(); avFacePath(c, av.shape); c.clip();
  // tóc
  c.fillStyle = hc;
  if (av.hair === 'dinh') { c.fillRect(-15, y - 16, 30, 7); dots(c, hc, [[-7, y - 8.5], [-3, y - 8.2], [1, y - 8.4], [5, y - 8.3], [8, y - 8.6]], 0.5); }
  else if (av.hair === 'hoi') { c.beginPath(); c.ellipse(-ex, y - 3, 3.5, 5, 0, 0, Math.PI * 2); c.ellipse(ex, y - 3, 3.5, 5, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.ellipse(-3, y - 10, 3.5, 1.4, -0.3, 0, Math.PI * 2); c.fill(); }
  else if (av.hair === 'xoan') { c.fillRect(-15, y - 16, 30, 5); }
  else if (av.hair === 'ngoi') { c.beginPath(); c.ellipse(-6, y - 10, 9, 5, 0.25, 0, Math.PI * 2); c.ellipse(6, y - 10, 9, 5, -0.25, 0, Math.PI * 2); c.fill(); }
  else if (av.hair === 'dai') { c.beginPath(); c.ellipse(0, y - 11, 15, 6, 0, 0, Math.PI * 2); c.fill(); c.fillRect(-ex - 2, y - 10, 4, 24); c.fillRect(ex - 2, y - 10, 4, 24); }
  else if (av.hair === 'moi') { c.beginPath(); c.ellipse(0, y - 12, 15, 4.5, 0, 0, Math.PI * 2); c.fill(); }
  // râu
  if (av.beard === 'quai') { c.fillStyle = hc; c.beginPath(); c.moveTo(-15, y - 1); c.quadraticCurveTo(-12, y + 18, 0, y + 17); c.quadraticCurveTo(12, y + 18, 15, y - 1); c.lineTo(10, y + 1); c.quadraticCurveTo(8, y + 10, 0, y + 10); c.quadraticCurveTo(-8, y + 10, -10, y + 1); c.fill(); }
  c.restore();
  if (av.hair === 'xoan') { c.fillStyle = hc; for (let a = -2.9; a <= -0.2; a += 0.33) { c.beginPath(); c.arc(Math.cos(a) * 12.5, y + Math.sin(a) * 12.5, 3.2, 0, Math.PI * 2); c.fill(); } }
  if (av.hair === 'moi') { c.fillStyle = hc; c.beginPath(); c.moveTo(-4, y - 15); c.quadraticCurveTo(2, y - 26, 7, y - 21); c.quadraticCurveTo(4, y - 18, 4, y - 14); c.fill(); }
  // lông mày rậm
  c.strokeStyle = hc; c.lineWidth = 1.8; c.lineCap = 'round';
  c.beginPath(); c.moveTo(-9.5, y - 6); c.lineTo(-3, y - 7.5); c.moveTo(3, y - 7.5); c.lineTo(9.5, y - 6); c.stroke();
  // mắt
  dots(c, ink, [[-6, y - 3], [6, y - 3]], 1.2);
  // mũi to (biếm hoạ)
  c.fillStyle = shade(sk.startsWith('#') ? sk : '#f0c08a', -0.12); c.strokeStyle = ink; c.lineWidth = 0.7;
  c.beginPath(); c.ellipse(0, y + 3, 3.6, 3, 0, 0, Math.PI * 2); c.fill(); c.stroke();
  // miệng cười toe
  c.fillStyle = '#7a1f1f'; c.beginPath(); c.moveTo(-5.5, y + 7.5); c.quadraticCurveTo(0, y + 13, 5.5, y + 7.5); c.closePath(); c.fill();
  c.fillStyle = '#fff'; c.fillRect(-3.5, y + 7.6, 7, 1.4);
  if (av.beard === 'ria') { c.fillStyle = hc; c.beginPath(); c.ellipse(-2.8, y + 6.3, 3.4, 1.3, 0.25, 0, Math.PI * 2); c.ellipse(2.8, y + 6.3, 3.4, 1.3, -0.25, 0, Math.PI * 2); c.fill(); }
  if (av.beard === 'de') { c.fillStyle = hc; c.beginPath(); c.moveTo(-2.5, y + 12); c.lineTo(0, y + 19); c.lineTo(2.5, y + 12); c.fill(); }
  // má hồng
  c.fillStyle = 'rgba(230,90,90,.35)'; c.beginPath(); c.ellipse(-8.5, y + 4, 2.4, 1.5, 0, 0, Math.PI * 2); c.ellipse(8.5, y + 4, 2.4, 1.5, 0, 0, Math.PI * 2); c.fill();
}

// ---------- BIẾN ẢNH THÀNH BIẾM HOẠ ----------
// phóng to giữa mặt (mũi/mắt) + giảm màu + viền đen kiểu tranh
function caricature(src, cartoon = true) {
  const S = src.width, sctx = src.getContext('2d');
  const inp = sctx.getImageData(0, 0, S, S).data;
  const warped = new Uint8ClampedArray(inp.length);
  const cx = S / 2, cy = S * 0.52, R = S * 0.5;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy), r = d / R;
    let sx = x, sy = y;
    if (r < 1 && d > 0) { const nr = Math.pow(r, cartoon ? 1.45 : 1.7) * R; sx = cx + dx / d * nr; sy = cy + dy / d * nr; }
    const si = (Math.min(S - 1, Math.max(0, Math.round(sy))) * S + Math.min(S - 1, Math.max(0, Math.round(sx)))) * 4, di = (y * S + x) * 4;
    warped[di] = inp[si]; warped[di + 1] = inp[si + 1]; warped[di + 2] = inp[si + 2]; warped[di + 3] = 255;
  }
  if (!cartoon) { // chỉ biến dạng: giữ ảnh thật, phồng mũi/mắt
    const im = sctx.createImageData(S, S); im.data.set(warped); sctx.putImageData(im, 0, 0); return src;
  }
  const blur = (a) => { // box blur 2 lần
    let cur = a;
    for (let pass = 0; pass < 2; pass++) {
      const out = new Uint8ClampedArray(cur.length);
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        let r = 0, g = 0, b = 0, n = 0;
        for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
          const xx = x + i, yy = y + j; if (xx < 0 || yy < 0 || xx >= S || yy >= S) continue;
          const k = (yy * S + xx) * 4; r += cur[k]; g += cur[k + 1]; b += cur[k + 2]; n++;
        }
        const k = (y * S + x) * 4; out[k] = r / n; out[k + 1] = g / n; out[k + 2] = b / n; out[k + 3] = 255;
      }
      cur = out;
    }
    return cur;
  };
  const bl = blur(warped);
  const gray = new Float32Array(S * S);
  for (let i = 0; i < S * S; i++) gray[i] = bl[i * 4] * 0.3 + bl[i * 4 + 1] * 0.59 + bl[i * 4 + 2] * 0.11;
  const out = sctx.createImageData(S, S), o = out.data, step = 42;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const k = (y * S + x) * 4, g = gray[y * S + x];
    for (let ch = 0; ch < 3; ch++) {
      let v = g + (bl[k + ch] - g) * 1.45;               // tăng độ đậm màu
      v = Math.round(v / step) * step + 10;               // giảm màu
      o[k + ch] = v;
    }
    o[k + 3] = 255;
    if (x > 0 && y > 0 && x < S - 1 && y < S - 1) {       // viền Sobel
      const p = (xx, yy) => gray[yy * S + xx];
      const gx = -p(x - 1, y - 1) - 2 * p(x - 1, y) - p(x - 1, y + 1) + p(x + 1, y - 1) + 2 * p(x + 1, y) + p(x + 1, y + 1);
      const gy = -p(x - 1, y - 1) - 2 * p(x, y - 1) - p(x + 1, y - 1) + p(x - 1, y + 1) + 2 * p(x, y + 1) + p(x + 1, y + 1);
      const m = Math.hypot(gx, gy);
      if (m > 70) { const a = Math.min(1, (m - 70) / 60); o[k] = o[k] * (1 - a) + 40 * a; o[k + 1] = o[k + 1] * (1 - a) + 22 * a; o[k + 2] = o[k + 2] * (1 - a) + 8 * a; }
    }
  }
  sctx.putImageData(out, 0, 0);
  return src;
}

// gen nịt bụng căng dần: đường chỉ căng, khuy rung, mồ hôi
function drawStrain(c, B, f, k, t) {
  const y = Y.waist, wob = Math.sin(t * 30) * 0.35 * k;
  c.strokeStyle = `rgba(90,40,10,${0.35 + k * 0.4})`; c.lineWidth = 0.45;
  for (const s of [-1, 1]) for (let i = 0; i < 2 + Math.round(k * 3); i++) {
    const yy = y - 4 + i * 2.2, x = s * (B.ww - 0.4);
    c.beginPath(); c.moveTo(x - s * 2.2, yy); c.quadraticCurveTo(x - s * 0.6, yy - 0.8, x, yy); c.stroke();
  }
  if (f) {
    for (let i = 0; i < 3; i++) {
      const bx = (i - 1) * 0.3 + wob, by = y - 3 + i * 3.4;
      c.fillStyle = '#f5f0e0'; c.beginPath(); c.arc(bx, by, 0.95, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#8d6e63'; c.lineWidth = 0.25; c.stroke();
    }
  }
  if (k > 0.5) { // giọt mồ hôi
    const sy = Y.headC - 4 + ((t * 8) % 6);
    c.fillStyle = 'rgba(120,200,255,.9)'; c.beginPath(); c.moveTo(-5.5, sy - 1.6); c.quadraticCurveTo(-4.4, sy, -5.5, sy + 0.6); c.quadraticCurveTo(-6.6, sy, -5.5, sy - 1.6); c.fill();
  }
}
// cúc áo bay khi nổ gen
function drawButton(c, x, y, r, rot) {
  c.save(); c.translate(x, y); c.rotate(rot);
  c.fillStyle = '#f5f0e0'; c.strokeStyle = '#8d6e63'; c.lineWidth = r * 0.18;
  c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.fill(); c.stroke();
  c.fillStyle = '#8d6e63'; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { c.beginPath(); c.arc(a * r * 0.3, b * r * 0.3, r * 0.13, 0, Math.PI * 2); c.fill(); }
  c.restore();
}

// ---------- BỐ CỤC KIỂU CỔ ĐIỂN ----------
function drawBoard(c, r) {
  c.save();
  c.fillStyle = '#cdbf8f'; c.beginPath(); c.roundRect(r.x - 5, r.y - 5, r.w + 10, r.h + 10, 26); c.fill();
  const g = c.createRadialGradient(r.x + r.w * 0.4, r.y + r.h * 0.3, 10, r.x + r.w / 2, r.y + r.h / 2, Math.max(r.w, r.h) * 0.8);
  g.addColorStop(0, '#0e6b45'); g.addColorStop(1, '#063d27');
  c.fillStyle = g; c.beginPath(); c.roundRect(r.x, r.y, r.w, r.h, 22); c.fill();
  c.restore();
}
function drawFrame(c, r) {
  c.fillStyle = '#cdbf8f'; c.beginPath(); c.roundRect(r.x - 5, r.y - 5, r.w + 10, r.h + 10, 26); c.fill();
  c.fillStyle = '#fff'; c.beginPath(); c.roundRect(r.x, r.y, r.w, r.h, 22); c.fill();
}
// cốc bia trang trí, đầy dần theo số chai trong két
function drawGlass(c, x, y, h, fill) {
  const w = h * 0.32;
  c.save(); c.translate(x, y);
  const body = () => { c.beginPath(); c.moveTo(-w / 2, 0); c.lineTo(w / 2, 0); c.lineTo(w * 0.22, h * 0.78); c.lineTo(-w * 0.22, h * 0.78); c.closePath(); };
  c.fillStyle = 'rgba(255,255,255,.12)'; body(); c.fill();
  c.save(); body(); c.clip();
  const ly = h * 0.78 * (1 - fill);
  c.fillStyle = '#f2a900'; c.fillRect(-w, ly, w * 2, h);
  c.fillStyle = '#fffbe6'; c.fillRect(-w, ly - h * 0.06, w * 2, h * 0.06 + (fill > 0 ? 1 : 0));
  dots(c, 'rgba(255,255,255,.5)', [[-w * 0.1, ly + h * 0.2], [w * 0.08, ly + h * 0.35], [-w * 0.05, ly + h * 0.5]], 1.2);
  c.restore();
  c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 1.5; body(); c.stroke();
  c.fillStyle = 'rgba(255,255,255,.7)'; c.fillRect(-w * 0.04, h * 0.78, w * 0.08, h * 0.14);
  c.beginPath(); c.ellipse(0, h * 0.94, w * 0.4, h * 0.03, 0, 0, Math.PI * 2); c.fill();
  c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 2; c.beginPath(); c.moveTo(-w * 0.32, h * 0.08); c.lineTo(-w * 0.16, h * 0.68); c.stroke();
  c.restore();
}
// mạng = nắp chai
function drawCaps(c, x, y, r, lives, max) {
  for (let i = 0; i < max; i++) {
    const cx = x + r + i * r * 2.3, on = i < lives;
    c.fillStyle = on ? '#c8102e' : '#555';
    c.beginPath();
    for (let k = 0; k < 21; k++) { const a = k / 21 * Math.PI * 2, rr = k % 2 ? r : r * 0.88; c.lineTo(cx + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    c.closePath(); c.fill();
    c.strokeStyle = on ? '#ffd23f' : '#888'; c.lineWidth = 1.5; c.beginPath(); c.arc(cx, y, r * 0.6, 0, Math.PI * 2); c.stroke();
    if (!on) { c.strokeStyle = '#222'; c.lineWidth = 2; c.beginPath(); c.moveTo(cx - r * 0.5, y - r * 0.5); c.lineTo(cx + r * 0.5, y + r * 0.5); c.stroke(); }
  }
}

// sau khi nổ gen: bụng bia phưỡn ra qua chỗ áo bục chỉ
function drawBellyOut(c, B, k) {
  const y = Y.waist + 3, rx = B.ww * 0.62 * k, ry = 7 * k;
  if (rx < 1) return;
  c.fillStyle = shadeGrad(c, SKIN, -rx, rx);
  c.beginPath();
  for (let i = 0; i <= 24; i++) {
    const a = i / 24 * Math.PI * 2, j = i % 2 ? 1 : 0.86;
    c.lineTo(Math.cos(a) * rx * j, y + Math.sin(a) * ry * j);
  }
  c.closePath(); c.fill();
  c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 0.4; c.stroke();
  c.strokeStyle = SKIN_DARK; c.lineWidth = 0.6; c.beginPath(); c.arc(0, y + 1, 0.9, 0, Math.PI * 2); c.stroke();
  hairTuft(c, 0, y + 5, 5, 1.6); legHair(c, 0, y - 5, y, 0.8);
}

// ---------- TÓC GIẢ ANIME (filter), mỗi đồng nghiệp một kiểu ----------
const ANIME_OPTIONS = {
  hair: { '#5b3a32': 'Nâu', '#2b2b38': 'Đen', '#f2c75c': 'Vàng', '#ff9ccf': 'Hồng', '#8fc8ff': 'Xanh băng', '#cfcfe0': 'Bạch kim', '#b03a48': 'Đỏ rượu' },
  style: { dai: 'Dài thẳng', bim: 'Hai bím', ngua: 'Đuôi ngựa', bob: 'Ngắn bob' },
  ears: { meo: 'Tai mèo', tho: 'Tai thỏ', cao: 'Tai cáo', none: 'Không tai' },
};
const DEFAULT_ANIME = { hair: '#5b3a32', style: 'dai', ears: 'meo' };
const AH = { hair: '#5b3a32', hairLight: '#8a5a4c', hairDark: '#3a2420', style: 'dai', ears: 'meo' };
function setAnimeStyle(st) {
  st = st || DEFAULT_ANIME;
  AH.hair = st.hair || DEFAULT_ANIME.hair; AH.style = st.style || 'dai'; AH.ears = st.ears || 'meo';
  AH.hairLight = shade(AH.hair, 0.35); AH.hairDark = shade(AH.hair, -0.4);
}
function hairGrad(c, y0, y1) {
  const g = c.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, AH.hairLight); g.addColorStop(0.35, AH.hair); g.addColorStop(1, AH.hairDark); return g;
}
function hairStrands(c, xs, y0, y1) {
  c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 0.35;
  for (const x of xs) { c.beginPath(); c.moveTo(x * 0.7, y0); c.quadraticCurveTo(x * 1.1, (y0 + y1) / 2, x * 1.05, y1); c.stroke(); }
}
// bím tóc: chuỗi múi tròn
function braid(c, x0, y0, x1, y1, w) {
  const n = Math.max(3, Math.round((y1 - y0) / (w * 1.1)));
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, ww = w * (1 - t * 0.35);
    c.fillStyle = hairGrad(c, y - ww, y + ww); c.beginPath(); c.ellipse(x, y, ww * 0.8, ww * 0.62, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = 'rgba(0,0,0,.2)'; c.lineWidth = 0.3; c.stroke();
  }
  c.fillStyle = '#ff8fb1'; c.beginPath(); c.ellipse(x1, y1 + w * 0.5, w * 0.7, w * 0.35, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = hairGrad(c, y1, y1 + 4); c.beginPath(); c.moveTo(x1 - w * 0.5, y1 + w * 0.7); c.lineTo(x1, y1 + w * 2.4); c.lineTo(x1 + w * 0.5, y1 + w * 0.7); c.fill();
}
// tóc phía sau, toạ độ thân
function animeHairBack(c) {
  const st = AH.style;
  const bottom = st === 'dai' ? Y.waist + 6 : st === 'bob' ? Y.sh + 1 : Y.neck + 4;
  c.fillStyle = hairGrad(c, -108, bottom);
  c.beginPath(); c.moveTo(-8.5, -104);
  c.bezierCurveTo(-13, -98, -12.5, -90, st === 'dai' ? -12 : -11.5, Math.min(bottom - 3, Y.chest));
  if (st === 'dai') c.quadraticCurveTo(-13, Y.waist, -11, bottom);
  const tips = [-11, -8, -5, -2, 1, 4, 7, 10];
  for (let i = 0; i < tips.length; i++) c.lineTo(tips[i] + 1.5, bottom - (i % 2 ? 4 : 0));
  c.lineTo(11, bottom);
  if (st === 'dai') c.quadraticCurveTo(13, Y.waist, 12, Y.chest);
  c.bezierCurveTo(12.5, -90, 13, -98, 8.5, -104);
  c.closePath(); c.fill();
  hairStrands(c, [-8, -4, 0, 4, 8], -98, bottom - 3);
  if (st === 'ngua') { // đuôi ngựa đung đưa
    c.fillStyle = hairGrad(c, -104, Y.chest + 6);
    c.beginPath(); c.moveTo(-3, -102); c.quadraticCurveTo(8, -96, 7, Y.sh); c.quadraticCurveTo(6, Y.chest + 4, 2, Y.chest + 8);
    c.quadraticCurveTo(3, Y.sh, -1, -96); c.closePath(); c.fill();
    hairStrands(c, [3, 5], -96, Y.chest + 4);
  }
  if (st === 'bim') for (const s of [-1, 1]) braid(c, s * 9.5, -94, s * 8.5, Y.waist - 2, 2.6);
}
function animeSideLocks(c) {
  const st = AH.style;
  if (st === 'bim') { for (const s of [-1, 1]) braid(c, s * 9.3, -93, s * 9.6, Y.waist - 2, 2.6); return; }
  const end = st === 'dai' ? Y.chest + 4 : st === 'bob' ? Y.neck + 1 : Y.neck + 3;
  c.fillStyle = hairGrad(c, -100, end);
  for (const s of [-1, 1]) {
    c.beginPath();
    c.moveTo(s * 6.8, -97); c.quadraticCurveTo(s * 9.5, -90, s * 9.2, Math.min(end - 4, Y.sh));
    c.quadraticCurveTo(s * 10, end - 2, s * 8.6, end);
    c.quadraticCurveTo(s * 8, end - 6, s * 6.6, Math.min(end - 6, Y.sh)); c.quadraticCurveTo(s * 6.2, -90, s * 5.5, -96);
    c.closePath(); c.fill();
  }
}
// tai: toạ độ đầu cũ (tâm 0,HEAD_Y, bán kính 13)
function animeEars(c, y) {
  const e = AH.ears;
  if (e === 'none') return;
  for (const s of [-1, 1]) {
    if (e === 'tho') {
      c.save(); c.translate(s * 6, y - 12); c.rotate(s * 0.18);
      c.fillStyle = '#fafafa'; c.beginPath(); c.ellipse(0, -11, 3.6, 12, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#f7b6c6'; c.beginPath(); c.ellipse(0, -11, 1.8, 9, 0, 0, Math.PI * 2); c.fill();
      c.restore();
    } else if (e === 'cao') {
      c.fillStyle = '#e8873a'; c.beginPath(); c.moveTo(s * 3.5, y - 11); c.lineTo(s * 13, y - 28); c.lineTo(s * 14, y - 5); c.closePath(); c.fill();
      c.fillStyle = '#fff3e6'; c.beginPath(); c.moveTo(s * 6.5, y - 11); c.lineTo(s * 12.6, y - 23); c.lineTo(s * 12.5, y - 8); c.closePath(); c.fill();
      c.fillStyle = '#3a2420'; c.beginPath(); c.moveTo(s * 11.4, y - 24); c.lineTo(s * 13, y - 28); c.lineTo(s * 13.3, y - 22); c.closePath(); c.fill();
    } else {
      c.fillStyle = AH.hair; c.beginPath(); c.moveTo(s * 5, y - 11); c.lineTo(s * 14, y - 24); c.lineTo(s * 13, y - 6); c.closePath(); c.fill();
      c.fillStyle = '#f7b6c6'; c.beginPath(); c.moveTo(s * 7.5, y - 11); c.lineTo(s * 12.8, y - 20); c.lineTo(s * 12, y - 9); c.closePath(); c.fill();
    }
  }
}
// đầu nhìn từ sau
function drawAnimeHead(c, front) {
  const y = HEAD_Y;
  animeEars(c, y);
  c.fillStyle = hairGrad(c, y - 15, y + 13); c.beginPath(); c.arc(0, y, 13.6, 0, Math.PI * 2); c.fill();
  c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 0.5;
  for (const x of [-6, -2, 2, 6]) { c.beginPath(); c.moveTo(0, y - 12); c.quadraticCurveTo(x * 1.5, y - 4, x * 1.6, y + 12); c.stroke(); }
  if (AH.style === 'ngua') { c.fillStyle = '#ff8fb1'; c.beginPath(); c.ellipse(0, y - 9, 3, 1.6, 0, 0, Math.PI * 2); c.fill(); }
  animeClips(c, y, -1);
}
function animeClips(c, y, dir) {
  c.save(); c.translate(-9 * dir, y - 8); c.rotate(-0.5 * dir);
  c.strokeStyle = '#ff8fb1'; c.lineWidth = 1.2; c.lineCap = 'round';
  c.beginPath(); c.moveTo(-1.6, -1.6); c.lineTo(1.6, 1.6); c.moveTo(1.6, -1.6); c.lineTo(-1.6, 1.6); c.stroke();
  c.fillStyle = '#9fd3ff'; c.fillRect(2.5, 1.5, 4, 1.2);
  c.restore();
}
// tóc giả đội lên mặt thật: tai, mái thưa (không che mắt), kẹp tóc
function animeWig(c) {
  const y = HEAD_Y;
  animeEars(c, y);
  c.fillStyle = hairGrad(c, y - 16, y - 4);
  c.beginPath(); c.moveTo(-14.5, y + 2); c.quadraticCurveTo(-15.5, y - 15.5, 0, y - 15.5); c.quadraticCurveTo(15.5, y - 15.5, 14.5, y + 2);
  const pts = AH.style === 'bob'
    ? [[12.5, y - 2], [9, y - 8], [3, y - 8.5], [-3, y - 8.5], [-9, y - 8], [-12.5, y - 2]]
    : [[12.5, y - 4], [10.5, y - 9.5], [8, y - 6], [5.5, y - 10.5], [3, y - 7], [0.5, y - 11], [-2.5, y - 7], [-5, y - 10.5], [-7.5, y - 6], [-10, y - 9.5], [-12.5, y - 3]];
  for (const [px, py] of pts) c.lineTo(px, py);
  c.closePath(); c.fill();
  c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 0.7; c.beginPath(); c.arc(0, y - 4, 11, -2.5, -0.65); c.stroke();
  if (AH.style !== 'ngua') animeClips(c, y, 1);
  else { c.fillStyle = '#ff8fb1'; c.beginPath(); c.ellipse(8, y - 13, 2.5, 1.4, 0.5, 0, Math.PI * 2); c.fill(); }
}

// màu chính của từng bộ, dùng cho áo bay ra khi bỏ lớp
const COSTUME_COLORS = ['#efece0', '#222', '#fafafa', '#ec5c9b', '#e01e37', '#d4a017', '#43a047', '#1e4fd8', '#f6b8c8', '#d84315', '#64b5f6', '#8d5a3b'];
function drawCloth(c, x, y, s, rot, color) {
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(s / 20, s / 20);
  c.fillStyle = color; c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 1;
  c.beginPath();
  c.moveTo(-4, -10); c.quadraticCurveTo(0, -7, 4, -10); c.lineTo(12, -6); c.lineTo(9, 0); c.lineTo(6, -2);
  c.lineTo(7, 10); c.quadraticCurveTo(0, 12, -7, 10); c.lineTo(-6, -2); c.lineTo(-9, 0); c.lineTo(-12, -6); c.closePath();
  c.fill(); c.stroke();
  c.strokeStyle = 'rgba(0,0,0,.2)'; c.beginPath(); c.moveTo(-3, -2); c.quadraticCurveTo(0, 3, 3, -1); c.moveTo(-4, 5); c.lineTo(2, 7); c.stroke();
  c.restore();
}
