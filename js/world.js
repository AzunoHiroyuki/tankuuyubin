'use strict';
/* 三つの空路の定義と生成。
   コースは中心線に沿った座標 (s=前方距離, x=左右, y=地面からの高さ) で考える。
   障害物は断面での距離関数 sdf(x,y) を持ち、機体との当たり判定に使う。 */
const LIMX = 17, YMIN = 2.6, YMAX = 35;

const STAGES = [
  {
    id: 'city', name: '電線の街', sub: '看板と電線のすきまを縫う、夕凪の配達便', len: 5000, gap: 132, speed: 76, amp: 1, seed: 21, need: 14, item: 'letter',
    mission: '手紙を14通あつめて届ける', unit: '手紙', par: '#f3e3bf',
    order: ['wiresHigh', 'signs', 'wiresLow', 'overpass', 'signs', 'slit', 'wiresCross', 'train', 'frame', 'crane'],
    pal: { uSkyLow: '#f6ead2', uSkyMid: '#f3e4c9', uSkyHi: '#ead9bc', uFog: '#97bdbd', uShade: '#8db0bb', uWin: '#f5e4bd', ink: '#17303a', sun: [.55, .75, .45], moon: 0, fogD: .0027 }
  },
  {
    id: 'cove', name: '月の入り江', sub: '水の輪とマンタの群れ、空と海がまざる場所', len: 5200, gap: 128, speed: 82, amp: 1.15, seed: 8, need: 12, item: 'ring',
    mission: '水の輪を12回くぐる', unit: '水の輪', par: '#cfeaf0',
    order: ['pillars', 'arch', 'geysers', 'manta', 'slit', 'pillars', 'manta', 'arch', 'geysers', 'boulders'],
    pal: { uSkyLow: '#dce8da', uSkyMid: '#7db4c2', uSkyHi: '#4d94ab', uFog: '#a6cccb', uShade: '#7fa6b8', uWin: '#f5e4bd', ink: '#14303c', sun: [.5, .62, .6], moon: 1, fogD: .0021 }
  },
  {
    id: 'valley', name: '風車の谷', sub: '消えた灯籠に信号弾で火をともす、朝いちばんの便', len: 5400, gap: 122, speed: 86, amp: 1.35, seed: 5, need: 10, item: 'beacon',
    mission: '灯籠に信号弾を当てて10基ともす', unit: '灯籠', par: '#f6cfae',
    order: ['windmill', 'balloons', 'flags', 'arch', 'windmill', 'slit', 'ropeway', 'boulders', 'balloons', 'windmill'],
    pal: { uSkyLow: '#fdead0', uSkyMid: '#f8dccb', uSkyHi: '#a9d3d8', uFog: '#cdd6c9', uShade: '#94acb8', uWin: '#f5e4bd', ink: '#2c3b45', sun: [-.55, .6, .5], moon: 0, fogD: .0022 }
  }
];

const TIPS = {
  wiresHigh: '高い電線。低く飛んで下をくぐれ', wiresLow: '低い電線。上昇して越えろ', wiresCross: '斜めの電線。広いほうへ', signs: '看板がせり出している。左右によけろ',
  slit: 'すきまが狭い。機体をかたむけて抜けろ', overpass: '歩道橋だ。上か下を選べ', train: '高架に列車。下をくぐれ', frame: '足場の窓を通り抜けろ', crane: '吊り荷が揺れている。低く抜けろ',
  pillars: '岩の柱。あいだを縫え', arch: '岩のアーチをくぐれ', geysers: '水柱が上がるぞ', manta: 'マンタの群れが横切る', boulders: '浮き岩だ。空いた場所へ',
  pipes: '太い配管。あいだを抜けろ', shutter: '隔壁が閉まる! 赤くそまった所をよけろ',
  windmill: '風車の羽根に近づきすぎるな', balloons: '気球の列。空いた場所へ', flags: '旗の綱が低い。上へ', ropeway: '索道のゴンドラ。下をくぐれ'
};

