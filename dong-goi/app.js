// Tạo thùng carton đóng gói 3D – thùng nắp gài 4 cánh (RSC / FEFCO 0201)
// Mọi kích thước trong scene tính bằng mm; nhóm gốc được scale 0.001 (→ mét).
import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js';

// ---------------------------------------------------------------- dữ liệu
const BOARDS = {
  E3:   { name: '3 lớp – sóng E (≈1.5 mm)', t: 1.5 },
  B3:   { name: '3 lớp – sóng B (≈3 mm)', t: 3 },
  C3:   { name: '3 lớp – sóng C (≈4 mm)', t: 4 },
  BC5:  { name: '5 lớp – sóng BC (≈7 mm)', t: 7 },
  EBC7: { name: '7 lớp – sóng EBC (≈10 mm)', t: 10 },
};

const DEFAULTS = {
  w: 1600, d: 660, h: 170, nw: 1, nd: 1, nh: 1, color: '#8d9096',
  board: 'BC5', cs: 10, ct: 10, label: 'PACKAGING 1', arrows: true,
  limit: 2600, div: 6000, price: 0,
};

// Hàng được tính ngược từ kích thước thùng trong ảnh mẫu (bìa 5 lớp, khe hở 0)
const PRESETS = {
  p1: { w: 1626, d: 686, h: 172, nw: 1, nd: 1, nh: 1, cs: 0, ct: 0, board: 'BC5', label: 'PACKAGING 1' },
  p2: { w: 1626, d: 566, h: 232, nw: 1, nd: 1, nh: 1, cs: 0, ct: 0, board: 'BC5', label: 'PACKAGING 2' },
};

const GLUE = 35; // mép dán (mm)
const NUM_KEYS = ['w', 'd', 'h', 'nw', 'nd', 'nh', 'cs', 'ct', 'limit', 'div', 'price'];

const state = { ...DEFAULTS, ...readHash() };

function readHash() {
  const out = {};
  const p = new URLSearchParams(location.hash.slice(1));
  for (const [k, v] of p) {
    if (!(k in DEFAULTS)) continue;
    if (NUM_KEYS.includes(k)) { const n = parseFloat(v); if (isFinite(n)) out[k] = n; }
    else if (k === 'arrows') out[k] = v === '1';
    else out[k] = v;
  }
  if (out.board && !BOARDS[out.board]) delete out.board;
  return out;
}
function writeHash() {
  const p = new URLSearchParams();
  for (const k of Object.keys(DEFAULTS)) p.set(k, k === 'arrows' ? (state[k] ? '1' : '0') : state[k]);
  history.replaceState(null, '', '#' + p.toString());
}

// ---------------------------------------------------------------- tính toán
function calc(s) {
  const t = BOARDS[s.board].t;
  const iW = s.w * s.nw + 2 * s.cs;     // lọt lòng
  const iD = s.d * s.nd + 2 * s.cs;
  const iH = s.h * s.nh + 2 * s.ct;
  const oW = iW + 2 * t;                 // phủ bì
  const oD = iD + 2 * t;
  const oH = iH + 4 * t;                 // đáy + nắp đều 2 lớp cánh
  const sum = oW + oD + oH;
  const volW = (oW * oD * oH / 1000) / s.div; // kg
  // bản trải phẳng theo đường tâm bìa
  const Lc = iW + t, Dc = iD + t, Hc = iH + 2 * t, F = Dc / 2;
  const blankL = GLUE + 2 * Lc + 2 * Dc;
  const blankW = Hc + 2 * F;
  const area = blankL * blankW / 1e6;
  return { t, iW, iD, iH, oW, oD, oH, sum, volW, Lc, Dc, Hc, F, blankL, blankW, area, cost: area * (s.price || 0) };
}

