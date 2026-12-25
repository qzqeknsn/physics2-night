// Per-task 3D scenes: every task gets ITS OWN picture (ring → ring, rails → rails…) with the task's numbers.
import * as THREE from 'three';

const C = { cu:0xe0793f, blue:0x4cc3ff, pink:0xff3d7f, plus:0xff5a4e, minus:0x3d8bff, gold:0xffc94a, white:0xeef3f6, dim:0x41505c, green:0x3fd68a, violet:0xb48cff };
const V = (x=0, y=0, z=0) => new THREE.Vector3(x, y, z);
const mat = (c, o={}) => new THREE.MeshStandardMaterial({ color:c, roughness:.45, metalness:.15, ...o });
const sph = (r, c, o) => new THREE.Mesh(new THREE.SphereGeometry(r, 32, 16), mat(c, o));
function txt(s, color='#fff', h=.34, bg){
  // "X_L − X_C", "F_A", "q_{in}" → real subscripts drawn smaller and lower
  const parts = []; String(s).replace(/_\{([^}]*)\}|_([A-Za-z0-9а-я]+)|([^_]+|_)/g, (m, a, b, c) => { if (a !== undefined || b !== undefined) parts.push([a ?? b, 1]); else parts.push([c, 0]); return m; });
  const F0 = '700 56px Rubik, sans-serif', F1 = '700 38px Rubik, sans-serif';
  const g0 = document.createElement('canvas').getContext('2d'); let w = 36; parts.forEach(([t, sub]) => { g0.font = sub ? F1 : F0; w += g0.measureText(t).width; }); w = Math.ceil(w);
  const K = 3, cv = document.createElement('canvas'); cv.width = w * K; cv.height = 80 * K; const g = cv.getContext('2d'); g.scale(K, K);   // 3× resolution: sharp labels on big / Retina screens
  const box = bg || (String(s).length > 2 ? 'rgba(10,16,28,.86)' : null);
  if (box){ g.fillStyle = box; g.beginPath(); g.roundRect(3, 6, w-6, 68, 6); g.fill(); if (!bg){ g.strokeStyle = color; g.lineWidth = 4; g.stroke(); } }
  g.fillStyle = color; g.textBaseline = 'middle'; let x = 18; parts.forEach(([t, sub]) => { g.font = sub ? F1 : F0; g.fillText(t, x, sub ? 54 : 42); x += g.measureText(t).width; });
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map:tex, depthTest:false, transparent:true })); sp.scale.set(h * w / 80, h, 1); sp.renderOrder = 10; return sp;
}
const at = (o, x, y, z=0) => (o.position.set(x, y, z), o);
function bar(a, b, r=.04, c=C.dim, o){ const d = b.clone().sub(a), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 10), mat(c, o)); m.position.copy(a).add(b).multiplyScalar(.5); m.quaternion.setFromUnitVectors(V(0,1,0), d.normalize()); return m; }
function arr(from, dir, len, color, head){ const a = new THREE.ArrowHelper(dir.clone().normalize(), from, Math.max(.05, len), color, head ?? Math.min(.32, len*.35), Math.min(.2, len*.25)); return a; }
function setArr(a, from, dir, len){ a.position.copy(from); if (dir.lengthSq()) a.setDirection(dir.clone().normalize()); a.setLength(Math.max(.05, len), Math.min(.32, len*.35), Math.min(.2, len*.25)); }
function base(cam=[0,1.2,8.5], look=[0,0,0]){
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x223344, 1.1));
  const d = new THREE.DirectionalLight(0xffffff, 1.4); d.position.set(4, 8, 6); scene.add(d);
  const camera = new THREE.PerspectiveCamera(45, 1, .1, 300); camera.position.set(...cam); camera.lookAt(...look);
  const grid = new THREE.GridHelper(24, 48, 0x2a3a46, 0x1c2a33); grid.position.y = -2.6; scene.add(grid);
  return { scene, camera };
}
const charge = (sign, r=.3) => { const s = sph(r, sign > 0 ? C.plus : C.minus); s.add(at(txt(sign > 0 ? '+' : '−', '#fff', .45), 0, 0, 0)); return s; };
function dashed(a, b, color=0x9fb3c2){ const g = new THREE.BufferGeometry().setFromPoints([a, b]); const l = new THREE.Line(g, new THREE.LineDashedMaterial({ color, dashSize:.12, gapSize:.08 })); l.computeLineDistances(); return l; }
function line(pts, color=C.dim, opacity=1){ return new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color, transparent:opacity < 1, opacity })); }
function ringMesh(R, tube, color, seg=64){ return new THREE.Mesh(new THREE.TorusGeometry(R, tube, 12, seg), mat(color)); }
/* B field shown as a grid of dots (out) or crosses (in) on a plane, or arrows */
function bField(dirIn, w=6, h=4, z=-.6, step=.8){
  const g = new THREE.Group();
  for (let x = -w/2; x <= w/2 + 1e-6; x += step) for (let y = -h/2; y <= h/2 + 1e-6; y += step) g.add(at(txt(dirIn ? '×' : '•', '#4cc3ff', .3), x, y, z));
  return g;
}
function bArrows(dir, w=6, h=3.2, n=5, color=C.blue, len){
  const g = new THREE.Group(), d = dir.clone().normalize(), L = len ?? 5.5;
  const perp = Math.abs(d.y) > .9 ? V(1,0,0) : V(0,1,0), perp2 = d.clone().cross(perp).normalize();
  for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++){
    const o = perp.clone().multiplyScalar(-h/2 + h*i/(n-1)).add(perp2.clone().multiplyScalar(j ? .9 : -.9)).add(d.clone().multiplyScalar(-L/2));
    const a = arr(o, d, L, color, .25); a.line.material.transparent = true; a.line.material.opacity = .55; g.add(a);
  }
  return g;
}
/* moving dots along a polyline: returns group + tick(t, speed) */
function flow(pts, n=8, color=C.gold, r=.06){
  const g = new THREE.Group(), segs = []; let L = 0;
  for (let i = 0; i < pts.length - 1; i++){ const l = pts[i].distanceTo(pts[i+1]); segs.push([pts[i], pts[i+1], L, l]); L += l; }
  const dots = Array.from({ length:n }, () => { const d = sph(r, color, { emissive:color, emissiveIntensity:.8 }); g.add(d); return d; });
  g.tick = (t, sp=1) => dots.forEach((d, i) => { let s = ((t*sp*.8 + i/n*L) % L + L) % L; const sg = segs.find(q => s >= q[2] && s <= q[2] + q[3]) || segs[segs.length-1]; d.position.copy(sg[0]).lerp(sg[1], (s - sg[2]) / sg[3]); });
  return g;
}

/* ---------- circuit builder: el / ser / par ---------- */
const EW = 1.5, EH = 1.1;
function lay(n){ if (n.k === 'ser'){ n.w = n.a.reduce((s, x) => s + lay(x).w, 0) + (n.a.length - 1) * .25; n.h = Math.max(...n.a.map(x => x.h)); }
  else if (n.k === 'par'){ n.a.forEach(lay); n.w = Math.max(...n.a.map(x => x.w)) + .6; n.h = n.a.reduce((s, x) => s + x.h, 0); } else { n.w = EW; n.h = EH; } return n; }
function drawEl(g, n, x, y, wires){
  const L = x, R = x + n.w, cx = (L + R) / 2;
  const W = (a, b) => { g.add(bar(a, b, .03, 0x8fa3b1)); wires.push([a, b]); };
  if (n.k === 'ser'){ let px = x; n.a.forEach((c, i) => { drawEl(g, c, px, y, wires); px += c.w; if (i < n.a.length - 1){ W(V(px, y), V(px + .25, y)); px += .25; } }); return; }
  if (n.k === 'par'){ let py = y + n.h/2; const ys = n.a.map(c => { const yy = py - c.h/2; py -= c.h; return yy; });
    W(V(L, ys[0]), V(L, ys[ys.length-1])); W(V(R, ys[0]), V(R, ys[ys.length-1]));
    n.a.forEach((c, i) => { const ox = L + .3 + (n.w - .6 - c.w) / 2; W(V(L, ys[i]), V(ox, ys[i])); drawEl(g, c, ox, ys[i], wires); W(V(ox + c.w, ys[i]), V(R, ys[i])); }); return; }
  // element
  const t = n.t, col = n.c || (t === 'C' ? C.blue : t === 'R' ? C.cu : t === 'bat' ? C.gold : t === 'L' ? C.violet : C.cu);
  if (t === 'C'){ W(V(L, y), V(cx - .12, y)); W(V(cx + .12, y), V(R, y)); g.add(at(new THREE.Mesh(new THREE.BoxGeometry(.07, .7, .5), mat(col)), cx - .12, y)); g.add(at(new THREE.Mesh(new THREE.BoxGeometry(.07, .7, .5), mat(col)), cx + .12, y)); }
  else if (t === 'R' || t === 'heater'){ const pts = [V(L, y), V(cx - .45, y)]; for (let i = 0; i < 6; i++) pts.push(V(cx - .45 + (i + .5) * .15, y + (i % 2 ? -.18 : .18))); pts.push(V(cx + .45, y), V(R, y));
    for (let i = 0; i < pts.length - 1; i++) g.add(bar(pts[i], pts[i+1], .035, col, t === 'heater' ? { emissive:0xff5a1e, emissiveIntensity:.9 } : {})); wires.push([V(L, y), V(R, y)]); }
  else if (t === 'L'){ W(V(L, y), V(cx - .45, y)); W(V(cx + .45, y), V(R, y)); const pts = []; for (let i = 0; i <= 80; i++){ const a = i / 80 * Math.PI * 2 * 5; pts.push(V(cx - .45 + i / 80 * .9, y + Math.sin(a) * .2, Math.cos(a) * .2)); } g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, .025, 6), mat(col))); }
  else if (t === 'lamp'){ W(V(L, y), V(cx - .25, y)); W(V(cx + .25, y), V(R, y)); g.add(at(sph(.28, 0xfff3b0, { emissive:0xffd25a, emissiveIntensity:1.2, transparent:true, opacity:.9 }), cx, y)); }
  else if (t === 'bat'){ W(V(L, y), V(cx - .1, y)); W(V(cx + .1, y), V(R, y)); g.add(at(new THREE.Mesh(new THREE.BoxGeometry(.06, .8, .3), mat(C.gold)), cx - .1, y)); g.add(at(new THREE.Mesh(new THREE.BoxGeometry(.1, .45, .3), mat(C.gold)), cx + .1, y)); g.add(at(txt('+', '#ffc94a', .3), cx - .32, y + .4)); }
  if (n.s) g.add(at(txt(n.s, '#fff', .26, 'rgba(8,16,21,.75)'), cx, y + (t === 'R' || t === 'heater' ? .42 : .55)));
}
const el = (t, s, c) => ({ k:'el', t, s, c }), ser = (...a) => ({ k:'ser', a }), par = (...a) => ({ k:'par', a });
/* whole loop: top = network, bottom = source (battery el or label) */
function circuitScene(net, src, o={}){
  const { scene, camera } = base([0, .4, 9]); const g = new THREE.Group(); scene.add(g); const wires = [];
  lay(net); const s = src ? lay(src) : null; const W = Math.max(net.w, s ? s.w : 0) + 1.2, top = net.h/2 + .3, bot = -(s ? s.h/2 : 0) - 1.2 - net.h/2 + .3;
  const x0 = -W/2, x1 = W/2;
  const nx = -net.w/2; drawEl(g, net, nx, top, wires);
  const Wr = (a, b) => { g.add(bar(a, b, .03, 0x8fa3b1)); wires.push([a, b]); };
  Wr(V(x0, top), V(nx, top)); Wr(V(nx + net.w, top), V(x1, top)); Wr(V(x1, top), V(x1, bot)); Wr(V(x0, bot), V(x0, top));
  if (s){ const sx = -s.w/2; Wr(V(x1, bot), V(sx + s.w, bot)); drawEl(g, s, sx, bot, wires); Wr(V(sx, bot), V(x0, bot)); } else Wr(V(x1, bot), V(x0, bot));
  if (o.terminals){ g.add(at(txt(o.terminals[0], '#ffc94a', .3), x0 - .4, (top + bot)/2)); g.add(at(txt(o.terminals[1], '#ffc94a', .3), x1 + .4, (top + bot)/2)); }
  const loop = [V(x0, bot), V(x0, top), V(x1, top), V(x1, bot), V(x0, bot)], f = flow(loop, 14); g.add(f);
  const sc = Math.min(1, 7.5 / W); g.scale.setScalar(sc); g.position.y = -(top + bot) / 2 * sc;
  return { scene, camera, tick:(t) => f.tick(t, 1.2), g };
}

