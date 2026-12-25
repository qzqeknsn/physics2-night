// 🎬 Cinema mode: one cinematic film per topic. three.js shots + camera moves + bloom + synth SFX/music,
// kinetic captions, KaTeX formula slams, karaoke subtitles, interactive pauses (quiz / "покрути сам").
// Voice: ElevenLabs MP3 per film (vo/<id>.mp3 or loaded by the user, kept in IndexedDB); timeline syncs to it.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { SCENES } from './scenes.js?v=1798320000';
import { buildTaskScene, buildSpec } from './tscene.js?v=1798320000';
import { buildTeardown } from './teardown.js?v=1798320000';

const FILMS = () => window.FILMS || [];
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]));
const ease = { out:x => 1 - Math.pow(1 - x, 3), inout:x => x < .5 ? 4*x*x*x : 1 - Math.pow(-2*x + 2, 3)/2, expo:x => x >= 1 ? 1 : 1 - Math.pow(2, -10*x) };
const clamp = (x, a=0, b=1) => Math.max(a, Math.min(b, x));
// colour code: each symbol has the colour of its object in the 3D scene (F force arrows pink, q charges red, E/B field cyan, r distance gold, I copper wire, V green, C violet)
const SYMC = { F:'#ff3d7f', q:'#ff5a4e', Q:'#ff5a4e', E:'#4cc3ff', B:'#4cc3ff', r:'#ffc94a', I:'#e0793f', V:'#3fd68a', C:'#b48cff' };
function colorTex(f){ let o = '', i = 0; const n = f.length, grp = j => { if (f[j] !== '{') return j + 1; let d = 0; for (let k = j; k < n; k++){ if (f[k] === '{') d++; else if (f[k] === '}' && !--d) return k + 1; } return n; };
  while (i < n){ const c = f[i];
    if (c === '\\'){ let j = i + 1; while (j < n && /[a-zA-Z]/.test(f[j])) j++; if (j === i + 1) j++; const cmd = f.slice(i + 1, j); o += f.slice(i, j); i = j;
      if (/^(text|mathrm|operatorname|textbf|mathbf)$/.test(cmd)){ const e = grp(i); o += f.slice(i, e); i = e; } continue; }
    if (c === '_' || c === '^'){ const e = grp(i + 1); o += f.slice(i, e); i = e; continue; }
    if (SYMC[c] && !/[a-zA-Z]/.test(f[i - 1] || '') && !/[a-zA-Z]/.test(f[i + 1] || '')){ o += `{\\textcolor{${SYMC[c]}}{${c}}}`; i++; continue; /* braces: vec needs one argument */ }
    o += c; i++; }
  return o; }
const texC = (f, big) => { const h = tex(colorTex(f), big); return h.includes('katex-error') ? tex(f, big) : h; }; /* never show raw TeX on screen */
const tex = (f, big) => { try { return window.katex ? katex.renderToString(f, { displayMode:!!big, throwOnError:false }) : esc(f); } catch(e) { return esc(f); } };

/* ======================= SOUND: synth SFX + music bed ======================= */
const AU = { ctx:null, master:null, sfx:null, mus:null, on:true, pad:null };
function au(){
  if (AU.ctx) return AU.ctx;
  const C = new (window.AudioContext || window.webkitAudioContext)(); AU.ctx = C;
  const comp = C.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(C.destination);
  AU.master = C.createGain(); AU.master.gain.value = .9; AU.master.connect(comp);
  AU.sfx = C.createGain(); AU.sfx.gain.value = .8; AU.sfx.connect(AU.master);
  AU.mus = C.createGain(); AU.mus.gain.value = .0; AU.mus.connect(AU.master);
  const len = C.sampleRate * 2, b = C.createBuffer(1, len, C.sampleRate), d = b.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random()*2 - 1; AU.noise = b;
  return C;
}
function noise(dur){ const s = AU.ctx.createBufferSource(); s.buffer = AU.noise; s.loop = true; s.start(); s.stop(AU.ctx.currentTime + dur + .05); return s; }
function env(g, t0, a, peak, rel){ g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(peak, t0 + a); g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + rel); }
const SFX = {
  whoosh(v=1){ const C = AU.ctx, t = C.currentTime, n = noise(.9), f = C.createBiquadFilter(), g = C.createGain(); f.type = 'bandpass'; f.Q.value = 1.4;
    f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(3800, t + .32); f.frequency.exponentialRampToValueAtTime(260, t + .8);
    env(g, t, .3, .55*v, .55); n.connect(f).connect(g).connect(AU.sfx); },
  boom(v=1){ const C = AU.ctx, t = C.currentTime, o = C.createOscillator(), g = C.createGain(); o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(32, t + .9);
    env(g, t, .008, 1.1*v, 1.5); o.connect(g).connect(AU.sfx); o.start(t); o.stop(t + 1.7);
    const n = noise(.5), f = C.createBiquadFilter(), g2 = C.createGain(); f.type = 'lowpass'; f.frequency.value = 900; env(g2, t, .004, .7*v, .4); n.connect(f).connect(g2).connect(AU.sfx); },
  hit(v=1){ const C = AU.ctx, t = C.currentTime, o = C.createOscillator(), g = C.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(55, t + .18);
    env(g, t, .003, .8*v, .25); o.connect(g).connect(AU.sfx); o.start(t); o.stop(t + .35);
    const n = noise(.12), f = C.createBiquadFilter(), g2 = C.createGain(); f.type = 'highpass'; f.frequency.value = 2500; env(g2, t, .002, .35*v, .09); n.connect(f).connect(g2).connect(AU.sfx); },
  riser(dur=1.6, v=1){ const C = AU.ctx, t = C.currentTime, n = noise(dur), f = C.createBiquadFilter(), g = C.createGain(); f.type = 'bandpass'; f.Q.value = 3;
    f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(7000, t + dur); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.45*v, t + dur*.95); g.gain.exponentialRampToValueAtTime(.0001, t + dur + .04);
    n.connect(f).connect(g).connect(AU.sfx);
    const o = C.createOscillator(), g2 = C.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(880, t + dur);
    const lp = C.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400; g2.gain.setValueAtTime(.0001, t); g2.gain.exponentialRampToValueAtTime(.12*v, t + dur*.95); g2.gain.exponentialRampToValueAtTime(.0001, t + dur + .04);
    o.connect(lp).connect(g2).connect(AU.sfx); o.start(t); o.stop(t + dur + .1); },
  zap(v=1){ const C = AU.ctx, t = C.currentTime, o = C.createOscillator(), g = C.createGain(), lfo = C.createOscillator(), lg = C.createGain(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(1600, t); o.frequency.exponentialRampToValueAtTime(140, t + .35); lfo.frequency.value = 38; lg.gain.value = 300; lfo.connect(lg).connect(o.frequency);
    const f = C.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 300; env(g, t, .004, .22*v, .38); o.connect(f).connect(g).connect(AU.sfx); o.start(t); lfo.start(t); o.stop(t + .5); lfo.stop(t + .5); },
  tick(v=1){ const C = AU.ctx, t = C.currentTime, o = C.createOscillator(), g = C.createGain(); o.type = 'square'; o.frequency.value = 1800; env(g, t, .001, .12*v, .04); o.connect(g).connect(AU.sfx); o.start(t); o.stop(t + .08); },
  ding(v=1){ const C = AU.ctx, t = C.currentTime; [880, 1320, 1760].forEach((fq, i) => { const o = C.createOscillator(), g = C.createGain(); o.frequency.value = fq; env(g, t + i*.07, .005, .25*v/(i+1), 1.1); o.connect(g).connect(AU.sfx); o.start(t + i*.07); o.stop(t + 1.4); }); },
  buzz(v=1){ const C = AU.ctx, t = C.currentTime, o = C.createOscillator(), g = C.createGain(); o.type = 'square'; o.frequency.value = 98; env(g, t, .01, .18*v, .45); const f = C.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700; o.connect(f).connect(g).connect(AU.sfx); o.start(t); o.stop(t + .55); },
  hum(v=1){ const C = AU.ctx, t = C.currentTime, o = C.createOscillator(), g = C.createGain(); o.type = 'sawtooth'; o.frequency.value = 50; const f = C.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 260;
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.16*v, t + .3); g.gain.exponentialRampToValueAtTime(.0001, t + 2.4); o.connect(f).connect(g).connect(AU.sfx); o.start(t); o.stop(t + 2.5); },
};
// real recorded SFX (Mixkit free licence, sfx/*.mp3); the synth versions stay as a fallback
const SMP = {}, SMPN = ['whoosh1', 'boom', 'tick', 'zap', 'clank', 'click', 'slide', 'whirr', 'zoom'];
function loadSamples(){ if (loadSamples.done) return; loadSamples.done = 1; SMPN.forEach(n => fetch(new URL(`./sfx/${n}.mp3`, import.meta.url)).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(b => AU.ctx.decodeAudioData(b)).then(buf => SMP[n] = buf).catch(() => {})); }
function smp(n, v = 1, rate = 1){ const b = SMP[n]; if (!b) return false; const s = AU.ctx.createBufferSource(), g = AU.ctx.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = v; s.connect(g).connect(AU.sfx); s.start(); return true; }
let lastWh = -9;
const SMAP = { whoosh:v => { const t = AU.ctx.currentTime; if (t - lastWh < 2.5) return true; lastWh = t; return smp('whoosh1', .35 * v, .95 + Math.random() * .1); }, boom:v => smp('boom', .55 * v), hit:() => true,   // no metal/sword hits; whoosh is soft and rare
  tick:v => smp('tick', .45 * v, 1.1 + Math.random() * .2), zap:v => smp('zap', .4 * v), clank:v => smp('clank', v, .9 + Math.random() * .2), click:v => smp('click', v), zoom:v => smp('zoom', v), slide:v => smp('slide', v) };
function sfx(name, ...a){ if (!AU.on || !AU.ctx) return; loadSamples(); if (SMAP[name] && SMAP[name](a[0] ?? 1)) return; if (!SFX[name]) return; try { SFX[name](...a); } catch(e) {} }
/* music: dark cinematic pad (i–VI–III–VII) + sub pulse; chord moves with the beat */
const CHORDS = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]; // Am F C G
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
function padStart(){
  const C = au(); if (AU.pad) return; const out = C.createGain(); out.gain.value = 1; const lp = C.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700; lp.Q.value = .7; out.connect(lp).connect(AU.mus);
  const voices = []; for (let i = 0; i < 3; i++) for (const det of [-7, 7]){ const o = C.createOscillator(); o.type = 'sawtooth'; o.detune.value = det; const g = C.createGain(); g.gain.value = .05; o.connect(g).connect(out); o.start(); voices.push([o, i]); }
  const sub = C.createOscillator(), sg = C.createGain(); sub.type = 'sine'; sg.gain.value = 0; sub.connect(sg).connect(AU.mus); sub.start();
  const lfo = C.createOscillator(), lg = C.createGain(); lfo.frequency.value = .08; lg.gain.value = 380; lfo.connect(lg).connect(lp.frequency); lfo.start();
  AU.pad = { voices, sub, sg, lp, out, lfo, chord:-1, pulseT:0 };
}
function pluck(m, when=0, v=.16){ if (!AU.on || !AU.ctx) return; const C = AU.ctx, t = C.currentTime + when, o = C.createOscillator(), o2 = C.createOscillator(), g = C.createGain(), f = C.createBiquadFilter();
  o.type = 'triangle'; o2.type = 'sine'; o.frequency.value = mtof(m); o2.frequency.value = mtof(m + 12); f.type = 'lowpass'; f.frequency.setValueAtTime(3200, t); f.frequency.exponentialRampToValueAtTime(500, t + 1.2);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + 1.8); o.connect(f); o2.connect(f); f.connect(g).connect(AU.mus); o.start(t); o2.start(t); o.stop(t + 1.9); o2.stop(t + 1.9); }
function padChord(i){ const P = AU.pad; if (!P || P.chord === i) return; P.chord = i; { const ch = CHORDS[i % CHORDS.length]; [ch[0] + 12, ch[1] + 12, ch[2] + 12, ch[1] + 24].forEach((m, k) => pluck(m, k * .16, .5)); } const ch = CHORDS[i % CHORDS.length], t = AU.ctx.currentTime;
  P.voices.forEach(([o, k]) => o.frequency.setTargetAtTime(mtof(ch[k] - 12), t, .6)); P.sub.frequency.setTargetAtTime(mtof(ch[0] - 24), t, .3); }
function padPulse(on){ const P = AU.pad; if (!P) return; const t = AU.ctx.currentTime; if (on && t - P.pulseT > .95){ P.pulseT = t; P.sg.gain.cancelScheduledValues(t); P.sg.gain.setValueAtTime(.0001, t); P.sg.gain.exponentialRampToValueAtTime(.32, t + .03); P.sg.gain.exponentialRampToValueAtTime(.0001, t + .55); } }
/* drums: kick on the beat, hat on the off-beat — scheduled ahead on the audio clock (≈118 bpm) */
const BPM = 118, SPB = 60 / BPM;
function drumHit(kind, t, v){ const C = AU.ctx; if (kind === 'k'){ const o = C.createOscillator(), g = C.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + .22); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.9*v, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + .32); o.connect(g).connect(AU.mus); o.start(t); o.stop(t + .35); }
  else { const n = C.createBufferSource(); n.buffer = AU.noise; const f = C.createBiquadFilter(), g = C.createGain(); f.type = 'highpass'; f.frequency.value = kind === 's' ? 1500 : 7000; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime((kind === 's' ? .5 : .22)*v, t + .002); g.gain.exponentialRampToValueAtTime(.0001, t + (kind === 's' ? .18 : .05)); n.connect(f).connect(g).connect(AU.mus); n.start(t, Math.random()); n.stop(t + .2); } }
function drums(on, energy){ if (!AU.ctx || !AU.pad) return; const C = AU.ctx, P = AU.pad; if (!on || !AU.on){ P.nb = 0; return; }
  if (!P.nb || P.nb < C.currentTime) P.nb = C.currentTime + .05;
  while (P.nb < C.currentTime + .15){ const n = Math.round(P.nb / SPB * 2); drumHit('k', P.nb, .8); drumHit('h', P.nb + SPB/2, .7); if (energy > 1 && n % 4 === 2) drumHit('s', P.nb, .8); P.nb += SPB; } }
function padStop(){ const P = AU.pad; if (!P) return; [...P.voices.map(v => v[0]), P.sub, P.lfo].forEach(o => { try { o.stop(); } catch(e) {} }); AU.pad = null; }

/* ======================= VO storage (IndexedDB) ======================= */
const IDB = { db:null };
function idb(){ return IDB.db ? Promise.resolve(IDB.db) : new Promise((res, rej) => { const r = indexedDB.open('p2-cine', 1); r.onupgradeneeded = () => r.result.createObjectStore('vo'); r.onsuccess = () => res(IDB.db = r.result); r.onerror = () => rej(r.error); }); }
async function voGet(id){ try { const db = await idb(); return await new Promise(res => { const q = db.transaction('vo').objectStore('vo').get(id); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); }); } catch(e) { return null; } }
async function voPut(id, blob){ try { const db = await idb(); db.transaction('vo', 'readwrite').objectStore('vo').put(blob, id); } catch(e) {} }
async function voDel(id){ try { const db = await idb(); db.transaction('vo', 'readwrite').objectStore('vo').delete(id); } catch(e) {} }

