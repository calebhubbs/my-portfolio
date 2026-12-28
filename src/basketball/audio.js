// All sound is synthesised in the browser. No audio files, nothing to license. No crowd wash either: filtered noise held for more than a moment sounds like surf.
let ac,
  out,
  bus,
  lp,
  wet,
  noiseBuf,
  white,
  on = false;
export const Sound = {
  dispose() {
    on = false;
    if (ac) {
      out.disconnect();
      ac.close().catch(() => {});
    }
    ac = out = bus = lp = wet = noiseBuf = white = null;
  },
  get on() {
    return on;
  },
  start(enabled) {
    on = enabled;
    if (ac) {
      ac.resume?.();
      this.set(enabled);
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      ac = new AC();
    } catch {
      return;
    }
    out = ac.createGain();
    out.gain.value = enabled ? 0.8 : 0;
    const comp = ac.createDynamicsCompressor();
    out.connect(comp).connect(ac.destination);
    // the house: everything in the bowl runs through one filter, so it is muffled in the tunnel and opens up as you step out
    bus = ac.createGain();
    lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 9000;
    lp.Q.value = 0.4;
    bus.connect(lp).connect(out);
    noiseBuf = ac.createBuffer(2, ac.sampleRate * 4, ac.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = noiseBuf.getChannelData(c);
      let b = 0;
      for (let i = 0; i < d.length; i++) {
        b = b * 0.96 + (Math.random() * 2 - 1) * 0.04;
        d[i] = b * 5 + (Math.random() * 2 - 1) * 0.12;
      }
    }
    {
      const n = ac.sampleRate * 1.1,
        ir = ac.createBuffer(2, n, ac.sampleRate);
      for (let c = 0; c < 2; c++) {
        const d = ir.getChannelData(c);
        for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2);
      }
      const cv = ac.createConvolver();
      cv.buffer = ir;
      wet = ac.createGain();
      wet.gain.value = 0.06;
      wet.connect(cv).connect(out);
    }
  },
  set(v) {
    on = v;
    if (ac) {
      out.gain.cancelScheduledValues(ac.currentTime);
      out.gain.linearRampToValueAtTime(v ? 0.8 : 0, ac.currentTime + 0.15);
    }
  },
  _tone(f, d, g, type = 'sine', slide = 0, when = 0) {
    if (!ac || !on) return;
    const t = ac.currentTime + when,
      o = ac.createOscillator(),
      G = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f + slide), t + d);
    G.gain.setValueAtTime(g, t);
    G.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(G).connect(out);
    o.start(t);
    o.stop(t + d + 0.02);
  },
  _hiss(f, q, d, g, type = 'bandpass', when = 0) {
    if (!ac || !on) return;
    const t = ac.currentTime + when,
      s = ac.createBufferSource(),
      b = ac.createBiquadFilter(),
      G = ac.createGain();
    s.buffer = noiseBuf;
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    G.gain.setValueAtTime(0.0001, t);
    G.gain.linearRampToValueAtTime(g, t + d * 0.18);
    G.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(b).connect(G).connect(out);
    s.start(t, Math.random() * 3, d + 0.1);
  },
  foot(k = 1) {
    this._tone(92, 0.07, 0.16 * k, 'sine', -34);
    this._hiss(900, 0.7, 0.05, 0.2 * k);
  }, // a shoe landing on hardwood
  squeak(k = 1) {
    this._tone(1500 + Math.random() * 500, 0.09, 0.045 * k, 'triangle', 700);
    this._hiss(3100, 7, 0.1, 0.32 * k);
  },
  slam() {
    this._tone(70, 0.34, 0.9, 'sine', -34);
    this._tone(212, 0.22, 0.3, 'triangle', -40);
    this._hiss(520, 0.8, 0.2, 0.9);
  },
  bounce(k = 1) {
    this._tone(150, 0.11, 0.5 * k, 'sine', -80);
    this._hiss(1700, 0.8, 0.035, 0.35 * k);
  },
  rim(k = 1) {
    for (const [f, g] of [
      [523, 0.16],
      [811, 0.11],
      [1290, 0.08],
      [1986, 0.04],
    ])
      this._tone(f * (1 + Math.random() * 0.02), 0.32, g * k, 'triangle');
    this._tone(120, 0.07, 0.3 * k);
  },
  glass(k = 1) {
    this._tone(210, 0.13, 0.35 * k, 'sine', -60);
    this._hiss(900, 1, 0.06, 0.4 * k);
  },
  // the net: a rush of air that swells, brightens and falls away as the cords whip through. k = 1 is a clean one; off the iron it is shorter and duller
  swish(k = 1) {
    if (!ac || !on) return;
    const t = ac.currentTime + 0.005,
      d = 0.34 + 0.24 * k,
      r = 0.94 + Math.random() * 0.12;
    white ??= (() => {
      const b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate),
        x = b.getChannelData(0);
      for (let n = 0; n < x.length; n++) x[n] = Math.random() * 2 - 1;
      return b;
    })();
    const layer = (type, q, freqs, gains, flutter) => {
      const S = ac.createBufferSource(),
        F = ac.createBiquadFilter(),
        G = ac.createGain();
      S.buffer = white;
      S.loop = true;
      F.type = type;
      F.Q.value = q;
      F.frequency.setValueAtTime(freqs[0][1] * r, t);
      for (const [u, f] of freqs.slice(1)) F.frequency.exponentialRampToValueAtTime(f * r, t + u * d);
      G.gain.setValueCurveAtTime(
        Float32Array.from({ length: 64 }, (_, n) => {
          const u = n / 63;
          let a = 0;
          while (a < gains.length - 2 && u > gains[a + 1][0]) a++;
          const [u0, g0] = gains[a],
            [u1, g1] = gains[a + 1],
            z = Math.min(1, (u - u0) / (u1 - u0));
          return (
            (g0 + (g1 - g0) * z * z * (3 - 2 * z)) *
            (1 - flutter * (0.5 + 0.5 * Math.cos(u * u * 40)) * Math.min(1, u * 3))
          );
        }),
        t,
        d,
      );
      S.connect(F).connect(G).connect(out);
      S.start(t, Math.random() * 0.4);
      S.stop(t + d + 0.02);
    };
    layer(
      'bandpass',
      1.0,
      [
        [0, 620],
        [0.24, 3300],
        [0.55, 2300],
        [1, 900],
      ],
      [
        [0, 0],
        [0.22, 0.42 * k],
        [0.48, 0.28 * k],
        [1, 0],
      ],
      0.32,
    ); // the body of it
    layer(
      'bandpass',
      0.7,
      [
        [0, 2600],
        [0.2, 6800],
        [1, 3600],
      ],
      [
        [0, 0],
        [0.17, 0.13 * k],
        [0.42, 0.06 * k],
        [0.8, 0],
        [1, 0],
      ],
      0.15,
    );
  }, // the air on top
};