/* ---------- scene types ---------- */
const T = {};
// point charges with force arrows on one target: q:[{q, x, y, s}] (s = label), target index, scale
T.charges = o => { const { scene, camera } = base(); const sc = o.sc || 1, ps = o.q.map(c => V(c.x*sc, c.y*sc, 0));
  const ms = o.q.map((c, i) => { const m = charge(c.q, .28); at(m, ps[i].x, ps[i].y); scene.add(m); scene.add(at(txt(c.s, '#fff', .3, 'rgba(8,16,21,.75)'), ps[i].x + (c.lx || 0), ps[i].y + (c.ly ?? .6))); return m; });
  (o.d || []).forEach(([i, j, s]) => { scene.add(dashed(ps[i], ps[j])); const mid = ps[i].clone().add(ps[j]).multiplyScalar(.5); scene.add(at(txt(s, '#9fe3ff', .28), mid.x + (o.dOff?.[0] ?? 0), mid.y - .3 + (o.dOff?.[1] ?? 0))); });
  const arrows = []; const tg = o.target ?? -1; let net = V();
  if (tg >= 0){ o.q.forEach((c, i) => { if (i === tg) return; const r = ps[tg].clone().sub(ps[i]); const sgn = Math.sign(c.q * o.q[tg].q); const dir = r.clone().normalize().multiplyScalar(sgn); const F = Math.abs(c.q * o.q[tg].q) / r.lengthSq(); net.add(dir.clone().multiplyScalar(F)); arrows.push([dir, F, i]); });
    const mx = Math.max(...arrows.map(a => a[1]), net.length()); arrows.forEach(([dir, F, i]) => { const a = arr(ps[tg], dir, .6 + 1.3*F/mx, C.gold); scene.add(a); scene.add(at(txt('F' + (o.fl?.[i] ?? ''), '#ffc94a', .26), ps[tg].x + dir.x*(1.1 + 1.3*F/mx), ps[tg].y + dir.y*(1.1 + 1.3*F/mx))); });
    if (arrows.length > 1){ const a = arr(ps[tg], net, .6 + 1.3*net.length()/mx, C.green); scene.add(a); scene.add(at(txt('F сумм.', '#3fd68a', .26), ps[tg].x + net.clone().normalize().x*(1.3 + 1.3*net.length()/mx), ps[tg].y + net.clone().normalize().y*(1.3 + 1.3*net.length()/mx) - .25)); } }
  if (o.zero !== undefined){ const z = sph(.12, C.green, { emissive:C.green }); at(z, o.zero*sc, 0); scene.add(z); scene.add(at(txt('E = 0 ?', '#3fd68a', .3), o.zero*sc, -.55));
    [0, 1].forEach(i => { const d = V(o.zero*sc, 0).sub(ps[i]).normalize(); const a = arr(V(o.zero*sc, 0), d, .9, i ? C.pink : C.cu); scene.add(a); }); }
  if (o.move){ const [i, to] = o.move, a = ps[i].clone(), b = V(to[0]*sc, to[1]*sc); scene.add(dashed(a, b, 0xffc94a)); scene.add(at(txt(o.moveS || 'C', '#ffc94a', .3), b.x, b.y + .5)); const ghost = charge(o.q[i].q, .28); ghost.material.transparent = true; ghost.material.opacity = .35; at(ghost, b.x, b.y); scene.add(ghost);
    return { scene, camera, update:t => { const k = (Math.sin(t*1.2) + 1)/2; ms[i].position.lerpVectors(a, b, k); } }; }
  return { scene, camera, update:t => ms.forEach((m, i) => m.scale.setScalar(1 + .05*Math.sin(t*3 + i))) };
};
// one charge + point P with field (or force) arrow
T.fieldPoint = o => { const { scene, camera } = base(); const q = charge(o.q, .32); scene.add(at(q, -2, 0)); scene.add(at(txt(o.qs, '#fff', .3, 'rgba(8,16,21,.75)'), -2, .7));
  const P = o.test ? charge(o.test, .2) : sph(.1, C.white); at(P, 1.8, 0); scene.add(P); scene.add(at(txt(o.ps || 'P', '#fff', .3), 1.8, .55));
  scene.add(dashed(V(-2, 0), V(1.8, 0))); scene.add(at(txt(o.r, '#9fe3ff', .28), 0, -.35));
  const dir = V(o.dir ?? Math.sign(o.q), 0); const a = arr(V(1.8, 0), dir, 1.4, o.color || C.gold); scene.add(a); scene.add(at(txt(o.lab || 'E', o.color ? '#ff3d7f' : '#ffc94a', .3), 1.8 + dir.x*1.7, .3));
  if (o.vRings){ for (let i = 1; i <= 4; i++){ const r = ringMesh(i*.9, .012, o.q > 0 ? C.plus : C.minus); r.material.transparent = true; r.material.opacity = .35; at(r, -2, 0); scene.add(r); } }
  return { scene, camera, update:t => { a.setLength(1.2 + .2*Math.sin(t*3), .3, .18); } };
};
// uniform field between plates; particle accelerates
T.plates = o => { const { scene, camera } = base([0, 1, 8.5]); const pl = (x, c) => at(new THREE.Mesh(new THREE.BoxGeometry(.12, 3.2, 2), mat(c, { transparent:true, opacity:.85 })), x, 0);
  scene.add(pl(-2.2, C.plus), pl(2.2, C.minus)); scene.add(at(txt('+', '#ff5a4e', .5), -2.2, 1.9), at(txt('−', '#3d8bff', .5), 2.2, 1.9));
  for (let i = 0; i < 5; i++){ const a = arr(V(-2.1, -1.2 + i*.6, 0), V(1, 0), 4.1, C.cu, .2); a.line.material.transparent = true; a.line.material.opacity = .45; scene.add(a); }
  scene.add(at(txt(o.top || '', '#fff', .3, 'rgba(8,16,21,.75)'), 0, 2.2)); if (o.d){ scene.add(dashed(V(-2.2, -1.9), V(2.2, -1.9))); scene.add(at(txt(o.d, '#9fe3ff', .28), 0, -2.2)); }
  let p = null, fa = null; if (o.part){ const neg = o.part === 'e'; p = charge(neg ? -1 : 1, .16); scene.add(p); fa = arr(V(), V(neg ? -1 : 1, 0), .8, C.gold); scene.add(fa); scene.add(at(txt(neg ? 'электрон' : 'протон', '#fff', .26), 0, -1.45)); }
  if (o.pts){ o.pts.forEach(([x, s]) => { scene.add(at(sph(.08, C.white), x, .9)); scene.add(at(txt(s, '#fff', .26), x, 1.25)); }); }
  return { scene, camera, update:t => { if (!p) return; const neg = o.part === 'e', k = (t*.45) % 1, x = neg ? 2.0 - 4*k*k : -2.0 + 4*k*k; p.position.set(x, -.9, 0); fa.position.set(x, -.9, 0); } };
};
// many electrons flying into a ball (counting electrons)
T.electrons = o => { const { scene, camera } = base(); const b = sph(1, C.dim, { transparent:true, opacity:.5 }); scene.add(b); scene.add(at(txt(o.s, '#fff', .32, 'rgba(8,16,21,.75)'), 0, 1.6));
  const es = Array.from({ length:40 }, (_, i) => { const e = sph(.07, C.minus, { emissive:C.minus }); scene.add(e); e.userData = { a:i*2.39, y:(i % 9 - 4) * .2 }; return e; });
  scene.add(at(txt('каждый: −1.6×10⁻¹⁹ C', '#3d8bff', .28), 0, -1.6));
  return { scene, camera, update:t => es.forEach((e, i) => { const k = ((t*.3 + i/40) % 1), r = 3.2 - 2.4*k; e.position.set(Math.cos(e.userData.a + t*.5)*r, e.userData.y*(1 - k*.6), Math.sin(e.userData.a + t*.5)*r); }) };
};
// closed Gaussian surface with charges inside
T.gauss = o => { const { scene, camera } = base(); const s = new THREE.Mesh(new THREE.SphereGeometry(2, 40, 20), mat(C.blue, { transparent:true, opacity:.13, side:THREE.DoubleSide })), w = new THREE.Mesh(new THREE.SphereGeometry(2, 20, 12), new THREE.MeshBasicMaterial({ color:C.blue, wireframe:true, transparent:true, opacity:.25 }));
  scene.add(s, w); o.q.forEach((c, i) => { const a = i / o.q.length * Math.PI * 2, m = charge(c[0], .25); at(m, Math.cos(a)*.8, Math.sin(a)*.8); scene.add(m); scene.add(at(txt(c[1], '#fff', .26), Math.cos(a)*.8, Math.sin(a)*.8 + .45)); });
  const g = new THREE.Group(); for (let i = 0; i < 22; i++){ const y = 1 - i/21*2, r = Math.sqrt(1 - y*y), th = i*2.4, d = V(Math.cos(th)*r, y, Math.sin(th)*r); g.add(arr(d.clone().multiplyScalar(1.6), d, 1.3, C.cu, .2)); } scene.add(g);
  scene.add(at(txt(o.s, '#9fe3ff', .3, 'rgba(8,16,21,.75)'), 0, 2.5));
  return { scene, camera, update:t => { g.rotation.y = t*.2; w.rotation.y = t*.1; } };
};
// flat area in a uniform field, tilted by angle; field = E or B
T.area = o => { const { scene, camera } = base([3, 2.2, 7.5]); const ang = (o.ang || 0) * Math.PI/180;
  const pg = new THREE.Group(); const plate = new THREE.Mesh(o.circle ? new THREE.CircleGeometry(1.2, 40) : new THREE.PlaneGeometry(2.2, 2.2), mat(o.B ? C.violet : C.cu, { side:THREE.DoubleSide, transparent:true, opacity:.55 })); pg.add(plate);
  const n = arr(V(), V(0, 0, 1), 1.6, C.green); pg.add(n); pg.add(at(txt('n', '#3fd68a', .3), 0, .25, 1.8)); scene.add(pg); pg.rotation.y = ang;
  const fl = bArrows(V(0, 0, 1), 3.5, 2.4, 4, o.B ? C.blue : C.cu, 6); scene.add(fl);
  scene.add(at(txt((o.B ? 'B' : 'E') + ' = ' + o.f, o.B ? '#4cc3ff' : '#e0793f', .32, 'rgba(8,16,21,.75)'), -2.2, 1.9, 0)); scene.add(at(txt(o.a, '#fff', .3, 'rgba(8,16,21,.75)'), 0, -1.7));
  if (o.ang) scene.add(at(txt('θ = ' + o.ang + '°', '#3fd68a', .3), 1.4, 1.2));
  if (o.turns) scene.add(at(txt(o.turns, '#b48cff', .3), 0, 1.6));
  return { scene, camera, update:t => { fl.children.forEach((a, i) => a.position.z = -3 + ((t*.8 + i*.13) % 1) * .4); } };
};
// triangular prism in horizontal field
T.prism = o => { const { scene, camera } = base([4, 2.5, 7]); const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(0, 2); sh.lineTo(2/Math.tan(Math.PI/3)*1.73, 0); sh.closePath();
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth:2, bevelEnabled:false }), mat(C.cu, { transparent:true, opacity:.5, side:THREE.DoubleSide })); m.position.set(-1, -1, -1); scene.add(m);
  const fl = bArrows(V(1, 0, 0), 2.2, 1.6, 4, C.blue, 7); scene.add(fl); scene.add(at(txt('E = 7.80×10⁴ N/C →', '#4cc3ff', .3, 'rgba(8,16,21,.75)'), 0, 2)); scene.add(at(txt('вход: Φ < 0', '#ff3d7f', .28), -1.6, -1.6)); scene.add(at(txt('выход: Φ > 0', '#3fd68a', .28), 2, -1.6));
  return { scene, camera, update:t => fl.children.forEach((a, i) => a.position.x = -3.5 + ((t*.8 + i*.17) % 1) * .4) };
};
// long line charge with cylindrical Gaussian surface
T.line = o => { const { scene, camera } = base([2, 1.5, 8]); const rod = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, 9, 12), mat(C.plus)); rod.rotation.z = Math.PI/2; scene.add(rod);
  for (let i = -8; i <= 8; i++) scene.add(at(txt('+', '#ff5a4e', .22), i*.5, .22));
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 3, 32, 1, true), mat(C.blue, { transparent:true, opacity:.15, side:THREE.DoubleSide })); cyl.rotation.z = Math.PI/2; scene.add(cyl);
  const g = new THREE.Group(); for (let i = 0; i < 12; i++){ const a = i/12*Math.PI*2; g.add(arr(V(-1 + (i % 3), Math.cos(a)*.15, Math.sin(a)*.15), V(0, Math.cos(a), Math.sin(a)), 1.8, C.cu, .2)); } scene.add(g);
  scene.add(dashed(V(0, 0), V(0, 1.3))); scene.add(at(txt(o.r, '#9fe3ff', .28), .5, .7)); scene.add(at(txt(o.s, '#fff', .3, 'rgba(8,16,21,.75)'), 0, 2.2));
  return { scene, camera, update:t => g.rotation.x = t*.3 };
};
// infinite sheet
T.sheet = o => { const { scene, camera } = base([5, 1.5, 6]); scene.add(new THREE.Mesh(new THREE.BoxGeometry(.06, 4, 4), mat(C.plus, { transparent:true, opacity:.6 })));
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++){ scene.add(arr(V(.05, i*1.1, j*1.1), V(1, 0, 0), 1.6, C.cu, .22)); scene.add(arr(V(-.05, i*1.1, j*1.1), V(-1, 0, 0), 1.6, C.cu, .22)); }
  scene.add(at(txt(o.s, '#fff', .3, 'rgba(8,16,21,.75)'), 0, 2.6)); scene.add(at(txt('E = σ/(2ε₀) с обеих сторон', '#e0793f', .28), 0, -2.3)); return { scene, camera, update:() => {} };
};
// charged conducting sphere
T.ball = o => { const { scene, camera } = base(); const b = sph(1.4, C.dim, { metalness:.8, roughness:.25 }); scene.add(b); const dots = new THREE.Group(); scene.add(dots);
  for (let i = 0; i < 40; i++){ const y = 1 - i/39*2, r = Math.sqrt(1 - y*y), th = i*2.4; dots.add(at(txt('+', '#ff5a4e', .22), Math.cos(th)*r*1.45, y*1.45, Math.sin(th)*r*1.45)); }
  scene.add(dashed(V(0, 0), V(1.4, 0))); scene.add(at(txt(o.r, '#9fe3ff', .28), .7, -.3)); scene.add(at(txt(o.s, '#fff', .3, 'rgba(8,16,21,.75)'), 0, 2.2));
  if (o.center) { scene.add(at(sph(.08, C.green, { emissive:C.green }), 0, 0)); scene.add(at(txt(o.center, '#3fd68a', .28), 0, .35)); }
  return { scene, camera, update:t => dots.rotation.y = t*.25 };
};
// charged ring, point P on axis, dE from opposite elements
T.ring = o => { const { scene, camera } = base([5.5, 2.2, 6]); const R = 1.3, X = 1.75;
  const rg = ringMesh(R, .06, C.plus); rg.rotation.y = Math.PI/2; scene.add(rg); for (let i = 0; i < 16; i++){ const a = i/16*Math.PI*2; scene.add(at(txt('+', '#ff5a4e', .2), 0, Math.cos(a)*(R + .18), Math.sin(a)*(R + .18))); }
  scene.add(line([V(-1.5, 0), V(5, 0)], 0x9fb3c2)); const P = sph(.1, C.white); at(P, X, 0); scene.add(P); scene.add(at(txt('P', '#fff', .3), X, .35));
  scene.add(at(txt(o.a, '#9fe3ff', .28), 0, R/2 + .2, .5)); scene.add(dashed(V(0, 0), V(0, R))); scene.add(at(txt(o.x, '#9fe3ff', .28), X/2, -.3));
  const e1 = arr(V(X, 0), V(X, -R).normalize(), 1, C.cu), e2 = arr(V(X, 0), V(X, R).normalize(), 1, C.cu), en = arr(V(X, 0), V(1, 0), 1.6, C.green); scene.add(e1, e2, en);
  scene.add(at(txt('dE', '#e0793f', .26), X + .7, -.8), at(txt('dE', '#e0793f', .26), X + .7, .8), at(txt('E (только вдоль оси)', '#3fd68a', .26), X + 2, .3)); scene.add(at(txt(o.s, '#fff', .3, 'rgba(8,16,21,.75)'), 1, 2.3));
  const el1 = sph(.1, C.gold, { emissive:C.gold }), el2 = sph(.1, C.gold, { emissive:C.gold }); scene.add(el1, el2);
  return { scene, camera, update:t => { const a = t*.6; const p1 = V(0, Math.cos(a)*R, Math.sin(a)*R), p2 = p1.clone().multiplyScalar(-1).setX(0); el1.position.copy(p1); el2.position.copy(p2);
    setArr(e1, V(X, 0), V(X, 0).sub(p1), 1.1); setArr(e2, V(X, 0), V(X, 0).sub(p2), 1.1); } };
};
// parallel-plate capacitor with optional dielectric
T.cap = o => { const { scene, camera } = base([3, 2, 7.5]); const pl = (y, c) => at(new THREE.Mesh(new THREE.BoxGeometry(3, .08, 2.2), mat(c)), 0, y);
  scene.add(pl(.7, C.plus), pl(-.7, C.minus)); for (let i = -4; i <= 4; i++){ scene.add(at(txt('+', '#ff5a4e', .22), i*.33, .95)); scene.add(at(txt('−', '#3d8bff', .22), i*.33, -.95)); }
  const fl = new THREE.Group(); for (let i = -3; i <= 3; i++) fl.add(arr(V(i*.42, .65, 0), V(0, -1, 0), 1.3, C.cu, .15)); scene.add(fl);
  let die = null; if (o.k){ die = new THREE.Mesh(new THREE.BoxGeometry(3, 1.2, 2.1), mat(C.violet, { transparent:true, opacity:.35 })); scene.add(die); scene.add(at(txt('κ = ' + o.k, '#b48cff', .3), 2.2, 0)); }
  scene.add(at(txt(o.s, '#fff', .3, 'rgba(8,16,21,.75)'), 0, 1.8)); if (o.d){ scene.add(dashed(V(-1.8, .7), V(-1.8, -.7))); scene.add(at(txt(o.d, '#9fe3ff', .28), -2.4, 0)); }
  if (o.idisp){ scene.add(at(txt('I_d между пластинами', '#3fd68a', .28), 0, -1.6)); }
  if (o.bat){ const w = [V(-1.5, .7), V(-2.6, .7), V(-2.6, -.7), V(-1.5, -.7)]; for (let i = 0; i < 3; i++) scene.add(bar(w[i], w[i+1], .03, 0x8fa3b1)); scene.add(at(new THREE.Mesh(new THREE.BoxGeometry(.4, .5, .4), mat(C.gold)), -2.6, 0)); scene.add(at(txt(o.bat, '#ffc94a', .28), -3.3, 0)); }
  return { scene, camera, update:t => { fl.children.forEach(a => a.position.y = .65 - ((t*.6) % 1)*.1); if (die) die.position.x = Math.sin(t*.7)*.4; } };
};
// piece of wire with drifting electrons
T.wire = o => { const { scene, camera } = base([1.5, 1.8, 7.5]); const w = new THREE.Mesh(new THREE.CylinderGeometry(.6, .6, 6, 32, 1, true), mat(o.c || C.cu, { transparent:true, opacity:.35, side:THREE.DoubleSide, emissive:o.hot ? 0xff3a10 : 0, emissiveIntensity:o.hot ? .6 : 0 })); w.rotation.z = Math.PI/2; scene.add(w);
  const cap = new THREE.Mesh(new THREE.CircleGeometry(.6, 32), mat(C.gold, { transparent:true, opacity:.6, side:THREE.DoubleSide })); cap.rotation.y = Math.PI/2; cap.position.x = 3; scene.add(cap);
  const es = Array.from({ length:30 }, (_, i) => { const e = sph(.06, C.minus, { emissive:C.minus }); e.userData = { y:Math.cos(i*2.4)*.4, z:Math.sin(i*2.4)*.4 }; scene.add(e); return e; });
  scene.add(arr(V(-1, 1.1), V(1, 0), 2, C.gold)); scene.add(at(txt('I →', '#ffc94a', .3), 1.5, 1.1)); scene.add(at(txt('электроны ←', '#3d8bff', .26), -2, -1));
  scene.add(at(txt(o.s, '#fff', .3, 'rgba(8,16,21,.75)'), 0, 1.8)); if (o.L) { scene.add(dashed(V(-3, -.9), V(3, -.9))); scene.add(at(txt(o.L, '#9fe3ff', .28), 1, -1.2)); } if (o.A) scene.add(at(txt(o.A, '#ffc94a', .28), 3.3, .9));
  return { scene, camera, update:t => es.forEach((e, i) => e.position.set(3 - ((t*.35 + i/30) % 1)*6, e.userData.y + Math.sin(t*9 + i)*.05, e.userData.z)) };
};
// charged particle in magnetic field (circle / helix)
T.particleB = o => { const { scene, camera } = base([0, 1, 8.5]); scene.add(bField(true, 6.4, 4, -.6)); scene.add(at(txt('B ' + o.B + ' (× = в экран)', '#4cc3ff', .3, 'rgba(8,16,21,.75)'), 0, 2.4));
  const neg = o.q < 0, p = charge(neg ? -1 : 1, .17); scene.add(p); const R = 1.5, path = ringMesh(R, .015, C.gold, 96); path.material.transparent = true; path.material.opacity = o.ang ? .25 : .7; scene.add(path);
  const va = arr(V(), V(1, 0), 1, C.green), fa = arr(V(), V(1, 0), 1, C.pink); scene.add(va, fa); const vl = txt('v', '#3fd68a', .3), fl = txt('F', '#ff3d7f', .3); scene.add(vl, fl);
  scene.add(at(txt(o.s, '#fff', .28, 'rgba(8,16,21,.75)'), 0, -2.25)); if (!o.ang){ scene.add(dashed(V(0, 0), V(R, 0))); scene.add(at(txt('r', '#9fe3ff', .3), R/2, .25)); }
  if (o.ang) scene.add(at(txt('угол v и B: ' + o.ang + '°', '#3fd68a', .28), 2.2, 1.7));
  return { scene, camera, update:t => { const a = t*1.1 * (neg ? 1 : -1), pos = V(Math.cos(a)*R, Math.sin(a)*R, o.ang ? ((t*.4) % 2 - 1) * 1.5 : 0); p.position.copy(pos);
    const v = V(-Math.sin(a), Math.cos(a)).multiplyScalar(neg ? 1 : -1), f = pos.clone().setZ(0).negate().normalize(); setArr(va, pos, v, 1); setArr(fa, pos, f, .8); vl.position.copy(pos).add(v.clone().multiplyScalar(1.25)); fl.position.copy(pos).add(f.clone().multiplyScalar(1.05)); } };
};
// velocity selector: E down, B in, particle goes straight
T.selector = o => { const { scene, camera } = base([0, 1, 8.5]); scene.add(bField(true, 5, 2.2, -.6)); const pl = (y, c) => at(new THREE.Mesh(new THREE.BoxGeometry(5.4, .08, 1.6), mat(c)), 0, y); scene.add(pl(1.3, C.plus), pl(-1.3, C.minus));
  const p = charge(1, .15); scene.add(p); const fe = arr(V(), V(0, -1), .9, C.cu), fb = arr(V(), V(0, 1), .9, C.blue); scene.add(fe, fb);
  scene.add(at(txt('qE ↓', '#e0793f', .28), -1.5, -.9), at(txt('qvB ↑', '#4cc3ff', .28), -1.5, .9), at(txt(o.s, '#fff', .28, 'rgba(8,16,21,.75)'), 0, 2), at(txt('qE = qvB → v = E/B', '#3fd68a', .3), 0, -2));
  return { scene, camera, update:t => { const x = ((t*.4) % 1) * 6 - 3; p.position.set(x, 0, 0); fe.position.set(x, 0, 0); fb.position.set(x, 0, 0); } };
};
// Hall slab
T.hall = o => { const { scene, camera } = base([3, 2.5, 7]); scene.add(new THREE.Mesh(new THREE.BoxGeometry(4, 1.6, .5), mat(C.cu, { transparent:true, opacity:.4 }))); scene.add(bArrows(V(0, 0, -1), 3, 1.2, 3, C.blue, 3));
  const es = Array.from({ length:18 }, (_, i) => { const e = sph(.06, C.minus, { emissive:C.minus }); scene.add(e); return e; });
  scene.add(at(txt('− − − − (верх)', '#3d8bff', .26), 0, 1.05), at(txt('+ + + + (низ)', '#ff5a4e', .26), 0, -1.05), at(txt(o.s, '#fff', .28, 'rgba(8,16,21,.75)'), 0, 2), at(txt('V_H = IB/(n q t)', '#3fd68a', .3), 0, -1.8));
  return { scene, camera, update:t => es.forEach((e, i) => { const k = (t*.3 + i/18) % 1; e.position.set(2 - k*4, -.5 + Math.min(1.2, k*2.2) * (i % 2 ? .9 : .7), .1); }) };
};
// straight wire segment in uniform B: force arrow; optional gravity
T.wireB = o => { const { scene, camera } = base([3, 2, 7.5]); const ang = (o.ang ?? 90) * Math.PI/180, d = V(Math.sin(ang), 0, -Math.cos(ang));
  const w = bar(d.clone().multiplyScalar(-2), d.clone().multiplyScalar(2), .06, C.cu); scene.add(w); scene.add(arr(d.clone().multiplyScalar(1), d, 1.2, C.gold)); scene.add(at(txt('I', '#ffc94a', .3), d.x*2.4, .3, d.z*2.4));
  scene.add(bArrows(V(0, 0, -1), 4, 2.4, 4, C.blue, 5)); scene.add(at(txt('B →', '#4cc3ff', .3), -2.6, 1.6, 0));
  const F = arr(V(0, 0), V(0, 1), 1.6, C.pink); scene.add(F); scene.add(at(txt('F = BIL sinθ', '#ff3d7f', .3), .4, 2));
  if (o.g){ scene.add(arr(V(0, 0), V(0, -1), 1.6, C.green)); scene.add(at(txt('mg', '#3fd68a', .3), .4, -1.9)); }
  if (o.ang && o.ang !== 90) scene.add(at(txt('θ = ' + o.ang + '°', '#3fd68a', .3), 1.5, -.5));
  scene.add(at(txt(o.s, '#fff', .28, 'rgba(8,16,21,.75)'), 0, -2.2));
  return { scene, camera, update:t => w.position.y = o.g ? Math.sin(t*2)*.03 : 0 };
};
// current loop (circle/square/rect) in B: torque, μ vector
T.loopB = o => { const { scene, camera } = base([4, 2.5, 7]); const g = new THREE.Group(); scene.add(g);
  if (o.shape === 'circle'){ g.add(ringMesh(1.2, .05, C.cu)); } else { const w = o.shape === 'rect' ? 2.6 : 2, h = o.shape === 'rect' ? 1.3 : 2, p = [V(-w/2, -h/2), V(w/2, -h/2), V(w/2, h/2), V(-w/2, h/2), V(-w/2, -h/2)]; for (let i = 0; i < 4; i++) g.add(bar(p[i], p[i+1], .05, C.cu)); }
  if (o.N) g.add(at(txt(o.N, '#ffc94a', .28), 0, 1.6)); const mu = arr(V(), V(0, 0, 1), 1.7, C.green); g.add(mu); g.add(at(txt('μ', '#3fd68a', .34), 0, .2, 2));
  scene.add(bArrows(V(1, 0, 0), 3, 2.6, 4, C.blue, 6)); scene.add(at(txt('B = ' + o.B, '#4cc3ff', .3, 'rgba(8,16,21,.75)'), -2.4, 2));
  const f = flow((() => { const pts = []; for (let i = 0; i <= 40; i++){ const a = i/40*Math.PI*2; pts.push(o.shape === 'circle' ? V(Math.cos(a)*1.2, Math.sin(a)*1.2) : V(Math.max(-1, Math.min(1, Math.cos(a)*1.5)) * (o.shape === 'rect' ? 1.3 : 1), Math.max(-1, Math.min(1, Math.sin(a)*1.5)) * (o.shape === 'rect' ? .65 : 1))); } return pts; })(), 10); g.add(f);
  scene.add(at(txt(o.s, '#fff', .28, 'rgba(8,16,21,.75)'), 0, -2.2)); scene.add(at(txt('τ = NIAB sinθ', '#ff3d7f', .3), 2.3, -1.4));
  const base0 = (o.ang ?? 90) * Math.PI/180; // angle between μ (z) and B (x)
  return { scene, camera, update:t => { g.rotation.y = Math.PI/2 - base0 + (o.spin ? t*.5 : Math.sin(t*.8)*.15); f.tick(t, 1); } };
};
// magnetic field of currents: wires (long straight, parallel, bent), center of a loop
T.wires = o => { const { scene, camera } = base([2, 2.5, 8]); const ws = o.w || [];
  ws.forEach(([x, I, s]) => { const w = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, 5, 12), mat(C.cu)); w.position.x = x; scene.add(w); scene.add(arr(V(x, 1.5), V(0, Math.sign(I) || 1), 1, C.gold)); scene.add(at(txt(s, '#ffc94a', .28, 'rgba(8,16,21,.75)'), x, 2.9));
    for (let k = 1; k <= 3; k++){ const r = ringMesh(k*.55, .012, C.blue); r.rotation.x = Math.PI/2; r.position.set(x, -.3 + k*.3 - .6, 0); r.material.transparent = true; r.material.opacity = .5; scene.add(r); } });
  if (o.P){ const [x, s] = o.P; scene.add(at(sph(.1, C.white), x, 0)); scene.add(at(txt('P', '#fff', .3), x, .35)); scene.add(dashed(V(ws[0][0], 0), V(x, 0))); scene.add(at(txt(s, '#9fe3ff', .28), (ws[0][0] + x)/2, -.3)); scene.add(arr(V(x, 0), V(0, 0, ws[0][1] > 0 ? -1 : 1), 1.2, C.blue)); scene.add(at(txt('B', '#4cc3ff', .3), x, .2, -1.4)); }
  if (o.D) { scene.add(dashed(V(ws[0][0], -1.6), V(ws[1][0], -1.6))); scene.add(at(txt(o.D, '#9fe3ff', .28), (ws[0][0] + ws[1][0])/2, -1.9)); const att = Math.sign(ws[0][1]) === Math.sign(ws[1][1]);
    scene.add(arr(V(ws[1][0], .5), V(att ? -1 : 1, 0), 1, C.pink), arr(V(ws[0][0], .5), V(att ? 1 : -1, 0), 1, C.pink)); scene.add(at(txt(att ? 'притягиваются' : 'отталкиваются', '#ff3d7f', .28), 0, 1)); }
  if (o.bent){ scene.add(bar(V(-3, 0), V(0, 0), .07, C.cu)); scene.add(bar(V(0, 0), V(0, 2.5), .07, C.cu)); scene.add(arr(V(-2, .3), V(1, 0), .8, C.gold)); scene.add(arr(V(.3, 1), V(0, 1), .8, C.gold));
    scene.add(at(sph(.1, C.white), 1.8, 0)); scene.add(at(txt('P', '#fff', .3), 1.8, .35)); scene.add(dashed(V(0, 0), V(1.8, 0))); scene.add(at(txt('x = 5 cm', '#9fe3ff', .28), .9, -.3));
    scene.add(at(txt('горизонт. кусок: B = 0 (P на его линии)', '#9fb3c2', .24), -1.5, -.8)); scene.add(at(txt('вертикальный: полубесконечный μ₀I/(4πx)', '#4cc3ff', .24), .6, 2.8)); }
  if (o.loop){ const r = ringMesh(1.3, .05, C.cu); scene.add(r); scene.add(arr(V(0, 0), V(0, 0, 1), 1.6, C.blue)); scene.add(at(txt('B в центре = μ₀I/(2R)', '#4cc3ff', .3), 0, -1.8)); scene.add(at(txt(o.loop, '#ffc94a', .28, 'rgba(8,16,21,.75)'), 0, 1.8)); const f = flow(Array.from({ length:41 }, (_, i) => V(Math.cos(i/40*Math.PI*2)*1.3, Math.sin(i/40*Math.PI*2)*1.3)), 10); scene.add(f); return { scene, camera, update:t => f.tick(t, 1) }; }
  if (o.s) scene.add(at(txt(o.s, '#fff', .28, 'rgba(8,16,21,.75)'), 0, -2.3));
  return { scene, camera, update:() => {} };
};
// solenoid / inductor coil
T.solenoid = o => { const { scene, camera } = base([2, 2, 8]); const pts = [], n = o.turns || 12; for (let i = 0; i <= n*40; i++){ const a = i/40*Math.PI*2; pts.push(V(-2.5 + 5*i/(n*40), Math.cos(a)*.9, Math.sin(a)*.9)); }
  scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n*80, .04, 8), mat(C.cu)));
  const fl = new THREE.Group(); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (i*i + j*j <= 1) fl.add(arr(V(-2.2, i*.35, j*.35), V(1, 0, 0), 4.4, C.blue, .25)); scene.add(fl);
  scene.add(at(txt('B внутри = μ₀nI', '#4cc3ff', .3), 0, -1.5)); scene.add(at(txt(o.s, '#fff', .28, 'rgba(8,16,21,.75)'), 0, 1.8));
  if (o.L) scene.add(at(txt(o.L, '#ffc94a', .28), 0, -2.1)); if (o.area){ const d = new THREE.Mesh(new THREE.CircleGeometry(.88, 32), mat(C.violet, { transparent:true, opacity:.45, side:THREE.DoubleSide })); d.rotation.y = Math.PI/2; scene.add(d); scene.add(at(txt(o.area, '#b48cff', .28), 0, 1.25, 1)); }
  if (o.energy){ const b = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat(C.violet, { transparent:true, opacity:.4 })); scene.add(b); scene.add(at(txt('1 m³ поля', '#b48cff', .28), 0, .75, .6)); }
  const amp = o.di ? 1 : 0;
  return { scene, camera, update:t => { const k = amp ? .5 + .5*Math.sin(t*1.2) : 1; fl.children.forEach(a => { a.setLength(4.4*(.25 + .75*k), .25, .15); a.position.x = -2.2; }); } };
};
// two coils: mutual inductance
T.mutual = o => { const r = T.solenoid({ s:o.s, turns:6 }); const { scene } = r; const pts = []; for (let i = 0; i <= 240; i++){ const a = i/40*Math.PI*2; pts.push(V(3 + 1.6*i/240, Math.cos(a)*.9, Math.sin(a)*.9)); }
  scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 400, .04, 8), mat(C.violet))); scene.add(at(txt('катушка 2: ε₂ = M·dI₁/dt', '#b48cff', .28), 3.8, 1.4)); scene.add(at(txt('катушка 1: ток меняется', '#e0793f', .28), -1, 1.4)); return r; };