/* ======================= stars + title scene ======================= */
function stars(n=900, spread=60, color=0x9fd8ff){
  const g = new THREE.BufferGeometry(), p = new Float32Array(n*3); for (let i = 0; i < n; i++){ const r = spread*(.35 + Math.random()*.65), a = Math.random()*Math.PI*2, b = Math.acos(2*Math.random() - 1); p[i*3] = r*Math.sin(b)*Math.cos(a); p[i*3+1] = r*Math.cos(b)*.6; p[i*3+2] = r*Math.sin(b)*Math.sin(a); }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const m = new THREE.PointsMaterial({ color, size:.09, transparent:true, opacity:.75, depthWrite:false });
  const s = new THREE.Points(g, m); s.userData.star = 1; return s;
}
function titleScene(world){
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, .1, 300); camera.position.set(0, 1.2, 11); camera.lookAt(0, 0, 0);
  const N = 2600, g = new THREE.BufferGeometry(), p = new Float32Array(N*3), c = new Float32Array(N*3), base = [];
  const A = new THREE.Color(world === 'M' ? 0x4cc3ff : 0xff7a3d), B = new THREE.Color(world === 'M' ? 0xb48cff : 0x4cc3ff);
  for (let i = 0; i < N; i++){ const arm = i % 3, r = Math.pow(Math.random(), .6)*6 + .3, a = arm*2.094 + r*.9 + (Math.random() - .5)*.5, y = (Math.random() - .5)*.5*(1.2 - r/7);
    base.push([r, a, y]); const col = A.clone().lerp(B, r/6.3); c[i*3] = col.r; c[i*3+1] = col.g; c[i*3+2] = col.b; }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ size:.07, vertexColors:true, transparent:true, opacity:.95, depthWrite:false, blending:THREE.AdditiveBlending })); scene.add(pts);
  const core = new THREE.Mesh(new THREE.SphereGeometry(.45, 32, 16), new THREE.MeshBasicMaterial({ color:0xffffff })); scene.add(core);
  const halo = new THREE.Mesh(new THREE.SphereGeometry(.8, 32, 16), new THREE.MeshBasicMaterial({ color:A, transparent:true, opacity:.25 })); scene.add(halo);
  pts.rotation.x = .5;
  return { scene, camera, update:(t) => { const P = g.attributes.position.array; for (let i = 0; i < N; i++){ const [r, a, y] = base[i], aa = a + t*(.5/(r + .6)); P[i*3] = r*Math.cos(aa); P[i*3+1] = y; P[i*3+2] = r*Math.sin(aa); } g.attributes.position.needsUpdate = true; halo.scale.setScalar(1 + Math.sin(t*3)*.08); } };
}

/* ======================= ref look: toon workshop ======================= */
const TOON = (() => { const d = new Uint8Array([60, 140, 210, 255]); const t = new THREE.DataTexture(d, 4, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
function cvTex(w, h, draw, rep){ const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; if (rep) t.repeat.set(rep, rep); t.anisotropy = 4; return t; }
const FLOOR_T = () => cvTex(256, 256, (g, w, h) => { g.fillStyle = '#1d2536'; g.fillRect(0, 0, w, h); g.fillStyle = '#232c40'; g.fillRect(6, 6, w/2 - 12, h/2 - 12); g.fillRect(w/2 + 6, h/2 + 6, w/2 - 12, h/2 - 12); g.fillStyle = '#20293b'; g.fillRect(w/2 + 6, 6, w/2 - 12, h/2 - 12); g.fillRect(6, h/2 + 6, w/2 - 12, h/2 - 12); g.strokeStyle = '#141a27'; g.lineWidth = 6; g.strokeRect(0, 0, w, h); g.beginPath(); g.moveTo(w/2, 0); g.lineTo(w/2, h); g.moveTo(0, h/2); g.lineTo(w, h/2); g.stroke(); }, 14);
const HAZ_T = () => cvTex(128, 128, (g, w, h) => { g.fillStyle = '#ffc531'; g.fillRect(0, 0, w, h); g.fillStyle = '#16181d'; for (let i = -2; i < 6; i++){ g.beginPath(); g.moveTo(i*32, 0); g.lineTo(i*32 + 16, 0); g.lineTo(i*32 + 16 + h, h); g.lineTo(i*32 + h, h); g.fill(); } });
function toonify(scene){
  scene.traverse(o => { if (!o.isMesh || !o.material || o.userData.keep) return; const ms = Array.isArray(o.material) ? o.material : [o.material];
    const nm = ms.map(m => { if (!m.isMeshStandardMaterial) return m; const t = new THREE.MeshToonMaterial({ color:m.color, gradientMap:TOON, emissive:m.emissive, emissiveIntensity:m.emissiveIntensity, transparent:m.transparent, opacity:m.opacity, side:m.side, map:m.map }); m.dispose(); return t; });
    o.material = Array.isArray(o.material) ? nm : nm[0]; });
}
function workshop(scene, floorY, world){
  const g = new THREE.Group(); g.userData.env = 1;
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshToonMaterial({ map:FLOOR_T(), gradientMap:TOON })); fl.rotation.x = -Math.PI/2; fl.position.y = floorY - .01; fl.userData.keep = 1; g.add(fl);
  g.tick = () => {}; scene.add(g); return g;   // only the floor: random boxes, pillars and falling sparks had no meaning in the physics
  const haz = HAZ_T(), dark = new THREE.MeshToonMaterial({ color:0x2b3448, gradientMap:TOON }), hm = new THREE.MeshToonMaterial({ map:haz, gradientMap:TOON });
  const R = (a, b) => a + Math.random() * (b - a);
  for (let i = 0; i < 9; i++){ const a = i / 9 * Math.PI * 2 + R(-.2, .2), r = R(13, 19), w = R(1, 3), h = R(.5, 2.2);
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, R(.8, 2)), i % 3 ? dark : hm); box.position.set(Math.cos(a) * r, floorY + h/2, Math.sin(a) * r); box.rotation.y = R(0, 3); box.userData.keep = 1; g.add(box);
    if (i % 3){ const st = new THREE.Mesh(new THREE.BoxGeometry(w * 1.01, .22, .02), hm); st.position.set(0, h/2 - .2, 0); box.add(st); } }
  // pillar with a cyan glowing ring (ref motor glow) far in the back
  for (let i = 0; i < 2; i++){ const p = new THREE.Mesh(new THREE.CylinderGeometry(.35, .35, 9, 10), dark); p.position.set(i ? 9 : -10, floorY + 4.5, -11); p.userData.keep = 1; g.add(p);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.5, .08, 8, 24), new THREE.MeshBasicMaterial({ color:world === 'M' ? 0x4cc3ff : 0xff8a3d })); ring.rotation.x = Math.PI/2; ring.position.y = 1.5; p.add(ring); }
  // sparks / chips drifting (ref: flying brass + sparks)
  const N = 160, pg = new THREE.BufferGeometry(), pp = new Float32Array(N*3), vel = []; for (let i = 0; i < N; i++){ pp[i*3] = R(-9, 9); pp[i*3+1] = R(floorY, floorY + 7); pp[i*3+2] = R(-9, 6); vel.push(R(.2, .9)); }
  pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  const pts = new THREE.Points(pg, new THREE.PointsMaterial({ color:0xffb43c, size:.07, transparent:true, opacity:.85, depthWrite:false, blending:THREE.AdditiveBlending })); g.add(pts);
  g.tick = dt => { const a = pg.attributes.position.array; for (let i = 0; i < N; i++){ a[i*3+1] -= vel[i] * dt; a[i*3] += Math.sin(i + a[i*3+1]) * .002; if (a[i*3+1] < floorY) a[i*3+1] = floorY + 7; } pg.attributes.position.needsUpdate = true; };
  scene.add(g); return g;
}

/* ======================= mechanism detail (ref: dense machinery around the subject) ======================= */
function gearGeo(r, teeth, th=.18, hole=.35){ const sh = new THREE.Shape(), n = teeth * 2;
  for (let i = 0; i <= n * 2; i++){ const a = i / (n * 2) * Math.PI * 2, tip = (Math.floor(i / 2) % 2) === 0, rr = tip ? r : r * .84; const x = Math.cos(a) * rr, y = Math.sin(a) * rr; i ? sh.lineTo(x, y) : sh.moveTo(x, y); }
  const hl = new THREE.Path(); hl.absarc(0, 0, r * hole, 0, Math.PI * 2, true); sh.holes.push(hl);
  const g = new THREE.ExtrudeGeometry(sh, { depth:th, bevelEnabled:true, bevelSize:.02, bevelThickness:.02, bevelSegments:1, curveSegments:6 }); g.center(); return g; }
const CHARGE_COL = new Set([0xff5a4e, 0x3d8bff]);
function machinery(scene, floorY, world){
  const anim = [], content = []; scene.traverse(o => { if ((o.isMesh || o.isSprite || o.isLine) && !o.userData.env) content.push(o); });
  const box = new THREE.Box3(); content.forEach(o => { if (o.isMesh || o.isLine) box.expandByObject(o); });
  if (box.isEmpty()) return anim; const size = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
  const metal = new THREE.MeshToonMaterial({ color:0x3a4660, gradientMap:TOON }), steel = new THREE.MeshToonMaterial({ color:0x8a97ad, gradientMap:TOON }), dark = new THREE.MeshToonMaterial({ color:0x262f42, gradientMap:TOON });
  const glow = new THREE.MeshBasicMaterial({ color:world === 'M' ? 0x4cc3ff : 0xff9a3d }), haz = new THREE.MeshToonMaterial({ map:HAZ_T(), gradientMap:TOON });
  const keep = m => (m.userData.keep = 1, m);
  // 1) lab table with legs, bolts and hazard trim under the subject
  if (size.x < 13 && size.z < 9){ const w = Math.max(3, size.x + 1.4), d = Math.max(2.2, size.z + 1.4), top = Math.max(floorY + .6, box.min.y - .55);
    const T = new THREE.Group(); T.userData.env = 1;
    const slab = keep(new THREE.Mesh(new THREE.BoxGeometry(w, .18, d), metal)); slab.position.set(ctr.x, top, ctr.z); T.add(slab);
    [-1, 1].forEach(sz => { const tr = keep(new THREE.Mesh(new THREE.BoxGeometry(w, .1, .06), haz)); tr.position.set(ctr.x, top, ctr.z + sz * d / 2); T.add(tr); });
    [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([sx, sz]) => { const lg = keep(new THREE.Mesh(new THREE.BoxGeometry(.16, top - floorY, .16), dark)); lg.position.set(ctr.x + sx * (w/2 - .2), (top + floorY) / 2, ctr.z + sz * (d/2 - .2)); T.add(lg);
      const bolt = keep(new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, .05, 6), steel)); bolt.position.set(ctr.x + sx * (w/2 - .18), top + .11, ctr.z + sz * (d/2 - .18)); T.add(bolt); });
    // cable from the table down to the floor (cyan)
    const cab = keep(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(ctr.x + w/2 - .3, top, ctr.z - d/2 + .3), new THREE.Vector3(ctr.x + w/2 + .4, top - .6, ctr.z - d/2), new THREE.Vector3(ctr.x + w/2 + .9, floorY + .05, ctr.z - d/2 - .8)]), 20, .05, 6), new THREE.MeshToonMaterial({ color:0x2e8fb8, gradientMap:TOON }))); T.add(cab);
    scene.add(T); }
  // 2) charges: spinning glow ring + orbiting particles
  content.filter(o => o.isMesh && o.geometry?.type === 'SphereGeometry' && o.material?.color && CHARGE_COL.has(o.material.color.getHex()) && o.geometry.parameters.radius > .18).forEach(ch => {
    const r = ch.geometry.parameters.radius, col = ch.material.color.getHex(), g = new THREE.Group(); g.userData.env = 1; ch.add(g);
    const ring = keep(new THREE.Mesh(new THREE.TorusGeometry(r * 1.55, r * .07, 6, 40), new THREE.MeshBasicMaterial({ color:col, transparent:true, opacity:.8 }))); g.add(ring);
    const ring2 = keep(new THREE.Mesh(new THREE.TorusGeometry(r * 1.9, r * .04, 6, 40), new THREE.MeshBasicMaterial({ color:0xffffff, transparent:true, opacity:.35 }))); ring2.rotation.x = 1.2; g.add(ring2);
    const dots = []; for (let i = 0; i < 5; i++){ const d = keep(new THREE.Mesh(new THREE.SphereGeometry(r * .13, 8, 6), new THREE.MeshBasicMaterial({ color:0xfff1c2 }))); g.add(d); dots.push(d); }
    anim.push(t => { ring.rotation.set(t * 1.3, t * .9, 0); ring2.rotation.z = -t * 1.1; dots.forEach((d, i) => { const a = t * (2 + i * .3) + i * 1.26, tilt = i * .6; d.position.set(Math.cos(a) * r * 1.9, Math.sin(a) * Math.cos(tilt) * r * 1.9, Math.sin(a) * Math.sin(tilt) * r * 1.9); }); });
  });
  // 3) coils: iron core with flanges and two terminals
  content.filter(o => o.isMesh && o.geometry?.type === 'TubeGeometry').forEach(c => { c.geometry.computeBoundingBox(); const bb = c.geometry.boundingBox, sz = bb.getSize(new THREE.Vector3()), mid = bb.getCenter(new THREE.Vector3());
    const ax = sz.x >= sz.y && sz.x >= sz.z ? 'x' : sz.y >= sz.z ? 'y' : 'z', L = sz[ax], D = Math.min(...['x','y','z'].filter(a => a !== ax).map(a => sz[a]));
    if (L < D * .9 || D < .25 || L > 9) return;
    const core = keep(new THREE.Mesh(new THREE.CylinderGeometry(D * .3, D * .3, L * 1.12, 16), steel)), fl1 = keep(new THREE.Mesh(new THREE.CylinderGeometry(D * .62, D * .62, .06, 20), dark)), fl2 = fl1.clone();
    const g = new THREE.Group(); g.userData.env = 1; g.add(core); fl1.position.y = L * .56; fl2.position.y = -L * .56; g.add(fl1, fl2);
    [-1, 1].forEach(sd => { const tm = keep(new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, .25, 6), new THREE.MeshToonMaterial({ color:0xffc94a, gradientMap:TOON }))); tm.position.set(D * .45, sd * L * .58, 0); tm.rotation.z = Math.PI / 2; g.add(tm); });
    if (ax === 'x') g.rotation.z = Math.PI / 2; if (ax === 'z') g.rotation.x = Math.PI / 2; g.position.copy(mid); c.add(g); });
  // 4) background machinery: two meshing gears + a motor drum with a glowing ring
  { const G = new THREE.Group(); G.userData.env = 1; const z = Math.min(box.min.z, 0) - 3.2, y = ctr.y + .3, x0 = ctr.x - Math.max(3, size.x / 2 + 1.5);
    const g1 = keep(new THREE.Mesh(gearGeo(1.1, 14), metal)), g2 = keep(new THREE.Mesh(gearGeo(.7, 9), dark)); g1.position.set(x0, y, z); g2.position.set(x0 + 1.72, y + .55, z + .05); G.add(g1, g2);
    const rim = keep(new THREE.Mesh(new THREE.TorusGeometry(.42, .05, 6, 28), glow)); rim.position.set(x0, y, z + .14); G.add(rim);
    const x1 = ctr.x + Math.max(3.2, size.x / 2 + 1.8), drum = keep(new THREE.Mesh(new THREE.CylinderGeometry(.55, .55, 1.3, 20), dark)); drum.rotation.z = Math.PI / 2; drum.position.set(x1, y - .4, z + .4); G.add(drum);
    for (let i = 0; i < 3; i++){ const rg = keep(new THREE.Mesh(new THREE.TorusGeometry(.57, .05, 6, 28), glow)); rg.rotation.y = Math.PI / 2; rg.position.set(x1 - .4 + i * .4, y - .4, z + .4); G.add(rg); }
    const g3 = keep(new THREE.Mesh(gearGeo(.8, 11), metal)); g3.position.set(x1, y + .9, z); G.add(g3);
    scene.add(G); anim.push(t => { g1.rotation.z = t * .6; g2.rotation.z = -t * .6 * 14 / 9 + .2; g3.rotation.z = t * .8; }); }
  return anim;
}

