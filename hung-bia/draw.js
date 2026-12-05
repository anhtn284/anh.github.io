// Vẽ nhân vật, trang phục cosplay, chai bia, két bia và phông nền
// Toạ độ nhân vật: gốc (0,0) ở giữa bàn chân, trục y hướng lên là số âm, cao ~106 đơn vị.

const BASE_SKIN = '#f0c08a';
let SKIN = BASE_SKIN, SKIN_DARK = '#d79f68';
const HAIR_DOT = '#2b1a0e';

const BODIES = {
  bia: { sw: 14, ww: 19, hw: 13, lw: 6, aw: 5, hair: '#1d140c', label: 'Bụng bia' },
  que: { sw: 10, ww: 8, hw: 8, lw: 3.4, aw: 3.2, hair: '#1d140c', label: 'Gầy que' },
  cu:  { sw: 12, ww: 13, hw: 11, lw: 4.4, aw: 4, hair: '#cfcfcf', old: true, label: 'Ông cụ' },
};

function torsoPath(c, B) {
  c.beginPath();
  c.moveTo(-B.sw, -75);
  c.bezierCurveTo(-B.sw - 2, -66, -B.ww, -63, -B.ww, -55);
  c.bezierCurveTo(-B.ww, -48, -B.hw - 1, -46, -B.hw, -42);
  c.lineTo(B.hw, -42);
  c.bezierCurveTo(B.hw + 1, -46, B.ww, -48, B.ww, -55);
  c.bezierCurveTo(B.ww, -63, B.sw + 2, -66, B.sw, -75);
  c.quadraticCurveTo(0, -79, -B.sw, -75);
  c.closePath();
}
function torsoBand(c, B, color, y0, y1) {
  c.save(); torsoPath(c, B); c.clip();
  c.fillStyle = color; c.fillRect(-40, y0, 80, y1 - y0);
  c.restore();
}
function legX(B) { return Math.max(B.hw * 0.5, B.lw * 0.8); }

function legHair(c, x, y0, y1, w) {
  c.strokeStyle = HAIR_DOT; c.lineWidth = 0.5; c.lineCap = 'round';
  let k = 0;
  for (let y = y0; y < y1; y += 2.2) {
    const off = ((k * 37) % 7) / 7 - 0.5; k++;
    const xx = x + off * w * 0.8;
    c.beginPath(); c.moveTo(xx, y); c.lineTo(xx + (k % 2 ? 1 : -1) * 1.3, y - 1.2); c.stroke();
  }
}
function hairTuft(c, x, y, n = 6, len = 3, dir = 1) {
  c.strokeStyle = HAIR_DOT; c.lineWidth = 0.6; c.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (i / (n - 1) - 0.5) * 2.2;
    c.beginPath(); c.moveTo(x, y);
    c.quadraticCurveTo(x + Math.cos(a) * len * 0.6 + dir, y + Math.sin(a) * len * 0.6, x + Math.cos(a) * len, y + Math.sin(a) * len);
    c.stroke();
  }
}

