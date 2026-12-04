/* ===== Âm thanh 8-bit tổng hợp bằng Web Audio (không cần file ngoài) ===== */
'use strict';

const Sfx = (() => {
  let ctx = null, master = null, noiseBuf = null;
  let muted = false;
  try { muted = localStorage.getItem('batga_muted') === '1'; } catch (e) { /* không có bộ nhớ */ }

  // Phải gọi trong một thao tác chạm của người dùng (yêu cầu của iOS)
  function unlock() {
    try {
      // iOS 17+: phát cả khi gạt nút im lặng
      if (navigator.audioSession) navigator.audioSession.type = 'playback';
    } catch (e) { /* bỏ qua */ }
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      // phát một âm câm để "mở khoá" âm thanh trên iOS
      const b = ctx.createBufferSource();
      b.buffer = ctx.createBuffer(1, 1, 22050);
      b.connect(master);
      b.start(0);
    }
    if (ctx.state !== 'running') ctx.resume();
  }

  function suspend() { if (ctx && ctx.state === 'running') ctx.suspend(); }
  function resume() { if (ctx && ctx.state !== 'running') ctx.resume(); }

  function setMuted(m) {
    muted = m;
    try { localStorage.setItem('batga_muted', m ? '1' : '0'); } catch (e) { /* bỏ qua */ }
    if (master) master.gain.value = m ? 0 : 0.5;
  }

  function tone(freq, dur, { type = 'square', vol = 0.15, to = null, delay = 0 } = {}) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  function noise(dur, { vol = 0.2, freq = 1200, q = 1, type = 'bandpass', to = null, delay = 0 } = {}) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + delay;
    const s = ctx.createBufferSource();
    s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  }

  function melody(notes, step, opts = {}, start = 0) {
    notes.forEach((n, i) => { if (n) tone(n, step * 0.95, Object.assign({}, opts, { delay: start + i * step })); });
  }

  const N = { C4: 262, D4: 294, E4: 330, F4: 349, G4: 392, A4: 440, B4: 494,
              C5: 523, D5: 587, E5: 659, F5: 698, G5: 784, A5: 880, C6: 1047 };

  return {
    unlock, suspend, resume, setMuted, isMuted: () => muted,
    throwRing() {
      noise(0.18, { vol: 0.25, freq: 600, to: 2400, q: 2 });
      tone(400, 0.12, { type: 'triangle', vol: 0.12, to: 900 });
    },
    catch() {
      tone(784, 0.06, { vol: 0.12 });
      tone(1175, 0.1, { vol: 0.12, delay: 0.06 });
      this.cluck(0.12);
    },
    cluck(delay = 0) {
      tone(900, 0.05, { vol: 0.1, to: 500, delay });
      tone(1000, 0.07, { vol: 0.1, to: 450, delay: delay + 0.08 });
      tone(1200, 0.12, { vol: 0.1, to: 600, delay: delay + 0.17 });
    },
    flap() { noise(0.05, { vol: 0.05, freq: 900, q: 0.8 }); },
    miss() { tone(320, 0.25, { type: 'triangle', vol: 0.15, to: 90 }); },
    thud() { noise(0.12, { vol: 0.3, freq: 200, type: 'lowpass' }); tone(90, 0.12, { type: 'triangle', vol: 0.2, to: 50 }); },
    taunt() {
      // "lêu lêu" kiểu 8-bit
      melody([N.E5, N.C5, N.E5, N.C5], 0.13, { vol: 0.1 });
    },
    hmph() {
      noise(0.3, { vol: 0.25, freq: 500, type: 'lowpass', to: 150 });
      tone(130, 0.28, { type: 'sawtooth', vol: 0.08, to: 85, delay: 0.04 });
    },
    dogLaugh() {
      for (let i = 0; i < 4; i++) tone(220 - i * 15, 0.08, { type: 'sawtooth', vol: 0.08, to: 160, delay: i * 0.12 });
    },
    roundStart() { melody([N.C5, N.E5, N.G5, N.C6, 0, N.G5, N.C6], 0.1, { vol: 0.1 }); },
    roundClear() { melody([N.G4, N.C5, N.E5, N.G5, N.E5, N.G5, N.C6], 0.1, { vol: 0.12 }); },
    perfect() { melody([N.C6, N.G5, N.C6, N.G5, N.C6], 0.08, { vol: 0.1 }, 0.8); },
    gameOver() { melody([N.G4, N.F4, N.E4, N.D4, N.C4], 0.22, { type: 'triangle', vol: 0.18 }); },
    tick() { tone(1500, 0.03, { vol: 0.05 }); },
    countBeep() { tone(660, 0.12, { vol: 0.12 }); },
    go() { tone(1320, 0.25, { vol: 0.12 }); },
    combo(level) { tone(700 + level * 140, 0.06, { vol: 0.08, delay: 0.18 }); tone(900 + level * 140, 0.08, { vol: 0.08, delay: 0.24 }); },
    bonus() { melody([N.C6, N.E5, N.G5, N.C6], 0.06, { vol: 0.1 }, 0.15); },
    win() { melody([N.C5, N.E5, N.G5, N.C6, 0, N.A5, N.C6], 0.12, { vol: 0.12 }); },
    plop() { tone(520, 0.08, { type: 'triangle', vol: 0.1, to: 200 }); },
    splat() { noise(0.1, { vol: 0.12, freq: 300, type: 'lowpass' }); },
    bonk() { tone(1400, 0.05, { vol: 0.12, to: 700 }); noise(0.08, { vol: 0.15, freq: 2500, q: 3 }); },
    boss() {
      melody([N.C4, N.C4, N.G4, N.C4, N.C4, N.A4, N.G4, N.C5], 0.11, { type: 'sawtooth', vol: 0.09 });
      this.cluck(0.95);
    },
    whiff() { noise(0.12, { vol: 0.1, freq: 400, to: 900, q: 1 }); },
  };
})();