/* ======================= shots ======================= */
function buildShot(beat, film){
  const s = beat.shot || ['title'];
  let o = null, controls = null, p = {};
  if (s[0] === 'title' || s[0] === 'void') o = titleScene(film.world);
  else if (s[0] === 'task') o = buildTaskScene(s[1]);
  else if (s[0] === 'spec') o = buildSpec(s[1], s[2]);
  else if (s[0] === 'tear') o = buildTeardown(s[1]);
  else if (s[0] === 'scene' && SCENES[s[1]]){ const r = SCENES[s[1]](); controls = r.controls; r.controls.forEach(c => p[c.id] = c.v); Object.assign(p, s[2] || {}); o = { scene:r.scene, camera:r.camera, update:(t, dt) => r.update(t, dt, p), info:() => r.info(p) }; }
  if (!o) o = titleScene(film.world);
  let env = null;
  if (s[0] === 'title' || s[0] === 'void') o.scene.add(stars(700, 70, film.world === 'M' ? 0xa9c8ff : 0xffd2b0));
  else { let fy = -2.6; o.scene.traverse(x => { if (x.isGridHelper){ fy = x.position.y; x.visible = false; } }); const mech = [];   // no invented parts (orbit rings, iron cores, gears) on the physics scenes toonify(o.scene); env = workshop(o.scene, fy, film.world); env.mech = mech;
    o.scene.add(new THREE.AmbientLight(0x6f86b0, .35)); }
  o.scene.background = new THREE.Color(0x151c2b);
  o.scene.fog = new THREE.Fog(0x151c2b, 9, 30);
  const cam = o.camera, pos = cam.position.clone(), dir = new THREE.Vector3(); cam.getWorldDirection(dir);
  const target = o.fit ? o.fit.c.clone() : pos.clone().add(dir.multiplyScalar(pos.length()));
  const off = pos.clone().sub(target), sph = new THREE.Spherical().setFromVector3(off); if (s[0] !== 'title' && s[0] !== 'void') sph.radius *= s[0] === 'tear' ? 1 : .62;
  return { o, controls, p, target, sph, env, sweep:s[3] || null, key:JSON.stringify(s), baseR:sph.radius };
}
const MOVES = ['push', 'orbitL', 'crane', 'orbitR', 'pull', 'push'];
const ANGLES = [[0, 0, 1, 0], [.75, -.12, .78, .25], [-.8, .18, .7, -.2], [.35, -.42, .62, 0], [-.4, .3, .9, .3], [1.15, .05, .72, -.25]];  // dθ, dφ, r×, target dx
function camAt(shot, beat, k, sinceShot, extraShake){
  const an = ANGLES[(shot.ai || 0) % ANGLES.length];
  // continuous camera: a slow drift that never stops inside a shot + a per-beat accent that decelerates (ease-out) into the drift
  const m = beat.cam || MOVES[beat._i % MOVES.length], e = ease.out(clamp(k));
  let r = shot.sph.radius * an[2], th = shot.sph.theta + an[0] + .06 * (shot.aiT ?? sinceShot), ph = clamp(shot.sph.phi + an[1], .3, 1.45);
  r *= 1 + .03 * Math.sin(sinceShot * .35);                    // breathing dolly
  if (m === 'push') r *= 1.08 - .2*e; else if (m === 'pull') r *= .9 + .16*e; else if (m === 'orbitL') th += -.3 + .4*e; else if (m === 'orbitR') th += .3 - .4*e; else if (m === 'crane') ph = clamp(ph - .22 + .26*e, .25, 1.5);
  else if (m === 'static') th = shot.sph.theta + .012 * sinceShot;
  const w = 1 - ease.expo(clamp(sinceShot / .7)); r *= 1 + .55*w; th += .5*w; // whip-in on a new shot
  const tg = shot.target.clone(); tg.x += an[3]; const v = new THREE.Vector3().setFromSpherical(new THREE.Spherical(r, ph, th)).add(tg);
  v.y += Math.sin(sinceShot * .5) * .06;                       // hand-held float
  if (extraShake){ v.x += (Math.random() - .5)*extraShake; v.y += (Math.random() - .5)*extraShake; }
  shot.o.camera.position.copy(v); shot.o.camera.lookAt(tg);
  return r;
}

/* ======================= player ======================= */
let P = null; // current player state
const CPS = 14; // RU narration speed, characters per second (≈ ElevenLabs default)
const BREAK = 0.9; // seconds of <break> between beats in the VO script
function beatLen(b){ const n = (b.vo || '').length; return Math.max(b.minD || 0, b.t === 'title' ? Math.max(4.2, n / CPS + 1.6) : Math.max(3.2, n / CPS + .7)); }
export function voScript(film){ return (film.voParas || film.beats.filter(b => b.vo).map(b => b.vo)).join(`\n<break time="${BREAK}s" />\n`); }

function layout(film, voDur, vojson){
  // timeline is clock-driven; the voice is slaved to it: every beat owns an audio window [_a0, _a0+_al],
  // and a beat may last longer than its words (_d > _al) so cards can be read — the voice then waits.
  const bs = film.beats; bs.forEach((b, i) => { b._i = i; b._sub = null; b._a0 = 0; b._al = 0; });
  const hold = b => b.card ? 6.5 : b.shot && b.shot[0] === 'tear' ? 7 : 0;   // teardowns get extra screen time (the voice waits, the machine keeps working)
  const m = vojson && voDur && window.mapVO ? window.mapVO(film, vojson, voDur) : null;
  if (m){ bs.forEach((b, i) => { b._a0 = m[i].t0; b._al = m[i].d; b._sub = m[i].text; }); }
  else if (voDur){ const w = bs.map(b => (b.vo || '').length + BREAK*CPS), W = w.reduce((a, b) => a + b, 0); let a = 0; bs.forEach((b, i) => { b._a0 = a; b._al = voDur * w[i] / W; a += b._al; }); }
  let t = 0; bs.forEach(b => { b._d = voDur ? Math.max(1, b._al, hold(b)) : beatLen(b) + BREAK; b._t0 = t; t += b._d; });
  P && (P.synced = !!m);
  const last = bs[bs.length - 1]; return last._t0 + last._d;
}

