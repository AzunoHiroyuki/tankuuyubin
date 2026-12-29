'use strict';
/* 四つ目の空路「迷子の島」: 自由に飛べる島。
   x=東, z=南, y=高さ(m)。向き yaw は 0 が北、増えると右(東)へ回る。 */
STAGES.push({
  id: 'isle', free: true, name: '迷子の島', sub: '地図を見ながら自由に飛び、ジェットパックで逃げる子をさがす', len: Infinity, speed: 60, need: 6, item: 'kid',
  mission: 'マンタに追われる6人を助け出し、港へ帰る', unit: '人',
  pal: { uSkyLow: '#f6e7dc', uSkyMid: '#bfcde0', uSkyHi: '#839fcb', uFog: '#c5cee0', uShade: '#949dc4', uWin: '#f5e4bd', ink: '#1d3841', sun: [.55, .68, .48], moon: 1, fogD: .00055 }
});
STAGES.push({ // 物語の第一幕
  id: 'mega', name: '空の見えない街', sub: '', len: 6550, gap: 118, speed: 86, amp: 1.25, seed: 34, need: 6, item: 'letter', mission: '巨大な街を抜け、救出へ向かえ', unit: '依頼',
  order: ['overpass', 'signs', 'slit', 'wiresHigh', 'signs', 'overpass', 'frame', 'wiresHigh', 'pipes', 'signs', 'slit', 'shutter', 'train', 'signs', 'pipes', 'shutter', 'signs', 'wiresCross', 'slit', 'shutter', 'train', 'signs', 'shutter', 'crane', 'pipes', 'slit'],
  pal: { uSkyLow: '#86b0b6', uSkyMid: '#7ba6b0', uSkyHi: '#6f9aa8', uFog: '#7faab2', uShade: '#7090a6', uWin: '#fbe6b4', ink: '#112630', sun: [.35, .8, .5], moon: 0, fogD: .0056, tint: '#dcebf0', night: .55, mark: 0 }
});
/* 島の時刻: 0=昼 .5=夕 1=夜 */
const HOURS = [
  { uSkyLow: '#f6e7dc', uSkyMid: '#bfcde0', uSkyHi: '#839fcb', uFog: '#c5cee0', uShade: '#949dc4', uTint: '#fdfbff', ink: '#22304a', night: 0 },
  { uSkyLow: '#fbd3bd', uSkyMid: '#bda9d6', uSkyHi: '#6f7dbf', uFog: '#bcaed4', uShade: '#8a86bd', uTint: '#f0d9f0', ink: '#282a4c', night: .45 },
  { uSkyLow: '#78a9e4', uSkyMid: '#3d70c6', uSkyHi: '#1d3a90', uFog: '#4f80cd', uShade: '#7f92d2', uTint: '#8fabf6', ink: '#121c48', night: 1 }
].map(h => { const o = {}; for (const k in h) o[k] = typeof h[k] === 'string' ? C3(h[k]) : h[k]; return o; });
function setHour(t, ink) { const i = t < .5 ? 0 : 1, f = clamp(t * 2 - i, 0, 1), a = HOURS[i], b = HOURS[i + 1]; for (const k in a) if (k[0] === 'u') U[k].value.copy(a[k]).lerp(b[k], f); ink.copy(a.ink).lerp(b.ink, f); U.uNight.value = lerp(a.night, b.night, f); }
const HARB = { x: 520, z: 1330 };
const ISLE_HALF = 1800, ISLE_R = 1720;
const PLACES = [['電線の街', -750, 350], ['ビルの谷', -600, -390], ['積み家の山', 150, -750], ['水没街', 860, -430], ['風車の屋上', 650, 500], ['気球長屋', -1130, 1050], ['飛行場', 0, 1130], ['あかりの港', 520, 1130]];
/* via=[進入点, 本人, 離脱点] は動作確認の自動操縦が使う通り道 */
const KIDS = [ // dir=行き来する向き amp=その幅 lat=横のふくらみ w=速さ
  { n: 'ソラ', pn: '父', ph: '電線だらけの街の大通りで、うちの子を見た人がいるんです。どうか、ソラを!', h: '電線だらけの街の大通りで、マンタに追われてる!', c: '#e2705c', hr: '#6a4a3c', x: -750, y: 30, z: 350, dir: [0, 1], amp: 100, lat: 5, w: .24, say: '電線、こわかったあ! あのマンタ、しつこいんだよ!', in: [-750, 33, 680], out: [-750, 90, -60] },
  { n: 'ハル', pn: '母', ph: 'ビルにはさまれた、深い水路へ行ったきりです。ハルを、お願いします', h: 'ビルにはさまれた水路を、ずっと逃げてます', c: '#f0b04e', hr: '#4a4450', x: -560, y: 27, z: -330, dir: [-.71, -.70], amp: 90, lat: 5, w: .26, say: '助かりました。……あれ、マンタもついてくる?', in: [-250, 45, 8], out: [-900, 120, -640] },
  { n: 'ミナ', pn: '父', ph: '家が積みかさなった山のてっぺんで、マンタに追われているそうです!', h: '家が積みかさなった山の、てっぺんで追いかけっこ!', c: '#6fa8c9', hr: '#39405a', x: 150, y: 0, z: -750, top: 42, dir: [0, 1], amp: 90, lat: 9, w: .26, say: '雲の上まで追ってきたの! でも、ちょっと楽しかった', in: [150, 385, -330], out: [150, 385, -1100] },
  { n: 'トト', pn: '母', ph: '水に沈んだ街の、ビルの門のあたりです。まだ小さい子なんです', h: '水に沈んだ街で、ビルの門をくぐってるよ', c: '#7fb58a', hr: '#8a5a3a', x: 850, y: 19, z: -450, dir: [0, 1], amp: 50, lat: 4, w: .42, say: 'この子、遊びたかっただけみたい', in: [850, 40, -40], out: [850, 90, -860] },
  { n: 'リコ', pn: '父', ph: 'ふたつならんだ風車のところです。目をまわしていないか、心配で', h: 'ふたつならんだ風車のあいだを飛んでるよ', c: '#d98aa6', hr: '#b5764a', x: 650, y: 0, z: 500, top: 34, dir: [0, 1], amp: 95, lat: 7, w: .25, say: '風車のまわりで追いかけっこ、目がまわるう', in: [650, 90, 900], out: [650, 130, 150] },
  { n: 'ユズ', pn: '母', ph: '海の上の、気球でうかぶ長屋のほうへ飛んでいきました。もう燃料が……', h: '海の上の、気球でうかぶ長屋のところです', c: '#a493c9', hr: '#55433f', x: -1130, y: 130, z: 1050, dir: [1, 0], amp: 85, lat: 7, w: .26, say: '燃料、ぎりぎりでした。……並んで飛ぶと、きれいですね', in: [-700, 130, 1050], out: [-1310, 150, 1050] }
];

/* 髪型は無線の顔に合わせる。jet=true でジェットパックを背負って飛ぶ姿 */
function kidGeo(i, jet) {
  const b = new Builder(), SK = '#f3cfae', D = '#35525a', { c: col, hr: HR } = KIDS[i], S = (x, y, z, r, c, ry = r, rz = r) => b.geo(G.sph, mtx(x, y, z, 0, 0, 0, r, ry, rz), c);
  b.geo(G.cone, mtx(0, 0, 0, 0, 0, 0, .78, 1.7, .62), col); S(0, 1.35, 0, .62, SK, .6, .6); S(0, 1.55, .12, .69, HR, .56, .64); for (const x of [-1, 1]) S(x * .23, 1.3, -.55, .085, D, .12, .06);
  if (i === 0) { for (const x of [-.44, -.22, 0, .22, .44]) for (let k = 0; k < 6; k++) { const a = -.45 + k * .42; S(x * (1 - k * .06), 1.58 + Math.cos(a) * .56 * (1 - Math.abs(x) * .28), .14 + Math.sin(a) * .66, .15, HR, .13, .17); } /* 編みこみと、耳のうしろの三つ編み */
    for (const e of [-1, 1]) { for (let k = 0; k < 5; k++) S(e * (.62 + (k % 2) * .07), 1.22 - k * .24, .42 + k * .03, .19 - k * .015, HR, .17, .18); S(e * .65, .12, .56, .1, '#e2705c'); } }
  if (i === 1) { b.geo(G.cyl, mtx(0, 1.68, .02, .12, 0, 0, .71, .16, .68), D); for (const x of [-1, 1]) S(x * .25, 1.76, -.58, .2, '#cfe6e4', .18, .12); }
  if (i === 2) { S(0, .95, .42, .56, HR, 1.0, .3); for (const x of [-1, 1]) S(x * .54, 1.05, .1, .17, HR, .72, .26); }
  if (i === 3) for (let k = 0; k < 11; k++) { const a = k * .63, y = k % 3; S(Math.cos(a) * (.58 - y * .12), 1.55 + y * .24, .14 + Math.sin(a) * .5, .3, HR); }
  if (i === 4) for (const x of [-1, 1]) { S(x * .72, 1.72, .15, .16, '#e2705c'); S(x * .95, 1.35, .2, .24, HR, .5, .24); }
  if (i === 5) S(0, 2.14, .16, .3, HR);
  for (const x of [-1, 1]) {
    if (jet) { b.tube([V3(x * .3, -.8, 0), V3(x * .33, -1.6, .15)], .17, SK); b.geo(G.lowsph, mtx(x * .33, -1.68, .1, 0, 0, 0, .23, .17, .34), D); b.tube([V3(x * .5, .5, 0), V3(x * .85, 1.2, -.3), V3(x * .62, 2.2, -.35)], .15, col, 0, 5, .12); b.geo(G.cyl, mtx(x * .33, .42, .72, 0, 0, 0, .28, 1.15, .28), '#f6ead0'); S(x * .33, 1.0, .72, .28, '#e2705c'); b.geo(G.cone, mtx(x * .33, -.28, .72, 0, 0, 0, .27, .34, .27), D); b.box(mtx(x * .33, .35, -.36, .18), .16, .9, .1, D); }
    else b.tube([V3(x * .5, .5, 0), V3(x * .8, 1.0, -.1), V3(x * 1.0, 1.75, 0)], .15, col, 0, 5, .12);
  }
  return b.geometry();
}
const flameGeo = () => { const b = new Builder(); for (const x of [-1, 1]) { b.geo(new T.CylinderGeometry(.24, .02, 1.7, 8), mtx(x * .33, -1.25, .72), '#ffb45e', 6); b.geo(new T.CylinderGeometry(.13, .01, 1.0, 8), mtx(x * .33, -.92, .72), '#fff6d0', 6); } return b.geometry(); };

