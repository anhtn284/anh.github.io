/* Đồ họa SVG phong cách chibi anime: Mi, trang phục, cảnh nền, mèo Mochi. */
'use strict';
const Art = (() => {
  const O = '#6b4257';               // màu nét viền
  const SKIN = '#ffe6d8', SKIN_SH = '#f7c8b4';

  const P = (d, fill, ex = '') => `<path d="${d}" fill="${fill}" stroke="${O}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" ${ex}/>`;
  const F = (d, fill, ex = '') => `<path d="${d}" fill="${fill}" ${ex}/>`;   // không viền
  const C = (x, y, r, fill, ex = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${O}" stroke-width="3" ${ex}/>`;
  const Cf = (x, y, r, fill, ex = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${ex}/>`;
  const E = (x, y, rx, ry, fill, ex = '') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" stroke="${O}" stroke-width="3" ${ex}/>`;
  const L = (d, col, w, ex = '') => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${ex}/>`;
  // chi (tay/chân/ống tay áo) có viền: vẽ nét đậm màu viền rồi phủ nét màu
  const limb = (x1, y1, x2, y2, w, fill) =>
    `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${O}" stroke-width="${w + 6}" stroke-linecap="round"/>` +
    `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${fill}" stroke-width="${w}" stroke-linecap="round"/>`;
  // đối xứng qua trục giữa x = 150
  const M = s => `<g transform="matrix(-1 0 0 1 300 0)">${s}</g>`;
  const sym = s => s + M(s);
  const star = (x, y, r, fill, ex = '') => {
    let d = '';
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r;
      d += (i ? 'L' : 'M') + (x + Math.cos(a) * rr).toFixed(1) + ',' + (y + Math.sin(a) * rr).toFixed(1);
    }
    return `<path d="${d}Z" fill="${fill}" stroke="${O}" stroke-width="2.5" stroke-linejoin="round" ${ex}/>`;
  };
  const twinkle = (x, y, s, col = '#fff') =>
    F(`M${x},${y - s} Q${x + s * .18},${y - s * .18} ${x + s},${y} Q${x + s * .18},${y + s * .18} ${x},${y + s} Q${x - s * .18},${y + s * .18} ${x - s},${y} Q${x - s * .18},${y - s * .18} ${x},${y - s}Z`, col);
  const heart = (x, y, s, fill, ex = '') =>
    P(`M${x},${y + s * .9} C${x - s * 1.4},${y} ${x - s * .9},${y - s} ${x},${y - s * .35} C${x + s * .9},${y - s} ${x + s * 1.4},${y} ${x},${y + s * .9}Z`, fill, ex);

  /* ---------------- MÀU TÓC ---------------- */
  const HAIR_COLORS = {
    pink:   { b: '#ff9ec7', s: '#e874a8', l: '#ffd3e6', name: 'hồng' },
    brown:  { b: '#a8714f', s: '#7d4f35', l: '#d6a684', name: 'nâu' },
    gold:   { b: '#ffd66b', s: '#e8a93c', l: '#fff0b8', name: 'vàng' },
    purple: { b: '#b79cff', s: '#8b6fe0', l: '#e2d7ff', name: 'tím' },
    mint:   { b: '#7fdcd0', s: '#45b3a6', l: '#c9f5ef', name: 'xanh' },
    black:  { b: '#4a3a5c', s: '#2d2238', l: '#8c79a6', name: 'đen' },
  };

  /* ---------------- TÓC ---------------- */
  const BANGS = 'M66,172 C56,86 104,50 150,50 C196,50 244,86 234,172 L224,146 L216,176 L203,124 L190,160 L174,114 L160,150 L150,112 L136,152 L122,118 L108,164 L96,132 L82,180 Z';
  const hairCap = h => P('M60,170 C50,70 110,44 150,44 C190,44 250,70 240,170 C240,198 224,212 196,220 L104,220 C76,212 60,198 60,170 Z', h.b);
  const HAIR = {
    twin: {
      name: 'Tóc hai bím',
      back: h => sym(P('M84,104 C22,128 14,250 34,344 C40,372 64,370 62,344 C54,276 62,196 102,140 Z', h.b) +
                     L('M52,180 C40,240 42,300 50,340', h.s, 4)) + hairCap(h),
      front: h => sym(C(88, 110, 13, '#ff6f9f') + C(80, 98, 9, '#ff6f9f')),
    },
    long: {
      name: 'Tóc dài',
      back: h => P('M58,140 C42,250 48,340 66,420 Q108,402 150,414 Q192,402 234,420 C252,340 258,250 242,140 Z', h.b) +
                 sym(L('M70,240 C66,300 72,360 82,400', h.s, 4)) + hairCap(h),
      front: h => sym(P('M72,140 C62,200 66,250 80,292 L96,276 C88,236 88,190 94,150 Z', h.b)),
    },
    bob: {
      name: 'Tóc ngắn',
      back: h => P('M58,140 C48,210 54,250 70,272 Q150,284 230,272 C246,250 252,210 242,140 Z', h.b) + hairCap(h),
      front: h => sym(P('M70,140 C60,196 66,236 78,262 L98,248 C90,214 90,180 94,150 Z', h.b)),
    },
    buns: {
      name: 'Tóc búi',
      back: h => sym(C(82, 82, 38, h.b) + L('M64,70 Q82,58 100,70', h.s, 4)) +
                 P('M60,140 C52,200 56,236 70,256 Q150,268 230,256 C244,236 248,200 240,140 Z', h.b) + hairCap(h),
      front: h => sym(P('M112,66 Q94,92 104,108', 'none') + L('M100,62 Q112,50 120,58', '#ff6f9f', 7)),
    },
  };
  function hairFront(style, color) {
    const h = HAIR_COLORS[color] || HAIR_COLORS.pink, st = HAIR[style] || HAIR.twin;
    return P(BANGS, h.b) +
      L('M98,98 Q150,66 202,98', h.l, 7, 'opacity=".85" stroke-dasharray="20 9"') +   // vòng bóng tóc kiểu anime
      L('M150,58 L148,104 M120,70 L112,120 M180,70 L188,120', h.s, 3, 'opacity=".55"') +
      st.front(h);
  }
  const hairBack = (style, color) => (HAIR[style] || HAIR.twin).back(HAIR_COLORS[color] || HAIR_COLORS.pink);

  /* ---------------- MẶT ---------------- */
  function eye(cx, cy, flip) {
    const f = flip ? -1 : 1;
    return `<g class="eye">` +
      E(cx, cy + 2, 15, 19, 'url(#gIris)', 'stroke-width="2.5"') +
      E(cx, cy + 5, 7, 9, '#3a1f45', 'stroke="none"') +
      Cf(cx - 5 * f, cy - 5, 5.5, '#fff') + Cf(cx + 5 * f, cy + 9, 2.6, '#fff') +
      L(`M${cx - 18 * f},${cy - 10} Q${cx},${cy - 26} ${cx + 18 * f},${cy - 12}`, O, 5) +
      L(`M${cx - 17 * f},${cy - 11} L${cx - 25 * f},${cy - 17}`, O, 4) +
      `</g>`;
  }
  function face(mood) {
    let mouth;
    if (mood === 'happy') mouth = P('M136,204 Q150,226 164,204 Z', '#f26b8a') + F('M142,214 Q150,222 158,214 Q150,210 142,214Z', '#ffb3c4');
    else if (mood === 'sleepy') mouth = E(150, 210, 7, 9, '#f26b8a');
    else mouth = L('M140,206 Q150,215 160,206', O, 3);
    const eyes = mood === 'sleepy'
      ? L('M100,172 Q118,182 136,172', O, 5) + L('M164,172 Q182,182 200,172', O, 5)
      : eye(118, 168, false) + eye(182, 168, true);
    return P('M70,150 C70,96 108,76 150,76 C192,76 230,96 230,150 C230,200 196,234 150,234 C104,234 70,200 70,150 Z', SKIN) +
      F('M80,190 C90,214 116,228 150,230 C120,222 96,210 80,190Z', SKIN_SH, 'opacity=".5"') +
      eyes +
      L('M104,136 Q116,130 128,135', O, 3) + L('M172,135 Q184,130 196,136', O, 3) +
      `<ellipse cx="100" cy="198" rx="14" ry="7" fill="#ff8fb0" opacity=".55"/><ellipse cx="200" cy="198" rx="14" ry="7" fill="#ff8fb0" opacity=".55"/>` +
      L('M92,196 l5,-5 M100,197 l5,-5', '#fff', 2, 'opacity=".8"') + L('M192,196 l5,-5 M200,197 l5,-5', '#fff', 2, 'opacity=".8"') +
      F('M148,192 Q150,195 152,192', 'none', `stroke="${O}" stroke-width="2"`) +
      mouth;
  }

  /* ---------------- THÂN ---------------- */
  function body() {
    return sym(
      limb(139, 392, 137, 530, 22, SKIN) + E(132, 541, 13, 8, SKIN) +
      limb(121, 266, 97, 364, 18, SKIN) + C(96, 372, 11, SKIN)
    ) +
      P('M141,206 L141,262 L159,262 L159,206 Z', SKIN) +
      P('M122,250 Q150,244 178,250 L176,340 L170,398 Q150,406 130,398 L124,340 Z', SKIN) +
      F('M141,236 Q150,246 159,236 L159,226 L141,226Z', SKIN_SH);
  }
  const hand = () => sym(C(96, 372, 11, SKIN));

  /* ---------------- TRANG PHỤC: helper ---------------- */
  const puff = c => sym(P('M126,250 C104,248 96,266 100,288 Q114,296 130,286 Z', c) + L('M106,284 Q114,288 124,284', '#fff', 2, 'opacity=".6"'));
  const sleeve = (c, cuff) => sym(limb(121, 266, 99, 356, 26, c) + (cuff ? E(99, 358, 16, 8, cuff) : ''));
  const bodice = (c, ex = '') => P('M121,248 Q150,262 179,248 L178,334 Q150,342 122,334 Z', c, ex);
  const skirt = (c, hem, hw, ex = '') => P(`M122,326 Q150,336 178,326 L${150 + hw},${hem} Q150,${hem + 14} ${150 - hw},${hem} Z`, c, ex);
  const pants = (c, y2) => sym(limb(139, 380, 137.5, y2, 28, c));
  const dots = (pts, col, r = 4) => pts.map(p => Cf(p[0], p[1], r, col)).join('');

  /* ---------------- VÁY / ĐỒ ---------------- */
  const DRESS = {
    basic: () => puff('#c9b6ff') + bodice('#c9b6ff') + skirt('#c9b6ff', 420, 46) +
      P('M136,252 Q150,268 164,252', '#fff') + dots([[132, 380], [166, 370], [150, 400], [118, 405], [182, 404]], '#fff'),
    swim: () => sym(L('M132,262 L128,244', '#ff7a7a', 6)) +
      P('M124,262 Q150,272 176,262 L178,336 L170,388 Q150,398 130,388 L122,336 Z', '#ff7a7a') +
      P('M116,346 Q150,356 184,346 L196,384 Q186,392 176,386 Q164,396 150,388 Q136,396 124,386 Q114,392 104,384 Z', '#ffa1a1') +
      dots([[138, 290], [162, 300], [146, 320], [166, 330], [134, 330]], '#fff', 4.5) +
      dots([[118, 370], [150, 372], [180, 370]], '#fff', 3.5),
    rain: () => sleeve('#ffd447', '#f2b705') +
      P('M118,246 Q150,258 182,246 L200,452 Q150,466 100,452 Z', '#ffd447') +
      P('M126,244 L150,300 L174,244 Q150,256 126,244Z', '#f2b705') +
      L('M150,300 L150,458', O, 3) + dots([[160, 330], [160, 370], [160, 410]], '#4fa3e3', 5) +
      L('M110,440 Q150,450 190,440', '#f2b705', 4),
    winter: () => sleeve('#ff9ec4', '#fff') +
      P('M116,250 Q150,262 184,250 L202,446 Q150,462 98,446 Z', '#ff9ec4') +
      L('M110,320 Q150,332 190,320 M106,380 Q150,394 194,380', '#e86a9c', 3) +
      P('M98,440 Q150,458 202,440 L204,456 Q150,476 96,456 Z', '#fff') +
      P('M118,248 Q150,276 182,248 Q190,236 176,236 Q150,252 124,236 Q110,236 118,248Z', '#fff') +
      C(150, 300, 6, '#fff') + C(150, 340, 6, '#fff'),
    gown: () => sym(P('M124,262 C100,258 92,276 98,294 Q114,300 130,290 Z', '#bfe3ff')) +
      bodice('#8ec9ff') +
      P('M122,326 Q150,338 178,326 C210,380 236,460 246,536 Q150,560 54,536 C64,460 90,380 122,326 Z', '#bfe3ff') +
      P('M122,326 Q150,338 178,326 C196,380 210,440 214,500 Q182,512 150,500 Q118,512 86,500 C90,440 104,380 122,326Z', '#8ec9ff') +
      L('M150,336 L150,500 M120,350 L100,498 M180,350 L200,498', '#6aa8e6', 2) +
      twinkle(110, 420, 9) + twinkle(190, 440, 9) + twinkle(150, 470, 7) + twinkle(80, 520, 8) + twinkle(222, 516, 8) +
      C(150, 262, 7, '#fff7a8'),
    pajama: () => pants('#9fc8ff', 512) + sleeve('#9fc8ff', '#fff') +
      P('M120,248 Q150,262 180,248 L184,380 Q150,392 116,380 Z', '#9fc8ff') +
      P('M136,250 L150,272 L164,250', '#fff') + dots([[150, 300], [150, 330], [150, 360]], '#fff', 4) +
      star(130, 300, 8, '#fff59a') + star(172, 340, 8, '#fff59a') + star(126, 360, 6, '#fff59a') +
      star(128, 470, 7, '#fff59a') + star(170, 440, 7, '#fff59a'),
    sport: () => sym(limb(139, 384, 138.5, 412, 30, '#355fa8')) +
      P('M118,384 Q150,392 182,384 L184,404 L118,404Z', '#355fa8') +
      sym(P('M124,250 C104,250 96,264 98,290 L124,292 Z', '#ff6262')) +
      P('M120,248 Q150,258 180,248 L182,388 Q150,396 118,388 Z', '#ff6262') +
      P('M136,250 Q150,264 164,250', '#fff') +
      `<text x="150" y="350" text-anchor="middle" font-family="Arial Black,Arial" font-weight="900" font-size="42" fill="#fff" stroke="${O}" stroke-width="2">5</text>` +
      sym(L('M106,290 L124,290', '#fff', 4)),
    school: () => puff('#fff') +
      skirt('#2f4a8a', 422, 46) + L('M136,334 L126,428 M150,336 L150,430 M164,334 L174,428', '#1d3266', 3) +
      bodice('#fff') +
      P('M118,248 L150,292 L182,248 L172,282 L150,300 L128,282 Z', '#2f4a8a') + L('M126,262 L150,292 L174,262', '#fff', 2) +
      P('M150,296 L128,284 L130,306 Z', '#e8424f') + P('M150,296 L172,284 L170,306 Z', '#e8424f') +
      P('M150,296 L140,330 L148,326Z M150,296 L160,330 L152,326Z', '#e8424f') + C(150, 296, 5, '#e8424f'),
    party: () => puff('#ffb3d1') + bodice('#ff8ab9') +
      P('M120,330 Q150,340 180,330 C204,350 214,380 214,404 Q198,418 182,406 Q166,422 150,408 Q134,422 118,406 Q102,418 86,404 C86,380 96,350 120,330Z', '#ffc4dc') +
      P('M122,330 Q150,340 178,330 C196,350 202,372 200,390 Q186,400 172,390 Q160,402 150,392 Q140,402 128,390 Q114,400 100,390 C98,372 104,350 122,330Z', '#ff9cc6') +
      twinkle(120, 380, 7) + twinkle(176, 372, 7) + twinkle(150, 396, 5) + heart(150, 290, 10, '#ff5c95'),
    // đồ đặc biệt (mở khóa)
    mermaid: () => puff('#a5f0e3') + bodice('#5fd0c4') +
      P('M122,330 Q150,340 178,330 C186,400 176,460 170,500 C196,520 210,540 212,552 Q150,540 88,552 C90,540 104,520 130,500 C124,460 114,400 122,330Z', '#5fd0c4') +
      L('M128,380 Q150,392 172,380 M126,420 Q150,432 174,420 M130,460 Q150,472 170,460', '#3aa79c', 3) +
      P('M150,500 Q130,530 100,546 M150,500 Q170,530 200,546', 'none') +
      sym(P('M134,252 C128,266 136,280 150,282 C150,266 142,254 134,252Z', '#ffb8d9')) + C(150, 300, 6, '#fff'),
    magic: () => sym(P('M124,250 C96,246 88,270 96,292 Q114,298 130,286 Z', '#fff')) + bodice('#ff8fc8') +
      P('M120,330 Q150,340 180,330 C206,360 218,396 222,422 Q150,442 78,422 C82,396 94,360 120,330Z', '#fff') +
      P('M122,330 Q150,340 178,330 C194,356 200,380 202,400 Q150,416 98,400 C100,380 106,356 122,330Z', '#ff8fc8') +
      L('M100,398 Q150,414 200,398', '#ffd94a', 4) +
      P('M150,282 C120,262 108,292 126,300 C134,302 144,292 150,286 C156,292 166,302 174,300 C192,292 180,262 150,282Z', '#ff5c95') +
      star(150, 286, 11, '#ffe066') + twinkle(118, 370, 7) + twinkle(184, 364, 7),
    rainbow: () => puff('#fff') + bodice('#fff') +
      `<clipPath id="cpRain"><path d="M122,326 Q150,336 178,326 L204,430 Q150,444 96,430 Z"/></clipPath>` +
      `<g clip-path="url(#cpRain)">` + ['#ff6b6b', '#ffa64d', '#ffe066', '#7fdc6f', '#5cb8ff', '#a98bff'].map((c, i) =>
        `<rect x="80" y="${326 + i * 20}" width="140" height="21" fill="${c}"/>`).join('') + `</g>` +
      P('M122,326 Q150,336 178,326 L204,430 Q150,444 96,430 Z', 'none') +
      F('M130,262 Q150,270 170,262 L168,320 Q150,326 132,320Z', '#ffe6f1') + heart(150, 290, 9, '#ff6b6b'),
  };

  /* ---------------- GIÀY ---------------- */
  const SHOES = {
    sandal: () => sym(E(132, 543, 15, 8, '#c8834a') + L('M122,538 Q132,528 142,538', '#ff7a7a', 5) + C(132, 532, 4, '#ffd447')),
    rainboot: () => sym(P('M122,486 L144,486 L146,540 Q150,552 140,554 L116,554 Q112,544 122,538 Z', '#ff5b6e') +
      L('M127,494 L127,530', '#fff', 4, 'opacity=".7"') + L('M120,548 L144,548', O, 2)),
    snowboot: () => sym(P('M120,500 L146,500 L148,540 Q152,554 140,556 L114,556 Q108,544 120,538 Z', '#a8714f') +
      P('M116,490 Q132,480 150,490 L150,506 Q132,514 116,506 Z', '#fff')),
    glass: () => sym(P('M118,546 Q122,530 134,532 Q146,532 148,544 L146,552 L118,552 Z', 'url(#gGlass)', 'opacity=".95"') +
      L('M144,550 L146,562', '#9fd8ff', 4) + twinkle(126, 538, 5)),
    bunny: () => sym(E(132, 543, 18, 11, '#ffd3e6') + P('M122,536 C112,512 116,506 124,512 C128,518 128,528 128,534Z', '#ffd3e6') +
      P('M134,534 C134,510 140,506 144,514 C146,522 140,530 138,536Z', '#ffd3e6') + Cf(126, 544, 2.5, O) + Cf(138, 544, 2.5, O) + Cf(132, 549, 2, '#ff6f9f')),
    sneaker: () => sym(P('M116,544 Q116,528 132,528 Q144,528 148,540 L148,550 L116,550 Z', '#fff') +
      L('M118,550 L148,550', '#ff6f9f', 5) + L('M126,534 L138,532 M126,540 L140,538', '#ff6f9f', 3)),
    maryjane: () => sym(limb(137.5, 506, 137, 530, 22, '#fff') + P('M116,544 Q116,530 132,530 Q146,530 148,542 L148,550 L116,550 Z', '#e8424f') +
      L('M122,534 L144,534', O, 3) + Cf(140, 534, 3, '#ffd447')),
  };

  /* ---------------- MŨ / NƠ ---------------- */
  const HEAD = {
    sunhat: () => E(150, 84, 116, 26, '#f6d79a') + P('M98,84 C98,40 202,40 202,84 Q150,96 98,84Z', '#f6d79a') +
      P('M100,72 Q150,86 200,72 L201,84 Q150,96 99,84Z', '#ff7a7a') + C(196, 74, 9, '#fff'),
    rainhat: () => P('M66,108 C60,40 240,40 234,108 Q260,124 250,134 Q150,96 50,134 Q40,124 66,108Z', '#ffd447') +
      L('M90,70 Q150,40 210,70', '#f2b705', 4),
    beanie: () => P('M66,124 C58,46 242,46 234,124 Q150,104 66,124Z', '#7ec8f0') +
      P('M62,126 Q150,100 238,126 L240,144 Q150,120 60,144 Z', '#fff') +
      L('M100,70 L96,116 M128,56 L126,110 M172,56 L174,110 M200,70 L204,116', '#5aa8d6', 3) + C(150, 38, 18, '#fff'),
    tiara: () => P('M106,70 L118,30 L134,58 L150,18 L166,58 L182,30 L194,70 Q150,62 106,70Z', '#ffd94a') +
      C(150, 46, 7, '#ff5c95') + C(122, 52, 5, '#5cb8ff') + C(178, 52, 5, '#5cb8ff') + twinkle(150, 18, 8),
    nightcap: () => P('M70,118 C70,40 190,24 236,70 C262,96 272,140 268,178 L256,176 C252,130 230,96 220,92 C230,104 232,112 230,118 Q150,96 70,118Z', '#6f8ff0') +
      C(264, 186, 15, '#fff') + P('M66,120 Q150,96 234,120 L236,136 Q150,112 64,136Z', '#fff') +
      star(120, 80, 7, '#fff59a') + star(184, 64, 7, '#fff59a') + star(230, 110, 6, '#fff59a'),
    headband: () => L('M70,132 Q150,48 230,132', O, 22) + L('M70,132 Q150,48 230,132', '#ff6262', 16) + L('M96,104 Q150,62 204,104', '#fff', 4),
    ribbon: () => P('M196,72 C170,34 148,58 160,82 C170,98 186,84 196,78 C210,90 234,104 240,82 C250,52 222,40 196,72Z', '#e8424f') +
      C(196, 76, 9, '#ff6b78') + L('M186,90 L178,112 M206,90 L214,112', '#e8424f', 7),
    partyhat: () => P('M118,72 L162,-6 L196,64 Q160,84 118,72Z', '#5cc8ff') +
      L('M132,46 L178,42 M124,62 L190,56', '#ffe066', 6) + dots([[150, 22], [164, 36], [146, 56]], '#ff6b9e', 4) + C(162, -8, 11, '#ff6b9e'),
    // đặc biệt
    catears: () => sym(P('M76,96 L70,20 L128,64 Z', '#4a3a5c') + F('M82,82 L80,40 L114,66Z', '#ffb3d1')),
    unicorn: () => P('M138,64 L150,-6 L162,64 Q150,72 138,64Z', '#fff0a8') +
      L('M141,50 L159,44 M143,32 L157,28 M146,16 L154,14', '#f0b6ff', 4) +
      C(116, 70, 11, '#ffb3d1') + C(184, 70, 11, '#b7a4ff') + C(128, 56, 8, '#ffe066') + sym(P('M90,86 L82,40 L120,70Z', '#fff')),
    flowers: () => ['#ff8fc8', '#ffe066', '#9fe0ff', '#ff8fc8', '#b7a4ff', '#ffe066', '#9fe0ff'].map((c, i) => {
      const a = Math.PI * (1.12 + i * 0.127), x = 150 + Math.cos(a) * 92, y = 150 + Math.sin(a) * 90;
      return [0, 1, 2, 3, 4].map(k => C(x + Math.cos(k * 1.256) * 8, y + Math.sin(k * 1.256) * 8, 7, c)).join('') + C(x, y, 5, '#fff7a8');
    }).join(''),
  };

  /* ---------------- ĐỒ CẦM TAY (tay phải ở 204,372) ---------------- */
  const HAND = {
    bucket: () => L('M204,372 Q226,370 236,400', O, 3) + P('M196,396 L242,396 L236,440 L202,440 Z', '#5cb8ff') + E(219, 396, 23, 6, '#3d8fd6') +
      P('M234,384 L262,340 L270,346 L242,388Z', '#ffd447') + hand(),
    umbrella: () => L('M206,370 L250,232', O, 7) + L('M206,370 L250,232', '#7a5236', 4) + L('M206,370 Q198,388 210,390', O, 5) +
      P('M186,236 C190,170 312,176 318,242 Q302,232 290,244 Q276,230 262,244 Q248,230 234,244 Q220,230 208,244 Q198,232 186,236Z', '#ff8fc8') +
      L('M252,180 L234,244 M252,180 L262,244 M252,180 L290,244', '#e86a9c', 2) + C(252, 178, 4, '#ffd447') + hand(),
    cocoa: () => P('M192,352 L226,352 L222,394 L196,394 Z', '#fff') + P('M226,362 C240,362 240,384 224,384', 'none') +
      E(209, 352, 17, 5, '#8b5a3c') + F('M196,370 L222,370 L222,378 L196,378Z', '#ff8fc8') +
      L('M202,340 Q196,330 204,320 M214,340 Q208,326 216,316', '#fff', 3, 'opacity=".9"') + hand(),
    wand: () => L('M204,372 L246,300', O, 8) + L('M204,372 L246,300', '#fff', 4) + star(250, 292, 18, '#ffe066') + twinkle(278, 280, 7) + twinkle(240, 266, 5) + hand(),
    teddy: () => C(226, 390, 24, '#c9935f') + C(226, 352, 20, '#c9935f') + C(210, 336, 8, '#c9935f') + C(242, 336, 8, '#c9935f') +
      E(226, 360, 8, 6, '#f2d3b1') + Cf(219, 350, 2.5, O) + Cf(233, 350, 2.5, O) + Cf(226, 358, 2.5, O) +
      P('M214,370 L226,378 L238,370 L234,384 L226,378 L218,384Z', '#ff6f9f') + hand(),
    ball: () => C(228, 398, 24, '#fff') + P('M228,388 L238,395 L234,407 L222,407 L218,395Z', O) +
      L('M228,388 L228,375 M238,395 L250,390 M234,407 L242,418 M222,407 L214,418 M218,395 L206,390', O, 2.5) + hand(),
    book: () => P('M196,360 L240,352 L246,410 L202,418 Z', '#5cb8ff') + L('M200,362 L206,416', O, 3) +
      star(224, 384, 8, '#ffe066') + hand(),
    balloon: () => L('M204,372 Q226,320 246,262', '#888', 2) +
      P('M246,262 C206,244 200,196 214,180 C226,166 242,172 246,184 C250,172 266,166 278,180 C292,196 286,244 246,262Z', '#ff5c7a') +
      F('M224,190 Q230,184 236,190 Q228,196 224,206Z', '#fff', 'opacity=".7"') + hand(),
    kitten: () => E(228, 398, 24, 20, '#fff') + C(228, 362, 20, '#fff') +
      P('M212,350 L210,328 L224,344Z', '#fff') + P('M244,350 L246,328 L232,344Z', '#fff') +
      Cf(221, 362, 3, O) + Cf(235, 362, 3, O) + Cf(228, 370, 2, '#ff8fb0') +
      L('M208,368 L198,366 M248,368 L258,366', O, 1.5) + L('M250,404 Q268,392 262,378', O, 6) + L('M250,404 Q268,392 262,378', '#fff', 3) + hand(),
    starwand: () => L('M204,372 L238,296', O, 8) + L('M204,372 L238,296', '#ff8fc8', 4) +
      heart(240, 286, 16, '#ff5c95') + star(240, 286, 9, '#ffe066') +
      P('M232,302 Q222,318 230,330 M246,302 Q258,318 250,332', 'none') + L('M232,302 Q220,320 230,332 M246,302 Q260,318 250,334', '#9fe0ff', 4) + hand(),
    lollipop: () => L('M204,372 L222,300', O, 7) + L('M204,372 L222,300', '#fff', 4) +
      C(226, 280, 28, '#fff') +
      ['#ff6b6b', '#ffa64d', '#ffe066', '#7fdc6f', '#5cb8ff', '#a98bff'].map((c, i) =>
        `<path d="M226,280 m${(i * 4).toFixed(0)},0 a${4 + i * 4},${4 + i * 4} 0 1,1 -${(8 + i * 8)},0" fill="none" stroke="${c}" stroke-width="4"/>`).join('') + hand(),
  };

  /* ---------------- BÚP BÊ ---------------- */
  function doll(o, opts = {}) {
    const mood = opts.mood || 'smile';
    const dress = DRESS[o.dress] || DRESS.basic;
    const vb = opts.viewBox || '-30 -20 360 600';
    return `<svg viewBox="${vb}" xmlns="http://www.w3.org/2000/svg" class="dollsvg">` +
      `<ellipse cx="150" cy="560" rx="80" ry="12" fill="rgba(60,20,50,.18)"/>` +
      `<g class="dollbody">` +
      hairBack(o.hair, o.hairColor) + body() +
      (o.shoes && SHOES[o.shoes] ? SHOES[o.shoes]() : '') +
      dress() +
      (o.hand && HAND[o.hand] ? HAND[o.hand]() : '') +
      `<g class="head">` + face(mood) + hairFront(o.hair, o.hairColor) +
      (o.head && HEAD[o.head] ? HEAD[o.head]() : '') + `</g>` +
      `</g></svg>`;
  }

  // Hình thu nhỏ cho từng món
  const BOX = { dress: '50 236 200 330', shoes: '96 478 108 90', head: '30 -20 250 200', hand: '170 160 160 280' };
  const BOX_ITEM = { gown: '40 236 220 330', mermaid: '70 236 160 330', umbrella: '178 160 150 240', balloon: '190 160 110 220', nightcap: '50 10 230 200', partyhat: '90 -25 130 120', unicorn: '70 -20 160 120', tiara: '95 5 110 80', ribbon: '140 30 110 90', flowers: '40 50 220 110', bucket: '180 330 100 120', cocoa: '176 306 72 100', teddy: '188 320 80 100', ball: '192 362 74 74', book: '184 340 72 90', kitten: '186 318 90 110', wand: '194 256 104 124', starwand: '194 256 84 124', lollipop: '188 244 80 136' };
  function itemThumb(cat, id) {
    let inner;
    if (cat === 'dress') inner = DRESS[id]();
    else if (cat === 'shoes') inner = SHOES[id]();
    else if (cat === 'head') inner = HEAD[id]();
    else inner = HAND[id]().replace(hand(), '');
    return `<svg viewBox="${BOX_ITEM[id] || BOX[cat]}" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;
  }
  function hairThumb(style, color) {
    return `<svg viewBox="0 20 300 300" xmlns="http://www.w3.org/2000/svg">${hairBack(style, color)}` +
      P('M70,150 C70,96 108,76 150,76 C192,76 230,96 230,150 C230,200 196,234 150,234 C104,234 70,200 70,150 Z', SKIN) +
      eye(118, 168, false) + eye(182, 168, true) + L('M140,206 Q150,215 160,206', O, 3) +
      hairFront(style, color) + `</svg>`;
  }

  /* ---------------- MÈO MOCHI ---------------- */
  function mochi(mood = 'smile') {
    const eyes = mood === 'sleepy'
      ? L('M66,92 Q76,98 86,92 M114,92 Q124,98 134,92', O, 4)
      : E(76, 90, 9, 12, '#3a1f45', 'stroke="none"') + E(124, 90, 9, 12, '#3a1f45', 'stroke="none"') +
        Cf(72, 85, 4, '#fff') + Cf(120, 85, 4, '#fff') + Cf(79, 95, 2, '#fff') + Cf(127, 95, 2, '#fff');
    return `<svg viewBox="0 0 200 190" xmlns="http://www.w3.org/2000/svg">` +
      P('M30,70 L34,8 L82,40 Z', '#fff') + P('M170,70 L166,8 L118,40 Z', '#fff') +
      F('M40,56 L42,22 L70,42Z', '#ffb3d1') + F('M160,56 L158,22 L130,42Z', '#ffb3d1') +
      E(100, 100, 82, 70, '#fff') + eyes +
      `<ellipse cx="54" cy="114" rx="13" ry="7" fill="#ff8fb0" opacity=".55"/><ellipse cx="146" cy="114" rx="13" ry="7" fill="#ff8fb0" opacity=".55"/>` +
      F('M94,104 L106,104 L100,111Z', '#ff8fb0') +
      L('M100,111 Q92,122 84,116 M100,111 Q108,122 116,116', O, 3) +
      L('M40,104 L10,98 M40,112 L12,116 M160,104 L190,98 M160,112 L188,116', O, 2) +
      P('M126,34 C110,10 96,28 108,42 C100,58 130,58 128,44 C142,56 156,40 140,30 Z', '#ff6f9f') + C(124, 40, 6, '#ff9ec4') +
      `</svg>`;
  }

  /* ---------------- CẢNH NỀN ---------------- */
  const sky = (a, b) => `<defs><linearGradient id="sk${a.slice(1)}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="400" height="300" fill="url(#sk${a.slice(1)})"/>`;
  const cloud = (x, y, s, c = '#fff') => `<g fill="${c}"><circle cx="${x}" cy="${y}" r="${12 * s}"/><circle cx="${x + 14 * s}" cy="${y - 8 * s}" r="${15 * s}"/><circle cx="${x + 30 * s}" cy="${y}" r="${12 * s}"/><rect x="${x}" y="${y}" width="${30 * s}" height="${12 * s}"/></g>`;
  const SCENES = {
    room: { name: 'Phòng của Mi', svg: () => sky('#ffe4f0', '#ffd0e6') +
      Array.from({ length: 30 }, (_, i) => `<circle cx="${(i % 6) * 70 + 20 + (Math.floor(i / 6) % 2) * 35}" cy="${Math.floor(i / 6) * 40 + 20}" r="4" fill="#ffb8d6"/>`).join('') +
      `<rect x="270" y="40" width="90" height="100" rx="10" fill="#bfe8ff" stroke="#fff" stroke-width="8"/><line x1="315" y1="40" x2="315" y2="140" stroke="#fff" stroke-width="6"/>` +
      cloud(282, 80, .8) + `<rect y="210" width="400" height="90" fill="#e8b48a"/>` +
      Array.from({ length: 8 }, (_, i) => `<line x1="${i * 55}" y1="210" x2="${i * 55 - 20}" y2="300" stroke="#d49a6e" stroke-width="2"/>`).join('') +
      `<ellipse cx="200" cy="262" rx="130" ry="24" fill="#ff9ec7" opacity=".7"/>` +
      `<rect x="30" y="120" width="60" height="90" rx="6" fill="#fff" stroke="#e8a0c0" stroke-width="3"/><circle cx="60" cy="100" r="22" fill="#9fe0b0"/><rect x="52" y="110" width="16" height="20" fill="#e8a0c0"/>` },
    beach: { name: 'Bãi biển', svg: () => sky('#7fd3ff', '#c9efff') +
      `<circle cx="330" cy="60" r="34" fill="#ffe066"/><circle cx="330" cy="60" r="46" fill="#ffe066" opacity=".3"/>` + cloud(40, 60, 1.2) + cloud(170, 40, .9) +
      `<rect y="150" width="400" height="60" fill="#3fb5e8"/><path d="M0,150 Q25,142 50,150 T100,150 T150,150 T200,150 T250,150 T300,150 T350,150 T400,150" stroke="#fff" stroke-width="3" fill="none"/>` +
      `<path d="M0,200 Q200,180 400,200 L400,300 L0,300Z" fill="#ffe2a8"/>` +
      `<path d="M50,210 Q60,150 40,110" stroke="#9c6b3e" stroke-width="10" fill="none"/><g fill="#5ccf74"><path d="M40,110 Q10,100 0,120 Q20,108 40,110Z"/><path d="M40,110 Q70,90 90,110 Q60,102 40,110Z"/><path d="M40,110 Q30,80 50,70 Q40,90 40,110Z"/><path d="M40,110 Q70,120 80,140 Q56,120 40,110Z"/></g>` +
      `<g fill="#ff9ec7"><circle cx="320" cy="255" r="8"/><circle cx="90" cy="270" r="6"/></g><path d="M350,240 l10,-14 l10,14z" fill="#ffb36b"/>` },
    rain: { name: 'Trời mưa', svg: () => sky('#8fa6c8', '#c3d2e6') + cloud(20, 50, 1.6, '#e8eef7') + cloud(200, 30, 1.4, '#dfe7f3') + cloud(300, 70, 1.2, '#e8eef7') +
      `<rect y="200" width="400" height="100" fill="#8ccf8a"/><ellipse cx="90" cy="250" rx="50" ry="10" fill="#9fc3e8"/><ellipse cx="310" cy="270" rx="40" ry="8" fill="#9fc3e8"/>` +
      `<rect x="300" y="110" width="70" height="90" fill="#fff6e0"/><path d="M290,112 L335,80 L380,112Z" fill="#e86a6a"/><rect x="325" y="160" width="20" height="40" fill="#b98a5c"/>` +
      `<circle cx="40" cy="190" r="26" fill="#6fbf6c"/><rect x="36" y="200" width="8" height="20" fill="#8a5c3c"/>` },
    snow: { name: 'Tuyết rơi', svg: () => sky('#bcd9f5', '#eaf4ff') +
      `<path d="M0,190 Q100,150 200,185 T400,170 L400,300 L0,300Z" fill="#fff"/><path d="M0,230 Q120,205 240,232 T400,220 L400,300 L0,300Z" fill="#f2f8ff"/>` +
      [40, 80, 340].map(x => `<path d="M${x},120 L${x - 22},180 L${x + 22},180Z M${x},100 L${x - 18},150 L${x + 18},150Z" fill="#4fa37a"/><path d="M${x},100 l-10,25 l20,0z" fill="#fff"/>`).join('') +
      `<circle cx="300" cy="230" r="24" fill="#fff" stroke="#cfe0f2" stroke-width="2"/><circle cx="300" cy="196" r="16" fill="#fff" stroke="#cfe0f2" stroke-width="2"/><circle cx="294" cy="193" r="2" fill="#333"/><circle cx="306" cy="193" r="2" fill="#333"/><path d="M300,198 l10,3 l-10,2z" fill="#ff9a3c"/><path d="M284,206 Q300,214 316,206" stroke="#e84a5f" stroke-width="5" fill="none"/>` },
    night: { name: 'Phòng ngủ', svg: () => sky('#2c2f6e', '#4b4c9a') +
      `<rect x="40" y="40" width="110" height="110" rx="55" fill="#1d1f4f" stroke="#fff6c9" stroke-width="6"/><circle cx="100" cy="88" r="26" fill="#fff6c9"/><circle cx="112" cy="80" r="22" fill="#1d1f4f"/>` +
      Array.from({ length: 14 }, (_, i) => `<circle cx="${(i * 97) % 400}" cy="${(i * 53) % 140 + 10}" r="${1.5 + (i % 3)}" fill="#fff6c9"/>`).join('') +
      `<rect y="210" width="400" height="90" fill="#6d5fae"/><rect x="250" y="160" width="130" height="60" rx="10" fill="#ffd3e6"/><rect x="250" y="150" width="40" height="70" rx="8" fill="#b79cff"/><rect x="290" y="168" width="90" height="20" rx="8" fill="#fff"/>` },
    school: { name: 'Trường học', svg: () => sky('#9fdcff', '#e3f6ff') + cloud(40, 40, 1) + cloud(280, 30, 1.1) +
      `<rect x="110" y="70" width="180" height="130" fill="#ffe08a"/><path d="M100,74 L200,20 L300,74Z" fill="#ff7a7a"/><circle cx="200" cy="52" r="14" fill="#fff" stroke="#555" stroke-width="2"/><path d="M200,52 L200,44 M200,52 L206,54" stroke="#555" stroke-width="2"/>` +
      [130, 170, 230, 260].map(x => `<rect x="${x}" y="95" width="22" height="26" fill="#9fdcff" stroke="#fff" stroke-width="3"/>`).join('') +
      `<rect x="185" y="150" width="30" height="50" fill="#b98a5c"/><rect y="200" width="400" height="100" fill="#9ad97a"/><path d="M0,240 L400,240" stroke="#c9b28a" stroke-width="30"/>` +
      `<circle cx="50" cy="160" r="34" fill="#5cbf5c"/><rect x="44" y="180" width="12" height="30" fill="#8a5c3c"/><circle cx="350" cy="165" r="30" fill="#5cbf5c"/><rect x="344" y="185" width="12" height="25" fill="#8a5c3c"/>` },
    sport: { name: 'Sân thể thao', svg: () => sky('#7fd3ff', '#d6f3ff') + cloud(60, 50, 1.1) + cloud(250, 40, .9) +
      `<rect y="170" width="400" height="130" fill="#6fcf5f"/>` + Array.from({ length: 8 }, (_, i) => `<rect x="${i * 50}" y="170" width="25" height="130" fill="#7fdc6f"/>`).join('') +
      `<path d="M260,110 L370,110 L370,190 M260,110 L260,190" stroke="#fff" stroke-width="6" fill="none"/>` +
      Array.from({ length: 6 }, (_, i) => `<path d="M${270 + i * 18},112 L${270 + i * 18},188" stroke="#fff" stroke-width="1.5" opacity=".7"/>`).join('') +
      `<path d="M0,250 Q200,230 400,250" stroke="#fff" stroke-width="4" fill="none"/>` },
    party: { name: 'Tiệc sinh nhật', svg: () => sky('#ffd6f0', '#ffe9c9') +
      `<path d="M0,20 Q100,60 200,20 T400,20" stroke="#ff8fc8" stroke-width="3" fill="none"/>` +
      Array.from({ length: 9 }, (_, i) => `<path d="M${i * 46 + 8},${22 + Math.sin(i * .7) * 6 + (i % 2 ? 8 : 0)} l14,0 l-7,18z" fill="${['#ff6b6b', '#ffe066', '#5cb8ff', '#7fdc6f'][i % 4]}"/>`).join('') +
      [[40, 90, '#ff6b9e'], [70, 70, '#5cb8ff'], [340, 80, '#ffe066'], [370, 100, '#a98bff']].map(([x, y, c]) => `<path d="M${x},${y + 26} q4,40 -6,80" stroke="#aaa" fill="none"/><ellipse cx="${x}" cy="${y}" rx="20" ry="25" fill="${c}"/>`).join('') +
      `<rect y="215" width="400" height="85" fill="#c7a3e8"/><rect x="290" y="170" width="90" height="50" rx="6" fill="#fff"/><rect x="302" y="140" width="66" height="34" rx="6" fill="#ff9ec7"/><rect x="302" y="150" width="66" height="6" fill="#fff"/>` +
      [315, 335, 355].map(x => `<rect x="${x - 2}" y="124" width="4" height="16" fill="#5cb8ff"/><path d="M${x},116 q4,6 0,9 q-4,-3 0,-9" fill="#ffb347"/>`).join('') },
    castle: { name: 'Lâu đài', svg: () => sky('#5b3f9e', '#c78fe0') +
      Array.from({ length: 18 }, (_, i) => `<circle cx="${(i * 89) % 400}" cy="${(i * 37) % 120 + 8}" r="${1 + (i % 3)}" fill="#fff"/>`).join('') +
      `<g fill="#e8d6ff"><rect x="40" y="90" width="50" height="130"/><rect x="310" y="90" width="50" height="130"/><rect x="120" y="60" width="160" height="160"/></g>` +
      `<g fill="#ff9ec7"><path d="M34,92 L65,40 L96,92Z"/><path d="M304,92 L335,40 L366,92Z"/><path d="M112,62 L200,10 L288,62Z"/></g>` +
      [150, 230].map(x => `<rect x="${x}" y="100" width="24" height="40" rx="12" fill="#ffe9a8"/>`).join('') +
      `<path d="M180,220 L180,170 Q200,150 220,170 L220,220Z" fill="#a17bd6"/>` +
      `<rect y="215" width="400" height="85" fill="#f3d6ff"/><path d="M150,300 L180,215 L220,215 L250,300Z" fill="#e8424f" opacity=".75"/>` },
  };
  function scene(id) {
    const s = SCENES[id] || SCENES.room;
    return `<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMax slice" xmlns="http://www.w3.org/2000/svg">${s.svg()}</svg>`;
  }

  return { doll, itemThumb, hairThumb, mochi, scene, star, HAIR, HAIR_COLORS, DRESS, SHOES, HEAD, HAND, SCENES };
})();