const CSS = `
#cine{position:fixed;inset:0;z-index:9999;background:#030608;color:#eef3f6;font-family:Rubik,system-ui,sans-serif;overflow:hidden;user-select:none}
#cine canvas.cv{position:absolute;inset:0;width:100%;height:100%;display:block;transition:filter .25s}
#cine .lb{position:absolute;left:0;right:0;height:9vh;background:#000;z-index:3;transition:height .9s cubic-bezier(.2,.8,.2,1)}#cine .lb.t{top:0}#cine .lb.b{bottom:0}
#cine.open .lb{height:6.5vh}
#cine .vig{position:absolute;inset:0;z-index:2;pointer-events:none;background:radial-gradient(ellipse at center,transparent 55%,rgba(0,0,0,.75) 100%)}
#cine .grain{position:absolute;inset:-50%;z-index:2;pointer-events:none;opacity:.025;background-image:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>");animation:gr 1s steps(6) infinite}
@keyframes gr{0%{transform:translate(0,0)}20%{transform:translate(-5%,3%)}40%{transform:translate(4%,-4%)}60%{transform:translate(-3%,5%)}80%{transform:translate(5%,2%)}100%{transform:translate(0,0)}}
#cine .flash{position:absolute;inset:0;z-index:6;background:radial-gradient(ellipse at center,#bfe3ff 0%,#7fb6e0 60%,#3d6a8f 100%);opacity:0;pointer-events:none}
#cine .flash.go{animation:fl .7s ease-out}@keyframes fl{0%{opacity:.16}100%{opacity:0}}
#cine .dip{position:absolute;inset:0;z-index:5;background:#000;opacity:0;pointer-events:none;transition:opacity .35s}
#cine .ttl{position:absolute;inset:0;z-index:4;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;pointer-events:none;opacity:0;transition:opacity .6s}
#cine .ttl.on{opacity:1}
#cine .ttl .ch{font:700 clamp(12px,1.4vw,18px)/1 Rubik;letter-spacing:.6em;color:#ffc94a;margin-bottom:2vh;opacity:0;transform:translateY(10px)}
#cine .ttl h1{font:800 clamp(30px,6vw,92px)/1.02 Unbounded,Rubik;margin:0;max-width:90vw;letter-spacing:-.02em;text-shadow:0 0 40px rgba(76,195,255,.45)}
#cine .ttl h1 span{display:inline-block;opacity:0;transform:translateY(40px) scale(1.3);filter:blur(12px)}
#cine .ttl.on h1 span{animation:tin .8s cubic-bezier(.2,.9,.2,1) forwards}
#cine .ttl.on .ch{animation:fin .6s .2s forwards}#cine .ttl.on .en{animation:fin .8s 1s forwards}
#cine .ttl .en{font:500 clamp(14px,1.8vw,26px)/1.2 Rubik;color:#9fd8ff;margin-top:2.2vh;letter-spacing:.08em;opacity:0}
#cine .ttl .hook{font:600 clamp(16px,2.2vw,30px)/1.3 Rubik;color:#fff;margin-top:4vh;max-width:70vw;opacity:0}
#cine .ttl.on .hook{animation:fin .8s 1.6s forwards}
@keyframes tin{to{opacity:1;transform:none;filter:none}}@keyframes fin{to{opacity:1;transform:none}}
#cine .cap{position:absolute;left:5vw;top:11vh;z-index:4;pointer-events:none;max-width:60vw}
#cine .cap .k{font:700 11px/1 Rubik;letter-spacing:.35em;color:#ffc94a;opacity:.9}
#cine .cap .w{font:700 clamp(20px,3vw,48px)/1.05 Unbounded,Rubik;margin-top:8px;letter-spacing:.02em;text-shadow:0 0 24px rgba(255,201,74,.4)}
#cine .cap .w i{font-style:normal;display:inline-block;opacity:0;transform:translateX(-14px);animation:cin .35s forwards}
#cine .cap .bar{height:3px;width:0;background:linear-gradient(90deg,#ffc94a,#ff3d7f);margin-top:10px;animation:cbar .7s .15s forwards}
@keyframes cin{to{opacity:1;transform:none}}@keyframes cbar{to{width:min(320px,40vw)}}
#cine .fm{position:absolute;left:50%;top:50%;z-index:4;transform:translate(-50%,-50%);pointer-events:none;padding:2.4vh 3vw;border-radius:22px;background:#070d16;border:1px solid rgba(255,201,74,.35);box-shadow:0 0 60px rgba(255,201,74,.18);opacity:0}
#cine .tlsvg{position:absolute;inset:0;width:100%;height:100%;z-index:4;pointer-events:none;opacity:0;transition:opacity .3s}#cine .tlsvg.on{opacity:1}#cine .tlsvg line{stroke:#ffc94a;stroke-width:2.5;stroke-dasharray:6 5}#cine .tlsvg circle{fill:none;stroke:#ffc94a;stroke-width:3}
#cine .tlab{position:absolute;z-index:5;pointer-events:none;max-width:min(34vw,420px);background:#0a101c;border:3px solid #ffc94a;padding:1.2vh 1.2vw;opacity:0;transform:translateY(8px);transition:opacity .25s,transform .25s}#cine .tlab.on{opacity:1;transform:none}
#cine .tlab small{display:block;font:9px var(--px);color:#ffc94a;letter-spacing:.1em;margin-bottom:6px}#cine .tlab b{display:block;font:clamp(11px,1.25vw,18px)/1.3 var(--px);color:#fff}#cine .tlab p{margin:.8vh 0 0;font:500 clamp(12px,1.15vw,17px)/1.35 Rubik,sans-serif;color:#cfe0ee}#cine .tlab.pop{animation:tlp .35s cubic-bezier(.2,1.5,.4,1)}@keyframes tlp{0%{transform:scale(.85)}100%{transform:none}}
#cine .ink{position:absolute;inset:0;width:100%;height:100%;z-index:7;pointer-events:none;display:none;cursor:crosshair}#cine.inking .ink{display:block;pointer-events:auto}
#cine .inkbar{position:absolute;z-index:9;top:8vh;left:50%;transform:translateX(-50%);display:none;gap:6px;background:#0a101c;border:2px solid #ffc94a;border-radius:12px;padding:6px}#cine.inking .inkbar{display:flex}
#cine .inkbar button{min-width:30px;height:30px;border-radius:8px;border:2px solid #2c3a52;background:var(--c,#1b2536);color:#fff;font:600 13px Rubik;cursor:pointer;padding:0 8px}#cine .inkbar button.on{border-color:#fff}
#cine .nbk{position:absolute;z-index:9;top:0;right:0;bottom:64px;width:min(440px,94vw);background:#0b1220;border-left:2px solid #ffc94a;transform:translateX(105%);transition:transform .3s;overflow:auto;padding:16px 16px 30px;user-select:text;font:15px/1.45 Rubik,sans-serif}#cine .nbk,#cine .faq{visibility:hidden;pointer-events:none}#cine.nbon .nbk,#cine.faqon .faq{visibility:visible;pointer-events:auto}#cine.nbon .nbk{transform:none}#cine.nbon .ui,#cine.faqon .ui,#cine.inking .ui{opacity:1}
#cine .nbk h4{font:10px var(--px);color:#ffc94a;letter-spacing:.08em;margin:14px 0 8px}#cine .nbk .tk{background:#111c30;border:1px solid #2c3a52;border-radius:10px;padding:10px 12px}#cine .nbk select,#cine .nbk input,#cine .nbk textarea{width:100%;box-sizing:border-box;background:#070d16;color:#fff;border:1px solid #2c3a52;border-radius:8px;padding:8px;font:15px Rubik,sans-serif}
#cine .nbk textarea{min-height:120px;font-family:ui-monospace,Menlo,monospace;resize:vertical}#cine .nbk .row{display:flex;gap:6px;align-items:center;margin-top:6px}#cine .nbk .row b{min-width:28px;color:#9fb3c2}#cine .nbk .row input{flex:1;width:auto}#cine .nbk .row b{max-width:45%}#cine .nbk button{background:#1b2536;color:#fff;border:1px solid #2c3a52;border-radius:8px;padding:7px 10px;font:600 13px Rubik;cursor:pointer}#cine .nbk button.go{background:#ffc94a;color:#111;border:0}
#cine .nbk .res{margin-top:6px;font-weight:600}#cine .nbk .res.ok{color:#3fd68a}#cine .nbk .res.no{color:#ff7a6e}#cine .nbk .hint,#cine .nbk .sol{margin-top:6px;color:#cfe0ee;background:#070d16;border-radius:8px;padding:8px}
#cine .nbk .pv{margin-top:8px;background:#070d16;border:1px solid #2c3a52;border-radius:8px;padding:8px 10px;min-height:40px}#cine .nbk .pv div{padding:4px 0;border-bottom:1px dashed #1f2a3d;overflow-x:auto}#cine .nbk .pv .val{color:#3fd68a;font-weight:700;margin-left:8px}#cine .nbk small{color:#8aa0b4}#cine .nbk .xx{position:sticky;top:0;float:right}
#cine .faq{position:absolute;z-index:9;left:0;right:0;bottom:64px;max-height:62vh;overflow:auto;background:#0b1220;border-top:2px solid #4cc3ff;transform:translateY(105%);transition:transform .3s;padding:14px max(16px,4vw) 24px;user-select:text;font:15px/1.5 Rubik,sans-serif}#cine.faqon .faq{transform:none}
#cine .faq h4{font:11px var(--px);color:#4cc3ff;margin:0 0 10px}#cine .faq details{background:#111c30;border:1px solid #2c3a52;border-radius:10px;margin:6px 0;padding:8px 12px}#cine .faq summary{cursor:pointer;font-weight:600;color:#fff}#cine .faq details p{margin:8px 0 2px;color:#cfe0ee}
#cine .fchip{position:absolute;z-index:6;left:3vw;top:34vh;max-width:min(30vw,380px);background:#0a101c;border:2px solid #ffc94a;border-radius:12px;padding:10px 12px;display:none;font:13px/1.4 Rubik,sans-serif}#cine .fchip.on{display:block;animation:fin .4s}
#cine .fchip small{display:block;font:9px var(--px);color:#ffc94a;margin-bottom:6px}#cine .fchip button{display:block;width:100%;text-align:left;margin:3px 0;background:#111c30;border:1px solid #2c3a52;color:#fff;border-radius:8px;padding:5px 8px;font:600 12px Rubik;cursor:pointer}#cine .fchip button.how{background:#ffc94a;color:#111;border:0;text-align:center}
@media (max-width:700px){#cine .fchip{display:none!important}}
#cine .fm.side{top:auto;bottom:19vh;left:auto;right:4vw;transform:none}
#cine .fm .katex{font-size:clamp(22px,3.6vw,58px);color:#fff}
#cine .fm.side .katex{font-size:clamp(18px,2.4vw,40px)}
#cine .fm.slam{animation:slam .55s cubic-bezier(.2,1.4,.3,1) forwards}#cine .fm.side.slam{animation:slam2 .55s cubic-bezier(.2,1.4,.3,1) forwards}
@keyframes slam{0%{opacity:0;transform:translate(-50%,-50%) scale(1.9);filter:blur(10px)}100%{opacity:1;transform:translate(-50%,-50%) scale(1);filter:none}}
@keyframes slam2{0%{opacity:0;transform:scale(1.9);filter:blur(10px)}100%{opacity:1;transform:none;filter:none}}
#cine .sub{position:absolute;left:50%;bottom:9.5vh;transform:translateX(-50%);z-index:4;width:min(1000px,88vw);text-align:center;font:600 clamp(15px,1.75vw,25px)/1.38 Rubik;text-shadow:0 2px 10px #000,0 0 3px #000;pointer-events:none}
#cine .sub s{text-decoration:none;color:#fff;transition:color .15s}#cine .sub s.on{color:#fff}#cine .sub s.hot{color:#ffc94a}
#cine .ui{position:absolute;left:0;right:0;bottom:0;z-index:8;padding:0 2vw 10px;display:flex;align-items:center;gap:10px;opacity:0;transition:opacity .3s}
#cine:hover .ui,#cine.paused .ui,#cine.wait .ui{opacity:1}
#cine .ui button{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.15);color:#fff;border-radius:10px;height:34px;min-width:34px;padding:0 10px;font:600 13px Rubik;cursor:pointer}
#cine .ui button:hover{background:rgba(255,255,255,.18)}#cine .ui button.off{opacity:.45}
#cine .pg{flex:1;height:22px;position:relative;cursor:pointer}#cine .pg i{position:absolute;left:0;right:0;top:9px;height:4px;background:rgba(255,255,255,.18);border-radius:3px}
#cine .pg b{position:absolute;left:0;top:9px;height:4px;background:linear-gradient(90deg,#ffc94a,#ff3d7f);border-radius:3px}
#cine .pg u{position:absolute;top:6px;width:2px;height:10px;background:rgba(255,255,255,.45)}#cine .pg u.q{background:#4cc3ff;width:4px;border-radius:2px}
#cine .tm{font:600 12px Rubik;color:#9fb3c2;min-width:84px;text-align:right}
#cine .top{position:absolute;top:1.6vh;left:2vw;right:2vw;z-index:8;display:flex;justify-content:space-between;align-items:center;font:600 12px Rubik;color:#9fb3c2;letter-spacing:.2em}
#cine .top button{background:none;border:0;color:#fff;font-size:22px;cursor:pointer;letter-spacing:0}
#cine .big{position:absolute;inset:0;z-index:7;display:flex;align-items:center;justify-content:center;pointer-events:none}
#cine .big button{pointer-events:auto;width:92px;height:92px;border-radius:50%;border:2px solid rgba(255,255,255,.6);background:rgba(0,0,0,.35);color:#fff;font-size:34px;cursor:pointer;backdrop-filter:blur(4px)}
#cine .panel{position:absolute;z-index:7;right:4vw;top:50%;transform:translateY(-50%);width:min(440px,88vw);background:rgba(6,14,19,.86);border:1px solid rgba(76,195,255,.35);border-radius:18px;padding:18px;backdrop-filter:blur(10px);box-shadow:0 20px 60px rgba(0,0,0,.6);animation:pin .45s cubic-bezier(.2,1.2,.3,1)}
@keyframes pin{from{opacity:0;transform:translate(30px,-50%)}to{opacity:1;transform:translateY(-50%)}}
#cine .panel h3{margin:0 0 4px;font:800 20px Rubik}#cine .panel .k{font:700 11px Rubik;letter-spacing:.3em;color:#4cc3ff;margin-bottom:8px}
#cine .panel .en{color:#9fb3c2;font-size:13px;margin-bottom:10px}
#cine .panel .op{display:block;width:100%;text-align:left;margin:7px 0;padding:11px 13px;border-radius:12px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.05);color:#fff;font:500 15px Rubik;cursor:pointer}
#cine .panel .op:hover{background:rgba(255,255,255,.12)}#cine .panel .op.ok{background:rgba(63,214,138,.22);border-color:#3fd68a}#cine .panel .op.bad{background:rgba(255,61,127,.2);border-color:#ff3d7f}
#cine .panel .why{margin-top:10px;font-size:14px;line-height:1.45;color:#d9e6ee}#cine .panel .go{margin-top:12px;width:100%;padding:12px;border:0;border-radius:12px;background:linear-gradient(90deg,#ffc94a,#ff9a3d);color:#111;font:800 15px Rubik;cursor:pointer}
#cine .panel label{display:block;font-size:13px;color:#cfe0ea;margin:10px 0 2px}#cine .panel input[type=range]{width:100%}#cine .panel .ro{margin-top:10px;font-size:14px;color:#fff;background:rgba(255,255,255,.06);border-radius:10px;padding:8px 10px}
#cine .recap{position:absolute;inset:12vh 6vw 18vh;z-index:4;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(300px,80vw),1fr));gap:1.6vh 2vw;align-content:center;pointer-events:none}
#cine .recap div{background:rgba(4,10,14,.7);border:1px solid rgba(255,201,74,.3);border-radius:14px;padding:1.4vh 1.2vw;opacity:0;transform:translateY(20px) scale(.96)}
#cine .recap div.on{animation:fin .45s forwards}#cine .recap .katex{font-size:clamp(17px,2vw,30px)}#cine .recap small{display:block;color:#9fb3c2;margin-top:4px;font-size:12px}
#cine .card{position:absolute;z-index:4;right:4vw;top:12vh;max-height:71vh;width:min(560px,46vw);overflow:hidden;pointer-events:none;background:rgba(4,10,14,.78);backdrop-filter:blur(10px);border:1px solid rgba(255,201,74,.35);border-radius:20px;padding:2.2vh 1.6vw;animation:pin2 .6s cubic-bezier(.2,1.2,.3,1)}
@keyframes pin2{from{opacity:0;transform:translateX(40px)}to{opacity:1;transform:none}}
#cine .card .k{font:700 11px Rubik;letter-spacing:.28em;color:#ffc94a}#cine .card h4{margin:.8vh 0 1.2vh;font:700 clamp(15px,1.45vw,22px)/1.3 Rubik;color:#fff}
#cine .card li{list-style:none;margin:.9vh 0;padding-left:14px;border-left:3px solid #4cc3ff;font-size:clamp(12px,1.1vw,16px);line-height:1.4;color:#dbe8f0;opacity:0;transform:translateY(12px)}#cine .card li.on{animation:fin .45s forwards}
#cine .card ul{margin:0;padding:0}#cine .card .ft{margin-top:1.2vh;font-size:clamp(12px,1.05vw,15px);color:#3fd68a;font-weight:600;opacity:0}#cine .card .ft.on{animation:fin .5s forwards}
#cine.hascard .cap{max-width:44vw}#cine.hascard .sub{left:4vw;transform:none;width:min(46vw,900px);text-align:left}
@media (max-width:700px){#cine .card{left:3vw;right:3vw;width:auto;top:16vh;bottom:30vh}#cine.hascard .sub{left:3vw;width:94vw}}
#cine .stamp{position:absolute;left:50%;top:40%;z-index:6;transform:translate(-50%,-50%) rotate(-6deg) scale(2.4);opacity:0;pointer-events:none;font:800 clamp(28px,6vw,96px)/1 Unbounded,Rubik;color:#111;background:#ffc94a;padding:.18em .45em;border-radius:.12em;box-shadow:0 0 30px rgba(255,201,74,.3),0 10px 0 rgba(0,0,0,.35);letter-spacing:-.01em;white-space:nowrap}
#cine .stamp.red{background:#ff3d7f;color:#fff;box-shadow:0 0 30px rgba(255,61,127,.3),0 10px 0 rgba(0,0,0,.35)}#cine .stamp.blue{background:#4cc3ff;box-shadow:0 0 30px rgba(76,195,255,.3),0 10px 0 rgba(0,0,0,.35)}
#cine .stamp.on{animation:stamp 1.5s cubic-bezier(.2,1.3,.3,1) forwards}
@keyframes stamp{0%{opacity:0;transform:translate(-50%,-50%) rotate(-12deg) scale(2.6);filter:blur(8px)}14%{opacity:1;transform:translate(-50%,-50%) rotate(-6deg) scale(1);filter:none}22%{transform:translate(-50%,-50%) rotate(-5deg) scale(1.06)}72%{opacity:1;transform:translate(-50%,-50%) rotate(-6deg) scale(1)}100%{opacity:0;transform:translate(-50%,-160%) rotate(-10deg) scale(.7)}}
#cine .hookbig{position:absolute;inset:0;z-index:5;display:flex;flex-wrap:wrap;align-content:center;justify-content:center;gap:.1em .3em;padding:0 8vw;text-align:center;pointer-events:none;font:800 clamp(28px,5.4vw,84px)/1.08 Unbounded,Rubik;color:#fff;text-shadow:0 0 30px rgba(0,0,0,.9),0 4px 0 rgba(0,0,0,.5);opacity:0}
#cine .hookbig.on{opacity:1}#cine .hookbig span{display:inline-block;opacity:0;transform:scale(1.8);filter:blur(10px)}#cine .hookbig.on span{animation:hw .4s cubic-bezier(.2,1.4,.3,1) forwards}
@keyframes hw{to{opacity:1;transform:none;filter:none}}
#cine .sub s.key{font-size:1.18em;color:#ff7aa6}#cine .sub s.key.on{color:#ff3d7f}#cine .sub s.key.hot{color:#ffc94a;display:inline-block;animation:kp .35s cubic-bezier(.2,1.6,.3,1)}
@keyframes kp{0%{transform:scale(1.6)}100%{transform:scale(1)}}
#cine .glyph{position:absolute;left:3vw!important;top:24vh!important;padding:.6vh 1.2vw;background:#0a101c;border:2px solid #4cc3ff;border-radius:12px;z-index:5;pointer-events:none;font:800 clamp(28px,3.6vw,56px)/1 'Times New Roman',serif;font-style:italic;color:#fff;text-shadow:0 0 14px rgba(76,195,255,.6);animation:gl 1.5s cubic-bezier(.2,1.3,.3,1) forwards}
@keyframes gl{0%{opacity:0;transform:scale(2.2) rotate(-8deg);filter:blur(8px)}15%{opacity:1;transform:scale(1);filter:none}70%{opacity:1}100%{opacity:0;transform:translateY(-40px) scale(.85)}}
#cine .hookbig span{margin:0 .12em}
#cine{--px:'Press Start 2P',Rubik,monospace}
#cine .mode{position:absolute;left:3vw;top:8vh;z-index:6;pointer-events:none;font:400 clamp(9px,.85vw,13px)/1 var(--px);color:#4cc3ff;background:rgba(10,16,28,.85);border:2px solid #4cc3ff;padding:6px 9px;letter-spacing:.04em}
#cine .mode i{font-style:normal;color:#ff3d7f}
#cine .cap{left:50%!important;top:8vh!important;transform:translateX(-50%);text-align:center;max-width:min(760px,80vw)!important;background:rgba(10,16,28,.9);border:3px solid #eef3f6;box-shadow:0 0 0 3px #10161f,0 6px 0 rgba(0,0,0,.4);padding:10px 16px 12px}
#cine .cap:empty{display:none}#cine .cap .k{font:400 9px/1 var(--px);color:#ffc94a;letter-spacing:.06em}#cine .cap .bar{display:none}
#cine .cap .w{font:400 clamp(13px,1.6vw,24px)/1.35 var(--px)!important;text-transform:none;margin-top:8px;text-shadow:none!important;color:#fff}
#cine.hascard .cap{left:4vw!important;transform:none;max-width:42vw!important}
#cine .step{position:absolute;left:3vw;bottom:16vh;z-index:6;display:flex;align-items:center;gap:8px;pointer-events:none;opacity:0;transform:translateX(-20px)}
#cine .step.on{animation:fin .35s forwards}#cine .step b{font:400 clamp(16px,1.8vw,26px)/1 var(--px);color:#111;background:#ffc94a;padding:7px 8px;border:2px solid #111}
#cine .step span{font:400 clamp(9px,.9vw,13px)/1.3 var(--px);color:#fff;background:rgba(10,16,28,.88);border:2px solid #ffc94a;padding:8px 10px;max-width:30vw}
#cine .gauge{position:absolute;right:3vw;bottom:15vh;z-index:6;width:clamp(64px,6vw,96px);aspect-ratio:1;pointer-events:none;background:rgba(10,16,28,.85);border-radius:50%;border:2px solid #2c3a52}
#cine .gauge svg{position:absolute;inset:6%;width:88%;height:88%}#cine .gauge b{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:400 clamp(9px,.9vw,13px)/1 var(--px);color:#fff}
#cine .gauge small{position:absolute;left:0;right:0;bottom:-16px;text-align:center;font:400 7px/1 var(--px);color:#9fb3c2}
#cine.hascard .gauge,#cine.hascard .step{display:none}
#cine .sub{font-family:Rubik,system-ui,sans-serif;background:#0a101c;border-radius:10px;padding:6px 12px;width:auto!important;max-width:min(1000px,88vw)}#cine .sub:empty{display:none}
#cine .vomsg{position:absolute;top:6vh;left:50%;transform:translateX(-50%);z-index:9;background:rgba(6,14,19,.92);border:1px solid #25404d;border-radius:12px;padding:10px 14px;font-size:13px;display:none}
#cine .menu{position:absolute;right:2vw;bottom:56px;z-index:9;background:rgba(6,14,19,.96);border:1px solid #25404d;border-radius:14px;padding:12px;width:min(380px,90vw);display:none;font-size:13px;line-height:1.45}
#cine .menu.on{display:block}#cine .menu button{display:block;width:100%;margin:6px 0;text-align:left;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);color:#fff;border-radius:10px;padding:9px 11px;cursor:pointer;font:500 13px Rubik}
#cine .menu p{margin:6px 0;color:#9fb3c2}
@media (max-width:700px){#cine .panel{right:3vw;left:3vw;width:auto;top:auto;bottom:12vh;transform:none;animation:none}#cine .cap{top:9vh}#cine .fm.side{right:3vw;left:3vw;bottom:24vh;text-align:center}}
`;

