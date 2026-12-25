// Teardown shots: a real device is opened, its parts fly apart (exploded view), each part is lit and named in turn,
// then everything snaps back together and runs. Driven by beat progress k (0..1) and by spoken words (say = show).
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const eOut = x => 1 - Math.pow(1 - x, 3), eIO = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const eBack = x => { const c = 1.4; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color:c, roughness:.42, metalness:.35, side:THREE.DoubleSide, ...o });
const G = (geo, c, o) => new THREE.Mesh(geo, M(c, o));
const alongX = m => (m.rotation.z = Math.PI / 2, m);
function letter(s, color = '#fff', h = .5){ const c = document.createElement('canvas'); c.width = c.height = 256; c.getContext('2d').scale(2, 2); const x = c.getContext('2d');
  x.font = '900 100px Rubik, Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 12; x.strokeStyle = 'rgba(8,12,20,.9)'; x.strokeText(s, 64, 68); x.fillStyle = color; x.fillText(s, 64, 68);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map:new THREE.CanvasTexture(c), transparent:true, depthTest:false })); sp.scale.set(h, h, h); sp.renderOrder = 5; return sp; }
function arcBand(rIn, rOut, a0, a1, depth){ const s = new THREE.Shape(); s.absarc(0, 0, rOut, a0, a1, false); s.lineTo(Math.cos(a1) * rIn, Math.sin(a1) * rIn); s.absarc(0, 0, rIn, a1, a0, true); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled:false, curveSegments:24 }); g.translate(0, 0, -depth / 2); return g; }
function polyTube(pts, r, closed = true){ const p = new THREE.CurvePath(); const P = closed ? [...pts, pts[0]] : pts; for (let i = 0; i < P.length - 1; i++) p.add(new THREE.LineCurve3(P[i], P[i + 1])); return new THREE.TubeGeometry(p, P.length * 12, r, 8, false); }
function helix(r, len, turns, tr = .06){ const pts = []; for (let i = 0; i <= turns * 24; i++){ const a = i / 24 * Math.PI * 2; pts.push(V(Math.cos(a) * r, -len / 2 + len * i / (turns * 24), Math.sin(a) * r)); } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), turns * 24, tr, 6, false); }
function arrow(dir, len, color, origin = V()){ const a = new THREE.ArrowHelper(dir.clone().normalize(), origin, len, color, len * .28, len * .18); a.line.material.linewidth = 3; a.userData.keep = 1; return a; }

function rig(){
  const scene = new THREE.Scene(), root = new THREE.Group(), parts = []; scene.add(root);
  const grid = new THREE.GridHelper(10, 10); grid.position.y = -2.4; scene.add(grid);
  scene.add(new THREE.HemisphereLight(0xcfe3ff, 0x1a2233, .9)); const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(4, 7, 6); scene.add(key);
  const rim = new THREE.DirectionalLight(0x4cc3ff, .9); rim.position.set(-6, 3, -5); scene.add(rim);
  const camera = new THREE.PerspectiveCamera(42, 16 / 9, .1, 200);
  const add = (name, ru, words, ex, build, extra = {}) => { const g = new THREE.Group(); build(g); root.add(g);
    const p = { g, name, ru, words, ex:V(...ex), home:g.position.clone(), op:1, e:0, ...extra }; if (p.fx){ p.fx.visible = false; g.add(p.fx); } parts.push(p); return p; };
  return { scene, root, parts, camera, add };
}

function setLook(p, lit, hl){                       // parts that are not being explained get darker, never see-through
  p.g.traverse(o => { if (!o.material || o.isSprite) return; (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => {
    if (!m.color) return; if (!m.userData.c0) m.userData.c0 = m.color.clone(); if (m.userData.e0 === undefined) m.userData.e0 = m.emissive ? m.emissive.getHex() : null;
    m.color.copy(m.userData.c0).multiplyScalar(lit); if (m.emissive) m.emissive.setHex(hl ? 0x302a1a : m.userData.e0); }); });
}

