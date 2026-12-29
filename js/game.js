'use strict';
{
const $ = id => document.getElementById(id), HP = 8, TAU = Math.PI * 2;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const save = (() => { let d = { best: {}, inv: false, mute: false }; try { d = { ...d, ...JSON.parse(localStorage.getItem('awazora') || '{}') }; } catch (e) { } return { d, put() { try { localStorage.setItem('awazora', JSON.stringify(d)); } catch (e) { } } }; })();

/* ---------- 描画の準備 ---------- */
let renderer; try { renderer = new T.WebGLRenderer({ canvas: $('view'), antialias: false, powerPreference: 'high-performance' }); } catch (e) { $('load').textContent = 'このブラウザでは3D表示(WebGL2)が使えないため、遊べません。'; throw e; }
renderer.outputColorSpace = T.LinearSRGBColorSpace; renderer.autoClear = false;
makeAtlas(); for (const s of [2, 5, 9, 14]) CLOUDS.push(cloudGeo(s));
const scene = new T.Scene(), cam = new T.PerspectiveCamera(66, 1, .5, 5200), post = new Post(renderer), skyDome = makeSky(); scene.add(skyDome);
const plane = makePlane(); scene.add(plane); plane.userData.mat.uniforms.uSuck = { value: 0 }; /* 機体は自分で吸いこまれる */
const shadow = new T.Mesh(new T.PlaneGeometry(9, 6).rotateX(-Math.PI / 2), fxMat(3, '#24434d', .5)); shadow.renderOrder = 1; scene.add(shadow);
let ocOn = false; const ocFl = [-1.55, 1.55].map(x => { const m = new T.Mesh(new T.PlaneGeometry(1.5, 1.5), fxMat(2, '#7fe3ff', .7)); m.position.set(x, -.25, 1.9); m.visible = false; plane.add(m); return m; });
const tips = [-1, 1].map(() => { const t = new Trail(26, .13, '#fffaf0', .85); scene.add(t.mesh); return t; }), scarf = new Trail(13, .19, '#f0a04b', 1.6); scene.add(scarf.mesh);
const sparks = new Sparks(); scene.add(sparks.mesh);
const SNOW = calm ? [2000, 4000] : [6000, 14000], snow = makeSnow(SNOW[1]); let storm = 0; scene.add(snow);
const rear = new Post(renderer), rearCam = new T.PerspectiveCamera(58, 2, .5, 700); let rearR = [0, 0, 1, 1];
const flares = [0, 1, 2, 3].map(() => { const g = new T.Mesh(new T.PlaneGeometry(4.5, 4.5), fxMat(2, '#ff9d6e', 1.2)); g.visible = false; scene.add(g); const t = new Trail(16, .35, '#ffcfa8', 1); scene.add(t.mesh); return { m: g, tr: t, on: false }; });
/* 風の筋 */
const SN = 80, streak = { g: new T.BufferGeometry(), a: [] };
{ streak.g.setAttribute('position', new T.BufferAttribute(new Float32Array(SN * 12), 3)); const u = [], ix = []; for (let i = 0; i < SN; i++) { u.push(0, 0, 0, 1, 1, 0, 1, 1); ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2); streak.a.push({ s: -99, x: 0, y: 0 }); }
  streak.g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); streak.g.setIndex(ix); streak.m = new T.Mesh(streak.g, fxMat(0, '#fffaf0', .5)); streak.m.frustumCulled = false; scene.add(streak.m); }

let scale = Math.min(devicePixelRatio || 1, 1.5), W = 1, H = 1;
function resize() { W = innerWidth; H = innerHeight; renderer.setPixelRatio(1); const w = Math.max(2, Math.round(W * scale)), h = Math.max(2, Math.round(H * scale)); renderer.setSize(w, h, false); post.size(w, h, scale); cam.aspect = W / H; cam.updateProjectionMatrix(); { const b = $('rear').getBoundingClientRect(), k = v => Math.max(2, Math.round(v * scale)); rearR = [k(b.left), k(H - b.bottom), k(b.width), k(b.height)]; rear.size(rearR[2], rearR[3], scale); rearCam.aspect = b.width / Math.max(1, b.height); rearCam.updateProjectionMatrix(); } sparks.mesh.material.uniforms.uH.value = snow.material.uniforms.uH.value = h; }
addEventListener('resize', resize);

/* ---------- 状態 ---------- */
const seats = KIDS.map((k, i) => { const m = new T.Mesh(kidGeo(i, false), plane.userData.mat), r = i >> 1; m.position.set(i % 2 ? 1.88 : -1.88, .72 - r * .07, .16 + r * .86); m.scale.setScalar(.46); m.visible = false; plane.add(m); return m; });
let isle = null, ready = {}, story = false, sel = null, ckp = null, st, stageNo = 0, mode = 'title', time = 0, msgT = 0;
const p = { s: 0, x: 0, y: 12, vx: 0, vy: 0, roll: 0, sp: 76, gust: 0, hp: HP, inv: 0, bank: 0, px: 0, pz: 0, yaw: 0, pitch: 0, yr: 0, hist: [] }; Folk.eye = p;
let carry = 0; /* 谷間から乗せてきた人数 */ const isleGo = () => st.wake ? 0 : 6 * (run.got - carry) / (6 - carry); /* 島での進みぐあい 0〜6 */
const run = { oc: 0, ckS: 0, ckN: 0, got: 0, hits: 0, near: 0, t: 0, falls: 0, ck: 0, ckGot: 0, ckT: 0, seen: {}, done: false };
/* 隔壁が止まった瞬間: 火花、音、揺れ */
function slam(s, x, y, up) {
  if (mode !== 'play') return; Snd.fx('slam'); shake = Math.max(shake, calm ? .12 : .55);
  for (let i = 0; i < 9; i++) { const v = (i - 4) * 4.5; st.pos(s + 2.5, up ? x + v : x, up ? y : y + v, _a); sparks.burst(_a, i % 2 ? '#ffd9a0' : '#ff9d6e', 4, 13, 1, fwd(p.s, 14)); }
}
/* 後方モニター: 抜けたばかりの隔壁が閉じきるところを映す */
function rearView() {
  const on = mode === 'play' && (st.free ? Pir.behind : (Gang.behind || st.gates.some(g => g - p.s < 35 && g - p.s > -80))); $('rear').classList.toggle('on', on); if (!on) return;
  st.pos(p.s - 4.5, p.x * .8, p.y * .9 + 2, rearCam.position); st.pos(p.s - 60, p.x * .3, p.y * .75 + 3, _b); if (st.free) { const f = fwd(p.s); rearCam.position.copy(plane.position).addScaledVector(f, -5); rearCam.position.y += 2; _b.copy(rearCam.position).addScaledVector(f, -50); _b.y += 9; rearCam.up.set(0, 1, 0); } else st.up(p.s, rearCam.up); rearCam.lookAt(_b); rearCam.updateMatrixWorld();
  const a = sparks.mesh.material.uniforms.uH, b = snow.material.uniforms.uH, h = a.value; a.value = b.value = rearR[3]; rear.u.uInk.value.copy(post.u.uInk.value); rear.u.uFr.value = post.u.uFr.value; rear.render(scene, rearCam, rearR); a.value = b.value = h;
}
/* 吹雪の強さと風向き */
function weather(dt) {
  const want = mode === 'title' ? 0 : st.wake ? (st.orbit || st.wake.done ? 0 : .1 + .2 * st.wake.g) : st.free ? (st.orbit ? 0 : [0, .34, .55, .72, .86, 1, 1][isleGo() | 0] * (1 - .13 * (1 + Math.sin(time * .35)))) : 0; const indoor = st.def.id === 'mega'; snow.visible = !indoor; /* 第1幕は見やすさを優先して、雪を降らせない */ storm += clamp(want - storm, -dt * .2, dt * (st.free ? .07 : .6)); const u = snow.material.uniforms, f = fwd(p.s), g = storm * (15 + 8 * Math.sin(time * .9));
  u.uStorm.value = storm; u.uOff.value.x += (1.6 - f.x * 24 * storm - f.z * g) * dt; u.uOff.value.y -= (4.2 + storm * 6 + f.y * 24 * storm) * dt; u.uOff.value.z += (.7 - f.z * 24 * storm + f.x * g) * dt; snow.geometry.setDrawRange(0, storm > .02 ? SNOW[1] : SNOW[0]); Snd.storm = indoor && mode !== 'title' ? .4 : storm; /* 外の吹雪は、音だけ聞こえる */ streak.m.material.uniforms.uA.value = .5 + storm * .35;
}
const GUARD = ['警告! 猛吹雪のため、この先の隔壁を閉鎖する。その複葉機、止まれ!', '第二隔壁、閉鎖! 外は危険だ、引き返せ!', '第三隔壁、閉鎖! ……まだ飛んでいるのか!', '第四隔壁、閉鎖! だれか、あの赤い機体を止めろ!', '第五隔壁、閉鎖! この吹雪の先へ行く気か!', '第六隔壁、閉鎖! たのむ、もどってくれ!', '残りの隔壁も、すべて閉鎖!'];
/* 最初の狭いすきま: 傾けるまで時間がゆっくりになる。戻り値は時間の速さ */
let flow = 1;
function lesson() {
  if (mode !== 'play' || st.def.id !== 'mega' || run.seen.lesson) return 1; const w = st.ways.find(q => q.k === 'slit'), d = w.s + 7 - p.s; if (d > 105) return 1;
  if (d < -7) { run.seen.lesson = 1; if (msgT > 5) msgT = 0; if (run.seen.bank && !st.obs.some(o => o.hit && Math.abs(o.s - w.s - 7) < 1)) Radio.call('op', 'うまい! その調子で抜けていこう。'); return 1; }
  const T0 = document.body.classList.contains('touch');
  if (!run.seen.slit2) { run.seen.slit2 = run.seen.slit = 1; Snd.fx('slow'); Radio.call('op', T0 ? '「傾ける」を押して! 押したまま、すり抜けるんだ!' : 'シフトレバーを押して! 押したまま、すり抜けるんだ!'); say(T0 ? '「傾ける」長押し' : 'Shift 長押し', 99, 1); }
  const on = (window.__test === 'auto' ? auto() : input()).bank; if (on && !run.seen.bank) { run.seen.bank = 1; say('そのまま押し続けて', 1.6, 1); }
  return on ? .62 : .17;
}
/* 第4幕の主と制御装置。島に一度だけ組み立てる */
const Wk = () => isle.W ||= makeWake(isle, sparks, Pir);
function setStage(i) {
  stageNo = i; if (st) { scene.remove(st.group); if (!st.free) st.dispose(); } st = STAGES[i].free ? (isle ||= buildIsle(STAGES[i])) : ready[i] || buildStage(STAGES[i]); delete ready[i]; if (st.free) { st.def = STAGES[i]; if (i === 7) Wk(); if (isle.W) isle.W.show(i === 7); st.wake = i === 7 ? isle.W : null; } document.body.classList.toggle('wake', !!st.wake); document.body.classList.remove('mark'); st.fly = p; st.slam = slam; scene.add(st.group); U.uFar.value = st.free ? 2900 : 1000; seats.forEach(m => m.visible = false); document.body.classList.toggle('free', !!st.free); document.body.classList.toggle('climb', !!st.tilted); document.body.classList.toggle('rush', STAGES[i].id === 'rush'); $('bkB').textContent = st.free ? '減速' : '傾ける';
  const P = STAGES[i].pal; for (const k of ['uSkyLow', 'uSkyMid', 'uSkyHi', 'uFog', 'uShade', 'uWin']) U[k].value.set(P[k]); U.uSun.value.set(...P.sun).normalize(); U.uMoon.value = P.moon; U.uFogD.value = P.fogD; post.u.uInk.value.set(P.ink); Snd.tune = i; if (STAGES[i].id === 'mega') storm = 0;
  U.uTint.value.set(P.tint || '#ffffff'); U.uNight.value = P.night || 0; U.uSkyMark.value = P.mark ?? 1; U.uHarb.value.set(HARB.x, HARB.z, st.free ? 200 : 0); if (st.free) { st.hour = 0; setHour(0, post.u.uInk.value); }
  if (W) resize(); /* 後方モニターの場所は空路で変わる */
}
function place(s) { Object.assign(p, { s, x: 0, y: 13, vx: 0, vy: 0, roll: 0, sp: STAGES[stageNo].speed * (stageNo === 4 && s < 380 ? .48 : 1), inv: 0, bank: 0 }); for (const t of [...tips, scarf]) t.reset(); for (const f of flares) { f.on = false; f.m.visible = f.tr.mesh.visible = false; } Pir.reset(); Gang.reset(); if (st.pod) { const L = story ? save.d.kids || [] : [0, 1, 2]; Gang.ride(L); st.pod.ride(L); } if (st.free) { Object.assign(p, { s: 0, yr: 0, pitch: 0, loop: 0, lpd: false, ht: 0, hist: [] }, mode === 'title' || !ckp ? { px: 570, pz: 150, yaw: 3.1, y: 270 } : ckp); } streak.a.forEach(q => q.s = -99); camS.init = true; plane.visible = true; mouse.on = false; }
function begin(i, entry) { Radio.clear();
  if (i !== stageNo || !st) setStage(i); Object.assign(run, { got: 0, hits: 0, near: 0, t: 0, falls: 0, ck: 0, ckGot: 0, ckT: 0, seen: {}, kill: [], done: false, dir: 0, hp: 0, oc: 0, ckS: 0, ckN: st.loop ? st.nextCheck(0) : 0 }); p.hp = HP; p.gust = 0; lock = null; if (st.chase) { st.chase.reset(true); seats.forEach(m => m.visible = false); } resetItems(0); st.obs.forEach(o => { o.hit = o.min = 0; }); go('play'); if (st.free) { ckp = entry || { px: 0, pz: 900, y: 46, yaw: 0 }; st.orbit = st.leave = null; st.hour = 0; st.kids.forEach(k => k.got = false); st.winds.forEach(w => { w.t = 0; w.m.visible = true; }); seats.forEach(m => m.visible = false); sel = null; carry = 0; const L = st.wake ? (story && save.d.kids) || [0, 1, 2] : []; if (st.wake) { st.wake.reset(); run.oc = 1; st.hour = .42; } if (L.length) { L.forEach((i, n) => { const k = st.kids[i], e = { n, r: n % 2 ? -12 : 12, u: 1, f: -8 - n * 6, yaw: ckp.yaw, up: 0 }; k.got = true; k.esc = e; seats[i].visible = true; }); hud(true); } } place(0); if (st.free) pickSel(); say(st.def.mission, 3.6, 1); $('unit').textContent = st.def.unit;
  document.body.classList.toggle('flare', st.free || st.def.item === 'beacon'); hud(true); rear.render(scene, rearCam, rearR); // 後方モニターの準備を先に済ませ、初回の引っかかりを防ぐ
}
function resetItems(from) { for (const o of st.items) if (o.s >= from) { o.got = false; if (o.m.userData.f) o.m.userData.f.visible = o.m.userData.q.visible = false; } }
function toCheck() { if (st.free) { run.falls++; p.hp = HP; p.gust = 0; if (st.wake) st.wake.retry(); go('play'); place(0); hud(true); say(run.got ? `最後に${st.wake ? '起動した装置' : '救出した場所'}の上空から再開` : story ? '島の入口から再開' : '飛行場から再開', 2.2); return; } run.falls++; if (st.chase) st.chase.reset(false); else if (!st.pod) run.got = run.ckGot; const s = st.loop ? run.ckS : st.checks[run.ck]; run.dir = 0; resetItems(s); st.obs.forEach(o => { if (o.s >= s) o.hit = o.min = 0; }); p.hp = HP; p.gust = 0; if (run.seen.lesson !== 1 || s < st.ways.find(q => q.k === 'slit')?.s) for (const k of ['lesson', 'slit2', 'bank']) delete run.seen[k]; place(s); go('play'); say(run.ck || run.ckS ? '中間地点から再開' : '出発地点から再開', 2); }