// ---------------------------------------------------------------- three.js
const canvas = document.getElementById('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, 1, 0.01, 100);
camera.position.set(1.6, 1.4, 2.2);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI * 0.495;

scene.add(new THREE.HemisphereLight(0xffffff, 0xd8cfc2, 1.6));
const sun = new THREE.DirectionalLight(0xffffff, 2.2);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.002;
scene.add(sun, sun.target);
const fill = new THREE.DirectionalLight(0xfff3e6, 0.6);
fill.position.set(-2, 1, -1);
scene.add(fill);

const ground = new THREE.Mesh(new THREE.PlaneGeometry(50, 50), new THREE.ShadowMaterial({ opacity: 0.16 }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const root = new THREE.Group();
root.scale.setScalar(0.001);
scene.add(root);

// ---------------------------------------------------------------- vân giấy kraft
function kraftCanvas(base, flute) {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = base;
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 90; i++) {
    const x = Math.random() * 512, y = Math.random() * 512, r = 30 + Math.random() * 120;
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    const dark = Math.random() < 0.5;
    grd.addColorStop(0, dark ? 'rgba(90,55,20,0.05)' : 'rgba(255,240,215,0.05)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 512, 512);
  }
  if (flute) for (let x = 0; x < 512; x += 8) { g.fillStyle = 'rgba(80,50,20,0.025)'; g.fillRect(x, 0, 4, 512); }
  const img = g.getImageData(0, 0, 512, 512);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 16;
    img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n * 0.8;
  }
  g.putImageData(img, 0, 0);
  return c;
}
function baseTex(c) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}
const TEX_OUT = baseTex(kraftCanvas('#c49563', true));
const TEX_IN = baseTex(kraftCanvas('#d4b088', false));
const EDGE_MAT = new THREE.MeshStandardMaterial({ color: 0xdcc09a, roughness: 0.95 });

// ---------------------------------------------------------------- tiện ích tạo chữ
function textCanvas(lines, opt = {}) {
  const size = opt.size || 96;
  const font = `${opt.weight || 700} ${size}px "Arial Narrow", Arial, sans-serif`;
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  g.font = font;
  const w = Math.max(...lines.map(l => g.measureText(l).width)) + size * 0.6;
  const h = lines.length * size * 1.2 + size * 0.3;
  c.width = Math.ceil(w); c.height = Math.ceil(h);
  g.font = font;
  if (opt.bg) { g.fillStyle = opt.bg; g.beginPath(); g.roundRect(0, 0, c.width, c.height, size * 0.25); g.fill(); }
  g.fillStyle = opt.color || 'rgba(45,30,18,0.88)';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  lines.forEach((l, i) => g.fillText(l, c.width / 2, size * 0.75 + i * size * 1.2));
  return c;
}
function canvasTex(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

function arrowsCanvas() { // ký hiệu ISO 780 "This way up"
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(45,30,18,0.88)';
  for (const x of [80, 176]) {
    g.beginPath();
    g.moveTo(x, 30); g.lineTo(x + 38, 90); g.lineTo(x + 13, 90); g.lineTo(x + 13, 190);
    g.lineTo(x - 13, 190); g.lineTo(x - 13, 90); g.lineTo(x - 38, 90); g.closePath(); g.fill();
  }
  g.fillRect(36, 206, 184, 16);
  return c;
}

// ---------------------------------------------------------------- dựng thùng
// Thứ tự mặt BoxGeometry: +x, -x, +y, -y, +z, -z
function faceSize(i, sx, sy, sz) { return i < 2 ? [sz, sy] : i < 4 ? [sx, sz] : [sx, sy]; }

function panel(sx, sy, sz, outIdx, inIdx, mats) {
  const list = [];
  for (let i = 0; i < 6; i++) {
    if (i !== outIdx && i !== inIdx) { list.push(EDGE_MAT); continue; }
    const tex = (i === outIdx ? TEX_OUT : TEX_IN).clone();
    const [u, v] = faceSize(i, sx, sy, sz);
    tex.repeat.set(u / 700, v / 700);
    tex.offset.set(Math.random(), Math.random());
    tex.needsUpdate = true;
    const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 });
    mats.push(m);
    list.push(m);
  }
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), list);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

function decal(canvasEl, width, mats) {
  const tex = canvasTex(canvasEl);
  const m = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.9, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2 });
  mats.push(m);
  const h = width * canvasEl.height / canvasEl.width;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, h), m);
  mesh.userData.h = h;
  return mesh;
}