// coil / loop with changing B (flux), emf meter
T.flux = o => { const { scene, camera } = base([3, 2.2, 7.5]); const loop = o.square ? null : ringMesh(1.2, .05, C.cu); const g = new THREE.Group(); scene.add(g);
  for (let k = 0; k < (o.N ? 4 : 1); k++){ const r = ringMesh(1.2, .04, C.cu); r.rotation.x = Math.PI/2; r.position.y = -.3 + k*.12; g.add(r); }
  const fl = new THREE.Group(); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) fl.add(arr(V(i*.55, -1.6, j*.55), V(0, 1, 0), 3, C.blue, .25)); scene.add(fl);
  scene.add(at(txt(o.s, '#fff', .28, 'rgba(8,16,21,.75)'), 0, 2.2)); if (o.N) scene.add(at(txt(o.N, '#ffc94a', .28), 1.9, 0)); scene.add(at(txt('ε = −N·ΔΦ/Δt', '#3fd68a', .32), 0, -2.2));
  const meter = txt('ε', '#3fd68a', .3); at(meter, -2.2, .5); scene.add(meter);
  return { scene, camera, update:t => { const k = (t*.35) % 1, B = o.down ? 1 - k : k; fl.children.forEach(a => a.setLength(.3 + 2.7*B, .25, .15)); if (o.shrink) g.scale.setScalar(1 - .35*k); } };
};
// rod sliding on rails in B
T.rails = o => { const { scene, camera } = base([0, 5, 6], [0, 0, 0]); scene.add(bField(false, 7, 4, 0).rotateX(-Math.PI/2));
  scene.add(bar(V(-3.5, 0, -1.2), V(3.5, 0, -1.2), .05, 0x8fa3b1), bar(V(-3.5, 0, 1.2), V(3.5, 0, 1.2), .05, 0x8fa3b1)); const R = new THREE.Mesh(new THREE.BoxGeometry(.3, .2, 2.4), mat(C.cu)); R.position.x = -3.5; scene.add(R); scene.add(at(txt('R', '#e0793f', .3), -3.9, .3));
  const rod = bar(V(0, 0, -1.4), V(0, 0, 1.4), .08, C.gold); scene.add(rod); const va = arr(V(), V(1, 0, 0), 1.2, C.green), fa = arr(V(), V(-1, 0, 0), 1, C.pink); scene.add(va, fa);
  const vl = txt('v', '#3fd68a', .3), fl = txt('F (тормоз)', '#ff3d7f', .26); scene.add(vl, fl); scene.add(at(txt('B ↑ (• из плоскости)', '#4cc3ff', .28), 2.5, .6, -2)); scene.add(at(txt(o.s, '#fff', .28, 'rgba(8,16,21,.75)'), 0, 1.2, -2.4)); scene.add(at(txt('ε = BLv', '#3fd68a', .32), 0, .3, 2.2));
  return { scene, camera, update:t => { const x = -2 + ((t*.4) % 1) * 4.5; rod.position.x = x; setArr(va, V(x, .2, .6), V(1, 0, 0), 1.2); setArr(fa, V(x, .2, -.6), V(-1, 0, 0), .9); vl.position.set(x + 1.4, .4, .6); fl.position.set(x - 1.3, .4, -.6); } };
};
// rotating loop / generator
T.generator = o => { const r = T.loopB({ shape:'square', B:o.B, N:o.N, s:o.s, ang:0, spin:true }); r.scene.add(at(txt(o.f || 'ε_max = NBAω', '#3fd68a', .32), 0, -1.7)); return r; };
// RL circuit with current curve
T.rl = o => { const c = circuitScene(ser(el('R', o.R), el('L', o.L)), el('bat', o.E)); const { scene } = c; const pts = []; for (let i = 0; i <= 60; i++){ const x = i/60; pts.push(V(-2.5 + 5*x, -2.3 + 1.2*(1 - Math.exp(-x*5)), 0)); }
  scene.add(line(pts, C.green)); scene.add(line([V(-2.5, -2.3 + 1.2), V(2.5, -2.3 + 1.2)], 0x9fb3c2, .5)); scene.add(at(txt('I(t): 63% за τ = L/R', '#3fd68a', .26), 0, -0.85 + -.3)); const dot = sph(.08, C.gold, { emissive:C.gold }); scene.add(dot);
  return { scene:c.scene, camera:c.camera, update:t => { c.tick(t); const x = (t*.25) % 1; dot.position.set(-2.5 + 5*x, -2.3 + 1.2*(1 - Math.exp(-x*5)), 0); } };
};
// AC: sine with peak & rms lines, optional element / phasors / resonance
T.ac = o => { const { scene, camera } = base([0, .5, 9]); const amp = 1.5; const sine = (ph=0, a=amp, col=C.gold) => { const pts = []; for (let i = 0; i <= 120; i++){ const x = i/120; pts.push(V(-3.5 + 7*x, a*Math.sin(x*Math.PI*4 + ph), 0)); } return line(pts, col); };
  scene.add(line([V(-3.6, 0), V(3.6, 0)], 0x9fb3c2, .6));
  if (o.mode === 'sine'){ scene.add(sine()); scene.add(line([V(-3.5, amp), V(3.5, amp)], C.pink, .7), line([V(-3.5, amp*.707), V(3.5, amp*.707)], C.green, .7));
    scene.add(at(txt(o.peak, '#ff3d7f', .28), 3.2, amp + .3), at(txt(o.rms, '#3fd68a', .28), 3.2, amp*.707 - .3)); }
  if (o.mode === 'LC'){ scene.add(sine(0, 1.2, C.gold), sine(o.el === 'L' ? -Math.PI/2 : Math.PI/2, .9, C.blue)); scene.add(at(txt('V', '#ffc94a', .3), -3.8, 1.2), at(txt('I', '#4cc3ff', .3), -3.8, .9)); scene.add(at(txt(o.el === 'L' ? 'в катушке ток ОТСТАЁТ на 90°' : 'в конденсаторе ток ОПЕРЕЖАЕТ на 90°', '#fff', .28), 0, -1.8)); }
  if (o.mode === 'phasor'){ const g = new THREE.Group(); scene.add(g); const s = .065; const R = o.R*s, X = (o.XL - o.XC)*s;
    g.add(arr(V(), V(1, 0), R, C.cu), arr(V(R, 0), V(0, Math.sign(X) || 1), Math.abs(X), C.violet), arr(V(), V(R, X), Math.hypot(R, X), C.green)); g.position.set(-1.5, -1, 0);
    g.add(at(txt('R = ' + o.R + ' Ω', '#e0793f', .28), R/2, -.3), at(txt('X_L − X_C', '#b48cff', .28), R + .9, X/2), at(txt('Z', '#3fd68a', .32), R/2 - .3, X/2 + .3)); scene.add(at(txt('Z = √(R² + (X_L − X_C)²)', '#fff', .3), 0, 2)); }
  if (o.mode === 'res'){ const pts = []; for (let i = 0; i <= 120; i++){ const w = .2 + i/120*1.8; pts.push(V(-3.5 + 7*i/120, -1.8 + 3.4 / Math.sqrt(1 + 25*(w - 1/w)**2), 0)); } scene.add(line(pts, C.green)); scene.add(dashed(V(-3.5 + 7*(1 - .2)/1.8, -1.8), V(-3.5 + 7*(1 - .2)/1.8, 1.6))); scene.add(at(txt('ω₀ = 1/√(LC)', '#3fd68a', .3), -3.5 + 7*(1 - .2)/1.8, 1.9)); scene.add(at(txt('ток I', '#fff', .26), -3.2, 1.2)); scene.add(at(txt('частота ω →', '#fff', .26), 2.6, -2.1)); }
  scene.add(at(txt(o.s, '#fff', .28, 'rgba(8,16,21,.75)'), 0, 2.5));
  const dot = sph(.09, C.gold, { emissive:C.gold }); if (o.mode === 'sine' || o.mode === 'LC') scene.add(dot);
  return { scene, camera, update:t => { const x = (t*.15) % 1; dot.position.set(-3.5 + 7*x, (o.mode === 'LC' ? 1.2 : amp)*Math.sin(x*Math.PI*4), 0); } };
};
// transformer
T.transformer = o => { const { scene, camera } = base([1, 1.5, 8.5]); const core = new THREE.Group(); [[0, 1.5, 4, .5], [0, -1.5, 4, .5], [-1.75, 0, .5, 3.5], [1.75, 0, .5, 3.5]].forEach(([x, y, w, h]) => core.add(at(new THREE.Mesh(new THREE.BoxGeometry(w, h, .6), mat(0x55606a, { metalness:.7 })), x, y))); scene.add(core);
  const coil = (x, n, c) => { const pts = []; for (let i = 0; i <= n*30; i++){ const a = i/30*Math.PI*2; pts.push(V(x + Math.cos(a)*.5, -1 + 2*i/(n*30), Math.sin(a)*.5)); } return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n*60, .035, 6), mat(c)); };
  scene.add(coil(-1.75, o.n1 > o.n2 ? 14 : 5, C.cu), coil(1.75, o.n1 > o.n2 ? 5 : 14, C.violet));
  scene.add(at(txt(o.a, '#e0793f', .28, 'rgba(8,16,21,.75)'), -2.4, 2.3), at(txt(o.b, '#b48cff', .28, 'rgba(8,16,21,.75)'), 2.4, 2.3), at(txt('V₂/V₁ = N₂/N₁', '#3fd68a', .32), 0, -2.3));
  const f = flow([V(-1.75, 1.5), V(1.75, 1.5), V(1.75, -1.5), V(-1.75, -1.5), V(-1.75, 1.5)], 12, C.blue, .07); scene.add(f); return { scene, camera, update:t => f.tick(t, 1) };
};
// EM wave (E ⊥ B), optional standing wave / medium / light trip
T.wave = o => { const { scene, camera } = base([4, 2.5, 7]); const N = 60, Lw = 7; const eA = [], bA = [];
  for (let i = 0; i < N; i++){ const x = -Lw/2 + Lw*i/N; const a = arr(V(x, 0, 0), V(0, 1, 0), 1, C.cu, .1), b = arr(V(x, 0, 0), V(0, 0, 1), 1, C.blue, .1); scene.add(a, b); eA.push(a); bA.push(b); }
  scene.add(line([V(-Lw/2 - .3, 0), V(Lw/2 + .5, 0)], 0x9fb3c2)); scene.add(at(txt('E', '#e0793f', .32), -3.9, 1.3), at(txt('B', '#4cc3ff', .32), -3.9, 0, 1.3), at(txt(o.st ? 'стоячая волна' : 'c →', '#fff', .3), 3.9, .3));
  scene.add(at(txt(o.s, '#fff', .28, 'rgba(8,16,21,.75)'), 0, 2.3)); if (o.lam) { scene.add(dashed(V(-Lw/2, -1.7), V(-Lw/2 + Lw/2, -1.7))); scene.add(at(txt(o.lam, '#9fe3ff', .28), -Lw/4, -2)); }
  if (o.medium){ const m = new THREE.Mesh(new THREE.BoxGeometry(3.5, 3, 2.5), mat(C.violet, { transparent:true, opacity:.15 })); m.position.x = 1.75; scene.add(m); scene.add(at(txt('диэлектрик: v = c/√(εᵣμᵣ)', '#b48cff', .26), 1.75, -1.9)); }
  const k = o.medium ? null : 2*Math.PI/(Lw/2);
  return { scene, camera, update:t => eA.forEach((a, i) => { const x = -Lw/2 + Lw*i/N; let v;
    if (o.st) v = 1.4*Math.sin(2*Math.PI*x/(Lw/2))*Math.cos(t*2.5); else { const kk = o.medium && x > 0 ? 2*k0*2 : k0; v = 1.2*Math.sin(kk*x - t*3); }
    const s = Math.abs(v) < .02 ? .02 : v; a.setDirection(V(0, Math.sign(s), 0)); a.setLength(Math.abs(s), .1, .06); bA[i].setDirection(V(0, 0, Math.sign(s))); bA[i].setLength(Math.abs(s)*.75, .1, .06); }) };
};
const k0 = 2*Math.PI/3.5;
// light trip sun → earth
T.trip = o => { const { scene, camera } = base([0, 1.5, 9]); const sun = sph(1, 0xffc94a, { emissive:0xffa000, emissiveIntensity:1 }); at(sun, -3.5, 0); scene.add(sun); const earth = sph(.35, C.blue); at(earth, 3.5, 0); scene.add(earth);
  const ph = sph(.1, 0xffffff, { emissive:0xffffff }); scene.add(ph); scene.add(at(txt('1.5×10¹¹ m', '#9fe3ff', .3), 0, -.6), at(txt('t = d / c', '#3fd68a', .32), 0, 1.6), at(txt('Солнце', '#fff', .28), -3.5, -1.4), at(txt('Земля', '#fff', .28), 3.5, -.8));
  return { scene, camera, update:t => ph.position.set(-2.4 + ((t*.25) % 1)*5.6, 0, 0) };
};