// profile chân: [y, nửa bề rộng (theo lw), lệch ra ngoài]
const LEG_PROFILE = [[-46, 0.56, 0], [-36, 0.5, 0], [-27, 0.4, 0], [-24, 0.43, 0], [-21, 0.4, 0], [-16, 0.62, 0.12], [-11, 0.5, 0.08], [-6, 0.32, 0], [-2, 0.33, 0]];
function legPath(c, x, w, s, yTop = -46) {
  const pts = LEG_PROFILE.filter(p => p[0] >= yTop);
  c.beginPath();
  pts.forEach(([y, hw, o], i) => { const xx = x - hw * w + s * o * w; i ? c.lineTo(xx, y) : c.moveTo(xx, y); });
  for (let i = pts.length - 1; i >= 0; i--) { const [y, hw, o] = pts[i]; c.lineTo(x + hw * w + s * o * w, y); }
  c.closePath();
}
function drawOneLeg(c, B, x, s, yTop = -46) {
  const w = B.lw * 1.25;
  c.fillStyle = SKIN; c.strokeStyle = SKIN_DARK; c.lineWidth = 0.5; c.lineJoin = 'round';
  legPath(c, x, w, s, yTop); c.fill(); c.stroke();
  // đầu gối gồ
  if (yTop < -26) { c.beginPath(); c.arc(x, -24, w * 0.28, Math.PI * 0.15, Math.PI * 0.85); c.stroke(); c.beginPath(); c.arc(x, -25.5, w * 0.22, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); }
  // lông chân xoăn, dày
  c.save(); legPath(c, x, w + 1.2, s, yTop); c.clip();
  c.strokeStyle = HAIR_DOT; c.lineWidth = 0.45; c.lineCap = 'round';
  let k = 0;
  for (let y = Math.max(yTop, -44) + 1; y < -5; y += 1.5) {
    for (let j = -1; j <= 1; j++) {
      k++; const xx = x + j * w * 0.3 + (((k * 37) % 9) / 9 - 0.5) * w * 0.25, d = k % 2 ? 1 : -1;
      c.beginPath(); c.moveTo(xx, y); c.quadraticCurveTo(xx + d * 1.2, y - 0.6, xx + d * 0.4, y - 1.6); c.stroke();
    }
  }
  c.restore();
}
function drawLegs(c, B) {
  const lx = legX(B);
  for (const s of [-1, 1]) drawOneLeg(c, B, s * lx, s);
}
function legHair(c, x, y0, y1, w) { // lông lặt vặt cho chỗ khác
  c.strokeStyle = HAIR_DOT; c.lineWidth = 0.5; c.lineCap = 'round';
  let k = 0;
  for (let y = y0; y < y1; y += 2.2) {
    const off = ((k * 37) % 7) / 7 - 0.5; k++;
    const xx = x + off * w * 0.8;
    c.beginPath(); c.moveTo(xx, y); c.lineTo(xx + (k % 2 ? 1 : -1) * 1.3, y - 1.2); c.stroke();
  }
}
// bàn chân to bè; với giày cao gót thì ngón chân thò ra ngoài
function feet(c, B, color, heel = false) {
  const lx = legX(B), fw = B.lw * 0.7 + 3.2;
  for (const s of [-1, 1]) {
    const x = s * lx + s * 2;
    if (heel) {
      c.fillStyle = SKIN; c.beginPath(); c.ellipse(x, -1.8, fw, 2.4, 0, 0, Math.PI * 2); c.fill();
      dots(c, '#e8a878', [[x + s * (fw - 1), -2.2], [x + s * (fw - 2.6), -2.6], [x + s * (fw - 4), -2.8]], 0.9);
      c.fillStyle = color; c.beginPath(); c.ellipse(x - s * 1.5, -1.5, fw * 0.6, 1.8, 0, 0, Math.PI * 2); c.fill();
      c.fillRect(x - s * (fw * 0.6 + 0.5) - 0.7, -1.5, 1.4, 3.5);
    } else {
      c.fillStyle = color; c.beginPath(); c.ellipse(x, -1.6, fw, 2.4, 0, 0, Math.PI * 2); c.fill();
    }
  }
}

function armPoints(B, pose, side) {
  const s = side;
  const S = [s * (B.sw - 1), -73];
  if (pose === 'up') return [S, [s * (B.sw + 9), -92], [s * 4, -101]];
  if (pose === 'hip' && side === 1) return [S, [B.ww + 8, -61], [B.ww - 1, -51]];
  return [S, [s * (B.ww + 2), -61], [s * (B.ww + 1), -47]];
}
function strokePoly(c, pts, w, color) {
  c.strokeStyle = color; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  c.stroke();
}
function partialPoly(pts, len) { // len: 0..2 (1 = hết đoạn trên, 2 = cả tay)
  const out = [pts[0]];
  if (len <= 0) return out;
  const seg = Math.min(len, 1);
  out.push([pts[0][0] + (pts[1][0] - pts[0][0]) * seg, pts[0][1] + (pts[1][1] - pts[0][1]) * seg]);
  if (len > 1) {
    const s2 = Math.min(len - 1, 1);
    out.push([pts[1][0] + (pts[2][0] - pts[1][0]) * s2, pts[1][1] + (pts[2][1] - pts[1][1]) * s2]);
  }
  return out;
}
function drawArms(c, B, cos) {
  const pose = cos.pose || 'down';
  for (const side of [-1, 1]) {
    const pts = armPoints(B, pose, side);
    strokePoly(c, pts, B.aw, SKIN);
    c.fillStyle = SKIN; c.beginPath(); c.arc(pts[2][0], pts[2][1], B.aw * 0.65, 0, Math.PI * 2); c.fill();
    if (cos.sleeve && cos.sleeve.len > 0) {
      strokePoly(c, partialPoly(pts, cos.sleeve.len), B.aw + 1.6, cos.sleeve.color);
      if (cos.sleeve.cuff) {
        const p = partialPoly(pts, cos.sleeve.len); const e = p[p.length - 1];
        c.fillStyle = cos.sleeve.cuff; c.beginPath(); c.arc(e[0], e[1], (B.aw + 1.6) / 2, 0, Math.PI * 2); c.fill();
      }
    }
    if (pose === 'up') hairTuft(c, side * (B.sw - 3), -70, 9, 3.6, side * 0.6); // lông nách
  }
}