/* ---------- 操作 ---------- */
const key = {}, mouse = { on: false, x: 0, y: 0, l: false, r: false }, stick = { id: null, x: 0, y: 0, ox: 0, oy: 0 }, btn = {};
const MAP = { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd', KeyA: 'loop', Space: 'boost', KeyQ: 'bl', KeyE: 'br', ShiftLeft: 'bk', ShiftRight: 'bk', KeyF: 'fire', KeyX: 'fire', Tab: 'map', KeyN: 'map' };
addEventListener('keydown', e => {
  const k = MAP[e.code]; if (mode === 'play' && k) { e.preventDefault(); key[k] = 1; if ('lrud'.includes(k)) mouse.on = false; if (k === 'fire' && !e.repeat) fire(); if (k === 'map' && !e.repeat) { openMap(); return; } }
  else if (mode === 'map' && !e.repeat && (k === 'map' || e.code === 'Escape' || e.code === 'KeyP')) { e.preventDefault(); resume(); return; }
  if (e.repeat) return; if (e.code === 'KeyP' || e.code === 'Escape') { if (mode === 'play') pause(); else if (mode === 'pause') resume(); } if (e.code === 'KeyM') mute(); if (e.code === 'KeyR' && (mode === 'crash' || mode === 'lost')) toCheck(); if (mode === 'tale' && (e.code === 'Space' || e.code === 'Enter') && document.activeElement !== $('skip')) { e.preventDefault(); tapLine(); }
});
addEventListener('keyup', e => { const k = MAP[e.code]; if (k) key[k] = 0; });
addEventListener('blur', () => { for (const k in key) key[k] = 0; if (mode === 'play' && !window.__test) pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play' && !window.__test) pause(); });
const V = $('view');
V.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') { if (e.button === 0) mouse.l = true; if (e.button === 2) mouse.r = true; } else if (stick.id === null) { stick.id = e.pointerId; stick.ox = e.clientX; stick.oy = e.clientY; stick.x = stick.y = 0; } });
addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { if (mode === 'play' && Math.abs(e.movementX) + Math.abs(e.movementY) > 1) mouse.on = true; mouse.x = e.clientX / W * 2 - 1; mouse.y = e.clientY / H * 2 - 1; } else if (e.pointerId === stick.id) { stick.x = clamp((e.clientX - stick.ox) / 52, -1, 1); stick.y = clamp((e.clientY - stick.oy) / 52, -1, 1); if (Math.abs(e.clientX - stick.ox) > 70) stick.ox += (e.clientX - stick.ox) * .1; } });
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { if (e.pointerType === 'mouse') { if (e.button === 0) mouse.l = false; if (e.button === 2) mouse.r = false; } else if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; } });
V.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') document.body.classList.add('touch'); });
for (const b of document.querySelectorAll('[data-hold]')) { const k = b.dataset.hold; b.addEventListener('pointerdown', e => { e.preventDefault(); btn[k] = 1; if (k === 'fire') fire(); }); for (const t of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(t, () => btn[k] = 0); }

function input() {
  const i = { x: 0, y: 0, bank: 0, boost: !!(key.boost || btn.boost || mouse.l) }, inv = save.d.inv ? -1 : 1;
  if (stick.id !== null) { i.x = stick.x; i.y = -stick.y * inv; }
  else if (mouse.on && st.free) { const z = v => Math.sign(v) * clamp((Math.abs(v) - .06) * 1.5, 0, 1); i.x = z(mouse.x); i.y = -z(mouse.y) * inv; }
  else if (mouse.on) { i.x = clamp((clamp(mouse.x * 1.5, -1, 1) * LIMX - p.x) / 5, -1, 1); i.y = clamp((lerp(YMIN, YMAX, clamp(.5 - mouse.y * .72 * inv, 0, 1)) - p.y) / 5, -1, 1); }
  else { i.x = (key.r || 0) - (key.l || 0); i.y = ((key.u || 0) - (key.d || 0)) * inv; }
  if (st.free) { i.slow = !!(key.bk || mouse.r || btn.bk); i.bank = key.bl ? -1 : key.br ? 1 : 0; i.loop = !!(key.loop || btn.loop); return i; }
  if (key.bl || btn.bl) i.bank = -1; else if (key.br || btn.br) i.bank = 1; else if (key.bk || mouse.r || btn.bk) i.bank = p.bank || (p.vx < -1 ? -1 : 1);
  return i;
}
function auto(look = .32) { if (st.free) return { x: 0, y: 0, bank: 0 }; const w = st.way(p.s + p.sp * look), n = st.way(p.s); return { x: clamp((w.x - p.x) / 3, -1, 1), y: clamp((w.y - p.y) / 3, -1, 1), bank: n.bank ? 1 : 0, boost: !!window.__boost }; }

/* ---------- 信号弾 ---------- */
let cool = 0, lock = null;
function findLock() { lock = null; if (st.def.item !== 'beacon') return; let b = 1e9; for (const o of st.items) { const d = o.s - p.s; if (o.type === 'beacon' && !o.got && !o.aim && d > 12 && d < 250) { const e = Math.hypot(o.x - p.x, o.y - p.y); if (e < 12 && d + e * 9 < b) { b = d + e * 9; lock = o; } } } }
function fire() {
  if (st.free) { if (mode === 'play' && Pir.fire(p)) Snd.fx('flare'); return; }
  if (mode !== 'play' || cool > 0 || st.def.item !== 'beacon') return; const f = flares.find(q => !q.on); if (!f) return; cool = .28;
  Object.assign(f, { on: true, s: p.s + 5, x: p.x, y: p.y, s0: p.s, t: 0, x0: p.x, y0: p.y, o: lock }); if (lock) { lock.aim = f; f.d0 = lock.s - f.s; } f.tr.reset(); f.m.visible = f.tr.mesh.visible = true; Snd.fx('flare');
}
const Pir = makePirates(scene, sparks), pirCb = {
  scatter() { say('散開した!', 1.4, 1); Snd.fx('wind'); }, shot() { Snd.fx('gun'); }, near() { Snd.fx('near'); if (msgT < .3) say('すれすれ!', .8); }, beep() { Snd.fx('beep'); },
  missile() { say('ミサイル! 振りきれ!', 1.8, 1); Snd.fx('flare'); if (!run.seen.mis) { run.seen.mis = 1; Radio.call('op', document.body.classList.contains('touch') ? 'ミサイルは曲がるのが苦手! 急に曲がるか、「信号弾」で撃ち落として!' : 'ミサイルは曲がるのが苦手! Q・Eで急旋回か、Fで撃ち落として!'); } },
  dodge() { say('ミサイルをかわした!', 1.2, 1); Snd.fx('ok'); }, shotdown() { say('ミサイルを撃ち落とした!', 1.2, 1); Snd.fx('hit'); },
  dent(q) { Snd.fx('near'); say(`親分機に命中! あと${q.hp}`, 1, 1); }, down(q) { Snd.fx('ok'); say(q.boss ? '親分機を撃退!' : `撃退 ${Pir.downed} / ${Pir.total}`, 1.3, 1); if (q.boss && story && save.d.robbed && !run.seen.part) { run.seen.part = 1; say('伝説のパーツを取り返した!', 2.6, 1); Radio.call(0, 'やったあ! ぼくの伝説のパーツ、取り返した!'); } }
};
/* 黒いエースと空賊隊員たち(第2幕の終わり、第3幕) */
const Gang = makeGang(scene, sparks, Pir, seats, plane), heistCb = {
  come() { Snd.fx('bad'); say('うしろから何か来る!', 1.6, 1); Radio.clear(); }, talk(has) { Radio.call('ace', has ? 'そいつが伝説のパーツか。……もらっていくぜ!' : '遅かったな。伝説のパーツは、もういただいた!'); }, hook(has) { if (has) Snd.fx('wind'); },
  took() { shake = calm ? .2 : .8; Snd.fx('slam'); Snd.fx('hit'); say('パーツを奪われた!', 2.2, 1); Radio.call(0, 'ああっ! ぼくの伝説のパーツが!'); }, away() { Snd.fx('wind'); say('追いかけろ! 加速!', 2.4, 1); Radio.call('ace', 'ははは! くやしかったら、追ってきな!', true); }
}, CRY = ['パーツを返せーっ! 撃て撃てー!', 'ね、ねらって……そこっ!', 'まかせて! ぜんぶ当てるから!', 'トトも撃つー! だだだだー!', 'リコの機銃、受けてみて!', '……ごめんなさいっ、撃ちます!'], gangCb = {
  wave(w, n) { Snd.fx('beep'); say(w === 7 ? (run.oc ? '部隊のエースを追え!' : 'うしろから、何か来る!') : w ? `空賊隊員 ${w + 1}機目! さらに速い` : '空賊隊員が来た!', 1.8, 1); const L = { 2: ['pir', 'のろまどもめ! おれの速さについてこられるか!'], 5: ['pir', 'ここからは精鋭だ! その弾、当ててみな!'], 7: null }[w]; if (w) { if (L) Radio.call(...L); } else Radio.call('op', Gang.kids.length ? '加速して空賊隊員に近づいて! 射程に入れば、みんなが機銃で撃つよ!' : '加速して空賊隊員に近づいて! 射程に入れば、機銃で撃てるよ!', true); },
  shot() { Snd.fx('gun'); }, near() { if (msgT < .2) { Snd.fx('near'); } }, mg() { Snd.fx('mg'); }, slow() { say('加速して追いつけ!', 1.8, 1); },
  roll() { Snd.fx('wind'); if (msgT < .3) say('ロールでかわされた!', .9); if (!run.seen.roll) { run.seen.roll = 1; Radio.call('op', 'くるっと回って、弾をかわしてる! 回り終わったところがねらいめ。離されないで!'); } },
  dashOff(m) { Snd.fx('flare'); Snd.fx('wind'); say('ブーストで逃げる! 追え!', 1.5, 1); if (!run.seen['dash' + m.i]) { run.seen['dash' + m.i] = 1; Radio.call(m.i === 7 ? 'mob' : 'pir', { 5: 'あちちっ! だが、こいつにはブーストがあるんだよ!', 6: 'やるじゃねえか! ここまで来られるか!', 7: 'まだだ! まだ落ちねえぞ!' }[m.i], !!Radio.now && Radio.now.who === 'op'); } },
  /* 部隊のエース: 0並ぶ 1ぶっちぎる 2追いつけない 3子どもが動く 4オーバークロック */
  ace(n) {
    const L = Gang.kids, k = L.includes(1) ? 1 : L.length ? L[0] : 'op'; if (n === 0) { say('部隊のエース!', 1.8, 1); Radio.clear(); Radio.call('mob', 'おれが部隊のエースだ。……なんだ、その速さで飛んでるつもりか?'); }
    if (n === 1) { shake = calm ? .2 : .7; Snd.fx('flare'); Snd.fx('slam'); say('ぶっちぎられた!', 1.8, 1); } if (n === 2) { Radio.clear(); Radio.call('op', '速すぎる! 今の最高速じゃ、追いつけない……!'); }
    if (n === 3) { Radio.clear(); Radio.call(k, k === 1 ? 'エンジンのリミッター、外します! ……いけるはずです!' : k === 'op' ? '機体の安全装置を、こっちから外すよ! つかまって!' : 'エンジンのリミッター、はずしちゃうよ! まかせて!'); Snd.fx('beep'); }
    if (n === 4) { shake = calm ? .2 : .6; run.oc = 1; Snd.fx('light'); Snd.fx('flare'); say('オーバークロック! 最高速 +200km/h', 2.6, 1); Radio.clear(); Radio.call(k, k === 1 ? 'オーバークロック! 加速して、しっかりつかまっててください!' : 'オーバークロック! 加速して、追いかけよう!'); st.pos(p.s, p.x, p.y, _a); sparks.burst(_a, '#7fe3ff', 34, 26, .9, fwd(p.s, p.sp)); sparks.burst(_a, '#fdfbe9', 18, 18, .7, fwd(p.s, p.sp)); }
  }, back() { Radio.call('mob', 'な、なにい!? 追いついてきやがった!'); },
  cry(i) { if (i >= 0 && !run.seen['cry' + i]) { run.seen['cry' + i] = 1; Radio.call(i, CRY[i], !!Radio.now && Radio.now.who !== 'op'); } },
  down(m, n) { run.got = n; Snd.fx('hit'); if (p.hp < HP) p.hp++; Snd.fx('ok'); say(`撃退 ${n} / ${st.def.need}`, 1.4, 1); pop(); if (n >= st.def.need) { run.done = true; Radio.clear(); Radio.call('mob', 'ま、まいった! 親分の行き先なら、この地図に……!'); } },
  clue() { Snd.fx('light'); say('手がかりを手に入れた!', 2.6, 1); Radio.call('op', story ? '黒いエースは、迷子の島だ! 伝説のパーツで、何かを目ざめさせる気らしい。急ごう!' : '行き先は、迷子の島! これで追いかけられるね。'); }
};
/* 空賊団は、子から子へ飛ぶあいだだけ来る。助ける場所の近くでは引きあげる */
function pirates(dt) {
  if (window.__test === 'sim' && !window.__pir) return; const g = sel || (run.done ? st.gate : null); if (!g) return; const d = Math.hypot(g.x - p.px, g.z - p.pz), w = Math.floor(isleGo() + 1e-6) - 1;
  if (!Pir.busy) { Pir.wait = (Pir.wait || 0) + dt; if (w >= 0 && Pir.wait > (run.seen['pir' + w] ? 32 : 4) && d > 340) { run.seen['pir' + w] = 1; Pir.start(w, p); say('空賊団だ!', 2, 1); Snd.fx('bad'); Radio.call('pir', Pir.line(w), true); if (!run.seen.pirate) { run.seen.pirate = 1; Radio.call('op', document.body.classList.contains('touch') ? 'まっすぐ飛ぶと撃たれるよ、曲がりつづけて! 建物のかげも盾になる。「信号弾」で撃ち返して!' : 'まっすぐ飛ぶと撃たれるよ、曲がりつづけて! 建物のかげも盾になる。Fの信号弾で撃ち返して!', true); } } }
  else if (Pir.phase < 3 && (d < 170 || (Pir.phase === 2 && Pir.t > 26))) Pir.leave();
  const r = Pir.step(dt, p, st, pirCb); st.foes = Pir.all; if (r === 'hit' || r === 'boom') { hurt(); p.inv = 2.6; if (mode !== 'play') return; } if (r === 'clear' || r === 'gone') Pir.wait = 0; if (r === 'clear') { if (p.hp < HP) { p.hp++; hud(true); } say('空賊団を追いはらった! 機体を修理', 2.2, 1); Radio.call('pir', 'お、おぼえてろよお!', true); }
}
const _a = V3(0, 0, 0), _b = V3(0, 0, 0), ZERO = V3(0, 0, 0);
const fwd = (s, k = 1) => { const a = st.yaw(s), t = st.free ? 0 : st.tilt(s), c = Math.cos(t) * k; return V3(Math.sin(a) * c, Math.sin(t) * k, -Math.cos(a) * c); };
function stepFlares(dt) {
  cool -= dt; for (const f of flares) {
    if (!f.on) continue; f.t += dt; f.s += (p.sp + 210) * dt; let end = f.t > 1.6;
    if (f.o) { const k = clamp(1 - (f.o.s - f.s) / f.d0, 0, 1); f.x = lerp(f.x0, f.o.x, k); f.y = lerp(f.y0, f.o.y, k) + Math.sin(k * Math.PI) * 2.5; if (k >= 1) { end = true; const o = f.o; o.got = true; run.got++; o.m.userData.f.visible = o.m.userData.q.visible = true; st.pos(o.s, o.x, o.y, _a); sparks.burst(_a, '#ffd9a0', 26, 22, .8, ZERO); Snd.fx('light'); pop(); check(); } }
    st.pos(f.s, f.x, f.y, _a); f.m.position.copy(_a); f.tr.push(_a, V3(0, 1, 0)); if (end) { f.on = false; f.m.visible = f.tr.mesh.visible = false; if (f.o) f.o.aim = null; }
  }
}
function check() { if (!run.done && run.got >= st.def.need) { run.done = true; say(st.free ? '全員そろった! 港のあかりへ帰ろう' : st.def.id === 'mega' ? '六人の依頼がそろった! 谷間へ急げ' : '任務達成! このままゴールへ', 3, 1); Snd.fx('ok'); } }

const ACT = () => stageNo >= 4; /* 物語の一本道(第1幕、第2幕) */
/* ---------- 1ステップ ---------- */
function step(dt, inp) {
  const D = st.def, playing = mode === 'play'; time += dt; run.t += playing ? dt : 0;
  const rush = st.def.id === 'mega' && p.s > st.len - 440; if (rush && playing && !run.seen.rush) { run.seen.rush = 1; say('外の光だ!', 2.4, 1); Radio.call('op', '出口の光だ! 閉じきる前に、まっすぐ抜けて!'); Snd.fx('wind'); }
  const heist = st.heist && p.s > st.heist && playing, boost = !(heist && (Gang.h < 0 || Gang.hold)) && (rush || inp.boost); p.gust = Math.max(0, p.gust - dt); p.boost = boost;
  if (st.free) { freeStep(dt, inp, playing); return; }
  const ramp = D.id === 'mega' ? lerp(.8, 1.3, clamp(p.s / st.len, 0, 1)) * lerp(.55, 1, clamp(p.s / 380, 0, 1)) : st.pod ? lerp(.92, 1.2, clamp(run.got / (D.need - 1), 0, 1)) : st.chase ? lerp(.92, 1.2, clamp(p.s / st.len, 0, 1)) : 1; /* 街は、進むほど速くなる */
  const target = D.speed * ramp * (rush ? 1.7 : boost ? (ACT() ? 1.8 : 1.55) : 1) * (p.gust > 0 && !rush ? 1.14 : 1) * (p.inv > .9 ? .72 : 1) * (1 - (st.tilted ? .16 : .25) * Math.sin(st.slope(p.s))) + (boost ? 56 * run.oc : 0), top = heist && !boost && (Gang.h < 0 || Gang.hold) ? 118 : ACT() ? Math.min(target, 182 + 56 * run.oc) * (st.loop && boost && p.gust > 0 ? (run.oc ? 1.05 : 1.1) : 1) : target; p.sp += (top - p.sp) * Math.min(1, dt * 2.4);
  const s0 = p.s, K = st.turn ? st.turn(p.s) : 0; p.s += p.sp * dt / (1 - K * p.x); /* 曲がり角は、内側ほど近道 */ if (K) p.x -= K * p.sp * 6.5 * dt; /* 外へふくらむ力 */ const hn = ACT() ? clamp(p.sp / 125, 1, 1.35 + .4 * run.oc) : 1; /* 速いほど、よける動きも速くする */ p.vx += (inp.x * 34 * hn - p.vx) * Math.min(1, dt * 7 * hn); p.vy += (inp.y * 29 * hn - p.vy) * Math.min(1, dt * 7 * hn);
  p.x += p.vx * dt; p.y += p.vy * dt; if (Math.abs(p.x) > LIMX) { p.x = Math.sign(p.x) * LIMX; p.vx *= .5; } if (p.y < YMIN) { p.y = YMIN; p.vy = Math.max(0, p.vy); } if (p.y > YMAX) { p.y = YMAX; p.vy = Math.min(0, p.vy); }
  p.bank = inp.bank; const tr = inp.bank ? inp.bank * Math.PI / 2 : p.vx * .021; p.roll += (tr - p.roll) * Math.min(1, dt * 10); p.inv = Math.max(0, p.inv - dt);
  st.update(p.s, time); if (mode === 'cross' && st.chase) st.chase.step(dt, p, time, D.speed, chaseCb); if (!playing) return;
  if (D.id === 'mega' && !run.seen.tunnel && p.s > st.tunnel - 60) { run.seen.tunnel = 1; Snd.fx('wind'); Radio.call('op', '谷間へ抜ける古いトンネルだ! ずっと下り坂、どんどん速くなるよ!'); }
  if (D.id === 'mega') { const t = st.tilt(p.s); // 昇る、降りるの合図
    if (!run.seen.up && t > .3) { run.seen.up = 1; say('上昇!', 1.8, 1); Snd.fx('wind'); Radio.call('op', '道が上へのびてる! ビルの壁にそって、一気に昇るよ!'); }
    if (!run.seen.dive && run.seen.up && t < .35 && p.s > 1200) { run.seen.dive = 1; say('急降下!', 1.8, 1); Snd.fx('wind'); Radio.call('op', '頂上だ! 今度は、ずーっと下まで降りていくよ!'); } }

  if (st.loop) { const L = p.s >= st.len ? Math.floor((p.s - 400) / st.loop) * st.loop : 0; for (const [h, d] of st.hairpins) { const e = h + L - p.s; if (e > 0 && e < 210 && run.hp !== h + L) { run.hp = h + L; say(d > 0 ? '右ヘアピン! 内側を攻めろ' : '左ヘアピン! 内側を攻めろ', 1.7, 1); Snd.fx('beep'); if (!run.seen.hairpin) { run.seen.hairpin = 1; Radio.call('op', '急な曲がり角! 内側を飛べば近道だよ。空賊隊員との差をつめるチャンス!', true); } } } }
  if (st.loop) { const t = st.tilt(p.s), k = t > .3 ? 1 : t < -.3 ? -1 : 0; if (k && k !== run.dir) { run.dir = k; if (msgT < .8) say(k > 0 ? '上昇!' : '急降下!', 1.5, 1); Snd.fx('wind'); } }

  /* 当たり判定: 翼の線上の5点と障害物の距離 */
  const c = Math.cos(p.roll) * 1.65, q = -Math.sin(p.roll) * 1.65;
  for (const o of st.obs) {
    if (o.s - o.d - 1.5 > p.s) break; if (o.s + o.d + 1.5 < s0) { if (o.min > 0 && !o.hit && !o.told) { o.told = 1; if (o.min < 3.3) { run.near++; Snd.fx('near'); say('すれすれ!', 1); } } continue; }
    let d = 99; for (let i = -2; i <= 2; i++) d = Math.min(d, o.sdf(p.x + c * i, p.y + q * i)); d -= .55; if (!o.min || d < o.min) { o.min = Math.max(d, .001); o.told = 0; }
    if (d < 0 && !o.hit) { o.hit = 1; if (p.inv <= 0) hurt(o); if (mode !== 'play') return; }
  }
  for (const o of st.items) {
    if (o.s < s0 - 4 || o.got || o.type === 'beacon') continue; if (o.s > p.s + 3) break; const d = Math.hypot(o.x - p.x, o.y - p.y);
    if (d < (o.type === 'ring' ? 6.2 : 5.2)) {
      o.got = true; st.pos(o.s, o.x, o.y, _a); const b = fwd(p.s, p.sp * .75);
      if (o.type === 'wind') { p.gust = 1.3; Snd.fx('wind'); sparks.burst(_a, '#fffbe6', 12, 12, .5, b); }
      else { run.got++; Snd.fx('get', run.got); sparks.burst(_a, o.type === 'ring' ? '#e8fbfa' : '#fdf0d2', 24, 18, .7, b); sparks.burst(_a, '#ee8b6f', 10, 14, .6, b); pop(); check(); if (st.def.id === 'mega' && run.got <= 6) { const k = KIDS[run.got - 1]; Radio.call(k.i ?? run.got - 1, `「${k.ph}」`, st.ways.some(w => w.k === 'shutter' && w.s - p.s < 345 && w.s > p.s - 200)); } }
    }
  }
  if (D.id === 'mega') { // せり上がる板は、動きだす前に通信係が知らせる
    let j = 0; for (const w of st.ways) if (w.k === 'shutter') { const key = 'lift' + j++, d = w.s - p.s; if (run.seen[key] || d < 0 || d > (j === 1 ? 240 : 340)) continue; run.seen[key] = 1; const l = st.lifts.find(q => q.s > w.s), n = st.lifts.find(q => q.s > l.s), way = l.lo > n.lo ? 'はじめは高く、次は低く!' : 'はじめは低く、次は高く!'; Snd.fx('light');
      Radio.call('op', key === 'lift0' ? '気をつけて! この先、左右や上下から壁が出てくる! 赤くそまったところをよけて!' : 'また壁が来るよ! 高さに気をつけて。' + way); }
  }
  if (D.id === 'mega') { let j = 0; for (const w of st.ways) if (w.k === 'shutter') { const key = 'sec' + j; if (!run.seen[key] && w.s > p.s && (j ? w.s - p.s < 190 : p.s > 950)) { run.seen[key] = 1; Radio.call('sec', GUARD[Math.min(j, 6)], true); } j++; } if (!run.seen.last && p.s > st.len - 660) { run.seen.last = 1; Radio.call('sec', '出口を封鎖する! 全隔壁、閉鎖!'); } }
  for (const w of st.ways) if (w.k && !run.seen[w.k] && w.s > p.s && w.s - p.s < 175) { run.seen[w.k] = 1; if (msgT < .5) say((w.k === 'slit' && document.body.classList.contains('touch')) ? 'すきまが狭い。「傾ける」を押し続けろ' : w.k === 'slit' ? 'すきまが狭い。Shiftか右クリックで機体をかたむけろ' : TIPS[w.k], 2.1); }
  if (st.chase) { const k = st.chase.step(dt, p, time, D.speed * ramp, chaseCb); if (k) rescued(k); Gang.showPart(st.chase.kids[0].got > 0); if (heist) { Gang.heist(dt, p, st, time, st.chase.kids[0].got > 0, heistCb); Gang.showPart(st.chase.kids[0].got > 0 && !Gang.took); } }
  if (st.pod) { st.pod.step(dt, p, time, D.speed, null); if (!run.seen.go) { run.seen.go = 1; Radio.call('ace', '野郎ども、足止めしろ! ラッシュの街で、もまれてな!'); } const r = Gang.step(dt, p, st, time, D.speed * ramp, run.kill, run.seen, gangCb); if (r === 'hit') { hurt(); if (mode !== 'play') return; } else if (r === 'clear') { if (story) cross(); else finish(); return; } }
  findLock(); stepFlares(dt);
  if (st.loop) { if (p.s > run.ckN) { run.ckS = run.ckN; run.ckN = st.nextCheck(run.ckS); if (p.hp < HP) { p.hp++; hud(true); } if (msgT < .3) say('中間地点 機体を修理', 1.6); } }
  else if (run.ck < 2 && p.s > st.checks[run.ck + 1]) { run.ck++; run.ckGot = run.got; if (p.hp < HP) p.hp++; say('中間地点 機体を修理', 1.8); Snd.fx('wind'); hud(true); }
  if (!st.loop && p.s > st.len) { if (story && !st.pod) cross(); else finish(); }
}
/* 谷間の追いかけっこ */
const KSAY = ['助かったあ! 見て、伝説のパーツを見つけたんだ!', '看板だらけで、こわかったです……。助かりました!', 'ビルの谷間で追いかけっこ、ちょっと楽しかった!'];
const chaseCb = {
  spot(k) { say(`${k.n}を発見!`, 2, 1); Snd.fx('light'); Radio.call('op', k.j ? `前にいるのは${k.n}! ${k.j === 1 ? '速いよ、見失わないで!' : 'この子で最後! 追いかけて!'}` : `いた、${k.n}だ! あの子のあとを追えば、安全に抜けられるよ!`); },
  pace(k) { say('横に並んで!', 1.6, 1); }, flee(k) { say(`${k.n}が先へ!`, 1.4, 1); Snd.fx('wind'); Radio.call(k.i, 'わああ、ジェットパックが止まらないよお!'); }
};
function rescued(k) {
  run.got++; seats[k.i].visible = true; if (p.hp < HP) p.hp++; Snd.fx('light'); st.pos(k.s, k.x, k.y, _a); const b = fwd(p.s, p.sp * .8); sparks.burst(_a, k.c, 26, 20, .9, b); sparks.burst(_a, '#fdf0d2', 20, 16, .7, b); say(`${k.n}を救出!`, 1.8, 1); Radio.call(k.i, KSAY[k.j]);
  if (run.got === 1) Radio.call('op', 'その調子! ほかの子も、ジェットパックが止まらなくなってるみたい。', true); pop(); if (run.got >= st.def.need && !run.done) { run.done = true; Snd.fx('ok'); Radio.call('op', '三人そろった! このまま谷を抜けて!', true); }
}
/* 自由飛行(迷子の島) */
function freeStep(dt, inp, playing) {
  if (mode === 'eaten' || mode === 'lost') { eatStep(dt); return; } p.inv = Math.max(0, p.inv - dt); st.aim = playing ? sel || (run.done ? st.gate : null) : null; st.update(p.s, time); const W = st.wake; if (W && playing && run.done && (run.ct -= dt) <= 0) { calmed(); return; } if (W) { const w = W.step(dt, time, p, playing, st.orbit, st.leave, wakeCb); if (playing && w) { if (w === 'over') { swallowed(); return; } hurt(); p.inv = 2.4; if (w === 'vort') { say('渦からはなれて!', 1.6, 1); p.y += 4; } if (mode !== 'play') return; } } const hr = mode === 'title' ? 0 : W ? (W.done ? 1 : .4 + .3 * W.g) : isleGo() / 6; if (Math.abs(hr - st.hour) > .001) { st.hour += clamp(hr - st.hour, -dt * .5, dt * .035); setHour(st.hour, post.u.uInk.value); } st.lamp.uniforms.uA.value = .12 + U.uNight.value * .95; const r = flyStep(st, p, inp, dt, playing); if (playing && !W) { pirates(dt); if (mode !== 'play') return; } if (!r) return;
  if (r === 'loop') { say('宙返り!', 1.2, 1); Snd.fx('wind'); } else if (r === 'low' || r === 'high') { if (msgT < .3) say(r === 'low' ? '高度が足りない。上を押しながら!' : 'これ以上は昇れない。下を押しながら!', 1.4); } else if (r === 'hit') hurt(); else if (r === 'edge') { if (msgT < .3) say('この先は外海。風に押し戻される', 1.5); }
  else if (r === 'wind') { p.gust = 1.6; p.sp += 14; Snd.fx('wind'); sparks.burst(st.pos(p.s, 0, p.y, _a), '#fffbe6', 12, 12, .5, fwd(p.s, p.sp * .75)); }
  else if (r.dev) lit(r.dev); else if (r === 'goal') { if (W) return; if (run.done) homecoming(); else if (msgT < .3 && run.t > 4) { msgT = 2; Radio.call('op', `まだ${6 - run.got}人、むかえを待ってるよ。`); } }
  else if (r.kid) { const k = r.kid, g0 = isleGo(); run.got++; const g1 = isleGo(), left = 6 - run.got, at = n => g0 < n && g1 >= n; Pir.wait = 0; Pir.leave(); seats[k.i].visible = true; if (p.hp < HP) p.hp++; ckp = { px: k.x, pz: k.z, y: Math.min(440, Math.max(st.H(k.x, k.z) + 110, ...[0, 1, 2, 3, 4].map(q => st.top(k.x + Math.sin(p.yaw) * q * 40, k.z - Math.cos(p.yaw) * q * 40) + 22))), yaw: p.yaw }; Snd.fx('light'); _a.set(k.x, k.y + 4, k.z); sparks.burst(_a, k.c, 26, 20, .9, fwd(p.s, p.sp * .7)); sparks.burst(_a, '#fdf0d2', 20, 16, .7, fwd(p.s, p.sp * .7)); Radio.call(k.i, k.say); if (run.got === carry + 1 && left) Radio.call('op', 'マンタが前に出た! ほかの子のところへ、案内してくれるみたい!', true); if (at(2) && left) Radio.call('op', '街の吹雪が、ここまで追ってきた! 遠くが見えなくなるから、マンタについていって!', true); if (at(3) && left) Radio.call('op', `日が暮れてきたね。あと${'一二三四五'[left - 1]}人、たのんだよ。`, true); if (run.got === 6) Radio.call('op', '六人そろった! 灯台のあいだを通って、港へ帰ろう。', true); pop(); check(); if (sel === k) { sel = null; pickSel(); } }
}
/* ---------- 第4幕 ---------- */
const wakeCb = {
  warn(s) { Snd.fx('roar'); shake = calm ? .15 : .6; say(s > 1 ? 'もう時間がない!' : '主が降りてくる!', 2.2, 1); Radio.call(s > 1 ? 'ace' : 'op', s > 1 ? 'まずい、のみこまれるぞ! いちばん近い装置へ急げ!' : '主が、だんだん降りてきてる! 急いで次の装置へ!'); },
  pull() { if (!run.seen.pull) { run.seen.pull = 1; Radio.call('op', '渦に吸いこまれる! 外へ逃げて!'); } if (msgT < .2) say('吸いこまれる!', .6); },
  mark() { Snd.fx('beep'); if (!run.seen.bolt) { run.seen.bolt = 1; Radio.call('op', '赤い柱は、雷が落ちる場所! まっすぐ飛ばずに、横へよけて!'); } else if (msgT < .3) say('雷! 横へ!', .9); },
  skim(up) { if (msgT < .2) say(up > 0 ? '主の背中だ!' : '主のおなかだ!', .8); },
  hint(d) { const k = 'hint' + d.i; if (run.seen[k]) return; run.seen[k] = 1; const L = { 0: '大きな気球だ! ぶらさがってる輪をくぐって!', 1: '灯台のてっぺんに輪があるよ。高さを合わせて!', 2: '街の真ん中、大通りの交差点! ビルのあいだへ降りて、低く抜けて!', 3: '高速機が輪を引いて飛んでる! 加速して、うしろから追いついて!', 4: '海の上の洞窟だ! 中に輪がある。海面すれすれで、まっすぐ飛びこんで!', 5: '主の背中が見えた! 上へ昇って、輪をくぐって!' }; Radio.call('op', L[d.i], true); },
  strike(d) { if (d < 420) { Snd.fx('slam'); shake = Math.max(shake, (calm ? .1 : .5) * (1 - d / 420)); } }
};
/* のみこまれた: 島も機体もすべて主の口へ吸いこまれ、真っ黒になって、選ぶ画面へ */
let eatL = null, eatK = 0;
function swallowed() {
  go('eaten'); Snd.fx('roar'); Snd.fx('suck'); $('msg').className = ''; msgT = 0; sel = null; const w = $('white'); w.style.transition = 'none'; w.style.opacity = .85; void w.offsetWidth; white(false, .6);
  st.wake.cut(6); Object.assign(p, { px: -40, pz: 1150, y: 256, yaw: 0, yr: 0, pitch: 0, roll: 0, loop: 0, vx: 0, vy: 0, inv: 0, boost: false }); for (const t of [...tips, scarf]) t.reset(); p.hist.length = 0; eatK = 0;
  eatL = []; st.group.traverse(m => { if (m.frustumCulled) { eatL.push(m); m.frustumCulled = false; } }); /* 画面の外のものも、頭の上を飛んでいく */
}
function eatStep(dt) {
  if (mode === 'lost') return; const W = st.wake, M = U.uMouth.value; st.aim = null; st.update(p.s, time); W.step(dt, time, p, false, null, null, wakeCb); W.mouth(M); const t = W.t, u = clamp((t - .7) / 4.3, 0, 1); U.uSuck.value = u * (.55 + .45 * u);
  const k = Math.pow(smooth(3.3, 5.3, t), 1.8), sh = smooth(.5, 3.3, t); p.px = lerp(-40 + Math.sin(t * 9) * .5 * sh, M.x, k); p.y = lerp(256 + Math.sin(t * 7) * .6 * sh, M.y, k); p.pz = lerp(1150 - sh * 8, M.z, k); p.roll = Math.sin(t * 6) * .22 * sh + k * 9; p.pitch = .12 * sh + k * 1.2; plane.scale.setScalar(1 - .75 * k); plane.visible = k < .985;
  $('black').style.opacity = Math.max(.4 * smooth(2.6, 5, t), smooth(5.7, 6.8, t)); if (eatK < 1 && t > 3.3) { eatK = 1; Snd.fx('roar'); } if (t > 7.6) { $('loP').textContent = run.got ? `主が、島も空もすべてのみこみました。起動した装置は${run.got}基。最後に起動した装置から、もう一度挑めます。` : '主が、島も空もすべてのみこみました。島の入口から、もう一度挑めます。'; Snd.hush = true; go('lost'); }
}
function spit() { if (!eatL) return; for (const m of eatL) m.frustumCulled = true; eatL = null; U.uSuck.value = 0; Snd.hush = false; plane.scale.setScalar(1); plane.visible = true; $('black').style.opacity = 0; if (st.wake) st.wake.cut(-1); }
function crash(a, b) { $('crT').textContent = a || '不時着'; $('crP').textContent = b || (st.wake ? '機体を直して、最後に起動した装置(まだなら島の入口)から再開できます。' : '機体を直して、最後に通った中間地点(まだなら出発地点)から再開できます。'); go('crash'); }
/* 制御装置の輪をくぐった */
function lit(d) {
  const W = st.wake, k = d.kid; W.light(d); run.got++; if (p.hp < HP) p.hp++; Snd.fx('light'); Snd.fx('ok'); ckp = { px: d.x, pz: d.z, y: Math.max(d.ck, st.H(d.x, d.z) + 110, ...[0, 1, 2, 3, 4].map(q => st.top(d.x + Math.sin(p.yaw) * q * 40, d.z - Math.cos(p.yaw) * q * 40) + 22)), yaw: p.yaw };
  _a.set(d.x, d.y, d.z); sparks.burst(_a, '#a5fff2', 34, 26, 1, fwd(p.s, p.sp * .7)); sparks.burst(_a, '#fdf0d2', 20, 18, .8, fwd(p.s, p.sp * .7)); pop(); if (sel === d) sel = null; const left = 6 - run.got, fresh = !k.got;
  if (fresh) { k.got = true; seats[k.i].visible = true; } say(fresh && left ? `${d.n}の装置を起動! ${k.n}も救出!` : left ? `${d.n}の装置を起動! ${run.got} / 6` : '六つの装置が、すべて起動!', 2, 1); Radio.clear(); if (fresh) Radio.call(k.i, k.say);
  if (!left) { run.done = W.done = true; Snd.fx('roar'); run.ct = calm ? 1.2 : 2.6; return; }
  const T1 = { 1: ['ace', 'いいぞ、主の動きが鈍った! おれがおとりになる、次の装置へ行け!'], 2: ['op', 'その調子! 装置が動くたび、主を押しもどせるよ。'], 3: ['op', '半分まで来た! 光の鎖が、主をつなぎとめてる!'], 5: ['ace', '光の鎖が、主を引きおろした! 最後の装置は、主の背中だ。上から乗りうつれ!'] }[run.got]; if (T1) Radio.call(...T1, true); if (left === 1) setTimeout(() => { if (mode === 'play' && st.wake && !run.done) say('主の背中へ!', 2.6, 1); }, 2100); pickSel();
}
const markCut = n => () => { st.wake.cut(n); document.body.classList.toggle('mark', n === 4); if (n === 1) setTimeout(() => { if (mode === 'tale' && st.wake && st.wake.shot === 1) Snd.fx('roar'); }, 4200); if (n === 2) Snd.fx('roar'); if (n === 3) Object.assign(p, { px: -300, pz: 1500, y: 190, yaw: .1, yr: 0, roll: 0, pitch: 0 }); if (n === 4) st.wake.mk = 0; };
const AWAKE = () => { const L = save.d.kids || [0, 1, 2], k = L.includes(2) ? 2 : L.length ? L[0] : 'op'; return [
  ['op', '迷子の島の沖だ。……いた、黒いエース! パーツが、光ってる!', markCut(0)], ['ace', 'ついに手に入れたぞ、伝説のパーツ! これで月の扉がひらく。月の宝は、おれのものだ!'], ['ace', '……おい、見ろ。月が……まばたき、した?', markCut(1)],
  [k, '月じゃない……。あれ、目だよ! 大きな大きな、マンタの目!'], ['op', '空の主だ! みんな、ずっと主の目を見あげてたんだ……! 島が吸いあげられてる。世界ごと、のみこまれる!', markCut(2)],
  ['ace', '……おれは、なんてことをしちまったんだ。こんなつもりじゃ、なかった。', markCut(3)], ['ace', 'すまない、郵便屋。島には、主をねむらせる制御装置が六つある。古い星図で見たんだ。'],
  ['ace', '地図に、しるしを付ける。気球、灯台、街の真ん中、飛びまわる高速機、海の洞窟。……最後は、主の背中だ!', markCut(4)], ['op', '六つの輪をくぐって、装置を起動しよう! のみこまれる前に、急いで!']]; };
const CALMED = () => [['op', '六つとも動いた! ……主が、しずかになっていく。', () => { st.wake.cut(5); st.hour = Math.max(st.hour, .7); }], [5, 'こわい目じゃ、なくなりました。……ねむかっただけ、なのかも。'], ['ace', '……悪かった、郵便屋。ソラ、お前のパーツだ。返すよ。', () => { Snd.fx('light'); Gang.showPart(true); }], [0, 'ぼくの伝説のパーツ! ……うん、ゆるしてあげる!'], ['op', 'さあ、みんなで港へ帰ろう!']];
function calmed() { tale(CALMED(), () => { st.wake.cut(-1); homecoming(); }); }
function enterWake(e) {
  const v = e === 'cont' ? 0 : 150; story = true; save.d.story = 'wake'; save.put(); begin(7, ISLE_IN()); const play = () => white(true, .35, () => { if (st !== isle || !st.wake || mode === 'title') { white(false, .3); return; } document.body.classList.remove('mark'); st.wake.reset(); place(0); if (v) { p.sp = v; p.pitch = .05; } go('play'); pickSel(); hud(true); say(st.def.mission, 3.4, 1); for (let i = 0; i < 2; i++) tick(1 / 60); white(false, 1); V.focus();
    const rest = st.kids.filter(k => !k.got).map(k => k.n); Radio.call('op', rest.length ? `矢印のほうに装置があるよ。${rest.join('、')}も、装置のそばを逃げまわってる! 加速して急ごう!` : 'エンジンは、オーバークロックのまま! 加速して、矢印の装置へ急ごう!'); Radio.call('op', document.body.classList.contains('touch') ? 'ここは広い空だ。ドラッグしながら「宙返り」を押せば、くるっと一回転できるよ!' : 'ここは広い空だ。方向キーを押しながらAで、宙返りができるよ!', true); });
  say('', 0); if (e === 'cont') { play(); return; } tale(AWAKE(), play); for (let i = 0; i < 2; i++) tick(1 / 60); setTimeout(() => white(false, 1.2), 80);
}
/* ---------- 物語 ---------- */
const PROLOGUE = [['op', 'もしもし、聞こえる? こちら郵便局の通信係。'], ['op', '六人の子が帰れなくなってる。街の外の十龍の谷間と、その先の島にいるらしい。親ごさんたちから、救出依頼が出てるんだ。'], [5, '「ジェットパックで飛んだきり、戻らないんです。マンタに追われていたって……。お願い、助けて!」'], ['sec', 'こちら警備局。猛吹雪のため、街の隔壁をすべて閉鎖する。'], ['op', 'たいへん! 閉じこめられる前に街を抜けて、谷間へ飛んで!'], ['op', '親ごさんたちが、街の空に依頼書を上げてくれてる。飛びながら受け取って!']];
const LEAVE = () => { st.leave = time; Snd.fx('light'); }, FAREWELL = [[3, 'あ、マンタたちが並んだ! 空へ帰るんだね。', LEAVE], [2, '月のほうへ飛んでいく……。ばいばい、またね!']];
const BYE = [[3, 'あ、マンタたちが並んだ! 大きいマンタのところへ、帰るんだね。'], [2, 'おやすみなさい。……また、お月さまになって、見ててね!']];
const EPILOGUE = () => [['op', 'おかえり! 港のあかり、ちゃんと見えてるよ。'], [0, 'あそこ、うちの窓! あかりがついてる!'], ['ace', '主も、空でねむりなおすとさ。……おれも、まっとうな運び屋からやりなおすか。'], [1, '「ハル! みんな! おかえり! ……郵便屋さん、本当にありがとう」'], ['sec', '警備局だ。吹雪はやんだ。隔壁を開けて、帰りを待っている。'], ['op', '六人の依頼、ぜんぶ救出完了! おつかれさま、郵便屋さん。'], ...BYE];
let lines = [], after = null;
function tale(L, cb) { Radio.clear(); lines = [...L]; after = cb; go('tale'); nextLine(); }
function nextLine() { if (mode !== 'tale') return; if (!lines.length) { Radio.clear(); const f = after; after = null; if (f) f(); return; } const l = lines.shift(); Radio.show({ who: l[0], text: l[1] }); if (l[2]) l[2](); }
function tapLine() { if (Radio.now && Radio.typing) Radio.finish(); else nextLine(); }
$('tale').addEventListener('click', e => { if (e.target.id !== 'skip') tapLine(); }); $('skip').onclick = () => { lines = []; nextLine(); };
function white(on, sec, cb) { const w = $('white'); w.style.transition = `opacity ${sec}s`; w.style.opacity = on ? 1 : 0; if (cb) setTimeout(cb, sec * 1000 + 40); }
function startStory() { story = true; white(true, .5, () => { if (!isle) isle = buildIsle(STAGES[3]); Wk(); setStage(4); for (const i of [5, 6]) ready[i] ||= buildStage(STAGES[i]); /* 次の幕を先に組んでおく */ place(330); white(false, 1.2); tale(PROLOGUE, () => white(true, .4, () => { begin(4); V.focus(); white(false, .7); const T0 = document.body.classList.contains('touch'); Radio.call('op', T0 ? '画面をドラッグして操縦、右下の「加速」でスピードを上げて!' : '方向キーかマウスで操縦、スペースキーで加速だよ!'); Radio.call('op', '依頼書は赤い輪が目じるし。あの子たちの居場所が書いてあるよ!', true); })); }); }
/* 隧道の光を抜けて島へ。白くなったあいだに世界を入れ替える */
function cross() { const i = stageNo; if (i === 5) { save.d.kids = st.chase.kids.filter(k => k.got).sort((a, b) => a.got - b.got).map(k => k.i); save.d.robbed = true; } go('cross'); Snd.fx('ok'); white(true, i === 6 ? .45 : .3, i === 4 ? enterGorge : i === 5 ? enterRush : enterWake); }
/* 奪われたパーツを追って、そのまま第3幕へ */
function enterRush(e) { const v = e === 'cont' ? 0 : p.sp; story = true; save.d.story = 'rush'; save.put(); begin(6); if (v) p.sp = v; say('ラッシュアワー', 3, 1); for (let i = 0; i < 2; i++) tick(1 / 60); setTimeout(() => { white(false, .9); V.focus(); }, 60); }
/* 街の出口から、速さをそのままに十龍の谷間へ */
function enterGorge(e) { const v = e === 'cont' ? 0 : p.sp; story = true; save.d.story = 'gorge'; save.put(); begin(5); if (v) p.sp = v; say('十龍の谷間', 3, 1); for (let i = 0; i < 2; i++) tick(1 / 60); setTimeout(() => { white(false, .9); V.focus(); }, 60); Radio.call('op', v ? '街を抜けた! ここが十龍の谷間。ソラたち三人が、この先を逃げてる!' : 'ここが十龍の谷間。ソラたち三人が、この先を逃げてる!'); }
const ISLE_IN = () => ({ px: -200, pz: 2060, y: 118, yaw: .05 }), kidNames = L => L.map(i => KIDS[i].n).join('と');
function homecoming() { Pir.reset(); setTimeout(() => { if (st.orbit) storm = 0; }, 500); st.orbit = { x: HARB.x - 70, z: HARB.z - 90, r: 62, up: 46 }; white(true, .5, () => { if (!st.free || mode === 'title' || mode === 'play') { white(false, .3); return; } Object.assign(p, { px: HARB.x - 132, pz: HARB.z - 90, yaw: 0, y: 44, pitch: 0, loop: 0, yr: .5, roll: .5 }); for (const t of [...tips, scarf]) t.reset(); st.hour = 1; setHour(1, post.u.uInk.value); white(false, 1.4); }); tale(story ? EPILOGUE() : [['op', 'おかえり! 六人とも、無事に助けたね。'], ...(st.wake ? BYE : FAREWELL)], () => { if (st.leave === null) LEAVE(); if (story) { save.d.story = 'done'; save.put(); } if (st.wake) ending(); else finish(); }); }
/* エンディング: マンタの編隊が空に消え、主が目をとじて月にもどり、お礼の文字が浮かぶ */
function ending() { Snd.tune = 8; $('end').className = ''; $('endB').textContent = 'とばす'; go('ending'); }
$('endB').onclick = () => { if (mode === 'ending') { Snd.fx('ui'); finish(); } };
function endStep(dt) {
  const u = time - st.leave, E = $('end').classList; if (u > 9.8 && !E.contains('a')) { E.add('a'); Snd.fx('ok'); } if (u > 19 && !E.contains('b')) { E.add('b'); $('endB').textContent = '飛行の記録へ'; $('endB').focus({ preventScroll: true }); }
  if (u > 1.5 && u < 20) for (const k of st.kids) if (Math.random() < dt * 9) sparks.add(k.rp, V3((Math.random() - .5) * 3, -1.5, (Math.random() - .5) * 3), Math.random() < .5 ? '#fff3c8' : '#c9f4ff', .8 + u * .09, 2.2);
}
const goals = () => st.wake ? st.wake.devs : st.kids;
function pickSel() { let b = 1e9; sel = null; for (const k of goals()) if (!k.got && !k.lock) { const d = Math.hypot(k.x - p.px, k.z - p.pz); if (d < b) { b = d; sel = k; } } }
function openMap() { if (!st.free) return; $('mapT').textContent = st.wake ? '黒いエースの赤いしるしが、制御装置の場所です。押すと、画面の矢印がそこへ案内します。紫の円は渦。' : '子の印を押すと、画面の矢印がその子を案内します。'; go('map'); paintMap(); $('mapGo').focus(); }
function paintMap() { const c = $('mapC'), n = Math.round(Math.min(c.clientWidth, 640) * Math.min(2, devicePixelRatio || 1)); if (c.width !== n) c.width = c.height = n; drawMap(c.getContext('2d'), n, st, p, sel, 0, time); }
$('mapC').addEventListener('click', e => { const r = $('mapC').getBoundingClientRect(), x = ((e.clientX - r.left) / r.width * 2 - 1) * ISLE_HALF, z = ((e.clientY - r.top) / r.height * 2 - 1) * ISLE_HALF; let b = 330; for (const k of goals()) if (!k.got && !k.lock) { const d = Math.hypot(k.x - x, k.z - z); if (d < b) { b = d; sel = k; } } Snd.fx('ui'); paintMap(); });
function hurt() {
  p.hp--; if ((st.pod || st.wake) && run.done) p.hp = Math.max(1, p.hp); /* 決着のあとは落ちない */ run.hits++; p.inv = 1.7; shake = calm ? .3 : 1; post.u.uHit.value = 1; Snd.fx('hit'); st.pos(p.s, p.x, p.y, _a); sparks.burst(_a, '#e2705c', 16, 24, .9, fwd(p.s, p.sp * .8)); sparks.burst(_a, '#f6ead0', 16, 24, .8, fwd(p.s, p.sp * .8)); hud(true);
  if (p.hp === 1 && (story || st.free)) Radio.call('op', '機体がもたないよ、無理しないで!');
  if (p.hp <= 0) { plane.visible = false; sparks.burst(_a, '#fdf3e0', 50, 30, 1.6, ZERO); crash(); }
}
function finish() {
  const ok = run.got >= st.def.need, marks = [ok, ok && run.hits <= 1, ok && (st.free ? run.t < (st.wake ? 120 : 300) : run.near >= 6)], id = st.def.id; go('result'); Snd.fx(ok ? 'ok' : 'bad');
  $('rT').textContent = ok ? (st.wake ? '主を鎮めた' : st.pod ? '撃退完了' : st.free || st.chase ? '救出完了' : '配達完了') : '任務未達成'; $('rS').textContent = ok ? (st.wake ? '六つの制御装置を動かして主を鎮め、六人の子とあかりの港に帰ってきました。' : st.free ? '六人とも助け出し、あかりの港に帰ってきました。' : st.chase ? '三人を助けましたが、伝説のパーツを黒いエースに奪われました。' : st.pod ? '空賊隊員を全員やっつけて、黒いエースの行き先をつかみました。' : st.def.name + 'を飛びきりました。') : st.pod ? `あと${st.def.need - run.got}機に逃げられました。加速して近づくと、子どもたちが機銃で撃ってくれます。` : st.chase ? `あと${st.def.need - run.got}人、追いつけませんでした。もう一度飛んでみましょう。` : `${st.def.unit}があと${st.def.need - run.got}つ足りませんでした。もう一度飛んでみましょう。`;
  const lab = [st.wake ? '装置をすべて起動' : st.pod ? '全機撃退' : st.free || st.chase ? '全員救出' : '任務達成', '被弾1回以下', st.wake ? '2分以内' : st.free ? '5分以内' : 'すれすれ6回']; $('marks').innerHTML = lab.map((t, i) => `<li class="${marks[i] ? 'on' : ''}"><b>${marks[i] ? '済' : '未'}</b>${t}</li>`).join('');
  const b = save.d.best[id] || {}, mm = run.t; $('rD').innerHTML = [[st.wake ? '起動' : st.free ? '救出' : st.def.unit, `${run.got} / ${st.total}`], ['飛行時間', fmt(mm)], ['被弾', run.hits + '回'], st.free ? ['飛行距離', (p.s / 1000).toFixed(1) + 'km'] : ['すれすれ', run.near + '回']].map(q => `<div><dt>${q[0]}</dt><dd>${q[1]}</dd></div>`).join('');
  if (ok) { save.d.best[id] = { t: b.t ? Math.min(b.t, mm) : mm, m: marks.map((v, i) => v || (b.m && b.m[i]) || false) }; save.put(); } tickets(); $('next').hidden = !ok || stageNo > 2; (ok && stageNo < 3 ? $('next') : $('again')).focus();
}
const fmt = t => `${Math.floor(t / 60)}分${String(Math.floor(t % 60)).padStart(2, '0')}秒`;

/* ---------- カメラと見た目 ---------- */
const WHITE = C3('#ffffff'); const camUp = V3(0, 1, 0), _c2 = C3('#fff'), BLZD = C3('#cfd3e4'), BLZN = C3('#5268a8'), FOGUP = C3('#cfdcd0'), FOGDN = C3('#44697f'), TINTUP = C3('#fff6e6'), TINTDN = C3('#b9d3e6'), FOGTN = C3('#1c3340'), TINTTN = C3('#7f93ab'); const DREAD = ['#5a4a92', '#a987bd', '#f2b7a4'].map(C3); let shake = 0; const camS = { x: 0, y: 12, fov: 66, r: 0, init: true };
function view(dt) {
  const s = p.s, t = time, bb = Math.sin(t * 1.7) * .12; st.pos(s, p.x, p.y + bb, plane.position);
  const lean = st.turn ? clamp(st.turn(s) * p.sp * .36, -.62, .62) : 0; /* ヘアピンでは機体もカメラも内へかたむく */
  const pitch = st.slope(s) + clamp(p.vy * .013, -.45, .45); plane.rotation.set(pitch, -st.yaw(s) - p.vx * .007, -p.roll, 'YXZ'); if (st.free) plane.rotation.x = p.pitch; else if (st.tilted) st.put(plane, s, p.x, p.y + bb, -p.vx * .007, clamp(p.vy * .013, -.45, .45), -p.roll - (p.bank ? 0 : lean)); plane.userData.mat.uniforms.uFlash.value = p.inv > 0 && Math.sin(t * 34) > 0 ? .55 : 0;
  plane.updateMatrixWorld();
  const snap = camS.init, k = camS.init ? 1 : 1 - Math.exp(-dt * 7); camS.x += (p.x * .84 - camS.x) * k; camS.y += (p.y * .86 + 3.9 - camS.y) * k; camS.fov += ((p.boost ? 84 + (st.free && !st.wake ? 0 : clamp((p.sp - 135) * .15, 0, 7 + 7 * run.oc)) : 66) + (cam.aspect < .8 ? 12 : 0) - camS.fov) * (camS.init ? 1 : 1 - Math.exp(-dt * 4)); camS.r += (-p.vx * .0035 - camS.r) * k; camS.init = false;
  const title = mode === 'title', fin = !title && st.free && !!st.orbit; shake *= Math.exp(-dt * 4); const sh = shake * 1.2;
  if (title) { const wide = W > 760, a = Math.sin(t * .12) * .25 + (wide ? .5 : .15), d = wide ? 19 : 22, off = wide ? -6.5 : 0; st.pos(s - Math.cos(a) * d, p.x + Math.sin(a) * d, p.y + 1.2 + Math.sin(t * .2), cam.position); st.pos(s + 3, p.x + off, p.y + (wide ? 1.5 : -8.5), _b); cam.fov = 58; }
  else { st.pos(s - 15.5, camS.x, Math.max(2.4, camS.y), cam.position); st.pos(s + 42, p.x * .8, p.y * .84 + 1.6, _b); cam.position.x += (Math.random() - .5) * sh; cam.position.y += (Math.random() - .5) * sh; cam.fov = camS.fov; }
  if (fin) { const a = Math.sin(t * .1) * .16, up = st.wake && st.leave !== null ? smooth(1, 11, t - st.leave) * 58 : 0; cam.position.set(HARB.x - 62 + Math.sin(a) * 150, 17, HARB.z + Math.cos(a) * 105); _b.set(HARB.x - 76, 34 + up, HARB.z - 160); cam.fov = cam.aspect < .8 ? 72 : 46; camS.r = 0; }
  else if (st.free && !title) { // 旋回に少し遅れてついてくるカメラ
    if (camS.yaw === undefined || snap) { camS.yaw = p.yaw; camS.p = p.pitch; } camS.yaw += wrap(p.yaw - camS.yaw) * (1 - Math.exp(-dt * 4.2)); camS.p = wrap(camS.p + wrap(p.pitch - camS.p) * (1 - Math.exp(-dt * 4.5))); camS.l = snap ? 0 : (camS.l || 0) + ((p.loop ? 1 : 0) - (camS.l || 0)) * (1 - Math.exp(-dt * 5));
    const cp = Math.cos(camS.p), F = _b.set(Math.sin(camS.yaw) * cp, Math.sin(camS.p), -Math.cos(camS.yaw) * cp), q = plane.position; const L = camS.l, sp = Math.sin(camS.p), Ux = -Math.sin(camS.yaw) * sp, Uz = Math.cos(camS.yaw) * sp, lu = lerp(1, cp, L); camUp.set(Ux, Math.abs(camS.p) > 1.35 ? cp : Math.max(cp, .1), Uz).normalize(); cam.position.set(q.x - F.x * 17 + Ux * 5 * L, q.y - F.y * 15 + 5 * lu, q.z - F.z * 17 + Uz * 5 * L); for (let j = 0; j < 6 && st.hit(cam.position.x, cam.position.y, cam.position.z) < 1.3; j++) cam.position.lerp(q, .22); /* 壁にめりこまない */ cam.position.y = Math.max(cam.position.y, st.H(cam.position.x, cam.position.z) + 2.5); cam.position.x += (Math.random() - .5) * sh; cam.position.y += (Math.random() - .5) * sh; _b.multiplyScalar(40).add(q); _b.y += 2.5 * lu; camS.r = -p.yr * .13;
  }
  if (st.wake && st.wake.shot >= 0 && (mode === 'tale' || mode === 'eaten' || mode === 'lost')) { cam.fov = st.wake.cam(cam.position, _b, p, cam.aspect < .8); cam.position.y = Math.max(cam.position.y, st.H(cam.position.x, cam.position.z) + 3); camUp.set(0, 1, 0); camS.r = 0; camS.yaw = undefined; if (st.wake.shot === 4) { st.wake.mk = clamp(Math.floor((st.wake.t - .5) / .5), 0, 6); if (st.wake.mk !== st.wake.mk0) { st.wake.mk0 = st.wake.mk; if (st.wake.mk) Snd.fx('ui'); } paintMap(); } }
  const tl = st.free ? 0 : st.tilt(s); camS.t = snap || camS.t === undefined ? tl : camS.t + (tl - camS.t) * (1 - Math.exp(-dt * 1.7));
  if (st.free) { // 島の吹雪: 強まるほど、遠くが白く消える
    setHour(st.hour, post.u.uInk.value); const b = title ? 0 : smooth(0, 1, storm), P = st.def.pal, c = _c2.copy(BLZD).lerp(BLZN, U.uNight.value); U.uFog.value.lerp(c, b); for (const q of ['uSkyLow', 'uSkyMid', 'uSkyHi']) U[q].value.lerp(c, b * .96); U.uFogD.value = lerp(P.fogD, .0058, b * b * .5 + b * .5); U.uMoon.value = P.moon * (1 - b); U.uSkyMark.value = (P.mark ?? 1) * (1 - b); U.uBliz.value = b; if (st.wake && !title) { U.uMoon.value *= st.wake.moon; const w = (1 - st.wake.calm) * (.45 + .5 * st.wake.g); U.uSkyHi.value.lerp(DREAD[0], w); U.uSkyMid.value.lerp(DREAD[1], w * .8); U.uSkyLow.value.lerp(DREAD[2], w * .6); U.uFog.value.lerp(DREAD[1], w * .4); } } else U.uBliz.value = 0;
  if (st.def.id === 'mega') { const v = clamp(camS.t / 1.05, -1, 1), P = st.def.pal; U.uFog.value.set(P.uFog).lerp(v > 0 ? FOGUP : FOGDN, Math.abs(v) * .8); U.uTint.value.set(P.tint).lerp(v > 0 ? TINTUP : TINTDN, Math.abs(v) * .75); cam.fov += v < 0 ? -v * 9 : 0;
    const dk = title ? 0 : smooth(st.tunnel - 40, st.tunnel + 190, s) * (1 - smooth(st.len - 560, st.len - 330, s)); U.uFog.value.lerp(FOGTN, dk * .92); U.uTint.value.lerp(TINTTN, dk * .85); U.uFogD.value = P.fogD * (1 + dk * .35); for (const q of ['uSkyLow', 'uSkyMid', 'uSkyHi']) U[q].value.copy(U.uFog.value).multiplyScalar(.72); } /* 下りのトンネルは薄暗い */ /* 昇りは明るみへ、降りは深い青へ */
  if (st.free) { if (title || fin) cam.up.set(0, 1, 0); else cam.up.copy(camUp); } else st.up(s, cam.up); cam.lookAt(_b); if (!title && !st.free) cam.rotateX(clamp((camS.t - tl) * .42, -.17, .17)); if (!title) cam.rotateZ(camS.r - lean * .42); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); skyDome.position.copy(cam.position); st.far.position.set(cam.position.x, st.h(s), cam.position.z);
  st.pos(s, p.x, .12, shadow.position); if (st.free) shadow.position.y = Math.max(st.H(p.px, p.pz), 0) + .7; shadow.rotation.set(st.slope(s), -st.yaw(s), 0, 'YXZ'); const q = lerp(1.05, .55, clamp((p.y - shadow.position.y) / YMAX, 0, 1)); shadow.material.uniforms.uA.value = st.free ? .5 * smooth(130, 20, p.y - shadow.position.y) : .5; shadow.scale.set(q * Math.max(.3, Math.abs(Math.cos(p.roll))), 1, q); shadow.visible = plane.visible;
  { const q = plane.userData.mat.uniforms.uTint; if (q === U.uTint) plane.userData.mat.uniforms.uTint = { value: C3('#fff') }; else q.value.copy(U.uTint.value).lerp(WHITE, .5); }
  U.uTime.value = t; U.uBaseY.value = st.h(s) - (tl < 0 ? 150 * Math.sin(-tl) : 0); post.u.uFr.value = calm ? 0 : Math.floor(t * 7); post.u.uBoost.value += ((p.boost && !calm && mode === 'play' ? 1 : 0) - post.u.uBoost.value) * Math.min(1, dt * 5); post.u.uHit.value *= Math.exp(-dt * 3.2);
  if (dt > 0) {
    const e = plane.matrixWorld.elements, up = V3(e[4], e[5], e[6]); [-1, 1].forEach((d, i) => { _a.set(d * 4.55, 1.5, -.8).applyMatrix4(plane.matrixWorld); tips[i].push(_a, up); tips[i].mesh.visible = plane.visible; });
    { const on = run.oc > 0 && (!!st.loop || !!st.wake), hot = on && p.boost && plane.visible; if (on !== ocOn) { ocOn = on; tips.forEach(t => { t.w = on ? .22 : .13; t.mesh.material.uniforms.uCol.value.set(on ? '#7fe3ff' : '#fffaf0'); }); $('spd').style.color = on ? '#9ff0ff' : ''; } // オーバークロック中は、青い炎と青い軌跡
      ocFl.forEach((m, i) => { m.visible = hot; if (hot) m.scale.setScalar((i ? 1 : .8) * (.8 + Math.random() * .5)); }); if (hot && Math.random() < dt * 60) { _a.set((Math.random() - .5) * 1.2, .2, 3.4).applyMatrix4(plane.matrixWorld); sparks.add(_a, fwd(s, p.sp * .55), '#8fe9ff', .4, .35); } }
    _a.set(.1, .95 + Math.sin(t * 13) * .1, .75).applyMatrix4(plane.matrixWorld); scarf.pts.forEach((o, i) => { o[0].addScaledVector(fwd(s), p.sp * dt * .86); o[0].y += Math.sin(t * 17 - i * .9) * .035; }); scarf.push(_a, up); scarf.mesh.visible = plane.visible;
    const A = streak.g.attributes.position; streak.a.forEach((o, i) => { if (o.s < s - 8) { o.s = s + 40 + Math.random() * 190; const an = Math.random() * TAU, r = 7 + Math.random() * 22; o.x = p.x + Math.cos(an) * r; o.y = Math.max(st.free ? -9 : 1, p.y + Math.sin(an) * r); o.w = (.03 + Math.random() * .05) * (1 + storm * 1.6); } const L = p.sp * (p.boost ? .16 : .06 + storm * .06); st.pos(o.s, o.x, o.y, _a); st.pos(o.s + L, o.x, o.y, _b); A.setXYZ(i * 4, _b.x, _b.y - o.w, _b.z); A.setXYZ(i * 4 + 1, _b.x, _b.y + o.w, _b.z); A.setXYZ(i * 4 + 2, _a.x, _a.y - o.w, _a.z); A.setXYZ(i * 4 + 3, _a.x, _a.y + o.w, _a.z); }); A.needsUpdate = true;
    if (Math.random() < dt * (stageNo === 1 ? 26 : 12)) { st.pos(s + 60 + Math.random() * 90, p.x + (Math.random() - .5) * 50, Math.random() * 34 + (st.free ? p.y - 17 : 0), _a); sparks.add(_a, V3(Math.random() * 3 - 1.5, stageNo === 1 ? 2.5 : -1, 0), stageNo === 1 ? '#f2fbf4' : stageNo ? '#f3b9a2' : '#fbf1da', stageNo === 1 ? .7 + Math.random() * 1.9 : .3, 4, stageNo === 1 ? 1 : 0); }
    if (p.hp === 1 && plane.visible && Math.random() < dt * 30) { _a.set(0, .3, -2).applyMatrix4(plane.matrixWorld); sparks.add(_a, fwd(s, p.sp * .4), '#6f8d93', 1.6, .7); } sparks.update(dt);
  }
}

