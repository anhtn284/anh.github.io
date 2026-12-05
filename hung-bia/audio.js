// localStorage an toàn: trình duyệt chặn storage thì get trả null, set trả false (không ném lỗi)
const Store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
};

// Âm thanh tổng hợp bằng WebAudio (không cần file)
const Sound = (() => {
  let ctx = null, muted = Store.get('hb_muted') === '1';
  function ac() {
    if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, dur, type = 'square', vol = 0.15, delay = 0, slide = 0) {
    if (muted) return; const a = ac(); if (!a) return;
    const t = a.currentTime + delay, o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, vol = 0.2, delay = 0, hp = 1500) {
    if (muted) return; const a = ac(); if (!a) return;
    const t = a.currentTime + delay, len = Math.floor(a.sampleRate * dur);
    const buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const s = a.createBufferSource(), g = a.createGain(), f = a.createBiquadFilter();
    f.type = 'highpass'; f.frequency.value = hp; s.buffer = buf; g.gain.value = vol;
    s.connect(f).connect(g).connect(a.destination); s.start(t);
  }
  return {
    unlock: ac,
    get muted() { return muted; },
    toggle() { muted = !muted; Store.set('hb_muted', muted ? '1' : '0'); return muted; },
    clink() { tone(1800, 0.08, 'triangle', 0.12); tone(2600, 0.1, 'triangle', 0.08, 0.03); },
    bonus() { [660, 880, 1320].forEach((f, i) => tone(f, 0.12, 'square', 0.1, i * 0.07)); },
    bad() { tone(300, 0.3, 'sawtooth', 0.12, 0, -200); },
    crash() { noise(0.35, 0.3, 0, 2500); tone(900, 0.15, 'triangle', 0.08, 0, -500); },
    ice() { tone(2200, 0.25, 'sine', 0.1, 0, -1200); },
    full() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.12, 'square', 0.1, i * 0.08)); },
    drumroll() { for (let i = 0; i < 14; i++) noise(0.05, 0.12, i * 0.045, 400); },
    cymbal() { noise(0.9, 0.25, 0, 5000); tone(196, 0.4, 'square', 0.12); tone(262, 0.4, 'square', 0.1, 0.05); },
    pop() { noise(0.25, 0.4, 0, 300); tone(160, 0.35, 'sawtooth', 0.18, 0, -110); tone(900, 0.12, 'square', 0.08, 0.05, 600); },
    over() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.25, 'square', 0.12, i * 0.2)); },
  };
})();