/* ---------- per-task specs ---------- */
const µ = 'µ';
export const TASK3D = {
'e1:0': ['charges', { q:[{q:1,x:-2,y:0,s:'q = ?'},{q:2,x:2,y:0,s:'2q'}], d:[[0,1,'50 cm']], target:1 }],
'e1:1': ['charges', { q:[{q:1,x:-1.2,y:0,s:'+q'},{q:-1,x:1.2,y:0,s:'−q'}], d:[[0,1,'d → 2d']], target:1, move:[1,[3.2,0]], moveS:'2d: F/4' }],
'e1:2': ['charges', { q:[{q:4,x:-2,y:0,s:'+4.0 µC (0,0)'},{q:-2,x:2,y:0,s:'−2.0 µC (3 cm, 0)'}], d:[[0,1,'3 cm']], target:1 }],
'e1:3': ['charges', { q:[{q:7,x:-2.4,y:1,s:'A +7 µC'},{q:2,x:1.6,y:1,s:'B +2 µC'},{q:-2,x:1.6,y:-1,s:'C −2 µC',ly:-.6}], d:[[0,1,'AB = 4 cm'],[1,2,'BC = 2 cm']], dOff:[-.9,.3], target:1, fl:['_A','','_C'] }],
'e1:4': ['fieldPoint', { q:1, qs:'источник поля', test:-1, ps:'q = −4.0 µC', r:'', dir:1, lab:'F = 5.5 N (восток)', color:C.pink }],
'e1:5': ['charges', { q:[{q:2,x:-1.6,y:-1,s:'2.00 µC'},{q:-4,x:1.6,y:-1,s:'−4.00 µC'},{q:7,x:0,y:1.77,s:'7.00 µC'}], d:[[0,1,'0.50 m']], target:2, fl:['₂','₋₄',''] }],
'e1:6': ['charges', { q:[{q:5,x:-1.8,y:0,s:'+5.0 µC'},{q:5,x:1.8,y:0,s:'+5.0 µC'}], d:[[0,1,'10 cm']], target:1 }],
'e1:7': ['electrons', { s:'тело с зарядом −8.0 µC: N = |q|/e' }],
'e1:8': ['fieldPoint', { q:1, qs:'2.0 nC', r:'30 cm', vRings:false }],
'e1:9': ['plates', { part:'e', top:'E = 500 N/C · F = eE, a = F/m' }],
'e1:10': ['charges', { q:[{q:4,x:-3,y:0,s:'+4 µC (x = 0)'},{q:1,x:3,y:0,s:'+1 µC (x = 0.30 m)'}], d:[[0,1,'0.30 m']], zero:1, dOff:[0,-.4] }],
'e2:0': ['gauss', { q:[[1,'6 C'],[1,'5 C'],[1,'3 C']], s:'Φ = (6+5+3)/ε₀' }],
'e2:1': ['area', { f:'2.0×10⁴ N/C', a:'A = 0.50 m²', ang:60 }],
'e2:2': ['prism', {}],
'e2:3': ['line', { s:'λ = 2.0 µC/m', r:'10 cm' }],
'e2:4': ['area', { f:'3000 N/C', a:'квадрат 20 cm × 20 cm', ang:0 }],
'e2:5': ['gauss', { q:[[1,'q = ?']], s:'Φ = 5.65×10⁵ N·m²/C' }],
'e2:6': ['sheet', { s:'σ = 8.85×10⁻⁹ C/m²' }],
'e2:7': ['ball', { s:'металл. шар 3.0 nC: σ = Q/(4πR²)', r:'R = 0.10 m' }],
'e2:8': ['ring', { s:'Кольцо Q = 5.0 nC', a:'a = 3.0 cm', x:'x = 4.0 cm' }],
'e3:0': ['ball', { s:'сфера +3.0 nC: внутри V = kQ/R', r:'R = 0.10 m', center:'центр: V = ?' }],
'e3:1': ['charges', { q:[{q:-3,x:-3,y:0,s:'Q₁ = −3.0 µC (A)'},{q:5,x:.5,y:0,s:'Q₂ = +5.0 µC (B)'}], d:[[0,1,'5.0 m']], move:[1,[2.3,0]], moveS:'C (7.5 m от A)', sc:1 }],
'e3:2': ['plates', { part:'e', top:'ΔV = 100 V → K = eΔV', d:'' }],
'e3:3': ['plates', { top:'E = 500 V/m: ΔV = E·d', pts:[[-1,'1'],[1,'2']], d:'d = 4.0 cm вдоль поля' }],
'e3:4': ['fieldPoint', { q:-1, qs:'−4.0 nC', r:'0.20 m', ps:'V = ?', vRings:true, lab:'E (к заряду)' }],
'e3:5': ['charges', { q:[{q:2,x:-1.6,y:-1,s:'+2.0 nC'},{q:3,x:1.6,y:-1,s:'+3.0 nC'}], d:[], zero:undefined }],
'e3:6': ['charges', { q:[{q:2,x:-1.5,y:0,s:'+2.0 µC'},{q:-3,x:1.5,y:0,s:'−3.0 µC'}], d:[[0,1,'6.0 cm']], target:1 }],
'e3:7': ['plates', { part:'p', top:'ΔV = 1000 V → K = eΔV, v = √(2K/m)' }],
'e3:8': ['plates', { top:'ΔV = 300 V: E = ΔV/d', d:'d = 2.0 cm' }],
'e4:0': ['circuit', { net:ser(el('C','C₁ 9'), par(ser(el('C','C₂ 6'), el('C','C₃ 6')), el('C','C₄ 6')), el('C','C₅ 9')), src:el('bat','12 V') }],
'e4:1': ['circuit', { net:ser(el('C','C₁ 2 µF'), par(el('C','C₂ 4 µF'), el('C','C₃ 4 µF'))), src:null, terminals:['a','b'] }],
'e4:2': ['cap', { s:'A = 0.010 m², d = 1.0 mm', k:3, d:'1.0 mm' }],
'e4:3': ['cap', { s:'C = 3.0 µF', bat:'12 V' }],
'e4:4': ['circuit', { net:par(el('C','C₁ ?'), el('C','C₂ ?')), src:null, terminals:['Cp = 9','Cs = 2'] }],
'e4:5': ['cap', { s:'C = 4.0 µF', bat:'9.0 V' }],
'e4:6': ['circuit', { net:ser(el('C','2 µF'), el('C','3 µF'), el('C','6 µF')), src:null, terminals:['a','b'] }],
'e4:7': ['circuit', { net:ser(el('C','10 µF'), el('C','5.0 µF')), src:el('bat','30 V') }],
'e4:8': ['cap', { s:'A = 1.0 m², C = 1.0 µF → d = ?', d:'d = ?' }],
'e4:9': ['cap', { s:'Q = 6.0 µC, C = 3.0 µF: U = Q²/(2C)' }],
'e5:0': ['circuit', { net:el('heater','22 Ω'), src:el('bat','110 V · 10 min') }],
'e5:1': ['wire', { s:'I = 2.0 A, t = 5.0 min: q = It' }],
'e5:2': ['wire', { s:'медь ρ = 1.7×10⁻⁸ Ω·m', L:'L = 10 m', A:'A = 1.0 mm²' }],
'e5:3': ['wire', { s:'R₀ = 10 Ω, 20 °C → 100 °C', hot:true }],
'e5:4': ['wire', { s:'I = 3.0 A, n = 8.5×10²⁸: v_d = I/(nqA)', A:'A = 1.0 mm²' }],
'e5:5': ['circuit', { net:el('lamp','60 W'), src:el('bat','220 V') }],
'e5:6': ['wire', { s:'I = 0.50 A: сколько времени на 30 C?' }],
'e5:7': ['circuit', { net:el('heater','2000 W'), src:el('bat','3.0 min') }],
'e5:8': ['wire', { s:'алюминий ρ = 2.8×10⁻⁸ Ω·m', L:'L = 100 m', A:'d = 2.0 mm', c:0xc9d1d6 }],
'e5:9': ['wire', { s:'I = 2.0 A: J = I/A, E = ρJ', A:'A = 1.0 mm²' }],
'e6:0': ['circuit', { net:el('R','R = 5.0 Ω'), src:ser(el('bat','ε = 12 V'), el('R','r = 1.0 Ω', C.pink)) }],
'e6:1': ['circuit', { net:par(el('R','3.00 Ω'), el('R','6.00 Ω'), el('R','9.00 Ω')), src:el('bat','18.0 V') }],
'e6:2': ['circuit', { net:ser(el('R','20'), el('R','20'), el('R','20'), el('R','20'), el('R','10 Ω')), src:el('bat','9 V') }],
'e6:3': ['circuit', { net:par(el('R','R₁ 1.00 Ω'), el('R','R₂ 2.00 Ω'), el('R','R₃ 2.00 Ω')), src:el('bat','3.00 V') }],
'e6:4': ['circuit', { net:el('R','R = 10.00 / 0.500 Ω'), src:ser(el('bat','ε = 12.00 V'), el('R','r = 0.100 Ω', C.pink)) }],
'e6:5': ['circuit', { net:par(ser(el('R','8 Ω'), par(el('R','12 Ω'), el('R','6 Ω'))), el('R','24 Ω')), src:null, terminals:['A','B  128 V'] }],
'e6:6': ['circuit', { net:ser(par(el('R','6 Ω'), el('R','3 Ω')), el('R','4 Ω')), src:el('bat','12 V') }],
'e6:7': ['circuit', { net:el('R','R = ?'), src:ser(el('bat','ε = 9.0 V'), el('R','r = ?', C.pink)) }],
'e6:8': ['circuit', { net:el('R','4.0 Ω'), src:ser(el('bat','12 V'), el('bat','4.0 V ⇄')) }],
'e6:9': ['circuit', { net:el('R','провод ≈ 0 Ω', 0x8fa3b1), src:ser(el('bat','ε = 1.5 V'), el('R','r = 0.50 Ω', C.pink)) }],
'e6:10': ['circuit', { net:par(el('R','6.0 Ω'), el('R','6.0 Ω'), el('R','6.0 Ω')), src:el('bat','12 V') }],
'm1:0': ['particleB', { q:1, B:'= ?', s:'протон v = 5.00×10⁷ m/s, F = 1.70×10⁻¹⁶ N', ang:45 }],
'm1:1': ['particleB', { q:1, B:'0.75 T', s:'циклотрон: протон 35 000 m/s, r = mv/(qB)' }],
'm1:2': ['particleB', { q:-1, B:'0.010 T', s:'электрон v = 2.0×10⁶ m/s ⟂ B' }],
'm1:3': ['particleB', { q:1, B:'5×10⁻⁵ T', s:'v = 30.0 m/s, F < 1.00×10⁻¹² N → q_max', ang:90 }],
'm1:4': ['particleB', { q:1, B:'0.5×10⁻⁴ T (север)', s:'протон v = 0.12c ⟂ B' }],
'm1:5': ['hall', { s:'I = 5.0 A, B = 1.2 T, t = 0.20 mm' }],
'm1:6': ['particleB', { q:-1, B:'0.20 T', s:'электрон v = 3.0×10⁶ m/s: F = qvB' }],
'm1:7': ['particleB', { q:1, B:'0.50 T', s:'протон v = 1.0×10⁶ m/s: r = mv/(qB)' }],
'm1:8': ['particleB', { q:1, B:'1.0 T', s:'период T = 2πm/(qB) — не зависит от v' }],
'm1:9': ['selector', { s:'E = 3000 V/m, B = 0.010 T' }],
'm1:10': ['particleB', { q:1, B:'0.40 T', s:'q = 2.0 µC, v = 500 m/s', ang:30 }],
'm2:0': ['wireB', { s:'L = 0.40 m, I = 5.0 A, B = 0.30 T ⟂' }],
'm2:1': ['loopB', { shape:'circle', B:'0.5 T', s:'петля r = 2 cm, I = 2 mA, угол 30°', ang:30 }],
'm2:2': ['loopB', { shape:'square', B:'0.20 T', N:'N = 100', s:'квадрат 5.0 cm, I = 0.50 A', ang:90 }],
'm2:3': ['loopB', { shape:'square', B:'5.0×10⁻⁵ T (север)', s:'сторона 4.5 cm, I = 24 mA, лежит горизонтально', ang:90 }],
'm2:4': ['wireB', { s:'L = 2.0 m, I = 3.0 A, B = 0.050 T', ang:30 }],
'm2:5': ['loopB', { shape:'circle', B:'0.10 T', N:'N = 50', s:'r = 5.0 cm, I = 2.0 A', ang:90 }],
'm2:6': ['loopB', { shape:'circle', B:'0.20 T', s:'μ = 0.50 A·m², угол 60°: U = −μB cosθ', ang:60 }],
'm2:7': ['wireB', { s:'0.020 kg/m, B = 0.50 T: BIL = mg', g:true }],
'm2:8': ['loopB', { shape:'rect', B:'0.50 T', N:'N = 10', s:'10 cm × 20 cm, I = 1.0 A, плоскость ∥ B', ang:90 }],
'm3:0': ['wires', { w:[[-1.6,1,'I₁ = 10 A'],[1.6,-1,'I₂ = 5.0 A']], D:'d = 20 cm' }],
'm3:1': ['solenoid', { s:'ℓ = 2 m, N = 2000, I = 1600 A' }],
'm3:2': ['wires', { w:[[-1.5,1,'I = ?']], P:[1.5,'5 cm'], s:'нужно B = 2 × 5×10⁻⁵ T' }],
'm3:3': ['wires', { bent:true, s:'I = 10 A' }],
'm3:4': ['area', { B:true, f:'0.40 T', a:'A = 0.050 m²', ang:30, circle:true }],
'm3:5': ['wires', { w:[[-1.5,1,'I = 5.0 A']], P:[1.5,'2.0 cm'] }],
'm3:6': ['solenoid', { s:'N = 500, ℓ = 25 cm, I = 2.0 A' }],
'm3:7': ['wires', { w:[[-1.2,1,'20 A'],[1.2,1,'20 A']], D:'4.0 cm' }],
'm3:8': ['wires', { loop:'R = 10 cm, I = 10 A' }],
'm3:9': ['solenoid', { s:'B = 0.010 T', area:'A = 2.0×10⁻³ m²' }],
'm4:0': ['flux', { s:'B: 0 → 0.50 T за 0.10 s, A = 0.020 m²', N:'N = 50' }],
'm4:1': ['rails', { s:'L = 0.50 m, v = 4.0 m/s, B = 0.80 T, R = 4.0 Ω' }],
'm4:2': ['generator', { B:'0.50 T', N:'N = 20', s:'A = 0.10 m²: θ 0° → 90° за 0.20 s', f:'ε_ср = NBA/Δt' }],
'm4:3': ['flux', { s:'B = 0.20 T, A: 0.10 → 0.060 m² за 0.50 s', shrink:true }],
'm4:4': ['flux', { s:'Φ: 0.030 → 0.010 Wb за 0.050 s', N:'N = 200', down:true }],
'm4:5': ['rails', { s:'L = 0.30 m, v = 5.0 m/s, B = 1.2 T, R = 6.0 Ω' }],
'm4:6': ['flux', { s:'A = 0.050 m², B: 0.60 → 0 за 0.30 s, R = 0.50 Ω', down:true }],
'm4:7': ['generator', { B:'0.50 T', N:'N = 100', s:'A = 0.010 m², ω = 314 rad/s' }],
'm5:0': ['solenoid', { s:'L = 25 mH: I 12 → 27 A за 125 ms', di:true, L:'ε = −L·ΔI/Δt' }],
'm5:1': ['solenoid', { s:'N = 300, ℓ = 25 cm', area:'A = 4.0 cm²', L:'L = μ₀N²A/ℓ' }],
'm5:2': ['solenoid', { s:'L = 25 mH, I = 12 A', L:'U = ½LI²', energy:true }],
'm5:3': ['rl', { R:'R = 10 Ω', L:'L = 0.50 H', E:'ε = 12 V' }],
'm5:4': ['solenoid', { s:'B = 0.50 T', L:'u = B²/(2μ₀)', energy:true }],
'm5:5': ['solenoid', { s:'L = 0.20 H: I 0 → 4.0 A за 0.10 s', di:true, L:'ε = L·ΔI/Δt' }],
'm5:6': ['solenoid', { s:'L = 50 mH, I = 2.0 A', L:'U = ½LI²', energy:true }],
'm5:7': ['rl', { R:'R = 40 Ω', L:'L = 2.0 H', E:'ε = 12 V' }],
'm5:8': ['mutual', { s:'M = 0.10 H, dI₁/dt = 50 A/s' }],
'm5:9': ['solenoid', { s:'dI/dt = 100 A/s, ε = 5.0 V', di:true, L:'L = ε/(dI/dt)' }],
'm6:0': ['ac', { mode:'sine', s:'сеть 220 V (rms), 50 Hz', peak:'V_max = ?', rms:'220 V (rms)' }],
'm6:1': ['ac', { mode:'LC', el:'L', s:'L = 0.20 H, 220 V, 50 Hz: X_L = ωL' }],
'm6:2': ['ac', { mode:'LC', el:'C', s:'C = 100 µF, 50 Hz: X_C = 1/(ωC)' }],
'm6:3': ['ac', { mode:'phasor', R:50, XL:62.8, XC:31.8, s:'R = 50 Ω, L = 0.20 H, C = 100 µF, 220 V, 50 Hz' }],
'm6:4': ['transformer', { n1:1000, n2:50, a:'220 V · 1000 витков · 0.50 A', b:'50 витков · V₂, I₂ = ?' }],
'm6:5': ['ac', { mode:'sine', s:'V_max = 170 V → V_rms = V_max/√2', peak:'170 V', rms:'V_rms = ?' }],
'm6:6': ['ac', { mode:'LC', el:'C', s:'C = 10 µF, 220 V, 50 Hz' }],
'm6:7': ['ac', { mode:'res', s:'L = 0.10 H, C = 10 µF' }],
'm6:8': ['ac', { mode:'phasor', R:40, XL:80, XC:50, s:'R = 40, X_L = 80, X_C = 50 Ω, 100 V' }],
'm6:9': ['transformer', { n1:50, n2:1000, a:'12 V · 50 витков', b:'240 V · N₂ = ?' }],
'm7:0': ['wave', { s:'E₀ = 150 V/m → B₀ = E₀/c' }],
'm7:1': ['wave', { s:'εᵣ = 4.0, μᵣ = 1.0, f = 2.0×10⁹ Hz', medium:true }],
'm7:2': ['wave', { s:'FM 100 MHz: λ = c/f', lam:'λ = ?' }],
'm7:3': ['wave', { s:'зелёный свет λ = 500 nm: f = c/λ', lam:'500 nm' }],
'm7:4': ['cap', { s:'dΦ_E/dt = 1.0×10¹² V·m/s: I_d = ε₀·dΦ_E/dt', idisp:true }],
'm7:5': ['wave', { s:'две волны по 100 V/m навстречу', st:true }],
'm7:6': ['wave', { s:'1.0 MHz: λ = c/f', lam:'λ = ?' }],
'm7:7': ['wave', { s:'λ = 12 cm: f = c/λ', lam:'12 cm' }],
'm7:8': ['wave', { s:'B₀ = 2.0×10⁻⁸ T → E₀ = cB₀' }],
'm7:9': ['wave', { s:'E_max = 100 V/m: I = E²/(2μ₀c)' }],
'm7:10': ['trip', {}],
};
T.circuit = o => { const c = circuitScene(o.net, o.src, o); return { scene:c.scene, camera:c.camera, update:t => c.tick(t) }; };