/* ---------- 計器 ---------- */
function say(t, d, big) { const m = $('msg'); m.textContent = t; m.className = 'show' + (big ? ' big' : ''); msgT = d; }
function pop() { const c = $('count'); c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); hud(true); }
function hud(all) {
  if (st.tilted) $('alt').textContent = Math.round(300 + st.h(p.s) + p.y);
  if (all) { $('got').textContent = run.got; $('need').textContent = '/ ' + st.def.need; $('count').classList.toggle('ok', run.got >= st.def.need); $('hp').innerHTML = Array.from({ length: HP }, (_, i) => `<i class="${i < p.hp ? '' : 'off'}"></i>`).join(''); $('hp').setAttribute('aria-label', `機体の耐久 残り${p.hp}`); $('ck1').hidden = $('ck2').hidden = !!st.loop || st.free; $('ck1').style.left = st.checks[1] / st.len * 100 + '%'; $('ck2').style.left = st.checks[2] / st.len * 100 + '%'; }
  const go1 = st.wake ? st.wake.g : st.loop ? Gang.prog : p.s / st.len; /* 第3幕は、道のりではなく倒した数で進む */ $('pin').style.left = $('fill').style.width = clamp(go1, 0, 1) * 100 + '%'; $('spd').textContent = Math.round(p.sp * 3.6);
  const l = $('lock'), pk = st.free && Pir.busy && Pir.lock; if ((lock || pk) && mode === 'play') { (pk ? _a.copy(pk.pos) : st.pos(lock.s, lock.x, lock.y, _a)).project(cam); l.style.display = 'block'; l.style.transform = `translate(${(_a.x * .5 + .5) * W}px,${(.5 - _a.y * .5) * H}px)`; } else l.style.display = 'none';
  if (st.free) freeHud(); if (st.wake) $('track').classList.toggle('hot', st.wake.g > .8);
  const c = st.chase ? st.chase.cur : st.pod ? Gang.target : null; document.body.classList.toggle('chase', !!c); if (c) { // 逃げる子の名前と距離
    const a = $('aim'); st.pos(c.s, c.x, c.y + 6, _a).project(cam); const mx = 1 - 90 / W; let x = clamp(_a.x, -mx, mx), y = clamp(_a.y, -.55, .74), dy = st.pod ? st.yaw(c.s) - st.yaw(p.s) : 0; if (Math.abs(dy) > .8) x = Math.sign(dy) * mx * .8, y = .2; a.classList.remove('off'); a.style.transform = `translate(${(x * .5 + .5) * W}px,${(.5 - y * .5) * H}px)`; a.firstElementChild.style.transform = 'rotate(180deg)'; a.lastElementChild.textContent = st.pod ? (c.s - p.s < Gang.RANGE ? c.i === 7 && !run.seen.oc ? 'エース' : c.bo > 0 ? 'ブースト!' : c.rl > 0 ? 'ロール回避!' : `機銃掃射! 残り${Math.ceil(c.hp / c.max * 100)}%` : `${c.i === 7 ? 'エース' : '空賊隊員'} ${Math.round((c.s - p.s) / 10) * 10}m`) : c.mode === 'pace' ? c.n : `${c.n} ${Math.max(0, Math.round((c.s - p.s) / 10) * 10)}m`; a.style.setProperty('--c', st.pod ? (c.s - p.s < Gang.RANGE ? '#ffcf5e' : '#c58fd0') : c.c); }
}

