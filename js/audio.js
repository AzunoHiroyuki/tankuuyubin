'use strict';
/* 音はすべてその場で合成する(音声ファイルなし) */
const Snd = {
  on: true, ctx: null,
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    try {
      const c = this.ctx = new C(), g = (v, to) => { const n = c.createGain(); n.gain.value = v; n.connect(to); return n; };
      this.out = g(this.on ? .5 : 0, c.destination); this.bus = g(0, this.out); this.mus = g(.32, this.out);
      const nb = this.nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 420; this.lp.connect(g(.16, this.bus));
      this.osc = [1, 1.01, .5].map((k, i) => { const o = c.createOscillator(); o.type = i < 2 ? 'sawtooth' : 'triangle'; o.frequency.value = 62 * k; o.k = k; o.connect(this.lp); o.start(); return o; });
      const w = c.createBufferSource(); w.buffer = nb; w.loop = true; this.wf = c.createBiquadFilter(); this.wf.type = 'bandpass'; this.wf.frequency.value = 700; this.wf.Q.value = .6; this.wg = g(.1, this.bus); w.connect(this.wf); this.wf.connect(this.wg); w.start();
      this.next = c.currentTime + .1; this.beat = 0; setInterval(() => this.music(), 90);
    } catch (e) { this.ctx = null; }
  },
  mute(m) { this.on = !m; if (this.ctx) this.out.gain.setTargetAtTime(m ? 0 : .5, this.ctx.currentTime, .05); },
  engine(active, sp, bank) {
    if (!this.ctx) return; const t = this.ctx.currentTime, f = 48 + sp * .34 + bank * 7;
    this.bus.gain.setTargetAtTime(active ? 1 : 0, t, .15); this.osc.forEach(o => o.frequency.setTargetAtTime(f * o.k, t, .1));
    this.lp.frequency.setTargetAtTime(240 + sp * 3.4, t, .1); this.wf.frequency.setTargetAtTime(300 + sp * 9, t, .15); this.wg.gain.setTargetAtTime(.03 + sp * .0016 + this.storm * (.09 + .05 * Math.sin(t * 1.3)), t, .15);
  },
  note(f, t, len, vol, type = 'triangle', to = this.mus) { const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(g); g.connect(to); o.start(t); o.stop(t + len + .05); },
  noise(t, len, vol, fr) { const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.nb; s.loop = true; f.type = 'bandpass'; f.frequency.setValueAtTime(fr, t); f.frequency.exponentialRampToValueAtTime(fr * .3, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); s.connect(f); f.connect(g); g.connect(this.out); s.start(t, Math.random()); s.stop(t + len); },
  tune: 0, playing: false, storm: 0,
  music() {
    if (!this.ctx || this.ctx.state !== 'running' || this.hush) return; const t = this.ctx.currentTime; if (this.next < t - .5) this.next = t;
    const M = n => 440 * Math.pow(2, (n - 69) / 12), P = [[[50, 57, 62, 66], [47, 54, 59, 62], [43, 50, 59, 62], [45, 52, 57, 64]], [[45, 52, 59, 60], [41, 48, 57, 64], [48, 55, 60, 64], [43, 50, 57, 59]], [[53, 60, 65, 69], [50, 57, 62, 65], [46, 53, 62, 65], [48, 55, 60, 67]], [[50, 57, 62, 66], [55, 59, 62, 67], [52, 59, 62, 67], [45, 52, 57, 61]], [[45, 52, 57, 60], [45, 53, 57, 62], [41, 48, 57, 60], [40, 52, 56, 59]], [[52, 59, 62, 67], [48, 55, 64, 67], [50, 57, 62, 66], [47, 54, 62, 66]], [[45, 52, 57, 64], [48, 55, 60, 64], [50, 57, 62, 65], [52, 56, 62, 68]], [[45, 52, 57, 60], [41, 48, 56, 60], [43, 50, 58, 62], [40, 52, 56, 62]], [[48, 55, 64, 67], [45, 52, 60, 64], [41, 53, 60, 65], [43, 55, 59, 62]]][this.tune];
    while (this.next < t + .25) {
      const b = this.beat++, ch = P[(b >> 4) % 4], st = b % 16, sp = this.playing ? .155 : this.tune === 8 ? .27 : .2;
      if (st === 0) ch.forEach((n, i) => this.note(M(n), this.next, sp * 17, i ? .09 : .2, 'sine'));
      const seq = [0, 2, 3, 1, 2, 3, 1, 2]; if (this.playing || st % 2 === 0) this.note(M(ch[seq[b % 8]] + 12), this.next, .32, .085);
      if ([0, 3, 6, 10, 12].includes(st) && (b >> 5) % 3 !== 2) this.note(M(ch[(st * 7 + (b >> 4) * 3) % 4] + 24), this.next, .7, .075, 'sine');
      if (this.playing && st % 4 === 0) this.note(M(ch[0] - (st % 8 ? 0 : 12)), this.next, .25, .2); this.next += sp;
    }
  },
  fx(k, n = 0) {
    if (!this.ctx) return; const t = this.ctx.currentTime, N = (f, d, l, v, y) => this.note(f, t + d, l, v, y, this.out);
    if (k === 'get') { const f = 587 * Math.pow(2, [0, 2, 4, 7, 9][n % 5] / 12); N(f, 0, .3, .2); N(f * 1.5, .07, .4, .18); }
    if (k === 'wind') { N(880, 0, .25, .1, 'sine'); this.noise(t, .3, .12, 2200); }
    if (k === 'hit') { this.noise(t, .5, .8, 500); N(90, 0, .4, .5, 'square'); }
    if (k === 'gun') { this.noise(t, .09, .3, 1500); N(150, 0, .07, .12, 'square'); }
    if (k === 'mg') { this.noise(t, .06, .17, 2600); N(196, 0, .045, .06, 'square'); }
    if (k === 'beep') N(1320, 0, .07, .07, 'square');
    if (k === 'near') { this.noise(t, .28, .35, 1800); }
    if (k === 'flare') { this.noise(t, .35, .25, 3000); N(520, 0, .2, .08); }
    if (k === 'light') [523, 659, 784, 1047].forEach((f, i) => N(f, i * .06, .6, .13));
    if (k === 'ok') [587, 740, 880, 1175, 1480].forEach((f, i) => N(f, i * .11, .9, .16));
    if (k === 'bad') [440, 370, 294].forEach((f, i) => N(f, i * .17, .6, .14));
    if (k === 'talk') N(300 + n * 34 + Math.random() * 40, 0, .05, .05, 'square');
    if (k === 'radio') { this.noise(t, .22, .22, 2600); N(1180, .05, .06, .06, 'square'); N(1480, .12, .07, .06, 'square'); }
    if (k === 'slam') { this.noise(t, .4, .75, 460); N(74, 0, .34, .4, 'square'); N(46, .02, .5, .4, 'sine'); N(1860, .01, .12, .03, 'square'); }
    if (k === 'roar') { this.noise(t, 2.2, .7, 240); N(52, 0, 2.4, .5, 'sine'); N(69, .3, 2, .3, 'triangle'); N(104, .5, 1.6, .12, 'sawtooth'); }
    if (k === 'suck') { this.noise(t, 6.4, .55, 900); this.noise(t + 2.4, 4.2, .6, 1700); N(41, 0, 6.6, .4, 'sine'); N(62, 1.5, 5, .2, 'triangle'); }
    if (k === 'slow') { N(660, 0, .5, .12, 'sine'); N(440, .1, .7, .12, 'sine'); }
    if (k === 'ui') N(740, 0, .12, .1);
  }
};