// k phases: assembled+running → explode → focus each part → reassemble → run
const A = .05, B = .2, C = .86, D = .94;
function driver(R, anim, opts = {}){
  const st = { fi:-1, wi:-1, wt:-99, run:true, k:0, t:0 }, parts = R.parts, n = parts.length, wc = new THREE.Box3(), cen = V();
  const o = { scene:R.scene, camera:R.camera, info:() => '', callout:null, focus:V(), focusR:1, tear:true,
    update(t, dt){ anim(t, dt, st); },
    word(lw, t){ if (st.k < B || st.k > C) return; parts.forEach((p, i) => { if (p.words && p.words.test(lw)){ st.wi = i; st.wt = t; } }); },
    tear(k, t){ st.k = k; st.t = t; const ev = [];
      parts.forEach((p, i) => { const e = k < C ? eIO(clamp((k - A - i * .03) / .11)) : 1 - eIO(clamp((k - C - (n - 1 - i) * .008) / .07));
        p.e = e; p.g.position.copy(p.home).addScaledVector(p.ex, e); p.onE && p.onE(e);
        if (!p.out && e > .5 && k < C){ p.out = 1; if (p.ex.lengthSq() > .01 || p.onE) ev.push('clank'); } if (p.out && k >= C && e < .5){ p.out = 0; ev.push('click'); } });
      let fi = -1; if (k > B && k < C){ const ti = Math.min(n - 1, Math.floor((k - B) / ((C - B) / n))); fi = t - st.wt < 2.6 && st.wi >= ti && st.wi <= ti + 1 ? st.wi : ti; /* a spoken part name may pull the next part in early, never jump around */ }
      if (fi !== st.fi){ if (st.fi >= 0 && parts[st.fi].fx) parts[st.fi].fx.visible = false; st.fi = fi; if (fi >= 0){ ev.push('focus'); if (parts[fi].fx) parts[fi].fx.visible = true; } }
      parts.forEach((p, i) => { const tg = fi < 0 ? 1 : i === fi ? 1 : .32; p.op += (tg - p.op) * .14; setLook(p, p.op, i === fi); });
      const run = k < A || k > D; if (run !== st.run){ st.run = run; ev.push(run ? 'runOn' : 'runOff'); }
      if (fi >= 0){ wc.setFromObject(parts[fi].g); wc.getCenter(cen); o.focus.lerp(cen.clone().lerp(o.fit.c, .6), .08); o.focusR += (.9 - o.focusR) * .06; o.callout = { t:parts[fi].name, s:parts[fi].ru, pos:cen.clone(), i:fi + 1, n }; }
      else { o.focus.lerp(o.fit.c, .06); o.focusR += (1 - o.focusR) * .06; o.callout = null; }
      return ev; } };
  // fit: the box of the fully exploded device → camera distance that keeps every part in frame
  const bb = new THREE.Box3(); parts.forEach(p => { p.g.position.copy(p.home).add(p.ex); p.onE && p.onE(1); }); R.root.updateMatrixWorld(true); bb.setFromObject(R.root);
  parts.forEach(p => { p.g.position.copy(p.home); p.onE && p.onE(0); }); const sz = bb.getSize(V()), fov = R.camera.fov * Math.PI / 360;
  o.fit = { c:bb.getCenter(V()), r:Math.max(sz.y / 2 / Math.tan(fov), sz.x / 2 / (Math.tan(fov) * 16 / 9)) * 1.6 + sz.z / 2 }; o.focus.copy(o.fit.c);
  const d = R.camera.position.clone().sub(o.fit.c).normalize(); R.camera.position.copy(o.fit.c).addScaledVector(d, o.fit.r); R.camera.lookAt(o.fit.c);
  return o;
}