let mn = 0; 
function freeHud() {
  $('alt').textContent = Math.round(p.y); if (mn++ % 2 === 0) { const c = $('mini'); drawMap(c.getContext('2d'), c.width, st, p, sel, 620, time); }
  if (!sel && !run.done) pickSel(); const a = $('aim'), t = sel || st.gate; _a.set(t.x, t.y + (sel ? 12 : 4), t.z); const d = Math.hypot(t.x - p.px, t.y - p.y, t.z - p.pz); _a.applyMatrix4(cam.matrixWorldInverse); const back = _a.z > 0; let x = _a.x, y = _a.y; _a.applyMatrix4(cam.projectionMatrix);
  let sx = _a.x, sy = _a.y; if (back) { const l = Math.hypot(x, y) || 1; sx = x / l * 9; sy = y / l * 9; if (Math.abs(sx) < 1) sx = sx < 0 ? -9 : 9; } const mx = 1 - 70 / W * 2, my = 1 - 150 / H * 2, k = Math.max(Math.abs(sx) / mx, Math.abs(sy) / my), off = k > 1; if (off) { sx /= k; sy /= k; }
  a.style.transform = `translate(${(sx * .5 + .5) * W}px,${(.5 - sy * .5) * H}px)`; a.classList.toggle('off', off); a.firstElementChild.style.transform = off ? `rotate(${Math.atan2(sx * W, sy * H)}rad)` : 'rotate(180deg)'; a.lastElementChild.textContent = `${sel ? sel.n : '港'} ${d > 950 ? (d / 1000).toFixed(1) + 'km' : Math.round(d / 10) * 10 + 'm'}`; a.style.setProperty('--c', sel ? sel.c : '#d95f4c');
}

