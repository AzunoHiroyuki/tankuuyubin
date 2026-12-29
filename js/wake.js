/* 第4幕「目覚めた巨大マンタ」: 黒いエースが伝説のパーツで、空の主を起こしてしまう。みんなが月だと思っていたのは、その目だった。
   島の地形は「迷子の島」と同じ。気球、灯台、街の真ん中、高速機、海上洞窟の五つの輪をくぐり、最後は主の背中の装置を動かして鎮める */
STAGES.push({
  id: 'wake', free: true, name: '目覚めた巨大マンタ', sub: '', len: Infinity, speed: 100, need: 6, item: 'core',
  mission: '六つの制御装置を起動して、主を鎮めろ!', unit: '基', pal: { ...STAGES[3].pal }
});

function makeWake(st, sparks, Pir) {
  const FULL = 90, BACK = .2, SC = 104, a = V3(0, 0, 0), b = V3(0, 0, 0), UP = V3(0, 1, 0), Z0 = V3(0, 0, 0), ease = u => u * u * (3 - 2 * u); /* FULL=のみこまれるまでの秒数。BACK=装置ひとつで押しもどす割合 */
  const root = new T.Group(); root.visible = false; st.group.add(root); const add = m => { m.frustumCulled = false; root.add(m); return m; };

  /* ---- 主(ぬし) ---- */
  const surf = (u, v, side) => { const q = Math.abs(u), lead = -3.2 + 3.6 * Math.pow(q, 1.5), trail = 2.8 - 2.6 * Math.pow(q, .7) + 1.1 * q * q; return V3(u * 7, side * (.95 * Math.pow(1 - q, 1.4) * Math.sin(Math.PI * Math.pow(v, .7)) + .02), lerp(trail, lead, v)); };
  const bodyG = () => {
    const B = new Builder();
    for (const side of [1, -1]) {
      const g = new T.PlaneGeometry(1, 1, 56, 14), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const q = surf(P.getX(i) * 2, P.getY(i) + .5, side); P.setXYZ(i, q.x, q.y, q.z); }
      if (side < 0) { const I = g.index.array; for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } } g.computeVertexNormals(); B.geo(g, mtx(0, 0, 0), side > 0 ? '#5a5f92' : '#c9c6de', 9);
    }
    B.tube([V3(0, 0, 2.4), V3(0, .1, 6), V3(0, .5, 11)], .2, '#5a5f92', 0, 6, .03); for (const x of [-1, 1]) B.tube([V3(x * .8, 0, -2.6), V3(x * 1.15, -.1, -3.8), V3(x * .85, -.35, -4.6)], .32, '#5a5f92', 0, 7, .1);
    B.geo(G.sph, mtx(0, -.36, -2.2, .14, 0, 0, .8, .14, .5), '#2b2547'); for (const x of [-1, 1]) for (let i = 0; i < 5; i++) B.box(mtx(x * (.62 + i * .05), -.8 + i * .07, -.9 + i * .42, 0, x * .3), .62, .06, .09, '#6a6690');
    return B.geometry();
  };
  const veinG = (c, c2) => { const B = new Builder(); for (const side of [1, -1]) { for (const e of [-1, 1]) for (const v of [.26, .46, .66, .84]) { const L = []; for (let i = 0; i <= 14; i++) { const q = surf(e * (.14 + i / 14 * .74), v + Math.sin(i * .6 + v * 9) * .03, side); q.y += side * .02; L.push(q); } B.tube(L, .045, c, 6, 4, .012); } for (let i = 0; i < 26; i++) { const q = surf((h3(i, 1, side) - .5) * 1.7, .2 + h3(i, 2, side) * .66, side), r = .05 + h3(i, 3, 1) * .09; B.geo(G.lowsph, mtx(q.x, q.y, q.z, 0, 0, 0, r, .03, r), c2, 6); } }
    return B.geometry(); };
  const gm = toonMat(T.DoubleSide); gm.vertexShader = gm.vertexShader.replace('if(aKind>8.5&&aKind<9.5)', '').replace('sin(uTime*2.6+m[3].x*.1-a*1.3)*a*a*2.6', 'sin(uTime*.62-a*1.3)*a*a*1.6'); gm.fragmentShader = gm.fragmentShader.replace('exp(-vD*uFogD)', 'exp(-vD*uFogD*.38)'); gm.uniforms.uTint = { value: C3('#fff') }; gm.uniforms.uSuck = { value: 0 };
  const giant = new T.Group(), eyes = [-1, 1].map(x => { const m = new T.Mesh(new T.PlaneGeometry(1.1, 1.1), fxMat(10, '#5d5a90', 1)); m.position.set(x * 1.06, 0, -3.35); m.renderOrder = 3; return m; }), veins = [veinG('#ff8f7a', '#ffd0a0'), veinG('#8ff0f0', '#e2fff6')].map(g => new T.Mesh(g, gm));
  for (const m of [new T.Mesh(bodyG(), gm), ...veins, ...eyes]) { m.frustumCulled = false; giant.add(m); } root.add(giant);

  /* ---- 吸いあげる渦 ---- */
  const vg = new T.CylinderGeometry(.62, 1, 1, 40, 1, true), vort = [add(new T.Mesh(vg, fxMat(9, '#e4d8ff', .75))), add(new T.Mesh(vg, fxMat(9, '#a99be0', .7)))];
  const ND = 170, dg = new Builder(); dg.box(mtx(0, 0, 0), 1, 1, 1, '#cfc4d4'); const deb = add(new T.InstancedMesh(dg.geometry(), MAT, ND)), M4 = new T.Matrix4(), QT = new T.Quaternion(), EU = new T.Euler(), DB = Array.from({ length: ND }, (_, i) => ({ u: h3(i, 5, 1), a: h3(i, 6, 1) * 6.283, r: .5 + h3(i, 7, 1) * .9, k: 1.6 + h3(i, 8, 1) * 6, v: .1 + h3(i, 9, 1) * .13 }));

  /* ---- 雷: 赤い柱が出た所に落ちる ---- */
  const warn = add(new T.Mesh(new T.CylinderGeometry(1, 1, 1, 26, 1, true), fxMat(8, '#e2705c', .5))), bolt = add((() => { const B = new Builder(); for (let k = 0; k < 2; k++) { const L = []; for (let i = 0; i <= 16; i++) L.push(V3(i % 16 ? (h3(i, k, 4) - .5) * 26 : 0, i / 16, i % 16 ? (h3(i, k, 7) - .5) * 26 : 0)); B.tube(L, k ? .8 : 2, k ? '#ffd6b0' : '#fffbe8', 6, 5); } return B.mesh(); })()); const RB = 13;

  /* ---- 制御装置 ---- */
  const baseG = () => { const B = new Builder(), S = '#a5a7bf', D = '#6f7596'; B.geo(new T.TorusGeometry(12, 1.15, 8, 36), mtx(0, 0, 0), S); for (let i = 0; i < 12; i++) { const q = i * Math.PI / 6; B.box(mtx(Math.cos(q) * 12.2, Math.sin(q) * 12.2, 0, 0, 0, q), 2.6, 2.4, 3.4, i % 3 ? S : D); } for (const q of [Math.PI / 4, Math.PI * .75, -Math.PI / 4, -Math.PI * .75]) B.box(mtx(Math.cos(q) * 14.4, Math.sin(q) * 14.4, 0, 0, 0, q), 3.6, 1.1, 5, D); B.box(mtx(0, 14.8, 0), 5, 2.4, 5, D); B.box(mtx(0, -14.4, 0), 6.5, 2, 6.5, D); return B.geometry(); };
  const litG = (c, c2) => { const B = new Builder(); for (let i = 0; i < 12; i++) { const q = i * Math.PI / 6; for (const z of [-1, 1]) B.box(mtx(Math.cos(q) * 12.2, Math.sin(q) * 12.2, z * 1.75, 0, 0, q), 1.5, .7, .2, c, 6); } B.geo(new T.OctahedronGeometry(1), mtx(0, 20, 0, 0, 0, 0, 2, 3.4, 2), c2, 6); return B.geometry(); };
  const innG = () => { const B = new Builder(); for (let i = 0; i < 3; i++) B.geo(new T.TorusGeometry(9.2, .34, 6, 14, 1.7), mtx(0, 0, 0, 0, 0, i * 2.0944), '#d9b45e'); for (let i = 0; i < 3; i++) { const q = i * 2.0944 + .85; B.box(mtx(Math.cos(q) * 9.2, Math.sin(q) * 9.2, 0, 0, 0, q), 1.3, 2.2, 1.3, '#f2cf7c'); } return B.geometry(); };
  const bg = baseG(), off = litG('#c9705f', '#e59a7c'), on = litG('#a5fff2', '#dffff8'), ig = innG(), pg = new T.PlaneGeometry(1, 1), lg = new T.CylinderGeometry(1, 1, 1, 8, 1, true); pg.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 0, 1, 1, 0, 1, 1], 2));
