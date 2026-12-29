/* 第2幕「十龍の谷間」: 逃げる子を追いかけて、横に並んで助ける。
   子どもは安全な道すじを飛ぶので、うしろについていけば道案内になる。
   状態: run=前を逃げる(だんだん追いつく) pace=となりを飛ぶ flee=引きはなす(少し先でまた会える) */
STAGES.push({
  id: 'gorge', name: '十龍の谷間', sub: '', len: 7500, open: 1150, heist: 1000, gap: 150, speed: 84, amp: .55, seed: 47, need: 3, item: 'kid', chase: [0, 1, 2],
  mission: '谷間を逃げる3人に並んで、助け出せ', unit: '人',
  order: ['laundry', 'bridge', 'boards', 'hole', 'bridge', 'steps', 'slit', 'laundry', 'boards', 'eave', 'hole', 'wiresCross', 'steps', 'train', 'boards', 'slit', 'bridge', 'hole', 'eave', 'laundry', 'steps', 'boards', 'hole', 'slit', 'wiresCross', 'bridge', 'steps', 'eave', 'boards', 'hole', 'laundry', 'steps', 'slit', 'boards'],
  pal: { uSkyLow: '#f8d9cc', uSkyMid: '#c3b4dc', uSkyHi: '#8290c8', uFog: '#b9b6d6', uShade: '#8b8fc0', uWin: '#ffe2a8', ink: '#26304c', sun: [.35, .8, .45], moon: 1, fogD: .0026, tint: '#f6e9f6', night: .4 }
});
Object.assign(TIPS, { bridge: '渡り廊下だ。上か下を選べ', boards: '看板が左右からせり出す。ぬって飛べ', laundry: '洗濯物の列。上か下へよけろ', hole: '建物の穴を通り抜けろ', eave: '天井が低い。水面すれすれへ', steps: '低い屋根を越えたら、すぐ下へ' });