function buildStage(def) {
  const R = rng(def.seed), rr = (a, b) => a + (b - a) * R(), pick = a => a[Math.floor(R() * a.length)], sgn = () => R() < .5 ? -1 : 1;
  const st = { def, len: def.len, gates: [], lifts: [], marks: [], obs: [], items: [], ways: [], anim: [], group: new T.Group(), chunks: [] };
  const TS = st.tunnel = def.id === 'mega' ? 5090 : Infinity; /* トンネルの入口 */
  const N = Math.ceil((def.len + 1400) / 4), DS = 4, mega0 = def.id === 'mega', rush0 = def.id === 'rush', tilt0 = st.tilted = mega0 || rush0;
  /* 第3幕は輪になっている。LA から def.len までの LP メートルを、戦いが終わるまでくり返す(どちらも200の倍数) */
  const LA = 400, LP = rush0 ? def.len - LA : 0, LD = V3(0, 0, 0); let LU = 0; st.off = 0;
  const wr = s => LP && s >= def.len ? LA + (s - LA) % LP : s, lap = s => LP && s >= def.len ? Math.floor((s - LA) / LP) : 0;

  /* ---- 中心線 ---- */
  const px = new Float32Array(N + 1), pz = new Float32Array(N + 1), ph = new Float32Array(N + 1), pa = new Float32Array(N + 1), pt = new Float32Array(N + 1), pu = new Float32Array(N + 1);
  /* 空の見えない街だけは、通路そのものが立体に曲がる。[道のり, かたむき(度)]。登りつめて、頂上を越え、降り続ける */
  const BEND = [[0, 0], [360, 0], [450, -9], [560, 7], [640, 0], [700, 0], [900, 76], [1130, 76], [1540, -75], [2050, -75], [2410, 74], [2560, 74], [2970, -76], [3360, -76], [3730, 75], [3860, 75], [4260, -75], [4460, -75], [4680, 0], [5060, 0], [5260, -44], [5890, -44], [6110, 0], [99999, 0]];
  const BEND3 = [[0, 0], [480, 0], [720, 46], [1330, 46], [1690, -50], [2400, -50], [2680, 0], [3740, 0], [4000, 54], [4620, 54], [4980, -54], [5600, -54], [5860, 0], [5920, 0], [6090, 36], [6230, 36], [6450, -38], [6600, -38], [6820, 40], [6970, 40], [7190, -40], [7330, -40], [7500, 0], [8020, 0], [8280, 50], [9060, 50], [9400, -46], [9900, -46], [10160, 0], [10680, 0], [10900, 42], [11180, 42], [11440, -42], [11680, -42], [11900, 0], [99999, 0]]; /* 第3幕の長い上り下り */
  const BD = rush0 ? BEND3 : BEND, bend0 = s => { let i = 1; while (BD[i][0] < s) i++; const p = BD[i - 1], q = BD[i]; return lerp(p[1], q[1], clamp((s - p[0]) / (q[0] - p[0]), 0, 1)) * Math.PI / 180; };
  const bend = s => { let m = 0; for (let i = -3; i <= 3; i++) m += bend0(Math.max(0, wr(s + i * 11))) / 7; return m; };
  const o1 = rr(0, 6), o2 = rr(0, 6); let a = 0, x = 0, z = 0, y3 = 0, u3 = 0;
  /* 一周すると同じ向きにもどるよう、曲がりの合計を0にそろえる */
  /* ヘアピン: [始まり, 向き(1=右)]。400mかけて180度まがる。合計は0。近くでは、ゆるい曲がりを止めて道どうしがぶつからないようにする */
  const HP = st.hairpins = rush0 ? [[2720, 1], [3300, -1], [7560, -1], [10220, 1]] : [], HL = 400; const kap = s => { let k = 0; for (const [h, d] of HP) if (s > h && s < h + HL) k += d * Math.PI / (HL - 70) * Math.min(1, (s - h) / 70, (h + HL - s) / 70); return k; };
  const calm3 = s => { let c = 1; for (const [h] of HP) c = Math.min(c, s < h ? smooth(300, 700, h - s) : smooth(300, 700, s - h - HL)); return c; };
  const turn3 = s => { const k = (s - LA) / LP * 6.283185, c = Math.cos(bend(s)); return kap(s) + calm3(s) * c * c * (.0014 * Math.sin(k * 7 + o2) + .0011 * Math.sin(k * 13 + o1)); }; let mean = 0; if (LP) { for (let i = 0; i < LP / DS; i++) mean += turn3(LA + i * DS); mean /= LP / DS; }
  for (let i = 0; i <= N; i++) {
    const s0 = i * DS, E = def.len - 520, s = mega0 && s0 > E ? E + 70 * (1 - Math.exp(-(s0 - E) / 70)) : s0, e = smooth(60, 500, s), turn = mega0 ? 1 - smooth(E - 150, E + 60, s0) : 1;
    const th = tilt0 ? bend(s0) : 0, ct = Math.cos(th);
    px[i] = x; pz[i] = z; pa[i] = a; pt[i] = th; pu[i] = u3; ph[i] = tilt0 ? y3 : def.amp * e * (18 * Math.sin(s / 150 + o1) + 11 * Math.sin(s / 83 + o2) - 18 * Math.sin(o1) * .4);
    y3 += Math.sin(th) * DS; u3 += ct * DS; a += rush0 ? DS * smooth(60, LA, s) * (turn3(s) - mean) : DS * e * turn * ct * ct * (.0014 * Math.sin(s / 210 + o2) + .0011 * Math.sin(s / 118 + o1)); x += Math.sin(a) * ct * DS; z -= Math.cos(a) * ct * DS;
  }
  const at = (A, s) => { const f = clamp(s / DS, 0, N - .001), i = f | 0; return A[i] + (A[i + 1] - A[i]) * (f - i); };
  if (LP) { const i = LA / DS, j = def.len / DS; LD.set(px[j] - px[i], ph[j] - ph[i], pz[j] - pz[i]); LU = pu[j] - pu[i]; }
  st.turn = LP ? s => kap(wr(s)) : null;
  const uAt = s => at(pu, wr(s)) + lap(s) * LU;
  st.h = s => at(ph, wr(s)) + lap(s) * LD.y; st.yaw = s => at(pa, wr(s));
  st.pos = (s0, X, Y, out = V3(0, 0, 0)) => { s0 += st.off; const s = wr(s0), n = lap(s0), q = at(pa, s); const k = tilt0 ? Math.sin(at(pt, s)) * Y : 0, c = tilt0 ? Math.cos(at(pt, s)) : 1; out.set(at(px, s) + Math.cos(q) * X - Math.sin(q) * k, at(ph, s) + Y * c, at(pz, s) + Math.sin(q) * X + Math.cos(q) * k); return n ? out.addScaledVector(LD, n) : out; };
  st.tilt = s => tilt0 ? at(pt, wr(s)) : 0; st.slope = tilt0 ? st.tilt : s => Math.atan((st.h(s + 6) - st.h(s - 6)) / 12); st.up = (s, o) => { const a = st.yaw(s), t = st.tilt(s); return o.set(-Math.sin(a) * Math.sin(t), Math.cos(t), Math.cos(a) * Math.sin(t)); };
  const QX = V3(1, 0, 0), QY = V3(0, 1, 0), orient = (s, ry, rx, rz, raw) => { const q = new T.Quaternion().setFromAxisAngle(QY, -st.yaw(s)); if (tilt0 && !raw) q.multiply(new T.Quaternion().setFromAxisAngle(QX, st.tilt(s))); return q.multiply(new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ'))); };
  const place = (s, X = 0, Y = 0, ry = 0, rx = 0, rz = 0, k = 1) => { const p = st.pos(s, X, Y); return new T.Matrix4().compose(p, orient(s, ry, rx, rz), V3(k, k, k)); };
  const upright = (s, X, Y) => new T.Matrix4().compose(st.pos(s, X, Y), orient(s, 0, 0, 0, true), V3(1, 1, 1)); /* 通路がかたむいても、世界に対してまっすぐ立つ */
  const mul = (m, ...q) => m.clone().multiply(mtx(...q));
  st.put = (o, s, X, Y, ry = 0, rx = 0, rz = 0) => { st.pos(s, X, Y, o.position); if (tilt0) { o.rotation.order = 'YXZ'; o.quaternion.copy(orient(s, ry, rx, rz)); } else o.rotation.set(rx, -st.yaw(s) + ry, rz, 'YXZ'); };
  const CH = 200, bl = {}, B = s => bl[Math.floor(s / CH)] ||= new Builder();
  const dyn = (b, s, mat, range = 1000) => { const m = b instanceof T.Object3D ? b : b.mesh(mat); st.group.add(m); st.anim.push({ s, m, range }); return st.anim[st.anim.length - 1]; };
  const mega = def.id === 'mega', gorge = def.id === 'gorge', rush = def.id === 'rush', city = def.id === 'city' || mega || gorge || rush, cove = def.id === 'cove', valley = def.id === 'valley';
  const P3 = (s, X, Y) => st.pos(s, X, Y);

  /* ---- 地面 ---- */
  const hill = (s, X) => {
    const e = Math.abs(X) - 25; if (city) return 0;
    if (e <= 0) return cove ? -.3 : (noise3(s * .05, 0, X * .08) - .5) * 1.4;
    const n = noise3(s * .012 + (X > 0 ? 9 : 40), 1, X * .012) * .7 + noise3(s * .05, 5, X * .05) * .3;
    return cove ? Math.pow(e / 60, .62) * 27 * (.25 + n) - .4 : Math.pow(e / 90, 1.1) * 52 * (.3 + n);
  };
  const xs = rush ? [-64, -44, -24, -23.9, -18, 18, 23.9, 24, 44, 64] : gorge ? [-260, -120, -24, -18.02, -18, 18, 18.02, 24, 120, 260] : city ? [-260, -120, -24, -23.9, -18, 18, 23.9, 24, 120, 260] : [-240, -190, -150, -115, -90, -70, -55, -44, -36, -30, -25, -15, -5, 5, 15, 25, 30, 36, 44, 55, 70, 90, 115, 150, 190, 240];
  for (let c = -1; c * CH < def.len + (rush ? 0 : 1300); c++) {
    const g = new T.PlaneGeometry(1, 1, xs.length - 1, 20), P = g.attributes.position, UV = g.attributes.uv, col = [];
    for (let i = 0; i < P.count; i++) {
      const X = xs[i % xs.length], s = c * CH + Math.floor(i / xs.length) * 10, p = P3(Math.max(0, s), X, hill(s, X)); if (s < 0) p.z -= s;
      P.setXYZ(i, p.x, p.y, p.z); UV.setXY(i, X, s);
    }
    // 列の並びは手前→奥なので面の向きを反転
    const I = g.index.array; for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; }
    // 区画の継ぎ目で線が出ないよう、法線は高さの傾きから直接求める
    for (let i = 0; i < P.count; i++) {
      const X = UV.getX(i), s = Math.max(6, UV.getY(i)), a = P3(s, X - 5, hill(s, X - 5)), d = P3(s, X + 5, hill(s, X + 5)), e = P3(s - 5, X, hill(s - 5, X)), f = P3(s + 5, X, hill(s + 5, X)), n = d.sub(a).cross(f.sub(e)).normalize();
      g.attributes.normal.setXYZ(i, n.x, n.y, n.z);
    }
    const b = new Builder(); b.geo(g, new T.Matrix4(), city ? '#8fb9ba' : cove ? '#8d8a7c' : '#abc5a0', city ? 0 : cove ? 2 : 8);
    for (let i = 0; i < P.count; i++) {
      const X = Math.abs(UV.getX(i)), s = UV.getY(i); let q = null;
      if (cove && X <= 25) q = '#7fb9bf'; else if (cove) q = X < 32 ? '#cdbf9f' : X < 60 ? '#8b9186' : '#7f9a86';
      if (valley && X > 100) q = '#9dbba4'; if (city && X > 23.95) q = '#86adae';
      if (rush) q = X < 18.1 ? '#a9a2b3' : '#a59aa9'; if (q) { _c.set(q); b.c[i * 3] = _c.r; b.c[i * 3 + 1] = _c.g; b.c[i * 3 + 2] = _c.b; }
      if (cove && X <= 25) b.k[i] = 5; if (gorge && X <= 18.01) { b.k[i] = 5; _c.set('#8fa9c4'); b.c[i * 3] = _c.r; b.c[i * 3 + 1] = _c.g; b.c[i * 3 + 2] = _c.b; }
    }
    const m = b.mesh(MAT2); st.group.add(m); st.chunks.push({ s: c * CH, m });
  }

  /* ---- 部品 ---- */
  const DARKS = ['#54808a', '#648f95', '#497480', '#7aa1a2', '#5b7f86', '#8aa9a4'], RCK = cove ? ['#8f9a90', '#a09f8e', '#7f918c'] : ['#a3aaa0', '#b0b1a3', '#939f9b'];
  const WALL = ['#a9bdb8', '#bcc6b4', '#cdc5b0', '#aeb7c1', '#cbb1a6', '#97aeb0', '#bdbcab', '#b7a9bb'], TIN = ['#c98f7c', '#8fb0ad', '#d9c08f', '#a99bb5', '#9aa7a5'];
  const rock = (s, X, Y, rx, ry, rz, col) => B(s).geo(pick(ROCK), place(s, X, Y, rr(0, 6)).multiply(mtx(0, 0, 0, 0, 0, 0, rx, ry, rz)), col || pick(RCK), 2);
  const line = (s0, x0, y0, s1, x1, y1, sag, r, col, n = 12) => { const p = []; for (let i = 0; i <= n; i++) { const t = i / n; p.push(P3(lerp(s0, s1, t), lerp(x0, x1, t), lerp(y0, y1, t) - sag * 4 * t * (1 - t))); } B((s0 + s1) / 2).tube(p, r, col, 0, 4); };
  const boxAt = (s, X, Y, w, h, d, col, kind = 0, uv) => B(s).box(place(s, X, Y), w, h, d, col, kind, uv);
  const obs = (s, d, sdf, o = {}) => { const q = { s, d, sdf, ...o }; st.obs.push(q); return q; };
  const sdBox = (X, Y, cx, cy, hx, hy) => { const a = Math.abs(X - cx) - hx, b = Math.abs(Y - cy) - hy; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0); };
  const tree = (s, X, Y, k) => {
    const b = B(s), m = place(s, X, Y, rr(0, 6)), p = [V3(0, -1, 0), V3(.5, 1.6, 0), V3(-.2, 3.2, .3), V3(.8, 5, 0)].map(v => v.multiplyScalar(k).applyMatrix4(m)); b.tube(p, .34 * k, '#5d5b52', 2, 6, .12 * k);
    for (let i = 0; i < 6; i++) { const A = i * 1.1, r = i ? 2.1 : 0; b.geo(ROCK[i % 4], mul(m, (.5 + Math.cos(A) * r) * k, (4.2 + (i % 3) * .75 + (i ? 0 : 1.4)) * k, Math.sin(A) * r * k, 0, A, 0, 1.75 * k, .75 * k, 1.5 * k), cove ? pick(['#5f8578', '#6e9382', '#557a72']) : pick(['#8db39a', '#a2c0a0', '#e3b9a4']), 2); }
  };
  const coral = (s, X, Y, k) => {
    const b = B(s), m = place(s, X, Y, rr(0, 6)), c = pick(['#e8745c', '#ee8f6c', '#d9606a', '#f0a884']);
    const br = (p, d, l, n) => { const q = p.clone().addScaledVector(d, l); b.tube([p, q].map(v => v.clone().applyMatrix4(m)), .13 * k * n, c, 0, 4, .1 * k * n); if (n > 1) for (let i = 0; i < 3; i++) br(q, d.clone().add(V3(rr(-.8, .8), rr(0, .4), rr(-.8, .8))).normalize(), l * .72, n - 1); };
    for (let i = 0; i < 3; i++) br(V3(rr(-.4, .4) * k, -.3, 0), V3(rr(-.5, .5), 1, rr(-.5, .5)).normalize(), k * 1.1, 3);
  };

  /* ---- 障害物。戻り値は安全な通り道 ---- */
  /* 第1幕の壁の飾り: ポスターと、それを照らす灯り、電球の列。配置の乱数は壁ごとに別で、コースの並びには影響しない。
     clear(x,y,半幅,半高) が true の所にだけ貼る */
  /* 壁の面から z だけ手前に置く。道の曲がりではなく壁を基準にするので、坂でも埋まらない */
  const face = (s, X, Y, z) => (w, h, d, col, kind, uv) => B(s).box(place(s, X, Y).multiply(mtx(0, 0, z)), w, h, d, col, kind, uv);
  const wallArt = (s, z, clear) => {
    const r = rng(Math.round(s) + 7), one = a => a[Math.floor(r() * a.length)], PAPER = ['#f3e4c2', '#e58468', '#f0c069', '#9fc9c0', '#e9a9a0'];
    for (let x = -20; x <= 20; x += 6.6) for (const y of [9, 18, 27]) { const X = x + (r() - .5) * 1.4, Y = y + (r() - .5) * 1.6, w = 4.2, h = 5.8; if (r() < .16 || !clear(X, Y, w / 2 + .5, h / 2 + 1.2)) continue; const c = one(PAPER), v = one(ATLAS.v);
      face(s, X, Y, z + .15)(w + .5, h + .5, .2, '#1d313c'); face(s, X, Y, z + .3)(w, h, .2, c); face(s, X - w * .2, Y, z + .45)(1.7, h * .86, .15, '#f3e4c2', 4, v); face(s, X + w * .25, Y + h * .18, z + .45)(1.4, 1.9, .15, one(['#35606b', '#c9604c', '#4d6f8c'])); for (let i = 0; i < 3; i++) face(s, X + w * .25, Y - h * (.08 + i * .1), z + .45)(1.4, .22, .15, '#35505a');
      face(s, X, Y + h / 2 + .75, z + .9)(2.8, .4, .7, '#ffe9b0', 6); }
    for (const y of [4, 33]) for (let x = -22; x <= 22; x += 2.75) if (clear(x, y, .5, .5)) B(s).geo(G.sph, place(s, x, y).multiply(mtx(0, 0, z + .5, 0, 0, 0, .34, .34, .34)), '#ffe2a0', 6);
  };
  /* 抜ける方向を指す、矢印の明かり。a=向き(右が0) */
  const arrow = (s, X, Y, z, a, c = '#ffc061') => { for (const n of [0, 1.7]) for (const e of [-1, 1]) B(s).box(place(s, X - Math.cos(a) * n, Y - Math.sin(a) * n, 0, 0, a).multiply(mtx(-.75, e * .75, z, 0, 0, -e * Math.PI / 4)), 2.5, .6, .3, c, c === '#ffc061' ? 6 : 0); };
  /* 赤い予兆。(X,Y) を根もとに、幅w・高さhの薄い壁を rz だけ傾けて見せる。次に来る一つだけを濃く */
  const warn = (s, X, Y, w, h, rz) => {
    const L = st.marks, n = L.length, g = new T.BufferGeometry(), P = [], U2 = []; L.push(s); for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { P.push((a - .5) * w, b * h, 0); U2.push((a - .5) * w, b * h); }
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U2, 2)); const m = new T.Mesh(g, fxMat(7, '#e0523f', 0)); m.renderOrder = 2; st.put(m, s, X, Y, 0, 0, rz);
    dyn(m, s, null, 380).f = ds => { const q = n ? s - ds - L[n - 1] : 99, a = smooth(380, 300, ds) * smooth(2, 26, ds) * smooth(-20, 6, q); m.material.uniforms.uA.value = a; m.visible = a > .02; };
  };
  const warn2 = (s, X, Y, h, rz, on) => { if (on) warn(s, X, Y, 5, h, rz); };
  const carG = c => { const b = new Builder(); b.box(mtx(0, 2.4, 0), 4.2, 4.4, 18.4, '#ece0c6'); b.box(mtx(0, 1.5, 0), 4.28, 1, 18.5, c); b.box(mtx(0, 4.8, 0), 3.4, .5, 16, '#8f95a8'); for (let j = -3; j < 4; j++) b.box(mtx(0, 3.1, j * 2.5), 4.32, 1.5, 1.7, '#fff0c0', 6); for (const e of [-1, 1]) { b.box(mtx(0, 3.1, e * 9.22), 3, 1.5, .1, '#4c5570'); for (const f of [-1.3, 1.3]) b.box(mtx(f, 1.3, e * 9.25), .7, .5, .15, '#fff6d8', 6); } return b.geometry(); };
  const busG = c => { const b = new Builder(); b.box(mtx(0, 1.9, 0), 3, 2.9, 10.6, c); b.box(mtx(0, 2.4, 0), 3.06, 1.2, 9.6, '#fff0c0', 6); for (let j = -4; j < 5; j++) b.box(mtx(0, 2.4, j * 1.15), 3.1, 1.3, .2, c); b.box(mtx(0, 1, 0), 3.08, .4, 10.65, '#fbf0d8'); b.box(mtx(0, 2.4, -5.32), 2.6, 1.3, .1, '#4c5570'); for (const e of [-1, 1]) { b.box(mtx(e, .95, -5.34), .6, .4, .1, '#fff6d8', 6); b.box(mtx(e, .95, 5.34), .5, .4, .1, '#ff8a6a', 6); for (const z of [-3.2, 3.2]) b.geo(G.cyl, mtx(e * 1.35, .5, z, 0, 0, Math.PI / 2, .75, .4, .75), '#3c3a4c'); } return b.geometry(); };
  const BUS = ['#dd7f66', '#6fa3ad', '#e6b45f', '#a98bb8'], CAR = ['#d9735f', '#5f9a96', '#e0a24a'];
  const F = {
    /* ここから四つは、ラッシュアワーだけで使う */
    express(s) { // 土手の線路。正面から電車が来る。機体の位置に合わせて、必ずここですれちがう
      const L = 96, S = s + L, d = sgn(), cs = [carG(pick(CAR)), carG(pick(CAR))]; for (let o = -L + 6; o < L; o += 12) { boxAt(S + o, d * 10, 3.6, 15, 8.6, 12.4, o % 24 ? '#b09aa0' : '#a68f98'); boxAt(S + o, d * 10, 8.1, 15.6, .5, 12.4, '#7d7488'); for (const X of [6.4, 13.6]) for (const e of [-1, 1]) boxAt(S + o, d * X + e, 8.5, .22, .3, 12.4, '#5b566c'); } boxAt(S - L - .4, d * 10, 4.2, 15.8, 9, .8, '#ecdfc6'); for (let i = -3; i < 4; i++) boxAt(S - L - .9, d * 10 + i * 2.2, 4.2, 1, 9, .3, '#e0705a');
      cs.forEach((g, j) => { for (let i = 0; i < 3; i++) dyn(new T.Mesh(g, MAT), S, null, 900).f = function (ds) { const k = S + ds * (j ? .75 : .5) + (i - 1) * 19.4; this.m.visible = k > S - L + 9 && k < S + 400; st.put(this.m, k, d * (j ? 13.6 : 6.4), k < S + L ? 8.4 : 8.4 + Math.min(30, (k - S - L) * .0), 0); if (k > S + L - 9) this.m.visible = false; }; });
      obs(S, L, (a, b) => sdBox(a, b, d * 10, 4, 8, 10.2)); const y = rr(8, 20); return { x: -d * 9.5, y, pad: L * 2, pts: [[0, -d * 9.5, y], [L * 2, -d * 9.5, y]] };
    },
    busway(s) { // バスが横切る橋
      const y = 12; boxAt(s, 0, y, 54, 1.8, 7, '#a99fb0'); for (const e of [-3.4, 3.4]) boxAt(s + e, 0, y + 1.4, 54, 1, .3, '#e9d9c4'); for (const e of [-19.5, 19.5]) boxAt(s, e, y / 2 - 1, 2.6, y, 4, '#948a9e'); boxAt(s - 3.7, 0, y, 18, 2, .3, '#d98972', 4, pick(ATLAS.h));
      const d = sgn(); for (let i = 0; i < 4; i++) { const g = busG(pick(BUS)); dyn(new T.Mesh(g, MAT), s).f = function (ds, t) { st.put(this.m, s + (i % 2 ? 1.6 : -1.6), ((t * (i % 2 ? 13 : -13) * d + i * 13 + 5200) % 52) - 26, y + .8, (i % 2 ? -1 : 1) * d * Math.PI / 2); }; }
      obs(s, 4.4, (a, b) => sdBox(a, b, 0, y + 1.7, 27, 3)); return R() < .5 ? { x: rr(-9, 9), y: 5 } : { x: rr(-9, 9), y: y + 12 };
    },
    busfall(s) { // 高い橋がこわれ、バスが左右交互に落ちてくる
      const d0 = sgn(), pts = []; for (let i = 0; i < 3; i++) { const d = i % 2 ? -d0 : d0, S = s + i * 92, X = d * 9; boxAt(S, -d * 17, 47, 30, 2, 9, '#a99fb0'); boxAt(S, d * 27, 47, 12, 2, 9, '#a99fb0'); for (const e of [-4.4, 4.4]) { boxAt(S + e, -d * 17, 48.5, 30, 1, .3, '#e9d9c4'); for (let j = 0; j < 3; j++) line(S + e, -d * 2 + d * j * .6, 47, S + e, d * (1 + j), 44 - j * 2, 0, .12, '#5b566c', 2); }
        warn(S, X, 0, 13, 44, 0); const D = dyn(new T.Mesh(busG(pick(BUS)), MAT), S), z = rr(-.3, .3); D.y = 48; D.f = ds => { const k = clamp((185 - ds) / 185, 0, 1.25); D.y = Math.max(2.4, 47.4 - 39 * k * k); st.put(D.m, S, X, D.y - 1.6, Math.PI / 2, 0, 0); D.m.rotateX(d * z + k * .5 * d); };
        obs(S, 2.4, (a, b) => sdBox(a, b, X, D.y, 6.2, 2.6)); pts.push([i * 92, -d * 8.5, rr(8, 18)]); }
      return { x: pts[2][1], y: pts[2][2], pad: 184, pts };
    },
    collapse(s) { // 建物の壁が根もとから折れて、道へたおれこむ
      const d0 = sgn(), pts = []; for (let i = 0; i < 2; i++) { const d = i ? -d0 : d0, hi = R() < .4, S = s + i * 112, X = d * (hi ? 28 : 22), Y = hi ? 27 : -1, L = hi ? 48 : 46, end = hi ? 1.72 : 1.02, W = 24, c = pick(WALL), b = new Builder();
        b.box(mtx(0, L / 2, 0), 4, L, W, c, 11); b.box(mtx(0, L, 0), 4.8, 1.4, W + 1, '#8f8798'); for (let j = 0; j < 7; j++) b.box(mtx(rr(-1, 1), L + rr(-.5, 2), rr(-W / 2, W / 2), rr(0, 1), 0, rr(0, 1)), rr(1, 3), rr(1, 3), rr(1.5, 4), pick(WALL)); b.box(mtx(-d * 2.2, L * .6, 0), .4, 5, 15, '#d98972'); const D = dyn(b, S); D.a = .02; D.on = false;
        const bits = new Builder(); for (let j = 0; j < 14; j++) bits.box(mtx(rr(-9, 9), rr(-9, 9), rr(-11, 11), rr(0, 3), rr(0, 3)), rr(.6, 2), rr(.6, 2), rr(.6, 2.2), pick(WALL)); const Q = dyn(bits, S);
        for (let j = 0; j < 7; j++) boxAt(S + rr(-14, 14), d * rr(19.5, 24), rr(0, 1.6), rr(2, 5), rr(2, 4), rr(2, 5), pick(WALL)); for (const o of [-11, 0, 11]) warn2(S + o, X, Y, L, d * end, o === -11);
        D.f = ds => { const k = clamp((265 - ds) / 200, 0, 1); D.a = lerp(.02, end, k * k); st.put(D.m, S, X, Y, 0, 0, d * D.a); if (ds > 220) D.on = false; else if (k >= 1 && !D.on) { D.on = true; if (ds > 0 && st.slam) st.slam(S - 8, X - d * Math.sin(end) * L * .7, Y + Math.cos(end) * L * .7, true); } };
        Q.f = ds => { const k = clamp((250 - ds) / 250, 0, 1); Q.m.visible = k > 0 && ds > -60; st.put(Q.m, S, X - d * (6 + k * 8), (hi ? 46 : 40) - 46 * k * k, 0, k * 3, k * 2 * d); };
        obs(S, W / 2 + 1, (a, b) => { const u = a - X, v = b - Y, z = d * D.a, C = Math.cos(z), N = Math.sin(z); return sdBox(u * C + v * N, -u * N + v * C, 0, L / 2, 2.6, L / 2 + 1); }); const x = hi ? d * rr(0, 8) : -d * 11; pts.push([i * 112 - 12, x, 6.5], [i * 112 + 13, x, 6.5]); }
      return { x: pts[3][1], y: 6.5, pad: 125, pts };
    },
    /* ここから六つは、十龍の谷間だけで使う */
    bridge(s, y0) { // 人が住む渡り廊下
      const y = y0 || rr(12.5, 16); boxAt(s, 0, y, 52, 7, 9, pick(WALL), 11); boxAt(s, 0, y + 3.9, 53, .8, 11, pick(TIN)); boxAt(s, 0, y - 3.7, 52, .5, 10, '#6f7f88'); for (let i = 0; i < 3; i++) boxAt(s, rr(-17, 17), y + 5.6, rr(3, 6), 2.8, rr(3, 6), pick(TIN)); boxAt(s - 5, rr(-10, 10), y, 13, 3.4, .5, pick(['#d98972', '#e9d9b8']), 4, pick(ATLAS.h));
      obs(s, 5.5, (a, b) => sdBox(a, b, 0, y + .8, 27, 4.9)); return R() < .5 ? { x: rr(-9, 9), y: Math.max(4.4, (y - 4) * .5) } : { x: rr(-9, 9), y: y + 13 };
    },
    boards(s) { // 左右から互いちがいに出る大看板
      const d0 = sgn(), pts = []; for (let i = 0; i < 3; i++) { const d = i % 2 ? -d0 : d0, S = s + i * 76, w = 17.5, X = d * (24.5 - w / 2), h = rr(25, 30), c = pick(['#d98972', '#e9d9b8', '#4e7a83', '#8b6f96']); boxAt(S, X, 3 + h / 2, w, h, 1.6, c); boxAt(S - 1.1, X, 3 + h / 2, h * .36, h * .92, .4, c, 4, pick(ATLAS.v)); for (const e of [-1, 1]) boxAt(S - .9, X + e * w / 2, 3 + h / 2, .7, h + 1, .8, pick(['#ff9db0', '#8ff0dc', '#ffd98a']), 6); for (const Y of [6, 3 + h * .8]) boxAt(S + 1.4, d * 21, Y, 9, .5, .5, '#4d5560'); obs(S, 2, (a, b) => sdBox(a, b, X, 3 + h / 2, w / 2, h / 2)); pts.push([i * 76, -d * rr(7.5, 10), rr(9, 21)]); }
      return { x: pts[2][1], y: pts[2][2], pad: 152, pts };
    },
    laundry(s) { // 洗濯物の列
      const y = rr(14, 18), C = ['#f7f0e2', '#e58a70', '#8fb3c9', '#f0c98a', '#b79ac4', '#f7f0e2']; for (const o of [0, 9]) { line(s + o, -25, y + 2, s + o, 25, y + 2, 1.6, .14, '#4d5560'); for (let x = -21; x < 22; x += rr(3, 4.4)) { const t = (x + 25) / 50; boxAt(s + o, x, y + .5 - 6.4 * t * (1 - t), rr(1.8, 2.7), rr(2.4, 3.8), .16, pick(C)); } }
      obs(s + 4.5, 6, (a, b) => sdBox(a, b, 0, y - .8, 26, 3)); return R() < .5 ? { x: rr(-9, 9), y: 5.4, pad: 9 } : { x: rr(-9, 9), y: y + 9, pad: 9 };
    },
    hole(s) { // 建物をくりぬいた通り道
      const hx = rr(-7, 7), hy = rr(9, 22), w = 9, h = 7.2, L = [[-26, hx - w, 0, 40], [hx + w, 26, 0, 40], [hx - w, hx + w, 0, hy - h], [hx - w, hx + w, hy + h, 40]], c = pick(WALL);
      for (const q of L) { const W = q[1] - q[0], H = q[3] - q[2]; if (H < .5) continue; boxAt(s, (q[0] + q[1]) / 2, (q[2] + q[3]) / 2, W, H, 14, c, 11); } for (const e of [-1, 1]) { boxAt(s - 7.2, hx + e * w, hy, .7, h * 2, .8, '#ffe3a0', 6); boxAt(s - 7.2, hx, hy + e * h, w * 2, .7, .8, '#ffe3a0', 6); } boxAt(s - 7.6, hx, hy + h + 3.2, 16, 4, .5, '#d98972', 4, pick(ATLAS.h)); boxAt(s, 0, 40.6, 54, 1.2, 16, '#8f989b');
      obs(s, 8, (a, b) => Math.min(...L.map(q => q[3] - q[2] < .5 ? 99 : sdBox(a, b, (q[0] + q[1]) / 2, (q[2] + q[3]) / 2, (q[1] - q[0]) / 2, (q[3] - q[2]) / 2)))); return { x: hx, y: hy, pad: 4 };
    },
    eave(s) { // 頭の上までせり出した長屋。水面の近くを抜ける
      const y = 13.5, S = s + 12; boxAt(S, 0, y + 13, 52, 26, 30, pick(WALL), 11); boxAt(S, 0, y - .3, 53, .7, 31, '#6f7f88'); for (let i = -2; i <= 2; i++) boxAt(S, i * 8, y - .8, .7, .4, 27, '#fff0c4', 6); boxAt(S - 15.6, 0, y + 4, 24, 5.4, .6, '#e9d9b8', 4, pick(ATLAS.h)); for (const e of [-1, 1]) for (const o of [-13, 13]) boxAt(S + o, e * 20.5, y / 2, 1.6, y, 1.6, '#7d8b92');
      obs(S, 15.5, (a, b) => y - .8 - b); return { x: rr(-9, 9), y: 6, pad: 24 };
    },
    steps(s) { // 低い屋根を越えて、すぐ高い廊下をくぐる
      const x = rr(-7, 7); boxAt(s, 0, 5.5, 50, 11, 12, pick(WALL), 11); boxAt(s, 0, 11.4, 51, .8, 13.5, pick(TIN)); obs(s, 7, (a, b) => sdBox(a, b, 0, 5.5, 26, 6.6)); const S = s + 84; boxAt(S, 0, 29, 52, 20, 10, pick(WALL), 11); boxAt(S, 0, 18.7, 53, .7, 11, '#6f7f88'); boxAt(S - 5.4, 0, 23, 20, 5, .5, '#d98972', 4, pick(ATLAS.h)); obs(S, 6, (a, b) => sdBox(a, b, 0, 29, 27, 10.6));
      return { x: x * .5, y: 8.5, pad: 84, pts: [[0, x, 21], [84, x * .5, 8.5]] };
    },
    pipes(s) { // 上下をふさぐ太い配管。あいだを抜ける
      const y = R() < .5 ? rr(8.5, 12) : rr(23, 27), g = 7.5; for (const [Y, r] of [[y - g - 3, 3], [y + g + 3, 3], [y + g + 10, 2.2]]) { B(s).tube([P3(s, -26, Y), P3(s, 0, Y), P3(s, 26, Y)], r, pick(['#7d9ea0', '#c58a78', '#8fb0ae']), 0, 12); for (let i = -2; i <= 2; i++) B(s).geo(G.cyl, place(s, i * 9, Y, 0, 0, Math.PI / 2).multiply(mtx(0, 0, 0, 0, 0, 0, r * 1.14, 1, r * 1.14)), '#41656d'); obs(s, r + .4, (a, b) => Math.abs(b - Y) - r); }
      for (const e of [-1, 1]) boxAt(s - 3.4, 0, y + e * g, 44, .35, .35, '#fbe6b4', 6); return { x: rr(-9, 9), y };
    },
    /* 隔壁1枚。up=true は上下、false は左右から。機体が届く瞬間にちょうど半幅 g まで狭まり、
       抜けた直後(カメラも通り終えるころ)に完全に閉じる。位置に連動するので速さが変わってもずれない */
    gate(s, cx, cy, g, up, from, plain) {
      const low = up ? 2.5 : 0; if (up) st.lifts.push({ s, lo: cy - g - low, hi: cy + g });
      { // 予兆: 板が出てくる場所を、薄い赤の壁で先に見せる。いちばん近い一組だけを濃く
        const L = st.marks, n = L.length, g3 = new T.BufferGeometry(), P = [], U2 = []; L.push(s);
        for (const [y, e] of up ? [[cy + g, 1], [cy - g - low, -1]] : [[cx + g, 1], [cx - g, -1]]) { const h = up ? (e > 0 ? 50 - y : y) : 24 - e * y; if (h < .5) continue; for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { if (up) P.push(a * 48 - 24, y + e * b * h, 0); else P.push(y + e * b * h, a * 48, 0); U2.push(a * 48 - 24, b * h); } }
        g3.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g3.setAttribute('uv', new T.Float32BufferAttribute(U2, 2)); const m = new T.Mesh(g3, fxMat(7, '#e0523f', 0)); m.renderOrder = 2; st.put(m, s + 2.6, 0, 0);
        dyn(m, s, null, 330).f = ds => { const q = n ? s - ds - L[n - 1] : 99, a = plain ? 0 : smooth(330, 270, ds) * smooth(4, 22, ds) * smooth(-14, 6, q); m.material.uniforms.uA.value = a; m.visible = a > .02; };
      }
      st.gates.push(s); const D = { g: 22, lo: 24.5, on: false }, lamps = [], M = [-1, 1].map(e => {
        const b = new Builder(), l = new Builder(), q = (u, v, w, W, H, Z, c, k) => (k === 6 ? l : b).box(up ? mtx(v, e * u, w) : mtx(e * u, 22 + v, w), up ? H : W, up ? W : H, Z, c, k || 0);
        q(20, 0, 0, 40, 52, 3, '#3f5f6b'); q(.6, 0, 0, 1.2, 52, 3.6, '#d98972'); for (let i = -3; i < 4; i++) { q(20, i * 7.4, 1.7, 40, .8, .6, '#294450'); q(2.6, i * 7.4 + 3.7, 1.8, 2.2, 2.6, .3, i % 2 ? '#fbe6b4' : '#d98972'); q(.6, i * 7.4, 2, .7, 3, .3, i % 2 ? '#ffb48c' : '#fff0c4', 6); }
        for (const [v, c] of [[-13, '#f3e4c2'], [-4, '#e58468'], [5, '#f0c069'], [14, '#9fc9c0']]) { q(7.4, v, 1.75, 3.6, 5, .2, c); q(7.4, v + 1, 1.9, 2.2, 1.6, .15, '#35606b'); q(7.4, v - 1.2, 1.9, 2.4, .35, .15, '#35505a'); q(7.4, v + 3.2, 2, 2.6, .35, .5, '#ffe9b0', 6); }
        const o = dyn(b, s), m = l.mesh(); o.m.add(m); lamps.push(m); return o;
      });
      M[0].f = (ds, t) => {
        const k = clamp((from - ds) / from, 0, 1), c = clamp((-5 - ds) / 19, 0, 1); D.g = lerp(up ? 27 : 21, g, Math.pow(k, 1.6)) * (1 - c * c * c); D.lo = D.g + low * (1 - c * c * c);
        if (c < 1) D.on = false; else if (!D.on) { D.on = true; if (ds > -70 && st.slam) st.slam(s, cx, cy, up); } const f = k > 0 && Math.sin(t * 26 + s) > -.2; lamps.forEach(m => m.visible = f);
        if (up) { st.put(M[0].m, s, 0, cy - D.lo); st.put(M[1].m, s, 0, cy + D.g); } else { st.put(M[0].m, s, cx - D.g, 0); st.put(M[1].m, s, cx + D.g, 0); }
      };
      obs(s, 2.4, up ? (a, b) => Math.min(cy + D.g - b, b - cy + D.lo) : a => D.g - Math.abs(a - cx));
    },
    shutter(s) { // 連なる隔壁。左右、上下と交互に閉まり、すきまの位置も登ったり下ったりする
      const n = 4, gap = Math.round(lerp(72, 140, clamp(s / 5000, 0, 1))), d = sgn(), v = sgn(), cx = rr(-4, 4), pts = []; /* 速くなるぶん間をあけ、いつも約1秒おきに */
      for (let i = 0; i < n; i++) { const x = cx + d * 5 * Math.sin(i * 1.05), y = 17 + v * 6 * Math.sin(i * 1.05 + .6); pts.push([i * gap, x, y]); F.gate(s + i * gap, x, y, i % 2 ? 9 : 8.5, i % 2 === 1, Math.min(160, gap * 1.2)); }
      return { x: pts[n - 1][1], y: pts[n - 1][2], pad: (n - 1) * gap, pts };
    },
    bundle(s, yl, yr, sag, deco) {
      for (let i = 0; i < 8; i++) { const d = rr(-3, 3), e = rr(-.8, .8); line(s + d, -25, yl + e + rr(-1, 1), s + d + rr(-3, 3), 25, yr + e + rr(-1, 1), sag + rr(-.5, .7), i < 3 ? .2 : .1, '#35565e'); }
      for (let i = 1; i < 6; i++) { const t = i / 6, m = place(s, lerp(-25, 25, t), lerp(yl, yr, t) - sag * 4 * t * (1 - t)); if (deco) B(s).box(m, 1.9, 1.5, .12, i % 2 ? '#f2e3c4' : '#a5c7c4'); else B(s).geo(G.sph, m.multiply(mtx(0, 0, 0, 0, 0, 0, .7, .7, .7)), '#fbf4e2'); }
      obs(s, 2.5, (X, Y) => { const t = (X + 25) / 50; return Math.abs(Y - (lerp(yl, yr, t) - sag * 4 * t * (1 - t))) - .7; });
    },
    wiresHigh(s) { const y = rr(15, 20); F.bundle(s, y + rr(2, 6), y + rr(2, 6), 4); F.bundle(s + 16, y + 13, y + 10, 4); return { x: rr(-9, 9), y: 5.5 }; },
    wiresLow(s) { const y = rr(9, 13); F.bundle(s, y + rr(1, 4), y + rr(1, 4), 3); return { x: rr(-9, 9), y: y + 10 }; },
    flags(s) { const y = rr(12, 16); F.bundle(s, y + 4, y + 2, 3, 1); return { x: rr(-9, 9), y: y + 10 }; },
    wiresCross(s) { const d = sgn(); F.bundle(s, d > 0 ? 32 : 6, d > 0 ? 6 : 32, 2); return R() < .5 ? { x: -d * 10, y: 9 } : { x: d * 10, y: 25 }; },
    signs(s) {
      const d = sgn(), w = rr(20, 25), X = d * (24 - w / 2), y0 = rr(3, 7), h = rr(15, 24), Y = y0 + h / 2, uv = pick(ATLAS.h), c = pick(['#e9d9b8', '#4e7a83', '#d98972']);
      boxAt(s, X, Y, w, h, 1.2, c); boxAt(s - .8, X, Y + h * .1, w - 1.4, Math.min(h * .5, w / 4 + 1), .3, c, 4, uv);
      for (let i = 0; i < 3; i++) boxAt(s, X, y0 - .6 + i * (h / 2 + .6), w + 1, .5, 1.8, '#3c616a');
      for (let i = 0; i < 4; i++) B(s).geo(G.cyl, place(s - 2.2, X + (i - 1.5) * w * .24, Y + h / 2 + 1, 0, .8).multiply(mtx(0, 0, 0, 0, 0, 0, .55, .8, .55)), '#3c616a');
      obs(s, 1.6, (a, b) => sdBox(a, b, X, Y, w / 2, h / 2)); return { x: -d * 11, y: rr(8, 22) };
    },
    overpass(s) {
      const y = rr(11, 15); boxAt(s, 0, y, 50, 2.4, 6, '#6d979b', 0); for (const e of [-3, 3]) { boxAt(s + e, 0, y + 2.6, 50, .3, .3, '#3c616a'); for (let i = -12; i <= 12; i++) boxAt(s + e, i * 2, y + 1.9, .2, 1.4, .2, '#3c616a'); }
      boxAt(s - 3.3, 0, y, 20, 2.2, .3, '#d98972', 4, pick(ATLAS.h)); for (const e of [-19, 19]) boxAt(s, e, y / 2 - 1, 2, y, 3, '#547d84');
      obs(s, 4, (a, b) => sdBox(a, b, 0, y + .6, 26, 2.1)); return R() < .5 ? { x: rr(-9, 9), y: 5 } : { x: rr(-9, 9), y: y + 10 };
    },
    train(s) {
      const y = 12.5; boxAt(s, 0, y, 60, 1.8, 6.5, '#5f888d'); for (let i = -9; i <= 9; i++) boxAt(s, i * 3, y - 1.3, .4, 1.4, 6.5, '#41656d'); for (const e of [-20, 20]) boxAt(s, e, y / 2 - 1, 2.4, y, 4, '#547d84');
      const b = new Builder(); for (let i = -1; i < 2; i++) { const m = mtx(i * 19, 3.2, 0); b.box(m, 18, 4.6, 4.6, '#e6d7b6'); b.box(mul(m, 0, -.9, 0), 18.05, 1.1, 4.65, '#d9735f'); b.box(mul(m, 0, 2.5, 0), 16, .5, 3.6, '#7fa3a3'); for (let j = -3; j < 4; j++) b.box(mul(m, j * 2.4, .7, 0), 1.6, 1.5, 4.7, '#42666e'); }
      const D = dyn(b, s), d = sgn(); D.x = 0; D.f = ds => { D.x = d * clamp(ds * .55 - 6, -110, 150); st.put(D.m, s, D.x, y); };
      obs(s, 4, (a, b) => Math.min(sdBox(a, b, 0, y, 30, 1.6), sdBox(a, b, D.x, y + 3.6, 28, 2.5))); return { x: rr(-10, 10), y: 5 };
    },
    crane(s) {
      const y = 15, b = new Builder(); b.box(mtx(0, 0, 0), 10, 5, 5, '#d98972'); for (let i = -4; i < 5; i++) b.box(mtx(i * 1.1, 0, 0), .25, 4.8, 5.15, '#c27460');
      for (const e of [-1, 1]) for (const f of [-1, 1]) b.tube([V3(e * 4.6, 2.5, f * 2.2), V3(0, 9, 0)], .1, '#35565e', 0, 3); b.tube([V3(0, 9, 0), V3(0, 26, 0)], .14, '#35565e', 0, 3);
      boxAt(s, 0, 42, 52, 1.6, 1.6, '#4b7079'); for (let i = -8; i <= 8; i++) boxAt(s, i * 3, 43.4, .3, 2, 1.6, '#4b7079');
      const D = dyn(b, s), f = rr(0, 6); D.x = 0; D.f = (ds, t) => { D.x = 10 * Math.sin(t * 1.15 + f); st.put(D.m, s, D.x, y, 0, 0, Math.cos(t * 1.15 + f) * .12); };
      obs(s, 3.5, (a, b) => Math.min(sdBox(a, b, D.x, y, 5.2, 2.8), y + 9 < b ? Math.abs(a - D.x) - .3 : 9)); return { x: rr(-6, 6), y: 5 };
    },
    frame(s) {
      const hx = rr(-7, 7), hy = rr(9, 22), w = 8.5, h = 6.5, L = [[-25, hx - w, 0, 38], [hx + w, 25, 0, 38], [hx - w, hx + w, 0, hy - h], [hx - w, hx + w, hy + h, 38]];
      for (const q of L) { const W = q[1] - q[0], H = q[3] - q[2]; if (H < .5) continue; boxAt(s, (q[0] + q[1]) / 2, (q[2] + q[3]) / 2, W, H, 2, mega ? '#34505d' : '#86aaa9', mega ? 0 : 1); }
      for (let i = -6; i <= 6; i++) if (Math.abs(i * 4 - hx) > w) boxAt(s - 1.7, i * 4, 19, .35, 40, .35, '#3c616a'); for (let j = 1; j < 9; j++) { const Y = j * 4.4; if (Math.abs(Y - hy) > h) boxAt(s - 1.8, 0, Y, 50, .3, .3, '#3c616a'); }
      for (const e of [-1, 1]) { boxAt(s - 1.2, hx + e * w, hy, .7, h * 2, 1, '#fbefd2', 6); boxAt(s - 1.2, hx, hy + e * h, w * 2, .7, 1, '#fbefd2', 6); }
      if (mega) { wallArt(s, 2.1, (x, y, W, H) => Math.abs(x - hx) - W > w + 4 || Math.abs(y - hy) - H > h + 3.6); for (const e of [-1, 1]) { arrow(s, hx + e * (w + 1.6), hy, 2.4, e > 0 ? Math.PI : 0); arrow(s, hx, hy + e * (h + 1.6), 2.4, -e * Math.PI / 2); } }
      obs(s, 2, (a, b) => Math.min(...L.map(q => q[3] - q[2] < .5 ? 99 : sdBox(a, b, (q[0] + q[1]) / 2, (q[2] + q[3]) / 2, (q[1] - q[0]) / 2, (q[3] - q[2]) / 2)))); return { x: hx, y: hy };
    },
    slit(s) {
      const cx = rr(-7, 7), g = 3.7, H = 40;
      for (const e of [-1, 1]) {
        const w = 25 - e * cx - g, X = cx + e * (g + w / 2);
        if (city) { const wc = pick(gorge || rush ? WALL : DARKS); boxAt(s, X, H / 2 - 1, w, H, 9, mega ? '#2c4553' : wc, gorge || rush ? 11 : mega ? 0 : 1); (mega ? face(s, cx + e * (g + 1.6), 18, 5) : (...a) => boxAt(s - 5, cx + e * (g + 1.6), 18, ...a))(2.6, 10.4, .5, '#4e7a83', 4, pick(ATLAS.v)); }
        else for (let i = 0; i < 2; i++) B(s).geo(SLAB[i], place(s + i * 5 - 3, X + e * (i + .5), H / 2 - 3 - i * 5, 0).multiply(mtx(0, 0, 0, 0, 0, 0, w + 1, H + 6, 8)), pick(RCK), 2);
        if (mega) face(s, cx + e * (g + .4), 19, 4.8)(.8, 38, .35, '#fbefd2', 6); else boxAt(s - (city ? 5 : 7), cx + e * (g + .2), 18, .35, 30, .35, '#fbefd2', 6);
      }
      if (mega) { wallArt(s, 4.5, (x, y, w) => Math.abs(x - cx) - w > g + 6.6); for (const e of [-1, 1]) for (const y of [7.5, 28.5]) arrow(s, cx + e * (g + 2.4), y, 4.9, e > 0 ? Math.PI : 0); }
      obs(s, 5, (a, b) => g - Math.abs(a - cx)); return { x: cx, y: rr(9, 20), bank: 1 };
    },
    pillars(s) {
      const c = rr(-9, 9), q = [c - rr(12, 14), c + rr(12, 14)].filter(v => Math.abs(v) < 23).map(v => [v, rr(4, 5)]);
      for (const [X, r] of q) { const Hh = rr(30, 44); rock(s, X, Hh * .42, r * 1.02, Hh * .6, r * 1.05); rock(s + 2, X + rr(-2, 2), 2, r * 1.3, 5, r * 1.4); tree(s, X, Hh * .92, 1.3); for (let i = 0; i < 2; i++) coral(s - r - 1, X + rr(-3, 3), 0, 1); }
      const X2 = -c * .4, mid = Math.abs(X2 - c) > 9; obs(s, 3.5, (a, b) => Math.min(...q.map(([X, r]) => Math.abs(a - X) - r))); return { x: c, y: rr(6, 22) };
    },
    arch(s) {
      const cx = rr(-5, 5), Rr = 15.5, tb = 4.4, b = B(s);
      for (let i = 0; i <= 12; i++) { const A = Math.PI * (i / 12), X = cx + Math.cos(A) * Rr, Y = 3 + Math.sin(A) * Rr; b.geo(ROCK[i % 4], place(s, X, Y, 0, 0, A).multiply(mtx(0, 0, 0, 0, 0, 0, tb * 1.02, tb * 1.05, tb * 1.3)), RCK[i % 3], 2); }
      for (const e of [-1, 1]) rock(s, cx + e * Rr, 0, 6, 6, 7); tree(s, cx + 3, 3 + Rr + tb * .8, 1.2);
      obs(s, 4, (a, b) => b > 3 ? Math.abs(Math.hypot(a - cx, b - 3) - Rr) - tb : Math.abs(Math.abs(a - cx) - Rr) - tb); return { x: cx + rr(-3, 3), y: rr(6, 10) };
    },
    geysers(s) {
      const slot = [-11, 0, 11], free = Math.floor(R() * 3);
      slot.forEach((X, i) => {
        if (i === free) return; const b = new Builder(); for (let j = 0; j < 8; j++) { const y = j / 8; b.geo(ROCK[j % 4], mtx(Math.sin(j * 2) * .5, y * 33 + 2, 0, 0, j, 0, 2.7 - y * .4, 3.6, 2.7), j % 2 ? '#cfe9e6' : '#b4dadb', 2); }
        for (let j = 0; j < 7; j++) { const A = j * .9; b.geo(G.lowsph, mtx(Math.cos(A) * 3, 34 + (j % 3), Math.sin(A) * 3, 0, 0, 0, 1.7, 1.5, 1.7), '#f4f7ea'); b.geo(G.lowsph, mtx(Math.cos(A) * 3.3, .4, Math.sin(A) * 3.3, 0, 0, 0, 1.4, 1, 1.4), '#f4f7ea'); }
        const D = dyn(b, s), S = s + i * 5; D.f = (ds, t) => { const k = smooth(330, 210, ds); st.put(D.m, S, X, -39 + 39 * k + Math.sin(t * 9 + i) * .4, t * 3); };
        B(S).geo(G.tor, place(S, X, .2, 0, Math.PI / 2).multiply(mtx(0, 0, 0, 0, 0, 0, 4.5, 4.5, 3)), '#fbf6e6', 6);
        obs(S, 2.6, (a, b) => Math.abs(a - X) - 2.8);
      }); return { x: slot[free], y: rr(6, 24), pad: 10 };
    },
    manta(s) {
      const y = rr(10, 24), n = 3; for (let i = 0; i < n; i++) {
        const D = dyn(new T.Mesh(MANTA ||= mantaGeo(), MAT2), s), d = sgn(), S = s + i * 9, Y = y + (i - 1) * 2.4, off = rr(-6, 6); D.x = 0; D.f = (ds, t) => { D.x = off + d * ds * .22; st.put(D.m, S, D.x, Y + Math.sin(t * 1.3 + i) * .6, d > 0 ? Math.PI / 2 : -Math.PI / 2, 0, 0); };
        obs(S, 2.5, (a, b) => sdBox(a, b, D.x, Y, 3.4, 1.4), { soft: 1 });
      } return y > 17 ? { x: rr(-8, 8), y: 6, pad: 14 } : { x: rr(-8, 8), y: 29, pad: 14 };
    },
    grid(s, make) {
      const L = []; for (const X of [-11.5, 0, 11.5]) for (const Y of [8, 25]) L.push([X, Y]); const f = Math.floor(R() * 6), g = L.splice(f, 1)[0]; if (R() < .6) L.splice(Math.floor(R() * 5), 1);
      L.forEach((p, i) => make(s + (i % 3) * 5, p[0], p[1], i)); return { x: g[0], y: g[1] < 10 ? 7 : 26, pad: 8 };
    },
    boulders(s) {
      return F.grid(s, (S, X, Y, i) => {
        const r = rr(3.6, 4.5), b = new Builder(), c = pick(RCK); b.geo(ROCK[i % 4], mtx(0, 0, 0, 0, 0, 0, r, r * .85, r), c, 2); b.geo(ROCK[(i + 1) % 4], mtx(0, -r * .8, 0, 0, 0, 0, r * .6, r * .9, r * .6), c, 2); b.geo(G.sph, mtx(0, r * .5, 0, 0, 0, 0, r * .85, r * .42, r * .85), cove ? '#e8906f' : '#a9c79c', 2);
        const D = dyn(b, S), o = rr(0, 6); D.y = Y; D.f = (ds, t) => { D.y = Y + Math.sin(t * 1.1 + o) * .9; st.put(D.m, S, X, D.y, t * .15); }; obs(S, 2.6, (a, b) => Math.hypot(a - X, b - D.y) - r * .95);
      });
    },
    balloons(s) {
      const cs = [['#e58a70', '#f7ead0'], ['#7fb3b5', '#f7ead0'], ['#efc08f', '#fdf3e0'], ['#d9808a', '#f9e3d2']];
      return F.grid(s, (S, X, Y, i) => {
        const b = new Builder(), q = pick(cs), g = new T.SphereGeometry(1, 16, 12); b.geo(g, mtx(0, 1.4, 0, 0, 0, 0, 4.3, 4.8, 4.3), q[0]); for (let j = 0; j < b.c.length / 3; j++) if (Math.floor((j % 17) / 2) % 2) { _c.set(q[1]); b.c[j * 3] = _c.r; b.c[j * 3 + 1] = _c.g; b.c[j * 3 + 2] = _c.b; }
        b.geo(G.cone, mtx(0, -3.2, 0, Math.PI, 0, 0, 1.9, 1.6, 1.9), q[0]); b.box(mtx(0, -5.6, 0), 1.7, 1.4, 1.7, '#b98d62'); for (const e of [-.7, .7]) for (const f of [-.7, .7]) b.tube([V3(e, -4.9, f), V3(e * 1.5, -3.5, f * 1.5)], .05, '#5d5b52', 0, 3);
        const D = dyn(b, S), o = rr(0, 6); D.y = Y; D.f = (ds, t) => { D.y = Y + Math.sin(t * .8 + o) * 1.1; st.put(D.m, S, X, D.y, t * .2); }; obs(S, 2.8, (a, b) => Math.min(Math.hypot(a - X, b - D.y - 1.2) - 4.2, sdBox(a, b, X, D.y - 5.4, .9, .9)));
      });
    },
    windmill(s) {
      const d = sgn(), X = d * rr(7, 9.5), Y = rr(17, 20), b = B(s); b.geo(G.cone, place(s + 3.6, X, Y / 2 - 1).multiply(mtx(0, 0, 0, 0, 0, 0, 4, Y + 2, 4)), '#f1e6d0'); b.geo(G.cone, place(s + 3.6, X, Y + 1.8).multiply(mtx(0, 0, 0, 0, 0, 0, 3, 3.6, 3)), '#d98972');
      for (let i = 0; i < 3; i++) boxAt(s - .1, X, 3 + i * 5, 1.2, 1.8, 1, '#557783'); b.box(place(s + .7, X, Y), 1, 1, 3, '#7d6a58');
      const w = new Builder(); for (let i = 0; i < 4; i++) { const m = mtx(0, 0, 0, 0, 0, i * Math.PI / 2); w.box(mul(m, 0, 6.6, 0), .35, 13, .35, '#7d6a58'); w.box(mul(m, .95, 7.4, .1), 1.9, 10.6, .12, '#fbf1dc'); for (let j = 0; j < 6; j++) w.box(mul(m, .95, 2.6 + j * 1.95, .2), 1.95, .14, .14, '#c98f76'); }
      const D = dyn(w, s), v = d * rr(.8, 1.15); D.a = 0; D.f = (ds, t) => { D.a = t * v; st.put(D.m, s - 1.2, X, Y, 0, 0, D.a); };
      obs(s, 1.6, (a, b) => { let m = 99; for (let i = 0; i < 4; i++) { const q = D.a + i * Math.PI / 2, ux = -Math.sin(q), uy = Math.cos(q), dx = a - X, dy = b - Y, t = clamp(dx * ux + dy * uy, 0, 12.6); m = Math.min(m, Math.hypot(dx - ux * t, dy - uy * t) - .9); } return m; });
      obs(s + 4, 3, (a, b) => b < Y + 3 ? Math.abs(a - X) - 2.9 : 9); return { x: -d * 11.5, y: rr(7, 25) };
    },
    ropeway(s) {
      const y = 25; F.bundle(s, y + 3, y + 3, 1); for (let i = 0; i < 2; i++) {
        const b = new Builder(); b.box(mtx(0, 0, 0), 6, 5.4, 4.4, i ? '#e58a70' : '#7fb3b5'); b.box(mtx(0, .7, 0), 6.1, 2, 4.5, '#f7ead0'); b.box(mtx(0, 2.9, 0), 6.6, .5, 5, '#4e6d75'); b.tube([V3(0, 3, 0), V3(0, 8, 0)], .2, '#4e6d75');
        const D = dyn(b, s), o = i * 21; D.x = 0; D.f = (ds, t) => { D.x = ((t * 6 + o) % 42) - 21; st.put(D.m, s, D.x, y - 7.5, 0, 0, Math.sin(t * 2) * .05); }; obs(s, 3, (a, b) => sdBox(a, b, D.x, y - 7.3, 3.2, 3.2));
      } return { x: rr(-9, 9), y: 6 };
    }
  };

  /* ---- 街並み・入り江・谷の飾り ---- */
  if (mega) for (const e of [-1, 1]) { // 建物は世界に対して垂直に立ったまま。その壁ぎわを、通路がななめに昇り降りする
    for (let s = 0, w; s < TS - 10; s += w / Math.max(.22, Math.cos(st.tilt(s)))) {
      w = rr(15, 25); const S = s + w / 2 / Math.max(.22, Math.cos(st.tilt(s))), X0 = rr(23, 26.5), c = pick(DARKS), u0 = at(pu, S), h0 = st.h(S); let lo = 1e9, hi = -1e9;
      for (let q = Math.max(0, S - 340); q < S + 340; q += 6) for (let Y = 0; Y <= 72; Y += 12) { const th = st.tilt(q), u = at(pu, q) - Math.sin(th) * Y; if (Math.abs(u - u0) < w / 2 + 6) { const v = st.h(q) + Math.cos(th) * Y - h0; lo = Math.min(lo, v); hi = Math.max(hi, v); } }
      lo -= 22; hi += 95; const at3 = (X, y, d = 0) => upright(S, X, 0).multiply(mtx(0, y, d)), b = B(S); b.box(at3(e * (X0 + 12), (lo + hi) / 2), 24, hi - lo, w + 1.5, c, 1);
      for (let y = lo + rr(5, 25); y < hi; y += rr(16, 30)) { b.box(at3(e * (X0 - .8), y), 1.7, .5, w, pick(['#3f656e', '#5d858c', '#d98972'])); b.box(at3(e * (X0 - .7), y + rr(4, 9), rr(-w / 3, w / 3)), 1.5, 1.3, 2, '#c5d1c6'); }
      if (R() < .6) { const q = upright(S, e * (X0 - 2.4), rr(13, 30)); b.box(q, 3, 12, .6, pick(['#e9d9b8', '#d98972', '#4e7a83', '#efe5cc', '#7fa9a8']), 4, pick(ATLAS.v)); }
      if (R() < .6) b.box(at3(e * (X0 - .4), (lo + hi) / 2, w * .32), .6, hi - lo, .6, '#3f656e');
    }
  }
  if (gorge) { // 水路の両わきに、すき間なく積み重なった十龍の街
    const NEON = ['#ff9db0', '#8ff0dc', '#ffd98a', '#c9a8ff'];
    for (const e of [-1, 1]) for (let s = -20; s < def.len + 1100;) {
      const w = rr(26, 40), S = Math.max(0, s + w / 2), X0 = rr(23.5, 27.5), h = rr(72, 150), c = pick(WALL); boxAt(S, e * (X0 + 15), h / 2 - 4, 30, h + 8, w - .4, c, 11); boxAt(S, e * (X0 + 15), h + .5, 31.5, 1.3, w + .8, '#8f989b'); if (R() < .6) { const k = rr(8, 26); boxAt(S, e * (X0 + 17), h + k / 2, 20, k, w * .6, pick(WALL), 11); }
      for (let i = 0; i < 6; i++) { const H2 = rr(9, h * .45), y = rr(H2 / 2 + 5, h - H2 / 2), k = rr(5, 11); boxAt(S + rr(-.32, .32) * w, e * (X0 - .9), y, 2.4, H2, k, pick(WALL), 11); }
      for (let i = 0; i < 4; i++) { const y = rr(7, 46), q = S + rr(-.35, .35) * w; boxAt(q, e * (X0 - 1.5), y, 3, .35, rr(5, 9), pick(TIN)); boxAt(q + 2, e * (X0 - 1), y + rr(2, 5), 1.6, 1.4, 2.1, '#dfe3dc'); }
      for (let i = 0; i < 2; i++) if (R() < .72) boxAt(S + rr(-.4, .4) * w, e * (X0 - 2.6), rr(15, 48), 4, rr(11, 17), .7, pick(['#e9d9b8', '#d98972', '#4e7a83', '#efe5cc', '#8b6f96']), 4, pick(ATLAS.v)); if (R() < .6) boxAt(S + rr(-.4, .4) * w, e * (X0 - 1.6), rr(12, 50), .8, rr(8, 18), .8, pick(NEON), 6);
      B(S).tube([P3(S + w * .4, e * (X0 - .5), 0), P3(S + w * .4, e * (X0 - .5), h)], .35, '#6f7f88', 0, 5); if (R() < .6) { const k = rr(8, 14); boxAt(S, e * 21.7, 2.4, 4.4, 4.4, k, pick(WALL), 11); boxAt(S, e * 21, 5, 6, .4, k + 1.5, pick(TIN)); } s += w;
    }
    for (let s = 10; s < def.len + 800; s += 12) for (const e of [-1, 1]) B(s).box(place(s, e * 20.9, .5, 0, st.slope(s)), 5.6, 1.8, 12.8, '#b9bec4');
    for (let s = 70; s < def.len + 700; s += rr(38, 74)) { const y = rr(56, 86), q = R(); if (q < .5) { boxAt(s, 0, y, 54, rr(6, 12), rr(7, 12), pick(WALL), 11); } else if (q < .8) { line(s, -26, y, s + rr(-14, 14), 26, y + rr(-6, 6), 4, .16, '#4d5560'); for (let x = -18; x < 19; x += 5) boxAt(s, x, y - 5, 2.2, 3, .2, pick(['#f7f0e2', '#e58a70', '#8fb3c9'])); } else for (let i = 0; i < 4; i++) line(s + i * 2, -26, y + rr(-4, 4), s + rr(-20, 20), 26, y + rr(-4, 4), rr(3, 6), .13, '#4d5560'); }
    for (let s = 130; s < def.len + 500; s += rr(90, 170)) { const X = sgn() * rr(13, 15.5), m = place(s, X, .5, rr(-.2, .2)), b = B(s); b.geo(G.sph, mul(m, 0, 0, 0, 0, 0, 0, 1.9, 1.1, 6), '#a9826a'); b.box(mul(m, 0, .8, 0), 3, .4, 9, '#d9c08f'); b.box(mul(m, 0, 1.7, 1), 2.6, 1.6, 4.4, pick(TIN)); b.geo(G.sph, mul(m, 0, 2.4, -3.4, 0, 0, 0, .5, .6, .5), '#ffd98a', 6); }
  } else if (rush) { // 夕方の駅前。両わきの高架を電車が、道をバスが行きかう
    const COL = ['#d9c6b2', '#c4b3bd', '#b9bcc9', '#e0cfae', '#b6a8ba', '#d0b5a8', '#c9c6b8'];
    for (const e of [-1, 1]) for (let s = -20; s < def.len;) { // 道がどれだけかたむいても、建物は世界に対して垂直
      const w = rr(22, 38), adv = w / Math.max(.3, Math.cos(st.tilt(Math.max(0, s + w / 2)))), S = Math.max(0, s + adv / 2), X0 = rr(29, 33), bw = w * Math.max(.72, 1 - e * kap(S) * (X0 + 10)), k = R() < .55 ? 11 : 1, u0 = uAt(S), h0 = st.h(S), b = B(S); let lo = 1e9, hi = -1e9;
      for (let q = Math.max(0, S - 280); q < S + 280; q += 6) { const th = st.tilt(q), u = uAt(q), v = st.h(q) - h0; for (let Y = 0; Y <= 40; Y += 10) if (Math.abs(u - Math.sin(th) * Y - u0) < w / 2 + 6) { const y = v + Math.cos(th) * Y; lo = Math.min(lo, y); hi = Math.max(hi, y); } }
      lo -= 20; hi += rr(8, 74); const at3 = (X, y, d = 0) => upright(S, e * X, 0).multiply(mtx(0, y, d)); b.box(at3(X0 + 14, (lo + hi) / 2), 28, hi - lo, bw + .8, pick(COL), k); b.box(at3(X0 + 14, hi + .6), 29.5, 1.4, bw + 1.4, '#958c9f'); if (R() < .5) b.box(at3(X0 + 16, hi + 7), 16, 14, w * .55, pick(COL), 11);
      for (let i = 0; i < 3; i++) if (R() < .8) b.box(upright(S, e * (X0 - 2.4), rr(30, 54)).multiply(mtx(0, 0, rr(-.4, .4) * w)), 4.6, rr(11, 18), .7, pick(['#e9d9b8', '#d98972', '#4e7a83', '#efe5cc', '#8b6f96']), 4, pick(ATLAS.v)); if (R() < .4) { b.box(at3(X0 + 8, hi + 9), 1, 13, w * .7, '#7d7488'); b.box(at3(X0 + 4, hi + 8, w * .36), 20, 6, .6, '#e9d9b8', 4, pick(ATLAS.h)); }
      for (let i = 0; i < 4; i++) b.box(at3(X0 - .8, rr(lo + 24, hi - 6), rr(-.35, .35) * w), 1.8, 1.5, 2.2, '#e6dfd8'); s = s < LA && s + adv >= LA ? LA : s + adv; /* 輪の始まりに、建物の切れ目をそろえる */
    }
    for (const e of [-1, 1]) { for (let s = 6; s < def.len; s += 12) { const sl = 0; B(s).box(place(s, e * 24.6, 17.6, 0, sl), 6, 1.5, 16, '#b3a6b3'); B(s).box(place(s, e * 21.8, 18.9, 0, sl), .35, 1.4, 16, '#e9d9c4'); B(s).box(place(s, e * 20.7, .1, 0, sl), 6, .5, 15.6, '#cfc3c2'); if (s % 36 === 6) { boxAt(s, e * 24.6, 8, 2.4, 18, 3, '#a093a3'); boxAt(s, e * 24.6, 16.4, 5, 1.4, 3.6, '#a093a3'); } if (s % 48 === 6) { boxAt(s, e * 27, 23, .4, 11, .4, '#5b566c'); boxAt(s, e * 24.6, 27.6, 5, .3, .3, '#5b566c'); } } for (let s = 0; s < def.len; s += 48) line(s, e * 24.6, 27.2, s + 48, e * 24.6, 27.2, .8, .08, '#5b566c', 5); }
    for (let s = 30; s < def.len; s += 16) for (const X of [-6, 0, 6]) boxAt(s, X, .08, .45, .1, 8, '#efe6d6'); for (let s = 150; s < def.len; s += 240) for (let i = -7; i <= 7; i++) boxAt(s, i * 2.2, .1, 1.1, .12, 6, '#f6eedd');
    for (let s = 90; s < def.len; s += rr(60, 110)) { const y = rr(58, 84); if (R() < .5) { boxAt(s, 0, y, 62, 2.2, 8, '#a99fb0'); for (const e of [-4, 4]) boxAt(s + e, 0, y + 1.8, 62, 1.2, .3, '#e9d9c4'); } else for (let i = 0; i < 3; i++) line(s + i * 2, -30, y + rr(-4, 4), s + rr(-16, 16), 30, y + rr(-4, 4), rr(3, 6), .13, '#5b566c'); }
    /* 走りつづける電車とバス。機体のまわりの1050mを、くり返し使う */
    st.traffic = []; const tg = CAR.map(carG), bg = BUS.map(busG), add = (g, s0, v, X, Y) => { const m = new T.Mesh(g, MAT); st.group.add(m); st.traffic.push({ m, s0, v, X, Y }); };
    for (const e of [-1, 1]) for (let n = 0; n < 3; n++) for (let i = 0; i < 5; i++) add(tg[(n + (e > 0 ? 1 : 0)) % 3], n * 350 + i * 19.4 + (e > 0 ? 120 : 0), e > 0 ? 46 : -58, e * 24.6, 18.4); for (let i = 0; i < 18; i++) { const e = i % 2 ? 1 : -1; add(bg[i % 4], i * 58 + rr(-12, 12), e > 0 ? 15 : -17, e * 20.6, -.1); }
  } else if (city) {
    for (const e of [-1, 1]) {
      let s = mega ? 1e9 : -30; while (s < (mega ? def.len - 440 : def.len + 1000)) {
        const w = rr(15, 27), S = Math.max(0, s + w / 2), h = mega ? rr(80, 130) : rr(26, 72), X0 = rr(23, 27), c = pick(DARKS), d = 24; boxAt(S, e * (X0 + d / 2), h / 2 - (mega ? 12 : 4), d, h + (mega ? 24 : 8), w - .6, c, 1);
        const n = 3 + Math.floor(R() * 5); for (let i = 0; i < n; i++) { const y = rr(4, mega ? 52 : h - 4), q = rr(-w / 2 + 2, w / 2 - 2); boxAt(S + q, e * (X0 - .7), y, 1.5, 1.3, 2, '#c5d1c6'); boxAt(S + q, e * (X0 - 1.5), y, .1, .9, .9, '#5b7f86'); }
        for (let i = 0; i < 2; i++) { const y = rr(6, mega ? 50 : h - 6); boxAt(S, e * (X0 - .9), y, 1.8, .3, w * .7, '#3f656e'); boxAt(S, e * (X0 - 1.7), y + .9, .12, .2, w * .7, '#3f656e'); }
        if (R() < .7) B(S).tube([P3(S + w * .3, e * (X0 - .3), -2), P3(S + w * .3, e * (X0 - .3), h - 1)], .28, '#3f656e', 0, 5);
        if (R() < .62) { const Y = rr(11, 26), q = S - w * .3; boxAt(q, e * (X0 - 2.4), Y, 3, 12, .6, pick(['#e9d9b8', '#d98972', '#4e7a83', '#efe5cc', '#7fa9a8']), 4, pick(ATLAS.v)); boxAt(q, e * (X0 - 1), Y + 4, 3, .25, .25, '#35565e'); boxAt(q, e * (X0 - 1), Y - 4, 3, .25, .25, '#35565e'); }
        boxAt(S, e * (X0 + 8), h + 1.5, 5, 4, 5, '#6d979b'); B(S).tube([P3(S, e * (X0 + 3), h), P3(S, e * (X0 + 3), h + rr(5, 11))], .12, '#35565e', 0, 3);
        if (R() < .75) { const H = h * rr(1, 1.9); boxAt(S, e * rr(66, 88), H / 2 - 4, 26, H + 8, 24, pick(DARKS), 1); }
        s += w;
      }
      for (let s2 = 10; s2 < (mega ? TS - 50 : def.len + 900); s2 += 46) {
        const X = e * 20.5, b = B(s2); b.tube([P3(s2, X, -1), P3(s2, X, 19)], .32, '#48707a', 0, 6, .22); for (const y of [15, 17.4]) boxAt(s2, X, y, 5, .3, .3, '#35565e');
        b.geo(G.cyl, place(s2 + .8, X + e, 12.4).multiply(mtx(0, 0, 0, 0, 0, 0, .8, 2, .8)), '#7fa09f'); b.geo(G.cyl, place(s2 - .8, X - e * .2, 12).multiply(mtx(0, 0, 0, 0, 0, 0, .6, 1.6, .6)), '#7fa09f');
        for (const q of [-2, 0, 2]) line(s2, X + q, 17.6, s2 + 46, X + q, 17.6, 1.4, .07, '#35565e', 5); line(s2, X, 15.2, s2 + 46, X, 15.2, 2.2, .13, '#35565e', 5);
        if (R() < .5) line(s2, X, 17, s2 + rr(-9, 9), e * 26, rr(20, 36), 1, .07, '#35565e', 5);
      }
    }
    for (let s = 10; s < def.len + 700; s += 12) for (const e of [-1, 1]) { B(s).box(place(s, e * 20.7, .1, 0, mega ? 0 : st.slope(s)), 6, .5, 12.6, '#b9d0c8'); if (s % 3 === 1 && !(mega && s > TS - 20)) boxAt(s + rr(-9, 9), e * 21.3, 4.4, 3.4, .3, rr(7, 13), pick(['#d98972', '#e9d9b8', '#7fa9a8', '#e6b79a'])); }
    for (let s = 150; s < def.len + 500; s += 208) for (let i = -7; i <= 7; i++) boxAt(s, i * 2.2, .1, 1.1, .12, 6, '#f3ead2');
    for (let s = 60; s < def.len + 500; s += 52) { boxAt(s, 0, .08, .5, .1, 9, '#dcd9c4'); if (s > 520 && !(mega && s > TS - 50) && R() < .6) { const X = sgn() * rr(10, 15); boxAt(s, X, 1.5, 3, 2.6, 6.5, pick(['#e6d7b6', '#d98972', '#7fa9a8'])); boxAt(s + 4, X, 1.1, 2.8, 1.9, 2, '#557d84'); } }
  } else {
    for (let s = 10; s < def.len + 900; s += cove ? 13 : 17) for (const e of [-1, 1]) {
      const X = e * rr(26, 38), y = hill(s, X), q = R();
      if (cove) { if (q < .55) rock(s, X, y, rr(3, 7), rr(3, 9), rr(3, 6)); else if (q < .7) tree(s, X, y, rr(1.2, 2.2)); for (let i = 0; i < 2; i++) coral(s + rr(-6, 6), e * rr(22, 27), -.2, rr(.9, 2)); if (R() < .12) rock(s, e * rr(52, 80), rr(10, 30), rr(9, 15), rr(20, 48), rr(9, 14)); }
      else { if (q < .35) tree(s, X, y, rr(1, 2)); else if (q < .5) rock(s, X, y, rr(2, 5), rr(2, 4), rr(2, 5)); else if (q < .66) { const m = place(s, X, y + 1.8, rr(0, 6)); B(s).box(m, 6, 5, 8, '#f1e6d0'); B(s).geo(G.cone, m.clone().multiply(mtx(0, 3.8, 0, 0, Math.PI / 4, 0, 6.4, 3.6, 7)), '#d98972'); } if (R() < .1) rock(s, e * rr(70, 110), rr(14, 40), rr(12, 20), rr(30, 60), rr(12, 18)); }
    }
  }
  if (mega) { // 天井。空はどこからも見えない
    const E = TS; for (let s = -30; s < E; s += 30) {
      const y = rr(53, 66), S = Math.max(0, s), open = R() < .22; boxAt(S, 0, open ? 118 : y + 20, 84, 42, 50, pick(DARKS)); boxAt(S, 0, y - 2.4, 60, 3, 4, '#41656d');
      for (const X of [-15, 15]) boxAt(S, X, (open ? 97 : y - 1.4), 1.1, .5, 21, '#fbe6b4', 6); for (let i = 0; i < 3; i++) boxAt(S, rr(-19, 19), y - 4, rr(2, 5), rr(2, 6), rr(3, 9), pick(['#5d858c', '#7fa09f', '#c58a78']));
      if (R() < .55) line(S, rr(-20, 20), y - 3, S + rr(10, 26), rr(-20, 20), y - 4, rr(3, 8), .16, '#35565e', 8);
      if (open) { const g = new T.PlaneGeometry(26, 96); g.setAttribute('uv', new T.Float32BufferAttribute([1, 0, 1, 1, .15, 0, .15, 1], 2)); const m = new T.Mesh(g, SHAFT ||= fxMat(0, '#fff3d2', .32)); st.put(m, S, rr(-6, 6), 50, 0, 0, .22); st.group.add(m); st.anim.push({ s: S, m, range: 520 }); }
    }
    for (const X of [-17, -11.5, 12, 18]) for (let s = 0; s < E; s += 60) line(s, X, 50.5, s + 60, X, 50.5, 0, X % 1 ? 1.1 : .8, X < 0 ? '#7d9ea0' : '#b98373', 4);
    for (let s = E, n = 0; s < def.len; s += 21.5, n++) { // 長い下りは薄暗く、灯りの輪だけが流れていく。最後の直線は明るい
      const lit = s > def.len - 440, c = lit ? '#5d8a93' : '#4b737f'; for (const e of [-1, 1]) { boxAt(s, e * 27, 20, 8, 52, 24, c); boxAt(s, e * 22.6, 20, 1.4, 52, 3, '#41656d'); if (lit) { boxAt(s, e * 22.7, 9, .4, .6, 17, '#fff0c4', 6); boxAt(s, e * 22.7, 27, .4, .6, 17, '#fff0c4', 6); } else { boxAt(s, e * 22.4, 6, 1.2, .8, 22, '#35565e'); boxAt(s, e * 22.2, 33, 1.6, 1.6, 22, '#6d979b'); } }
      boxAt(s, 0, 47, 60, 6, 24, c); boxAt(s, 0, 43.4, 46, 1.4, 3, '#41656d'); if (lit) boxAt(s, 0, 43.6, .8, .4, 17, '#fff0c4', 6);
      else if (n % 3 === 1) { for (const e of [-1, 1]) boxAt(s + 2, e * 21.6, 21, .5, 41, .7, '#ffd59a', 6); boxAt(s + 2, 0, 42, 43, .5, .7, '#ffd59a', 6); }
    }
    boxAt(def.len + 6, 0, 20, 90, 70, 1, '#fffaf0', 6); const q = new T.Mesh(new T.PlaneGeometry(150, 150), fxMat(2, '#fff8e6', 1)); st.put(q, def.len - 6, 0, 20); st.group.add(q);
  }
  if (!mega) for (let s = 80; s < def.len + (rush ? 0 : 1300); s += city ? 240 : 95) { // 入道雲
    if (HP.some(([h]) => Math.abs(s - h - 200) < 900)) continue; const e = sgn(), k = city ? rr(60, 90) : rr(55, 105), m = new T.Mesh(CLOUDS[Math.floor(R() * CLOUDS.length)], MAT); st.put(m, s, e * rr(210, 330), city ? rr(60, 110) : rr(20, 60), rr(0, 6)); m.scale.set(k, k * rr(.9, 1.25), k); st.group.add(m); st.anim.push({ s, m, range: 1500, far: 1 });
  }

  { // 地平の入道雲。カメラと一緒に動く
    const g = st.far = new T.Group(), n = mega ? 0 : city ? 5 : 9; for (let i = 0; i < n; i++) { const A = (i / (n - 1) - .5) * 3 + rr(-.1, .1), k = (cove ? 250 : 170) * rr(.7, 1.1) * (cove && i % 3 === 0 ? 1.35 : 1), m = new T.Mesh(CLOUDS[i % CLOUDS.length], MAT); m.position.set(Math.sin(A) * 780, city ? -10 : -30, -Math.cos(A) * 780); m.rotation.y = -A; m.scale.set(k, k, k * .5); m.frustumCulled = false; g.add(m); }
    st.group.add(g);
  }

  /* ---- 障害物と任務の配置 ---- */
  const ring = (s, X, Y, big) => {
    const g = new T.Group(); const t = new T.Mesh(new T.TorusGeometry(6, .75, 10, 60), fxMat(1, '#bfe6ea', .95)); g.add(t); const u = new T.Mesh(new T.TorusGeometry(6, .13, 5, 60).toNonIndexed(), MAT); const b = new Builder(); b.geo(u.geometry, new T.Matrix4(), '#f0a07f', 6); u.geometry = b.geometry(); g.add(u); return g;
  };
  const item = (type, s, X, Y) => {
    X = clamp(X, -LIMX + 2, LIMX - 2); Y = clamp(Y, YMIN + 1.5, YMAX - 2); let m;
    if (type === 'letter') { const b = new Builder(); b.box(mtx(0, 0, 0), 3.4, 2.3, .22, '#fdf4df'); for (const e of [-1, 1]) b.tube([V3(e * 1.65, 1.1, .16), V3(0, -.15, .16)], .06, '#7a9a9d', 0, 3); b.geo(G.cyl, mtx(0, -.1, .15, Math.PI / 2, 0, 0, .36, .15, .36), '#e2705c', 6); b.geo(G.tor, mtx(0, 0, 0, 0, 0, 0, 3, 3, 3), '#ee8b6f', 6); m = b.mesh(); }
    if (type === 'ring') m = ring();
    if (type === 'wind') { m = new T.Group(); const b = new Builder(); b.geo(G.sph, mtx(0, 0, 0, 0, 0, 0, .75, .75, .75), '#fdfbe9', 6); m.add(b.mesh()); const q = new T.Mesh(new T.PlaneGeometry(4.6, 4.6), fxMat(2, city ? '#fff3cf' : '#e9fbf0', 1)); m.add(q); }
    if (type === 'beacon') {
      m = new T.Group(); const b = new Builder(); b.box(mtx(0, -2.1, 0), 3, .6, 3, '#9aa7a0', 2); b.box(mtx(0, 0, 0), 2, 3.4, 2, '#5e7f86'); b.geo(G.cone, mtx(0, 2.5, 0, 0, Math.PI / 4, 0, 2.6, 1.6, 2.6), '#8b9b97', 2); b.geo(G.cone, mtx(0, -5.4, 0, 0, 0, 0, 1.2, 6.4, 1.2), '#9aa7a0', 2); b.geo(ROCK[0], mtx(0, -9, 0, 0, 0, 0, 3, 2.2, 3), '#a3aaa0', 2); m.add(b.mesh());
      const f = new Builder().box(mtx(0, 0, 0), 2.15, 2.5, 2.15, '#ffd9a0', 6).mesh(); f.visible = false; m.add(f); const q = new T.Mesh(new T.PlaneGeometry(15, 15), fxMat(2, '#ffc98a', .9)); q.visible = false; m.add(q); m.userData = { f, q };
    }
    st.put(m, s, X, Y); st.group.add(m); st.items.push({ type, s, x: X, y: Y, m, got: false });
  };
  let i = 0, last = null, letters = 0; const start = rush ? 520 : 420, end = mega ? TS - 120 : def.len - (rush ? 200 : def.open || 260);
  st.ways.push({ s: 0, x: 0, y: 12 }, { s: 250, x: 0, y: 12 }); if (rush) st.ways.push({ s: LA, x: 0, y: 12 });
  if (def.item !== 'beacon' && !mega && !gorge && !rush) item(def.item, 260, 0, 12);
  for (let s = start; s < end; i++) {
    const hp = HP.find(([h]) => s + 215 > h && s < h + HL); /* ヘアピンには物を置かない。内側が近道 */
    if (hp) { const [h, d] = hp; st.ways.push({ s: Math.max(h - 40, s + 1), x: 0, y: 13 }, { s: h + 70, x: d * 11, y: 13 }, { s: h + HL - 60, x: d * 11, y: 13 }, { s: h + HL + 30, x: 0, y: 13 });
      for (let q = 20; q < HL + 20; q += 34) { const X = -d * 20.4; boxAt(h + q, X, 9.5, 8.4, 6.4, .5, '#4a3f63'); boxAt(h + q - .1, X, 9.5, 7.6, 5.6, .5, '#ffcf5e', 6); arrow(h + q, X + d * 1.1, 9.5, .6, d > 0 ? 0 : Math.PI, '#5a2f4a'); boxAt(h + q, X, 3.4, .5, 7, .5, '#5b566c'); }
      s = h + HL + 70; continue; }
    const k = def.order[i < def.order.length ? i : Math.floor(R() * def.order.length)], w = F[k](s);
    if (last && w.bank && last.bank) { }
    const pad = w.pad || 0; if (w.pts) w.pts.forEach((q, n) => st.ways.push({ s: s + q[0] - 6, x: q[1], y: q[2], k: n ? undefined : k }, { s: s + q[0] + 6, x: q[1], y: q[2] })); else st.ways.push({ s: s - 7, x: w.x, y: w.y, bank: w.bank, k }); st.ways.push({ s: s + 12 + pad, x: w.x, y: w.y, bank: w.bank });
    const gap = def.gap + s / def.len * (mega ? 24 : -14) + pad + (k === 'shutter' ? 75 : 0), mid = s + 12 + pad + (gap - 19 - pad) * .5;
    if (mega) { if ([1, 5, 9, 13, 16, 20].includes(i)) { letters++; item('letter', s + 26 + pad, w.x, w.y); } else if (i % 2) item('wind', s + 30 + pad, w.x, w.y); }
    else if (gorge || rush) { if (i % 3 === 2) item('wind', s + 30 + pad, w.x, w.y); }
    else if (def.item === 'beacon') { if (i % 3 !== 2) item('beacon', s + 62 + pad, w.x + (w.x > 0 ? -1 : 1) * rr(3, 6), w.y + rr(-2, 3)); else item('wind', mid, w.x * .6, w.y); }
    else if (i % 5 !== 4 && i % 2 === 0 || i % 5 === 1) item(def.item, s + 24 + pad, w.x, w.y);
    else { item('wind', s + 30 + pad, w.x, w.y); }
    s += gap; last = w;
  }
  if (mega) for (const [k, s] of [['pipes', TS + 270], ['slit', TS + 470], ['pipes', TS + 680]]) { const w = F[k](s); st.ways.push({ s: s - 7, x: w.x, y: w.y, bank: w.bank, k }, { s: s + 12, x: w.x, y: w.y, bank: w.bank }); item('wind', s + 60, w.x, w.y); }
  if (rush) st.ways.push({ s: def.len, x: 0, y: 12 }); else st.ways.push({ s: def.len - 60, x: 0, y: 14 }, { s: def.len + 1300, x: 0, y: 22 });
  st.total = gorge || rush ? def.need : st.items.filter(o => o.type === def.item).length;
  st.checks = [0, Math.round(def.len * .34), Math.round(def.len * .67)].map(s => { let c = s; if (s) { const L = st.obs.map(q => q.s).sort((a, b) => a - b), n = L.findIndex((v, j) => v > s && v - (L[j - 1] || 0) > 90), o = n < 0 ? null : { s: L[n] }; c = o ? o.s - 95 : s; } return c; });

  if (mega) for (let i = 0; i < 9; i++) F.gate(def.len - 396 + i * 37, 0, 14, Math.max(8.5, 12 - i * .5), i % 2 === 1, 290, i > 0); // 出口の隧道。最後の追いこみ

  /* ---- ゴール ---- */
  if (!mega && !rush) { const s = def.len; for (const e of [-1, 1]) { boxAt(s, e * 17, 15, 3, 34, 3, '#f7ead0'); for (let j = 0; j < 5; j++) boxAt(s, e * 17, 3 + j * 6.4, 3.1, 3, 3.1, '#e2705c'); }
    boxAt(s, 0, 32, 40, 6, 2, '#f7ead0', 4, ATLAS.h[6]); boxAt(s, 0, 35.4, 42, .8, 3, '#e2705c'); boxAt(s, 0, 28.6, 42, .8, 3, '#e2705c'); }

  st.obs.sort((p, q) => p.s - q.s); st.items.sort((p, q) => p.s - q.s); Folk.street(st);
  for (const k in bl) { if (!bl[k].p.length) continue; const m = bl[k].mesh(); st.group.add(m); st.chunks.push({ s: k * CH, m }); }

  st.way = s => { s = wr(s); const W = st.ways; let i = 1; while (i < W.length - 1 && W[i].s < s) i++; const p = W[i - 1], q = W[i], t = clamp((s - p.s) / (q.s - p.s), 0, 1), e = t * t * (3 - 2 * t); return { x: lerp(p.x, q.x, e), y: lerp(p.y, q.y, e), bank: (p.bank && s < p.s + 5 && p.s > s - 40) || (q.bank && q.s - s < 42), }; };
  if (LP) { // 通りすぎた物を、一周ぶん先へ置きなおす
    const all = [st.chunks, st.anim, st.obs, st.items]; for (const L of all) for (const o of L) { o.s0 = o.s; o.lap = 0; if (o.m && !o.f) o.p0 = o.m.position.clone(); } let last = 0; const by = (a, b) => a.s - b.s;
    const move = o => { o.lap++; o.s += LP; if (o.p0) o.m.position.copy(o.p0).addScaledVector(LD, o.lap); };
    st.recycle = s => {
      if (s < last - 200) { for (const L of all) for (const o of L) { o.lap = 0; o.s = o.s0; if (o.p0) o.m.position.copy(o.p0); } for (const o of st.obs) o.hit = o.min = o.told = 0; for (const o of st.items) o.got = false; st.obs.sort(by); st.items.sort(by); } last = s;
      for (const c of st.chunks) while (c.s0 >= LA && c.s + CH < s - 120) move(c); for (const o of st.anim) while (o.s0 >= LA && o.s < s - 330) move(o);
      let a = 0; for (const o of st.obs) while (o.s + o.d < s - 60) { move(o); o.hit = o.min = o.told = 0; a = 1; } if (a) st.obs.sort(by); a = 0; for (const o of st.items) while (o.s < s - 60) { move(o); o.got = false; a = 1; } if (a) st.items.sort(by);
    };
    st.loop = LP; st.nextCheck = s => { for (let n = 0; ; n++) for (const c of st.checks) if (c && c + n * LP > s + 1) return c + n * LP; };
  }
  st.update = (s, t) => {
    if (LP) st.recycle(s);
    for (const c of st.chunks) c.m.visible = c.s + CH > s - 60 && c.s < s + 1050;
    for (const o of st.anim) { const ds = o.s - s, v = ds > -90 && ds < o.range; o.m.visible = o.far ? ds > -300 && ds < o.range : v; if (v && o.f) { st.off = (o.lap || 0) * LP; o.f(ds, t); st.off = 0; } }
    if (st.traffic) for (const o of st.traffic) { const S = s + ((o.s0 + o.v * t - s + 120) % 1050 + 1050) % 1050 - 120; o.m.visible = S > 12; if (o.m.visible) st.put(o.m, S, o.X, o.Y, o.v < 0 ? Math.PI : 0); }
    for (const o of st.items) { const ds = o.s - s; o.m.visible = ds > -40 && ds < 800 && (!o.got || o.type === 'beacon'); if (o.m.visible) { if (o.type === 'letter') { o.m.rotation.y = -st.yaw(o.s) + Math.sin(t * 2 + o.s) * .5; } if (o.type === 'ring') o.m.rotation.z = t * .5; } }
  };
  if (gorge) { st.chase = makeChase(st); st.heist = def.len - def.heist; } if (rush) st.pod = makeChase(st);
  st.dispose = () => st.group.traverse(m => { if (m.geometry && !CLOUDS.includes(m.geometry) && m.geometry !== MANTA) m.geometry.dispose(); if (m.material && m.material !== MAT && m.material !== MAT2 && m.material !== SHAFT) m.material.dispose(); });
  return st;
}
let MANTA = null, SHAFT = null; const CLOUDS = [];