// ---------- ĐẦU & MẶT ----------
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
    c.fillStyle = SKIN_DARK; c.fillRect(-4, HEAD_Y + 10, 8, 3);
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
function chestHair(c) { hairTuft(c, -3, -71, 5, 2.5); hairTuft(c, 3, -71, 5, 2.5); }

const COSTUMES = [
  { id: 'quemua', name: 'Ba lỗ quần đùi hoa', pose: 'down',
    body(c, B, f) {
      torsoBand(c, B, '#efece0', -80, -43);
      c.fillStyle = SKIN;
      c.beginPath(); c.ellipse(-B.sw, -70, 3, 5, 0, 0, Math.PI * 2); c.ellipse(B.sw, -70, 3, 5, 0, 0, Math.PI * 2); c.fill();
      if (f) { c.beginPath(); c.ellipse(0, -76, 5, 3.5, 0, 0, Math.PI * 2); c.fill(); chestHair(c); }
      dots(c, SKIN, [[-5, -60], [6, -52], [2, -66]], 1.4); // lỗ thủng
      c.fillStyle = 'rgba(200,160,40,.35)'; c.beginPath(); c.ellipse(-2, -50, 5, 3, 0.3, 0, Math.PI * 2); c.fill();
      const lx = legX(B);
      c.fillStyle = '#c62828';
      c.fillRect(-B.hw - 0.5, -47, B.hw * 2 + 1, 6);
      for (const s of [-1, 1]) c.fillRect(s * lx - B.lw * 0.8, -44, B.lw * 1.6, 13);
      dots(c, '#fff', [[-B.hw + 2, -44], [-lx, -36], [lx, -40], [2, -45], [lx + 1, -33]], 1.2);
      dots(c, '#ffd23f', [[-B.hw + 2, -44], [-lx, -36], [lx, -40], [2, -45], [lx + 1, -33]], 0.5);
      feet(c, B, '#3b7dd8');
    } },
  { id: 'maid', name: 'Người hầu', pose: 'down', sleeve: { color: '#222', len: 0.45, cuff: '#fff' },
    body(c, B, f) {
      torsoBand(c, B, '#222', -80, -43);
      c.fillStyle = '#222';
      c.beginPath(); c.moveTo(-B.hw - 1, -47); c.lineTo(-B.hw - 8, -34); c.lineTo(B.hw + 8, -34); c.lineTo(B.hw + 1, -47); c.fill();
      c.fillStyle = '#fff';
      for (let x = -B.hw - 8; x < B.hw + 8; x += 3) { c.beginPath(); c.arc(x + 1.5, -34, 1.6, 0, Math.PI); c.fill(); }
      if (f) {
        c.beginPath(); c.roundRect(-B.ww * 0.55, -58, B.ww * 1.1, 22, 2); c.fill();
        c.beginPath(); c.moveTo(-4, -78); c.lineTo(0, -74); c.lineTo(4, -78); c.lineTo(5, -75); c.lineTo(0, -71); c.lineTo(-5, -75); c.fill();
      } else {
        c.beginPath(); c.ellipse(-6, -50, 6, 3.5, -0.3, 0, Math.PI * 2); c.ellipse(6, -50, 6, 3.5, 0.3, 0, Math.PI * 2); c.fill();
        c.fillRect(-3, -40, 2, 9); c.fillRect(1, -40, 2, 9);
      }
      const lx = legX(B);
      c.fillStyle = '#fff'; for (const s of [-1, 1]) c.fillRect(s * lx - B.lw / 2, -7, B.lw, 4);
      feet(c, B, '#111');
    },
    hat(c) {
      c.fillStyle = '#fff';
      for (let a = -2.5; a <= -0.6; a += 0.38) { c.beginPath(); c.arc(Math.cos(a) * 13, HEAD_Y + Math.sin(a) * 13, 2.4, 0, Math.PI * 2); c.fill(); }
    } },
  { id: 'nurse', name: 'Y tá cũn cỡn', pose: 'hip', sleeve: { color: '#fafafa', len: 0.35, cuff: '#ff7eb3' },
    body(c, B, f) {
      torsoBand(c, B, '#fafafa', -80, -43);
      c.fillStyle = '#fafafa';
      c.beginPath(); c.moveTo(-B.hw - 1, -47); c.lineTo(-B.hw - 4, -37); c.lineTo(B.hw + 4, -37); c.lineTo(B.hw + 1, -47); c.fill();
      c.fillStyle = '#ff7eb3'; c.fillRect(-B.hw - 4, -38, B.hw * 2 + 8, 1.5); c.fillRect(-B.ww, -48, B.ww * 2, 2);
      if (f) {
        c.fillStyle = '#e53935'; c.fillRect(-8, -68, 6, 2); c.fillRect(-6, -70, 2, 6);
        dots(c, '#ff7eb3', [[0, -62], [0, -56], [0, -51]], 0.9);
      }
      feet(c, B, '#fff', true);
    },
    hat(c) {
      c.fillStyle = '#fff';
      c.beginPath(); c.moveTo(-9, HEAD_Y - 10); c.lineTo(-7, HEAD_Y - 18); c.lineTo(7, HEAD_Y - 18); c.lineTo(9, HEAD_Y - 10); c.closePath(); c.fill();
      c.fillStyle = '#e53935'; c.fillRect(-3, HEAD_Y - 15.5, 6, 2); c.fillRect(-1, HEAD_Y - 17.5, 2, 6);
    } },
  { id: 'aodai', name: 'Áo dài hở chân', pose: 'down', sleeve: { color: '#ec5c9b', len: 2 },
    body(c, B, f) {
      torsoBand(c, B, '#ec5c9b', -80, -43);
      c.fillStyle = '#ec5c9b';
      c.beginPath(); c.moveTo(-B.hw * 0.7, -46); c.lineTo(B.hw * 0.7, -46);
      c.quadraticCurveTo(B.hw + 6, -28, B.hw + 14, -12); c.lineTo(B.hw + 7, -9);
      c.quadraticCurveTo(B.hw - 2, -26, -B.hw * 0.3, -46); c.closePath(); c.fill();
      dots(c, '#ffe066', [[-6, -62], [5, -55], [-2, -50], [B.hw + 6, -20], [B.hw + 2, -30]], 1.3);
      c.fillStyle = '#c2185b'; c.fillRect(-4, -80, 8, 3);
      feet(c, B, '#8d5524');
    },
    hat(c) {
      c.fillStyle = '#e9d8a6';
      c.beginPath(); c.moveTo(-24, HEAD_Y - 6); c.lineTo(0, HEAD_Y - 27); c.lineTo(24, HEAD_Y - 6); c.closePath(); c.fill();
      c.strokeStyle = '#c9b27c'; c.lineWidth = 0.6;
      for (let i = 1; i < 4; i++) { const y = HEAD_Y - 6 - i * 5, w = 24 * (1 - i * 5 / 21); c.beginPath(); c.moveTo(-w, y); c.lineTo(w, y); c.stroke(); }
    } },
  { id: 'haiday', name: '2 dây hở nách', pose: 'up',
    body(c, B, f) {
      torsoBand(c, B, '#e01e37', -70, -45);
      c.strokeStyle = '#e01e37'; c.lineWidth = 0.9;
      c.beginPath(); c.moveTo(-B.sw * 0.55, -70); c.lineTo(-B.sw * 0.6, -77); c.moveTo(B.sw * 0.55, -70); c.lineTo(B.sw * 0.6, -77); c.stroke();
      if (f) chestHair(c);
      c.fillStyle = '#111'; c.beginPath(); c.moveTo(-B.hw - 1, -47); c.lineTo(-B.hw - 2, -37); c.lineTo(B.hw + 2, -37); c.lineTo(B.hw + 1, -47); c.fill();
      feet(c, B, '#e01e37', true);
    },
    hat(c) {
      dots(c, '#ff3d7f', [[-10, HEAD_Y - 9], [-13, HEAD_Y - 6], [-8, HEAD_Y - 5], [-12, HEAD_Y - 11]], 2.2);
      dots(c, '#ffd23f', [[-10.5, HEAD_Y - 8]], 1.2);
    } },
  { id: 'dahoi', name: 'Dạ hội xẻ tà', pose: 'hip',
    body(c, B, f) {
      torsoBand(c, B, '#d4a017', -71, -43);
      c.fillStyle = '#d4a017';
      c.beginPath(); c.moveTo(-B.hw - 1, -46); c.lineTo(-B.hw - 6, -2); c.lineTo(B.hw + 6, -2); c.lineTo(B.hw + 1, -46); c.fill();
      const lx = legX(B);
      c.save(); c.beginPath(); c.moveTo(lx - B.lw * 1.2, -2); c.lineTo(lx - 1, -36); c.lineTo(lx + B.lw * 1.4, -2); c.clip();
      drawOneLeg(c, B, lx, 1); c.restore();
      for (let i = 0; i < 26; i++) dots(c, 'rgba(255,255,255,.7)', [[((i * 53) % 30) - 15, -70 + ((i * 29) % 66)]], 0.5);
      if (f) chestHair(c);
      feet(c, B, '#f5c518', true);
    },
    after(c, B) {
      c.fillStyle = '#ff6fb0';
      for (let i = 0; i <= 14; i++) {
        const t = i / 14, x = -B.sw - 2 + t * (B.sw * 2 + 4), y = -74 + Math.sin(t * Math.PI) * 5;
        c.beginPath(); c.arc(x, y, 2.6, 0, Math.PI * 2); c.fill();
      }
      for (let i = 0; i < 8; i++) { c.beginPath(); c.arc(-B.sw - 3 - (i % 2), -72 + i * 3.5, 2.4, 0, Math.PI * 2); c.fill(); }
    },
    hat(c) {
      c.fillStyle = '#f5c518';
      c.beginPath(); c.moveTo(-8, HEAD_Y - 11); c.lineTo(-6, HEAD_Y - 17); c.lineTo(-3, HEAD_Y - 13); c.lineTo(0, HEAD_Y - 19);
      c.lineTo(3, HEAD_Y - 13); c.lineTo(6, HEAD_Y - 17); c.lineTo(8, HEAD_Y - 11); c.closePath(); c.fill();
      dots(c, '#e53935', [[0, HEAD_Y - 14]], 1.2);
    } },
  { id: 'dino', name: 'Khủng long bơm hơi', pose: 'down', sleeve: { color: '#43a047', len: 2 },
    behind(c, B) {
      c.fillStyle = '#43a047'; c.beginPath(); c.moveTo(B.hw, -30); c.quadraticCurveTo(B.hw + 18, -18, B.hw + 26, -6); c.lineTo(B.hw, -14); c.fill();
    },
    body(c, B, f) {
      const lx = legX(B);
      c.fillStyle = '#43a047';
      for (const s of [-1, 1]) { c.beginPath(); c.roundRect(s * lx - B.lw / 2 - 2, -30, B.lw + 4, 30, 3); c.fill(); }
      c.beginPath(); c.ellipse(0, -52, B.ww + 7, 30, 0, 0, Math.PI * 2); c.fill();
      if (f) { c.fillStyle = '#c5e1a5'; c.beginPath(); c.ellipse(0, -48, B.ww * 0.7 + 3, 20, 0, 0, Math.PI * 2); c.fill(); }
      else { c.fillStyle = '#2e7d32'; for (let y = -76; y < -26; y += 7) { c.beginPath(); c.moveTo(-3, y); c.lineTo(0, y - 5); c.lineTo(3, y); c.fill(); } }
      c.fillStyle = '#fff'; for (const s of [-1, 1]) for (let k = -1; k <= 1; k++) { c.beginPath(); c.moveTo(s * lx + k * 2 - 1, 0); c.lineTo(s * lx + k * 2, -2.5); c.lineTo(s * lx + k * 2 + 1, 0); c.fill(); }
    },
    hat(c, B, f) {
      c.strokeStyle = '#43a047'; c.lineWidth = 5;
      c.beginPath(); c.arc(0, HEAD_Y, HEAD_R + 2, 0, Math.PI * 2); c.stroke();
      if (!f) { c.fillStyle = '#43a047'; c.beginPath(); c.arc(0, HEAD_Y, HEAD_R + 2, 0, Math.PI * 2); c.fill(); }
      c.fillStyle = '#2e7d32';
      for (let a = -2.6; a <= -0.5; a += 0.42) { const x = Math.cos(a) * 16, y = HEAD_Y + Math.sin(a) * 16; c.beginPath(); c.moveTo(x - 2.5, y + 1); c.lineTo(x + Math.cos(a) * 5, y + Math.sin(a) * 5); c.lineTo(x + 2.5, y + 1); c.fill(); }
      if (f) { c.fillStyle = '#fff'; for (let x = -10; x <= 10; x += 4) { c.beginPath(); c.moveTo(x - 1.6, HEAD_Y - 13); c.lineTo(x, HEAD_Y - 9.5); c.lineTo(x + 1.6, HEAD_Y - 13); c.fill(); } }
    } },
  { id: 'hero', name: 'Siêu nhân sịp đỏ', pose: 'hip', sleeve: { color: '#1e4fd8', len: 2 },
    behind(c, B, f) { if (f) heroCape(c, B); },
    body(c, B, f) {
      const lx = legX(B);
      c.fillStyle = '#1e4fd8';
      for (const s of [-1, 1]) { c.beginPath(); c.roundRect(s * lx - B.lw / 2 - 0.5, -46, B.lw + 1, 44, B.lw / 2); c.fill(); }
      torsoBand(c, B, '#1e4fd8', -80, -42);
      c.fillStyle = '#e53935';
      c.beginPath(); c.moveTo(-B.hw - 1, -47); c.lineTo(B.hw + 1, -47); c.lineTo(B.hw - 1, -40); c.lineTo(3, -36); c.lineTo(-3, -36); c.lineTo(-B.hw + 1, -40); c.fill();
      for (const s of [-1, 1]) c.fillRect(s * lx - B.lw / 2 - 1, -14, B.lw + 2, 12);
      c.fillStyle = '#ffd23f'; c.fillRect(-B.hw - 1, -49, B.hw * 2 + 2, 2.5);
      if (f) {
        c.beginPath(); c.arc(0, -64, 6, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#e53935'; c.font = 'bold 9px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('B', 0, -63.5);
      }
      feet(c, B, '#e53935');
    },
    after(c, B, f) { if (!f) heroCape(c, B); } },
];
function heroCape(c, B) {
  c.fillStyle = '#c62828';
  c.beginPath(); c.moveTo(-B.sw, -76); c.lineTo(B.sw, -76); c.quadraticCurveTo(B.sw + 12, -40, B.sw + 10, -4);
  c.quadraticCurveTo(0, -8, -B.sw - 10, -4); c.quadraticCurveTo(-B.sw - 12, -40, -B.sw, -76); c.fill();
}

function drawCharacter(c, cx, footY, height, o) {
  const B = BODIES[o.body] || BODIES.bia, cos = COSTUMES[o.costume] || COSTUMES[0], f = o.front;
  const s = height / 106;
  SKIN = (o.av && o.av.skin) || BASE_SKIN; SKIN_DARK = shade(SKIN, -0.12);
  c.save(); c.translate(cx, footY); c.scale(s * (o.sx ?? 1), s);
  if (o.bob) c.translate(0, o.bob);
  c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(0, 0, 22, 3, 0, 0, Math.PI * 2); c.fill();
  cos.behind?.(c, B, f);
  drawLegs(c, B);
  c.fillStyle = SKIN; torsoPath(c, B); c.fill();
  if (f && B === BODIES.bia) { c.strokeStyle = SKIN_DARK; c.lineWidth = 0.8; c.beginPath(); c.arc(0, -50, 1.2, 0, Math.PI * 2); c.stroke(); }
  cos.body(c, B, f);
  drawArms(c, B, cos);
  if (B.old) { c.strokeStyle = '#6d4c2f'; c.lineWidth = 1.8; const h = armPoints(B, cos.pose, -1)[2]; c.beginPath(); c.moveTo(h[0], h[1]); c.lineTo(h[0] - 2, 0); c.stroke(); }
  cos.after?.(c, B, f);
  drawHead(c, B, f, o.face, o.acc, o.av);
  cos.hat?.(c, B, f);
  c.restore();
  SKIN = BASE_SKIN; SKIN_DARK = shade(SKIN, -0.12);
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
function caricature(src) {
  const S = src.width, sctx = src.getContext('2d');
  const inp = sctx.getImageData(0, 0, S, S).data;
  const warped = new Uint8ClampedArray(inp.length);
  const cx = S / 2, cy = S * 0.52, R = S * 0.5;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy), r = d / R;
    let sx = x, sy = y;
    if (r < 1 && d > 0) { const nr = Math.pow(r, 1.45) * R; sx = cx + dx / d * nr; sy = cy + dy / d * nr; }
    const si = (Math.min(S - 1, Math.max(0, Math.round(sy))) * S + Math.min(S - 1, Math.max(0, Math.round(sx)))) * 4, di = (y * S + x) * 4;
    warped[di] = inp[si]; warped[di + 1] = inp[si + 1]; warped[di + 2] = inp[si + 2]; warped[di + 3] = 255;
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