/* ---------------- DC motor / AC generator ---------------- */
function motor(gen){
  const R = rig(); R.camera.position.set(5.8, 3.4, 7.6); R.camera.lookAt(0, .2, 0);
  R.add('Housing', 'Корпус (статор) — держит магниты, снимаем его первым', /^(корпус|снима|вскр|внутр)/, [0, 3.3, 0], g => {
    g.add(alongX(G(new THREE.CylinderGeometry(1.58, 1.58, 2.8, 44, 1, true), 0x3a4660)));
    const cap = alongX(G(new THREE.CylinderGeometry(1.58, 1.58, .12, 44), 0x2a3346)); cap.position.x = -1.44; g.add(cap);
    for (let i = 0; i < 8; i++){ const fin = alongX(G(new THREE.TorusGeometry(1.6, .05, 6, 44), 0x4b5a78)); fin.rotation.set(0, Math.PI / 2, 0); fin.position.x = -1.2 + i * .34; g.add(fin); }
    const foot = G(new THREE.BoxGeometry(2.2, .2, 2), 0x262f42); foot.position.y = -1.7; g.add(foot); });
  const fxB = new THREE.Group(); for (let i = -1; i <= 1; i++) fxB.add(arrow(V(0, -1, 0), 1.7, 0x4cc3ff, V(i * .6, .85, .9)));
  R.add('Magnets N & S', 'Постоянные магниты — создают поле B (идёт от N к S)', /^(магнит|полюс|пол[еяю]$)/, [0, .3, -2], g => {
    const n = G(arcBand(1.08, 1.44, Math.PI / 2 - .8, Math.PI / 2 + .8, 2.3), 0xff5a4e); n.rotation.y = Math.PI / 2; g.add(n); const ln = letter('N', '#ffdad6', .55); ln.position.set(0, 1.25, 0); g.add(ln); }, { fx:fxB });
  R.add('', '', null, [0, -.5, 2.1], g => {
    const s = G(arcBand(1.08, 1.44, -Math.PI / 2 - .8, -Math.PI / 2 + .8, 2.3), 0x3d8bff); s.rotation.y = Math.PI / 2; g.add(s); const ls = letter('S', '#d6e6ff', .55); ls.position.set(0, -1.25, 0); g.add(ls); });
  R.parts[1].name = 'Magnets N & S'; R.parts[2].name = 'Magnet S'; R.parts[2].ru = 'Южный полюс — линии поля входят сюда'; R.parts[2].words = /^(южн|юг)/;
  const fxF = new THREE.Group(); fxF.add(arrow(V(0, 1, 0), 1.2, 0xff3d7f, V(0, .7, .62)), arrow(V(0, -1, 0), 1.2, 0xff3d7f, V(0, -.7, -.62))); const lf = letter('F', '#ff7aa6', .45); lf.position.set(0, 2.1, .62); fxF.add(lf);
  const arm = R.add(gen ? 'Rotating coil' : 'Armature coil', gen ? 'Рамка — её крутит турбина, поток Φ = BA cos ωt меняется' : 'Рамка с током — силы F = BIL вверх и вниз дают момент τ = NIAB sin θ',
    /^(рамк|виток|витк|обмотк|якор)/, [0, 0, 0], g => {
    g.add(alongX(G(new THREE.CylinderGeometry(.55, .55, 1.9, 24), 0x8a97ad)));
    for (let j = 0; j < 3; j++){ const loop = new THREE.Mesh(polyTube([V(-1.05, .62, 0), V(1.05, .62, 0), V(1.05, -.62, 0), V(-1.05, -.62, 0)], .075), M(0xe0793f, { emissive:0x331100 })); loop.rotation.x = j * Math.PI / 3; g.add(loop); }
  }, { fx:fxF });
  const comm = R.add(gen ? 'Slip rings' : 'Commutator', gen ? 'Контактные кольца — ток не переключается, выходит переменный' : 'Коллектор — каждые пол-оборота меняет направление тока, мотор крутится дальше',
    gen ? /^(кольц|контакт)/ : /^(коллектор|полукольц|переключ|меня)/, [1.5, 0, 0], g => {
    if (gen){ [1.2, 1.45].forEach(x => { const r = alongX(G(new THREE.CylinderGeometry(.3, .3, .14, 28), 0xffc94a, { metalness:.8 })); r.position.x = x; g.add(r); }); }
    else for (let h = 0; h < 2; h++){ const s = alongX(G(new THREE.CylinderGeometry(.32, .32, .45, 24, 1, false, h * Math.PI + .14, Math.PI - .28), 0xffc94a, { metalness:.8 })); s.position.x = 1.28; g.add(s); } });
  R.add('Brushes', 'Щётки — графит прижат пружиной, подводят ток от батареи', /^(щётк|щетк|графит|пружин|подвод)/, [2.7, 0, 0], g => {
    [1, -1].forEach(sd => { const b = G(new THREE.BoxGeometry(.26, .3, .26), 0x2b2b2e, { metalness:.1 }); b.position.set(1.32, sd * .5, 0); g.add(b);
      const sp = new THREE.Mesh(helix(.08, .35, 5, .02), M(0xc8d2de)); sp.position.set(1.32, sd * .82, 0); g.add(sp);
      const w = new THREE.Mesh(polyTube([V(1.32, sd * 1, 0), V(1.32, sd * 1.4, 0), V(2.4, sd * 1.4, 0)], .035, false), M(sd > 0 ? 0xff5a4e : 0x3d8bff)); g.add(w); }); });
  R.add('Shaft', gen ? 'Вал — сюда подключают турбину или ручку' : 'Вал — передаёт вращение вентилятору или колесу', /^(вал|ось)$/, [-2.5, 0, 0], g => {
    g.add(alongX(G(new THREE.CylinderGeometry(.1, .1, 4.4, 12), 0xd0d8e4, { metalness:.9 }))); const key = alongX(G(new THREE.CylinderGeometry(.3, .3, .1, 6), 0xffc94a)); key.position.x = -2; g.add(key); });
  let lamp = null; if (gen){ R.add('Lamp', 'Лампа — мигает: ток то в одну, то в другую сторону (AC)', /^(ламп|переменн)/, [0, 0, 0], g => {
    lamp = new THREE.Mesh(new THREE.SphereGeometry(.32, 20, 14), new THREE.MeshBasicMaterial({ color:0xffe08a, transparent:true })); lamp.position.set(3.1, 1.8, -.8); g.add(lamp);
    const base = G(new THREE.CylinderGeometry(.18, .2, .3, 12), 0x8a97ad); base.position.set(3.1, 1.42, -.8); g.add(base); }); }
  let ang = 0, sp = 0; const rot = [arm, comm, R.parts[R.parts.length - (gen ? 2 : 1)]];
  return driver(R, (t, dt, st) => { const want = st.run || gen ? (gen ? 3.5 : 6) : .4; sp += (want - sp) * Math.min(1, dt * 1.5); ang += sp * dt; rot.forEach(p => p.g.rotation.x = ang);
    if (lamp) lamp.material.color.setHSL(.12, 1, .25 + .5 * Math.abs(Math.sin(ang))); });
}