function hostEl(){
  let st = document.getElementById('cine-css'); if (!st){ st = document.createElement('style'); st.id = 'cine-css'; st.textContent = CSS; document.head.appendChild(st); }
  const d = document.createElement('div'); d.id = 'cine';
  d.innerHTML = `<canvas class="cv"></canvas><div class="vig"></div><div class="grain"></div><div class="lb t"></div><div class="lb b"></div><div class="dip"></div><div class="flash"></div>
  <div class="ttl"></div><div class="cap"></div><div class="fm"></div><div class="recap"></div><div class="cardh"></div><div class="sub"></div><div class="stamp"></div><div class="hookbig"></div><div class="mode"></div><svg class="tlsvg"><line/><circle r="7"/></svg><div class="tlab"><small></small><b></b><p></p></div><div class="step"></div><div class="gauge"><svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="26" fill="none" stroke="#2c3a52" stroke-width="5"/><circle class="ga" cx="32" cy="32" r="26" fill="none" stroke="#ffc94a" stroke-width="5" stroke-dasharray="163.4" stroke-dashoffset="163.4" transform="rotate(-90 32 32)"/></svg><b>0%</b><small>ГЛАВА</small></div>
  <div class="top"><span class="tl"></span><span><button class="fs" title="Во весь экран">⛶</button> <button class="x" title="Закрыть (Esc)">✕</button></span></div>
  <div class="big"></div><div class="vomsg"></div>
  <div class="menu"></div><canvas class="ink"></canvas><div class="inkbar"><button data-c="#ffc94a" class="on"></button><button data-c="#ff5a4e"></button><button data-c="#4cc3ff"></button><button data-c="#ffffff"></button><button data-x="clr">🧽 Стереть</button><button data-x="off">✓ Готово</button></div><div class="fchip"></div><div class="nbk"></div><div class="faq"></div>
  <div class="ui"><button class="pp">❚❚</button><button class="pv" title="Назад (←)">⏮</button><button class="nx" title="Дальше (→)">⏭</button>
  <div class="pg"><i></i><b></b></div><span class="tm"></span><button class="nbb" title="Тетрадь: решить задачу из видео, писать формулы, калькулятор">✏️ Решать</button><button class="penb" title="Рисовать прямо на видео">🖊</button><button class="faqb" title="Частые вопросы по главе">❓ Вопросы</button><button class="snd" title="Звук: эффекты + музыка">🔊</button><button class="vo" title="Озвучка ElevenLabs">🎙 Голос</button></div>`;
  document.body.appendChild(d); return d;
}

