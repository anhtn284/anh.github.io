/* Âm thanh tổng hợp bằng Web Audio + giọng đọc tiếng Việt (speechSynthesis). */
'use strict';
const Snd = (() => {
  let ctx = null, master = null, musicGain = null, musicTimer = null, musicOn = false;
  function ensure() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
        musicGain = ctx.createGain(); musicGain.gain.value = 0.16; musicGain.connect(master);
      } catch (e) { return null; }
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(f, t, dur, type = 'sine', vol = 0.3, dest, slideTo) {
    const c = ensure(); if (!c) return;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, c.currentTime + t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + t + dur);
    g.gain.setValueAtTime(0.0001, c.currentTime + t);
    g.gain.exponentialRampToValueAtTime(vol, c.currentTime + t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + t + dur);
    o.connect(g); g.connect(dest || master);
    o.start(c.currentTime + t); o.stop(c.currentTime + t + dur + 0.05);
  }
  const N = n => 440 * Math.pow(2, (n - 69) / 12);
  const sfx = {
    tap: () => tone(660, 0, 0.08, 'triangle', 0.2),
    pop: () => { tone(520, 0, 0.12, 'sine', 0.35, null, 1100); tone(1320, 0.05, 0.1, 'triangle', 0.12); },
    sparkle: () => [84, 88, 91, 96].forEach((n, i) => tone(N(n), i * 0.06, 0.25, 'triangle', 0.15)),
    right: () => [76, 80, 83, 88].forEach((n, i) => tone(N(n), i * 0.07, 0.3, 'sine', 0.25)),
    whoosh: () => tone(300, 0, 0.35, 'sawtooth', 0.05, null, 1200),
    star: i => { tone(N(84 + i * 4), 0, 0.4, 'triangle', 0.3); tone(N(91 + i * 4), 0.08, 0.4, 'sine', 0.2); },
    tada: () => { [72, 76, 79].forEach(n => tone(N(n), 0, 0.25, 'triangle', 0.2)); [72, 76, 79, 84].forEach(n => tone(N(n), 0.25, 0.8, 'triangle', 0.2)); },
    shutter: () => { tone(2000, 0, 0.04, 'square', 0.12); tone(900, 0.06, 0.05, 'square', 0.1); },
    lock: () => { tone(330, 0, 0.12, 'triangle', 0.2); tone(262, 0.12, 0.18, 'triangle', 0.2); },
    gift: () => [67, 71, 74, 79, 83, 86, 91].forEach((n, i) => tone(N(n), i * 0.07, 0.35, 'triangle', 0.18)),
    coin: () => { tone(1568, 0, 0.07, 'square', 0.06); tone(2093, 0.05, 0.16, 'triangle', 0.14); },
    buy: () => { [0, .08, .16].forEach((t, i) => tone(1568 + i * 260, t, 0.12, 'triangle', 0.16)); [72, 76, 79, 84].forEach(n => tone(N(n), 0.3, 0.7, 'triangle', 0.16)); },
    yawn: () => tone(500, 0, 0.9, 'sine', 0.2, null, 220),
  };
  // Nhạc hộp nhạc nhẹ nhàng (ngũ cung), lặp lại
  const MELODY = [76, 79, 81, 79, 76, 74, 72, 74, 76, 76, 74, 74, 76, 79, 81, 84, 81, 79, 76, 74, 72, 74, 72, null];
  const BASS = [48, 55, 57, 53];
  let step = 0;
  function musicTick() {
    if (!musicOn || !ctx) return;
    const n = MELODY[step % MELODY.length];
    if (n) tone(N(n), 0, 0.5, 'sine', 0.22, musicGain);
    if (step % 6 === 0) tone(N(BASS[(step / 6) % 4]), 0, 1.4, 'triangle', 0.18, musicGain);
    step++;
  }
  function setMusic(on) {
    musicOn = on;
    clearInterval(musicTimer);
    if (on && ensure()) musicTimer = setInterval(musicTick, 330);
  }
  return { ensure, setMusic, play: (name, a) => { try { sfx[name] && sfx[name](a); } catch (e) {} } };
})();

const Voice = (() => {
  // Giữ cao độ tự nhiên (pitch 1): tiếng Việt dùng cao độ để phân biệt thanh điệu,
  // nâng cao độ làm méo dấu (ví dụ "bé" nghe thành "bớ").
  let voices = [], voice = null, enabled = true, pref = '';
  const rank = v => (/^vi[-_]?VN/i.test(v.lang) ? 1 : 0) + (/google/i.test(v.name) ? 4 : 0) +
    (/premium|enhanced|nâng cao|cao cấp|natural|neural|online/i.test(v.name) ? 3 : 0) + (v.localService === false ? 1 : 0);
  function pick() {
    if (!('speechSynthesis' in window)) return;
    voices = speechSynthesis.getVoices().filter(v => /^vi/i.test(v.lang)).sort((a, b) => rank(b) - rank(a));
    voice = voices.find(v => v.voiceURI === pref) || voices[0] || null;
  }
  if ('speechSynthesis' in window) { pick(); speechSynthesis.onvoiceschanged = pick; }
  function say(text, opts = {}) {
    if (!enabled || !voice || !text) return;
    try {
      if (!opts.queue) speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text.normalize('NFC').replace(/[^\p{L}\p{M}\p{N}\s,.!?]/gu, ' ').replace(/\s+/g, ' ').trim());
      u.voice = voice; u.lang = 'vi-VN'; u.rate = 0.9; u.pitch = 1; u.volume = 1;
      speechSynthesis.speak(u);
    } catch (e) {}
  }
  return {
    say, pick,
    available: () => !!voice,
    list: () => voices.map(v => ({ id: v.voiceURI, name: v.name })),
    current: () => voice ? voice.voiceURI : '',
    setPref: id => { pref = id || ''; pick(); },
    setEnabled: v => { enabled = v; if (!v && 'speechSynthesis' in window) speechSynthesis.cancel(); },
  };
})();
