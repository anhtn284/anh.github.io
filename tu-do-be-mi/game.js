/* Tủ Đồ Bé Nhót – luồng chơi */
'use strict';
(() => {
  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));
  const rnd = a => a[Math.floor(Math.random() * a.length)];
  const clone = o => JSON.parse(JSON.stringify(o));
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const coinHTML = n => `<i class="coin"></i>${n}`;
  document.getElementById('gdefs').insertAdjacentHTML('beforeend', Art.defs());   // gradient mắt, tóc, má hồng

  /* ---------------- LƯU TRỮ ---------------- */
  const KEY = 'tudobemi_v1';
  const DEF = {
    v: 2, coins: DATA.COIN.start, stars: {}, stickers: [], unlocked: [], seen: [], album: [], lastGift: '', freeScene: 'dream', shopSeen: false,
    outfit: { hair: 'ribbon', hairColor: 'gold', dress: 'basic', top: null, bottom: null, shoes: 'maryjane', head: null, hand: 'bunnyplush' },
    opt: { voice: true, voiceId: '', music: false, sfx: true, brk: 15 },
  };
  const totalStars = () => Object.values(S.stars).reduce((a, b) => a + b, 0);
  function load() {
    let d = {};
    try { d = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
    const s = Object.assign(clone(DEF), d);
    s.opt = Object.assign(clone(DEF.opt), d.opt || {});
    s.outfit = Object.assign(clone(DEF.outfit), d.outfit || {});
    if (!d.v || d.v < 2) {                     // bản cũ: đổi sao đã có thành xu, mở váy quà mới cho thử thách đã 3 sao
      s.v = 2;
      s.coins = DATA.COIN.start + Object.values(s.stars).reduce((a, b) => a + b, 0) * DATA.COIN.perStar;
      DATA.STAGES.forEach(st => { if (s.stars[st.id] >= 3 && !s.unlocked.includes(st.reward[1])) s.unlocked.push(st.reward[1]); });
    }
    return s;
  }
  let S = load();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
  const paid = it => !!(it.reward || it.price);
  const owns = it => !paid(it) || S.unlocked.includes(it.id);
  const isNew = it => (paid(it) || it.gift) && owns(it) && !S.seen.includes(it.id);

  // Mặc một món lên bộ đồ o (váy liền thay cho áo + quần và ngược lại)
  function equip(o, cat, id, toggle = true) {
    if (cat === 'dress') { o.dress = id; o.top = o.bottom = null; }
    else if (cat === 'top' || cat === 'bottom') { o[cat] = id; o.dress = null; o.top = o.top || (id === 'overalls' ? 'blouse' : 'tee'); o.bottom = o.bottom || 'jeans'; }
    else o[cat] = (toggle && o[cat] === id) ? null : id;
  }

  /* ---------------- ÂM THANH & GIỌNG ---------------- */
  const sfx = (n, a) => { if (S.opt.sfx) Snd.play(n, a); };
  Voice.setEnabled(S.opt.voice); Voice.setPref(S.opt.voiceId);
  function say(html, voice) {
    Voice.say(voice !== undefined ? voice : html.replace(/<[^>]+>/g, ' '));
    const b = cur.screen === 'play' ? $('#bubble') : cur.screen === 'shop' ? $('#shopBubble') : null;
    if (!b) return;
    b.innerHTML = html; b.classList.remove('hidden');
    b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
    clearTimeout(say.t); say.t = setTimeout(() => b.classList.add('hidden'), 5600);
  }
  let audioReady = false;
  document.addEventListener('pointerdown', () => {
    if (audioReady) return;
    audioReady = true; Snd.ensure(); Voice.setPref(S.opt.voiceId);
    if (S.opt.music) Snd.setMusic(true);
  }, { capture: true });

  /* ---------------- NỀN & THỜI TIẾT ---------------- */
  function setScene(id) { $('#bg').innerHTML = Art.scene(id); }
  function setWeather(type) {
    const w = $('#weather'); w.className = type || ''; w.innerHTML = '';
    if (!type) return;
    const n = type === 'rain' ? 70 : type === 'snow' ? 45 : 30;
    for (let i = 0; i < n; i++) {
      const e = document.createElement('i');
      e.style.left = (Math.random() * 110) + '%';
      e.style.animationDelay = (-Math.random() * 6) + 's';
      if (type === 'snow') { const s = 5 + Math.random() * 8; e.style.width = e.style.height = s + 'px'; e.style.animationDuration = (4 + Math.random() * 5) + 's'; }
      if (type === 'sparkle') e.style.top = (Math.random() * 100) + '%';
      w.appendChild(e);
    }
  }

  /* ---------------- PHÁO GIẤY & HIỆU ỨNG ---------------- */
  const fx = $('#fx'), g = fx.getContext('2d');
  let parts = [], fxOn = false;
  function confetti(n = 120) {
    const dpr = Math.min(2, devicePixelRatio || 1);
    fx.width = innerWidth * dpr; fx.height = innerHeight * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cols = ['#ff7eb6', '#ffd94a', '#8fd6ff', '#7fdc6f', '#b9a3ff', '#ffa64d'];
    for (let i = 0; i < n; i++) parts.push({
      x: innerWidth / 2 + (Math.random() - .5) * 120, y: innerHeight * .35,
      vx: (Math.random() - .5) * 14, vy: -6 - Math.random() * 10, r: Math.random() * 6.28, vr: (Math.random() - .5) * .3,
      c: rnd(cols), s: 6 + Math.random() * 7, shape: Math.random() < .3 ? 'heart' : 'rect', life: 0,
    });
    if (!fxOn) { fxOn = true; requestAnimationFrame(tickFx); }
  }
  function tickFx() {
    g.clearRect(0, 0, innerWidth, innerHeight);
    parts.forEach(p => {
      p.vy += .32; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.r += p.vr; p.life++;
      g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c;
      if (p.shape === 'heart') { g.font = p.s * 2.4 + 'px sans-serif'; g.fillText('♥', -p.s, p.s); }
      else g.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * .66);
      g.restore();
    });
    parts = parts.filter(p => p.y < innerHeight + 40 && p.life < 400);
    if (parts.length) requestAnimationFrame(tickFx); else { fxOn = false; g.clearRect(0, 0, innerWidth, innerHeight); }
  }
  function sparkleAt(el, box) {
    if (!el) return;
    const r = el.getBoundingClientRect(), pr = box.getBoundingClientRect();
    for (let i = 0; i < 9; i++) {
      const s = document.createElement('span');
      s.textContent = rnd(['✨', '💖', '⭐', '✨', '🌸']);
      s.style.left = (r.left - pr.left + r.width / 2 - 13) + 'px';
      s.style.top = (r.top - pr.top + r.height * .45) + 'px';
      const a = Math.random() * 6.28, d = 60 + Math.random() * 90;
      s.style.setProperty('--dx', Math.cos(a) * d + 'px'); s.style.setProperty('--dy', Math.sin(a) * d + 'px');
      box.appendChild(s); setTimeout(() => s.remove(), 950);
    }
  }
  function flash() { const f = $('#flash'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); }
  function toast(t) { const e = $('#rotateHint'); e.textContent = t; e.classList.remove('hidden'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.add('hidden'), 2200); }
  function renderCoins(bump) {
    $$('.coinN').forEach(e => { e.textContent = S.coins; if (bump) { const p = e.parentNode; p.classList.remove('bump'); void p.offsetWidth; p.classList.add('bump'); } });
  }
  function bounce(el, cls = 'bounce') { el.classList.remove('bounce', 'spin'); void el.offsetWidth; el.classList.add(cls); }

  /* ---------------- ĐIỀU HƯỚNG ---------------- */
  const cur = { screen: 'home', mode: null, stage: null, o: null, tab: 'dress', idle: null, hinted: false };
  function show(id) {
    cur.screen = id;
    $$('.screen').forEach(s => s.classList.toggle('active', s.id === id));
    clearTimeout(cur.idle);
    renderCoins();
    if (id === 'home') renderHome();
    if (id === 'map') renderMap();
    if (id === 'book') renderBook();
    if (id === 'album') renderAlbum();
    if (id !== 'play' && id !== 'shop') { setScene(id === 'map' ? 'castle' : 'dream'); setWeather(id === 'map' ? 'sparkle' : null); }
  }
  $$('[data-go]').forEach(b => b.addEventListener('click', () => { sfx('tap'); show(b.dataset.go); }));

  /* ---------------- MÀN HÌNH CHÍNH ---------------- */
  function renderHome() {
    $('#homeDoll').innerHTML = Art.doll(S.outfit, { mood: 'happy' });
    $('#homeStars').textContent = `⭐ ${totalStars()} / 24`;
    $('#btnGift').classList.toggle('hidden', S.lastGift === today());
    $('#btnShop').classList.toggle('call', !S.shopSeen);
  }
  $('#homeDoll').addEventListener('click', () => {
    bounce($('#homeDoll'));
    sfx('sparkle'); Voice.say(rnd(['Chào bé! Mình là Nhót!', 'Bé chọn váy cho Nhót nhé!', 'Hôm nay mình chơi gì nhỉ?']));
  });
  $('#btnPlay').addEventListener('click', () => { sfx('pop'); show('map'); Voice.say('Bé chọn một thử thách nhé! Làm xong là được xu tim đó!'); });
  $('#btnFree').addEventListener('click', () => { sfx('pop'); startFree(); });
  $('#btnShop').addEventListener('click', () => { sfx('pop'); openShop(); });
  $('#btnBook').addEventListener('click', () => { sfx('pop'); show('book'); Voice.say('Sổ hình dán của bé nè!'); });
  $('#btnAlbum').addEventListener('click', () => { sfx('pop'); show('album'); Voice.say('Album ảnh của Nhót nè!'); });

  /* ---------------- BẢN ĐỒ ---------------- */
  const stageOpen = i => i === 0 || (S.stars[DATA.STAGES[i - 1].id] || 0) > 0;
  function renderMap() {
    $('#mapStars').textContent = `⭐ ${totalStars()} / 24`;
    const firstTodo = DATA.STAGES.findIndex((s, i) => stageOpen(i) && !S.stars[s.id]);
    $('#mapPath').innerHTML = DATA.STAGES.map((s, i) => {
      const st = S.stars[s.id] || 0, open = stageOpen(i);
      const [rc, rid] = s.reward;
      const prize = st >= 3 ? '✅' : open ? Art.itemThumb(rc, rid) : '🎁';
      return `<button class="node ${open ? '' : 'locked'} ${i === firstTodo ? 'current' : ''}" data-i="${i}">
        <span class="num">${i + 1}</span><span class="prize">${prize}</span>
        <span class="ico">${s.icon}</span><span class="nm">${s.name}</span>
        <span class="st">${[0, 1, 2].map(k => `<span class="${k < st ? '' : 'off'}">⭐</span>`).join('')}</span></button>`;
    }).join('');
    $$('#mapPath .node').forEach(n => n.addEventListener('click', () => {
      const i = +n.dataset.i;
      if (!stageOpen(i)) { sfx('lock'); Voice.say('Bé làm xong thử thách trước là mở được nhé!'); return; }
      sfx('pop'); startStage(i);
    }));
    const c = $('#mapPath .current'); if (c) setTimeout(() => c.scrollIntoView({ block: 'center', behavior: 'smooth' }), 50);
  }

  /* ---------------- PHÒNG THAY ĐỒ ---------------- */
  function startStage(i) {
    const st = DATA.STAGES[i];
    cur.mode = 'stage'; cur.stage = st; cur.hinted = false;
    cur.o = { hair: S.outfit.hair, hairColor: S.outfit.hairColor, dress: 'basic', top: null, bottom: null, shoes: null, head: null, hand: null };
    cur.tab = 'dress';
    setScene(st.scene); setWeather(st.weather);
    $('#themeBadge').textContent = `${st.icon} ${st.name}`;
    $('#btnSnap').classList.add('hidden');
    show('play'); renderPlay();
    setTimeout(intro, 250);
  }
  function intro() {
    const st = cur.stage; if (!st) return;
    say(`<span class="clue">${st.clue}</span>${st.intro}`, st.intro);
    armIdle();
  }
  function startFree() {
    cur.mode = 'free'; cur.stage = null; cur.o = clone(S.outfit); cur.tab = 'dress';
    setScene(S.freeScene); setWeather(null);
    $('#themeBadge').textContent = '👗 Tự do';
    $('#btnSnap').classList.remove('hidden');
    show('play'); renderPlay();
    setTimeout(() => say('Bé thích mặc gì cho Nhót cũng được! Bấm máy ảnh để chụp hình nhé!'), 250);
  }
  $('#btnBack').addEventListener('click', () => {
    sfx('tap'); Voice.say('');
    if (cur.mode === 'free') { S.outfit = clone(cur.o); save(); show('home'); } else show('map');
  });
  $('#btnMusic').addEventListener('click', () => { S.opt.music = !S.opt.music; save(); Snd.setMusic(S.opt.music); syncMusicBtn(); sfx('tap'); });
  const syncMusicBtn = () => $('#btnMusic').classList.toggle('off', !S.opt.music);
  $('#mascot').addEventListener('click', () => {
    sfx('tap');
    if (cur.mode === 'stage') intro();
    else say(rnd(['Nhót xinh quá đi!', 'Bé thử đổi màu tóc xem!', 'Bấm vào hình nền để đổi cảnh nhé!', 'Chụp một tấm ảnh thật đẹp nào!', 'Muốn váy mới thì ghé cửa hàng nhé!']));
  });

  const tagOK = (cat, id) => {
    if (!cur.stage || !id) return false;
    const it = DATA.find(cat, id); return !!it && it.tags.includes(cur.stage.id);
  };
  const dressOK = o => o.dress ? tagOK('dress', o.dress) : !!(o.top && o.bottom && tagOK('top', o.top) && tagOK('bottom', o.bottom));
  const slotOK = c => c === 'dress' ? dressOK(cur.o) : tagOK(c, cur.o[c]);
  const tabDone = t => t === 'dress' ? !!cur.o.dress && tagOK('dress', cur.o.dress) : t === 'clothes' ? !cur.o.dress && dressOK(cur.o) : tagOK(t, cur.o[t]);
  const slotTab = c => c === 'dress' ? 'dress' : c;

  function renderPlay() {
    renderDoll();
    $('#mascot').innerHTML = Art.mochi();
    const cats = DATA.CATS.slice();
    if (cur.mode === 'free') cats.push({ id: 'scene', icon: '🏞️', name: 'Cảnh' });
    $('#tabs').innerHTML = cats.map(c => `<button class="tab" data-t="${c.id}" aria-label="${c.name}">${c.icon}</button>`).join('');
    $$('#tabs .tab').forEach(t => t.addEventListener('click', () => { sfx('tap'); cur.tab = t.dataset.t; renderTabs(); renderItems(); armIdle(); }));
    renderTabs(); renderItems(); updateDone();
  }
  function renderDoll(mood) { $('#doll').innerHTML = Art.doll(cur.o, { mood: mood || 'smile' }); }
  function renderTabs() {
    $$('#tabs .tab').forEach(t => {
      t.classList.toggle('on', t.dataset.t === cur.tab);
      t.classList.toggle('done', cur.mode === 'stage' && tabDone(t.dataset.t));
      t.classList.remove('hint');
    });
  }
  function itemCard(cat, it, on) {
    const lk = !owns(it);
    return `<button class="item ${on ? 'on' : ''} ${lk ? 'locked' : ''} ${isNew(it) ? 'new' : ''}" data-cat="${cat}" data-id="${it.id}" aria-label="${it.name}">${Art.itemThumb(cat, it.id)}</button>`;
  }
  // Trong tủ đồ: đồ của bé + váy quà thử thách (khóa); đồ cửa hàng chưa mua thì có ô 🛍️ dẫn tới cửa hàng
  const wardrobe = cat => DATA.ITEMS[cat].filter(it => owns(it) || it.reward);
  function shopLink(cat) {
    if (cur.mode !== 'free' || !DATA.ITEMS[cat].some(it => it.price && !owns(it))) return '';
    return `<button class="item shopLink" data-shop="${cat}" aria-label="Cửa hàng">🛍️</button>`;
  }
  function renderItems() {
    const box = $('#items'), t = cur.tab, o = cur.o;
    let html = '';
    if (t === 'hair') {
      html = Object.keys(Art.HAIR).map(h => `<button class="item ${o.hair === h ? 'on' : ''}" data-hair="${h}" aria-label="${Art.HAIR[h].name}">${Art.hairThumb(h, o.hairColor)}</button>`).join('') +
        '<span class="sep"></span>' +
        Object.entries(Art.HAIR_COLORS).map(([k, c]) => `<button class="item color ${o.hairColor === k ? 'on' : ''}" data-color="${k}" aria-label="Tóc ${c.name}"><span class="swatch" style="background:${c.b}"></span></button>`).join('');
    } else if (t === 'scene') {
      html = Object.keys(Art.SCENES).map(k => `<button class="item ${S.freeScene === k ? 'on' : ''}" data-scene="${k}" aria-label="${Art.SCENES[k].name}" style="padding:0;overflow:hidden">${Art.scene(k)}</button>`).join('');
    } else if (t === 'clothes') {
      html = wardrobe('top').map(it => itemCard('top', it, !o.dress && o.top === it.id)).join('') + '<span class="sep"></span>' +
        wardrobe('bottom').map(it => itemCard('bottom', it, !o.dress && o.bottom === it.id)).join('');
    } else {
      if (t !== 'dress') html += `<button class="item none ${o[t] ? '' : 'on'}" data-cat="${t}" data-id="" aria-label="Bỏ ra">✖</button>`;
      html += wardrobe(t).map(it => itemCard(t, it, o[t] === it.id)).join('') + shopLink(t);
    }
    box.innerHTML = html;
    box.scrollLeft = 0; box.scrollTop = 0;
    $$('#items .item').forEach(b => b.addEventListener('click', () => pick(b)));
  }
  function markOn() {
    const o = cur.o;
    $$('#items .item').forEach(x => {
      const d = x.dataset;
      const on = d.hair ? d.hair === o.hair : d.color ? d.color === o.hairColor : d.scene ? d.scene === S.freeScene :
        d.cat === 'top' || d.cat === 'bottom' ? !o.dress && o[d.cat] === d.id : d.cat ? (d.id || null) === o[d.cat] : false;
      x.classList.toggle('on', on); x.classList.remove('hint');
    });
  }

  function pick(b) {
    armIdle();
    const d = b.dataset, cat = d.cat || cur.tab;
    if (d.shop) { sfx('pop'); S.outfit = clone(cur.o); save(); openShop(d.shop); return; }
    if (d.hair) { cur.o.hair = d.hair; S.outfit.hair = d.hair; }
    else if (d.color) { cur.o.hairColor = d.color; S.outfit.hairColor = d.color; renderItems(); }
    else if (d.scene) { S.freeScene = d.scene; setScene(S.freeScene); }
    else {
      const id = d.id || null, it = id && DATA.find(cat, id);
      if (it && !owns(it)) {
        sfx('lock');
        const st = DATA.STAGES.find(s => s.reward[1] === id);
        if (st) say(`🔒 ${st.icon} Bé được ba sao ở thử thách ${st.name} là có ${it.name} nhé!`);
        else say(`🛍️ ${cap(it.name)} có trong cửa hàng nhé!`);
        return;
      }
      if (it && isNew(it)) { S.seen.push(id); b.classList.remove('new'); }
      equip(cur.o, cat, id);
    }
    save(); markOn();
    renderDoll('happy'); bounce($('#doll')); sparkleAt($('#doll svg'), $('#sparkles'));
    clearTimeout(pick.m); pick.m = setTimeout(() => renderDoll(), 1300);
    const id = d.id;
    if (cur.mode === 'stage' && id && tagOK(cat, id)) {
      sfx('right');
      const slot = (cat === 'top' || cat === 'bottom') ? 'dress' : cat;
      renderTabs(); updateDone();
      if (!slotOK(slot)) { say(`${rnd(DATA.RIGHT)} ${cap(DATA.find(cat, id).name)}! Giờ chọn ${cat === 'top' ? 'quần hoặc chân váy' : 'áo'} nữa nhé!`); return; }
      say(`${rnd(DATA.RIGHT)} ${cap(DATA.find(cat, id).name)}!`);
      const next = DATA.SCORED.find(c => !slotOK(c));
      clearTimeout(pick.adv);
      const from = cur.tab;
      if (next) pick.adv = setTimeout(() => { if (cur.screen === 'play' && cur.tab === from) { cur.tab = slotTab(next); renderTabs(); renderItems(); pulseTab(cur.tab); } }, 1100);
      else setTimeout(() => say('Xong rồi! Bé bấm nút xanh để Nhót đi trình diễn nhé!'), 1300);
    } else {
      sfx('pop');
      if (Math.random() < .45 || cur.tab === 'hair') say(rnd(DATA.PRAISE));
      renderTabs(); updateDone();
    }
  }
  function pulseTab(id) { const t = $(`#tabs .tab[data-t="${id}"]`); if (t) { t.classList.add('hint'); setTimeout(() => t.classList.remove('hint'), 2400); } }
  function updateDone() {
    const all = cur.mode === 'stage' && DATA.SCORED.every(slotOK);
    $('#btnDone').classList.toggle('ready', all || cur.mode === 'free');
  }

  // Gợi ý khi bé chưa biết chọn gì (sau 8 giây không chạm)
  function armIdle() {
    clearTimeout(cur.idle);
    if (cur.mode !== 'stage') return;
    cur.idle = setTimeout(giveHint, 8000);
  }
  function giveHint() {
    if (cur.screen !== 'play' || cur.mode !== 'stage' || !$('#result').classList.contains('hidden')) return;
    const t = cur.tab, o = cur.o;
    const slot = t === 'clothes' ? 'dress' : t;
    let good = [];
    if (DATA.SCORED.includes(slot) && !slotOK(slot)) {
      good = $$('#items .item').filter(b => b.dataset.id && !b.classList.contains('locked') && tagOK(b.dataset.cat, b.dataset.id) &&
        !((b.dataset.cat === 'top' || b.dataset.cat === 'bottom') && !o.dress && tagOK(b.dataset.cat, o[b.dataset.cat])));
    }
    if (good.length) {
      good.forEach(b => b.classList.add('hint'));
      good[0].scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
      say(cur.hinted ? '✨ Món đang lắc lư nè!' : `✨ ${cur.stage.icon} Bé thử chọn món đang lắc lư xem!`);
    } else {
      const next = DATA.SCORED.find(c => !slotOK(c));
      if (next) { pulseTab(slotTab(next)); say('👆 Bé bấm vào ô đang lắc lư nhé!'); }
      else { $('#btnDone').classList.add('ready'); say('Bấm nút xanh ✔ nhé!'); }
    }
    cur.hinted = true;
    cur.idle = setTimeout(giveHint, 12000);
  }

  /* ---------------- XONG / CHẤM SAO ---------------- */
  $('#btnDone').addEventListener('click', () => {
    clearTimeout(cur.idle); clearTimeout(pick.adv);
    if (cur.mode === 'free') { S.outfit = clone(cur.o); save(); sfx('tada'); confetti(80); Voice.say('Nhót đẹp quá! Cảm ơn bé!'); setTimeout(() => show('home'), 700); return; }
    finishStage();
  });
  $('#btnSnap').addEventListener('click', () => {
    sfx('shutter'); flash(); addPhoto(S.freeScene, null); toast('📸 Đã lưu vào Album!'); Voice.say('Tách! Ảnh đẹp quá!');
    renderDoll('happy'); bounce($('#doll')); setTimeout(() => renderDoll(), 1200);
  });
  function addPhoto(scene, stage) {
    S.album.unshift({ o: clone(cur.o), scene, stage, t: Date.now() });
    S.album = S.album.slice(0, 30); save();
  }
  function photoHTML(p, mood = 'happy') {
    return `<div class="ph-bg">${Art.scene(p.scene)}</div><div class="ph-doll">${Art.doll(p.o, { mood })}</div>`;
  }

  let pendingGift = null;
  function finishStage() {
    const st = cur.stage;
    const ok = DATA.SCORED.map(slotOK);
    const n = ok.filter(Boolean).length, stars = n >= 4 ? 3 : n >= 2 ? 2 : 1;
    sfx('whoosh'); renderDoll('happy'); bounce($('#doll'), 'spin');
    Voice.say('Nhót đi trình diễn nè!');
    setTimeout(() => {
      sfx('shutter'); flash(); addPhoto(st.scene, st.id);
      const prev = S.stars[st.id] || 0;
      if (stars > prev) S.stars[st.id] = stars;
      const earn = stars * DATA.COIN.perStar + (stars === 3 && prev < 3 ? DATA.COIN.first3 : 0);
      S.coins += earn;
      const gift = { stickers: [], items: [] };
      if (!S.stickers.includes(st.sticker)) { S.stickers.push(st.sticker); gift.stickers.push(st.sticker); }
      if (stars === 3 && !S.stickers.includes(st.gold)) { S.stickers.push(st.gold); gift.stickers.push(st.gold); }
      if (stars === 3 && !S.unlocked.includes(st.reward[1])) { S.unlocked.push(st.reward[1]); gift.items.push(st.reward); }
      pendingGift = (gift.stickers.length || gift.items.length) ? gift : null;
      save();
      showResult(stars, ok, earn);
    }, 1150);
  }
  function showResult(stars, ok, earn) {
    const st = cur.stage, o = cur.o;
    $('#resPhoto').innerHTML = photoHTML({ o, scene: st.scene });
    $('#judges').innerHTML = ['🐱', '🐰', '🐻'].map(j => `<span>${j}<b></b></span>`).join('');
    $('#resStars').innerHTML = [0, 1, 2].map(() => '<span>⭐</span>').join('');
    $('#resCheck').innerHTML = DATA.SCORED.map((c, i) => {
      const thumb = ok[i] ? (c === 'dress' && !o.dress ? Art.itemThumb('top', o.top) : Art.itemThumb(c, o[c])) : Art.itemThumb(c, st.ideal[c]);
      return `<div class="chk ${ok[i] ? 'ok' : 'miss'}" data-c="${c}">${thumb}</div>`;
    }).join('');
    const rc = $('#resCoins'); rc.innerHTML = coinHTML('+0'); rc.classList.remove('in');
    $('#resRetry').style.animation = stars < 3 ? 'breathe 1.1s ease-in-out infinite' : '';
    $('#result').classList.remove('hidden');
    $$('#judges span').forEach((j, i) => setTimeout(() => { j.classList.add('up'); j.querySelector('b').textContent = i < stars ? '💖' : '🌸'; sfx('pop'); }, 300 + i * 280));
    $$('#resStars span').forEach((s, i) => setTimeout(() => {
      s.classList.add('in'); if (i >= stars) s.classList.add('off'); else sfx('star', i);
    }, 1200 + i * 380));
    setTimeout(() => {   // đếm xu tăng dần
      rc.classList.add('in');
      let k = 0; const step = Math.max(1, Math.round(earn / 10));
      const iv = setInterval(() => {
        k = Math.min(earn, k + step); rc.innerHTML = coinHTML('+' + k); sfx('coin');
        if (k >= earn) { clearInterval(iv); renderCoins(true); }
      }, 90);
    }, 2300);
    setTimeout(() => {
      confetti(stars === 3 ? 180 : 90);
      const c = ` Bé được ${earn} xu tim!`;
      if (stars === 3) { sfx('tada'); Voice.say('Tuyệt vời! Ba ngôi sao!' + c); }
      else if (stars === 2) Voice.say('Giỏi lắm! Hai ngôi sao!' + c + ' Đổi thêm món có dấu hỏi để được ba sao nhé!');
      else Voice.say('Nhót thích lắm!' + c + ' Chơi lại, chọn các món có dấu hỏi để được nhiều sao hơn nha!');
    }, 3300);
  }
  $('#resCheck').addEventListener('click', e => {
    const c = e.target.closest('.chk'); if (!c) return;
    const k = c.dataset.c, o = cur.o;
    if (c.classList.contains('ok')) {
      const nm = k === 'dress' && !o.dress ? `${DATA.find('top', o.top).name} và ${DATA.find('bottom', o.bottom).name}` : DATA.find(k, o[k]).name;
      Voice.say(`${cap(nm)}, đúng rồi!`);
    } else Voice.say(`${cur.stage.name} thì nên chọn ${DATA.find(k, cur.stage.ideal[k]).name} nhé!`);
    sfx('tap');
  });
  $('#resRetry').addEventListener('click', () => {
    sfx('pop'); $('#result').classList.add('hidden');
    const after = () => {
      const miss = DATA.SCORED.find(c => !slotOK(c));
      cur.tab = miss ? slotTab(miss) : 'dress';
      renderPlay(); say('Mình thử lại nào! Chọn món đang lắc lư nhé!');
      if (miss) setTimeout(giveHint, 1500); else armIdle();
    };
    if (pendingGift) openGift(pendingGift, after); else after();
  });
  $('#resNext').addEventListener('click', () => {
    sfx('pop'); $('#result').classList.add('hidden');
    const after = () => show('map');
    if (pendingGift) openGift(pendingGift, after); else after();
  });

  /* ---------------- MỞ QUÀ ---------------- */
  let giftDone = null;
  function openGift(gift, done) {
    pendingGift = null; giftDone = done;
    $('#giftTitle').textContent = 'Bé có quà nè! 🎉';
    $('#giftBox').classList.remove('open', 'hidden');
    $('#giftContent').innerHTML = ''; $('#giftOk').classList.add('hidden');
    $('#giftOv').classList.remove('hidden');
    $('#giftBox').onclick = () => revealGift(gift);
    sfx('sparkle'); Voice.say('Bé có quà nè! Bấm vào hộp quà để mở nhé!');
  }
  function revealGift(gift) {
    $('#giftBox').onclick = null; $('#giftBox').classList.add('open'); sfx('gift');
    setTimeout(() => {
      $('#giftBox').classList.add('hidden');
      let html = '', words = [];
      gift.items.forEach(([c, id]) => { html += `<div class="prizeItem">${Art.itemThumb(c, id)}</div>`; words.push(DATA.find(c, id).name + ' mới'); });
      gift.stickers.forEach(id => {
        const s = DATA.STICKERS.find(x => x.id === id);
        html += `<div class="sticker ${s.gold ? 'gold' : ''}"><span class="e">${s.e}</span></div>`; words.push('hình dán ' + s.name);
      });
      if (gift.coins) { html += `<div class="coinPrize">${coinHTML('+' + gift.coins)}</div>`; words.push(gift.coins + ' xu tim'); S.coins += gift.coins; save(); renderCoins(true); }
      html += `<div class="label">${gift.items.length ? '👗 Váy mới trong tủ đồ!' : '✨ Quà của bé!'}</div>`;
      $('#giftContent').innerHTML = html;
      $('#giftOk').classList.remove('hidden');
      confetti(140);
      Voice.say('Woa! Bé nhận được ' + words.join(' và ') + '!');
    }, 450);
  }
  $('#giftOk').addEventListener('click', () => {
    sfx('pop'); $('#giftOv').classList.add('hidden');
    const d = giftDone; giftDone = null; if (d) d();
  });
  $('#btnGift').addEventListener('click', () => {
    const left = DATA.STICKERS.filter(s => s.daily && !S.stickers.includes(s.id));
    const gift = { stickers: [], items: [], coins: DATA.COIN.daily };
    if (left.length) { const s = rnd(left); S.stickers.push(s.id); gift.stickers.push(s.id); }
    S.lastGift = today(); save();
    openGift(gift, () => renderHome());
  });

  /* ---------------- CỬA HÀNG ---------------- */
  const shop = { tab: 'dress', sel: null, o: null };
  function openShop(tab) {
    shop.tab = DATA.SHOP_CATS.some(c => c.id === tab) ? tab : 'dress'; shop.sel = null; shop.o = clone(S.outfit);
    S.shopSeen = true; save();
    setScene('shop'); setWeather(null);
    show('shop');
    $('#shopMascot').innerHTML = Art.mochi();
    $('#shopTabs').innerHTML = DATA.SHOP_CATS.map(c => `<button class="tab" data-t="${c.id}" aria-label="${c.name}">${c.icon}</button>`).join('');
    $$('#shopTabs .tab').forEach(t => t.addEventListener('click', () => { sfx('tap'); shop.tab = t.dataset.t; renderShop(); }));
    renderShop(); renderShopDoll();
    setTimeout(() => say('Chào mừng bé đến cửa hàng! Chạm vào váy để Nhót mặc thử nhé!'), 250);
  }
  const shopList = cat => DATA.ITEMS[cat].filter(it => it.price || it.reward)
    .sort((a, b) => (a.reward ? 999 : a.price) - (b.reward ? 999 : b.price));
  function renderShop() {
    $$('#shopTabs .tab').forEach(t => t.classList.toggle('on', t.dataset.t === shop.tab));
    const cat = shop.tab;
    $('#shopItems').innerHTML = shopList(cat).map(it => {
      const have = owns(it), sel = shop.sel && shop.sel.id === it.id;
      const tag = have ? '<span class="price own">✔</span>' : it.reward ? '<span class="price star">⭐</span>' :
        `<span class="price ${S.coins >= it.price ? 'can' : ''}">${coinHTML(it.price)}</span>`;
      return `<button class="item ${sel ? 'on' : ''}" data-cat="${cat}" data-id="${it.id}" aria-label="${it.name}">${Art.itemThumb(cat, it.id)}${tag}</button>`;
    }).join('');
    $$('#shopItems .item').forEach(b => b.addEventListener('click', () => shopPick(b.dataset.cat, b.dataset.id)));
    updateBuy();
  }
  function renderShopDoll(mood) { $('#shopDoll').innerHTML = Art.doll(shop.o, { mood: mood || 'smile' }); }
  function needBar(have, price) { return `<span class="need"><i style="width:${Math.min(100, Math.round(have / price * 100))}%"></i></span>`; }
  function shopPick(cat, id) {
    const it = DATA.find(cat, id);
    shop.sel = { cat, id }; shop.o = clone(S.outfit); equip(shop.o, cat, id, false);
    const sc = $('#shopItems'), keep = [sc.scrollLeft, sc.scrollTop];
    renderShop(); sc.scrollLeft = keep[0]; sc.scrollTop = keep[1];
    renderShopDoll('happy'); bounce($('#shopDoll')); sparkleAt($('#shopDoll svg'), $('#shopSpark')); sfx('pop');
    clearTimeout(shopPick.m); shopPick.m = setTimeout(() => renderShopDoll(), 1300);
    const nm = cap(it.name);
    if (owns(it)) say(`${nm}! Bé có rồi nè. Bấm nút để Nhót mặc nhé!`);
    else if (it.reward) {
      const st = DATA.STAGES.find(s => s.reward[1] === id);
      say(`⭐ ${nm} là quà khi bé được ba sao ở thử thách ${st.icon} ${st.name}!`, `${nm} là quà khi bé được ba sao ở thử thách ${st.name}!`);
    } else if (S.coins >= it.price) say(`${nm}: ${coinHTML(it.price)}<br>Bấm giỏ hàng 🛒 để mua nhé!`, `${nm} giá ${it.price} xu. Bé bấm giỏ hàng để mua nhé!`);
    else {
      const need = it.price - S.coins;
      say(`${nm}: ${coinHTML(it.price)}<br>Cần thêm ${coinHTML(need)} nữa!${needBar(S.coins, it.price)}`,
        `${nm} giá ${it.price} xu. Bé cần thêm ${need} xu nữa. Mình làm thử thách để nhận xu nhé!`);
    }
  }
  function updateBuy() {
    const b = $('#btnBuy'), s = shop.sel;
    b.className = 'act buy';
    if (!s) { b.classList.add('hidden'); return; }
    const it = DATA.find(s.cat, s.id);
    if (owns(it)) { b.classList.add('wear'); b.innerHTML = '<span class="bi">👗</span>'; b.setAttribute('aria-label', 'Mặc'); }
    else if (it.reward) { b.classList.add('go'); b.innerHTML = '<span class="bi">⭐</span>'; b.setAttribute('aria-label', 'Đi thử thách'); }
    else {
      b.classList.add(S.coins >= it.price ? 'can' : 'cant');
      b.innerHTML = `<span class="bi">🛒</span><span class="bp">${coinHTML(it.price)}</span>`; b.setAttribute('aria-label', 'Mua');
    }
  }
  $('#btnBuy').addEventListener('click', () => {
    const s = shop.sel; if (!s) return;
    const it = DATA.find(s.cat, s.id), nm = it.name;
    if (owns(it)) {
      S.outfit = clone(shop.o); save(); sfx('sparkle'); renderShopDoll('happy'); bounce($('#shopDoll'));
      say(`Nhót mặc ${nm} rồi nè! Xinh quá!`); return;
    }
    if (it.reward) { sfx('pop'); show('map'); Voice.say('Bé chọn thử thách để nhận váy nhé!'); return; }
    if (S.coins < it.price) {
      sfx('lock'); bounce($('#btnBuy'));
      const need = it.price - S.coins;
      say(`Cần thêm ${coinHTML(need)} nữa!${needBar(S.coins, it.price)}<br>⭐ Làm thử thách để nhận xu nhé!`, `Bé cần thêm ${need} xu nữa. Mình làm thử thách để nhận xu nhé!`);
      return;
    }
    S.coins -= it.price; S.unlocked.push(it.id); S.seen.push(it.id);
    S.outfit = clone(shop.o); save();
    sfx('buy'); renderCoins(true); confetti(150); flash();
    const sc = $('#shopItems'), keep = [sc.scrollLeft, sc.scrollTop];
    renderShop(); sc.scrollLeft = keep[0]; sc.scrollTop = keep[1];
    renderShopDoll('happy'); bounce($('#shopDoll'), 'spin'); sparkleAt($('#shopDoll svg'), $('#shopSpark'));
    setTimeout(() => renderShopDoll(), 1500);
    say(`🎉 Bé mua được ${nm} rồi! Nhót mặc luôn nè!`);
  });
  $('#shopMascot').addEventListener('click', () => {
    sfx('tap');
    const cheap = shopList(shop.tab).filter(it => it.price && !owns(it)).sort((a, b) => a.price - b.price)[0];
    if (cheap && S.coins >= cheap.price) say(`Bé có ${coinHTML(S.coins)}. Bé mua được ${cheap.name} đó!`, `Bé có ${S.coins} xu. Bé mua được ${cheap.name} đó!`);
    else if (cheap) say(`Bé có ${coinHTML(S.coins)}. Làm thử thách để có thêm xu nhé!`, `Bé có ${S.coins} xu. Làm thử thách để có thêm xu nhé!`);
    else say('Bé mua hết đồ ở đây rồi! Giỏi quá!');
  });

  /* ---------------- SỔ HÌNH DÁN ---------------- */
  function renderBook() {
    const got = DATA.STICKERS.filter(s => S.stickers.includes(s.id)).length;
    $('#bookCount').textContent = `${got} / ${DATA.STICKERS.length}`;
    const sec = (title, list) => `<h3>${title}</h3>` + list.map(s => {
      const has = S.stickers.includes(s.id);
      return `<button class="sticker ${has ? '' : 'empty'} ${has && s.gold ? 'gold' : ''}" data-id="${s.id}" style="transform:rotate(${(s.id.length * 7 % 17) - 8}deg)"><span class="e">${s.e}</span></button>`;
    }).join('');
    $('#bookGrid').innerHTML =
      sec('⭐ Thử thách', DATA.STICKERS.filter(s => !s.gold && !s.daily)) +
      sec('🌟 Ba sao', DATA.STICKERS.filter(s => s.gold)) +
      sec('🎁 Quà mỗi ngày', DATA.STICKERS.filter(s => s.daily));
    $$('#bookGrid .sticker').forEach(b => b.addEventListener('click', () => {
      const s = DATA.STICKERS.find(x => x.id === b.dataset.id);
      b.classList.remove('wob'); void b.offsetWidth; b.classList.add('wob');
      if (S.stickers.includes(s.id)) { sfx('sparkle'); Voice.say(cap(s.name) + '!'); }
      else {
        sfx('lock');
        Voice.say(s.daily ? 'Mỗi ngày Nhót tặng bé một hộp quà nhé!' : s.gold ? 'Được ba sao là có hình dán này!' : 'Làm thử thách là có hình dán này!');
      }
    }));
  }

  /* ---------------- ALBUM ---------------- */
  function renderAlbum() {
    $('#albumCount').textContent = S.album.length;
    if (!S.album.length) { $('#albumGrid').innerHTML = '<div class="emptyMsg">📷 Chưa có ảnh nào.<br>Chơi thử thách hoặc bấm 📸 ở chế độ Tự do nhé!</div>'; return; }
    $('#albumGrid').innerHTML = S.album.map((p, i) => {
      const st = p.stage && DATA.STAGES.find(s => s.id === p.stage);
      return `<button class="thumb" data-i="${i}" style="--r:${(i * 37 % 9) - 4}deg">${photoHTML(p, 'smile')}${st ? `<span class="tag">${st.icon}</span>` : ''}</button>`;
    }).join('');
    $$('#albumGrid .thumb').forEach(b => b.addEventListener('click', () => {
      sfx('pop'); $('#photoBig').innerHTML = photoHTML(S.album[+b.dataset.i]); $('#photoOv').classList.remove('hidden'); Voice.say(rnd(DATA.PRAISE));
    }));
  }
  $('#photoClose').addEventListener('click', () => { sfx('tap'); $('#photoOv').classList.add('hidden'); });

  /* ---------------- GÓC NGƯỜI LỚN (giữ 2 giây) ---------------- */
  const pb = $('#btnParent'); let holdT = null;
  const holdStart = e => { e.preventDefault(); pb.classList.add('holding'); holdT = setTimeout(openParent, 2000); };
  const holdEnd = () => { pb.classList.remove('holding'); clearTimeout(holdT); };
  pb.addEventListener('pointerdown', holdStart);
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => pb.addEventListener(ev, holdEnd));
  pb.addEventListener('contextmenu', e => e.preventDefault());
  function openParent() {
    holdEnd();
    $('#optVoice').checked = S.opt.voice; $('#optMusic').checked = S.opt.music; $('#optSfx').checked = S.opt.sfx; $('#optBreak').value = String(S.opt.brk);
    Voice.setPref(S.opt.voiceId);
    const vs = Voice.list();
    $('#optVoiceSel').innerHTML = vs.map(v => `<option value="${v.id.replace(/"/g, '&quot;')}">${v.name.replace(/</g, '&lt;')}</option>`).join('');
    $('#optVoiceSel').value = Voice.current();
    $('#voiceRow').classList.toggle('hidden', vs.length < 2);
    $('#optVoiceTest').classList.toggle('hidden', !vs.length);
    $('#voiceNote').textContent = vs.length
      ? 'Nếu chữ "bé" hay dấu thanh đọc chưa chuẩn, hãy chọn giọng khác rồi bấm Nghe thử. Giọng "Google" (Android) hoặc giọng "Nâng cao" (iPhone) đọc rõ nhất.'
      : 'Máy này chưa có giọng đọc tiếng Việt. Bé vẫn chơi được bằng hình. (iPhone/iPad: Cài đặt → Trợ năng → Nội dung được đọc → Giọng nói → Tiếng Việt, nên tải giọng "Nâng cao".)';
    $('#parentOv').classList.remove('hidden');
  }
  $('#optVoice').addEventListener('change', e => { S.opt.voice = e.target.checked; Voice.setEnabled(S.opt.voice); save(); });
  $('#optVoiceSel').addEventListener('change', e => { S.opt.voiceId = e.target.value; Voice.setPref(S.opt.voiceId); save(); Voice.say('Chào bé! Bé chọn váy thật xinh cho Nhót nhé!'); });
  $('#optVoiceTest').addEventListener('click', () => Voice.say('Chào bé! Bé chọn váy thật xinh cho Nhót nhé! Bé giỏi quá!'));
  $('#optMusic').addEventListener('change', e => { S.opt.music = e.target.checked; Snd.setMusic(S.opt.music); syncMusicBtn(); save(); });
  $('#optSfx').addEventListener('change', e => { S.opt.sfx = e.target.checked; save(); });
  $('#optBreak').addEventListener('change', e => { S.opt.brk = +e.target.value; playMs = 0; save(); });
  $('#optClose').addEventListener('click', () => $('#parentOv').classList.add('hidden'));
  $('#optReset').addEventListener('click', () => {
    const r = $('#optReset');
    if (!r.dataset.armed) {
      r.dataset.armed = '1'; r.textContent = 'Bấm lần nữa để xóa hết';
      clearTimeout(r.t); r.t = setTimeout(() => { delete r.dataset.armed; r.textContent = 'Xóa tiến trình'; }, 3000);
      return;
    }
    delete r.dataset.armed; r.textContent = 'Xóa tiến trình';
    const opt = S.opt; S = clone(DEF); S.opt = opt; save();
    $('#parentOv').classList.add('hidden'); show('home');
  });

  /* ---------------- NHẮC NGHỈ MẮT ---------------- */
  let playMs = 0, lastTick = Date.now();
  setInterval(() => {
    const now = Date.now();
    if (!document.hidden) playMs += now - lastTick;
    lastTick = now;
    if (S.opt.brk > 0 && playMs > S.opt.brk * 60000 && $('#result').classList.contains('hidden') && $('#giftOv').classList.contains('hidden')) {
      playMs = 0;
      $('#breakDoll').innerHTML = Art.doll(cur.o || S.outfit, { mood: 'sleepy' });
      $('#breakOv').classList.remove('hidden'); sfx('yawn');
      Voice.say('Nhót buồn ngủ rồi. Bé nghỉ mắt một chút, uống nước rồi chơi tiếp nhé!');
    }
  }, 5000);
  $('#breakOk').addEventListener('click', () => { sfx('tap'); $('#breakOv').classList.add('hidden'); });

  /* ---------------- KHỞI ĐỘNG ---------------- */
  syncMusicBtn();
  show('home');
  window.__game = { S: () => S, cur, startStage, finishStage, show, openShop };   // dùng khi kiểm thử
})();