function buildBox(c, s) {
  const { oW, oD, oH, t } = c;
  const g = new THREE.Group();
  const mats = [];

  const wallH = oH - t, endH = oH - 2 * t;
  const front = panel(oW, wallH, t, 4, 5, mats); front.position.set(0, wallH / 2, oD / 2 - t / 2);
  const back = panel(oW, wallH, t, 5, 4, mats); back.position.set(0, wallH / 2, -oD / 2 + t / 2);
  const right = panel(t, endH, oD - 2 * t, 0, 1, mats); right.position.set(oW / 2 - t / 2, endH / 2, 0);
  const left = panel(t, endH, oD - 2 * t, 1, 0, mats); left.position.set(-oW / 2 + t / 2, endH / 2, 0);
  const bottom = panel(oW - 2 * t, 2 * t, oD - 2 * t, 3, 2, mats); bottom.position.set(0, t, 0);
  g.add(front, back, right, left, bottom);

  // Cánh dài (lớp ngoài) – bản lề ở mép trên vách trước/sau
  const fl = oD / 2;
  const flapF = new THREE.Group(); flapF.position.set(0, oH - t, oD / 2);
  const mF = panel(oW, t, fl, 2, 3, mats); mF.position.set(0, t / 2, -fl / 2); flapF.add(mF);
  const flapB = new THREE.Group(); flapB.position.set(0, oH - t, -oD / 2);
  const mB = panel(oW, t, fl, 2, 3, mats); mB.position.set(0, t / 2, fl / 2); flapB.add(mB);

  // Cánh ngắn (lớp trong) – dài bằng D/2 như thùng RSC chuẩn
  const sl = Math.min(oD / 2, oW / 2) - t;
  const flapR = new THREE.Group(); flapR.position.set(oW / 2, oH - 2 * t, 0);
  const mR = panel(sl, t, oD - 2 * t, 2, 3, mats); mR.position.set(-sl / 2, t / 2, 0); flapR.add(mR);
  const flapL = new THREE.Group(); flapL.position.set(-oW / 2, oH - 2 * t, 0);
  const mL = panel(sl, t, oD - 2 * t, 2, 3, mats); mL.position.set(sl / 2, t / 2, 0); flapL.add(mL);
  g.add(flapF, flapB, flapR, flapL);

  // In chữ & ký hiệu
  if (s.label.trim()) {
    const txt = textCanvas([s.label.trim().toUpperCase()]);
    const onFlap = decal(txt, Math.min(oW * 0.42, fl * 0.55 * txt.width / txt.height), mats);
    onFlap.rotation.x = -Math.PI / 2;
    onFlap.rotation.z = 0.06;
    onFlap.position.set(oW * 0.12, t + 0.3, -fl * 0.45);
    flapF.add(onFlap);
    const onWall = decal(txt, Math.min(oW * 0.4, wallH * 0.32 * txt.width / txt.height), mats);
    onWall.position.set(oW * 0.18, wallH * 0.5, oD / 2 + 0.3);
    g.add(onWall);
  }
  if (s.arrows) {
    const a = arrowsCanvas();
    const sz = Math.min(oD * 0.35, endH * 0.6);
    const onEnd = decal(a, sz, mats);
    onEnd.rotation.y = Math.PI / 2;
    onEnd.position.set(oW / 2 + 0.3, endH * 0.55, 0);
    g.add(onEnd);
    const onFront = decal(a, sz, mats);
    onFront.position.set(-oW / 2 + sz * 0.8, wallH * 0.55, oD / 2 + 0.3);
    g.add(onFront);
  }

  const ease = x => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x);
  const DEG = Math.PI / 180;
  function setOpen(p) {
    // mở: cánh dài trước (0→0.55), cánh ngắn sau (0.45→1); đóng thì ngược lại
    const a1 = ease(p / 0.55) * 165 * DEG;
    const a2 = ease((p - 0.45) / 0.55) * 120 * DEG;
    flapF.rotation.x = a1; flapB.rotation.x = -a1;
    flapR.rotation.z = -a2; flapL.rotation.z = a2;
  }
  function setXray(on) {
    for (const m of mats.concat(EDGE_MAT)) {
      const isDecal = m.polygonOffset;
      m.transparent = on || isDecal;
      m.opacity = on ? (isDecal ? 0.35 : 0.22) : 1;
      m.depthWrite = !on && !isDecal;
      m.needsUpdate = true;
    }
    g.traverse(o => { if (o.isMesh) o.castShadow = !on; });
  }
  return { group: g, mats, setOpen, setXray };
}