/* ---------------- capacitor (rolled, cut open) ---------------- */
function capacitor(){
  const R = rig(); R.camera.position.set(4.6, 3.2, 7.4); R.camera.lookAt(0, 0, 0);
  const cut = [1.05, Math.PI * 2 - 1.3];                         // opening toward the camera
  R.add('Aluminium can', 'Корпус — режем, а внутри рулон из слоёв', /^(корпус|режем|разрез|внутр|вскр)/, [0, 3.4, 0], g => {
    g.add(G(new THREE.CylinderGeometry(1.12, 1.12, 2.8, 48, 1, true, ...cut), 0xaeb8c6, { metalness:.8 }));
    const sl = G(new THREE.CylinderGeometry(1.15, 1.15, 2.2, 48, 1, true, ...cut), 0x2e5fb8); g.add(sl); const bt = G(new THREE.CircleGeometry(1.12, 40), 0x8a97ad); bt.rotation.x = Math.PI / 2; bt.position.y = -1.4; g.add(bt); });
  const dots = (r, col, sgn) => { const f = new THREE.Group(); for (let i = 0; i < 18; i++){ const a = cut[0] + (i % 6 + .5) / 6 * cut[1], y = -.9 + Math.floor(i / 6) * .9; const d = letter(sgn, col, .32); d.position.set(Math.sin(a) * (r + .12), y, Math.cos(a) * (r + .12)); f.add(d); } return f; };
  R.add('Plate +Q', 'Обкладка + — фольга, на ней копится заряд +Q', /^(обкладк|пластин|фольг)/, [-2.5, 0, 0], g => g.add(G(new THREE.CylinderGeometry(.96, .96, 2.5, 48, 1, true, ...cut), 0xff8a7a, { metalness:.7, emissive:0x220000 })), { fx:dots(.96, '#ff7a6e', '+') });
  const dip = new THREE.Group(); const dps = [];
  for (let i = 0; i < 14; i++){ const a = cut[0] + (i % 7 + .5) / 7 * cut[1], y = -.6 + Math.floor(i / 7) * 1.2, d = new THREE.Group();
    const p = new THREE.Mesh(new THREE.SphereGeometry(.07, 10, 8), new THREE.MeshBasicMaterial({ color:0xff5a4e })), m = new THREE.Mesh(new THREE.SphereGeometry(.07, 10, 8), new THREE.MeshBasicMaterial({ color:0x3d8bff }));
    p.position.x = .1; m.position.x = -.1; d.add(p, m); d.position.set(Math.sin(a) * .9, y, Math.cos(a) * .9); d.userData.a = a; d.rotation.y = Math.random() * 6; dip.add(d); dps.push(d); }
  R.add('Dielectric κ', 'Диэлектрик — молекулы поворачиваются по полю и ослабляют его, C растёт в κ раз', /^(диэлектр|капп|молекул|бумаг|изолят)/, [0, 0, 0], g => g.add(G(new THREE.CylinderGeometry(.84, .84, 2.4, 48, 1, true, ...cut), 0xffd84a, { opacity:.75, transparent:true })), { fx:dip });
  R.add('Plate −Q', 'Обкладка − — вторая фольга, на ней −Q. Между ними поле E', /^(минус|втор)/, [2.5, 0, 0], g => g.add(G(new THREE.CylinderGeometry(.72, .72, 2.5, 48, 1, true, ...cut), 0x7aa8ff, { metalness:.7, emissive:0x000a22 })), { fx:dots(.72, '#7ab0ff', '−') });
  R.add('Leads', 'Выводы — подключаем батарейку, она перекачивает заряд', /^(вывод|батаре|подключ|напряж)/, [0, .9, 0], g => {
    [[.35, 0xff5a4e], [-.35, 0x3d8bff]].forEach(([x, c]) => { const w = G(new THREE.CylinderGeometry(.05, .05, 1.6, 8), c); w.position.set(x, 2.1, 0); g.add(w); }); });
  return driver(R, (t, dt, st) => { const on = st.fi === 2; dps.forEach(d => { const tgt = on ? d.userData.a - Math.PI / 2 : d.rotation.y + dt * 2; d.rotation.y += (tgt - d.rotation.y) * (on ? .06 : 1); }); });
}