/* ---- 装置のある場所 ---- */
  const BAL = V3(-1130, 330, 1050), LH = V3(1300, 0, 0), CV = { x: -700, z: -1212, y: 16, ux: .866, uz: -.5, L: 125, ri: 27, ro: 72 }, cvYaw = Math.atan2(CV.ux, CV.uz), JR = 1080, JW = 165 / JR;
  const tower = (() => { // 灯台
    const B = new Builder(); for (let i = 0; i < 9; i++) { const q = i * .7; B.geo(ROCK[i % 4], mtx(Math.cos(q) * 17, -1, Math.sin(q) * 17, 0, q, 0, 13, 9 + h3(i, 1, 2) * 7, 13), '#a7a596', 2); }
    B.geo(G.cone, mtx(0, 62, 0, 0, 0, 0, 11, 124, 11), '#f7f4ea'); for (const y of [22, 58, 94]) { const r = 11 - y / 124 * 4.95; B.geo(G.cyl, mtx(0, y, 0, 0, 0, 0, r + .35, 14, r + .35), '#e2705c'); } B.geo(G.cyl, mtx(0, 125, 0, 0, 0, 0, 10, 2, 10), '#5b86c9'); B.geo(G.cyl, mtx(0, 130, 0, 0, 0, 0, 5, 9, 5), '#fff0c0', 6); B.geo(G.cyl, mtx(0, 135.5, 0, 0, 0, 0, 7.5, 2.4, 7.5), '#5b86c9');
    const g = new T.Group(); g.add(B.mesh()); g.position.copy(LH); return g; })(); root.add(tower);
  const rays = [0, 1].map(i => { const m = new T.Mesh(new T.PlaneGeometry(300, 26).translate(150, 0, 0), fxMat(0, '#fff0bd', .42)); m.geometry.attributes.uv.array.set([1, 1, 0, 1, 1, 0, 0, 0]); m.position.set(LH.x, 130, LH.z); return add(m); });
  { // 海上洞窟: 両はしが開いた岩のトンネル
    const B = new Builder(), L = CV.L, wrapG = (f, nu, nv) => { const g = new T.PlaneGeometry(1, 1, nu, nv), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const q = f(P.getX(i) + .5, P.getY(i) + .5); P.setXYZ(i, q[0], q[1], q[2]); } g.computeVertexNormals(); return g; };
    const out = (u, v) => { const a = -.35 + v * 3.84, z = (u * 2 - 1) * L, r = CV.ro * (1.02 + .36 * noise3(Math.cos(a) * 2.2 + 5, Math.sin(a) * 2.2, u * 7) - .16 * Math.pow(Math.abs(u * 2 - 1), 3)); return [Math.cos(a) * r * 1.08, CV.y + Math.sin(a) * r * .92, z]; }, inn = (u, v) => { const a = -.9 + v * 4.94, r = CV.ri + 1 + 5 * noise3(Math.cos(a) * 3, Math.sin(a) * 3 + 9, u * 16); return [Math.cos(a) * r, CV.y + Math.sin(a) * r, (u * 2 - 1) * L]; };
    B.geo(wrapG(out, 34, 26), mtx(0, 0, 0), '#aaa79c', 2); B.geo(wrapG(inn, 40, 24), mtx(0, 0, 0), '#77789a', 2); for (const e of [0, 1]) B.geo(wrapG((u, v) => { const a = out(e, v), b2 = inn(e, v), k = (e ? 1 : -1) * Math.sin(u * Math.PI) * 10 * (.6 + noise3(v * 14, u * 3, e)); return [lerp(b2[0], a[0], u), lerp(b2[1], a[1], u), a[2] + k]; }, 6, 26), mtx(0, 0, 0), '#b3ae9b', 2);
    for (let i = 0; i < 34; i++) { const u = h3(i, 2, 3), a = .15 + h3(i, 4, 3) * 2.84, r = CV.ri + 2.5, z = (u * 2 - 1) * L * .95; B.geo(G.cone, mtx(Math.cos(a) * r, CV.y + Math.sin(a) * r, z, 0, 0, a + Math.PI / 2, 1.1, 5 + h3(i, 5, 1) * 4, 1.1), ['#a5fff2', '#c9b8ff', '#ffd9a0'][i % 3], 6); }
    for (let i = 0; i < 12; i++) { const q = i * .55, r = 88 + h3(i, 8, 1) * 24; if (Math.abs(Math.cos(q)) < .45) continue; B.geo(ROCK[i % 4], mtx(Math.cos(q) * r, 0, Math.sin(q) * r * 1.3, 0, q, 0, 14, 8 + h3(i, 9, 1) * 16, 14), '#a7a596', 2); }
    const m = B.mesh(MAT2); m.position.set(CV.x, 0, CV.z); m.rotation.y = cvYaw; root.add(m); }
  const balloon = (() => { const B = new Builder(), C = ['#e2705c', '#f7ead0']; for (let i = 0; i < 12; i++) B.geo(new T.SphereGeometry(40, 4, 18, i * Math.PI / 6, Math.PI / 6), mtx(0, 72, 0, 0, 0, 0, 1, 1.12, 1), C[i % 2]); B.geo(G.cyl, mtx(0, 29, 0, 0, 0, 0, 9, 5, 9), '#d9b45e'); for (const [x, z] of [[-7, 0], [7, 0], [0, 6], [0, -6]]) B.tube([V3(x, 29, z), V3(x * 1.6, 21, z * .3)], .35, '#5b4c69', 0, 4); return B.mesh(); })();
  const jet = (() => { // 高速機。輪をうしろに引いて飛ぶ
    const B = new Builder(), A = '#eef0f6', D = '#5a6f9c', O = '#ff9d47'; B.geo(new T.LatheGeometry([[0, -13], [.5, -11], [1.6, -5], [2, 2], [1.7, 8], [1.2, 9.5], [0, 9.5]].map(q => new T.Vector2(q[0], q[1])), 12), mtx(0, 0, 0, Math.PI / 2), A); B.geo(G.sph, mtx(0, 1.5, -4, 0, 0, 0, 1, 1, 2.8), '#35525a');
    for (const e of [-1, 1]) { B.box(mtx(e * 5.6, 0, 3.4, 0, -e * .55), 10, .35, 4.2, A); B.box(mtx(e * 9.6, .1, 6.2, 0, -e * .55), 2, .45, 4, O); B.box(mtx(e * 2, 3, 8, -.35, 0, -e * .3), .3, 4.6, 2.8, D); B.geo(G.cyl, mtx(e * 2.6, -.6, 6, Math.PI / 2, 0, 0, 1.1, 6, 1.1), D); B.geo(G.cone, mtx(e * 2.6, -.6, 12, Math.PI / 2, 0, 0, .9, 6, .9), '#9fe8ff', 6); }
    B.tube([V3(0, 0, 9.5), V3(0, -1, 26), V3(0, 0, 40)], .22, '#5b4c69', 0, 4); const m = B.mesh(); m.position.z = -56; m.scale.setScalar(1.45); return m; })();
  const DV = [['気球', BAL.x, BAL.y, BAL.z, 0, 1.6, 27, 3, 60, 440], ['灯台', LH.x, 163, LH.z, 0, 1.6, 27, 4, 70, 250], ['街の真ん中', 0, 45, 250, 0, 1.2, 20, 5, 90, 330], ['高速機', JR, 420, 0, 0, 1.25, 24, 0, 24, 440], ['海上洞窟', CV.x, CV.y + 3, CV.z, cvYaw, 1, 18, 1, 60, 200], ['主の背中', 0, 900, 0, 0, 2.2, 38, 2, 50, 700]];
  const devs = DV.map(([n, x, y, z, yaw, sc, rad, kid, amp, ck], i) => {
    const g = new T.Group(), r = new T.Group(), D = { i, n, lb: (i + 1) + ' ' + n, c: '#ffcf5e', x, y, z, yaw, sc, rad, ck, amp, kid: st.kids[kid], got: false, lock: i === 5, t: 0, spin: 0, g }; g.position.set(x, y, z); g.rotation.y = yaw; r.scale.setScalar(sc);
    D.off = new T.Mesh(off, MAT); D.on = new T.Mesh(on, MAT); D.inn = new T.Mesh(ig, MAT); D.gl = new T.Mesh(new T.PlaneGeometry(44, 44), fxMat(2, '#ffcf5e', .4)); r.add(new T.Mesh(bg, MAT), D.off, D.on, D.inn, D.gl); g.add(r); if (i === 0) g.add(balloon); if (i === 3) g.add(jet); root.add(g); g.traverse(m => m.frustumCulled = false);
    D.beam = add(new T.Mesh(pg, fxMat(0, '#ffcf5e', .85))); D.beam.scale.set(16, 440, 1); D.link = add(new T.Mesh(lg, fxMat(8, '#a5fff2', .75))); return D;
  });
  const jetTr = [-1, 1].map(() => { const t = new Trail(40, .7, '#bfeeff', .9); root.add(t.mesh); return t; });
  /* この幕だけの当たり判定。島の判定に重ねる */
  const hit0 = st.hit, top0 = st.top, cvL = (x, z) => { const dx = x - CV.x, dz = z - CV.z; return [dx * CV.uz - dz * CV.ux, dx * CV.ux + dz * CV.uz]; };
  const hitW = (x, y, z) => { let m = hit0(x, y, z); if (Math.abs(x - LH.x) < 40 && Math.abs(z - LH.z) < 40) m = Math.min(m, Math.max(Math.hypot(x - LH.x, z - LH.z) - (11 - clamp(y, 0, 124) / 25), y - 137)); const b = devs[0]; m = Math.min(m, Math.hypot(x - b.x, y - b.y - 72, z - b.z) - 41);
    const [u, v] = cvL(x, z); if (Math.abs(v) < CV.L + 20 && Math.abs(u) < 100) { const r = Math.hypot(u, y - CV.y); m = Math.min(m, Math.max(CV.ri - r, r - CV.ro, Math.abs(v) - CV.L)); } return m; };
  const topW = (x, z) => { let h = top0(x, z); if (Math.hypot(x - LH.x, z - LH.z) < 30) h = Math.max(h, 190); const [u, v] = cvL(x, z); if (Math.abs(v) < CV.L + 30 && Math.abs(u) < 95) h = Math.max(h, 105); return h; };
  const KEEP = st.kids.map(k => ({ bx: k.bx, by: k.by, bz: k.bz, dir: k.dir, amp: k.amp, lat: k.lat }));
  const seat = (d, first) => { const k = d.kid; k.bx = d.x; k.by = d.y; k.bz = d.z; k.dir = [Math.sin(d.yaw), Math.cos(d.yaw)]; k.amp = d.amp; k.lat = 4; if (first) { k.rp.set(d.x, d.y, d.z + 30); k.tr.reset(); } };

  /* ---- 黒いエース ---- */
  const TALL = 1250; const ace = Pir.body(true), part = partG(); ace.scale.setScalar(1.5); part.position.set(0, -2.3, .2); part.scale.setScalar(.9); ace.add(part); root.add(ace);

  const W = { devs, ceil: TALL, g: 0, got: 0, calm: 0, done: false, pos: V3(0, 620, 0), yaw: 0, pit: 0, roll: 0, ang: Math.PI * .9, sc: SC, shot: -1, t: 0, mk: 6, vx: 0, vz: 0, vr: 0, moon: 1, bt: 5, bs: 0, bx: 0, bz: 0, said: 0, FULL };
  const E = V3(-190, 150, 1640), CAM1 = V3(-190, 96, 1900), CAMF = V3(HARB.x - 62, 17, HARB.z + 105), md = V3(0, 0, 0);
  /* 空の月と同じ向き、同じ大きさに、片方の目を重ねる。D=目までの距離 */
  const onMoon = (from, D) => { md.set(-.16, .40 - .05 * U.uNight.value, -1).normalize(); W.sc = D * .0545 * (1 + .42 * U.uNight.value) / .55; W.yaw = Math.PI - .16; W.pit = -.12; W.roll = .06; giant.rotation.set(W.pit, -W.yaw, W.roll, 'YXZ'); W.pos.copy(from).addScaledVector(md, D).sub(a.copy(eyes[1].position).multiplyScalar(W.sc).applyEuler(giant.rotation)); };
  const lids = L => { let v = L[0][1]; for (let i = 1; i < L.length; i++) v = lerp(v, L[i][1], smooth(L[i - 1][0], L[i][0], W.lt)); return v; };
  W.show = v => { root.visible = v; W.shot = -1; st.hit = v ? hitW : hit0; st.top = v ? topW : top0; if (v) devs.forEach(d => seat(d, true)); else st.kids.forEach((k, i) => { Object.assign(k, KEEP[i]); k.rp.set(k.bx, k.by, k.bz + 40); k.tr.reset(); k.ray.visible = true; }); };
  W.reset = () => { Object.assign(W, { g: 0, got: 0, calm: 0, done: false, ang: Math.PI * .9, sc: SC, shot: -1, t: 0, mk: 6, vr: 0, bt: 7, bs: 0, said: 0, pit: 0, roll: 0 }); devs.forEach(d => { d.got = false; d.t = 0; d.lock = d.i === 5; }); part.visible = true; W.ja = .9; jetTr.forEach(t => t.reset()); W.pos.set(-700, 860, 100); };
  W.retry = () => { W.g = Math.min(W.g, .5); W.bt = 6; W.bs = 0; W.said = 0; };
  W.cut = n => { W.shot = n; W.t = 0; };
  W.light = d => { d.got = true; d.t = 0; W.got++; if (W.got === 5) devs[5].lock = false; W.g = Math.max(0, W.g - BACK); W.bs = 0; W.bt = Math.max(W.bt, 4); };

  /* 渦の足もと。主の口の真下を、少し遅れてついてくる */
  const mouth = out => out.set(0, -.42, -2.2).applyMatrix4(giant.matrixWorld);
  W.mouth = mouth; W.near = p => Math.hypot(p.px - W.vx, p.pz - W.vz);

  /* 毎フレーム。戻り値: 'bolt' 雷が当たった / 'vort' 渦に入った / 'over' 世界がのみこまれた */
  W.step = (dt, t, p, playing, orbit, leave, cb) => {
    let res = null; W.t += dt; W.calm = clamp(W.calm + (W.done ? dt * .4 : 0), 0, 1); const cut = W.shot >= 0;
    if (playing && !W.done) { W.g += dt / FULL; if (W.g >= 1) { W.g = 1; res = 'over'; } const s = W.g > .8 ? 2 : W.g > .5 ? 1 : 0; if (s > W.said) cb.warn(s); W.said = s; }

    /* 主の動き */
    let X, Y, Z, yaw, pit = 0, roll = .12, sc = SC;
    const sky = orbit || W.shot === 1, lu = orbit ? (leave === null ? 0 : Math.max(0, t - leave)) : W.t; W.lt = lu; let e0 = 1, e1 = 1; W.moon = 0;
    if (orbit) { onMoon(CAMF, lerp(1150, 4700, smooth(1, 8.8, lu))); U.uLid.value = lids([[0, .5], [2, .5], [2.3, 0], [2.8, .5], [6, .42], [8.2, 0]]); e0 = 1 - smooth(5, 7.5, lu); e1 = 1 - smooth(8.8, 9.6, lu); W.moon = smooth(8.6, 9.6, lu); } /* 目をとじて、また月にもどる */
    else if (W.shot === 0) { X = E.x; Y = 4000; Z = -4000; yaw = Math.PI; W.moon = 1; e0 = e1 = 0; }
    else if (W.shot === 1) { onMoon(CAM1, lerp(3600, 1000, smooth(4.2, 8.5, W.t))); U.uLid.value = lids([[0, 0], [1.5, 0], [2.3, 1], [3.3, 1], [3.45, 0], [3.7, 1]]); e1 = smooth(.95, 1.25, W.t); e0 = smooth(4.8, 5.6, W.t); W.moon = W.t < 1.25 ? 1 : 0; }
    else if (W.shot === 2) { X = 60; Y = 640; Z = -900 + W.t * 120; yaw = Math.PI - .06; roll = .05; pit = -.06; }
    else if (W.shot === 3) { X = p.px - Math.sin(p.yaw) * 1350; Z = p.pz + Math.cos(p.yaw) * 1350; Y = 640; yaw = p.yaw + .5; }
    else if (W.shot === 5) { X = p.px + Math.sin(p.yaw + .5) * 1250; Z = p.pz - Math.cos(p.yaw + .5) * 1250; Y = p.y + 330; yaw = p.yaw + Math.PI + .35; pit = -.1; }
    else if (W.shot === 6) { X = -40; Y = 610 - smooth(0, 6, W.t) * 90; Z = 230 + W.t * 14; yaw = Math.PI - .05; roll = Math.sin(W.t * .9) * .05; pit = -.04; }
    else { W.ang += dt * .046 * (1 - W.got * .11) * (1 - W.calm * .5); X = -40 + Math.cos(W.ang) * 790; Z = 60 + Math.sin(W.ang) * 790; yaw = Math.atan2(-Math.sin(W.ang), -Math.cos(W.ang)); Y = lerp(880, 730, W.g) - (W.got > 4 ? 60 : 0); if (W.got > 4) roll = .03; }
    if (!sky) U.uLid.value = (W.shot !== 6 && Math.sin(t * .83) > .985 ? .1 : 1) * lerp(1, .55, W.calm); U.uCalm.value = W.calm; if (sky) { X = W.pos.x; Y = W.pos.y; Z = W.pos.z; yaw = W.yaw; pit = W.pit; roll = W.roll; } const k = cut || !isFinite(W.pos.x) ? 1 : 1 - Math.exp(-dt * .9); W.pos.x += (X - W.pos.x) * k; W.pos.y += (Y - W.pos.y) * k; W.pos.z += (Z - W.pos.z) * k; W.yaw += Math.atan2(Math.sin(yaw - W.yaw), Math.cos(yaw - W.yaw)) * k; W.pit += (pit - W.pit) * k; W.roll += (roll - W.roll) * k; if (!sky) W.sc = sc; giant.visible = W.shot !== 0 && !(orbit && lu > 9.6);
    giant.position.copy(W.pos); giant.rotation.set(W.pit, -W.yaw, W.roll, 'YXZ'); giant.scale.setScalar(W.sc); giant.updateMatrixWorld(); const red = W.calm < .5; veins[0].visible = red; veins[1].visible = !red; eyes.forEach((m, i) => { m.material.depthTest = !sky && W.shot !== 3 && W.shot !== 6; m.material.uniforms.uA.value = sky ? (i ? e1 : e0) : 1; m.material.uniforms.uCol.value.set('#5d5a90').lerp(U.uSkyMid.value, orbit ? .8 : sky ? .45 : .1); });
    gm.uniforms.uTint.value.copy(U.uTint.value).lerp(_w1, .45);

    /* 渦と、吸いあげられる物 */
    mouth(a); const active = !W.done && !orbit && (W.shot === 2 || W.shot === 3 || W.shot === 6 || W.shot < 0); W.vr += ((active ? 1 : 0) - W.vr) * Math.min(1, dt * 1.2); const kv = cut ? 1 : Math.min(1, dt * 1.2); W.vx += (a.x - W.vx) * kv; W.vz += (a.z - W.vz) * kv; const gy = st.H(W.vx, W.vz), hh = Math.max(20, a.y - gy), R = lerp(74, 112, W.g);
    vort.forEach((m, i) => { m.visible = W.vr > .02; m.position.set((a.x + W.vx) / 2, gy + hh / 2, (a.z + W.vz) / 2); m.scale.set(R * (i ? .66 : 1), hh, R * (i ? .66 : 1)); m.material.uniforms.uA.value = (i ? .8 : .62) * W.vr; });
    deb.visible = W.vr > .02; if (deb.visible) { DB.forEach((d, i) => { d.u += d.v * dt; if (d.u > 1) d.u -= 1; const r = R * d.r * lerp(1.5, .5, d.u), q = d.a + t * 1.1 + d.u * 5; EU.set(t * d.v * 9, d.a + t, i); M4.compose(b.set(lerp(W.vx, a.x, d.u) + Math.cos(q) * r, gy + hh * d.u, lerp(W.vz, a.z, d.u) + Math.sin(q) * r), QT.setFromEuler(EU), _s1.set(d.k * 1.6, d.k * 1.1, d.k * 1.9).multiplyScalar(W.vr * Math.min(1, (1 - d.u) * 6))); deb.setMatrixAt(i, M4); }); deb.instanceMatrix.needsUpdate = true; }
    if (playing && active) { const d = W.near(p); if (d < R * 2.1 && p.y < a.y - 30) { p.y += (1 - d / (R * 2.1)) * 34 * dt; const q = 20 * dt / Math.max(d, 1); p.px += (W.vx - p.px) * q; p.pz += (W.vz - p.pz) * q; cb.pull(); if (d < R * .72 && p.inv <= 0) res = res || 'vort'; } }

    /* 雷 */
    if (playing && !W.done) {
      let nd = 1e9; for (const d of devs) if (!d.got) nd = Math.min(nd, Math.hypot(d.x - p.px, d.z - p.pz));
      if (!W.bs && (W.bt -= dt) <= 0) { if (nd < 420 || p.y > W.pos.y - 160) W.bt = .6; else { W.bs = 1; W.bt = 1.5; const l = p.sp * 1.5 * Math.cos(p.pitch), o = (Math.random() - .5) * 14; W.bx = p.px + Math.sin(p.yaw) * l + Math.cos(p.yaw) * o; W.bz = p.pz - Math.cos(p.yaw) * l + Math.sin(p.yaw) * o; cb.mark(); } }
      else if (W.bs === 1 && (W.bt -= dt) <= 0) { W.bs = 2; W.bt = .34; cb.strike(Math.hypot(W.bx - p.px, W.bz - p.pz)); const g = st.H(W.bx, W.bz); sparks.burst(a.set(W.bx, g + 3, W.bz), '#ffe9c0', 22, 34, 2, Z0); if (Math.hypot(W.bx - p.px, W.bz - p.pz) < RB && p.inv <= 0) res = res || 'bolt'; }
      else if (W.bs === 2 && (W.bt -= dt) <= 0) { W.bs = 0; W.bt = lerp(7.5, 4.8, W.g); }
    } else W.bs = 0;
    { const g = W.bs ? st.H(W.bx, W.bz) : 0, h = Math.max(50, W.pos.y - g - 20); warn.visible = W.bs === 1; bolt.visible = W.bs === 2 && Math.hypot(W.bx - p.px, W.bz - p.pz) > 22; if (W.bs === 1) { warn.position.set(W.bx, g + h / 2, W.bz); warn.scale.set(RB, h, RB); warn.material.uniforms.uA.value = .3 + .22 * clamp(1 - W.bt / 1.5, 0, 1); } if (W.bs === 2) { bolt.position.set(W.bx, g, W.bz); bolt.scale.set(1, h, 1); bolt.rotation.y = Math.floor(t * 24) * 2.1; } }

    /* 動く装置: 気球はゆらゆら、高速機は島をぐるぐる、最後のひとつは主の背中の上 */
    { const B = devs[0]; B.x = BAL.x + Math.sin(t * .11) * 45; B.y = BAL.y + Math.sin(t * .4) * 7; B.z = BAL.z + Math.cos(t * .09) * 30; B.g.position.set(B.x, B.y, B.z);
      const J = devs[3]; W.ja += dt * JW * (J.got ? .55 : 1); J.x = Math.cos(W.ja) * JR; J.z = Math.sin(W.ja) * JR; J.y = 420 + Math.sin(W.ja * 3) * 18; J.yaw = Math.atan2(-Math.sin(W.ja), -Math.cos(W.ja)); J.g.position.set(J.x, J.y, J.z); J.g.rotation.set(0, -J.yaw, -.35, 'YXZ'); J.g.updateMatrixWorld(); jetTr.forEach((q, i) => { q.push(a.set((i ? 1 : -1) * 14, 0, -44).applyMatrix4(J.g.matrixWorld), UP); q.mesh.visible = !cut && !orbit; });
      const K = devs[5]; a.set(0, 1.24, .35).applyMatrix4(giant.matrixWorld); K.x = a.x; K.y = a.y; K.z = a.z; K.yaw = W.yaw; K.g.position.copy(a); K.g.quaternion.copy(giant.quaternion); K.g.visible = !sky && W.shot !== 0; if (K.g.visible && W.sc !== SC) K.g.visible = false;
      rays.forEach((m, i) => { m.rotation.y = t * .6 + i * Math.PI; }); for (const d of devs) if (!d.kid.got) seat(d); }
    if (playing) W.skim(p, t, cb); if (playing) for (const d of devs) if (!d.got && !d.lock && Math.hypot(d.x - p.px, d.y - p.y, d.z - p.pz) < (d.i === 5 ? 1100 : 760)) cb.hint(d);

    /* 制御装置 */
    const intro = W.shot >= 0 && W.shot !== 5; for (const d of devs) {
      d.t += dt; d.on.visible = d.got; d.off.visible = !d.got; d.spin += dt * (d.got ? 2.6 : .25); d.inn.rotation.z = d.spin; d.inn.rotation.y = d.got ? Math.sin(t * 1.7) * .5 : 0; d.gl.material.uniforms.uCol.value.set(d.got ? '#a5fff2' : '#ffcf5e'); d.gl.material.uniforms.uA.value = d.got ? .55 + .6 * Math.exp(-d.t * 2) : .28 + .1 * Math.sin(t * 3 + d.i);
      d.beam.visible = !d.got && !d.lock && d.i !== 3 && !orbit && !intro; if (d.beam.visible) { d.beam.position.set(d.x, d.y + 220 + 24 * d.sc + (d.i ? 0 : 84), d.z); d.beam.rotation.y = Math.atan2(p.px - d.x, p.pz - d.z); }
      d.link.visible = d.got && !orbit && d.i < 5 && W.shot !== 6; if (d.link.visible) { a.set(d.x, d.y + (d.i ? 18 * d.sc : 118), d.z); b.set((d.i % 3 - 1) * 1.7, -.4, d.i > 2 ? 1.2 : -.8).applyMatrix4(giant.matrixWorld).sub(a); const L = b.length() * clamp(d.t / .8, .01, 1); b.normalize(); d.link.quaternion.setFromUnitVectors(UP, b); d.link.position.copy(a).addScaledVector(b, L / 2); const w = 2.6 + Math.sin(t * 5 + d.i) * .4; d.link.scale.set(w, L, w); d.link.material.uniforms.uA.value = .75 * (1 - W.calm * .4); }
    }

    if (!orbit) for (const k of st.kids) if (k.got) k.ray.visible = !(W.shot === 3 || W.shot === 5); /* カメラの前をふさがない */

    /* 黒いエース: 幕が始まれば、主のそばでおとりになる */
    const cs = Math.cos(p.yaw), sn = Math.sin(p.yaw); let av = true; part.rotation.y = t * 2;
    if (W.shot === 0) { ace.position.set(E.x, E.y + Math.sin(t * 1.4) * 1.5, E.z - W.t * 24); ace.rotation.set(.1, .35, Math.sin(t * .9) * .1, 'YXZ'); part.scale.setScalar(.9 + .5 * smooth(2, 6, W.t) + Math.sin(t * 9) * .08); }
    else if (W.shot === 3 || W.shot === 5) { const y = p.y + 1.5 + Math.sin(t * 1.3) * .8, r = 15; ace.position.set(p.px + cs * r + sn * 3, y, p.pz + sn * r - cs * 3); ace.rotation.set(p.pitch, -p.yaw, Math.sin(t * .8) * .07 - p.roll * .8, 'YXZ'); part.scale.setScalar(.9); }
    else if (cut || orbit) av = false;
    else { const q = t * .55; a.set(Math.cos(q) * 2.6, -1.9 + Math.sin(q * 2.3) * .35, -4 + Math.sin(q) * 2.2).applyMatrix4(giant.matrixWorld); b.copy(a).sub(ace.position); ace.position.copy(a); if (b.lengthSq() > 1e-4) { ace.rotation.set(clamp(b.y / b.length(), -.6, .6), -Math.atan2(b.x, -b.z), -.7, 'YXZ'); } if (playing && !W.done && Math.random() < dt * 7) sparks.add(ace.position, V3(0, -6, 0), '#ffb45e', 3.4, 1.4); }
    ace.visible = av;

    return res;
  };
  const _w1 = C3('#fff'), _s1 = V3(0, 0, 0);

  /* 主の体の表面。ぶつかっても壊れず、背中では上へ、腹では下へ押し出される */
  const inv = new T.Matrix4(); W.skim = (p, t, cb) => {
    if (Math.abs(p.y - W.pos.y) > 380) return; inv.copy(giant.matrixWorld).invert(); const q = a.set(p.px, p.y, p.pz).applyMatrix4(inv), u = Math.abs(q.x) / 7; if (u > .97) return; const lead = -3.2 + 3.6 * Math.pow(u, 1.5), trail = 2.8 - 2.6 * Math.pow(u, .7) + 1.1 * u * u; if (q.z < lead || q.z > trail) return;
    const v = (q.z - trail) / (lead - trail), h = .95 * Math.pow(1 - u, 1.4) * Math.sin(Math.PI * Math.pow(v, .7)) + .07, f = Math.sin(t * .62 - u * 1.3) * u * u * 1.6, e = q.y - f; if (Math.abs(e) >= h) return; const up = e > -h * .3 ? 1 : -1;
    q.y = f + up * h; q.applyMatrix4(giant.matrixWorld); p.y = q.y; p.loop = 0; p.pitch = up > 0 ? Math.max(p.pitch, .04) : Math.min(p.pitch, -.3); cb.skim(up);
  };

  /* 場面のカメラ。戻り値は画角 */
  W.cam = (pos, look, p, tall) => {
    const t = W.t, cs = Math.cos(p.yaw), sn = Math.sin(p.yaw), at = (r, u, f, o) => o.set(p.px + cs * r + sn * f, p.y + u, p.pz + sn * r - cs * f);
    if (W.shot === 0) { look.copy(ace.position); pos.set(look.x + 10 - t * .5, look.y - 5, look.z + 29); look.x -= 2; look.y += 3; return tall ? 74 : 56; }
    if (W.shot === 1) { pos.copy(CAM1); const u = smooth(4, 8, t); look.copy(CAM1).add(b.set(-.16 + .1 * u, .3, -1).multiplyScalar(100)); if (t > 4.2 && t < 8) { look.x += (Math.random() - .5) * .8; look.y += (Math.random() - .5) * .8; } return (tall ? 70 : 52) - 14 * smooth(0, 3.4, t) * (1 - u) + u * 10; }
    if (W.shot === 2) { pos.set(-14, 24, 1290); look.copy(W.pos); look.y = lerp(360, 470, t / 6); return tall ? 80 : 62; }
    if (W.shot === 6) { const u = Math.pow(smooth(4.9, 7, t), 1.6), j = .25 + .9 * smooth(1, 4.5, t); mouth(b); pos.set(-40 + (Math.random() - .5) * j, 262 + (Math.random() - .5) * j, 1184); look.set(-40, 345, 300).lerp(b, smooth(3.4, 5, t)); pos.lerp(b, u * .97); return (tall ? 84 : 64) + 22 * u; }
    if (W.shot === 5) { at(-9 + t * .25, 7, -31, pos); at(12, 12, 40, look); return tall ? 80 : 60; }
    at(-4 + t * .5, 4, 34, pos); at(7, 4.5, 0, look); return tall ? 70 : 48;
  };
  return W;
}
