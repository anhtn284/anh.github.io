/* Tủ Đồ Bé Mi – luồng chơi */
'use strict';
(() => {
  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));
  const rnd = a => a[Math.floor(Math.random() * a.length)];
  const clone = o => JSON.parse(JSON.stringify(o));
  const today = () => new Date().toISOString().slice(0, 10);

  /* ---------------- LƯU TRỮ ---------------- */
  const KEY = 'tudobemi_v1';
  const DEF = {
    stars: {}, stickers: [], unlocked: [], seen: [], album: [], lastGift: '', freeScene: 'room',
    outfit: { hair: 'twin', hairColor: 'pink', dress: 'basic', shoes: 'maryjane', head: 'ribbon', hand: null },
    opt: { voice: true, music: false, sfx: true, brk: 15 },
  };
  function load() {
    try {
      const d = JSON.parse(localStorage.getItem(KEY)) || {};
      const s = Object.assign(clone(DEF), d);
      s.opt = Object.assign(clone(DEF.opt), d.opt || {});
      return s;
    } catch (e) { return clone(DEF); }
  }
  let S = load();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
  const totalStars = () => Object.values(S.stars).reduce((a, b) => a + b, 0);
  const isUnlocked = it => !it.special || S.unlocked.includes(it.id);

  /* ---------------- ÂM THANH & GIỌNG ---------------- */
  const sfx = (n, a) => { if (S.opt.sfx) Snd.play(n, a); };
  Voice.setEnabled(S.opt.voice);
  function say(text, show = true) {
    Voice.say(text);
    if (show && cur.screen === 'play') {
      const b = $('#bubble');
      b.innerHTML = text; b.classList.remove('hidden');
      b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
      clearTimeout(say.t); say.t = setTimeout(() => b.classList.add('hidden'), 5200);
    }
  }
  let audioReady = false;
  document.addEventListener('pointerdown', () => {
    if (audioReady) return;
    audioReady = true; Snd.ensure(); Voice.pick();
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

  /* ---------------- PHÁO GIẤY ---------------- */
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
  function sparkleAt(el) {
    const box = $('#sparkles'), r = el.getBoundingClientRect(), pr = box.getBoundingClientRect();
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

  /* ---------------- ĐIỀU HƯỚNG ---------------- */
  const cur = { screen: 'home', mode: null, stage: null, o: null, tab: 'dress', idle: null, hinted: false };
  function show(id) {
    cur.screen = id;
    $$('.screen').forEach(s => s.classList.toggle('active', s.id === id));
    clearTimeout(cur.idle);
    if (id === 'home') renderHome();
    if (id === 'map') renderMap();
    if (id === 'book') renderBook();
    if (id === 'album') renderAlbum();
    if (id !== 'play') { setScene(id === 'map' ? 'castle' : 'room'); setWeather(id === 'map' ? 'sparkle' : null); }
  }
  $$('[data-go]').forEach(b => b.addEventListener('click', () => { sfx('tap'); show(b.dataset.go); }));

  /* ---------------- MÀN HÌNH CHÍNH ---------------- */
  function renderHome() {
    $('#homeDoll').innerHTML = Art.doll(S.outfit, { mood: 'happy' });
    $('#homeStars').textContent = `⭐ ${totalStars()} / 24`;
    $('#btnGift').classList.toggle('hidden', S.lastGift === today());
  }
  $('#homeDoll').addEventListener('click', () => {
    const d = $('#homeDoll'); d.classList.remove('bounce'); void d.offsetWidth; d.classList.add('bounce');
    sfx('sparkle'); Voice.say(rnd(['Chào bé! Mình là Mi!', 'Bé chọn đồ cho Mi nhé!', 'Hôm nay mình chơi gì nhỉ?']));
  });
  $('#btnPlay').addEventListener('click', () => { sfx('pop'); show('map'); Voice.say('Bé chọn một thử thách nhé!'); });
  $('#btnFree').addEventListener('click', () => { sfx('pop'); startFree(); });
  $('#btnBook').addEventListener('click', () => { sfx('pop'); show('book'); Voice.say('Sổ hình dán của bé nè!'); });
  $('#btnAlbum').addEventListener('click', () => { sfx('pop'); show('album'); Voice.say('Album ảnh của Mi nè!'); });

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
      if (!stageOpen(i)) { sfx('lock'); Voice.say('Bé làm xong thử thách trước là mở được nhé!'); n.classList.add('wob'); return; }
      sfx('pop'); startStage(i);
    }));
    const c = $('#mapPath .current'); if (c) setTimeout(() => c.scrollIntoView({ block: 'center', behavior: 'smooth' }), 50);
  }

  /* ---------------- PHÒNG THAY ĐỒ ---------------- */
  function startStage(i) {
    const st = DATA.STAGES[i];
    cur.mode = 'stage'; cur.stage = st; cur.stageIdx = i; cur.hinted = false;
    cur.o = { hair: S.outfit.hair, hairColor: S.outfit.hairColor, dress: 'basic', shoes: null, head: null, hand: null };
    cur.tab = 'dress';
    setScene(st.scene); setWeather(st.weather);
    $('#themeBadge').textContent = `${st.icon} ${st.name}`;
    $('#btnSnap').classList.add('hidden');
    show('play');
    renderPlay();
    setTimeout(() => intro(), 250);
  }
  function intro() {
    const st = cur.stage; if (!st) return;
    say(`<span class="clue">${st.clue}</span>${st.intro}`, true);
    Voice.say(st.intro);
    armIdle();
  }
  function startFree() {
    cur.mode = 'free'; cur.stage = null; cur.o = clone(S.outfit); cur.tab = 'dress';
    setScene(S.freeScene); setWeather(null);
    $('#themeBadge').textContent = '👗 Tự do';
    $('#btnSnap').classList.remove('hidden');
    show('play'); renderPlay();
    setTimeout(() => say('Bé thích mặc gì cho Mi cũng được! Bấm máy ảnh để chụp hình nhé!'), 250);
  }
  $('#btnBack').addEventListener('click', () => {
    sfx('tap'); Voice.say('');
    if (cur.mode === 'free') { S.outfit = clone(cur.o); save(); show('home'); } else show('map');
  });
  $('#btnMusic').addEventListener('click', () => {
    S.opt.music = !S.opt.music; save(); Snd.setMusic(S.opt.music); syncMusicBtn(); sfx('tap');
  });
  const syncMusicBtn = () => $('#btnMusic').classList.toggle('off', !S.opt.music);
  $('#mascot').addEventListener('click', () => {
    sfx('tap');
    if (cur.mode === 'stage') intro();
    else say(rnd(['Mi xinh quá đi!', 'Bé thử đổi màu tóc xem!', 'Bấm vào hình nền để đổi cảnh nhé!', 'Chụp một tấm ảnh thật đẹp nào!']));
  });

  function renderPlay() {
    renderDoll();
    $('#mascot').innerHTML = Art.mochi();
    const cats = DATA.CATS.slice();
    if (cur.mode === 'free') cats.push({ id: 'scene', icon: '🏞️', name: 'Cảnh' });
    $('#tabs').innerHTML = cats.map(c => `<button class="tab ${c.id === cur.tab ? 'on' : ''}" data-t="${c.id}" aria-label="${c.name}">${c.icon}</button>`).join('');
    $$('#tabs .tab').forEach(t => t.addEventListener('click', () => { sfx('tap'); cur.tab = t.dataset.t; renderTabs(); renderItems(); armIdle(); }));
    renderTabs(); renderItems(); updateDone();
  }
  function renderDoll(mood) { $('#doll').innerHTML = Art.doll(cur.o, { mood: mood || 'smile' }); }
  const matches = (cat, id) => {
    if (!cur.stage || !id) return false;
    const it = DATA.find(cat, id); return !!it && it.tags.includes(cur.stage.id);
  };
  function renderTabs() {
    $$('#tabs .tab').forEach(t => {
      t.classList.toggle('on', t.dataset.t === cur.tab);
      t.classList.toggle('done', cur.mode === 'stage' && matches(t.dataset.t, cur.o[t.dataset.t]));
      t.classList.remove('hint');
    });
  }
  function renderItems() {
    const box = $('#items'), t = cur.tab;
    let html = '';
    if (t === 'hair') {
      html = Object.keys(Art.HAIR).map(h => `<button class="item ${cur.o.hair === h ? 'on' : ''}" data-hair="${h}" aria-label="${Art.HAIR[h].name}">${Art.hairThumb(h, cur.o.hairColor)}</button>`).join('') +
        '<span class="sep"></span>' +
        Object.entries(Art.HAIR_COLORS).map(([k, c]) => `<button class="item color ${cur.o.hairColor === k ? 'on' : ''}" data-color="${k}" aria-label="Tóc ${c.name}"><span class="swatch" style="background:${c.b}"></span></button>`).join('');
    } else if (t === 'scene') {
      html = Object.keys(Art.SCENES).map(k => `<button class="item ${S.freeScene === k ? 'on' : ''}" data-scene="${k}" aria-label="${Art.SCENES[k].name}" style="padding:0;overflow:hidden">${Art.scene(k)}</button>`).join('');
    } else {
      if (t !== 'dress') html += `<button class="item none ${cur.o[t] ? '' : 'on'}" data-id="" aria-label="Bỏ ra">✖</button>`;
      html += DATA.ITEMS[t].map(it => {
        const lk = !isUnlocked(it), nw = it.special && !lk && !S.seen.includes(it.id);
        return `<button class="item ${cur.o[t] === it.id ? 'on' : ''} ${lk ? 'locked' : ''} ${nw ? 'new' : ''}" data-id="${it.id}" aria-label="${it.name}">${Art.itemThumb(t, it.id)}</button>`;
      }).join('');
    }
    box.innerHTML = html;
    box.scrollLeft = 0; box.scrollTop = 0;
    $$('#items .item').forEach(b => b.addEventListener('click', () => pick(b)));
  }

  function bounceDoll() { const d = $('#doll'); d.classList.remove('bounce', 'spin'); void d.offsetWidth; d.classList.add('bounce'); }
  function pick(b) {
    armIdle();
    const t = cur.tab;
    if (b.dataset.hair) { cur.o.hair = b.dataset.hair; S.outfit.hair = cur.o.hair; }
    else if (b.dataset.color) { cur.o.hairColor = b.dataset.color; S.outfit.hairColor = cur.o.hairColor; renderItems(); }
    else if (b.dataset.scene) { S.freeScene = b.dataset.scene; setScene(S.freeScene); }
    else {
      const id = b.dataset.id || null, it = id && DATA.find(t, id);
      if (it && !isUnlocked(it)) {
        sfx('lock');
        const st = DATA.STAGES.find(s => s.reward[1] === id);
        say(`🔒 ${st.icon} Bé được ba sao ở thử thách ${st.name} là mở được ${it.name} nhé!`);
        return;
      }
      if (it && it.special && !S.seen.includes(id)) { S.seen.push(id); b.classList.remove('new'); }
      cur.o[t] = (t !== 'dress' && cur.o[t] === id) ? null : id;
    }
    save();
    $$('#items .item').forEach(x => {
      const on = x.dataset.hair ? x.dataset.hair === cur.o.hair : x.dataset.color ? x.dataset.color === cur.o.hairColor :
        x.dataset.scene ? x.dataset.scene === S.freeScene : (x.dataset.id || null) === cur.o[t];
      x.classList.toggle('on', on); x.classList.remove('hint');
    });
    renderDoll('happy'); bounceDoll(); sparkleAt($('#doll svg'));
    clearTimeout(pick.m); pick.m = setTimeout(() => renderDoll(), 1300);
    const id = cur.o[t];
    if (cur.mode === 'stage' && DATA.SCORED.includes(t) && id && matches(t, id)) {
      sfx('right');
      say(`${rnd(DATA.RIGHT)} ${cap(DATA.find(t, id).name)}!`);
      renderTabs(); updateDone();
      const next = DATA.SCORED.find(c => !matches(c, cur.o[c]));
      clearTimeout(pick.adv);
      if (next) pick.adv = setTimeout(() => { if (cur.screen === 'play' && cur.tab === t) { cur.tab = next; renderTabs(); renderItems(); pulseTab(next); } }, 1100);
      else setTimeout(() => say('Xong rồi! Bé bấm nút xanh để Mi đi trình diễn nhé!'), 1300);
    } else {
      sfx('pop');
      if (Math.random() < .45 || t === 'hair') say(rnd(DATA.PRAISE), cur.mode === 'free');
      renderTabs(); updateDone();
    }
  }
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  function pulseTab(id) { const t = $(`#tabs .tab[data-t="${id}"]`); if (t) { t.classList.add('hint'); setTimeout(() => t.classList.remove('hint'), 2400); } }
  function updateDone() {
    const d = $('#btnDone');
    const all = cur.mode === 'stage' && DATA.SCORED.every(c => matches(c, cur.o[c]));
    d.classList.toggle('ready', all || cur.mode === 'free');
  }

  // Gợi ý khi bé chưa biết chọn gì (sau 8 giây không chạm)
  function armIdle() {
    clearTimeout(cur.idle);
    if (cur.mode !== 'stage') return;
    cur.idle = setTimeout(giveHint, 8000);
  }
  function giveHint() {
    if (cur.screen !== 'play' || cur.mode !== 'stage' || !$('#result').classList.contains('hidden')) return;
    const t = cur.tab;
    if (DATA.SCORED.includes(t) && !matches(t, cur.o[t])) {
      const good = $$('#items .item').filter(b => b.dataset.id && matches(t, b.dataset.id) && !b.classList.contains('locked'));
      good.forEach(b => b.classList.add('hint'));
      if (good[0]) good[0].scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
      say(cur.hinted ? '✨ Món đang lắc lư nè!' : `✨ ${cur.stage.icon} Bé thử chọn món đang lắc lư xem!`);
    } else {
      const next = DATA.SCORED.find(c => !matches(c, cur.o[c]));
      if (next) { pulseTab(next); say('👆 Bé bấm vào ô đang lắc lư nhé!'); }
      else { $('#btnDone').classList.add('ready'); say('Bấm nút xanh ✔ nhé!'); }
    }
    cur.hinted = true;
    cur.idle = setTimeout(giveHint, 12000);
  }

  /* ---------------- XONG / CHẤM SAO ---------------- */
  $('#btnDone').addEventListener('click', () => {
    clearTimeout(cur.idle); clearTimeout(pick.adv);
    if (cur.mode === 'free') { S.outfit = clone(cur.o); save(); sfx('tada'); confetti(80); Voice.say('Mi đẹp quá! Cảm ơn bé!'); setTimeout(() => show('home'), 700); return; }
    finishStage();
  });
  $('#btnSnap').addEventListener('click', () => {
    sfx('shutter'); flash(); addPhoto(S.freeScene, null); toast('📸 Đã lưu vào Album!'); Voice.say('Tách! Ảnh đẹp quá!');
    renderDoll('happy'); bounceDoll(); setTimeout(() => renderDoll(), 1200);
  });
  function addPhoto(scene, stage) {
    S.album.unshift({ o: clone(cur.o), scene, stage, t: Date.now() });
    S.album = S.album.slice(0, 30); save();
  }
  function photoHTML(p, mood = 'happy') {
    return `<div class="ph-bg">${Art.scene(p.scene)}</div><div class="ph-doll">${Art.doll(p.o, { mood, viewBox: '-30 -20 360 600' })}</div>`;
  }

  let pendingGift = null;
  function finishStage() {
    const st = cur.stage;
    const ok = DATA.SCORED.map(c => matches(c, cur.o[c]));
    const n = ok.filter(Boolean).length, stars = n >= 4 ? 3 : n >= 2 ? 2 : 1;
    sfx('whoosh');
    renderDoll('happy');
    const d = $('#doll'); d.classList.remove('bounce', 'spin'); void d.offsetWidth; d.classList.add('spin');
    Voice.say('Mi đi trình diễn nè!');
    setTimeout(() => {
      sfx('shutter'); flash(); addPhoto(st.scene, st.id);
      const prev = S.stars[st.id] || 0;
      if (stars > prev) S.stars[st.id] = stars;
      const gift = { stickers: [], items: [] };
      if (!S.stickers.includes(st.sticker)) { S.stickers.push(st.sticker); gift.stickers.push(st.sticker); }
      if (stars === 3 && !S.stickers.includes(st.gold)) { S.stickers.push(st.gold); gift.stickers.push(st.gold); }
      if (stars === 3 && !S.unlocked.includes(st.reward[1])) { S.unlocked.push(st.reward[1]); gift.items.push(st.reward); }
      pendingGift = (gift.stickers.length || gift.items.length) ? gift : null;
      save();
      showResult(stars, ok);
    }, 1150);
  }
  function showResult(stars, ok) {
    const st = cur.stage;
    $('#resPhoto').innerHTML = photoHTML({ o: cur.o, scene: st.scene });
    const judges = ['🐱', '🐰', '🐻'];
    $('#judges').innerHTML = judges.map(j => `<span>${j}<b></b></span>`).join('');
    $('#resStars').innerHTML = [0, 1, 2].map(() => '<span>⭐</span>').join('');
    $('#resCheck').innerHTML = DATA.SCORED.map((c, i) => {
      const id = ok[i] ? cur.o[c] : st.ideal[c];
      return `<div class="chk ${ok[i] ? 'ok' : 'miss'}" data-c="${c}">${Art.itemThumb(c, id)}</div>`;
    }).join('');
    $('#resRetry').classList.toggle('ready', stars < 3);
    $('#resRetry').style.animation = stars < 3 ? 'breathe 1.1s ease-in-out infinite' : '';
    $('#result').classList.remove('hidden');
    $$('#judges span').forEach((j, i) => setTimeout(() => { j.classList.add('up'); j.querySelector('b').textContent = i < stars ? '💖' : '🌸'; sfx('pop'); }, 300 + i * 280));
    $$('#resStars span').forEach((s, i) => setTimeout(() => {
      s.classList.add('in'); if (i >= stars) s.classList.add('off'); else sfx('star', i);
    }, 1200 + i * 380));
    setTimeout(() => {
      confetti(stars === 3 ? 180 : 90);
      if (stars === 3) { sfx('tada'); Voice.say('Tuyệt vời! Bé được ba ngôi sao!'); }
      else if (stars === 2) Voice.say('Giỏi lắm! Bé được hai ngôi sao! Đổi thêm món có dấu hỏi để được ba sao nhé!');
      else Voice.say('Mi thích lắm! Mình chơi lại, chọn các món có dấu hỏi để được nhiều sao hơn nha!');
    }, 2400);
  }
  $('#resCheck').addEventListener('click', e => {
    const c = e.target.closest('.chk'); if (!c) return;
    const it = DATA.find(c.dataset.c, cur.o[c.dataset.c]);
    if (c.classList.contains('ok')) Voice.say(`${cap(it.name)}, đúng rồi!`);
    else Voice.say(`${cur.stage.name} thì nên chọn ${DATA.find(c.dataset.c, cur.stage.ideal[c.dataset.c]).name} nhé!`);
    sfx('tap');
  });
  $('#resRetry').addEventListener('click', () => {
    sfx('pop'); $('#result').classList.add('hidden');
    const after = () => {
      cur.tab = DATA.SCORED.find(c => !matches(c, cur.o[c])) || 'dress';
      renderPlay(); say('Mình thử lại nào! Chọn món đang lắc lư nhé!');
      if (DATA.SCORED.some(c => !matches(c, cur.o[c]))) setTimeout(giveHint, 1500); else armIdle();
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
      gift.stickers.forEach(id => {
        const s = DATA.STICKERS.find(x => x.id === id);
        html += `<div class="sticker ${s.gold ? 'gold' : ''}"><span class="e">${s.e}</span></div>`; words.push('hình dán ' + s.name);
      });
      gift.items.forEach(([c, id]) => { html += `<div class="prizeItem">${Art.itemThumb(c, id)}</div>`; words.push(DATA.find(c, id).name + ' mới'); });
      if (gift.hug) { html += `<div class="sticker gold"><span class="e">🤗</span></div>`; words.push('một cái ôm thật chặt từ Mi'); }
      html += `<div class="label">${gift.items.length ? '✨ Đồ mới trong tủ đồ!' : '✨ Hình dán mới!'}</div>`;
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
    const gift = { stickers: [], items: [] };
    if (left.length) { const s = rnd(left); S.stickers.push(s.id); gift.stickers.push(s.id); } else gift.hug = true;
    S.lastGift = today(); save();
    openGift(gift, () => renderHome());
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
        Voice.say(s.daily ? 'Mỗi ngày Mi tặng bé một hộp quà nhé!' : s.gold ? 'Được ba sao là có hình dán này!' : 'Làm thử thách là có hình dán này!');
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
    $('#voiceNote').textContent = Voice.available() ? 'Máy có giọng đọc tiếng Việt ✔' : 'Máy này chưa có giọng đọc tiếng Việt. Bé vẫn chơi được bằng hình. (iPhone/iPad: Cài đặt → Trợ năng → Nội dung được đọc → Giọng nói → Tiếng Việt.)';
    $('#parentOv').classList.remove('hidden');
  }
  $('#optVoice').addEventListener('change', e => { S.opt.voice = e.target.checked; Voice.setEnabled(S.opt.voice); save(); });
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
      $('#breakDoll').innerHTML = Art.doll(cur.o || S.outfit, { mood: 'sleepy', viewBox: '-30 -20 360 600' });
      $('#breakOv').classList.remove('hidden'); sfx('yawn');
      Voice.say('Mi buồn ngủ rồi. Bé nghỉ mắt một chút, uống nước rồi chơi tiếp nhé!');
    }
  }, 5000);
  $('#breakOk').addEventListener('click', () => { sfx('tap'); $('#breakOv').classList.add('hidden'); });

  /* ---------------- KHỞI ĐỘNG ---------------- */
  syncMusicBtn();
  show('home');
  window.__game = { S: () => S, cur, startStage, finishStage, show };   // dùng khi kiểm thử
})();