/* ---------- 画面 ---------- */
function go(m) { mode = m; if (m !== 'eaten' && m !== 'lost') spit(); if ((m === 'play' || m === 'title') && Snd.tune === 8) Snd.tune = stageNo; if (m === 'title' || m === 'result' || m === 'crash' || m === 'ending' || m === 'eaten') Radio.clear(); document.body.dataset.mode = m; Snd.playing = m === 'play'; if (m !== 'play') { mouse.l = mouse.r = false; for (const k in key) key[k] = 0; for (const k in btn) btn[k] = 0; } if (m === 'crash') $('retry').focus(); if (m === 'lost') $('retry2').focus(); if (m === 'pause') $('resume').focus(); }
function pause() { go('pause'); } function resume() { Snd.start(); go('play'); }
function title() { ckp = null; story = false; lines = []; if (st.free) { st.orbit = { x: 150, z: 150, r: 420, up: 30, path: 1 }; st.hour = 0; setHour(0, post.u.uInk.value); seats.forEach(m => m.visible = false); st.kids.forEach(k => k.got = false); st.leave = null; } go('title'); setTimeout(() => $('fly').focus({ preventScroll: true }), 0); p.hp = HP; p.boost = false; p.gust = 0; run.got = 0; place(330); time = Math.max(time, 1); }
function mute() { save.d.mute = !save.d.mute; save.put(); Snd.mute(save.d.mute); muteUI(); } function muteUI() { for (const b of document.querySelectorAll('.mute')) { b.textContent = save.d.mute ? '音 切' : '音 入'; b.setAttribute('aria-pressed', !save.d.mute); } }
function tickets() {
  $('tickets').innerHTML = [5, 6, 7, 0, 1, 2, 3].map(i => { const s = STAGES[i], b = save.d.best[s.id]; return `<button id="t${i}" data-i="${i}"><strong>${i > 4 ? `第${i - 3}幕 ` : ''}${s.name}</strong><em>${b ? '消印 ' + b.m.filter(Boolean).length + '/3　' + fmt(b.t) : '未飛行'}</em></button>`; }).join(''); $('cont').hidden = !['isle', 'gorge', 'rush', 'wake'].includes(save.d.story); $('cont').textContent = `つづきから(第${{ gorge: 2, rush: 3 }[save.d.story] || 4}幕)`;
}
$('tickets').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; Snd.start(); Snd.fx('ui'); story = false; begin(+b.dataset.i); V.focus(); });
$('fly').onclick = () => { Snd.start(); startStory(); }; $('cont').onclick = () => { Snd.start(); white(true, .4, () => save.d.story === 'gorge' ? enterGorge('cont') : save.d.story === 'rush' ? enterRush('cont') : enterWake('cont')); }; $('retry').onclick = $('retry2').onclick = () => { toCheck(); V.focus(); }; $('again').onclick = () => { if (story && stageNo !== 6) { startStory(); return; } begin(stageNo); V.focus(); }; $('next').onclick = () => { begin(stageNo + 1); tickets(); V.focus(); };
$('resume').onclick = () => { resume(); V.focus(); }; $('pz').onclick = () => pause(); $('mini').onclick = openMap; $('mapGo').onclick = () => { resume(); V.focus(); }; for (const b of document.querySelectorAll('.home')) b.onclick = () => { if (stageNo !== 3) setStage(3); title(); tickets(); }; for (const b of document.querySelectorAll('.mute')) b.onclick = mute; for (const b of document.querySelectorAll('.restart')) b.onclick = () => { begin(stageNo, story && st.free ? ISLE_IN() : null); V.focus(); };
$('inv').checked = save.d.inv; $('inv').onchange = e => { save.d.inv = e.target.checked; save.put(); };