/* ---------------- battery (cell cut open) + outside circuit ---------------- */
function battery(){
  const R = rig(); R.camera.position.set(4.8, 3, 7.8); R.camera.lookAt(0, 0, 0); const cut = [1.05, Math.PI * 2 - 1.3];
  R.add('Steel can', 'Корпус батарейки — разрезаем', /^(корпус|батаре|разрез|внутр)/, [0, 3.5, 0], g => {
    g.add(G(new THREE.CylinderGeometry(1.02, 1.02, 2.6, 48, 1, true, ...cut), 0x3d8bff, { metalness:.6 }));
    const nub = G(new THREE.CylinderGeometry(.22, .22, .2, 20), 0xd0d8e4, { metalness:.9 }); nub.position.y = 1.4; g.add(nub); const pl = letter('+', '#ffd6d0', .5); pl.position.set(0, 1.95, 0); g.add(pl); });
  R.add('Cathode (+)', 'Катод — сюда приходят электроны из цепи', /^(катод|плюс)/, [-2.5, 0, 0], g => { const m = G(arcBand(.62, .96, Math.PI / 2 - cut[0] - cut[1] + Math.PI * 2, Math.PI / 2 - cut[0], 2.4), 0x4a4f57, { metalness:.1 }); m.rotation.x = Math.PI / 2; g.add(m); });
  const rl = letter('r', '#ffc94a', .55); rl.position.set(0, 1.6, .7);
  R.add('Separator + electrolyte', 'Электролит — ионы ползут через него. Это и есть внутреннее сопротивление r', /^(сепарат|электролит|внутренн|сопротивл|теря)/, [0, 0, 0], g => g.add(G(new THREE.CylinderGeometry(.6, .6, 2.4, 40, 1, true, ...cut), 0xeaeaea, { opacity:.7, transparent:true })), { fx:rl });
  R.add('Anode (−)', 'Анод — цинк отдаёт электроны, химия толкает их наружу', /^(анод|минус|цинк|хими)/, [2.4, 0, 0], g => g.add(G(new THREE.CylinderGeometry(.5, .5, 2.3, 32, 1, false, ...cut), 0x9aa6b2, { metalness:.3 })));
  const el = []; let path;
  R.add('Outside circuit', 'Внешняя цепь — батарея как насос: каждый кулон получает работу ε', /^(насос|цеп|ламп)/, [0, 0, 0], g => {
    const pts = [V(0, 1.55, -1.4), V(0, 2.3, -1.4), V(-2.6, 2.3, -1.4), V(-2.6, -2, -1.4), V(0, -2, -1.4), V(0, -1.4, -1.4)]; path = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', .05);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(path, 80, .05, 6, false), M(0xe0793f)));
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(.3, 18, 12), new THREE.MeshBasicMaterial({ color:0xffe08a })); lamp.position.set(-2.6, .2, -1.4); g.add(lamp);
    for (let i = 0; i < 16; i++){ const e = new THREE.Mesh(new THREE.SphereGeometry(.07, 8, 6), new THREE.MeshBasicMaterial({ color:0x4cc3ff })); g.add(e); el.push(e); } });
  let s = 0; return driver(R, (t, dt) => { s += dt * .12; el.forEach((e, i) => { const u = (1 - ((s + i / el.length) % 1)); e.position.copy(path.getPointAt(u)); }); });
}

