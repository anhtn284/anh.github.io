/* ===== Đồ họa pixel-art: gà, chó, chữ số ===== */
'use strict';

const Sprites = (() => {
  // Màu cố định
  const FIXED = {
    k: '#000000', // viền
    r: '#e02010', // mào, yếm
    o: '#f8a000', // mỏ, chân
    w: '#ffffff', // tròng trắng
    p: '#fc7898', // lưỡi
  };

  // Bảng màu theo loại gà: L sáng, B thân, S bóng, T đuôi, W cánh
  const CHICKEN_PAL = {
    hen:     { L: '#f8c088', B: '#d07840', S: '#8c4818', T: '#6c3008', W: '#fcd8a8' },
    rooster: { L: '#ffffff', B: '#e8e8e8', S: '#a8a8a8', T: '#185c34', W: '#c8c8c8' },
    golden:  { L: '#fff4a8', B: '#f8d030', S: '#c88800', T: '#f86800', W: '#fffce0' },
    // gà mặc trang phục siêu anh hùng
    cap:     { L: '#3060e0', B: '#3060e0', S: '#e02010', T: '#ffffff', W: '#f0f0f0' },
    iron:    { L: '#f8c800', B: '#d01818', S: '#8c0c0c', T: '#d01818', W: '#f8c800' },
    spider:  { L: '#e02010', B: '#e02010', S: '#2038c8', T: '#2038c8', W: '#2038c8' },
    // boss
    beo:     { L: '#f8d878', B: '#f0a030', S: '#b86818', T: '#6c3008', W: '#fce0a0' },
    nhot:    { L: '#fc9060', B: '#e85020', S: '#a02808', T: '#f8c800', W: '#fcb088' },
  };

  // chi tiết vẽ thêm lên gà nhìn ngang: [x, y, màu]
  const COSTUME = {
    cap: [
      // ngôi sao trắng trên ngực
      [15, 14, '#fff'], [14, 15, '#fff'], [15, 15, '#fff'], [16, 15, '#fff'], [14, 16, '#fff'], [16, 16, '#fff'],
      // sọc đỏ trắng ở bụng
      ...[5, 7, 9, 11, 13, 15].map((x) => [x, 17, '#fff']),
      // khuôn mặt dưới mũ trùm
      [15, 9, '#fcd8a8'], [16, 9, '#fcd8a8'], [17, 9, '#fcd8a8'], [18, 9, '#fcd8a8'],
      // đôi cánh nhỏ trên mũ
      [13, 6, '#fff'], [14, 6, '#fff'],
    ],
    iron: [
      // mũ giáp đỏ, mặt nạ vàng, mắt phát sáng
      ...[12, 13, 14, 15, 16, 17, 18].map((x) => [x, 6, '#d01818']),
      [16, 7, '#a0fcfc'], [17, 7, '#a0fcfc'], [16, 8, '#a0fcfc'], [17, 8, '#a0fcfc'],
      // lò phản ứng trên ngực
      [15, 14, '#3cb8c8'], [14, 15, '#3cb8c8'], [15, 15, '#e8ffff'], [16, 15, '#3cb8c8'], [15, 16, '#3cb8c8'],
    ],
    spider: [
      // mắt trắng to viền đen
      [14, 7, '#000'], [14, 8, '#000'], [15, 7, '#fff'], [16, 7, '#fff'], [17, 7, '#fff'], [15, 8, '#fff'], [16, 8, '#fff'], [17, 8, '#fff'],
      // mạng nhện trên đầu và thân
      [13, 6, '#000'], [12, 8, '#000'], [13, 10, '#000'], [16, 10, '#000'],
      [8, 15, '#000'], [10, 16, '#000'], [12, 15, '#000'], [9, 17, '#000'], [11, 14, '#000'],
      // hình nhện trên ngực
      [15, 15, '#000'], [14, 14, '#000'], [16, 14, '#000'], [14, 16, '#000'], [16, 16, '#000'],
    ],
    beo: [
      // đốm beo
      [7, 15, '#000'], [10, 16, '#000'], [13, 17, '#000'], [9, 14, '#000'], [12, 15, '#000'], [6, 17, '#000'], [15, 16, '#000'],
      [13, 7, '#6c3008'], [14, 10, '#6c3008'], [12, 9, '#6c3008'],
    ],
    nhot: [
      // chấm sáng như quả nhót
      [7, 15, '#fce0c0'], [10, 16, '#fce0c0'], [13, 15, '#fce0c0'], [8, 17, '#fce0c0'], [12, 17, '#fce0c0'], [15, 16, '#fce0c0'],
      [13, 8, '#fce0c0'], [14, 10, '#fce0c0'],
    ],
  };

  // Gà bay, nhìn ngang (quay sang phải). 22 x 22.
  const BODY = [
    '......................',
    '......................',
    '......................',
    '..............r.r.....',
    '.............rrrrr....',
    '............kkkkkkk...',
    '...........kLLLLLLLk..',
    '...........kLLLLwkLk..',
    '...........kLLLLwkLkoo',
    '...........kBLLLLLLkoo',
    '............kBBBBBrk..',
    '............kBBBBBrr..',
    '..kk........kBBBBk....',
    '.kTTk.....kkBBBBBk....',
    '.kTTTkkkkkBBBBBBBk....',
    '..kTTBBBBBBBBBBBBk....',
    '..kTBBBBBBBBBBBBBk....',
    '...kSBBBBBBBBBBBk.....',
    '....kSSSSSSSSSSk......',
    '.....kkkkkkkkkk.......',
    '.......o....o.........',
    '......oo...oo.........',
  ];
  const WING_UP = [
    '', '', '', '', '', '',
    '....kk',
    '....kWk',
    '....kWWk',
    '.....kWWk',
    '.....kWWWk',
    '......kWWWk',
    '......kWWWWk',
    '.......kWWWWk',
    '........kkkkk',
  ];
  const WING_MID = [
    '', '', '', '', '', '', '', '', '', '', '', '', '', '',
    '.......kkkkkk',
    '......kWWWWWWk',
    '.......kWWWWWk',
    '........kkkkk',
  ];
  const WING_DOWN = [
    '', '', '', '', '', '', '', '', '', '', '', '', '', '', '',
    '......kkkkkk',
    '......kWWWWWk',
    '.......kWWWWk',
    '........kWWWk',
    '.........kWWk',
    '..........kWk',
    '...........k',
  ];
  // Mắt hoảng hốt khi bị bắt (dấu X)
  const PANIC_EYE = [
    '', '', '', '', '', '',
    '................k.k',
    '.................k',
    '................k.k',
  ];

  // Gà quay mặt lại lêu lêu. 22 x 20.
  const TAUNT = [
    '..........r.r.........',
    '.........rrrrr........',
    '........kkkkkkk.......',
    '.......kLLLLLLLk......',
    '......kLwkLLLwkLk.....',
    '......kLwkLLLwkLk.....',
    '......kLLLoooLLLk.....',
    '......kLLLLoLLLLk.....',
    '......kLLLLpLLLLk.....',
    '...kk..kLLLpLLLk..kk..',
    '..kWWk.kBBrrrBBk.kWWk.',
    '..kWWWkBBBBBBBBBkWWWk.',
    '...kWWWBBBBBBBBBWWWk..',
    '....kWBBBBBBBBBBBWk...',
    '.....kBBBBBBBBBBBk....',
    '.....kSBBBBBBBBBSk....',
    '......kSSSSSSSSSk.....',
    '.......kkkkkkkkk......',
    '........o.....o.......',
    '.......oo....oo.......',
  ];
  // Khung 2: cánh giơ cao vẫy vẫy
  const TAUNT2 = TAUNT.slice();
  TAUNT2[8]  = '..kk..kLLLLpLLLLk..kk.';
  TAUNT2[9]  = '.kWWk..kLLLpLLLk..kWWk';
  TAUNT2[10] = '.kWWWk.kBBrrrBBk.kWWWk';
  TAUNT2[11] = '..kWWWkBBBBBBBBBkWWWk.';
  TAUNT2[12] = '...kWWBBBBBBBBBBBWWk..';

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }

  function paint(ctx, rows, pal, ox = 0, oy = 0) {
    for (let y = 0; y < rows.length; y++) {
      const row = rows[y];
      for (let x = 0; x < row.length; x++) {
        const ch = row[x];
        if (ch === '.' || ch === ' ') continue;
        const col = pal[ch] || FIXED[ch];
        if (!col) continue;
        ctx.fillStyle = col;
        ctx.fillRect(ox + x, oy + y, 1, 1);
      }
    }
  }

  const cache = {};
  function chicken(type, frame) {
    // frame: 0 cánh lên, 1 giữa, 2 cánh xuống, 'panic', 'taunt', 'taunt2'
    const key = type + ':' + frame;
    if (cache[key]) return cache[key];
    const pal = Object.assign({}, FIXED, CHICKEN_PAL[type]);
    let c;
    if (frame === 'taunt' || frame === 'taunt2') {
      c = makeCanvas(22, 20);
      paint(c.getContext('2d'), frame === 'taunt' ? TAUNT : TAUNT2, pal);
    } else {
      c = makeCanvas(22, 22);
      const ctx = c.getContext('2d');
      paint(ctx, BODY, pal);
      const wing = frame === 'panic' ? WING_UP : [WING_UP, WING_MID, WING_DOWN][frame];
      paint(ctx, wing, pal);
      for (const [x, y, col] of COSTUME[type] || []) { ctx.fillStyle = col; ctx.fillRect(x, y, 1, 1); }
      if (frame === 'panic') {
        // xoá mắt cũ, vẽ mắt X
        ctx.fillStyle = pal.L;
        ctx.fillRect(16, 6, 3, 3);
        paint(ctx, PANIC_EYE, pal);
      }
    }
    cache[key] = c;
    return c;
  }

  /* ----- Vẽ pixel cơ bản ----- */
  function disc(ctx, cx, cy, rx, ry, color) {
    ctx.fillStyle = color;
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) ctx.fillRect(x, y, 1, 1);
      }
    }
  }
  function outlinedDisc(ctx, cx, cy, rx, ry, color) {
    disc(ctx, cx, cy, rx + 1, ry + 1, '#000');
    disc(ctx, cx, cy, rx, ry, color);
  }
  function px(ctx, x, y, color, w = 1, h = 1) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }

  /* ----- Chú chó khinh khỉnh (vẽ bằng hình khối pixel) 36 x 34 ----- */
  function dog(mood) {
    // mood: 'sneer' | 'sneer2' | 'laugh'
    const key = 'dog:' + mood;
    if (cache[key]) return cache[key];
    const c = makeCanvas(36, 34);
    const ctx = c.getContext('2d');
    const CREAM = '#fcf0d8', SHADE = '#e0c8a0', BROWN = '#b05818', DARK = '#6c2c08';
    const cx = 18;

    // vai/thân
    outlinedDisc(ctx, cx, 31, 13, 8, CREAM);
    disc(ctx, cx + 4, 32, 6, 4, SHADE);
    // vòng cổ
    px(ctx, cx - 9, 24, '#000', 19, 4);
    px(ctx, cx - 8, 25, '#e02010', 17, 2);
    outlinedDisc(ctx, cx, 28, 1.6, 1.6, '#f8d030');

    // tai cụp
    outlinedDisc(ctx, cx - 11, 13, 3.5, 7.5, BROWN);
    outlinedDisc(ctx, cx + 11, 13, 3.5, 7.5, BROWN);
    disc(ctx, cx - 11, 16, 2, 4, DARK);
    disc(ctx, cx + 11, 16, 2, 4, DARK);

    // đầu
    outlinedDisc(ctx, cx, 12, 10, 9.5, CREAM);
    // mảng lông nâu quanh mắt phải
    disc(ctx, cx + 4.5, 9, 4.5, 4, BROWN);
    // re-vẽ tai phía trên đầu (che mép)
    outlinedDisc(ctx, cx - 9, 5, 3, 2.5, BROWN);
    outlinedDisc(ctx, cx + 9, 5, 3, 2.5, BROWN);

    // mõm
    outlinedDisc(ctx, cx, 16, 6, 4, '#ffffff');

    const lookX = mood === 'sneer2' ? -1 : 1; // liếc sang bên
    // mắt
    const eyes = [cx - 4, cx + 4];
    for (const ex of eyes) {
      if (mood === 'laugh') {
        // mắt nhắm cười: hình ^
        px(ctx, ex - 2, 10, '#000'); px(ctx, ex - 1, 9, '#000'); px(ctx, ex, 8, '#000');
        px(ctx, ex + 1, 9, '#000'); px(ctx, ex + 2, 10, '#000');
        continue;
      }
      px(ctx, ex - 2, 8, '#000', 5, 4);
      px(ctx, ex - 1, 9, '#fff', 3, 2);
      // mi mắt sụp xuống nửa (vẻ khinh thường)
      px(ctx, ex - 2, 8, '#000', 5, 1);
      px(ctx, ex - 1, 9, mood === 'sneer2' ? '#000' : '#fff', 3, 1);
      px(ctx, ex - 2, 8, '#000', 5, 2);
      // con ngươi liếc
      px(ctx, ex + lookX, 10, '#000', 1, 1);
    }
    // lông mày nhướn một bên
    if (mood !== 'laugh') {
      px(ctx, cx - 6, 5, '#000', 3, 1); px(ctx, cx - 3, 6, '#000', 1, 1);
      px(ctx, cx + 3, 6, '#000', 1, 1); px(ctx, cx + 4, 5, '#000', 1, 1); px(ctx, cx + 5, 4, '#000', 2, 1);
    }
    // mũi hếch
    px(ctx, cx - 2, 13, '#000', 5, 2);
    px(ctx, cx - 1, 12, '#000', 3, 1);
    px(ctx, cx - 1, 13, '#666', 1, 1);

    if (mood === 'laugh') {
      // miệng há cười
      px(ctx, cx - 3, 16, '#000', 7, 1);
      px(ctx, cx - 2, 17, '#000', 5, 3);
      px(ctx, cx - 1, 18, '#e02010', 3, 2);
    } else {
      // nhếch mép một bên
      px(ctx, cx, 15, '#000', 1, 2);
      px(ctx, cx - 3, 17, '#000', 3, 1);
      px(ctx, cx + 1, 17, '#000', 2, 1);
      px(ctx, cx + 3, 16, '#000', 1, 1);
      px(ctx, cx + 4, 15, '#000', 1, 1);
    }
    cache[key] = c;
    return c;
  }

  /* ----- Chữ số pixel 3x5 cho điểm bay lên ----- */
  const DIGITS = {
    '0': '111101101101111', '1': '010110010010111', '2': '111001111100111',
    '3': '111001111001111', '4': '101101111001001', '5': '111100111001111',
    '6': '111100111101111', '7': '111001010010010', '8': '111101111101111',
    '9': '111101111001111', '+': '000010111010000', 'x': '000101010101000',
  };
  function text(ctx, str, x, y, color) {
    let cx = x;
    for (const ch of str) {
      const d = DIGITS[ch];
      if (d) {
        for (let i = 0; i < 15; i++) {
          if (d[i] === '1') {
            px(ctx, cx + (i % 3) + 1, y + ((i / 3) | 0) + 1, '#000');
          }
        }
        for (let i = 0; i < 15; i++) {
          if (d[i] === '1') px(ctx, cx + (i % 3), y + ((i / 3) | 0), color);
        }
      }
      cx += 4;
    }
  }
  function textWidth(str) { return str.length * 4 - 1; }

  return { chicken, dog, disc, outlinedDisc, px, text, textWidth, makeCanvas, CHICKEN_PAL };
})();
