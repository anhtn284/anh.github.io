/* ===== Phong cảnh pixel: trời, đồi, hàng rào, cây, chuồng gà, cỏ ===== */
'use strict';

const Scene = (() => {
  let W, H, grassTop, groundY, bg, fg;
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


  function build(w, h, gt, gy) {
    W = w; H = h; grassTop = gt; groundY = gy;
    buildBackground();
    return { bg, fg };
  }
  return { build };
})();