/* ---------------- copper wire cut open: lattice ions + drifting electrons + field wave ---------------- */
function wire(){
  const R = rig(); R.camera.position.set(3.4, 2.6, 6.4); R.camera.lookAt(0, 0, 0); const cut = [1.15, Math.PI * 2 - 1.5], L = 6.4;
  R.add('Insulation', 'Изоляция — снимаем пластик, внутри медная жила', /^(изоляц|пластик|снима|оболочк)/, [0, 2.6, 0], g => g.add(alongX(G(new THREE.CylinderGeometry(.82, .82, L, 48, 1, true, ...cut), 0xd8453a, { metalness:.05 }))));
  R.add('Copper core', 'Медная жила — полна свободных электронов', /^(провод|мед|жил|металл)/, [0, 0, 0], g => g.add(alongX(G(new THREE.CylinderGeometry(.66, .66, L, 48, 1, true, ...cut), 0xe0793f, { opacity:.35, transparent:true, metalness:.8 }))));
  const ions = new THREE.InstancedMesh(new THREE.SphereGeometry(.075, 10, 8), M(0xffa25a, { emissive:0x331400 }), 140), ip = [];
  for (let x = -2.9; x <= 2.9; x += .45) for (let y = -.45; y <= .46; y += .3) for (let z = -.45; z <= .46; z += .3) if (y * y + z * z < .3 && ip.length < 140) ip.push(V(x, y, z)); ions.count = ip.length;
  R.add('Lattice ions', 'Ионы решётки — дрожат, электроны в них врезаются. Это сопротивление R', /^(ион|решётк|решетк|столкн|сопротивл|врез)/, [0, 0, 0], g => g.add(ions));
  const els = new THREE.InstancedMesh(new THREE.SphereGeometry(.06, 8, 6), new THREE.MeshBasicMaterial({ color:0x4cc3ff }), 60), ep = [];
  for (let i = 0; i < 60; i++) ep.push(V(-3 + Math.random() * 6, (Math.random() - .5) * .9, (Math.random() - .5) * .9));
  R.add('Free electrons', 'Электроны — дрейф всего доли миллиметра в секунду, медленнее улитки', /^(электрон|дрейф|ползут|улитк|медлен)/, [0, 0, 0], g => g.add(els));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.75, .05, 8, 40), new THREE.MeshBasicMaterial({ color:0xfff1a8 })); ring.rotation.y = Math.PI / 2;
  R.add('Electric field E', 'Поле E — включается почти со скоростью света, поэтому лампа горит сразу', /^(пол[еяю]$|свет|включ|сразу|мгновен)/, [0, 0, 0], g => g.add(ring));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), one = V(1, 1, 1), tmp = V();
  return driver(R, (t, dt, st) => {
    ip.forEach((p, i) => { tmp.set(p.x + Math.sin(t * 23 + i) * .025, p.y + Math.cos(t * 19 + i * 1.7) * .025, p.z + Math.sin(t * 17 + i * .3) * .025); ions.setMatrixAt(i, m4.compose(tmp, q, one)); }); ions.instanceMatrix.needsUpdate = true;
    const fast = st.fi === 4 || st.run; ep.forEach((p, i) => { p.x += dt * (fast ? .5 : .12) + (Math.random() - .5) * .05; p.y = clamp(p.y + (Math.random() - .5) * .06, -.45, .45); p.z = clamp(p.z + (Math.random() - .5) * .06, -.45, .45); if (p.x > 3) p.x = -3; els.setMatrixAt(i, m4.compose(p, q, one)); }); els.instanceMatrix.needsUpdate = true;
    ring.position.x = -3.2 + ((t * 2.2) % 1) * 6.4; });
}