function buildProduct(c, s) {
  const { t } = c;
  const r = Math.min(25, Math.min(s.w, s.d, s.h) * 0.12);
  const geo = new RoundedBoxGeometry(Math.max(1, s.w - 2), Math.max(1, s.h - 2), Math.max(1, s.d - 2), 3, r);
  const mat = new THREE.MeshStandardMaterial({ color: s.color, roughness: 0.95 });
  const n = s.nw * s.nd * s.nh;
  const mesh = new THREE.InstancedMesh(geo, mat, n);
  mesh.castShadow = mesh.receiveShadow = true;
  const m4 = new THREE.Matrix4();
  let k = 0;
  for (let i = 0; i < s.nw; i++) for (let j = 0; j < s.nd; j++) for (let l = 0; l < s.nh; l++) {
    m4.makeTranslation(
      -s.w * s.nw / 2 + s.w / 2 + i * s.w,
      2 * t + s.ct + s.h / 2 + l * s.h,
      -s.d * s.nd / 2 + s.d / 2 + j * s.d);
    mesh.setMatrixAt(k++, m4);
  }
  const grp = new THREE.Group(); grp.add(mesh);
  return grp;
}

// ---------------------------------------------------------------- đường kích thước
function buildDims(c) {
  const { oW, oD, oH } = c;
  const g = new THREE.Group();
  const M = Math.max(oW, oD, oH);
  const off = M * 0.1, arrow = M * 0.02, fs = Math.max(40, M * 0.065);
  const lineMat = new THREE.LineBasicMaterial({ color: 0x2b2520, depthTest: false, transparent: true });
  const pts = [];
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  function dim(a, b, dir, text, sideways) {
    const a2 = a.clone().addScaledVector(dir, off), b2 = b.clone().addScaledVector(dir, off);
    pts.push(a.clone().addScaledVector(dir, off * 0.15), a2.clone().addScaledVector(dir, off * 0.15));
    pts.push(b.clone().addScaledVector(dir, off * 0.15), b2.clone().addScaledVector(dir, off * 0.15));
    pts.push(a2, b2);
    const u = b2.clone().sub(a2).normalize();
    for (const [p, s] of [[a2, 1], [b2, -1]]) {
      const tip = p.clone();
      pts.push(tip, tip.clone().addScaledVector(u, arrow * s).addScaledVector(dir, arrow * 0.45));
      pts.push(tip, tip.clone().addScaledVector(u, arrow * s).addScaledVector(dir, -arrow * 0.45));
    }
    const tex = canvasTex(textCanvas([text], { size: 64, bg: 'rgba(255,255,255,0.85)' }));
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false }));
    const ratio = tex.image.width / tex.image.height;
    sp.scale.set(fs * ratio, fs, 1);
    sp.position.copy(a2).lerp(b2, 0.5).addScaledVector(dir, sideways ? fs * 0.2 : fs * 0.55);
    sp.renderOrder = 11;
    g.add(sp);
  }
  dim(V(-oW / 2, oH, -oD / 2), V(oW / 2, oH, -oD / 2), V(0, 1, 0), `${fmt(oW)}`);
  dim(V(oW / 2, oH, -oD / 2), V(oW / 2, oH, oD / 2), V(0, 1, 0), `${fmt(oD)}`);
  dim(V(-oW / 2, 0, oD / 2), V(-oW / 2, oH, oD / 2), V(-1, 0, 0), `${fmt(oH)}`, true);
  const lines = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), lineMat);
  lines.renderOrder = 10;
  g.add(lines);
  return g;
}

// ---------------------------------------------------------------- quản lý scene
let current = null;     // { box, twin, product, dims, c }
let openCur = 1, openTarget = 1, lift = 0;
let lastFitSize = 0;

function disposeTree(obj) {
  obj.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of ms) { if (m === EDGE_MAT) continue; m.map?.dispose(); m.dispose(); }
  });
}

