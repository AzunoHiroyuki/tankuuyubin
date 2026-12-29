/* 第3幕「ラッシュアワー」: 黒いエースを追って、電車とバスが行きかう街を抜ける。
   前を飛ぶ空賊隊員は、ふつうの速さでは追いつけない。加速して RANGE 以内に入ると、客席の子どもたちが機銃で撃つ。
   コースは輪になっていて、全機を倒すまで終わらない */
STAGES.push({
  id: 'rush', name: 'ラッシュアワー', sub: '', len: 12400, gap: 225, speed: 84, amp: .5, seed: 64, need: 8, item: 'bandit',
  mission: '加速して空賊隊員に追いつけ! 8機を撃退', unit: '機',
  order: ['overpass', 'express', 'train', 'busway', 'signs', 'express', 'slit', 'overpass', 'train', 'frame', 'express', 'busway', 'signs', 'crane', 'express', 'train', 'slit', 'busway', 'signs', 'express', 'overpass', 'frame', 'train', 'signs', 'express', 'busway', 'slit', 'crane', 'express', 'signs', 'train', 'busway', 'frame', 'express'], /* 'busfall'(落ちるバス) と 'collapse'(倒れる壁) は保留中。ここに書き足せば戻る */
  pal: { uSkyLow: '#fde0bd', uSkyMid: '#ecc0b8', uSkyHi: '#9498cc', uFog: '#dcc3c4', uShade: '#9b90ba', uWin: '#ffe9ae', ink: '#33304c', sun: [.45, .62, .5], moon: 0, fogD: .0025, tint: '#fff1e6', night: .25 }
});
Object.assign(TIPS, { express: '電車が来る! 空いているほうへ', busway: 'バスの橋だ。上か下を選べ', busfall: 'バスが落ちてくる! 赤い場所をよけろ', collapse: '壁がくずれる! 赤い場所をよけろ' });

const partG = () => { // 伝説のパーツ: 青い芯のある金の歯車
  const b = new Builder(); b.geo(new T.TorusGeometry(1, .3, 8, 24), new T.Matrix4(), '#f2bf4a'); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; b.box(mtx(Math.cos(a) * 1.36, Math.sin(a) * 1.36, 0, 0, 0, a), .5, .46, .5, '#ffd873'); } for (let i = 0; i < 3; i++) b.box(mtx(0, 0, 0, 0, 0, i * Math.PI / 3), 1.9, .2, .22, '#d99a35'); b.geo(G.sph, mtx(0, 0, 0, 0, 0, 0, .5, .5, .5), '#a8f2ff', 6);
  const g = new T.Group(), q = new T.Mesh(new T.PlaneGeometry(6, 6), fxMat(2, '#ffe39a', .9)); g.add(b.mesh(), q); return g;
};