let FLAME = null;
function buildIsle(def) {
  const R = rng(77), rr = (a, b) => a + (b - a) * R(), pick = a => a[Math.floor(R() * a.length)], group = new T.Group(), cols = [], anim = [];
  /* ---- 高さ ---- */
  const seg = (px, pz, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((px - a[0]) * dx + (pz - a[1]) * dz) / (dx * dx + dz * dz), 0, 1); return Math.hypot(px - a[0] - dx * t, pz - a[1] - dz * t); };
  const GA = [-300, -47], GB = [-560, -330], GC = [-860, -600];
  const raw = (x, z) => {
    const n1 = noise3(x * .0031 + 7, 1, z * .0031), n2 = noise3(x * .011, 3, z * .011), n3 = noise3(x * .035, 5, z * .035);
    const e = Math.hypot(x / 1400, (z - 80) / 1370) + (n1 - .5) * .42 + (n2 - .5) * .08;
    let h = -14 + 26 * smooth(1, .84, e) + smooth(.9, .6, e) * (n1 * 18 + n2 * 16);
    const w = Math.hypot(x - 650, z - 500); h += smooth(520, 100, w) * (n1 * 12 + 8);
    const m = Math.hypot(x - 150, z + 750) * (1 + (n2 - .5) * .35); h += 262 * Math.pow(Math.max(0, 1 - m / 620), 1.55) * (.86 + .28 * n3 * smooth(0, 80, m));
    const lg = Math.hypot(x - 850, z + 450) + (n2 - .5) * 90; h = lerp(-9, h, smooth(250, 390, lg));
    h = lerp(lerp(-5, 13, smooth(30, 36, seg(x, z, GA, GB) < seg(x, z, GB, GC) ? seg(x, z, GA, GB) : seg(x, z, GB, GC))), h, smooth(34, 66, Math.min(seg(x, z, GA, GB), seg(x, z, GB, GC))));
    h = lerp(10, h, smooth(300, 400, Math.max(Math.abs(x + 750), Math.abs(z - 350)))); h = lerp(12, h, smooth(1, 1.5, Math.max(Math.abs(x) / 130, Math.abs(z - 1120) / 260)));
    const hb = Math.hypot(x - HARB.x, z - HARB.z) + (n2 - .5) * 22; h = lerp(h, lerp(-9, 4.5 + smooth(208, 370, hb) * 46, smooth(174, 192, hb)), smooth(450, 370, hb) * smooth(1490, 1400, z));
    return h;
  };
  const N = 300, D = ISLE_HALF * 2 / N, HG = new Float32Array((N + 1) * (N + 1)); for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) HG[j * (N + 1) + i] = raw(i * D - ISLE_HALF, j * D - ISLE_HALF);
  const ground = (x, z) => { const u = (x + ISLE_HALF) / D, v = (z + ISLE_HALF) / D; if (u < 0 || v < 0 || u >= N || v >= N) return -14; const i = u | 0, j = v | 0, a = u - i, b = v - j, o = j * (N + 1) + i; return lerp(lerp(HG[o], HG[o + 1], a), lerp(HG[o + N + 1], HG[o + N + 2], a), b); };
  const H = (x, z) => Math.max(0, ground(x, z));
  { // 地面。頂点は共有し、索引だけ区画に分けて見えない所を省く
    const n = (N + 1) * (N + 1), P = new Float32Array(n * 3), Nn = new Float32Array(n * 3), C = new Float32Array(n * 3), UV = new Float32Array(n * 2), K = new Float32Array(n).fill(10), c = new T.Color();
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
      const o = j * (N + 1) + i, x = i * D - ISLE_HALF, z = j * D - ISLE_HALF, h = HG[o], g = (a, b) => HG[clamp(j + b, 0, N) * (N + 1) + clamp(i + a, 0, N)], v = V3(g(-1, 0) - g(1, 0), 2 * D, g(0, -1) - g(0, 1)).normalize();
      P.set([x, h, z], o * 3); Nn.set([v.x, v.y, v.z], o * 3); UV.set([x, z], o * 2); const t = noise3(x * .008, 9, z * .008), town = Math.max(Math.abs(x + 750), Math.abs(z - 350)) < 285;
      c.set(h < 1.6 ? '#d9d8ce' : h < 6 ? '#c3c6bf' : town ? '#a3b4b2' : h > 200 + t * 40 ? '#dfe2e4' : t > .55 ? '#a3aeb0' : t > .4 ? '#95a4a8' : '#aeb3b0'); C.set([c.r, c.g, c.b], o * 3);
    }
    const A = { position: new T.BufferAttribute(P, 3), normal: new T.BufferAttribute(Nn, 3), color: new T.BufferAttribute(C, 3), uv: new T.BufferAttribute(UV, 2), aKind: new T.BufferAttribute(K, 1) }, S = 50;
    for (let J = 0; J < N; J += S) for (let I = 0; I < N; I += S) {
      const ix = []; let top = -99; for (let j = J; j < J + S; j++) for (let i = I; i < I + S; i++) { const o = j * (N + 1) + i, q = o + N + 1; top = Math.max(top, HG[o], HG[o + 1], HG[q], HG[q + 1]); ix.push(o, q, o + 1, q, q + 1, o + 1); }
      if (top < -1) continue; const g = new T.BufferGeometry(); for (const k in A) g.setAttribute(k, A[k]); g.setIndex(new T.Uint32BufferAttribute(ix, 1)); g.boundingSphere = new T.Sphere(V3((I + S / 2) * D - ISLE_HALF, top / 2, (J + S / 2) * D - ISLE_HALF), Math.hypot(S * D * .71, top)); group.add(new T.Mesh(g, MAT));
    }
    const sea = new Builder(); sea.geo(new T.PlaneGeometry(1, 1, 12, 12), mtx(0, 0, 0, -Math.PI / 2, 0, 0, 9600, 9600, 1), '#86b3cd', 5, (i, a, b) => [a * 9600, b * 9600]); group.add(sea.mesh());
  }

  /* ---- 当たり判定の部品: d(x,y,z)=表面までの距離 ---- */
  const col = (x, z, r, d) => cols.push({ x, z, r, d });
  const cBox = (x, y, z, a, b, c) => col(x, z, Math.hypot(a, c), (X, Y, Z) => { const p = Math.abs(X - x) - a, q = Math.abs(Y - y) - b, s = Math.abs(Z - z) - c; return Math.hypot(Math.max(p, 0), Math.max(q, 0), Math.max(s, 0)) + Math.min(Math.max(p, q, s), 0); });
  const cBall = (x, y, z, r) => col(x, z, r, (X, Y, Z) => Math.hypot(X - x, Y - y, Z - z) - r);
  const cCyl = (x, z, r, top) => col(x, z, r, (X, Y, Z) => Math.max(Math.hypot(X - x, Z - z) - r, Y - top));
  const cCap = (a, b, r) => { const v = b.clone().sub(a), L = v.lengthSq(), q = V3(0, 0, 0); col((a.x + b.x) / 2, (a.z + b.z) / 2, Math.sqrt(L) / 2 + r, (X, Y, Z) => { q.set(X - a.x, Y - a.y, Z - a.z); const t = clamp(q.dot(v) / L, 0, 1); return Math.hypot(q.x - v.x * t, q.y - v.y * t, q.z - v.z * t) - r; }); };
  const cRot = (x, y, z, a, b, c, ry) => { const C = Math.cos(ry), S = Math.sin(ry); col(x, z, Math.hypot(a, c), (X, Y, Z) => { const u = X - x, v = Z - z, p = Math.abs(u * C - v * S) - a, q = Math.abs(Y - y) - b, s = Math.abs(u * S + v * C) - c; return Math.hypot(Math.max(p, 0), Math.max(q, 0), Math.max(s, 0)) + Math.min(Math.max(p, q, s), 0); }); };
  /* 屋上の高さの地図。空賊や表紙の飛行はこれより上を飛ぶ */
  const TOP = new Float32Array(N * N), roofs = [], stamp = (x, z, r, top, hue) => { roofs.push([x, z, r, top, hue]); const f = v => clamp(Math.floor((v + ISLE_HALF) / D), 0, N - 1); for (let j = f(z - r); j <= f(z + r); j++) for (let i = f(x - r); i <= f(x + r); i++) TOP[j * N + i] = Math.max(TOP[j * N + i], top); };
  const top = (x, z) => { const i = Math.floor((x + ISLE_HALF) / D), j = Math.floor((z + ISLE_HALF) / D); return Math.max(H(x, z), i < 0 || j < 0 || i >= N || j >= N ? 0 : TOP[j * N + i]); };
  const RCK = ['#a7a596', '#b3ae9b', '#98a196'], bl = {}, B = (x, z) => bl[Math.floor(x / 300) + ',' + Math.floor(z / 300)] ||= new Builder();
  const box = (x, y, z, w, h, d, c, k = 0, uv, ry = 0) => B(x, z).box(mtx(x, y, z, 0, ry), w, h, d, c, k, uv);
  const rock = (x, y, z, a, b, c, q) => B(x, z).geo(pick(ROCK), mtx(x, y, z, 0, rr(0, 6), 0, a, b, c), q || pick(RCK), 2);
  const wire = (a, b, sag, deco) => {
    const at = (t, o) => V3(lerp(a[0], b[0], t) + o, lerp(a[1], b[1], t) - sag * 4 * t * (1 - t) + o * .5, lerp(a[2], b[2], t) + o), q = B(a[0], a[2]);
    for (let i = 0; i < 5; i++) { const o = rr(-.9, .9), p = []; for (let j = 0; j <= 10; j++) p.push(at(j / 10, o)); q.tube(p, i < 2 ? .2 : .1, '#35565e', 0, 4); }
    for (let i = 1; i < 6; i++) { const m = at(i / 6, 0); if (deco) q.box(mtx(m.x, m.y - 1, m.z, 0, Math.atan2(b[0] - a[0], b[2] - a[2]) + Math.PI / 2), 2, 1.6, .12, pick(['#e58a70', '#f7ead0', '#7fb3b5'])); else q.geo(G.sph, mtx(m.x, m.y, m.z, 0, 0, 0, .7, .7, .7), '#fbf4e2'); }
    for (let i = 0; i < 4; i++) cCap(at(i / 4, 0), at((i + 1) / 4, 0), .8);
  };

  /* ---- 電線の街 ---- */
  { const DK = ['#5d8a93', '#6d989d', '#54808a', '#82a8a8', '#93b1ab'], cx = -750, cz = 350, P = 64;
    for (let i = -4; i < 4; i++) for (let j = -4; j < 4; j++) {
      const x = cx + (i + .5) * P, z = cz + (j + .5) * P, r = Math.hypot(i + .5, j + .5); if (r > 4.4 || R() < .07) continue; const h = rr(46, 74) + smooth(4, .5, r) * rr(10, 90), w = rr(27, 32), d = rr(27, 32);
      box(x, 10 + h / 2 - 2, z, w, h + 4, d, pick(DK), 11); cBox(x, 10 + h / 2, z, w / 2, h / 2, d / 2); stamp(x, z, w / 2, 10 + h, 1); box(x, 10.2, z, w + 9, .8, d + 9, '#c3d3c8'); box(x + 6, 10 + h + 2, z, 6, 4, 6, '#7fa3a3'); B(x, z).tube([V3(x - 8, 10 + h, z), V3(x - 8, 18 + h, z)], .13, '#35565e', 0, 3);
      for (let k = 0; k < 5; k++) { const e = R() < .5 ? -1 : 1, y = rr(15, 6 + h); if (R() < .5) box(x + e * (w / 2 + .7), y, z + rr(-10, 10), 1.5, 1.3, 2, '#cfd9cd'); else box(x + rr(-10, 10), y, z + e * (d / 2 + .7), 2, 1.3, 1.5, '#cfd9cd'); }
      if (R() < .75) { const e = R() < .5 ? -1 : 1; box(x + e * (w / 2 + 2), rr(19, 24), z + rr(-9, 9), 3.2, 12.5, .6, pick(['#e9d9b8', '#d98972', '#4e7a83', '#efe5cc']), 4, pick(ATLAS.v)); }
      if (R() < .4) box(x, 10 + h + 5, z, 18, 4.6, .6, pick(['#d98972', '#e9d9b8']), 4, pick(ATLAS.h));
    }
    for (let j = -3; j < 4; j++) for (const i of [-2, 0, 2]) { const x = cx + i * P, z = cz + j * P + 12, y = i ? rr(24, 36) : j % 2 ? 46 : 42; wire([x - 17, y + 3, z], [x + 17, y + 2, z + 6], 3); for (const e of [-1, 1]) { B(x, z).tube([V3(x + e * 15, 9, z), V3(x + e * 15, y + 3, z)], .32, '#48707a', 0, 6); } }
    for (let z = cz - 260; z < cz + 260; z += 22) box(cx, 10.12, z, .6, .1, 9, '#f3ead2');
  }

  /* ---- 風の峡谷 ---- */
  for (const [a, y] of [[.3, 74], [.62, 66], [1.35, 70], [1.7, 78]]) { const p = a < 1 ? [lerp(GA[0], GB[0], a), lerp(GA[1], GB[1], a)] : [lerp(GB[0], GC[0], a - 1), lerp(GB[1], GC[1], a - 1)], k = .707 * 58; wire([p[0] - k, y, p[1] + k], [p[0] + k, y, p[1] - k], 5, 1); }
  for (const [a, e] of [[.45, -1], [.8, 1], [1.25, -1], [1.55, 1]]) { const p = a < 1 ? [lerp(GA[0], GB[0], a), lerp(GA[1], GB[1], a)] : [lerp(GB[0], GC[0], a - 1), lerp(GB[1], GC[1], a - 1)], x = p[0] - e * 21, z = p[1] + e * 21; B(x, z).geo(G.cyl, mtx(x, 14, z, 0, 0, 0, 6, 52, 6), '#c9b9a6'); for (const y of [22, 32]) B(x, z).geo(G.cyl, mtx(x, y, z, 0, 0, 0, 6.2, 4, 6.2), '#d98972'); cCyl(x, z, 6.4, 40); }

  /* ---- 月の入り江 ---- */
  const WALL = ['#a9bdb8', '#bcc6b4', '#cdc5b0', '#aeb7c1', '#cbb1a6', '#97aeb0', '#bdbcab', '#b7a9bb'];
  const gateB = (x, z, rad, k) => { const h = rad * 1.15; for (const e of [-1, 1]) { box(x + e * (rad + k * .5), h / 2, z, k * 2, h + 16, k * 2.4, pick(WALL), 11); cBox(x + e * (rad + k * .5), h / 2, z, k, h / 2 + 8, k * 1.2); } box(x, h + k * 1.4, z, rad * 2 + k * 3, k * 2.8, k * 2.4, pick(WALL), 11); cBox(x, h + k * 1.4, z, rad + k * 1.5, k * 1.4, k * 1.2); box(x, h + k * 1.2, z + k * 1.25, rad * 1.5, rad * .36, .6, '#d98972', 4, pick(ATLAS.h)); box(x, h + k * 1.2, z - k * 1.25, rad * 1.5, rad * .36, .6, '#e9d9b8', 4, pick(ATLAS.h)); box(x + rad * .4, h + k * 3.4, z, k * 2, k * 1.4, k * 1.6, pick(WALL), 11); };
  gateB(850, -450, 24, 8); gateB(790, -575, 19, 7); gateB(985, -400, 17, 6);
  for (const [x, z, r, h] of [[760, -390, 10, 58], [925, -350, 9, 80], [955, -530, 11, 96], [735, -500, 9, 48], [890, -640, 10, 72], [1040, -480, 9, 56]]) { const a = rr(-.09, .09); B(x, z).box(mtx(x, h / 2 - 6, z, a, 0, rr(-.09, .09)), r * 1.8, h + 16, r * 1.8, pick(WALL), 11); box(x, 2.2, z, r * 2.5, 1.2, r * 2.5, '#d9d8ce'); cCyl(x, z, r * 1.2, h * .97); stamp(x, z, r, h + 4, 2); }
  for (let i = 0; i < 4; i++) { const m = new T.Mesh(MANTA ||= mantaGeo(), MAT2), o = i * 1.6, c = { x: 0, z: 0, r: 5, mv: true, d: (X, Y, Z) => Math.hypot(X - m.position.x, (Y - m.position.y) * 2, Z - m.position.z) - 4.5 }; group.add(m); cols.push(c); anim.push(t => { const a = t * .13 + o, q = 135 + i * 16; m.position.set(850 + Math.cos(a) * q, 42 + i * 9 + Math.sin(t + i) * 3, -450 + Math.sin(a) * q); m.rotation.set(0, -a - Math.PI, .2); c.x = m.position.x; c.z = m.position.z; }); }

  /* ---- 風車の丘 ---- */
  const mill = (x, z, k, v) => {
    const g = H(x, z), Y = g + 24 * k, b = B(x, z), hx = z + 4.6 * k; b.geo(G.cone, mtx(x, g + 11 * k, hx, 0, 0, 0, 5 * k, 24 * k, 5 * k), '#f3e9d4'); b.geo(G.cone, mtx(x, Y + 1.6 * k, hx, 0, 0, 0, 3.8 * k, 4.6 * k, 3.8 * k), '#d98972'); for (let i = 0; i < 3; i++) box(x, g + (4 + i * 6) * k, z - .2 * k, 1.6 * k, 2.4 * k, 1.6 * k, '#557783'); b.box(mtx(x, Y, z), 1.3 * k, 1.3 * k, 6 * k, '#7d6a58'); cCyl(x, hx, 4 * k, Y + 3 * k);
    const w = new Builder(), L = 15 * k; for (let i = 0; i < 4; i++) { const m = mtx(0, 0, 0, 0, 0, i * Math.PI / 2), u = (...q) => m.clone().multiply(mtx(...q)); w.box(u(0, L / 2, 0), .5, L, .5, '#7d6a58'); w.box(u(1.3 * k, L * .56, .1), 2.5 * k, L * .84, .15, '#fbf1dc'); for (let j = 0; j < 7; j++) w.box(u(1.3 * k, L * (.17 + j * .13), .2), 2.6 * k, .2, .2, '#c98f76'); }
    const m = w.mesh(); m.position.set(x, Y, z - 3 * k); group.add(m); anim.push(t => { m.rotation.z = t * v; });
    col(x, z - 3 * k, L, (X, y, Z) => { const dz = Math.abs(Z - m.position.z) - .6; let q = 99; for (let i = 0; i < 4; i++) { const a = m.rotation.z + i * Math.PI / 2, ux = -Math.sin(a), uy = Math.cos(a), dx = X - x, dy = y - Y, s = clamp(dx * ux + dy * uy, 0, L); q = Math.min(q, Math.hypot(dx - ux * s, dy - uy * s) - 1.2); } return Math.hypot(Math.max(q, 0), Math.max(dz, 0)); });
  };
  mill(616, 500, 1.35, .7); mill(684, 500, 1.35, -.8); for (const [x, z, k] of [[520, 610, 1.1], [790, 420, 1.2], [560, 370, 1], [820, 600, 1.05], [450, 470, .9]]) mill(x, z, k, rr(.5, 1));

  /* ---- 浮き岩 ---- */
  const isl = (x, y, z, r) => { const b = B(x, z), c = pick(WALL), a = r * .72, Y = y + r * 2.35; b.box(mtx(x, y - r * .35, z), a * 2, r * 1.5, a * 2, c, 11); b.box(mtx(x + a * .3, y + r * .62, z - a * .2), a * 1.1, r * .6, a * 1.2, pick(WALL), 11); b.box(mtx(x - a * .2, y - r * 1.35, z), a * 1.2, r * .7, a * 1.3, pick(WALL), 11); b.box(mtx(x, y + r * .42, z), a * 2.3, .7, a * 2.3, '#8c8f92'); b.box(mtx(x, y - r * 1.02, z), a * 2.2, .8, a * 2.2, '#8c8f92');
    b.box(mtx(x + a + 2.2, y - r * .3, z), 4, r * 1.1, .6, pick(['#d98972', '#e9d9b8']), 4, pick(ATLAS.v)); b.geo(G.sph, mtx(x, Y, z, 0, 0, 0, r * .86, r * .8, r * .86), pick(['#e3a08c', '#e9d9b8', '#8fb3b5', '#c3a3c0'])); b.geo(G.cyl, mtx(x, Y, z, 0, 0, 0, r * .875, r * .13, r * .875), '#fbf4e2'); for (const [p, q] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.tube([V3(x + p * a, y + r * .45, z + q * a), V3(x + p * r * .5, Y - r * .5, z + q * r * .5)], .16, '#4d5560', 0, 3); cBox(x, y - r * .5, z, a + .4, r * 1.2, a + .4); cBall(x, Y, z, r * .8); };
  for (const [x, y, z, r] of [[-1130, 158, 1092, 17], [-1125, 104, 1008, 16], [-1085, 160, 1010, 13], [-1175, 100, 1088, 15], [-1190, 165, 1015, 14], [-1060, 96, 1095, 12], [-1130, 82, 1055, 11], [-1010, 140, 1110, 12], [-1260, 130, 1105, 14], [-1000, 120, 985, 9]]) isl(x, y, z, r);

  /* ---- 飛行場とゴール ---- */
  const GZ = 1060, GY = 12; box(0, GY + .1, 1130, 34, .3, 400, '#d3d0bd'); for (let z = 950; z < 1320; z += 26) box(0, GY + .3, z, 1.2, .1, 13, '#fbf4e2');
  for (const e of [-1, 1]) { box(e * 24, GY + 17, GZ, 3.4, 36, 3.4, '#f7ead0'); for (let j = 0; j < 5; j++) box(e * 24, GY + 3 + j * 6.8, GZ, 3.6, 3.2, 3.6, '#e2705c'); cBox(e * 24, GY + 17, GZ, 1.8, 18, 1.8); }
  box(0, GY + 37, GZ, 52, 7, 2, '#f7ead0', 4, ATLAS.h[6]); box(0, GY + 41, GZ, 54, 1, 3, '#e2705c'); box(0, GY + 33, GZ, 54, 1, 3, '#e2705c'); cBox(0, GY + 37, GZ, 27, 4.4, 1.6);
  for (const z of [1090, 1150, 1210]) { box(-72, GY + 7, z, 34, 14, 40, '#dfe0cb'); B(-72, z).geo(G.cyl, mtx(-72, GY + 13, z, Math.PI / 2, 0, 0, 17.5, 41, 8), '#d98972'); box(-54.8, GY + 5, z, .4, 10, 26, '#557783'); cBox(-72, GY + 10, z, 17, 11, 20); }
  box(64, GY + 13, 1100, 9, 26, 9, '#f1e6d0'); box(64, GY + 28, 1100, 14, 6, 14, '#a9cfd0', 1); box(64, GY + 32, 1100, 16, 1.2, 16, '#e2705c'); cBox(64, GY + 16, 1100, 7, 17, 7);

  /* ---- あかりの港: 入り江をかこむ白い家々 ---- */
  const lamp = fxMat(2, '#ffdf9a', 1), glow = (x, y, z, k) => { const m = new T.Mesh(LQ, lamp); m.position.set(x, y, z); m.scale.setScalar(k); group.add(m); }, LQ = new T.PlaneGeometry(1, 1);
  { const WH = ['#f7f4ea', '#eef0f2', '#f8ead6', '#e6ecf4'], PI = Math.PI, spot = (A, r) => [HARB.x + Math.cos(A) * r, HARB.z + Math.sin(A) * r], face = A => Math.atan2(-Math.cos(A), -Math.sin(A)), CH = -PI / 2 - .42;
    for (let r = 222, row = 0; r < 372; r += 25, row++) for (let A = -PI * .97 + (row % 2) * .04; A < -PI * .03;) {
      const w = rr(15, 23), d = rr(13, 18), st2 = w / r; A += st2 / 2; if (R() < .1 || (Math.abs(A - CH) < .13 && r > 235 && r < 310)) { A += st2 / 2; continue; } const [x, z] = spot(A, r), g = H(x, z), h = rr(8, 15) + row * .8, ry = face(A), c = pick(WH), b = B(x, z), m = mtx(x, g - 5, z, 0, ry), u = (...q) => m.clone().multiply(mtx(...q));
      b.box(u(0, (h + 5) / 2, 0), w, h + 5, d, c, 1); b.box(u(0, h + 5.3, 0), w + .5, .9, d + .5, '#ffffff'); if (R() < .5) b.box(u(rr(-3, 3), h + 7.6, -1), w * .5, 5, d * .55, pick(WH), 1); if (R() < .13) b.geo(G.sph, u(0, h + 5.4, 0, 0, 0, 0, 5, 4.6, 5), pick(['#6f9fdc', '#f7f4ea']));
      b.box(u(rr(-w / 3, w / 3), 6.6, d / 2 + .15), 1.8, 3.4, .3, '#5b86c9'); if (R() < .4) b.box(u(0, 9.4, d / 2 + 1.3), w * .7, .3, 2.6, pick(['#e58a70', '#7fa8dc', '#f7ead0'])); if (R() < .4) glow(x - Math.cos(A) * (d / 2 + 1.5), g + 5, z - Math.sin(A) * (d / 2 + 1.5), 11); cCyl(x, z, w * .56, g + h + 1); A += st2 / 2 + rr(.004, .02);
    }
    { const [x, z] = spot(CH, 272), g = H(x, z), b = B(x, z), m = mtx(x, g - 3, z, 0, face(CH)), u = (...q) => m.clone().multiply(mtx(...q)); b.box(u(0, 13, 0), 30, 26, 24, '#f7f4ea', 1); b.geo(G.cyl, u(0, 28, 0, 0, 0, 0, 11.6, 6, 11.6), '#eef0f2'); b.geo(G.sph, u(0, 31, 0, 0, 0, 0, 11.4, 11, 11.4), '#8fb4e6'); b.geo(G.cyl, u(0, 43, 0, 0, 0, 0, 1.3, 4, 1.3), '#f7f4ea'); b.geo(G.sph, u(0, 45.4, 0, 0, 0, 0, 1.2, 1.2, 1.2), '#fbe6b4', 6);
      b.box(u(20, 18, 6), 9, 36, 9, '#f7f4ea'); b.box(u(20, 32, 10.6), 4, 6, .3, '#ffe3a0', 6); b.geo(G.sph, u(20, 36, 6, 0, 0, 0, 4.8, 4.6, 4.8), '#8fb4e6'); b.box(u(0, 8, 12.2), 6, 11, .4, '#ffe3a0', 6); cCyl(x, z, 18, g + 40); glow(x, g + 14, z + 14, 40); }
    for (let A = -PI * .96; A < -PI * .04; A += .06) { const [x, z] = spot(A, 201); box(x, 4.6, z, 13.5, 1.6, 17, '#dcdcd6', 0, null, face(A)); }
    for (let A = -PI * .9, i = 0; A < -PI * .1; A += .15, i++) {
      const [x, z] = spot(A, 194), b = B(x, z); b.tube([V3(x, 5, z), V3(x, 12.5, z)], .22, '#3f5590', 0, 5); b.geo(G.sph, mtx(x, 13, z, 0, 0, 0, .95, .95, .95), '#fff0c0', 6); glow(x, 13, z, 24);
      if (i % 2) { const [X, Z] = spot(A + .07, 203), ry = face(A + .07); box(X, 10, Z, 13, .5, 8, pick(['#f7ead0', '#e58a70', '#8fb4e6']), 0, null, ry); box(X, 7.4, Z, 11, 3.4, 4, '#ffe3a0', 6, null, ry); for (let k = 0; k < 5; k++) { const [q, t] = spot(A + .035 + k * .016, 196); b.geo(G.cone, mtx(q, 6.4, t, 0, 0, 0, .55, 1.9, .5), pick(['#e2705c', '#f0b04e', '#6fa8c9', '#7fb58a'])); b.geo(G.lowsph, mtx(q, 7.8, t, 0, 0, 0, .5, .5, .5), '#6a4a3c'); } }
    }
    for (const [dx, dz, ry] of [[-95, -95, .6], [-120, -40, 1.2], [70, -120, -.4], [110, -70, -1], [-40, -135, .2], [130, 10, 1.5]]) { const x = HARB.x + dx, z = HARB.z + dz, b = B(x, z), m = mtx(x, .8, z, 0, ry), u = (...q) => m.clone().multiply(mtx(...q)); b.geo(G.sph, u(0, .4, 0, 0, 0, 0, 7.5, 2, 2.8), '#f7f4ea'); b.box(u(0, 1.5, 0), 11.6, .5, 4.2, '#5b86c9'); b.box(u(-1.5, 3.2, 0), 3.6, 3, 2.8, '#f7f4ea'); b.box(u(-1.5, 3.6, 0), 3.7, 1, 2.9, '#ffe3a0', 6); b.tube([V3(2, 1.5, 0), V3(2, 11, 0)].map(v => v.applyMatrix4(m)), .16, '#6d6558'); glow(x, 5, z, 13); }
    for (const e of [-1, 1]) { const x = HARB.x + e * 27, z = HARB.z - 20; rock(x, 0, z, 9, 4, 9); B(x, z).geo(G.cone, mtx(x, 18, z, 0, 0, 0, 5, 32, 5), '#f7f4ea'); for (const y of [10, 22]) B(x, z).geo(G.cyl, mtx(x, y, z, 0, 0, 0, y < 15 ? 4.6 : 3.75, 4.5, y < 15 ? 4.6 : 3.75), '#e2705c'); B(x, z).geo(G.cyl, mtx(x, 36.4, z, 0, 0, 0, 2.4, 4.6, 2.4), '#fff0c0', 6); B(x, z).geo(G.sph, mtx(x, 39, z, 0, 0, 0, 3.1, 2, 3.1), '#5b86c9'); glow(x, 37, z, 46); cCyl(x, z, 4, 40); }
    for (let i = 1; i < 16; i++) { const t = i / 16; B(HARB.x, HARB.z).geo(G.sph, mtx(HARB.x - 27 + 54 * t, 39 - 14 * t * (1 - t), HARB.z - 20, 0, 0, 0, .6, .6, .6), i % 2 ? '#ffe3a0' : '#bfe0ff', 6); }
  }
  /* 海の向こうにそびえる、出てきた街 */
  for (let i = 0; i < 26; i++) { const x = -1500 + i * 105 + rr(-30, 30), h = 230 + 330 * Math.exp(-(((x + 200) / 620) ** 2)) + rr(-60, 70); const z = 2260 + rr(-50, 120), q = B(x, z), u0 = q.u.length; box(x, h / 2 - 20, z, rr(95, 150), h, 120, pick(['#7f93ad', '#8c9db4', '#7488a4']), 1); for (let k = u0; k < q.u.length; k++) q.u[k] /= 4.5; } box(-200, 125, 2126, 72, 62, 6, '#fff3d2', 6); box(-200, 125, 2132, 92, 82, 4, '#66799a');

  /* ---- 積み重なった巨大な街。二棟×二棟をひとかたまりにし、あいだを通りにする ---- */
  const AVE = [[-185, 1560, -10, 900], [0, 950, 0, -170], [0, 850, 650, 850], [0, 760, -750, 760], [0, 250, 560, 250], [0, -60, -250, 8], [0, -170, 150, -330], [650, 150, 850, -40], [520, 480, 520, 980], [-750, 760, -700, 1050], [-750, -60, -300, -47]]; /* 広い通り */
  for (const k of [0, 1, 3, 4, 5]) { const q = KIDS[k], l = Math.hypot(q.in[0] - q.x, q.in[2] - q.z), e = 1 + 330 / l; AVE.push([q.x + (q.in[0] - q.x) * e, q.z + (q.in[2] - q.z) * e, q.out[0], q.out[2]]); }
  const canal = (x, z) => Math.min(seg(x, z, GA, GB), seg(x, z, GB, GC)), ok = (x, z, r) => ground(x, z) > 5 && Math.max(Math.abs(x + 750), Math.abs(z - 350)) > 284 + r && !(Math.abs(x) < 105 + r && z > 830 - r) && Math.hypot(x - HARB.x, z - HARB.z) > 420 + r && Math.hypot(x - 650, z - 500) > 190 + r && AVE.every(a => seg(x, z, [a[0], a[1]], [a[2], a[3]]) > 27 + r);
  const NEON = ['#ff9db0', '#8ff0dc', '#ffd98a', '#c9a8ff'];
  const tower = (x, z, w, d, h, ry = 0) => {
    const g = H(x, z), T1 = g + h, b = B(x, z), m = mtx(x, g, z, 0, ry), u = (...q) => m.clone().multiply(mtx(...q)), c = pick(WALL), cbox = ry ? cRot : cBox; b.box(u(0, h / 2 - 9, 0), w, h + 18, d, c, 11); cbox(x, g + h / 2 - 9, z, w / 2, h / 2 + 9, d / 2, ry); let up = T1;
    b.box(u(0, h + .5, 0), w + 1.6, 1.4, d + 1.6, '#8f989b'); if (R() < .62) { const k = rr(7, 26); b.box(u(0, h + k / 2, 0), w * .62, k, d * .66, pick(WALL), 11); cbox(x, T1 + k / 2, z, w * .31, k / 2, d * .33, ry); up += k; }
    for (let i = 0; i < 6; i++) { const e = R() < .5 ? -1 : 1, H2 = h * rr(.3, .85), y = rr(H2 / 2 + 5, h - H2 / 2), k = rr(5, 11), o = rr(-.34, .34); if (R() < .5) b.box(u(e * (w / 2 + .7), y, o * d), 2.4, H2, k, pick(WALL), 11); else b.box(u(o * w, y, e * (d / 2 + .7)), k, H2, 2.4, pick(WALL), 11); }
    for (let i = 0; i < 2; i++) b.box(u(rr(-.4, .4) * w, h + 2.6, rr(-.4, .4) * d), rr(4, 8), rr(3, 5.5), rr(4, 7), pick(['#b9a99c', '#8fa3a6', '#c79a86', '#a7b39f'])); b.geo(G.lowsph, u(w * .38, h + 3.6, d * -.38, 0, 0, 0, 2.3, 2.9, 2.3), '#d8dcd6'); for (let i = 0; i < 2; i++) { const p = V3(rr(-.4, .4) * w, h, rr(-.4, .4) * d).applyMatrix4(m), q = p.clone(); q.y += rr(8, 19); b.tube([p, q], .16, '#4d5560', 0, 3); }
    for (let i = 0; i < 2; i++) if (R() < .7) { const e = R() < .5 ? -1 : 1, L = rr(13, 24), y = Math.min(h - L, rr(16, 78)); b.box(R() < .5 ? u(e * (w / 2 + 3.2), y, rr(-.3, .3) * d) : u(rr(-.3, .3) * w, y, e * (d / 2 + 3.2), 0, Math.PI / 2), 5.6, L, .8, pick(['#e9d9b8', '#d98972', '#4e7a83', '#efe5cc', '#8b6f96']), 4, pick(ATLAS.v)); }
    if (R() < .55) { const e = R() < .5 ? -1 : 1, L = rr(9, 20); b.box(u(e * (w / 2 + 1.1), rr(20, h * .8), rr(-.4, .4) * d), 1, L, 1, pick(NEON), 6); } if (R() < .1) b.box(u(0, up - g + 5, 0), w * .8, 8, .8, pick(['#d98972', '#e9d9b8']), 4, pick(ATLAS.h));
    stamp(x, z, Math.max(w, d) / 2, up + 4, 0); return T1;
  };
  { const PB = 118, at = {}; for (let i = -13; i < 13; i++) for (let j = -12; j < 13; j++) for (let k = 0; k < 4; k++) {
      const w = rr(34, 41), d = rr(34, 41), a = k & 1, c = k >> 1, x = (i + .5) * PB + (a ? 1 : -1) * w / 2, z = (j + .5) * PB + (c ? 1 : -1) * d / 2; if (!ok(x, z, 20) || canal(x, z) < 116 || R() < .05) continue;
      const n = noise3(x * .0042, 3, z * .0042), dm = Math.hypot(x - 150, z + 750), hb = Math.hypot(x - HARB.x, z - HARB.z); let h = lerp(62, 235, smooth(.32, .68, n)) * rr(.68, 1.14) * lerp(.5, 1, smooth(5, 15, ground(x, z))); h = lerp(rr(16, 30), h, smooth(120, 560, dm)); if (hb < 900) h = Math.min(h, 46 + (hb - 430) * .3 + rr(0, 20)); at[[i * 2 + a, j * 2 + c]] = [x, z, tower(x, z, w, d, h), w, d];
    }
    for (const K in at) { const [I, J] = K.split(',').map(Number), p = at[K]; for (const [di, dj] of [[1, 0], [0, 1]]) { if (di ? !(I & 1) : !(J & 1)) continue; const q = at[[I + di, J + dj]]; if (!q) continue; const lo = Math.min(p[2], q[2]) - H(p[0], p[1]); if (lo < 44) continue; const g = H(p[0], p[1]), v = R(); /* 通りをまたぐ渡り廊下と電線 */
        const x0 = p[0] + di * p[3] / 2, x1 = q[0] - di * q[3] / 2, z0 = p[1] + dj * p[4] / 2, z1 = q[1] - dj * q[4] / 2; if (v < .13) { const y = g + rr(30, lo - 8), L = di ? x1 - x0 + 4 : z1 - z0 + 4, X = di ? (x0 + x1) / 2 : p[0], Z = di ? p[1] : (z0 + z1) / 2; box(X, y, Z, di ? L : 8, 6, di ? 8 : L, pick(WALL), 11); cBox(X, y, Z, di ? L / 2 : 4, 3, di ? 4 : L / 2); } else if (v < .33) { const y = g + rr(24, Math.min(lo - 4, 90)); wire(di ? [x0, y, p[1]] : [p[0], y, z0], di ? [x1, y + rr(-4, 4), p[1]] : [p[0], y + rr(-4, 4), z1], 3, R() < .6); } } }
    for (const [A, C] of [[GA, GB], [GB, GC]]) { const L = Math.hypot(C[0] - A[0], C[1] - A[1]), ux = (C[0] - A[0]) / L, uz = (C[1] - A[1]) / L; for (let t = 10; t < L; t += 41) for (const e of [-1, 1]) for (const o of [66, 106]) { const x = A[0] + ux * t - uz * e * o, z = A[1] + uz * t + ux * e * o; if (canal(x, z) < o - 3 || !ok(x, z, 6) || AVE.slice(0, 11).some(a => seg(x, z, [a[0], a[1]], [a[2], a[3]]) < 48)) continue; tower(x, z, 39, 38, o < 70 ? rr(84, 150) : rr(130, 230), Math.atan2(-uz, ux)); } }
  }

  { const TIN = ['#c98f7c', '#8fb0ad', '#d9c08f', '#a99bb5', '#9aa7a5', '#c7a58f'], cor = AVE.slice(11); /* すき間をうめる低い小屋と屋台 */
    for (let i = 0, n = 0; i < 9000 && n < 1150; i++) { const x = rr(-1400, 1400), z = rr(-1350, 1420), g = ground(x, z), w = rr(9, 17), d = rr(9, 17); if (g < 5.5 || top(x, z) > g + 1 || top(x + w * .6, z) > H(x + w * .6, z) + 1 || top(x - w * .6, z) > H(x - w * .6, z) + 1 || top(x, z + d * .6) > H(x, z + d * .6) + 1 || top(x, z - d * .6) > H(x, z - d * .6) + 1) continue;
      if (canal(x, z) < 54 || (Math.abs(x) < 112 && z > 830) || Math.hypot(x - HARB.x, z - HARB.z) < 425 || Math.max(Math.abs(x + 750), Math.abs(z - 350)) < 280 || Math.min(Math.hypot(x - 616, z - 500), Math.hypot(x - 684, z - 500)) < 34 || cor.some(a => seg(x, z, [a[0], a[1]], [a[2], a[3]]) < 20) || cols.some(c => Math.abs(c.x - x) < 30 && Math.abs(c.z - z) < 30 && Math.hypot(c.x - x, c.z - z) < c.r + w * .7)) continue;
      n++; const h = rr(5, 15), b = B(x, z), t = pick(TIN); b.box(mtx(x, g + h / 2 - 2, z), w, h + 4, d, pick(WALL), 11); b.box(mtx(x, g + h + .5, z, rr(-.07, .07), 0, rr(-.07, .07)), w + 2.4, .7, d + 2.4, t); if (R() < .45) b.box(mtx(x + rr(-2, 2), g + h + 3, z), w * .5, 4.6, d * .5, pick(TIN)); if (R() < .5) { const e = R() < .5 ? -1 : 1; b.box(mtx(x + e * (w / 2 + 1.8), g + 4, z, 0, 0, -e * .25), 4, .35, d * .8, pick(['#e58a70', '#f7ead0', '#7fb3b5'])); } if (R() < .22) b.box(mtx(x, g + h + 3, z + d / 2 + .6), w * .9, 3.4, .5, '#d98972', 4, pick(ATLAS.h)); cBox(x, g + h / 2 - 2, z, w / 2, h / 2 + 2.6, d / 2); }
  }

  /* ---- 雲 ---- */
  for (let i = 0; i < 40; i++) { const ringed = i < 9, A = ringed ? i / 9 * 6.283 : rr(0, 6.283), q = ringed ? rr(230, 290) : rr(500, 2100), k = ringed ? rr(45, 70) : rr(60, 130), m = new T.Mesh(CLOUDS[i % 4], MAT); m.position.set(ringed ? 150 + Math.cos(A) * q : Math.cos(A) * q, ringed ? rr(185, 215) : rr(270, 430), ringed ? -750 + Math.sin(A) * q : Math.sin(A) * q); m.rotation.y = rr(0, 6); m.scale.set(k, k * .8, k); group.add(m); }
  const far = new T.Group(); for (let i = 0; i < 15; i++) { const A = i / 15 * 6.283, k = rr(420, 700), m = new T.Mesh(CLOUDS[i % 4], MAT); m.position.set(Math.sin(A) * 2700, -60, -Math.cos(A) * 2700); m.rotation.y = -A; m.scale.set(k, k * .9, k * .4); m.frustumCulled = false; far.add(m); } group.add(far);
  for (const k in bl) group.add(bl[k].mesh());

  /* ---- 子どもと風の珠 ---- */
  const kids = KIDS.map((q, i) => {
    const o = { ...q, i, got: false }; if (q.top) o.y = H(q.x, q.z) + q.top; o.m = new T.Group(); o.bx = o.x; o.by = o.y; o.bz = o.z; const body = new T.Group(); body.rotation.x = -.85; body.scale.setScalar(1.6); o.fl = new T.Mesh(FLAME ||= flameGeo(), MAT); body.add(new T.Mesh(kidGeo(i, true), MAT), o.fl); o.m.add(body);
    o.tr = new Trail(60, .5, '#fffaf0', .75); o.ray = new T.Mesh(MANTA ||= mantaGeo(), MAT2); o.ray.scale.setScalar(.85); o.ray.frustumCulled = false; group.add(o.tr.mesh, o.ray); o.rp = V3(o.bx, o.by, o.bz + 40); const s = new T.Mesh(new T.PlaneGeometry(30, 30), fxMat(2, '#fff0c8', .55)); s.position.y = 3; o.m.add(s);
    const g = new T.PlaneGeometry(1, 1); g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 0, 1, 1, 0, 1, 1], 2)); o.beam = new T.Mesh(g, fxMat(0, q.c, .8)); o.beam.position.set(q.x, o.y + 232, q.z); o.beam.scale.set(11, 440, 1); group.add(o.m, o.beam); return o;
  });
  const winds = [[0, 60, 700], [-380, 60, 560], [-750, 95, 120], [-420, 75, -180], [-700, 60, -470], [-300, 260, -640], [150, 300, -420], [480, 160, -640], [850, 45, -250], [1050, 60, -250], [900, 80, 150], [650, 110, 760], [300, 70, 900], [-500, 110, 1050], [-1300, 130, 1050], [250, 60, 200]].map(q => { const m = new T.Mesh(new T.PlaneGeometry(16, 16), fxMat(2, '#fffbe0', 1)); m.position.set(...q); m.position.y = Math.max(q[1], top(q[0], q[2]) + (top(q[0], q[2]) > H(q[0], q[2]) + 3 ? 24 : 35)); group.add(m); return { m, t: 0 }; });

  /* ---- 地図の下絵 ---- */
  const map = document.createElement('canvas'); map.width = map.height = 600; { const g = map.getContext('2d'), im = g.createImageData(600, 600), c = new T.Color(), at = (i, j) => ground(i * 6 - ISLE_HALF, j * 6 - ISLE_HALF);
    for (let j = 0; j < 600; j++) for (let i = 0; i < 600; i++) { const h = at(i, j), r = at(i + 1, j), d = at(i, j + 1); c.set(h < -8 ? '#8fc0c4' : h < 0 ? '#aed3cf' : h < 6 ? '#efe0bb' : h < 45 ? '#cfd2c6' : h < 110 ? '#c0c4be' : h < 220 ? '#b3b6b6' : '#eef0ee'); let k = 1 + clamp((h - r) * .035 + (h - d) * .035, -.2, .16); if (h > -1 && Math.floor(h / 30) !== Math.floor(r / 30) || h > -1 && Math.floor(h / 30) !== Math.floor(d / 30)) k *= .84; if ((h < 0) !== (r < 0) || (h < 0) !== (d < 0)) k = .4; im.data.set([c.r * 255 * k, c.g * 255 * k, c.b * 255 * k, 255], (j * 600 + i) * 4); }
    g.putImageData(im, 0, 0); const q = (x, z, w, d, f) => { g.fillStyle = f; g.fillRect((x - w / 2 + ISLE_HALF) / 6, (z - d / 2 + ISLE_HALF) / 6, w / 6, d / 6); }; for (const [x, z, r, t] of roofs) q(x, z, r * 2 - 3, r * 2 - 3, ['#a9b7ae', '#8ba3a4', '#76909a', '#627c8c'][clamp(Math.floor(t / 70), 0, 3)]); q(0, 1130, 34, 400, '#f7efdb'); q(0, GZ, 60, 14, '#d95f4c'); for (let r = 222; r < 372; r += 25) for (let A = -3.04; A < -.1; A += 21 / r) q(HARB.x + Math.cos(A) * r, HARB.z + Math.sin(A) * r, 15, 15, '#fffdf4'); for (const c of cols) if (c.r > 9 && c.r < 18 && c.x < -950 && c.z > 960 && c.z < 1120) { g.fillStyle = '#98a196'; g.beginPath(); g.arc((c.x + ISLE_HALF) / 6, (c.z + ISLE_HALF) / 6, c.r / 6, 0, 7); g.fill(); }
    q(-72, 1150, 34, 160, '#d98972'); }

  const st = { def, free: true, len: Infinity, obs: [], items: [], ways: [], checks: [0, 0, 0], total: 6, group, far, kids, winds, map, H, top, cols, foes: [], gate: V3(HARB.x, 20, HARB.z - 20), lamp, hour: 0, fly: null, aim: null, leave: null };
  /* 機体を基準にした座標。s は機体からの前方距離として使う */
  st.pos = (s, X, Y, out = V3(0, 0, 0)) => { const f = st.fly, d = s - f.s, a = f.yaw; return out.set(f.px + Math.sin(a) * d + Math.cos(a) * X, Y, f.pz - Math.cos(a) * d + Math.sin(a) * X); };
  st.yaw = () => st.fly.yaw; st.slope = () => 0; st.h = () => -40;
  const HB = new Map(), hk = (i, j) => i * 4096 + j, moving = cols.filter(c => c.mv); for (const c of cols) if (!c.mv) { const q = c.r + 9; for (let i = Math.floor((c.x - q) / 80); i <= Math.floor((c.x + q) / 80); i++) for (let j = Math.floor((c.z - q) / 80); j <= Math.floor((c.z + q) / 80); j++) { const k = hk(i, j); HB.has(k) ? HB.get(k).push(c) : HB.set(k, [c]); } }
  st.hit = (x, y, z) => { let m = 99; const f = c => { const dx = x - c.x, dz = z - c.z, q = c.r + 9; if (dx * dx + dz * dz < q * q) m = Math.min(m, c.d(x, y, z)); }, L = HB.get(hk(Math.floor(x / 80), Math.floor(z / 80))); if (L) for (const c of L) f(c); for (const c of moving) f(c); return m; };
  st.path = (k, t, o = {}) => { const a = t * k.w + k.i * 1.3, u = Math.sin(a) * k.amp, v = Math.cos(a) * k.lat; o.x = k.bx + k.dir[0] * u - k.dir[1] * v; o.z = k.bz + k.dir[1] * u + k.dir[0] * v; o.y = k.by + Math.sin(t * 1.3 + k.i * 2) * 1.5; return o; };
  let T0 = 0; const Q = {}, dv = V3(0, 0, 0), wp = V3(0, 0, 0);
  /* 助けたあとのマンタの並び位置(右, 上, 前) */
  const LV = V3(-.13, .3, -1).normalize(), SLOT = [[12.5, .5, 4], [-12.5, .5, 4], [19, 4, 15], [-19, 4, 15], [27, 1.5, 29], [-27, 1.5, 29]];
  st.update = (s, t) => {
    const dt = clamp(t - T0, 0, .05), f = st.fly; T0 = t; for (const a of anim) a(t);
    for (const k of kids) {
      if (!k.got) k.ray.visible = true; if (st.leave === null) k.ray.scale.setScalar(.85);
      k.m.visible = k.beam.visible = k.tr.mesh.visible = !k.got; if (st.wake) k.beam.visible = false; /* 第4幕の目じるしは制御装置 */
      if (!k.got) { // 逃げる子と、その軌跡を追うマンタ
        if (k.esc) { k.esc = null; k.rp.set(k.bx, k.by, k.bz + 40); k.tr.reset(); }
        st.path(k, t, k); st.path(k, t + .15, Q); const yaw = Math.atan2(Q.x - k.x, k.z - Q.z); k.yw = k.yw === undefined ? yaw : k.yw + wrap(yaw - k.yw) * Math.min(1, dt * 5);
        k.m.position.set(k.x, k.y, k.z); k.m.rotation.set(0, -k.yw, Math.sin(t * 2.3 + k.i) * .2, 'YXZ'); k.beam.position.set(k.x, k.y + 232, k.z); k.beam.rotation.y = Math.atan2(f.px - k.x, f.pz - k.z); k.fl.scale.set(1, .8 + Math.random() * .5, 1);
        if (dt > 0) k.tr.push(wp.set(k.x - Math.sin(k.yw) * 2.8, k.y - 1.3, k.z + Math.cos(k.yw) * 2.8), dv.set(0, 1, 0));
        dv.set(k.x, k.y - 3.2, k.z).sub(k.rp); const d = dv.length(), far = 19 + Math.sin(t * .9 + k.i) * 4; if (d > far) k.rp.addScaledVector(dv, 1 - far / d); k.ry = Math.atan2(dv.x, -dv.z); k.ray.position.copy(k.rp); k.ray.rotation.set(clamp(dv.y / Math.max(d, 1), -.6, .6), -k.ry, Math.sin(t * .9 + k.i) * .15, 'YXZ');
      } else { // 助けたあとは飛行機のとなりを飛ぶ
        if (k.i >= 0 && st.fpT !== t) { st.fpT = t; st.fp = (st.fp || 0) + ((f.loop ? 0 : f.pitch) - (st.fp || 0)) * Math.min(1, dt * 6); } const cs = Math.cos(f.yaw), sn = Math.sin(f.yaw);
        if (!k.esc) { const dx = k.rp.x - f.px, dz = k.rp.z - f.pz; k.esc = { n: kids.filter(q => q.got).length - 1, r: dx * cs + dz * sn, u: k.rp.y - f.y, f: dx * sn - dz * cs, yaw: f.yaw, up: 0 }; }
        const e = k.esc, S0 = SLOT[clamp(e.n, 0, 5)], S = innerWidth < innerHeight * .8 ? [S0[0] * .62, S0[1] + 3, S0[2] + 13] : S0.slice();
        if (e.n === 0 && st.aim && !st.orbit) { // 先頭の一匹は前へ出て、次の子(全員そろえば港)のほうへ案内する
          const G = st.aim, gx = G.x - f.px, gz = G.z - f.pz, D = Math.hypot(gx, gz), off = clamp(wrap(Math.atan2(gx, -gz) - f.yaw), -.42, .42); let top = G.y; for (let q = 60; q < Math.min(D, 330); q += 45) top = Math.max(top, H(f.px + gx / D * q, f.pz + gz / D * q) + 26);
          if (D > 130) { const L = 40; S[0] = Math.sin(off) * L; S[2] = Math.cos(off) * L; S[1] = 5.5 + clamp((top - f.y) * .16, -8, 9); }
        }
        const m = 1 - Math.exp(-dt * 1.3); if (e.q) { S[0] *= 1 - .82 * e.q; S[1] += e.q * (2 + e.n * 1.6); S[2] = lerp(S[2], 16 + e.n * 9, e.q); } e.r += (S[0] + Math.sin(t * .7 + e.n * 2) * 1.6 - e.r) * m; e.u += (S[1] + Math.sin(t * 1.1 + e.n) * 1.3 - e.u) * m; e.f += (S[2] + Math.sin(t * .5 + e.n * 1.7) * 2.5 - e.f) * m; e.yaw = f.yaw - clamp(wrap(f.yaw - e.yaw), -.5, .5) * Math.exp(-dt * 3);
        const a = Math.sin(e.yaw), c = Math.cos(e.yaw), x = f.px + a * e.f + c * e.r, z = f.pz - c * e.f + a * e.r, y = f.y + e.u + Math.sin(st.fp) * e.f, need = Math.max(H(x, z) + 7 - y, 0), wall = st.hit(x + (x - f.px) * .25, y + e.up, z + (z - f.pz) * .25) < 6; e.up += (need - e.up) * Math.min(1, dt * (need > e.up ? 5 : .8)); e.q = clamp((e.q || 0) + (wall ? 2.4 : -.45) * dt, 0, 1);
        k.rp.set(x, y + e.up, z); k.ray.rotation.set(st.fp * .8, -e.yaw, -f.roll * .55, 'YXZ');
        if (st.leave !== null) { // 港のあと: 編隊を組み、月のほうへ飛び去る
          const u = Math.max(0, t - st.leave), w = smooth(0, 3.2, u), row = (e.n + 1) >> 1, sd = e.n % 2 ? 1 : -1, big = st.wake ? 1 : 0, go = big ? u * 9 + u * u * .95 : u * 15 + u * u * 1.5; wp.set(HARB.x - 72, 46, HARB.z - 25).addScaledVector(LV, go); if (big) wp.y += go * .13; wp.x += sd * row * (11.5 + 8 * big); wp.z += row * (10 + 5 * big); wp.y += Math.sin(t * 1.2 + row) * 1.2 - row * 5.5 + 5; k.rp.lerp(wp, w); k.ray.rotation.set(lerp(st.fp, .3, w), -Math.atan2(LV.x, -LV.z) * w - e.yaw * (1 - w), Math.sin(t + e.n) * .06, 'YXZ'); { const v = big ? 1 - smooth(300, 760, go) : 1 - smooth(420, 1500, go); k.ray.scale.setScalar(lerp(.85, 2.1, big * w) * v); k.ray.visible = v > .01; } /* 空にとけるように小さくなって消える */
        }
        k.ray.position.copy(k.rp);
      }
    }
  };
  Folk.island(st, roofs);
  st.dispose = () => group.traverse(m => { if (m.geometry && !CLOUDS.includes(m.geometry) && m.geometry !== MANTA) m.geometry.dispose(); if (m.material && m.material !== MAT && m.material !== MAT2) m.material.dispose(); });
  return st;
}