function rebuild() {
  if (current) {
    for (const k of ['box', 'twin']) if (current[k]) { root.remove(current[k].group); disposeTree(current[k].group); }
    for (const k of ['product', 'dims']) if (current[k]) { root.remove(current[k]); disposeTree(current[k]); }
  }
  const c = calc(state);
  const box = buildBox(c, state);
  const product = buildProduct(c, state);
  box.group.add(product);
  const dims = buildDims(c);
  box.group.add(dims);
  root.add(box.group);

  let twin = null;
  if (document.getElementById('optTwin').checked) {
    twin = buildBox(c, state);
    twin.setOpen(0);
    twin.group.position.set(c.oW * 0.3, 0, c.oD * 1.3 + 150);
    twin.group.rotation.y = -0.12;
    root.add(twin.group);
  }
  current = { box, twin, product, dims, c };
  dims.visible = document.getElementById('optDims').checked;
  applyXray();
  box.setOpen(openCur);
  applyLift();
  updateShadow();
  renderResult(c);
  writeHash();

  const size = Math.max(c.oW, c.oD * (twin ? 2.5 : 1), c.oH);
  if (!lastFitSize || Math.abs(size - lastFitSize) / lastFitSize > 0.15) fitView();
}

function sceneBounds() {
  root.updateMatrixWorld(true);
  const b = new THREE.Box3();
  for (const k of ['box', 'twin']) if (current[k]) b.expandByObject(current[k].group);
  return b;
}

function fitView() {
  const c = current.c;
  const b = sceneBounds();
  const center = b.getCenter(new THREE.Vector3());
  const r = b.getSize(new THREE.Vector3()).length() / 2;
  const dir = camera.position.clone().sub(controls.target).normalize();
  if (!isFinite(dir.x) || dir.lengthSq() < 0.5) dir.set(0.55, 0.62, 0.95).normalize();
  const fov = camera.fov * Math.PI / 180;
  const fit = Math.min(fov, 2 * Math.atan(Math.tan(fov / 2) * camera.aspect));
  const dist = r / Math.sin(fit / 2) * (camera.aspect < 1.3 ? 1.15 : 0.82);
  controls.target.copy(center).setY(c.oH * 0.001 * 0.35);
  camera.position.copy(controls.target).addScaledVector(dir, dist);
  camera.near = dist / 100; camera.far = dist * 20; camera.updateProjectionMatrix();
  controls.update();
  lastFitSize = Math.max(c.oW, c.oD * (current.twin ? 2.5 : 1), c.oH);
}

function updateShadow() {
  const b = sceneBounds();
  const center = b.getCenter(new THREE.Vector3());
  const r = Math.max(0.3, b.getSize(new THREE.Vector3()).length());
  sun.position.copy(center).add(new THREE.Vector3(0.6, 1.6, 0.9).multiplyScalar(r));
  sun.target.position.copy(center);
  const sc = sun.shadow.camera;
  sc.left = sc.bottom = -r; sc.right = sc.top = r;
  sc.near = 0.01; sc.far = r * 4;
  sc.updateProjectionMatrix();
}

function applyXray() {
  const on = document.getElementById('optXray').checked;
  current.box.setXray(on);
  current.twin?.setXray(on);
}
function applyLift() {
  current.product.position.y = lift * (current.c.oH + Math.max(current.c.oD, current.c.oH) * 0.4);
}

// ---------------------------------------------------------------- bảng kết quả
const fmt = n => Math.round(n).toLocaleString('vi-VN');
function renderResult(c) {
  const ok = !state.limit || c.sum <= state.limit;
  const el = document.getElementById('result');
  el.onclick = () => el.classList.toggle('expanded');
  el.innerHTML = `
    <div class="big">${esc(state.label || 'Thùng')}</div>
    <div><b>SIZE: W${fmt(c.oW)} × D${fmt(c.oD)} × H${fmt(c.oH)} mm</b> <span style="color:#7a7067">(phủ bì)</span></div>
    <div>${fmt(c.oW)} + ${fmt(c.oD)} + ${fmt(c.oH)} = <b>${fmt(c.sum)}</b>
      ${state.limit ? (ok ? `<span class="ok">&lt; ${fmt(state.limit)} mm ✓</span>` : `<span class="bad">&gt; ${fmt(state.limit)} mm ✗</span>`) : ''}</div>
    <table>
      <tr><td>Lọt lòng</td><td>${fmt(c.iW)} × ${fmt(c.iD)} × ${fmt(c.iH)} mm</td></tr>
      <tr><td>Bìa</td><td>${BOARDS[state.board].name}</td></tr>
      <tr><td>KL quy đổi</td><td>${c.volW.toFixed(1)} kg (÷${state.div})</td></tr>
      <tr><td>Phôi bìa</td><td>${fmt(c.blankL)} × ${fmt(c.blankW)} mm = ${c.area.toFixed(2)} m²</td></tr>
      ${c.cost ? `<tr><td>Giá bìa ≈</td><td>${fmt(c.cost)} đ/thùng</td></tr>` : ''}
    </table>`;
}
const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