/* ---------------- transformer: laminated core fans out, coils slide off, flux runs round the core ---------------- */
function transformer(){
  const R = rig(); R.camera.position.set(4.4, 3.4, 7.8); R.camera.lookAt(0, 0, 0);
  const sh = new THREE.Shape(); sh.moveTo(-1.7, -1.3); sh.lineTo(1.7, -1.3); sh.lineTo(1.7, 1.3); sh.lineTo(-1.7, 1.3); sh.closePath();
  const hole = new THREE.Path(); hole.moveTo(-.9, -.5); hole.lineTo(-.9, .5); hole.lineTo(.9, .5); hole.lineTo(.9, -.5); hole.closePath(); sh.holes.push(hole);
  const plates = []; const core = R.add('Laminated core', 'Сердечник из тонких пластин — железо ведёт поток, пластины гасят вихревые токи', /^(сердечник|желез|пластин)/, [0, 0, 0], g => {
    for (let i = 0; i < 8; i++){ const pl = G(new THREE.ExtrudeGeometry(sh, { depth:.09, bevelEnabled:false }), i % 2 ? 0x5a6680 : 0x6f7c96, { metalness:.6 }); pl.position.z = -.4 + i * .1; g.add(pl); plates.push(pl); } });
  core.onE = e => plates.forEach((p, i) => p.position.z = -.4 + i * .1 + (i - 3.5) * .22 * e);
  R.add('Primary coil N₁', 'Первичная обмотка N₁ — сюда подаём переменное напряжение', /^(первичн|вход|подаём|подаем)/, [0, 2.9, 0], g => { const h = new THREE.Mesh(helix(.62, 2, 8, .06), M(0xe0793f, { emissive:0x331100 })); h.position.x = -1.3; g.add(h); const l = letter('N₁', '#ffb27a', .5); l.position.set(-1.3, 1.6, .7); g.add(l); });
  R.add('Secondary coil N₂', 'Вторичная обмотка N₂ — больше витков, больше напряжение: V₂/V₁ = N₂/N₁', /^(вторичн|выход|отношен|витк|виток)/, [0, 2.9, 0], g => { const h = new THREE.Mesh(helix(.62, 2, 16, .035), M(0xffc94a, { emissive:0x221800 })); h.position.x = 1.3; g.add(h); const l = letter('N₂', '#ffe08a', .5); l.position.set(1.3, 1.6, .7); g.add(l); });
  const fl = [], path = new THREE.CatmullRomCurve3([V(-1.3, -.9, 0), V(1.3, -.9, 0), V(1.3, .9, 0), V(-1.3, .9, 0)], true, 'catmullrom', .02);
  R.add('Magnetic flux Φ', 'Поток Φ бежит по кольцу сердечника и меняется — во второй катушке наводится ЭДС', /^(поток|пол[еяю]$|магнитн|наво)/, [0, 0, 0], g => {
    for (let i = 0; i < 26; i++){ const s = new THREE.Mesh(new THREE.SphereGeometry(.1, 10, 8), new THREE.MeshBasicMaterial({ color:0x7fdcff })); g.add(s); fl.push(s); } });
  let s = 0; return driver(R, (t, dt) => { s += dt * .25; fl.forEach((f, i) => { const p = path.getPointAt((s + i / fl.length) % 1); f.position.set(p.x, p.y, plates[7].position.z + .2); }); /* flux on the front plate, always visible */ });
}

export const TEARDOWNS = { motor:() => motor(false), generator:() => motor(true), capacitor, battery, wire, transformer };
export function buildTeardown(kind){ return (TEARDOWNS[kind] || TEARDOWNS.motor)(); }