const RAYS = false; /* マンタは一旦しまっている。true にすると第2幕・第3幕にもどる(島のマンタは別) */
function makeChase(st) {
  const START = [600, 2300, 4000], SIDE = [[12.5, 1.5, 3], [-12.5, 1.5, 3], [15, 7, 13]], C = { cur: null, n: 0 };
  C.kids = (st.def.chase || [0, 1, 2, 3, 4, 5]).map((i, j) => {
    const k = { i, j, ...KIDS[i], got: 0, s: 0, x: 0, y: 0, mode: 'off', t: 0, g: 0, r: { q: 0 } }; k.m = new T.Group(); const body = new T.Group(); body.rotation.x = -.85; body.scale.setScalar(1.5);
    k.fl = new T.Mesh(FLAME ||= flameGeo(), MAT); body.add(new T.Mesh(kidGeo(i, true), MAT), k.fl); const gl = new T.Mesh(new T.PlaneGeometry(26, 26), fxMat(2, '#fff0c8', .6)); k.m.add(body, gl);
    const b = new Builder(); b.geo(new T.TorusGeometry(1, .035, 6, 44), new T.Matrix4(), KIDS[i].c, 6); k.ring = b.mesh(); k.m.add(k.ring); k.ray = new T.Mesh(MANTA ||= mantaGeo(), MAT2); k.ray.scale.setScalar(.8); k.ray.frustumCulled = false; k.tr = new Trail(44, .45, '#fffaf0', .8); st.group.add(k.m, k.ray, k.tr.mesh); return k;
  });
  C.reset = all => { C.cur = null; for (const k of C.kids) { if (all) k.got = 0; k.mode = 'off'; k.g = 0; k.m.visible = k.tr.mesh.visible = false; k.ray.visible = RAYS && !!k.got; k.r = { q: 0 }; } if (all) C.n = 0; };
  const _p = V3(0, 0, 0), _u = V3(0, 1, 0);
  /* マンタ: 建物にさえぎられるときは、上を越えてもどってくる */
  const ray = (k, dt, t, s, X, Y, roll) => { if (!RAYS) { k.ray.visible = false; return; }
    X = clamp(X, -18.5, 18.5); let block = false; for (const o of st.obs) { const d = o.s - s; if (d > 62) break; if (d > -9 - o.d && o.sdf(X, Y) < 5.5) { block = true; break; } }
    const r = k.r; r.q = clamp(r.q + (block ? 2.6 : -1.5) * dt, 0, 1); const e = r.q * r.q * (3 - 2 * r.q); if (r.s === undefined) Object.assign(r, { s, x: X, y: Y }); const f = 1 - Math.exp(-dt * 5); r.s = s; const x0 = r.x; r.x += (X - r.x) * f; r.y += (Y + Math.sin(t * 1.3 + k.j * 2) * .7 - r.y) * f;
    st.put(k.ray, r.s, r.x, lerp(r.y, 46 + k.j * 2.5, e), 0, (block ? .5 : -.35) * Math.sin(r.q * Math.PI), clamp((x0 - r.x) / Math.max(dt, .001) * .03, -.6, .6) + (roll || 0)); k.ray.visible = true;
  };
  /* base = 加速していないときの速さ。戻り値は助けた子 */
  C.step = (dt, p, t, base, cb) => {
    let done = null;
    if (!C.cur) { const k = C.kids.find(q => !q.got); if (k && p.s > START[k.j] && p.s < st.len - 1650 && !C.pod) { C.cur = k; k.mode = 'run'; k.t = k.g = k.miss = 0; k.s = p.s + 230; k.r = { q: 0 }; k.tr.reset(); cb.spot(k); } }
    const k = C.cur; if (k) {
      const ds = k.s - p.s; k.t += dt; let v = base * (k.miss ? .5 : .64); if (k.mode === 'run' && ds < 5) { k.mode = 'pace'; k.t = 0; cb.pace(k); }
      if (k.mode === 'pace') { v = p.sp + (3.5 - ds) * 2.4; if (k.t > 5 && k.g < .2) { k.mode = 'flee'; k.miss = 1; k.t = 0; cb.flee(k); } } if (k.mode === 'flee') { v = p.sp + 80; if (ds > 150) { k.mode = 'run'; k.t = 0; } }
      k.s += v * dt; const w = st.way(k.s), w2 = st.way(k.s + 12); let room = 1; for (const o of st.obs) { const d = o.s - k.s; if (d > 34) break; if (d > -14 - o.d) room = Math.min(room, .12); } k.am = (k.am ?? 1) + (room - (k.am ?? 1)) * Math.min(1, dt * 4);
      const ox = k.x; k.x = w.x + Math.sin(t * 1.5 + k.j) * 3.2 * k.am; k.y = clamp(w.y + Math.sin(t * 1.1 + k.j * 2) * 1.6 * k.am, 4, 33); st.put(k.m, k.s, k.x, k.y, -(w2.x - w.x) * .03, 0, clamp((ox - k.x) / Math.max(dt, .001) * .02, -.6, .6) + (w.bank ? 1.3 : 0)); k.m.visible = k.tr.mesh.visible = k.s < st.len + 60; k.fl.scale.y = .8 + Math.random() * .5; st.pos(k.s - 3, k.x, k.y - 1.3, _p); k.tr.push(_p, _u);
      const e = Math.hypot(k.x - p.x, k.y - p.y), on = Math.abs(k.s - p.s) < 16 && e < 8; k.g = clamp(k.g + (on ? dt / .42 : -dt * .8), 0, 1); k.ring.scale.setScalar(lerp(7, 2.4, k.g) * (1 + (on ? 0 : Math.sin(t * 5) * .05))); k.ring.rotation.z = t;
      const near = smooth(70, 14, k.s - p.s), S = SIDE[C.n]; ray(k, dt, t, k.s - lerp(15, -1, near), k.x + S[0] * near, k.y + lerp(5, S[1], near), w.bank && near < .3 ? 1.2 : 0);
      if (k.g >= 1) { done = k; k.got = ++C.n; k.mode = 'off'; k.m.visible = k.tr.mesh.visible = false; C.cur = null; } else if (p.s > st.len - 1040) { k.mode = 'off'; k.m.visible = k.tr.mesh.visible = k.ray.visible = false; C.cur = null; }
    }
    for (const q of C.kids) if (q.got && q !== done) { const S = SIDE[(q.got - 1) % 3]; ray(q, dt, t, p.s + S[2], p.x * .75 + S[0], Math.min(34, p.y + S[1])); }
    return done;
  };
  C.pod = !st.def.chase; C.ride = L => { C.reset(true); for (const k of C.kids) { if (L.includes(k.i)) { k.got = ++C.n; k.ray.visible = RAYS; } } }; /* 助けた子のマンタだけを連れて飛ぶ */
  C.reset(true); return C;
}