function makeGang(scene, sparks, Pir, seats, plane) {
  const RANGE = 110, WAVES = [[0], [1], [2], [3], [4], [5], [6], [7]], /* 一機ずつ。あとの空賊隊員ほど速い(ふつうの速さに対する倍率。加速中のこちらは1.8) */
    FAST = [1.18, 1.23, 1.28, 1.33, 1.38, 1.43, 1.48, 1.6], HOT = ['#ffe9a8', '#ffdf8e', '#ffd078', '#ffbd66', '#ffa658', '#ff8f4e', '#ff7748', '#ff5c44'], FAR = 205, /* この番号からあとの空賊隊員は、ロールで弾をかわし、けずられるとブーストで離れる */ ELITE = 5, ROLL = .75, /* 最後の一機は部隊のエース。加速の上限も、逃げる回数もちがう */ ACE = 7, S = { h: -1, hold: false, behind: false, target: null, fight: false, prog: 0, kids: [], end: -1, RANGE };
  const a = V3(0, 0, 0), b = V3(0, 0, 0), UP = V3(0, 1, 0), Z0 = V3(0, 0, 0), ease = u => u * u * (3 - 2 * u);
  const partSeat = partG(); partSeat.scale.setScalar(.5); partSeat.position.copy(seats[0].position).add(V3(0, 1.25, -.3)); plane.add(partSeat);
  const partFly = partG(), ace = Pir.body(true), aceP = partG(); aceP.position.set(0, -2, .2); ace.add(aceP); ace.scale.setScalar(1.35); aceP.scale.setScalar(.8); scene.add(ace, partFly);
  const rope = new Builder().box(mtx(0, 0, 0), .16, .16, 1, '#f4ead2').mesh(); rope.frustumCulled = false; scene.add(rope);
  const mapG = (() => { const q = new Builder(); q.box(mtx(0, 0, 0), 2.6, 1.8, .16, '#fdf0cf'); q.box(mtx(-.5, .1, .1), .9, .7, .1, '#8fc0a4'); q.box(mtx(.6, -.3, .1), .5, .5, .1, '#e2705c', 6); const g = new T.Group(), l = new T.Mesh(new T.PlaneGeometry(11, 11), fxMat(2, '#fff0b8', 1)); g.add(q.mesh(), l); scene.add(g); return g; })();
  const men = WAVES.flat().map(i => { const m = Pir.body(false), gl = new T.Mesh(new T.PlaneGeometry(7, 7), fxMat(2, '#ff9d47', 1)); m.scale.setScalar(1.9); const tr = new Trail(26 + i * 2, .6 + i * .05, HOT[i], .95); scene.add(m, gl, tr.mesh); return { i, m, gl, tr, ch: Pir.chuteG(), state: 0 }; });
  /* 味方の機銃: 客席ごとに一丁。だれも乗っていなければ機首から撃つ。shots=飛んでいく曳光弾 */
  const guns = [0, 1, 2, 3, 4, 5, -1].map(i => {
    const g = new T.Group(), q = new T.Group(), fl = new T.Mesh(new T.PlaneGeometry(2.6, 2.6), fxMat(2, '#ffd773', 1)); if (i < 0) g.position.set(0, .3, -2.6); else { g.position.copy(seats[i].position).add(V3(0, .95, -.55)); q.add(new Builder().box(mtx(0, 0, .1), .3, .32, .9, '#4d5568').box(mtx(0, 0, 1.05), .13, .13, 1.3, '#2f3546').box(mtx(0, 0, 1.68), .2, .2, .22, '#f2bf4a').box(mtx(.24, -.02, .1), .2, .3, .42, '#d98972').box(mtx(0, -.35, 0), .12, .5, .12, '#4d5568').mesh()); }
    fl.position.z = i < 0 ? .4 : 1.9; q.add(fl); g.add(q); plane.add(g); return { i, g, q, fl, cd: 0, on: 0 };
  });
  const SG = new Builder().box(mtx(0, 0, 0), .3, .3, 20, '#fff3b0', 6).box(mtx(0, 0, -1.5), .7, .7, 14, '#ff6f2a', 6).geometry(), shots = Array.from({ length: 72 }, () => { const m = new T.Mesh(SG, MAT); scene.add(m); return { m, on: false }; });
  const bul = Array.from({ length: 18 }, () => { const m = new Builder().box(mtx(0, 0, 0), .5, .5, 7, '#ffd36b', 6).box(mtx(0, 0, 0), .24, .24, 9, '#fff8dc', 6).mesh(); scene.add(m); return { m, on: false }; });
  const boom = (s, st, x, y) => { st.pos(s, x, y, a); sparks.burst(a, '#ffb45e', 18, 22, 1.2, Z0); sparks.burst(a, '#6d6478', 10, 12, 1.8, V3(0, 5, 0)); };
  S.showPart = on => { partSeat.visible = on; };
  S.reset = () => { S.h = S.end = -1; S.hold = S.behind = S.fight = false; S.target = null; S.t = 0; S.gap = 0; S.shot = 2; S.slow = 0; for (const o of [ace, partFly, rope, mapG, partSeat]) o.visible = false; for (const m of men) { m.state = 0; m.m.visible = m.gl.visible = m.ch.visible = m.tr.mesh.visible = false; } for (const g of guns) { g.g.visible = false; g.on = g.cd = 0; } for (const o of shots) o.on = o.m.visible = false; S.mg = S.prog = 0; S.cry = -1; bul.forEach(o => o.on = o.m.visible = false); };
  S.ride = L => { S.kids = L; seats.forEach((m, i) => m.visible = L.includes(i)); };

  /* 第2幕の終わり: 追いつく → 鉤縄でパーツを奪う → 飛び去る */
  S.heist = (dt, p, st, t, has, cb) => {
    if (S.h < 0) { S.h = 0; S.took = false; S.said = 0; cb.come(); } const h0 = S.h, h = S.h += dt, at = q => h0 < q && h >= q; S.hold = h < 5.3; S.behind = h < 1.3;
    const go = Math.max(0, h - 5.1), u = ease(clamp(h / 1.5, 0, 1)), rs = lerp(-70, 15, u) + go * go * 62 + go * 18, X = p.x * .8 + Math.sin(t * 1.3) * .8, Y = clamp(p.y + lerp(24, 8.5, u) + go * 2, 9, 34);
    ace.visible = rs < 620; st.put(ace, p.s + rs, X * Math.exp(-go), Y, 0, go > 0 ? .08 : -.04, go > .1 && go < 1.1 ? ease((go - .1)) * Math.PI * 2 : Math.sin(t * 1.7) * .08);
    if (at(1.2)) cb.talk(has); if (at(3.3)) cb.hook(has); if (at(3.75) && has) { S.took = true; partSeat.visible = false; cb.took(); partSeat.getWorldPosition(a); sparks.burst(a, '#ffe39a', 26, 16, .9, V3(0, 6, 0)); } if (at(5.1)) cb.away(has);
    ace.updateMatrixWorld(); a.set(0, -2, .2).applyMatrix4(ace.matrixWorld); partSeat.getWorldPosition(b); const reach = clamp((h - 3.3) / .45, 0, 1), pull = clamp((h - 3.75) / .7, 0, 1);
    aceP.visible = !has || h > 4.45; partFly.visible = has && h > 3.75 && h <= 4.45; if (partFly.visible) { partFly.position.copy(b).lerp(a, ease(pull)); partFly.scale.setScalar(lerp(.6, 1.2, pull)); partFly.rotation.set(t * 5, t * 7, 0); }
    rope.visible = has && h > 3.3 && h < 4.45; if (rope.visible) { if (h > 3.75) b.lerp(a, ease(pull)); else b.lerpVectors(a, b, reach); rope.position.copy(a).add(b).multiplyScalar(.5); rope.scale.z = Math.max(.1, a.distanceTo(b)); rope.lookAt(a); }
    aceP.rotation.y = t * 2;
  };

  /* 第3幕。戻り値: 'hit' 弾が当たった / 'clear' 最後の一機のあと、手がかりを受け取り終えた */
  S.step = (dt, p, st, t, base, kill, seen, cb) => {
    S.t += dt; let res = null; S.fight = true;
    if (!seen.ace) { const g = S.t; ace.visible = aceP.visible = true; aceP.rotation.y = t * 2; st.put(ace, p.s + 70 + g * g * 34, st.way(p.s + 70).x * .4, 19 + g * 1.5, 0, .05, Math.sin(t * 2) * .15); if (g > 3.6) { seen.ace = 1; ace.visible = false; } } else ace.visible = false;
    /* 空賊隊員は一機ずつ。倒すと、次のもっと速い一機が来る */
    const w = WAVES.find(L => L.some(i => !kill.includes(i))); let live = men.filter(m => m.state === 1);
    if (w && !live.length && seen.ace && (S.gap -= dt) <= 0) { const L = w.filter(i => !kill.includes(i)); L.forEach((i, n) => { const m = men[i]; Object.assign(m, { state: 1, n, sd: i % 2 ? .5 : -.5, s: p.s + FAR, x: 0, y: 20, vw: 26, in: 0, am: 1, hp: 0, rl: 0, rcd: 0, rd: 1, bo: 0, ti: 0, sx: undefined, th: i === ACE ? [.66, .33] : i >= ELITE ? [.66, .33] : [], ch0: 0, burst: 0, hurt: 0 }); m.max = m.hp = (i === ACE ? 46 : i >= ELITE ? 28 : 20 + i) * Math.max(1, S.kids.length); m.m.visible = m.tr.mesh.visible = true; m.tr.reset(); }); S.gap = 1.3; S.shot = 2.2; cb.wave(WAVES.indexOf(w), L.length, S.kids.length); live = men.filter(m => m.state === 1); }
    S.target = null; let best = 1e9, near = false; S.shot -= dt;
    for (const m of men) {
      if (m.ch.visible) { m.cy -= dt * 6; st.put(m.ch, m.cs, m.cx, m.cy, t * .6); if (m.cs < p.s + 6 || m.cy < 0) m.ch.visible = false; }
      if (m.state === 2) { m.t += dt; m.s += (p.sp + 34) * dt; m.vy -= 26 * dt; m.y += m.vy * dt; m.x += m.vx * dt; st.put(m.m, m.s, m.x, m.y, m.t * 2, -.5, m.t * 7); if (Math.random() < dt * 26) { st.pos(m.s, m.x, m.y, a); sparks.add(a, V3(0, 5, 0), '#6d6478', 2.6, .9); } if (m.t > 1.7 || m.y < 1) { boom(m.s, st, m.x, Math.max(1, m.y)); m.state = 0; m.m.visible = false; } continue; }
      if (m.state !== 1) continue; if (m.hp < m.max * .5 && Math.random() < dt * 34) { st.pos(m.s - 3, m.x, m.y, a); sparks.add(a, V3(0, 4, 0), '#6d6478', 1.5, .8); } /* 半分けずると煙をふく */
      const show = m.i === ACE && !seen.oc; let d = m.s - p.s; const keep = 36 + m.n * 15; m.ti = Math.max(0, m.ti - dt); let v = base * FAST[m.i] * (m.ti > 0 ? (m.i === ACE ? .86 : .84) : 1); const far = m.i === ACE ? 225 : FAR; if (d < keep) v = Math.max(v, p.sp + (keep - d) * 2.2); if (m.i === ACE) { if (seen.oc) { v = (208 - clamp((m.in - 30) * .9, 0, 38)) * (m.ti > 0 ? .88 : 1); /* 長引くほど、エンジンの熱でへばる */ if (d < keep) v = Math.max(v, p.sp + (keep - d) * 2.2); if (d > 240) v = Math.min(v, 168); if (d > 640) v = p.sp; if (!seen.back && d < 230) { seen.back = 1; cb.back(); } } } else if (d > far) v = Math.min(v, p.sp + (far - d));
      if (show) { // うしろから並びかけ、ぶっちぎる。オーバークロックまでは、どうやっても追いつけない
        const h0 = m.in, h = h0 + dt, at = q => h0 < q && h >= q; S.behind = h < 1; if (h0 < 3.7) { d = lerp(-75, 18, ease(clamp(h / 1.5, 0, 1))) + Math.sin(h * 2) * 1.5; m.s = p.s + d; v = 0; } else v = p.sp + (d < 560 ? Math.min(330, 60 + (h - 3.7) * 300) : (610 - d) * 2);
        if (at(1.1)) cb.ace(0); if (at(3.7)) { st.pos(m.s - 6, m.x, m.y, a); sparks.burst(a, '#ff7a3c', 34, 34, 1, Z0); m.bo = 1.6; cb.ace(1); } if (at(6)) cb.ace(2); if (at(8.8)) cb.ace(3); if (at(11.2)) { seen.oc = 1; m.ti = 0; m.bo = 0; cb.ace(4); } }
      m.rl = Math.max(0, m.rl - dt); m.rcd -= dt; if (m.bo > 0) { m.bo -= dt; if (!show && d < far - 15) v = Math.max(v, p.sp + (m.i === ACE ? 150 : 105)); m.rcd = Math.max(m.rcd, .3); } /* ブースト中 */
      else if (show) m.rl = 0; else if (m.th.length && m.hp / m.max < m.th[0]) { while (m.th.length && m.hp / m.max < m.th[0]) m.th.shift(); m.bo = 1.15; m.ti = m.i === ACE ? 4 : 5; /* ブーストのあとは息切れして、少し遅い */ m.rl = 0; m.ch0 = m.burst = 0; st.pos(m.s - 6, m.x, m.y, a); sparks.burst(a, '#ff9d47', 20, 26, .8, Z0); cb.dashOff(m); }
      else if (m.i >= ELITE && m.rcd <= 0 && m.in > 1.4 && d < 92 && m.am > .6) { m.rl = ROLL; m.rcd = ROLL + (m.i === ACE ? .75 : .95) + Math.random() * .4; m.rd = Math.random() < .5 ? -1 : 1; cb.roll(m); } m.s += v * dt; m.in += dt; m.hurt -= dt;
      const q = st.way(m.s), q2 = st.way(m.s + 14); let room = 1; for (const o of st.obs) { const e = o.s - m.s; if (e - o.d > 40) { if (e > 200) break; continue; } if (e > -14 - o.d && o.sdf(m.x, m.vw) < 4.5) { room = .08; break; } } m.am += (room - m.am) * Math.min(1, dt * 4); const ox = m.x, up = ease(clamp(1 - m.in / 1.5, 0, 1)) * 40;
      m.x = clamp(q.x + (m.sd * 7 + Math.sin(t * 1.7 + m.i * 2) * 3) * m.am, -17, 17); /* こちらの機体のかげに隠れないよう、障害物のない所では上(こちらが高ければ下)を飛ぶ */ if (p.y > 21) m.side = -1; else if (p.y < 17) m.side = 1; const vy = clamp(p.y + (m.side || 1) * (4 + Math.min(d, 130) * .14), 5, 33); m.vw += (vy - m.vw) * Math.min(1, dt * 2.4); m.y = clamp(lerp(q.y, m.vw + Math.sin(t * 1.3 + m.i) * 1.5, m.am), 4.5, 34) + up; if (show && m.in < 3.7) { const k = p.x > 0 ? -1 : 1; m.sx = (m.sx ?? k * 9) + (k * 9 - (m.sx ?? k * 9)) * Math.min(1, dt * 1.5); m.x = clamp(p.x + m.sx, -17, 17); m.y = clamp(p.y + 3 + Math.sin(m.in * 2.2), 5, 34); }
      const ru = m.rl > 0 ? 1 - m.rl / ROLL : 0, rk = Math.sin(ru * Math.PI) * m.am; if (ru) { m.x = clamp(m.x + m.rd * rk * 6, -17.5, 17.5); m.y = clamp(m.y + Math.sin(ru * Math.PI * 2) * 2.4 * m.am, 4.5, 36); } const J = m.hurt > 0 ? Math.sin(t * 60) * .35 : 0;
      st.put(m.m, m.s, m.x, m.y, -(q2.x - q.x) * .03, 0, clamp((ox - m.x) / Math.max(dt, .001) * .022, -.9, .9) + (q.bank ? 1.4 : 0) + J - m.rd * ease(ru) * Math.PI * 2);
      st.pos(m.s - 6, m.x, m.y, a); m.tr.push(a, UP); if (d < best && (!show || d > 12)) { best = d; S.target = m; } if (d < RANGE) near = true;
      /* 妨害: うしろ向きに撃ってくる。撃つ前に機銃が光る */
      const seen1 = !show && Math.abs(st.yaw(m.s) - st.yaw(p.s)) < .62; m.seen = seen1; /* 角のむこうにいるあいだは、たがいに撃てない */ if (seen1 && S.shot <= 0 && !m.rl && m.bo <= 0 && m.in > 1.6 && d > 32 && d < 260 && !m.ch0 && !m.burst) { m.ch0 = .5; S.shot = 3.1 - m.i * .15; }
      if (m.ch0 > 0 && (m.ch0 -= dt) <= 0) { m.ch0 = 0; m.burst = 3; m.bt = 0; }
      if (m.burst > 0 && (m.bt -= dt) <= 0) { m.bt = .11; m.burst--; const o = bul.find(q => !q.on); if (o) { Object.assign(o, { on: true, r: d - 5, r0: d - 5, x0: m.x, y0: m.y, x1: p.x + (Math.random() - .5) * 10, y1: p.y + (Math.random() - .5) * 8 }); o.m.visible = true; cb.shot(); } }
      const gl = m.ch0 > 0 ? 1.1 - m.ch0 : m.burst > 0 ? 1.2 : 0; m.gl.visible = gl > 0; if (gl) { st.pos(m.s - 5, m.x, m.y, m.gl.position); m.gl.scale.setScalar(.5 + gl * .7); } if (m.bo > 0) { m.gl.visible = true; st.pos(m.s - 7, m.x, m.y, m.gl.position); m.gl.scale.setScalar(1.5 + Math.random() * .6); if (Math.random() < dt * 70) sparks.add(m.gl.position.clone(), Z0, '#ffb45e', 1.4, .45); }
    }
    for (const o of bul) if (o.on) { const r1 = o.r; o.r -= 235 * dt; const k = 1 - o.r / o.r0, x = lerp(o.x0, o.x1, k), y = lerp(o.y0, o.y1, k); st.put(o.m, p.s + o.r, x, y, -Math.atan2(o.x1 - o.x0, o.r0) * -1); if (r1 > 0 && o.r <= 0) { const D = Math.hypot(x - p.x, y - p.y); if (D < 1.9 && p.inv <= 0) { o.on = o.m.visible = false; res = 'hit'; } else if (D < 6) cb.near(); } if (o.r < -20) o.on = o.m.visible = false; }
    /* 子どもたちの機銃掃射。近いほどよく当たる */
    S.near = near; const T1 = live.find(m => m.state === 1 && m.in > .9 && m.seen && m.s > p.s + 8 && m.s - p.s < RANGE), n = Math.max(1, S.kids.length); S.mg -= dt;
    for (const g of guns) {
      const crew = S.kids.length ? S.kids.includes(g.i) : g.i < 0; g.g.visible = crew; if (!crew) continue; g.cd -= dt; g.on = Math.max(0, g.on - dt); g.fl.visible = g.on > 0;
      if (T1) { st.pos(T1.s, T1.x, T1.y, a); g.q.lookAt(a); } else g.q.rotation.set(0, Math.PI, 0);
      if (T1 && g.cd <= 0) { g.cd = .07 + Math.random() * .025; g.on = .05; g.fl.scale.setScalar(.7 + Math.random() * .7); const o = shots.find(q => !q.on), D = T1.s - p.s, X0 = g.g.position.x, ok = Math.random() < lerp(.95, .55, clamp((D - 35) / (RANGE - 35), 0, 1)), W = ok ? .9 : 3.4, an = Math.random() * 6.28;
        if (o) { Object.assign(o, { on: true, r: 11, x0: p.x + X0 * Math.cos(p.roll), y0: p.y + 1.2 - X0 * Math.sin(p.roll), to: T1, ok, ex: Math.cos(an) * W, ey: Math.sin(an) * W, d: D, tx: T1.x, ty: T1.y }); o.m.visible = true; }
        if (S.mg <= 0) { S.mg = .085; cb.mg(); } if (S.cry !== T1.i) { S.cry = T1.i; cb.cry(S.kids.length ? S.kids[T1.i % n] : -1); } }
    }
    for (const o of shots) if (o.on) { const m = o.to; if (m.state === 1) { o.d = m.s - p.s; o.tx = m.x; o.ty = m.y; } o.r += 320 * dt; const k = o.r / Math.max(o.d, 5), x = lerp(o.x0, o.tx + o.ex, k), y = lerp(o.y0, o.ty + o.ey, k); st.put(o.m, p.s + o.r, x, y, -Math.atan2(o.tx - o.x0, o.d), Math.atan2(o.ty - o.y0, o.d)); if (k < 1) continue;
      if (o.ok && m.state === 1 && !m.rl && m.bo <= 0) { o.on = o.m.visible = false; m.hp--; m.hurt = .1; st.pos(m.s - 2, x, y, a); sparks.burst(a, Math.random() < .5 ? '#fff3b8' : '#ffb45e', 3, 15, .4, Z0);
        if (m.hp <= 0) { kill.push(m.i); Object.assign(m, { state: 2, t: 0, vy: 9, vx: (m.x > 0 ? 1 : -1) * -12, cs: m.s + 60, cx: clamp(m.x, -12, 12), cy: m.y + 12 }); m.gl.visible = m.tr.mesh.visible = false; m.ch.visible = true; boom(m.s, st, m.x, m.y); S.gap = 1.1; cb.down(m, kill.length); if (kill.length >= men.length) { S.end = 0; S.mx = m.x; S.my = m.y; S.mr = m.s - p.s; } } }
      else if (o.r > o.d + 90) o.on = o.m.visible = false; }
    { const m = men.find(m => m.state === 1); S.prog = (kill.length + (m ? 1 - m.hp / m.max : 0)) / men.length; }
    /* 倒した空賊隊員が落とした地図 */
    if (S.end >= 0) { const e0 = S.end, e = S.end += dt, u = ease(clamp((e - .3) / 1.5, 0, 1)); mapG.visible = e < 1.8; st.put(mapG, p.s + lerp(S.mr, 1, u), lerp(S.mx, p.x, u), lerp(S.my, p.y + 1, u) + Math.sin(u * Math.PI) * 6, e * 5); if (e0 < 1.8 && e >= 1.8) cb.clue(); if (e > 7.2) res = 'clear'; }
    if (w && live.length && !near && !p.boost) { if ((S.slow += dt) > 4.5) { S.slow = -3; cb.slow(); } } else S.slow = Math.min(S.slow, 0);
    return res;
  };
  S.reset(); return S;
}