/* ---------- 自由飛行の1ステップ ----------
   戻り値: null | 'hit' | {kid} | 'wind' | 'edge' | 'goal' */
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
function flyStep(st, p, i, dt, playing) {
  if (!playing && st.orbit && st.orbit.path) { // 表紙: 円の道すじを、まわりの建物より必ず高く飛ぶ
    const O = st.orbit, n = 180; if (!st.sky) { const V = [], T1 = []; for (let i = 0; i < n; i++) { const a = i / n * 6.283185; let m = 0; for (let d = -56; d <= 56; d += 7) for (const e of [-.012, 0, .012]) { const x = O.x + Math.sin(a + e) * (O.r + d), z = O.z - Math.cos(a + e) * (O.r + d); m = Math.max(m, st.top(x, z), st.H(x, z)); } V.push(m); }
      const w = 9; for (let i = 0; i < n; i++) { let m = 0; for (let j = -w; j <= w; j++) m = Math.max(m, V[(i + j + n) % n]); T1.push(m); } st.sky = T1.map((_, i) => { let q = 0, c = 0; for (let j = -w; j <= w; j++) { const k = w + 1 - Math.abs(j); q += T1[(i + j + n) % n] * k; c += k; } return q / c + O.up; }); }
    const y = a => { const f = ((a / 6.283185 * n) % n + n) % n, i = f | 0; return lerp(st.sky[i], st.sky[(i + 1) % n], f - i); }; p.sp += (60 - p.sp) * dt; const a = Math.atan2(p.px - O.x, O.z - p.pz) + p.sp * dt / O.r, da = 12 / O.r;
    p.px = O.x + Math.sin(a) * O.r; p.pz = O.z - Math.cos(a) * O.r; p.yaw = wrap(a + Math.PI / 2); p.y = y(a); p.pitch = Math.atan2(y(a + da) - y(a - da), 24) * .8; p.roll += (.24 + Math.sin(p.s * .012) * .07 - p.roll) * Math.min(1, dt * 2); p.yr = 0; p.s += p.sp * dt; return null;
  }
  if (!playing) { // 表紙と結果画面では島をゆっくり一周する
    p.sp += (60 - p.sp) * dt; const O = st.orbit || { x: 0, z: 0, r: 900, up: 88 }, ox = p.px - O.x, oz = p.pz - O.z, out = Math.hypot(ox, oz), tang = Math.atan2(ox, -oz) + Math.PI / 2 + clamp((out - O.r) / (O.r * .45), -1, 1) * .9, d = clamp(wrap(tang - p.yaw), -1, 1) * (st.orbit ? .9 : .5); p.yr += (d - p.yr) * dt * 2; p.yaw += p.yr * dt; p.roll += (p.yr * 1.1 - p.roll) * dt * 3;
    p.px += Math.sin(p.yaw) * p.sp * dt; p.pz -= Math.cos(p.yaw) * p.sp * dt; p.s += p.sp * dt; let g = 0; for (let k = 0; k < 5; k++) g = Math.max(g, st.top(p.px + Math.sin(p.yaw) * k * 60, p.pz - Math.cos(p.yaw) * k * 60)); const vy = clamp(((st.orbit ? 0 : g) + O.up - p.y) * .5, -20, 34); p.y += vy * dt; p.pitch += (vy / 70 - p.pitch) * dt * 2; return null;
  }
  const slow = i.slow && !p.boost, WK = !!st.wake, turn = (slow ? 1.35 : p.boost ? (WK ? .92 : .72) : WK ? 1.1 : 1.0) * (i.bank ? 1.6 : 1), ix = i.bank ? (i.bank + i.x * .5) / 1.3 : i.x;
  const target = (WK ? (p.boost ? 238 * (p.gust > 0 ? 1.05 : 1) : slow ? 56 : 100) : 60 * (p.boost ? 1.85 : slow ? .62 : 1)) * (i.bank ? .86 : 1) - Math.sin(p.pitch) * 20; /* 第4幕は、オーバークロックしたまま飛ぶ */ p.sp += (target * (p.inv > 1 ? .75 : 1) - p.sp) * Math.min(1, dt * 1.6);
  let r = null; const out = Math.hypot(p.px, p.pz); let yr = ix * turn; if (out > ISLE_R) { yr = clamp(wrap(Math.atan2(-p.px, p.pz) - p.yaw) * 1.5, -1.2, 1.2); r = 'edge'; }
  /* 方向キー＋Aで、縦に一回転する(下を入れていれば下回り、ほかは上回り)。Aを離すまで次は始まらない */
  const hd = !i.loop ? 0 : i.y < -.3 ? -1 : i.y > .3 || Math.abs(i.x) > .3 ? 1 : 0; if (!i.loop) p.lpd = false;
  if (hd && !p.loop && !p.lpd && r !== 'edge') { p.lpd = true; const R2 = p.sp / clamp(p.sp / 29, 1.7, 3.1) * 1.85 + 9; let room = hd > 0 ? (WK ? st.wake.ceil : 500) - p.y : 1e9; if (hd < 0) for (const q of [-40, 0, 40, 75]) room = Math.min(room, p.y - st.top(p.px + Math.sin(p.yaw) * q, p.pz - Math.cos(p.yaw) * q)); if (room > R2) { p.loop = hd; r = r || 'loop'; } else r = r || (hd > 0 ? 'high' : 'low'); }
  if (p.loop) yr *= .25; p.yr += (yr - p.yr) * Math.min(1, dt * 4.5); p.yaw = wrap(p.yaw + p.yr * dt);
  if (p.loop) { p.pitch += p.loop * clamp(p.sp / 29, 1.7, 3.1) * dt; if (p.pitch * p.loop >= 6.2832) { p.pitch -= p.loop * 6.2832; p.loop = 0; } } else p.pitch += (i.y * .85 - p.pitch) * Math.min(1, dt * 2.6); { const C = WK ? st.wake.ceil : 470; if (!p.loop && p.y > C) p.pitch = Math.min(p.pitch, (C + 20 - p.y) * .02); }
  p.roll += ((i.bank ? i.bank * 1.35 : p.yr * .95) - p.roll) * Math.min(1, dt * 6);
  const c = Math.cos(p.pitch) * p.sp * dt; p.px += Math.sin(p.yaw) * c; p.pz -= Math.cos(p.yaw) * c; p.y += Math.sin(p.pitch) * p.sp * dt; p.s += p.sp * dt;
  if ((p.hT = (p.hT || 0) + dt) > .1) { p.hT = 0; p.hist.push([p.px, p.y, p.pz]); if (p.hist.length > 16) p.hist.shift(); }
  const g = st.H(p.px, p.pz), rx = Math.cos(p.yaw) * Math.cos(p.roll) * 3.6, rz = Math.sin(p.yaw) * Math.cos(p.roll) * 3.6, ry = -Math.sin(p.roll) * 3.6; let bad = false;
  if (p.y < g + 1.7) { if (g + 1.7 - p.y > 3) bad = true; else { p.y = g + 1.8; p.pitch = p.loop ? .32 : Math.max(p.pitch, .32); p.loop = 0; if (p.inv <= 0) r = 'hit'; } }
  if (!bad && p.inv <= 0) for (const k of [-1, 0, 1]) if (st.hit(p.px + rx * k, p.y + ry * k, p.pz + rz * k) < .7) { bad = true; break; }
  if (bad) { // 少し手前へ戻し、開けた方向へ機首を向ける
    const h = p.hist[Math.max(0, p.hist.length - 11)] || [p.px, g + 60, p.pz]; p.px = h[0]; p.pz = h[2]; p.y = Math.max(h[1], st.H(h[0], h[2]) + 5); p.hist = [h]; let best = 0, far = -1;
    for (const a of [0, .5, -.5, 1, -1, 1.6, -1.6, 2.4, -2.4, 3.1]) { let q = 0; for (; q < 150; q += 5) { const x = p.px + Math.sin(p.yaw + a) * q, z = p.pz - Math.cos(p.yaw + a) * q, y = p.y + q * .3; if (st.H(x, z) + 4 > y || st.hit(x, y, z) < 5) break; } if (q > far + 12) { far = q; best = a; } }
    p.yaw = wrap(p.yaw + best); p.pitch = .3; p.loop = 0; p.yr = 0; p.sp = 40; if (p.inv <= 0) r = 'hit';
  }
  if (r === 'hit') return r;
  if (st.wake) { for (const d of st.wake.devs) if (!d.got && !d.lock && Math.hypot(d.x - p.px, d.y - p.y, d.z - p.pz) < d.rad) return { dev: d }; } else for (const k of st.kids) if (!k.got && Math.hypot(k.x - p.px, (k.y - p.y) * .9, k.z - p.pz) < 16) { k.got = true; return { kid: k }; }
  for (const w of st.winds) { if (w.t > 0) { w.t -= dt; w.m.visible = w.t <= 0; } else if (w.m.position.distanceToSquared(_v.set(p.px, p.y, p.pz)) < 169) { w.t = 25; w.m.visible = false; return 'wind'; } }
  if (Math.abs(p.pz - st.gate.z) < 6 && Math.abs(p.px - st.gate.x) < 23 && p.y < 38) return 'goal';
  return r;
}

