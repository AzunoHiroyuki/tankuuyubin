/* 空賊団。うしろから編隊で追い越したあと、散開して一機ずつ襲ってくる。
   どの機も向きと速さを持って飛び、「おそう」と「はなれて回りこむ」をくり返す。建物には当たらないよう屋上の上へ逃げる */
function makePirates(scene, sparks) {
  const LINES = ['ひゃっほう! いい飛行機だ、客席ごといただくぜ! 全機、散開!', '子どもを乗せて飛ぶとは、いい度胸だ! 囲んじまえ!', 'おれが親分だ! この黒い翼から、逃げられると思うなよ!', '吹雪は空賊の味方さ。親分の姿が見えるか!', '今度はミサイルを、山ほど積んできたぜ!', '港へは行かせねえ! 全機、かかれ!'];
  const body = boss => {
    const b = new Builder(), A = boss ? '#2a2833' : '#a279ab', Y = boss ? '#e0483c' : '#f7cf6b', D = boss ? '#17151c' : '#5b4c69', C = boss ? '#6d6878' : '#d9c7b4';
    b.geo(new T.LatheGeometry([[0, -3], [.55, -2.9], [.85, -2.2], [.85, -.4], [.6, 1.6], [.24, 3.6], [0, 3.7]].map(q => new T.Vector2(q[0], q[1])), 12), mtx(0, 0, 0, Math.PI / 2), A);
    b.geo(G.cyl, mtx(0, 0, -2.5, Math.PI / 2, 0, 0, .95, .5, .95), Y); for (const e of [-1, 1]) {
      b.box(mtx(e * 3, 1.5, -.9, 0, e * -.12, e * .06), 5.6, .18, 1.9, A); b.box(mtx(e * 5.3, 1.66, -.6, 0, e * -.12, e * .06), .9, .22, 2, Y); b.box(mtx(e * 2.6, -.5, -.5, 0, e * -.1, e * .04), 4.8, .16, 1.6, D);
      for (const x of [1.4, 3.8]) b.box(mtx(e * x, .5, -.8, 0, 0, e * .08), .12, 2, .3, C); b.box(mtx(e * 1.3, .1, 3.1, 0, e * -.3), 2.4, .14, 1.1, A); b.box(mtx(e * .9, -.55, 2.2), .32, .32, 1.5, D); b.geo(G.sph, mtx(e * .9, -.55, 3, 0, 0, 0, .2, .2, .2), '#ff8f5c', 6);
    }
    b.box(mtx(0, 1, 3.2, -.25), .16, 2, 1.3, Y); b.geo(G.sph, mtx(0, .95, .3, 0, 0, 0, .46, .5, .46), '#e8c4a0'); b.box(mtx(0, 1.28, .3), .98, .3, .98, D); b.box(mtx(0, 1, .74), .8, .2, .14, D);
    b.geo(G.sph, mtx(0, 1.75, -.9, 0, 0, 0, .62, .1, .62), '#fbf4e2'); for (const e of [-1, 1]) { b.box(mtx(e * .24, 1.86, -1, 0, 0, 0), .2, .06, .26, D); b.box(mtx(0, 1.72, -.9, 0, e * .8), 2.3, .1, .2, '#fbf4e2'); }
    if (boss) for (const e of [-1, 1]) { b.geo(G.sph, mtx(e * 3.1, -1.05, -.3, 0, 0, 0, .3, .3, 1.5), '#e0483c'); b.box(mtx(e * 5.9, 1.7, -.7), .3, .3, .5, '#ff6a4a', 6); }
    const m = b.mesh(), g = new T.Group(); g.add(m); const pr = new T.Mesh(new T.PlaneGeometry(3.6, 3.6), fxMat(4, '#fff0d0')); pr.position.z = -3.2; g.add(pr); g.scale.setScalar(boss ? 2.2 : 1.7); return g;
  };
  const chuteG = () => { const b = new Builder(); b.geo(new T.SphereGeometry(1, 14, 6, 0, 6.3, 0, 1.5), mtx(0, 3.4, 0, 0, 0, 0, 2.3, 1.7, 2.3), '#fbf0d8'); for (const e of [-1, 1]) b.tube([V3(0, .4, 0), V3(e * 2.1, 3.5, 0)], .04, '#38303f', 0, 3); b.box(mtx(0, 0, 0), .8, 1.2, .6, '#6d4c72'); b.geo(G.sph, mtx(0, .85, 0, 0, 0, 0, .42, .42, .42), '#e8c4a0'); const m = b.mesh(MAT2); m.visible = false; scene.add(m); return m; };
  const mk = boss => { const m = body(boss), glow = new T.Mesh(new T.PlaneGeometry(5, 5), fxMat(2, '#ffb347', 0)); m.visible = glow.visible = false; scene.add(m, glow); return { m, glow, boss, ch: chuteG(), pos: V3(0, 0, 0), dir: V3(0, 0, -1), v: V3(0, 0, 0), state: 0, hp: 1, roll: 0, i: 0, sp: 60 }; };
  const all = [mk(true), mk(), mk(), mk(), mk()];
  /* 弾丸: 一度に描く細長い光 */
  const NB = 90, bg = new Builder(); bg.box(mtx(0, 0, 0), .5, .5, 9, '#ffd36b', 6); bg.box(mtx(0, 0, 0), .26, .26, 11, '#fff8dc', 6);
  const bm = new T.InstancedMesh(bg.geometry(), MAT, NB); bm.frustumCulled = false; bm.visible = false; scene.add(bm); const bul = Array.from({ length: NB }, () => ({ on: false, p: V3(0, 0, 0), v: V3(0, 0, 0), life: 0 })), M4 = new T.Matrix4(), ZERO4 = new T.Matrix4().makeScale(0, 0, 0), O0 = V3(0, 0, 0);
  /* ミサイル */
  const misG = () => { const b = new Builder(); b.geo(G.cyl, mtx(0, 0, 0, Math.PI / 2, 0, 0, .42, 3.6, .42), '#f4efe6'); b.geo(G.cone, mtx(0, 0, -2.3, -Math.PI / 2, 0, 0, .42, 1.1, .42), '#e0483c'); b.box(mtx(0, 0, 1.5), 2.2, .12, .9, '#2a2833'); b.box(mtx(0, 0, 1.5), .12, 2.2, .9, '#2a2833'); b.geo(G.sph, mtx(0, 0, 2.2, 0, 0, 0, .45, .45, 1.3), '#ffb45e', 6); const m = b.mesh(); m.scale.setScalar(1.35); m.visible = false; scene.add(m); return m; };
  const mis = [0, 1, 2].map(() => { const m = misG(), g = new T.Mesh(new T.PlaneGeometry(9, 9), fxMat(2, '#ff6a48', 1.1)), t = new Trail(46, .8, '#fff2ea', .85); g.visible = t.mesh.visible = false; scene.add(g, t.mesh); return { m, g, t, on: false, pos: V3(0, 0, 0), dir: V3(0, 0, -1), sp: 0, life: 0, beep: 0 }; });
  const orb = (c, s) => { const m = new T.Mesh(new T.PlaneGeometry(s, s), fxMat(2, c, 1.5)), t = new Trail(12, .45, c, 1); m.visible = t.mesh.visible = false; scene.add(m, t.mesh); return { m, t, on: false, p: V3(0, 0, 0), v: V3(0, 0, 0), life: 0, o: null }; };
  const mine = [0, 1, 2, 3].map(() => orb('#ffe08a', 5));
  const F = V3(0, 0, 0), RT = V3(0, 0, 0), a = V3(0, 0, 0), b2 = V3(0, 0, 0), pv = V3(0, 0, 0), UP = V3(0, 1, 0), BV = 265;
  const S = { phase: 0, t: 0, wave: 0, fy: 0, cd: 0, lock: null, cool: 0, nearT: 0, downed: 0, total: 0, rear: 0, all, get behind() { return S.rear > 0; }, get busy() { return S.phase > 0; } };
  const hide = q => { q.state = 0; q.m.visible = q.glow.visible = false; }, kill = o => { o.on = false; o.m.visible = o.t.mesh.visible = false; }, killM = o => { o.on = false; o.m.visible = o.g.visible = o.t.mesh.visible = false; };
  const boom = (p, n = 1) => { sparks.burst(p, '#ffb45e', 16 * n, 20, 1.4, V3(0, 5, 0)); sparks.burst(p, '#5d5668', 10 * n, 11, 2.2, V3(0, 6, 0)); };
  S.reset = () => { S.phase = S.t = S.wait = S.rear = 0; S.lock = null; all.forEach(q => { hide(q); q.ch.visible = false; }); bul.forEach(o => o.on = false); bm.visible = false; mis.forEach(killM); mine.forEach(kill); };
  S.start = (wave, p) => {
    S.phase = 1; S.t = 0; S.wave = wave; S.fy = p.yaw; S.cd = .6; S.downed = 0; const n = S.total = [3, 3, 4, 4, 5, 5][wave], first = wave >= 2 ? 0 : 1; all.forEach(hide);
    for (let i = 0; i < n; i++) { const q = all[(i + first) % 5]; Object.assign(q, { i, state: 1, hp: q.boss ? 4 : 1, roll: 0, mode: 'break', tm: 0, side: i % 2 ? 1 : -1, burst: 0, ch0: 0, rest: 1 + i * .5, mcd: 2.5, sp: p.sp }); q.m.visible = true; q.dir.set(Math.sin(p.yaw), 0, -Math.cos(p.yaw)); q.pos.set(p.px, p.y + 44, p.pz).addScaledVector(q.dir, -230 - i * 8); }
  };
  S.leave = () => { if (S.phase === 1 || S.phase === 2) { S.phase = 3; S.t = 0; } };
  S.fire = p => { // 近くのミサイルがあれば先に狙う。なければ前にいる空賊
    if (S.cool > 0) return false; const o = mine.find(q => !q.on); if (!o) return false; let t = S.lock, best = 200; for (const m of mis) if (m.on) { const d = Math.hypot(m.pos.x - p.px, m.pos.y - p.y, m.pos.z - p.pz); if (d < best && !mine.some(q => q.on && q.o === m)) { best = d; t = m; } }
    S.cool = .36; o.on = true; o.life = 0; o.o = t; o.p.set(p.px, p.y, p.pz); const c = Math.cos(p.pitch); o.v.set(Math.sin(p.yaw) * c, Math.sin(p.pitch), -Math.cos(p.yaw) * c).multiplyScalar(p.sp + 230); o.t.reset(); o.m.visible = o.t.mesh.visible = true; return true;
  };
  const steer = (dir, d, w) => { const c = clamp(dir.dot(d), -1, 1), an = Math.acos(c); if (an < 1e-3) return; if (c < -.98) d.addScaledVector(b2.set(-dir.z, .3, dir.x), .4).normalize(); dir.lerp(d, Math.min(1, w / an)).normalize(); };
  const bullet = (q, p, sp) => { const o = bul.find(x => !x.on); if (!o) return; const D = q.pos.distanceTo(a.set(p.px, p.y, p.pz)), t = D / BV; a.addScaledVector(pv, t).add(b2.set((Math.random() - .5) * sp, (Math.random() - .5) * sp, (Math.random() - .5) * sp)); o.on = true; o.life = 0; o.p.copy(q.pos).addScaledVector(q.dir, 5); o.v.copy(a).sub(o.p).normalize().multiplyScalar(BV); };
  const sees = (q, p, st) => { for (let i = 1; i < 8; i++) { const t = i / 8; if (st.hit(lerp(q.pos.x, p.px, t), lerp(q.pos.y, p.y, t), lerp(q.pos.z, p.pz, t)) < .5) return false; } return true; };
  /* 戻り値: 'hit' 弾が当たった / 'boom' ミサイルが当たった / 'clear' 全機撃退 / 'gone' 引きあげ */
  S.step = (dt, p, st, cb) => {
    S.cool -= dt; S.t += dt; S.cd -= dt; S.nearT -= dt; S.rear -= dt; let res = null; const W = S.wave, cp = Math.cos(p.pitch), turn = clamp(wrap(p.yaw - S.fy), -1, 1); pv.set(Math.sin(p.yaw) * cp, Math.sin(p.pitch), -Math.cos(p.yaw) * cp).multiplyScalar(p.sp); S.fy = wrap(S.fy + turn * (1 - Math.exp(-dt * 1.25)));
    const form = S.phase === 1, yw = form ? S.fy : p.yaw; F.set(Math.sin(yw), 0, -Math.cos(yw)); RT.set(Math.cos(yw), 0, Math.sin(yw));
    if (form) { if (S.t < 2.7) S.rear = .2; if (S.t > 3.5) { S.phase = 2; S.t = 0; cb.scatter(); } } if (S.phase === 3 && S.t > 3.2) { S.phase = 0; S.t = 0; all.forEach(q => { if (q.state === 1) hide(q); }); res = 'gone'; }
    S.lock = null; let best = 1e9; const inn = form ? smooth(0, 3.2, S.t) : 1;
    for (const q of all) {
      if (q.ch.visible) { q.ch.position.y -= dt * 6; q.ch.rotation.y += dt * .6; if (q.ch.position.y < st.top(q.ch.position.x, q.ch.position.z)) q.ch.visible = false; }
      if (!q.state) continue;
      if (q.state === 2) { q.t += dt; q.v.y -= 22 * dt; q.pos.addScaledVector(q.v, dt); q.roll += dt * 7; q.m.position.copy(q.pos); q.m.rotation.set(-.5, -Math.atan2(q.dir.x, -q.dir.z), q.roll, 'YXZ'); if (Math.random() < dt * 40) sparks.add(q.pos, V3(0, 5, 0), '#5d5668', 2.6, .9); if (q.t > 4 || q.pos.y < Math.max(0, st.H(q.pos.x, q.pos.z)) || st.hit(q.pos.x, q.pos.y, q.pos.z) < 0) { boom(q.pos); hide(q); } continue; }
      const yaw0 = Math.atan2(q.dir.x, -q.dir.z); q.tm += dt; q.rest -= dt;
      if (form) { // 編隊のまま追い越す
        const row = (q.i + 1) >> 1, sd = q.i % 2 ? 1 : -1; a.set(p.px, p.y + lerp(38, 9, inn) + row * 3, p.pz).addScaledVector(F, lerp(-190, 118, inn) - row * 10).addScaledVector(RT, sd * row * 15); a.y = Math.max(a.y, st.top(a.x, a.z) + 14); q.pos.x += F.x * p.sp * dt; q.pos.z += F.z * p.sp * dt; q.pos.lerp(a, 1 - Math.exp(-dt * 5)); q.dir.copy(F); q.sp = p.sp; q.roll += (clamp(turn * .8, -1, 1) - q.roll) * Math.min(1, dt * 4);
      } else {
        const D = q.pos.distanceTo(b2.set(p.px, p.y, p.pz)), w = q.boss ? 2.5 : 1.35; let des = b2;
        if (S.phase === 3) des.copy(q.dir).setY(.7).normalize();
        else if (q.mode === 'break') { // 左右と上下へばらけ、前へ回りこむ
          a.set(p.px, p.y + 26 + (q.i % 3) * 16, p.pz).addScaledVector(F, 215).addScaledVector(RT, q.side * (62 + q.i * 14)); des.copy(a).sub(q.pos); if (des.length() < 75 || q.tm > (q.boss ? 2.6 : 3.8)) { q.mode = 'attack'; q.tm = 0; } des.normalize();
        } else { a.set(p.px, p.y, p.pz).addScaledVector(pv, D / BV); des.copy(a).sub(q.pos).normalize(); if ((D < 34 && q.dir.dot(des) < .5) || D < 20 || q.tm > 9) { q.mode = q.dir.dot(F) > 0 || q.boss ? 'break' : 'attack'; q.tm = 0; q.side = Math.random() < .5 ? -1 : 1; } }
        for (const o of all) if (o !== q && o.state === 1) { const d = o.pos.distanceTo(q.pos); if (d < 24 && d > .1) des.addScaledVector(a.copy(q.pos).sub(o.pos), .9 / d); }
        let rate = w; if (S.phase !== 3 && q.mode === 'attack' && D < 26) des.y += .8; const roof = Math.max(st.top(q.pos.x, q.pos.z), st.top(q.pos.x + q.dir.x * 38, q.pos.z + q.dir.z * 38)) + 12;
        if (q.pos.y < roof) { let wall = q.pos.y < Math.max(0, st.H(q.pos.x, q.pos.z)) + 13; for (const k of [0, 18, 36]) if (st.hit(q.pos.x + q.dir.x * k, q.pos.y + q.dir.y * k, q.pos.z + q.dir.z * k) < 6) wall = true; if (wall) { des.y = 1.6; rate = 4.5; } if (st.hit(q.pos.x, q.pos.y, q.pos.z) < 3) q.pos.y += 75 * dt; }
        steer(q.dir, des.normalize(), rate * dt); const fast = q.boss ? 1.5 : 1.22, want = clamp(p.sp * fast + (q.boss ? 34 : 24) + Math.max(0, D - 230) * .3, 70, q.boss ? 210 : 180); q.sp += (want - q.sp) * Math.min(1, dt * 2); q.pos.addScaledVector(q.dir, q.sp * dt);
        const dy = wrap(Math.atan2(q.dir.x, -q.dir.z) - yaw0) / Math.max(dt, 1e-4); q.roll += (clamp(dy * .8, -1.35, 1.35) - q.roll) * Math.min(1, dt * 6);
        /* 射撃: 機首が向き、建物にさえぎられていないときだけ */
        a.set(p.px, p.y, p.pz).sub(q.pos).normalize(); const face = q.dir.dot(a); if (face > .9 && D < 200) S.rear = Math.max(S.rear, a.dot(F) > .3 ? .5 : 0);
        if (S.phase === 2 && q.ch0 <= 0 && q.burst <= 0 && q.rest <= 0 && S.cd <= 0 && face > .9 && D > 45 && D < 235 && sees(q, p, st)) { q.ch0 = .38; S.cd = [2.1, 2, 2.1, 2, 2, 1.9][W]; }
        if (S.phase === 2 && q.boss && (q.mcd -= dt) < 0 && face > .55 && D > 80 && D < 270 && mis.filter(m => m.on).length < (W > 4 ? 2 : 1)) { const m = mis.find(o => !o.on); q.mcd = W > 3 ? 6.5 : 8; Object.assign(m, { on: true, life: 0, sp: q.sp + 5, beep: 0 }); m.pos.copy(q.pos).addScaledVector(UP, -2.5); m.dir.copy(q.dir); m.t.reset(); m.m.visible = m.g.visible = m.t.mesh.visible = true; cb.missile(); }
      }
      if (q.ch0 > 0 && (q.ch0 -= dt) <= 0) { q.burst = q.boss ? 8 : 5; q.bt = 0; }
      if (q.burst > 0 && (q.bt -= dt) <= 0) { q.bt = .075; q.burst--; bullet(q, p, q.boss ? 10 : 13 - W * .4); if (q.burst % 2 === 0) cb.shot(q.pos); if (!q.burst) q.rest = q.boss ? 1.6 : 2.6; }
      const gl = q.ch0 > 0 ? 1 - q.ch0 / .5 : q.burst > 0 ? .6 + Math.random() * .8 : 0; q.glow.visible = gl > 0; q.glow.position.copy(q.pos).addScaledVector(q.dir, 6); q.glow.scale.setScalar(.4 + gl); q.glow.material.uniforms.uA.value = gl * 1.5;
      q.m.position.copy(q.pos); q.m.rotation.set(Math.asin(clamp(q.dir.y, -1, 1)), -Math.atan2(q.dir.x, -q.dir.z), -q.roll, 'YXZ'); if (q.boss && q.hp < 3 && Math.random() < dt * 26) sparks.add(q.pos, V3(0, 3, 0), '#5d5668', 1.8, .8);
      a.set(q.pos.x - p.px, q.pos.y - p.y, q.pos.z - p.pz); const D = a.length(), an = Math.acos(clamp(a.dot(pv) / Math.max(D * p.sp, 1), -1, 1)); if (D > 20 && D < 300 && S.phase < 3 && an < .62) { const e = D + an * 260 + (mine.some(m => m.on && m.o === q) ? 400 : 0); if (e < best) { best = e; S.lock = q; } }
    }
    /* 弾丸 */
    let any = false; bul.forEach((o, i) => { if (!o.on) { bm.setMatrixAt(i, ZERO4); return; } any = true; o.life += dt; b2.set(o.p.x - p.px, o.p.y - p.y, o.p.z - p.pz); a.copy(o.v).sub(pv).multiplyScalar(dt); const u = clamp(-b2.dot(a) / Math.max(a.lengthSq(), 1e-6), 0, 1), D = b2.addScaledVector(a, u).length(); o.p.addScaledVector(o.v, dt);
      if (D < 2.7 && p.inv <= 0 && !res) { o.on = false; res = 'hit'; } else if (D < 9 && S.nearT <= 0 && p.inv <= 0) { S.nearT = .7; cb.near(); } if (o.life > 1.25) o.on = false; else if (st.hit(o.p.x, o.p.y, o.p.z) < 0 || o.p.y < st.H(o.p.x, o.p.z)) { o.on = false; sparks.burst(o.p, '#ffe6b0', 3, 9, .5, V3(0, 2, 0)); }
      M4.lookAt(O0, o.v, UP).setPosition(o.p); bm.setMatrixAt(i, o.on ? M4 : ZERO4); }); bm.visible = any; bm.instanceMatrix.needsUpdate = true;
    /* 追尾ミサイル: 速いが小回りはきかない。急旋回、宙返り、建物、信号弾でかわせる */
    for (const o of mis) if (o.on) {
      o.life += dt; a.set(p.px, p.y, p.pz).addScaledVector(pv, .15).sub(o.pos); const D = a.length(); o.sp += (Math.max(100, p.sp + 32) - o.sp) * Math.min(1, dt * 1.2); if (o.life < 6.5) steer(o.dir, a.normalize(), dt * (o.life < .35 ? 0 : .8)); o.pos.addScaledVector(o.dir, o.sp * dt); o.m.position.copy(o.pos); o.m.rotation.set(Math.asin(clamp(o.dir.y, -1, 1)), -Math.atan2(o.dir.x, -o.dir.z), o.life * 5, 'YXZ'); o.g.position.copy(o.pos).addScaledVector(o.dir, -3.5); o.t.push(b2.copy(o.pos).addScaledVector(o.dir, -3), UP);
      if (a.dot(F) > .2) S.rear = .5; if ((o.beep -= dt) < 0) { o.beep = clamp(D / 260, .14, .8); cb.beep(); }
      if (D < 4.8 && p.inv <= 0 && !res) { boom(o.pos); killM(o); res = 'boom'; } else if (o.life > 7.4) { boom(o.pos, .5); killM(o); cb.dodge(); } else if (o.life > .4 && (st.hit(o.pos.x, o.pos.y, o.pos.z) < 1 || o.pos.y < st.H(o.pos.x, o.pos.z))) { boom(o.pos); killM(o); cb.dodge(); }
    }
    /* こちらの信号弾 */
    for (const o of mine) if (o.on) {
      o.life += dt; const q = o.o, ms = q && q.t && q.t.push, live = q && (ms ? q.on : q.state === 1);
      if (live) { a.copy(q.pos).sub(o.p); const D = a.length(); if (D < 9) { kill(o); if (ms) { boom(q.pos); killM(q); cb.shotdown(); continue; } sparks.burst(q.pos, '#ffcf8f', 18, 22, .9, b2.copy(q.dir).multiplyScalar(q.sp)); if (--q.hp <= 0) { q.state = 2; q.t = 0; q.glow.visible = false; q.v.copy(q.dir).multiplyScalar(q.sp * .8); q.v.y += 6; q.ch.visible = true; q.ch.position.copy(q.pos); S.downed++; cb.down(q); if (S.downed >= S.total) { S.phase = 0; S.t = 0; res = res || 'clear'; } } else cb.dent(q); continue; } o.v.lerp(a.multiplyScalar((p.sp + 240) / D), 1 - Math.exp(-dt * 9)); }
      o.p.addScaledVector(o.v, dt); o.m.position.copy(o.p); o.t.push(o.p, UP); if (o.life > 2 || (o.life > .1 && st.hit(o.p.x, o.p.y, o.p.z) < 0)) kill(o);
    }
    return res;
  };
  S.line = w => LINES[w]; S.body = body; S.chuteG = chuteG; return S;
}