export const TIP3D = {
  charges:'Шарики — заряды задачи (красный +, синий −), пунктир — расстояние. Жёлтые стрелки — силы на нужный заряд, зелёная — их сумма.',
  fieldPoint:'Заряд-источник и точка P. Стрелка показывает поле (или силу) в этой точке; кольца — линии равного потенциала.',
  plates:'Две пластины: поле между ними одинаковое (стрелки от + к −). Частица разгоняется полем.',
  electrons:'Тело заряжено, потому что на нём лишние электроны. Каждый несёт −1.6×10⁻¹⁹ C: делим весь заряд на заряд одного электрона.',
  gauss:'Замкнутая «оболочка» вокруг зарядов. Поток наружу зависит только от суммы зарядов внутри: Φ = q/ε₀.',
  area:'Площадка в однородном поле. Зелёная стрелка n — нормаль. Поток = поле × площадь × cos(угол между полем и n).',
  prism:'Поле входит в одну грань (поток −), выходит из другой (поток +). Внутри зарядов нет → сумма = 0.',
  line:'Длинная заряженная нить и цилиндр Гаусса вокруг неё. Поле торчит радиально: E = λ/(2πε₀r).',
  sheet:'Бесконечная заряженная плоскость: поле одинаковое на любом расстоянии, в обе стороны.',
  ball:'Металлический шар: весь заряд сидит на поверхности. Внутри поля нет, а потенциал везде как на поверхности.',
  ring:'Кольцо с зарядом и точка P на оси. Два противоположных кусочка дают dE: поперечные части гасят друг друга, остаётся только вдоль оси.',
  cap:'Плоский конденсатор: + и − пластины, поле между ними. Диэлектрик κ увеличивает ёмкость.',
  circuit:'Схема задачи в 3D. Жёлтые точки — ток. Последовательно: всё по очереди. Параллельно: несколько «дорожек» рядом.',
  wire:'Кусок провода изнутри: электроны (синие) дрейфуют против тока. Длиннее провод → больше R, толще → меньше R.',
  particleB:'Заряд в магнитном поле (× = поле в экран). Сила F всегда ⟂ скорости v, поэтому частица ходит по кругу.',
  selector:'Сверху/снизу пластины (поле E), в экран — поле B. Электрическая сила вниз, магнитная вверх: при v = E/B частица летит прямо.',
  hall:'Ток в пластинке, поле B поперёк. Магнитная сила сдвигает заряды к краю → появляется напряжение Холла.',
  wireB:'Провод с током в поле B. Сила F = BIL·sinθ, направлена перпендикулярно и проводу, и полю.',
  loopB:'Рамка с током в поле. Зелёная стрелка μ — магнитный момент. Поле стремится повернуть μ вдоль B: момент τ = μB·sinθ.',
  wires:'Провода с током; синие кольца — линии поля B вокруг провода (правило правой руки).',
  solenoid:'Катушка (соленоид): внутри поле почти однородное, B = μ₀nI. Катушка хранит энергию поля.',
  mutual:'Две катушки рядом: меняющийся ток в первой меняет поток во второй → во второй появляется ЭДС.',
  flux:'Поле через катушку меняется (стрелки растут/уменьшаются) → поток меняется → возникает ЭДС.',
  rails:'Стержень едет по рельсам в поле B: площадь контура растёт → появляется ЭДС ε = BLv и ток; поле тормозит стержень.',
  generator:'Рамка вращается в поле: поток через неё меняется синусоидой → это генератор переменного тока.',
  rl:'RL-цепь: ток растёт не сразу, а плавно (зелёная кривая), за τ = L/R до 63% максимума.',
  ac:'Переменный ток — синусоида. Пик V_max и действующее значение V_rms = V_max/√2.',
  transformer:'Железный сердечник и две обмотки: напряжение меняется во столько раз, во сколько отличаются числа витков.',
  wave:'Электромагнитная волна: E (оранжевые) и B (синие) колеблются перпендикулярно друг другу и направлению движения.',
  trip:'Свет летит от Солнца до Земли со скоростью c = 3×10⁸ m/s: время = расстояние / c.',
};
export function buildTaskScene(id){
  const sp = TASK3D[id]; if (!sp || !T[sp[0]]) return null;
  const r = T[sp[0]](sp[1]); return { scene:r.scene, camera:r.camera, controls:[], update:(t, dt) => r.update(t, dt), info:() => '', kind:sp[0] };
}
/* films: build any scene type with a custom spec (labels without task numbers) */
export function buildSpec(kind, spec){ if (!T[kind]) return null; const r = T[kind](spec || {}); return { scene:r.scene, camera:r.camera, update:(t, dt) => r.update(t, dt), kind }; }
export { el, ser, par, C as COL };