/* ---------- ループ ---------- */
let last = 0, acc = 0, slow = 0, frames = 0;
function tick(dt) {
  const still = mode === 'pause' || mode === 'map'; if (!still) {
    weather(dt * flow); const F = lesson(); flow += (F - flow) * Math.min(1, dt * (F < flow ? 10 : 6)); if (F === 1 && flow > .985) flow = 1; acc = Math.min(acc + dt * flow, .1); const S = 1 / 120; while (acc >= S) { acc -= S; if (mode === 'play') step(S, window.__test === 'auto' ? auto() : input()); else if (mode === 'crash') { time += S; st.update(p.s, time); } else { if (!st.loop && p.s > st.len + (mode === 'result' || mode === 'cross' ? 700 : -300)) place(330); step(S, auto(.6)); } }
    if (Radio.update(dt)) { if (mode === 'tale') nextLine(); else Radio.next(); }
    if ((msgT -= dt) < 0) $('msg').className = '';
  }
  view(still ? 0 : dt * flow); if (mode === 'ending') endStep(dt); Snd.engine(mode === 'play' || mode === 'cross' || mode === 'tale', p.sp * (.35 + .65 * flow), Math.abs(p.roll)); if (mode === 'play') hud(); post.render(scene, cam); rearView();
}
function loop(n) {
  requestAnimationFrame(loop); const raw = (n - last) / 1000; last = n; if (!(raw > 0)) return; tick(Math.min(raw, .05));
  if (raw < .2) { slow += raw; if (++frames === 50) { if (slow / 50 > .0235 && scale > .6) { scale = Math.max(.6, scale * .84); resize(); } slow = frames = 0; } }   // 重い端末では解像度を下げる
}
/* 自動操縦で全コースを飛び、クリアできるか確かめる(開発用) */
window.__sim = (i, look) => { window.__test = 'sim'; begin(i); const log = []; let h = 0, n = 0; while (mode === 'play' && n++ < 40000) { const a = auto(look); if (lock && cool <= 0) fire(); const s = p.s; step(1 / 120, a); if (run.hits > h) { h = run.hits; p.hp = HP; log.push([Math.round(s), [...st.ways].reverse().find(w => w.k && w.s < s + 25)?.k, +p.x.toFixed(1), +p.y.toFixed(1)]); } } const r = { got: run.got, total: st.total, need: st.def.need, near: run.near, t: +run.t.toFixed(1), log }; window.__test = null; return r; };
window.__simIsle = (order = [0, 1, 2, 3, 4, 5], stg = 3, boost = false) => { // 島の自動操縦(開発用)
  window.__test = 'sim'; begin(stg); const Q = []; for (const i of order) { const k = st.kids[i], a = k.in, l = Math.hypot(a[0] - k.bx, a[2] - k.bz); Q.push([a[0] + (a[0] - k.bx) / l * 330, Math.max(260, a[1] + 40), a[2] + (a[2] - k.bz) / l * 330, 90], [...a, 45], [k.bx, k.by, k.bz, 9], [...k.out, 70]); } Q.push([520, 210, 640, 80], [520, 120, 980, 30], [520, 26, 1280, 8], [520, 24, 1340, 5]);
  const log = []; let h = 0, n = 0, i = 0; while (mode === 'play' && n++ < 120000 && i < Q.length) { const q = Q[i], dx = q[0] - p.px, dz = q[2] - p.pz, d = Math.hypot(dx, dz); if (d < q[3]) { i++; continue; } let y = q[1]; if (q[3] === 90) for (let s = 30; s < 420; s += 30) for (const o of [-.8, -.4, 0, .4, .8]) y = Math.max(y, st.top(p.px + Math.sin(p.yaw + o) * s, p.pz - Math.cos(p.yaw + o) * s) + 45); const e = wrap(Math.atan2(dx, -dz) - p.yaw); step(1 / 120, { x: clamp(e * 2.5, -1, 1), y: clamp(Math.atan2(y - p.y, q[3] === 90 ? 160 : Math.max(d, 20)) / .85, -1, 1), bank: 0, boost: boost && q[3] === 90, noLoop: true }); if (run.hits > h) { h = run.hits; p.hp = HP; log.push([i, Math.round(p.px), Math.round(p.y), Math.round(p.pz)]); } }
  window.__test = null; return { got: run.got, mode, wp: i + '/' + Q.length, t: +run.t.toFixed(0), log }; };
window.__dbg = { cam, startStory, cross, enterWake, calmed, lit, enterGorge, enterRush, save, Gang, homecoming, nextLine, hour(t) { st.hour = t; setHour(t, post.u.uInk.value); }, drop(x, y, z, yaw, hands = 0) { window.__test = 'x'; Object.assign(p, { px: x, y, pz: z, yaw, pitch: 0, yr: 0, inv: 1, hist: [] }); camS.init = true; for (let i = 0; i < 24; i++) tick(1 / 60); }, openMap, p, run, tick, begin, title, setStage, go, place, render: () => tick(1 / 60), get st() { return st; }, skip(s) { window.__test = 'auto'; begin(stageNo); p.s = s; const w = st.way(s); p.x = w.x; p.y = w.y; p.inv = 1; for (let i = 0; i < 40; i++) tick(1 / 60); }, info: () => ({ calls: renderer.info.render, scale, mode }) };

muteUI(); Snd.on = !save.d.mute; document.fonts.ready.finally(() => { setTimeout(() => { setStage(3); resize(); title(); tickets(); $('load').remove(); requestAnimationFrame(loop); }, 30); });
}