// ---------------------------------------------------------------- bản trải phẳng (SVG)
function dielineSVG(c) {
  const { Lc, Dc, Hc, F, blankL, blankW, t } = c;
  const g = GLUE, hs = Math.max(2, t) / 2, taper = Math.min(g * 0.6, Hc * 0.15);
  const xs = [g, g + Lc, g + Lc + Dc, g + 2 * Lc + Dc, g + 2 * Lc + 2 * Dc];
  const W = 2 * F + Hc, X = xs[4];
  const P = [[g, F], [g, 0]];
  for (let i = 0; i < 4; i++) {
    const r = xs[i + 1];
    if (i < 3) P.push([r - hs, 0], [r - hs, F], [r + hs, F], [r + hs, 0]); else P.push([X, 0]);
  }
  P.push([X, W]);
  for (let i = 3; i >= 0; i--) {
    const l = xs[i];
    if (i > 0) P.push([l + hs, W], [l + hs, F + Hc], [l - hs, F + Hc], [l - hs, W]); else P.push([g, W]);
  }
  P.push([g, F + Hc], [0, F + Hc - taper], [0, F + taper]);
  const pad = Math.max(blankL, blankW) * 0.06;
  const fs = Math.max(blankL, blankW) * 0.022;
  const crease = [
    [g, F, X, F], [g, F + Hc, X, F + Hc],
    ...xs.slice(0, 4).map(x => [x, F, x, F + Hc]),
  ];
  const names = ['W', 'D', 'W', 'D'];
  const widths = [Lc, Dc, Lc, Dc];
  const txt = (x, y, s, extra = '') => `<text x="${x}" y="${y}" font-size="${fs}" text-anchor="middle" dominant-baseline="middle" ${extra}>${s}</text>`;
  let labels = '';
  for (let i = 0; i < 4; i++) {
    const cx = (xs[i] + xs[i + 1]) / 2;
    labels += txt(cx, F + Hc / 2, `${names[i]} ${fmt(widths[i])}`, 'font-weight="700"');
    labels += txt(cx, F / 2, `cánh ${fmt(F)}`, 'fill="#777"');
    labels += txt(cx, F + Hc + F / 2, `cánh ${fmt(F)}`, 'fill="#777"');
  }
  labels += txt(-pad * 0.45, F + Hc / 2, `mép dán ${g}`, `fill="#777" transform="rotate(-90 ${-pad * 0.45} ${F + Hc / 2})"`);
  labels += txt(X / 2, W + pad * 0.55, `Tổng dài phôi ${fmt(blankL)} mm`, 'font-weight="700"');
  labels += txt(X + pad * 0.5, W / 2, `Rộng phôi ${fmt(blankW)} mm`, `font-weight="700" transform="rotate(90 ${X + pad * 0.5} ${W / 2})"`);
  labels += txt(X - xs[4] + xs[4] / 2, -pad * 0.5, `H thân ${fmt(Hc)} mm · ${BOARDS[state.board].name}`, 'fill="#555"');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-pad} ${-pad} ${X + 2 * pad} ${W + 2 * pad}" font-family="Arial, sans-serif">
  <rect x="${-pad}" y="${-pad}" width="${X + 2 * pad}" height="${W + 2 * pad}" fill="#fdfaf5"/>
  <polygon points="${P.map(p => p.join(',')).join(' ')}" fill="#e8cfa9" stroke="#d0241b" stroke-width="2" vector-effect="non-scaling-stroke"/>
  ${crease.map(([a, b, c2, d]) => `<line x1="${a}" y1="${b}" x2="${c2}" y2="${d}" stroke="#1f5fbf" stroke-width="1.5" stroke-dasharray="8 5" vector-effect="non-scaling-stroke"/>`).join('')}
  ${labels}