export async function openFilm(id){
  const film = [...FILMS(), ...(window.FFILMS || []), ...(window.MEGA ? [window.MEGA] : [])].find(f => f.id === id); if (!film) return;
  closeFilm();
  const d = hostEl(), q = s => d.querySelector(s);
  const canvas = q('canvas.cv');
  let r; try { r = new THREE.WebGLRenderer({ canvas, antialias:true, powerPreference:'high-performance' }); } catch(e) { d.innerHTML = '<div style="padding:40px">3D недоступно в этом браузере.</div>'; return; }
  r.setPixelRatio(Math.min(2, Math.max(1.5, devicePixelRatio)));   // sharp on Retina, supersampled on 1x screens r.setClearColor(0x151c2b); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
  const rt = new THREE.WebGLRenderTarget(1, 1, { type:THREE.HalfFloatType, samples:4 });   // MSAA inside the post chain (antialias:true does not reach it)
  const composer = new EffectComposer(r, rt), rp = new RenderPass(new THREE.Scene(), new THREE.PerspectiveCamera());
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .3, .35, .9);
  const bokeh = new BokehPass(new THREE.Scene(), new THREE.PerspectiveCamera(), { focus:9, aperture:.0009, maxblur:.006 });
  const rgb = new ShaderPass({ uniforms:{ tDiffuse:{ value:null }, amount:{ value:0 } }, vertexShader:'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader:'uniform sampler2D tDiffuse; uniform float amount; varying vec2 vUv; void main(){ vec2 d = (vUv - .5) * amount; vec4 c = texture2D(tDiffuse, vUv); gl_FragColor = vec4(texture2D(tDiffuse, vUv + d).r, c.g, texture2D(tDiffuse, vUv - d).b, c.a); }' });
  composer.addPass(rp); composer.addPass(bloom);   // no depth-of-field blur: everything stays sharp composer.addPass(rgb); composer.addPass(new OutputPass());
  P = { film, d, q, r, composer, rp, bloom, bokeh, rgb, rgbA:0, punch:0, montage:[], line:-1, wf:{}, t:0, playing:false, wait:false, cur:-1, shot:null, shotT:0, shake:0, audio:null, voURL:null, total:0, raf:0, last:performance.now(), fired:{} };
  P.total = layout(film);
  q('.tl').textContent = `${film.world === 'E' ? 'ЭЛЕКТРИЧЕСТВО' : 'МАГНЕТИЗМ'} · ГЛАВА ${film.n}`;
  drawTicks();
  { const pick = film.beats.filter(b => b.shot && (b.shot[0] === 'task' || b.shot[0] === 'spec' || b.shot[0] === 'scene') && !b.play && !b.ask);
    const pri = b => (Array.isArray(b.cap) && b.cap[0] === 'EXAM TRAP' ? 0 : b.fPos === 'center' ? 1 : 2);
    const seen = new Set(); pick.sort((a, b) => pri(a) - pri(b)).forEach(b => { const k = JSON.stringify(b.shot); if (seen.has(k) || seen.size >= 4) return; seen.add(k); const sh = buildShot(b, film); sh.beat = b; P.montage.push(sh); }); }
  wireUI();
  // voice: vo/<id>.mp3 next to the site, else the one the user loaded before
  // 1) the site's own voice + word timings (exact sync)  2) a file the user loaded  3) a bare vo/<id>.mp3
  let url = null, vj = null, blob = null;
  try { const r = await fetch(`vo/${film.id}.json`); if (r.ok) vj = await r.json(); } catch(e) {}
  if (vj){ try { const h = await fetch(`vo/${film.id}.mp3`, { method:'HEAD' }); if (h.ok) url = `vo/${film.id}.mp3`; else vj = null; } catch(e) { vj = null; } }
  if (!url){ blob = await voGet(film.id); if (blob) url = URL.createObjectURL(blob);
    else { try { const h = await fetch(`vo/${film.id}.mp3`, { method:'HEAD' }); if (h.ok && (h.headers.get('content-type') || '').includes('audio')) url = `vo/${film.id}.mp3`; } catch(e) {} } }
  if (url) await setVO(url, !!blob, vj);
  P.cur = -1; seek(0); bigPlay(true);
  P.raf = requestAnimationFrame(frame);
}
export function closeFilm(){
  if (!P) return; whirr(false); cancelAnimationFrame(P.raf); try { P.audio && P.audio.pause(); } catch(e) {}
  if (P.voURL && P.voURL.startsWith('blob:')) URL.revokeObjectURL(P.voURL);
  if (AU.mus) AU.mus.gain.setTargetAtTime(0, AU.ctx.currentTime, .2); setTimeout(padStop, 600);
  try { P.montage.forEach(m => disposeScene(m.o.scene)); P.r.dispose(); P.r.forceContextLoss(); } catch(e) {}
  P.d.remove(); document.removeEventListener('keydown', onKey); P = null;
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
}

function setVO(url, stored, vj){
  return new Promise(res => { const a = new Audio(); a.preload = 'auto'; a.src = url; a.onloadedmetadata = () => { P.audio = a; P.voURL = url; P.total = layout(P.film, a.duration, vj || null); buildLines(P.synced && vj && vj.words, vj && vj.times); drawTicks(); P.q('.vo').textContent = '🎙 Голос ✓'; res(true); };
    a.onerror = () => { P.lines = null; res(false); }; a.onended = () => {}; });
}
/* subtitles from real word timings: lines of ≤11 words, broken at sentence ends */
const KEYW = /\d|ловушк|квадрат|ноль|нол[яюь]|максим|минимал|четыре|девять|двести|тысяч|перпендикул|наоборот|никогда|всегда|не зависит|резонанс|ЕДИНИЦ|НЕ\b|ТОЛЬКО|[А-ЯЁ]{4,}/;
const GLYPH = [[/^эпсилон/,'ε₀'],[/^лямбд/,'λ'],[/^сигм/,'σ'],[/^омег/,'ω'],[/^тау\b/,'τ'],[/^дельт/,'Δ'],[/^мю\b/,'μ₀'],[/^ро\b|^ро,/,'ρ'],[/^пи\b/,'π'],[/^фи\b/,'Φ'],[/^тет/,'θ'],[/^капп/,'κ'],
  [/^квадрат/,'x²'],[/^корен/,'√'],[/^синус/,'sin θ'],[/^косинус/,'cos θ'],[/^тангенс/,'tan φ'],[/^экспонент/,'e⁻ᵗᐟᵗ'],[/^вектор/,'→'],
  [/^ньютон/,'N'],[/^кулон/,'C'],[/^вольт/,'V'],[/^ампер/,'A'],[/^тесл/,'T'],[/^фарад/,'F'],[/^генри/,'H'],[/^ом\b|^ома\b|^ом[,.!]/,'Ω'],[/^вебер/,'Wb'],[/^джоул/,'J'],[/^ватт/,'W'],[/^герц/,'Hz'],
  [/^ноль\b|^ноль[,.!]|^нул/,'0'],[/^плюс/,'+'],[/^минус/,'−'],[/^перпендикул/,'⟂'],[/^параллельн/,'∥'],[/^бесконечн/,'∞']];
const NUMW = { 'два':'2','двух':'2','три':'3','трёх':'3','четыре':'4','пять':'5','шесть':'6','семь':'7','восемь':'8','девять':'9','десять':'10','сорок':'40','пятьдесят':'50','сто':'100','двести':'200','тысяча':'1000' };
function glyphFor(w, prev){ const t = w.toLowerCase().replace(/[«»"“”(),.!?…:;]/g, '');
  if (/^раз[а]?$/.test(t) && prev && NUMW[prev.toLowerCase().replace(/[^а-яё]/g, '')]) return '×' + NUMW[prev.toLowerCase().replace(/[^а-яё]/g, '')];
  for (const [re, g] of GLYPH) if (re.test(t)) return g; return null; }
function popGlyph(g){ const d = document.createElement('div'); d.className = 'glyph'; d.textContent = g; const card = P.d.classList.contains('hascard');
  d.style.left = (card ? 10 + Math.random() * 28 : 18 + Math.random() * 60) + '%'; d.style.top = (24 + Math.random() * 34) + '%'; P.d.appendChild(d); setTimeout(() => d.remove(), 1500); sfx('tick', .5); P.rgbA = Math.max(P.rgbA, .006); }
const LEVER = [[/^(сил[аеуы]|силой)/,'F'],[/^(расстоян|дальше|ближе|радиус)/,'r'],[/^заряд/,'q'],[/^пол(е|я|ю|ем)$/,'E'],[/^(магнитн|индукци)/,'B'],[/^ток/,'I'],[/^(напряжен|разност)/,'V'],[/^ёмкост|^емкост/,'C']];
function lever(lw){ const fm = P.q('.fm'); if (!fm || !P.fired.f || P.pendF) return; for (const [re, s] of LEVER) if (re.test(lw)){
  fm.querySelectorAll(`[style*="${SYMC[s]}"]`).forEach(e => { e.style.display = 'inline-block'; e.animate([{ transform:'scale(1)' }, { transform:'scale(1.45)', textShadow:`0 0 12px ${SYMC[s]}` }, { transform:'scale(1)' }], { duration:900, easing:'ease-in-out' }); }); return; } }
const FWORD = /^(равн|делит|делён|умнож|корен|формул|квадрат|произведен|сумм|отношен)/i, TRAPW = /^(ловушк|подвох|берегись)/i;
function onWord(j){ const b = P.film.beats[P.cur], w = P.words[j][0], lw = w.toLowerCase().replace(/[^а-яёa-z]/g, '');
  if (P.mont){ const hb = P.q('.hookbig'); if (!hb.classList.contains('on')) hb.className = 'hookbig on'; const sp = document.createElement('span'); sp.textContent = w; hb.appendChild(sp); if (hb.children.length > 7) hb.firstChild.remove(); if (/[.!?…]$/.test(w)) setTimeout(() => { if (P && P.mont) hb.innerHTML = ''; }, 380); }
  if (b.f && !P.fired.f && FWORD.test(lw)) fireFormula(b);
  if (P.stampTxt === '⚠ ЛОВУШКА' && !P.fired.st && TRAPW.test(lw)) fireStamp();
  lever(lw); P.shot?.o.word?.(lw, P.t);
  const g = glyphFor(w, j ? P.words[j - 1][0] : ''); if (g && P.t - (P.lastGlyph || 0) > .45){ P.lastGlyph = P.t; popGlyph(g); } }
const leaves = fm => [...fm.querySelectorAll('.katex-html span')].filter(e => !e.children.length && e.textContent.trim()).map(e => (e.style.display = 'inline-block', e));
function morphFormula(fm, cls, html){                  // 3Blue1Brown-style: same symbols fly to their new place, the rest fade out / grow in
  const old = leaves(fm).map(e => ({ t:e.textContent, r:e.getBoundingClientRect(), col:getComputedStyle(e).color, fs:getComputedStyle(e).fontSize, e }));
  fm.className = cls; fm.innerHTML = html; fm.style.opacity = 1; const used = new Set(), ease = 'cubic-bezier(.65,0,.25,1)';
  leaves(fm).forEach((e, k) => { const r = e.getBoundingClientRect(), m = old.find((o, j) => !used.has(j) && o.t === e.textContent && used.add(j));
    if (m) e.animate([{ transform:`translate(${m.r.left - r.left}px,${m.r.top - r.top}px)`, color:m.col }, { transform:'none' }], { duration:750, easing:ease, delay:k * 12 });
    else e.animate([{ opacity:0, transform:'scale(.2) translateY(30px)' }, { opacity:0, offset:.35 }, { opacity:1, transform:'none' }], { duration:800, easing:ease }); });
  old.forEach((o, j) => { if (used.has(j)) return; const d = document.createElement('div'); d.textContent = o.t;
    Object.assign(d.style, { position:'fixed', left:o.r.left + 'px', top:o.r.top + 'px', color:o.col, fontSize:o.fs, fontFamily:'KaTeX_Math, KaTeX_Main, serif', zIndex:6, pointerEvents:'none' });
    document.body.appendChild(d); d.animate([{ opacity:1 }, { opacity:0, transform:'translateY(-50px) scale(.4) rotate(-20deg)', filter:'blur(3px)' }], { duration:600, easing:'ease-in', fill:'forwards' }).onfinish = () => d.remove(); });
}
function formulaChip(){ const ch = P.q('.fchip'); if (P.film.formula){ ch.classList.remove('on'); return; } const F = (window.FORMULAS || []).find(x => x.ch === P.film.id); if (!F) return;
  ch.innerHTML = `<small>📚 ЭТО НА ЭКЗАМЕНЕ</small>${F.tasks.slice(0, 3).map(x => `<button data-task="${x.id}">✏️ ${esc(x.t.src || 'задача')}</button>`).join('')}<button class="how">▶ Откуда формула ${esc(F.name.toLowerCase())}</button>`;
  ch.classList.add('on'); ch.querySelectorAll('[data-task]').forEach(b => b.onclick = () => { notebook(true); drawNotebook(b.dataset.task); }); ch.querySelector('.how').onclick = () => openFilm('f' + F.ch); }
function fireFormula(b){ formulaChip(); if (P.pendF){ const [c, h] = P.pendF; P.pendF = null; P.fired.f = 1; morphFormula(P.q('.fm'), c, h); if (P.playing) sfx('whoosh', .5); return; }
  P.fired.f = 1; const fm = P.q('.fm'); fm.style.opacity = ''; fm.classList.remove('slam'); void fm.offsetWidth; fm.classList.add('slam'); if (P.playing){ sfx(b.fSfx || 'boom', .8); P.shake = .18; P.rgbA = .01; } }
function fireStamp(){ P.fired.st = 1; const st = P.q('.stamp'); st.textContent = P.stampTxt; st.className = 'stamp ' + P.stampCls; void st.offsetWidth; st.className = 'stamp on ' + P.stampCls; if (P.playing){ sfx('boom', .9); sfx('hit'); P.shake = .3; P.rgbA = .016; } }
function buildLines(words, paraT){ P.lines = null; P.line = -1; if (!words || !words.length) return; const L = []; let cur = []; const starts = (paraT || []).map(t => t[0]).slice(1); let pi = 0;
  words.forEach((w, i) => { while (pi < starts.length && w[1] >= starts[pi] - .05){ pi++; if (cur.length){ L.push(cur); cur = []; } } cur.push(i); const end = /[.!?…]$/.test(w[0]); if ((end && cur.length >= 4) || cur.length >= 11 || (/[,:—]$/.test(w[0]) && cur.length >= 8)){ L.push(cur); cur = []; } });
  if (cur.length) L.push(cur); P.words = words; P.lines = L.map(ix => ({ ix, t0:words[ix[0]][1], t1:words[ix[ix.length - 1]][2] })); }
function drawTicks(){ const pg = P.q('.pg'); pg.querySelectorAll('u').forEach(u => u.remove()); P.film.beats.forEach(b => { if (b.t === 'title' && !b._i) return; const u = document.createElement('u'); if (b.ask || b.play) u.className = 'q'; u.style.left = (b._t0 / P.total * 100) + '%'; pg.appendChild(u); }); }

function wireUI(){
  const q = P.q;
  q('.x').onclick = closeFilm;
  q('.fs').onclick = () => document.fullscreenElement ? document.exitFullscreen() : P.d.requestFullscreen().catch(() => {});
  q('.pp').onclick = () => toggle();
  q('.pv').onclick = () => jump(-1); q('.nx').onclick = () => jump(1);
  q('.snd').onclick = () => { AU.on = !AU.on; q('.snd').classList.toggle('off', !AU.on); q('.snd').textContent = AU.on ? '🔊' : '🔇'; if (AU.mus) AU.mus.gain.setTargetAtTime(AU.on && P.playing ? musLevel() : 0, AU.ctx.currentTime, .2); };
  q('.pg').onclick = e => { const rc = q('.pg').getBoundingClientRect(); seek(clamp((e.clientX - rc.left) / rc.width) * P.total); };
  q('.vo').onclick = () => voMenu();
  q('.nbb').onclick = () => notebook(); q('.penb').onclick = () => ink(!P.d.classList.contains('inking')); q('.faqb').onclick = () => faq();
  P.d.querySelector('canvas.cv').onclick = () => { if (!P.wait) toggle(); };
  document.addEventListener('keydown', onKey);
}
function onKey(e){ if (!P) return; if (e.target.closest && e.target.closest('input,textarea')) return;
  if (e.key === 'Escape'){ closeFilm(); } else if (e.key === ' '){ e.preventDefault(); if (!P.wait) toggle(); } else if (e.key === 'ArrowRight') jump(1); else if (e.key === 'ArrowLeft') jump(-1); else if (e.key === 'f') P.q('.fs').click(); }
function musLevel(){ return P.audio ? .22 : .34; }

function voMenu(){
  const m = P.q('.menu'); if (m.classList.contains('on')){ m.classList.remove('on'); return; }
  const f = P.film;
  m.innerHTML = `<b>🎙 Озвучка через ElevenLabs</b>
  <p>1) Скопируй текст ниже → вставь в ElevenLabs (Text to Speech) → скачай MP3.<br>2) Нажми «Загрузить MP3» — ролик сам подстроится под твой голос (паузы &lt;break&gt; уже стоят между кадрами). Файл сохранится в браузере.</p>
  <button data-a="copy">📋 Скопировать текст для озвучки (${f.beats.filter(b => b.vo).length} фраз)</button>
  <button data-a="load">📂 Загрузить MP3 для этой темы</button>
  ${P.audio ? '<button data-a="del">🗑 Убрать голос (вернуть субтитры по таймеру)</button>' : ''}
  <p>Без голоса ролик идёт по субтитрам с нормальной скоростью чтения.</p><input type="file" accept="audio/*" hidden>`;
  m.classList.add('on');
  const inp = m.querySelector('input');
  m.onclick = async e => { const a = e.target.closest('button')?.dataset.a; if (!a) return;
    if (a === 'copy'){ try { await navigator.clipboard.writeText(voScript(f)); msg('Текст скопирован — вставляй в ElevenLabs'); } catch(er) { const w = window.open('', '_blank'); if (w){ w.document.body.innerText = voScript(f); } } }
    if (a === 'load') inp.click();
    if (a === 'del'){ await voDel(f.id); if (P.audio){ P.audio.pause(); P.audio = null; } P.total = layout(f); drawTicks(); P.q('.vo').textContent = '🎙 Голос'; m.classList.remove('on'); seek(0); } };
  inp.onchange = async () => { const file = inp.files[0]; if (!file) return; await voPut(f.id, file); const ok = await setVO(URL.createObjectURL(file), true); m.classList.remove('on'); msg(ok ? 'Голос загружен — ролик синхронизирован' : 'Не удалось прочитать файл'); seek(0); };
}
function msg(s){ const v = P.q('.vomsg'); v.textContent = s; v.style.display = 'block'; clearTimeout(v._t); v._t = setTimeout(() => v.style.display = 'none', 2600); }

function bigPlay(show){ const b = P.q('.big'); b.innerHTML = show ? '<button>▶</button>' : ''; if (show) b.querySelector('button').onclick = () => play(); }
function voiceFX(a){ if (!a || a._fx) return; a._fx = 1; try { const u = new URL(a.src, location.href); if (u.protocol !== 'blob:' && u.origin !== location.origin) return;
  const C = AU.ctx, src = C.createMediaElementSource(a), hp = C.createBiquadFilter(), pk = C.createBiquadFilter(), cp = C.createDynamicsCompressor(), dry = C.createGain(), wet = C.createGain(), cv = C.createConvolver();
  hp.type = 'highpass'; hp.frequency.value = 80; pk.type = 'peaking'; pk.frequency.value = 3500; pk.Q.value = .9; pk.gain.value = 3;
  cp.threshold.value = -20; cp.ratio.value = 3; cp.attack.value = .005; cp.release.value = .15; dry.gain.value = 1.08; wet.gain.value = .05;
  const L = C.sampleRate * .45 | 0, ir = C.createBuffer(2, L, C.sampleRate); for (let ch = 0; ch < 2; ch++){ const d = ir.getChannelData(ch); for (let k = 0; k < L; k++) d[k] = (Math.random() * 2 - 1) * Math.pow(1 - k / L, 3); } cv.buffer = ir;
  src.connect(hp); hp.connect(pk); pk.connect(cp); cp.connect(dry); cp.connect(cv); cv.connect(wet); dry.connect(C.destination); wet.connect(C.destination); } catch(e) {} }
function play(){
  if (!P || P.wait) return; P.d.classList.remove('nbon', 'faqon', 'inking'); au(); if (AU.ctx.state === 'suspended') AU.ctx.resume(); padStart(); loadSamples(); voiceFX(P.audio);
  AU.mus.gain.setTargetAtTime(AU.on ? musLevel() : 0, AU.ctx.currentTime, .4);
  P.playing = true; P.d.classList.remove('paused'); P.d.classList.add('open'); P.q('.pp').textContent = '❚❚'; bigPlay(false);
  P.q('.menu').classList.remove('on');
}
function pause(){ if (!P) return; whirr(false); P.playing = false; P.d.classList.add('paused'); P.q('.pp').textContent = '▶'; if (P.audio) P.audio.pause(); if (AU.mus) AU.mus.gain.setTargetAtTime(AU.on ? musLevel()*.45 : 0, AU.ctx.currentTime, .4); }
function toggle(){ P.playing ? pause() : play(); }

/* ======================= notebook: solve the task from the video, write formulas, calculator ======================= */
function taskById(id){ const [lv, n] = String(id).split(':'); const L = (window.LEVELS || []).find(l => l.id === lv); return L && L.tasks[+n] ? { L, t:L.tasks[+n], id } : null; }
function curTaskId(){ const bs = P.film.beats; for (let d = 0; d < bs.length; d++) for (const j of [P.cur - d, P.cur + d]){ const b = bs[j]; if (b && b.shot && b.shot[0] === 'task') return b.shot[1]; } return P.film.id + ':0'; }
function numIn(str){ let s = String(str).trim().replace(/\s/g, '').replace(/−/g, '-').replace(/,/g, '.'); s = s.replace(/[×x*·]10\^?\(?([-+]?\d+)\)?/i, 'e$1').replace(/^10\^?([-+]?\d+)$/, '1e$1'); const v = parseFloat(s); return isFinite(v) ? v : NaN; }
function checkPart(part, raw){ const x = numIn(raw); if (isNaN(x)) return [0, 'Введи число (1.6e-19 или 1.6×10^-19)']; if (part.abs || part.a === 0) return Math.abs(x) < 1e-9 ? [1, 'Верно!'] : [0, 'Подумай: может, тут ноль?'];
  const rel = Math.abs(x - part.a) / Math.abs(part.a), tol = part.tol || .02; if (rel <= tol || Math.abs(Math.abs(x) - Math.abs(part.a)) / Math.abs(part.a) <= tol) return [1, 'Верно! 🎉'];
  const r = Math.log10(Math.abs(x / part.a)); if (Math.abs(r - Math.round(r)) < .02 && Math.round(r)) return [0, `Цифры верные, ошибка в 10^${Math.round(r)} — проверь приставки и степени`]; return [0, rel < .15 ? 'Очень близко — проверь округление' : 'Пока не то. Открой подсказку'];  }
const GREEK = { eps0:'\\varepsilon_0', epsilon0:'\\varepsilon_0', mu0:'\\mu_0', epsilon:'\\varepsilon', eps:'\\varepsilon', Delta:'\\Delta', lambda:'\\lambda', sigma:'\\sigma', rho:'\\rho', theta:'\\theta', omega:'\\omega', tau:'\\tau', Phi:'\\Phi', phi:'\\phi', kappa:'\\kappa', alpha:'\\alpha', mu:'\\mu', pi:'\\pi' };
function toTex(line){ let s = line.replace(/\b(eps0|epsilon0|mu0|epsilon|eps|Delta|lambda|sigma|rho|theta|omega|tau|Phi|phi|kappa|alpha|mu|pi)\b/g, m => GREEK[m] + ' ');
  for (let k = 0; k < 4; k++) s = s.replace(/sqrt\(([^()]*)\)/g, '\\sqrt{$1}');
  s = s.replace(/\(([^()]*)\)\s*\/\s*\(([^()]*)\)/g, '\\frac{$1}{$2}').replace(/([\w.\\{}^]+)\s*\/\s*([\w.\\{}^]+)/g, '\\frac{$1}{$2}');
  s = s.replace(/\^\(([^()]*)\)/g, '^{$1}').replace(/_\(([^()]*)\)/g, '_{$1}').replace(/\^(-?[\w.]+)/g, '^{$1}').replace(/_(\w+)/g, '_{$1}').replace(/\*/g, '\\cdot ').replace(/(\d)\s*[x×]\s*10/g, '$1\\times 10');
  return s; }
function calc(line){ let e = (line.includes('=') ? line.split('=').pop() : line).trim(); if (!e || !/\d/.test(e)) return null;
  e = e.replace(/(\d(?:\.\d+)?)\s*[x×*·]\s*10\s*\^\s*\(?\s*([-+]?\d+)\s*\)?/g, '($1e$2)').replace(/−/g, '-').replace(/,/g, '.').replace(/\^/g, '**').replace(/×|·/g, '*')
    .replace(/\bsqrt\b/g, 'S').replace(/\bpi\b|π/g, 'P').replace(/\beps0\b|ε0|ε₀/g, '(8.854e-12)').replace(/\bmu0\b|μ0|μ₀/g, '(1.2566e-6)').replace(/\bk\b/g, '(8.99e9)').replace(/\bsin\b/g, 'N').replace(/\bcos\b/g, 'C').replace(/\btan\b/g, 'T');
  if (!/^[0-9eE+\-*/().\sSPNCT]*$/.test(e)) return null;
  try { const v = Function('S', 'P', 'N', 'C', 'T', '"use strict";return (' + e + ')')(Math.sqrt, Math.PI, d => Math.sin(d * Math.PI / 180), d => Math.cos(d * Math.PI / 180), d => Math.tan(d * Math.PI / 180)); if (typeof v !== 'number' || !isFinite(v)) return null;
    if (v !== 0 && (Math.abs(v) >= 1e4 || Math.abs(v) < 1e-3)){ const [m, x] = v.toExponential(3).split('e'); return `${(+m).toString()} × 10^${+x}`; } return String(+v.toPrecision(5)); } catch(err) { return null; } }
function notebook(open){ const d = P.d, on = open ?? !d.classList.contains('nbon'); d.classList.remove('faqon'); d.classList.toggle('nbon', on); if (!on) return; pause(); drawNotebook(curTaskId()); }
function drawNotebook(id){ const nb = P.q('.nbk'), T = taskById(id), L = (window.LEVELS || []).find(l => l.id === String(id).split(':')[0]) || {}, key = 'p2-nb-' + P.film.id;
  nb.innerHTML = `<button class="xx">✕</button><h4>ЗАДАЧА ИЗ ВИДЕО</h4>
    <select class="tsel">${(L.tasks || []).map((t, i) => `<option value="${L.id}:${i}" ${`${L.id}:${i}` === id ? 'selected' : ''}>${i + 1}. ${esc(t.t.slice(0, 60))}${t.exam ? ' ★' : ''}</option>`).join('')}</select>
    ${T ? `<div class="tk" style="margin-top:8px">${esc(T.t.t)}${T.t.src ? `<br><small>источник: ${esc(T.t.src)}</small>` : ''}
      ${T.t.parts.map((p, j) => `<div class="row"><b>${esc(p.q)}</b><input data-j="${j}" placeholder="ответ${p.u ? ', ' + esc(p.u) : ''}"><button class="go" data-j="${j}">✓</button></div><div class="res" data-r="${j}"></div>`).join('')}
      <div class="row"><button class="hb">💡 Подсказка</button><button class="sb">📖 Решение</button></div><div class="hs"></div></div>` : '<small>В этой главе нет задач.</small>'}
    <h4>ЧЕРНОВИК · ФОРМУЛЫ И КАЛЬКУЛЯТОР</h4>
    <textarea class="draft" placeholder="Пиши как в тетради, каждая строка — формула:
F = k*q1*q2/r^2
F = 8.99e9 * 2e-6 * 3e-6 / 0.5^2
v = sqrt(2*1.6e-19*100/9.11e-31)
C = eps0*A/d"></textarea>
    <small>^ степень, _ индекс, sqrt( ), eps0, mu0, pi, k, sin(30) в градусах. Если в строке числа — справа появится ответ.</small><div class="pv"></div>`;
  const ta = nb.querySelector('.draft'), pv = nb.querySelector('.pv'); ta.value = localStorage.getItem(key) || '';
  const render = () => { localStorage.setItem(key, ta.value); pv.innerHTML = ta.value.split('\n').filter(l => l.trim()).map(l => { const v = calc(l); return `<div>${tex(toTex(l))}${v ? `<span class="val">= ${esc(v)}</span>` : ''}</div>`; }).join('') || '<small>здесь появятся красивые формулы</small>'; };
  ta.oninput = render; render();
  nb.querySelector('.xx').onclick = () => notebook(false); nb.querySelector('.tsel').onchange = e => drawNotebook(e.target.value);
  if (!T) return; let hn = 0; const hs = nb.querySelector('.hs');
  nb.querySelectorAll('button.go').forEach(b => b.onclick = () => { const j = +b.dataset.j, [ok, m] = checkPart(T.t.parts[j], nb.querySelector(`input[data-j="${j}"]`).value), r = nb.querySelector(`[data-r="${j}"]`); r.className = 'res ' + (ok ? 'ok' : 'no'); r.textContent = m; sfx(ok ? 'ding' : 'tick', .7); });
  nb.querySelectorAll('input[data-j]').forEach(i => i.onkeydown = e => { if (e.key === 'Enter') nb.querySelector(`button.go[data-j="${i.dataset.j}"]`).click(); });
  nb.querySelector('.hb').onclick = () => { const h = T.t.hints || []; if (hn < h.length){ hs.insertAdjacentHTML('beforeend', `<div class="hint">💡 ${esc(h[hn++])}</div>`); } };
  nb.querySelector('.sb').onclick = () => { if (!hs.querySelector('.sol')) hs.insertAdjacentHTML('beforeend', `<div class="sol">📖 ${esc(T.t.sol || T.t.parts.map(p => p.q + ' = ' + p.a + ' ' + (p.u || '')).join('; '))}</div>`); };
}
/* drawing on top of the video */
function ink(on){ const d = P.d, c = P.q('.ink'); d.classList.toggle('inking', on); if (!on) return; pause(); const r = c.getBoundingClientRect(), k = devicePixelRatio || 1;
  if (c.width !== Math.round(r.width * k)){ c.width = r.width * k; c.height = r.height * k; } const g = c.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0); g.lineCap = g.lineJoin = 'round'; g.lineWidth = 4;
  let col = P.inkCol || '#ffc94a', down = false; g.strokeStyle = col;
  P.q('.inkbar').querySelectorAll('button[data-c]').forEach(b => { b.style.setProperty('--c', b.dataset.c); b.onclick = () => { P.q('.inkbar .on')?.classList.remove('on'); b.classList.add('on'); P.inkCol = col = b.dataset.c; g.strokeStyle = col; }; });
  P.q('.inkbar [data-x="clr"]').onclick = () => g.clearRect(0, 0, c.width, c.height); P.q('.inkbar [data-x="off"]').onclick = () => ink(false);
  c.onpointerdown = e => { down = true; c.setPointerCapture(e.pointerId); g.beginPath(); g.moveTo(e.offsetX, e.offsetY); };
  c.onpointermove = e => { if (!down) return; g.lineTo(e.offsetX, e.offsetY); g.stroke(); }; c.onpointerup = () => down = false; }
/* frequently asked questions under the video */
function faq(open){ const d = P.d, on = open ?? !d.classList.contains('faqon'); d.classList.remove('nbon'); d.classList.toggle('faqon', on); if (!on) return; pause();
  const L = (window.FAQ || {})[P.film.id] || []; P.q('.faq').innerHTML = `<h4>❓ ЧАСТЫЕ ВОПРОСЫ · ГЛАВА ${P.film.n}</h4>${L.map(([qq, a]) => `<details><summary>${esc(qq)}</summary><p>${esc(a)}</p></details>`).join('')}<div style="margin-top:10px"><button class="faqx" style="background:#1b2536;color:#fff;border:1px solid #2c3a52;border-radius:8px;padding:7px 12px;cursor:pointer">✕ Закрыть</button></div>`;
  P.q('.faqx').onclick = () => faq(false); }
function jump(dir){ const bs = P.film.beats; let i = P.cur + dir; if (dir < 0 && P.t - bs[P.cur]._t0 > 1.5) i = P.cur; i = clamp(i, 0, bs.length - 1); seek(bs[i]._t0 + .01); }
function seek(t){ P.t = clamp(t, 0, P.total - .01); P.wait = false; P.d.classList.remove('wait'); P.q('.panel')?.remove(); if (P.audio) P.audio.pause(); P.cur = -1; P.fired = {}; P.wf = {}; P.line = -1; }

function beatAt(t){ const bs = P.film.beats; for (let i = bs.length - 1; i >= 0; i--) if (t >= bs[i]._t0) return i; return 0; }

function enterBeat(i){ if (P) P.prevFOn = !!(P.fired && P.fired.f) && P.cur >= 0 && P.cur === i - 1;
  const film = P.film, b = film.beats[i], prev = film.beats[P.cur], q = P.q;
  P.cur = i; P.fired = {}; P.q('.fchip')?.classList.remove('on');
  const key = JSON.stringify(b.shot || ['title']);
  if (!P.shot || P.shot.key !== key){
    if (P.shot && P.shot.o.scene) disposeScene(P.shot.o.scene); whirr(false);
    P.shot = buildShot(b, film); P.shotT = 0; resize(true);
    if (prev && P.playing){ P.rgbA = .009; softFlash(); sfx('whoosh');  }
  } else if (P.playing && prev) sfx('whoosh', .45);
  if (b.shot && b.shot[0] === 'scene' && b.shot[2]) Object.assign(P.shot.p, b.shot[2]);
  P.shot.sweep = b.shot && b.shot[3] || null;
  if (AU.pad) padChord(b.chord ?? Math.floor(i / 2));
  // title
  const ttl = q('.ttl');
  { const core = film.beats.filter(x => !x.t && !x.card && !x.recap && !(x.ask && x._i > film.beats.findIndex(y => y.ch === 'НА ЭКЗАМЕНЕ'))), ci = core.indexOf(b);
    q('.tl').textContent = `${film.world === 'E' ? 'ЭЛЕКТРИЧЕСТВО' : 'МАГНЕТИЗМ'} · ГЛАВА ${film.n}` + (ci >= 0 ? ` · ИДЕЯ ${ci + 1}/${core.length}` : b.card || b.ch ? ' · НА ЭКЗАМЕНЕ' : '');
    const trapM = Array.isArray(b.cap) && b.cap[0] === 'EXAM TRAP';
    q('.mode').innerHTML = b.t === 'title' ? '▶ ГЛАВА ' + film.n : trapM ? '<i class="r">⚠ ЛОВУШКА</i>' : b.ask ? '? ПРОВЕРКА' : b.play ? '◆ ТВОЙ ХОД' : b.card ? '★ БИЛЕТ' : b.recap ? '✓ ИТОГ' : b.shot && b.shot[0] === 'tear' ? '🔧 РАЗБОРКА' : '◉ РАЗБОР';
    const stepTxt = ci >= 0 ? (Array.isArray(b.cap) ? b.cap[1] : b.cap) || (b.play ? 'ПОКРУТИ' : b.ask ? 'ВОПРОС' : '') : '';
    const st = q('.step'); if (stepTxt){ st.innerHTML = `<b>${ci + 1}</b><span>${esc(stepTxt)}</span>`; st.className = 'step'; void st.offsetWidth; st.className = 'step on'; } else st.className = 'step'; }
  const trap = Array.isArray(b.cap) && b.cap[0] === 'EXAM TRAP';
  P.stampTxt = trap ? '⚠ ЛОВУШКА' : b.ch === 'НА ЭКЗАМЕНЕ' ? 'ЭТО БУДЕТ В БИЛЕТЕ' : b.play ? 'ТВОЯ ОЧЕРЕДЬ' : b.ask ? 'ПРОВЕРЬ СЕБЯ' : b.recap ? 'ЗАПОМНИ' : b.fPos === 'center' && !(b.shot && b.shot[0] === 'tear') ? 'ГЛАВНАЯ ФОРМУЛА' : (b.card && /^ЗАДАЧА/.test(b.card.k) && !/^ЗАДАЧА/.test(prev?.card?.k || '')) ? 'ЗАДАЧА ИЗ БИЛЕТА' : '';
  P.stampCls = trap ? 'red' : b.ask || b.play ? 'blue' : '';
  q('.stamp').className = 'stamp'; q('.hookbig').className = 'hookbig';
  P.energy = trap || b.fPos === 'center' || b.ch ? 2 : 1;
  if (b.t === 'title'){ const words = b.ru.split(' ');
    ttl.innerHTML = `<div class="ch">${esc(b.ch || 'ГЛАВА ' + film.n)}</div><h1>${words.map((w, k) => `<span style="animation-delay:${.35 + k*.09}s">${esc(w)}</span>`).join(' ')}</h1><div class="en">${esc(b.en || '')}</div>${b.hook ? `<div class="hook">${esc(b.hook)}</div>` : ''}`;
    ttl.classList.remove('on'); P.titleShown = false;
    if (i === 0 && P.montage.length && b.hook && P.lines && P.audio){ q('.hookbig').innerHTML = ''; }
    else if (i === 0 && P.montage.length && b.hook){ const hb = q('.hookbig'); hb.innerHTML = b.hook.split(' ').map((w, k) => `<span style="animation-delay:${.15 + k * .12}s">${esc(w)}</span>`).join(' '); void hb.offsetWidth; hb.className = 'hookbig on'; }
    else { void ttl.offsetWidth; ttl.classList.add('on'); P.titleShown = true; if (P.playing){ sfx('riser', 1.1); setTimeout(() => { sfx('boom'); P && (P.shake = .25, P.rgbA = .012); }, 1100); } }
  } else ttl.classList.remove('on');
  // caption
  const cap = q('.cap');
  if (b.cap){ const [kk, w] = Array.isArray(b.cap) ? b.cap : ['ON THE EXAM', b.cap];
    cap.innerHTML = `<div class="k">${esc(kk)}</div><div class="w">${[...w].map((c, k) => `<i style="animation-delay:${k*.025}s">${c === ' ' ? '&nbsp;' : esc(c)}</i>`).join('')}</div><div class="bar"></div>`;
    if (P.playing) setTimeout(() => sfx('tick', .7), 80); } else cap.innerHTML = '';
  // formula (slams in at b.fAt of the beat)
  const fm = q('.fm'); fm.className = 'fm' + (b.fPos === 'center' ? '' : ' side'); const nc = 'fm' + (b.fPos === 'center' || !b.f ? '' : ' side'), nh = b.f ? texC(b.f, true) : '';
  if (b.f && P.prevFOn && fm.innerHTML){ P.pendF = [nc, nh]; } else { P.pendF = null; fm.className = nc; fm.innerHTML = nh; fm.style.opacity = 0; }   // morph: keep the old formula until the new one is said
  // recap
  const rc = q('.recap'); rc.innerHTML = b.recap ? b.recap.map(([f, s]) => `<div>${texC(f)}${s ? `<small>${esc(s)}</small>` : ''}</div>`).join('') : '';
  // info card (theory plan / exam problem steps)
  const ch = q('.cardh'); ch.innerHTML = b.card ? `<div class="card"><div class="k">${esc(b.card.k)}</div><h4>${esc(b.card.h)}</h4><ul>${b.card.items.map(x => `<li>${esc(x)}</li>`).join('')}</ul>${b.card.foot ? `<div class="ft">${esc(b.card.foot)}</div>` : ''}</div>` : '';
  P.d.classList.toggle('hascard', !!b.card);
  // subtitles
  const sub = q('.sub'); if (P.lines && P.audio){ P.subN = 0; } else { const ws = (b._sub || b.vo || '').split(/\s+/).filter(Boolean); sub.innerHTML = b.t === 'title' ? '' : ws.map(w => `<s>${esc(w)}</s>`).join(' '); P.subN = ws.length; }
  P.q('.panel')?.remove();
}

function showPanel(b){
  const q = P.q; pause(); P.wait = true; P.d.classList.add('wait'); const pn = document.createElement('div'); pn.className = 'panel';
  if (b.ask){ const a = b.ask; sfx('riser', .6, .6);
    pn.innerHTML = `<div class="k">⚡ ПРОВЕРЬ СЕБЯ</div><h3>${esc(a.q)}</h3>${a.en ? `<div class="en">${esc(a.en)}</div>` : ''}${a.o.map((o, k) => `<button class="op" data-k="${k}">${String.fromCharCode(65 + k)}) ${esc(o)}</button>`).join('')}<div class="why"></div>`;
    pn.onclick = e => { const o = e.target.closest('.op'); if (!o || pn.dataset.done) return; pn.dataset.done = 1; const k = +o.dataset.k, ok = k === a.a;
      o.classList.add(ok ? 'ok' : 'bad'); pn.querySelectorAll('.op')[a.a].classList.add('ok'); sfx(ok ? 'ding' : 'buzz'); if (ok) { P.shake = .12; }
      pn.querySelector('.why').innerHTML = `<b>${ok ? '✓ Верно!' : '✗ Не то.'}</b> ${esc(a.why || '')}<button class="go">Дальше ▶</button>`; tex(pn);
      pn.querySelector('.go').onclick = () => resume(); };
  } else if (b.play){ const ctl = P.shot.controls || [];
    pn.innerHTML = `<div class="k">🕹 ПОКРУТИ САМ</div><h3>${esc(b.play)}</h3>${ctl.map(c => `<label>${esc(c.label)}: <b data-o="${c.id}">${P.shot.p[c.id]}</b></label><input type="range" data-s="${c.id}" min="${c.min}" max="${c.max}" step="${c.step}" value="${P.shot.p[c.id]}">`).join('')}<div class="ro"></div><button class="go">Понял, дальше ▶</button>`;
    pn.querySelectorAll('input').forEach(inp => inp.oninput = () => { P.shot.p[inp.dataset.s] = +inp.value; pn.querySelector(`[data-o="${inp.dataset.s}"]`).textContent = inp.value; sfx('tick', .4); });
    pn.querySelector('.go').onclick = () => resume();
  }
  P.d.appendChild(pn);
}
function resume(){ P.wait = false; P.d.classList.remove('wait'); P.q('.panel')?.remove(); const b = P.film.beats[P.cur]; P.t = b._t0 + b._d + .001; if (P.t >= P.total - .02) return end(); play(); }
function end(){ pause(); const q = P.q; q('.sub').innerHTML = ''; bigPlay(false);
  const b = q('.big'); b.innerHTML = `<div style="text-align:center;pointer-events:auto"><div style="font:800 clamp(26px,4vw,54px) Rubik;margin-bottom:18px">Глава ${P.film.n} пройдена ✓</div><button class="again" style="width:auto;height:auto;border-radius:14px;padding:12px 22px;font:700 16px Rubik">↺ Ещё раз</button> <button class="close" style="width:auto;height:auto;border-radius:14px;padding:12px 22px;font:700 16px Rubik">К задачам →</button>${nextBtn()}</div>`;
  b.querySelector('.again').onclick = () => { b.innerHTML = ''; seek(0); play(); }; b.querySelector('.close').onclick = () => { const id = P.film.id; closeFilm(); window.dispatchEvent(new CustomEvent('cine-done', { detail:id })); };
  const nb = b.querySelector('.next'); if (nb) nb.onclick = () => openFilm(nb.dataset.id).then(() => play());
  sfx('ding'); }
function nextBtn(){ if (P.film.mega) return ''; if (P.film.formula) return ` <button class="next" data-id="${P.film.ch}" style="width:auto;height:auto;border-radius:14px;padding:12px 22px;font:700 16px Rubik">◀ К фильму главы</button>`; const fs = FILMS(), i = fs.indexOf(P.film), n = fs[i + 1]; return n ? ` <button class="next" data-id="${n.id}" style="width:auto;height:auto;border-radius:14px;padding:12px 22px;font:700 16px Rubik">Следующая глава ▶</button>` : ''; }

function tearSfx(e){ if (e === 'clank') sfx('clank', .55); else if (e === 'click') sfx('click', .5); else if (e === 'focus'){ sfx('zoom', .35); P.rgbA = Math.max(P.rgbA, .005); } else if (e === 'runOn') whirr(true); else if (e === 'runOff') whirr(false); }
function whirr(on){ if (P.whirr){ const w = P.whirr; P.whirr = null; try { w.g.gain.setTargetAtTime(0, AU.ctx.currentTime, .25); setTimeout(() => { try { w.s.stop(); } catch(e) {} }, 900); } catch(e) {} }
  if (on && AU.on && AU.ctx && SMP.whirr){ const s = AU.ctx.createBufferSource(), g = AU.ctx.createGain(); s.buffer = SMP.whirr; s.loop = true; g.gain.value = 0; g.gain.setTargetAtTime(.32, AU.ctx.currentTime, .3); s.connect(g).connect(AU.sfx); s.start(); P.whirr = { s, g }; } }
function tearCallout(sh, mont){ const sv = P.q('.tlsvg'), lb = P.q('.tlab'), cl = !mont && sh.o.callout;
  if (!cl){ if (lb.classList.contains('on')){ lb.classList.remove('on'); sv.classList.remove('on'); } return; }
  const c = P.r.domElement, w = c.clientWidth, h = c.clientHeight, v = cl.pos.clone().project(sh.o.camera), x = (v.x * .5 + .5) * w, y = (-v.y * .5 + .5) * h;
  if (lb.dataset.t !== cl.t + cl.i){ lb.dataset.t = cl.t + cl.i; lb.querySelector('small').textContent = `ДЕТАЛЬ ${cl.i}/${cl.n}`; lb.querySelector('b').textContent = cl.t; lb.querySelector('p').textContent = cl.s; lb.classList.remove('pop'); void lb.offsetWidth; lb.classList.add('pop'); }
  lb.classList.add('on'); sv.classList.add('on'); const lw = lb.offsetWidth, lh = lb.offsetHeight, right = x < w * .55;
  const lx = clamp(right ? x + w * .09 : x - w * .09 - lw, 12, w - lw - 12), ly = clamp(y - h * .16 - lh / 2, h * .16, h * .62 - lh / 2);
  lb.style.left = lx + 'px'; lb.style.top = ly + 'px'; const ln = sv.querySelector('line'), ci = sv.querySelector('circle');
  ln.setAttribute('x1', x); ln.setAttribute('y1', y); ln.setAttribute('x2', right ? lx : lx + lw); ln.setAttribute('y2', ly + lh / 2); ci.setAttribute('cx', x); ci.setAttribute('cy', y); }
function disposeScene(sc){ sc.traverse(o => { o.geometry && o.geometry.dispose(); if (o.material){ (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { m.map && m.map.dispose(); m.dispose(); }); } }); }
function resize(force){ const c = P.r.domElement, w = c.clientWidth, h = c.clientHeight; if (!w) return; if (force || c.width !== Math.round(w * P.r.getPixelRatio())){ P.r.setSize(w, h, false); P.composer.setSize(w, h); P.bloom.resolution.set(w/2, h/2); } if (P.shot){ P.shot.o.camera.aspect = w / h; P.shot.o.camera.updateProjectionMatrix(); } }

function softFlash(){ const n = performance.now(); if (n - (P.lastFlash || 0) < 500) return; P.lastFlash = n; const f = P.q('.flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); }
function frame(now){
  if (!P) return; P.raf = requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - P.last) / 1000); P.last = now;
  if (P.playing) P.t += dt;
  const film = P.film, i = beatAt(P.t);
  if (i !== P.cur) enterBeat(i);
  const b = film.beats[i], k = clamp((P.t - b._t0) / b._d), q = P.q, vk = b._al && P.audio ? clamp((P.t - b._t0) / b._al) : k;
  if (P.audio){ const a = P.audio, loc = P.t - b._t0;               // voice follows the timeline; waits during holds
    if (P.playing && !P.wait && loc < b._al - .03){ const want = b._a0 + loc; if (a.paused){ a.currentTime = want; a.play().catch(() => {}); } else if (Math.abs(a.currentTime - want) > .3) a.currentTime = want; }
    else if (!a.paused) a.pause(); }
  // interactive beats stop at their end
  if ((b.ask || b.play) && P.playing && k > .97 && !P.wait){ P.t = b._t0 + b._d*.97; showPanel(b); }
  if (P.playing && P.t >= P.total - .02 && !P.wait){ P.t = P.total - .02; end(); }
  // timed events inside a beat
  if (b.f && !P.fired.f && vk >= (P.lines && P.audio ? .6 : (b.fAt ?? .18))) fireFormula(b);   // with voice: on the formula words (onWord), at the latest at 60%
  if (b.sfx && !P.fired.s && k >= (b.sfxAt ?? .05) && P.playing){ P.fired.s = 1; [].concat(b.sfx).forEach(s => sfx(s)); if (b.sfx === 'boom' || b.sfx === 'zap') P.shake = .2; }
  if (b.recap){ const ds = q('.recap').children, n = ds.length; for (let j = 0; j < n; j++){ if (vk > .05 + j * .85 / n && !ds[j].classList.contains('on')){ ds[j].classList.add('on'); if (P.playing) sfx('tick'); } } }
  if (b.card){ const li = q('.cardh').querySelectorAll('li, .ft'), n = li.length; for (let j = 0; j < n; j++){ if ((P.audio ? Math.max(vk * .9, k) : k) > .08 + j * .78 / n && !li[j].classList.contains('on')){ li[j].classList.add('on'); if (P.playing) sfx('tick', .6); } } }
  if (b.pulse && P.playing) padPulse(true);
  drums(P.playing && !P.wait && i > 0, P.energy);
  // stamp (re-hook) slams in shortly after the beat starts
  if (P.stampTxt && !P.fired.st && (P.playing || P.wait) && (P.stampTxt === '⚠ ЛОВУШКА' && P.lines && P.audio ? vk > .5 : P.t - b._t0 > .25)) fireStamp();
  // cold open: rapid montage under the hook question, then the title reveal
  const mont = i === 0 && b.t === 'title' && P.montage.length && !P.titleShown; P.mont = mont;
  if (i === 0 && b.t === 'title' && P.montage.length && !P.titleShown && k >= .58){ P.titleShown = true; q('.hookbig').className = 'hookbig'; const ttl = q('.ttl'); void ttl.offsetWidth; ttl.classList.add('on'); if (P.playing){ sfx('boom'); sfx('whoosh'); P.shake = .3; P.rgbA = .02; softFlash(); } }
  // karaoke subtitles
  if (P.lines && P.audio){ const a = P.audio, at = !a.paused ? a.currentTime : b._a0 + clamp(P.t - b._t0, 0, b._al); let li = P.line;
    if (li < 0 || at < P.lines[li].t0 - .05 || (li < P.lines.length - 1 && at >= P.lines[li + 1].t0 - .05)){ li = P.lines.findIndex((l, j) => at < (P.lines[j + 1]?.t0 ?? 1e9) - .05); if (li < 0) li = P.lines.length - 1; }
    const sub = q('.sub'); if (li !== P.line){ P.line = li; sub.innerHTML = P.lines[li].ix.map(j => `<s data-j="${j}"${KEYW.test(P.words[j][0]) ? ' class="key"' : ''}>${esc(P.words[j][0])}</s>`).join(' '); }
    for (const el of sub.children){ const w = P.words[+el.dataset.j], on = at >= w[1] - .03, hot = on && at < w[2] + .12, key = KEYW.test(w[0]); const c = (key ? 'key ' : '') + (on ? 'on' : '') + (hot ? ' hot' : '');
      if (on && !P.wf[+el.dataset.j] && P.playing){ P.wf[+el.dataset.j] = 1; if (at - w[1] < .4) onWord(+el.dataset.j); }
      if (el.className !== c){ if (hot && key && !el._p){ el._p = 1; P.punch = .05; } el.className = c; } } }
  if (P.subN){ const kk = b._al ? clamp((P.t - b._t0) / b._al) : k; const n = Math.floor(clamp(kk * 1.04) * P.subN), ss = q('.sub').children; for (let j = 0; j < ss.length; j++){ const on = j < n; if (ss[j]._on !== on){ ss[j]._on = on; ss[j].className = on ? (j === n - 1 ? 'on hot' : 'on') : ''; } else if (on && j === n - 1 && ss[j].className !== 'on hot'){ ss[j].className = 'on hot'; } else if (j < n - 1 && ss[j].className === 'on hot') ss[j].className = 'on'; } }
  // scene
  const sh = mont ? P.montage[Math.floor((P.t - b._t0) / .85) % P.montage.length] : P.shot; resize();
  if (mont){ const mi = Math.floor((P.t - b._t0) / .85); if (mi !== P.lastMi){ P.lastMi = mi; if (P.playing){ sfx('tick', .5); P.rgbA = .014; P.shake = .15; } if (P.playing) { softFlash(); } } }
  if (sh.sweep && sh.controls){ const [id, a, z] = sh.sweep, v = a + (z - a) * ease.inout(clamp(vk * 1.1)); const c = sh.controls.find(c => c.id === id); sh.p[id] = c && c.step >= 1 ? Math.round(v / c.step) * c.step : v; }
  if (P.playing || P.wait) P.shotT += dt;
  if (sh.o.tear && !mont){ const ev = sh.o.tear(k, P.t); if (P.playing) ev.forEach(tearSfx); sh.target.copy(sh.o.focus); sh.sph.radius = sh.baseR * sh.o.focusR; }
  tearCallout(sh, mont);
  { const calm = b.card || b.play || b.recap || b.t === 'title' || (b.ask && P.wait) || mont || sh.o.tear || P.film.mega;   /* one clean shot per idea, no re-angles of the same scene */ const cutEvery = 4 * SPB;
    const ai = calm ? 0 : Math.floor(P.shotT / cutEvery); if (ai !== sh.ai){ if (sh.ai !== undefined && P.playing && ai){ P.rgbA = Math.max(P.rgbA, .01); } sh.ai = ai; }
    sh.aiT = P.shotT - ai * cutEvery; }
  if (sh.env && P.playing){ sh.env.tick(dt); sh.env.mech?.forEach(f => f(P.shotT)); }
  sh.o.update(P.shotT, P.playing ? dt : dt * .25);
  if (mont) sh.o.camera.aspect = P.r.domElement.clientWidth / Math.max(1, P.r.domElement.clientHeight), sh.o.camera.updateProjectionMatrix();
  { const cam = sh.o.camera, c = P.r.domElement, w = c.clientWidth, h = c.clientHeight, want = b.card && w > 700 ? 1 : 0;
    if (want && w){ cam.setViewOffset(w, h, w * .2, 0, w, h); } else if (cam.view && cam.view.enabled) cam.clearViewOffset(); }
  P.shake *= .9; const fr = camAt(sh, mont ? { _i:(P.lastMi || 0) + 1, cam:'push' } : b, mont ? ((P.t - b._t0) % .85) / .85 : k, mont ? 2 : P.shotT, P.shake > .01 ? P.shake : 0);
  P.punch *= .88; if (P.punch > .002){ const c = sh.o.camera; c.position.lerp(sh.target, P.punch); }
  P.rgbA *= .9; P.rgb.uniforms.amount.value = Math.min(P.rgbA * .35, .004);   // colour split only for a moment on a cut, never a constant smear
  if (P.wait && b.play){ const ro = q('.panel .ro'); if (ro && sh.o.info){ const h = sh.o.info(); if (ro.dataset.h !== h){ ro.innerHTML = h; ro.dataset.h = h; } } }
  P.rp.scene = sh.o.scene; P.rp.camera = sh.o.camera; P.bokeh.scene = sh.o.scene; P.bokeh.camera = sh.o.camera; P.bokeh.uniforms.focus.value = fr; P.bokeh.uniforms.aspect.value = sh.o.camera.aspect; P.composer.render();
  // UI
  q('.pg b').style.width = (P.t / P.total * 100) + '%';
  { const pr = P.t / P.total; q('.gauge .ga').setAttribute('stroke-dashoffset', (163.4 * (1 - pr)).toFixed(1)); const gb = q('.gauge b'), tx = Math.round(pr * 100) + '%'; if (gb.textContent !== tx) gb.textContent = tx; }
  const f = s => `${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2, '0')}`; q('.tm').textContent = `${f(P.t)} / ${f(P.total)}`;
}

/* ======================= gallery (the «Кино» page) ======================= */
export function galleryHTML(done, list){
  return `<div class="cgal">${(list || FILMS()).map(f => `<button class="cfilm ${f.world}" data-film="${f.id}"><span class="n">${f.n}</span><b>${esc(f.title)}</b><small>${esc(f.en)}</small><em>${esc(f.hook)}</em><i>${Math.round(layoutLen(f) / 60 * 10) / 10} мин · ${f.formula ? 'вывод по шагам · задачи' : f.beats.filter(b => b.ask).length + ' вопроса'} · ${f.beats.filter(b => b.play).length ? '🕹' : ''} ${done && done[f.id] ? '✓ просмотрено' : ''}</i></button>`).join('')}</div>`;
}
function layoutLen(f){ return f.beats.reduce((s, b) => s + beatLen(b) + BREAK, 0); }
window.__cine = { get P(){ return P; }, seek:t => P && seek(t), play:() => play(), pause:() => pause(), open:openFilm };