/* ---------- 地図 ---------- */
function drawMap(g, size, st, p, sel, view, t) { // view=表示する範囲(m)の半径。0なら島全体
  const full = !view, half = full ? ISLE_HALF : view, cx = full ? 0 : p.px, cz = full ? 0 : p.pz, k = size / (half * 2), X = x => (x - cx) * k + size / 2, Z = z => (z - cz) * k + size / 2;
  g.fillStyle = '#8fc0c4'; g.fillRect(0, 0, size, size); g.drawImage(st.map, X(-ISLE_HALF), Z(-ISLE_HALF), ISLE_HALF * 2 * k, ISLE_HALF * 2 * k); g.lineJoin = 'round'; g.textAlign = 'center'; const u = size / (full ? 640 : 180);
  if (full && !st.wake) { g.font = `900 ${17 * u}px "Zen Kaku Gothic New","Yu Gothic",sans-serif`; g.lineWidth = 5 * u; g.strokeStyle = '#f6ead0'; g.fillStyle = '#1d3b45'; for (const [n, x, z] of PLACES) { const y = Z(z) + 38 * u; g.strokeText(n, X(x), y); g.fillText(n, X(x), y); } }
  const clip = (x, z) => { let a = X(x) - size / 2, b = Z(z) - size / 2; const m = size / 2 - 11 * u, d = Math.hypot(a, b); if (!full && d > m) { a *= m / d; b *= m / d; } return [a + size / 2, b + size / 2]; };
  const W = st.wake, all = !W && st.kids.every(q => q.got), G0 = clip(st.gate.x, st.gate.z); g.fillStyle = all ? '#d95f4c' : '#1d3b45'; g.strokeStyle = '#fff8e8'; g.lineWidth = 2.5 * u; g.beginPath(); g.moveTo(G0[0] - 6 * u, G0[1] + 8 * u); g.lineTo(G0[0] - 6 * u, G0[1] - 11 * u); g.lineTo(G0[0] + 9 * u, G0[1] - 5 * u); g.lineTo(G0[0] - 6 * u, G0[1]); g.stroke(); g.fill();
  if (W) { // 渦と主の影
    const [a, b] = clip(W.vx, W.vz); g.beginPath(); g.arc(a, b, Math.max(5 * u, 95 * k), 0, 7); g.fillStyle = '#7b5fb0aa'; g.fill();
    if (W.shot < 0) { g.save(); g.translate(X(W.pos.x), Z(W.pos.z)); g.rotate(W.yaw); g.scale(W.sc * k, W.sc * k); g.fillStyle = '#3b3266'; g.globalAlpha = .42; g.beginPath(); g.moveTo(0, -3.2); g.quadraticCurveTo(3, -2.2, 7, .4); g.quadraticCurveTo(3, .5, 1, 2.6); g.lineTo(.12, 8); g.lineTo(-.12, 8); g.lineTo(-1, 2.6); g.quadraticCurveTo(-3, .5, -7, .4); g.quadraticCurveTo(-3, -2.2, 0, -3.2); g.fill(); g.restore(); }
    W.devs.forEach((q, i) => { if (i >= W.mk || (q.got && !full)) return; const [a, b] = clip(q.x, q.z), r = (full ? 11 : 7) * u; g.globalAlpha = q.lock && W.shot < 0 ? .5 : 1; g.lineCap = 'round'; for (const [c, w] of [['#fff8e8', 7], [q.got ? '#3f9d94' : '#d2402f', 3.4]]) { g.strokeStyle = c; g.lineWidth = w * u; g.beginPath(); g.arc(a, b, r, -.5, 5.9); if (!q.got) { g.moveTo(a - r * .45, b - r * .45); g.lineTo(a + r * .45, b + r * .45); g.moveTo(a + r * .45, b - r * .45); g.lineTo(a - r * .45, b + r * .45); } g.stroke(); }
      if (q === sel && !q.got && W.shot < 0) { g.beginPath(); g.arc(a, b, r + (5 + Math.sin(t * 5)) * u, 0, 7); g.strokeStyle = '#d95f4c'; g.lineWidth = 2.4 * u; g.stroke(); } if (full) { g.font = `900 ${14 * u}px "Zen Kaku Gothic New","Yu Gothic",sans-serif`; g.lineWidth = 4 * u; g.strokeStyle = '#f6ead0'; const l = q.got ? q.lb + ' 起動' : q.lb; g.strokeText(l, a, b - 19 * u); g.fillStyle = q.got ? '#2c7a73' : '#b8321f'; g.fillText(l, a, b - 19 * u); } g.globalAlpha = 1; });
  }
  if (!W) for (const q of st.kids) { const [a, b] = clip(q.x, q.z), s = q === sel; if (q.got) { if (!full) continue; g.globalAlpha = .45; } g.beginPath(); g.arc(a, b, (full ? 10 : 6.5) * u, 0, 7); g.fillStyle = q.c; g.fill(); g.lineWidth = 2.5 * u; g.strokeStyle = '#fff8e8'; g.stroke(); if (s) { g.beginPath(); g.arc(a, b, ((full ? 15 : 9.5) + Math.sin(t * 5)) * u, 0, 7); g.strokeStyle = '#d95f4c'; g.lineWidth = 3 * u; g.stroke(); } if (full) { g.font = `900 ${14 * u}px "Zen Kaku Gothic New","Yu Gothic",sans-serif`; g.lineWidth = 4 * u; g.strokeStyle = '#f6ead0'; const l = q.got ? q.n + ' 済' : q.n; g.strokeText(l, a, b - 18 * u); g.fillStyle = '#1d3b45'; g.fillText(l, a, b - 18 * u); } g.globalAlpha = 1; }
  for (const q of st.foes) if (q.state === 1) { const [a, b] = clip(q.pos.x, q.pos.z), r = q.boss ? 6 : 4; g.save(); g.translate(a, b); g.rotate(Math.PI / 4); g.fillStyle = q.boss ? '#17151c' : '#8a5a96'; g.strokeStyle = '#fff8e8'; g.lineWidth = 1.6 * u; g.fillRect(-r * u, -r * u, r * 2 * u, r * 2 * u); g.strokeRect(-r * u, -r * u, r * 2 * u, r * 2 * u); g.restore(); }
  g.save(); g.translate(X(p.px), Z(p.pz)); g.rotate(p.yaw); g.scale(u * (full ? 1.25 : 1), u * (full ? 1.25 : 1)); g.fillStyle = '#d95f4c'; g.strokeStyle = '#fff8e8'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, -12); g.lineTo(2.5, -4); g.lineTo(12, -1); g.lineTo(12, 3); g.lineTo(2.5, 3); g.lineTo(2, 8); g.lineTo(5, 11); g.lineTo(-5, 11); g.lineTo(-2, 8); g.lineTo(-2.5, 3); g.lineTo(-12, 3); g.lineTo(-12, -1); g.lineTo(-2.5, -4); g.closePath(); g.stroke(); g.fill(); g.restore();
  if (!full) { g.font = `900 ${13 * u}px "Zen Kaku Gothic New",sans-serif`; g.lineWidth = 4 * u; g.strokeStyle = '#f6ead0'; g.fillStyle = '#1d3b45'; g.strokeText('北', size / 2, 16 * u); g.fillText('北', size / 2, 16 * u); }
}