</svg>`;
}

// ---------------------------------------------------------------- giao diện
const boardSel = document.querySelector('[data-key=board]');
for (const [k, b] of Object.entries(BOARDS)) boardSel.add(new Option(b.name, k));

let timer = 0;
function scheduleRebuild() { clearTimeout(timer); timer = setTimeout(rebuild, 200); }

function syncInputs() {
  document.querySelectorAll('[data-key]').forEach(el => {
    const k = el.dataset.key;
    if (el.type === 'checkbox') el.checked = !!state[k]; else el.value = state[k];
  });
}
document.querySelectorAll('[data-key]').forEach(el => {
  el.addEventListener(el.type === 'text' || el.type === 'number' ? 'input' : 'change', () => {
    const k = el.dataset.key;
    let v = el.type === 'checkbox' ? el.checked : el.value;
    if (NUM_KEYS.includes(k)) {
      v = parseFloat(v);
      if (!isFinite(v)) return;
      const min = parseFloat(el.min); if (isFinite(min) && v < min) return;
      const max = parseFloat(el.max); if (isFinite(max)) v = Math.min(v, max);
      if (['nw', 'nd', 'nh'].includes(k)) v = Math.max(1, Math.round(v));
    }
    state[k] = v;
    scheduleRebuild();
  });
});
document.querySelectorAll('[data-preset]').forEach(b => b.addEventListener('click', () => {
  Object.assign(state, PRESETS[b.dataset.preset]);
  syncInputs();
  lastFitSize = 0;
  rebuild();
}));

const openSlider = document.getElementById('openSlider');
openSlider.addEventListener('input', () => { openCur = openTarget = +openSlider.value; current.box.setOpen(openCur); });
document.getElementById('btnOpen').onclick = () => { openTarget = 1; };
document.getElementById('btnClose').onclick = () => { openTarget = 0; lift = 0; document.getElementById('liftSlider').value = 0; applyLift(); };
document.getElementById('liftSlider').addEventListener('input', e => {
  lift = +e.target.value;
  if (lift > 0 && openTarget < 1) openTarget = 1;
  applyLift();
});
document.getElementById('optDims').onchange = e => { current.dims.visible = e.target.checked; };
document.getElementById('optXray').onchange = applyXray;
document.getElementById('optTwin').onchange = () => { lastFitSize = 0; rebuild(); };
document.getElementById('optSpin').onchange = e => { controls.autoRotate = e.target.checked; };
document.getElementById('btnFit').onclick = fitView;

document.getElementById('btnPng').onclick = () => {
  renderer.render(scene, camera);
  const a = document.createElement('a');
  a.download = `thung-${fmt(current.c.oW)}x${fmt(current.c.oD)}x${fmt(current.c.oH)}.png`.replace(/\./g, '');
  a.href = renderer.domElement.toDataURL('image/png');
  a.click();
};
document.getElementById('btnLink').onclick = async () => {
  writeHash();
  try { await navigator.clipboard.writeText(location.href); toast('Đã copy link cấu hình'); }
  catch { prompt('Copy link:', location.href); }
};
const modal = document.getElementById('modal');
document.getElementById('btnDieline').onclick = () => {
  document.getElementById('dieline').innerHTML = dielineSVG(current.c);
  modal.classList.remove('hidden');
};
document.getElementById('btnModalClose').onclick = () => modal.classList.add('hidden');
modal.addEventListener('click', e => { if (e.target === modal) modal.classList.add('hidden'); });
document.getElementById('btnSvg').onclick = () => {
  const blob = new Blob([dielineSVG(current.c)], { type: 'image/svg+xml' });
  const a = document.createElement('a');
  a.download = `dieline-${Math.round(current.c.iW)}x${Math.round(current.c.iD)}x${Math.round(current.c.iH)}.svg`;
  a.href = URL.createObjectURL(blob);
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};

let toastTimer = 0;
function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.remove('hidden');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.add('hidden'), 1800);
}

function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * renderer.getPixelRatio()) || canvas.height !== Math.round(h * renderer.getPixelRatio())) {
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
}

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  resize();
  if (openCur !== openTarget) {
    const step = dt / 1.6;
    openCur = openTarget > openCur ? Math.min(openTarget, openCur + step) : Math.max(openTarget, openCur - step);
    current.box.setOpen(openCur);
    openSlider.value = openCur;
  }
  controls.update();
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}

syncInputs();
resize();
rebuild();
requestAnimationFrame(loop);
window.__app = { get cam(){return [camera.position.toArray(), controls.target.toArray(), camera.aspect, camera.near, camera.far];}, state, calc, get current() { return current; } };
