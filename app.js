import * as THREE from 'three';
import { SCENES, makeMap, fmt } from './scenes.js?v=1798320000';
import { buildTaskScene, TIP3D } from './tscene.js?v=1798320000';
import { openFilm, galleryHTML } from './cine.js?v=1798320000';
{
const L = window.LEVELS, MCQ = window.MCQ, TH = window.THEORY;
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const KEY = 'p2-night-v1';
L.forEach(l => l.tasks.forEach((t,i) => t.id = l.id + ':' + i));
const TEXD = { delimiters:[{left:'$$',right:'$$',display:true},{left:'$',right:'$',display:false}], throwOnError:false };
function tex(el){ if (!el) return; if (window.renderMathInElement) renderMathInElement(el, TEXD); else setTimeout(() => window.renderMathInElement && renderMathInElement(el, TEXD), 600); }
function texNum(x){ if (x === 0) return '0'; const a = Math.abs(x); if (a >= 1e4 || a < 1e-2){ const e = Math.floor(Math.log10(a)); return `${+(x/10**e).toFixed(3)}\\times10^{${e}}`; } return String(+x.toPrecision(4)); }
const texU = u => u ? `\\ \\text{${u.replace(/µ/g,'μ')}}` : '';
function solHTML(t){
  const r = (window.SOLS || {})[t.id];
  if (r) return `<div class="sol2"><div class="gv"><div><b>Дано:</b> $${r.given}$</div><div><b>Найти:</b> $${r.find}$</div></div><b>Решение:</b><ol>${r.steps.map(([txt, f]) => `<li>${txt}${f ? `$$${f}$$` : ''}</li>`).join('')}</ol><div class="ans"><b>Ответ:</b> $$${r.ans}$$</div></div>`;
  return `<div class="sol2"><b>Решение по шагам:</b><ol>${t.hints.map(h => `<li>${h}</li>`).join('')}<li>${t.sol}</li></ol><div class="ans"><b>Ответ:</b> ${t.parts.map(p => `${esc(p.q)}: $${texNum(p.a)}${texU(p.u)}$`).join(' · ')}</div></div>`;
}
function fcards(id){ return `<div class="fgrid">${(window.FTEX[id] || []).map(([n, f, lec]) => `<div class="fcard"><div class="fh"><span>${esc(n)}</span><em>${lec}</em></div><div class="fm">$$${f}$$</div></div>`).join('')}</div>`; }

/* ---------- state ---------- */
let S = { xp:0, levels:{}, theory:{}, exams:[], next:'e1' };
try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) S = { ...S, ...s }; } catch(e) {}
const hot = window.claude?.hot;
if (hot?.data?.S) S = { ...S, ...hot.data.S };
hot?.snapshot?.(() => ({ S }));
const lv = id => (S.levels[id] ||= { steps:0, cards:{}, tasks:{}, test:0, stars:0 });
function save(){ calcStars(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch(e) {} drawXP(); map?.refresh(S); drawGrid(); }
function calcStars(){
  L.forEach(l => { const s = lv(l.id); let st = 0;
    if (s.steps >= l.story.length && Object.keys(s.cards).length >= l.cards.length) st = 1;
    if (st && Object.values(s.tasks).filter(Boolean).length >= Math.ceil(l.tasks.length/2)) st = 2;
    if (st === 2 && s.test >= .8) st = 3;
    s.stars = st; });
  S.next = (L.find(l => lv(l.id).stars < 2) || {id:'boss'}).id;
}
function addXP(n, ev){ S.xp += n; toast(`+${n} XP`); if (ev) burst(ev); save(); }
const RANKS = ['Новичок','Искра','Заряд','Конденсатор','Резистор','Катушка','Генератор','Трансформатор','Максвелл'];
function drawXP(){ const lvn = Math.floor(S.xp/250); $('lvlname').textContent = RANKS[Math.min(lvn, RANKS.length-1)]; $('xpbar').style.width = (S.xp%250)/2.5 + '%'; $('xpn').textContent = S.xp + ' XP'; }
let tt; function toast(t){ const el = $('toast'); el.textContent = t; el.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => el.classList.remove('on'), 1300); }
function burst(ev){ const x = ev.clientX || innerWidth/2, y = ev.clientY || innerHeight/2;
  for (let i=0;i<10;i++){ const s = document.createElement('div'); s.className='burst'; s.textContent = ['⚡','✦','+','●'][i%4]; s.style.left = x+'px'; s.style.top = y+'px'; s.style.color = ['#ffc94a','#e0793f','#4cc3ff','#ff3d7f'][i%4];
    s.style.setProperty('--dx', (Math.random()-.5)*220+'px'); s.style.setProperty('--dy', (-Math.random()*180-30)+'px'); document.body.appendChild(s); setTimeout(() => s.remove(), 1000); } }

/* ---------- clock to exam: 26 Dec 2026 15:00 local ---------- */


/* ---------- views ---------- */
let view = 'map';
function show(v){ if (TEACH.on) stopT(true); view = v; document.querySelectorAll('section.view').forEach(s => s.classList.toggle('on', s.id === 'v-'+v));
  document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('on', b.dataset.v === v)); scrollTo(0,0);
  if (v === 'cinema') drawCinema(); if (v === 'boss') bossHome(); if (v === 'theory') drawTheory(); if (v === 'formulas') drawFormulas(); }
/* ---------- 🎬 cinema ---------- */
const CINE_KEY = 'p2-cine-v1', cineSeen = () => { try { return JSON.parse(localStorage.getItem(CINE_KEY)) || {}; } catch(e) { return {}; } };
function drawCinema(){ $('cinema').innerHTML = `<div class="chead"><h2>🎬 Кино: 13 глав курса</h2><p>Каждая тема — динамичный ролик: 3D, формулы, ловушки экзамена, паузы «покрути сам» и «проверь себя». Субтитры по-русски, термины — на английском. Голос: кнопка <b>🎙 Голос</b> в плеере → текст для ElevenLabs → загрузи MP3, и ролик сам подстроится. Управление: пробел, ← →, F, Esc.</p></div>${window.MEGA ? `<div class="chead"><h2>⚡ Перед экзаменом</h2></div>${galleryHTML(cineSeen(), [window.MEGA])}` : ''}<div class="chead" style="margin-top:20px"><h2>Главы</h2></div>${galleryHTML(cineSeen())}<div class="chead" style="margin-top:28px"><h2>🧮 Формулы: откуда берутся</h2><p>Короткие ролики: вывод главной формулы каждой главы по шагам (буквы перелетают из шага в шаг), что значит каждая буква, в каких задачах экзамена она нужна и главная ловушка.</p></div>${galleryHTML(cineSeen(), window.FFILMS || [])}`; }
$('cinema').onclick = e => { const b = e.target.closest('[data-film]'); if (b) openFilm(b.dataset.film); };
window.addEventListener('cine-done', e => { const s = cineSeen(); s[e.detail] = 1; localStorage.setItem(CINE_KEY, JSON.stringify(s)); if (view === 'cinema') drawCinema(); else if (L.find(l => l.id === e.detail)) { openLevel(e.detail); setTab('tasks'); } });
$('nav').onclick = e => { const b = e.target.closest('button'); if (b) show(b.dataset.v); };
$('home').onclick = () => show('map');
$('back').onclick = () => show('map');

/* ---------- level grid ---------- */
function drawGrid(){
  $('lvlgrid').innerHTML = L.map((l,i) => { const s = lv(l.id); return `<button class="lvl ${l.world}" data-l="${l.id}"><span class="n">${l.world}${l.world==='E'?i+1:i-5}</span><span><b>${esc(l.title)}</b><small>${esc(l.en)}</small><span class="stars">${'★'.repeat(s.stars)}${'☆'.repeat(3-s.stars)}</span> <small style="display:inline">${l.tasks.filter(t=>t.exam).length} экз. задач</small></span></button>`; }).join('')
   + `<button class="lvl" data-l="boss" style="border-color:var(--pink)"><span class="n" style="color:var(--pink)">B</span><span><b>Босс: экзаменационный билет</b><small>2 теории + 2 задачи + 5 тестов = 40</small></span></button>`;
}
$('lvlgrid').onclick = e => { const b = e.target.closest('[data-l]'); if (!b) return; b.dataset.l === 'boss' ? show('boss') : openLevel(b.dataset.l); };

/* ---------- 3D: map ---------- */
const mapC = $('mapc'); let mapR, map, hover = -1;
try {
  mapR = new THREE.WebGLRenderer({ canvas: mapC, antialias: true }); mapR.setPixelRatio(Math.min(2, devicePixelRatio));
  map = makeMap(L, S);
  const tags = $('tags');
  tags.innerHTML = map.nodes.map((n,i) => n.boss ? `<button class="tag boss" data-i="${i}">БОСС<small style="color:#ffd">билет</small></button>` : `<button class="tag" data-i="${i}" title="${esc(L[i].title)}"><b>${L[i].world}${L[i].world==='E'?i+1:i-5}</b> <span class="tn">${esc(L[i].title.split(/[,:]/)[0])}</span><small>—</small></button>`).join('');
  tags.onclick = e => { const b = e.target.closest('.tag'); if (!b) return; const i = +b.dataset.i; map.nodes[i].boss ? show('boss') : openLevel(L[i].id); };
  tags.onpointerover = e => { const b = e.target.closest('.tag'); hover = b ? +b.dataset.i : -1; };
  tags.onpointerout = () => hover = -1;
} catch(e) { mapC.replaceWith(Object.assign(document.createElement('div'), { className:'card', textContent:'3D не запустился в этом браузере — уровни ниже работают.' })); }
function drawTags(){
  const w = mapC.clientWidth, h = mapC.clientHeight, v = new THREE.Vector3();
  document.querySelectorAll('#tags .tag').forEach((el,i) => { const n = map.nodes[i]; v.copy(n.g.position); v.y += n.boss ? 2.6 : 1.1; v.project(map.camera);
    el.style.left = (v.x*.5+.5)*w + 'px'; el.style.top = (-v.y*.5+.5)*h + 'px';
    if (!n.boss){ const s = lv(L[i].id); el.classList.toggle('done', s.stars>=1); el.classList.toggle('next', S.next===L[i].id); el.classList.toggle('hov', hover===i); el.querySelector('small').textContent = '★'.repeat(s.stars) || (S.next===L[i].id ? 'начни здесь' : '—'); } });
}

/* ---------- 3D: lesson stage ---------- */
let stage = null; // {r, obj, p, canvas}
function mountStage(host, name, keep){
  host.innerHTML = `<canvas></canvas><div class="ctrls"></div><div class="readout"></div>`;
  const canvas = host.querySelector('canvas');
  let r; try { r = new THREE.WebGLRenderer({ canvas, antialias: true }); } catch(e) { host.innerHTML = '<div class="readout">3D недоступно в этом браузере.</div>'; if (!keep) stage = null; return null; }
  r.setPixelRatio(Math.min(2, devicePixelRatio)); r.setClearColor(0x081015);
  const obj = typeof name === 'string' ? SCENES[name]() : name; const p = {};
  obj.controls.forEach(c => p[c.id] = c.v);
  host.querySelector('.ctrls').innerHTML = obj.controls.map(c => `<label>${esc(c.label)} <b data-o="${c.id}">${c.v}</b><input type="range" data-s="${c.id}" ${keep ? '' : `id="s-${c.id}"`} min="${c.min}" max="${c.max}" step="${c.step}" value="${c.v}"></label>`).join('');
  if (!keep) obj.controls.forEach(c => host.querySelector(`[data-o="${c.id}"]`).id = 'o-' + c.id);
  obj.controls.forEach(c => host.querySelector(`[data-s="${c.id}"]`).oninput = e => { p[c.id] = +e.target.value; host.querySelector(`[data-o="${c.id}"]`).textContent = e.target.value; if (keep && miniSweep && miniSweep.id === c.id) miniSweep = null; });
  // drag to orbit
  const cam = obj.camera, tgt = new THREE.Vector3(); let sph = new THREE.Spherical().setFromVector3(cam.position.clone()), drag = null;
  canvas.onpointerdown = e => { drag = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); };
  canvas.onpointermove = e => { if (!drag) return; sph.theta -= (e.clientX-drag[0])*.008; sph.phi = Math.max(.2, Math.min(1.5, sph.phi - (e.clientY-drag[1])*.008)); drag = [e.clientX, e.clientY]; cam.position.setFromSpherical(sph); cam.lookAt(tgt); };
  canvas.onpointerup = () => drag = null;
  canvas.style.touchAction = 'pan-y';
  const st = { r, obj, p, canvas, host };
  if (!keep) stage = st;
  return st;
}
function setCtl(st, id, v){ st.p[id] = v; const sl = st.host.querySelector(`[data-s="${id}"]`); if (sl){ sl.value = v; st.host.querySelector(`[data-o="${id}"]`).textContent = +(+v).toFixed(2); } }
function dropStage(){ if (stage){ stage.r.dispose(); stage.r.forceContextLoss(); stage = null; } }

/* ---------- render loop ---------- */
const clk = new THREE.Clock(); let T = 0;
function loop(){
  const dt = Math.min(.05, clk.getDelta()); T += dt;
  if (view === 'map' && mapR){ const w = mapC.clientWidth, h = mapC.clientHeight; if (mapC.width !== Math.round(w*mapR.getPixelRatio())) mapR.setSize(w, h, false); map.update(T, w, h, hover); mapR.render(map.scene, map.camera); drawTags(); }
  if (view === 'level' && stage && stage.canvas.isConnected){ const c = stage.canvas, w = c.clientWidth, h = c.clientHeight;
    if (c.width !== Math.round(w*stage.r.getPixelRatio())) { stage.r.setSize(w, h, false); stage.obj.camera.aspect = w/h; stage.obj.camera.updateProjectionMatrix(); }
    teachAnimate(); stage.obj.update(T, dt, stage.p); stage.r.render(stage.obj.scene, stage.obj.camera);
    const ro = stage.host.querySelector('.readout'); const html = stage.obj.info(stage.p); if (ro.dataset.h !== html){ ro.innerHTML = html; ro.dataset.h = html; } }
  if (mini){ if (!mini.canvas.isConnected){ mini.r.dispose(); mini.r.forceContextLoss(); mini = null; } else { const c = mini.canvas, w = c.clientWidth, h = c.clientHeight;
    if (w && c.width !== Math.round(w*mini.r.getPixelRatio())) { mini.r.setSize(w, h, false); mini.obj.camera.aspect = w/h; mini.obj.camera.updateProjectionMatrix(); }
    miniAnimate(dt); mini.obj.update(T, dt, mini.p); mini.r.render(mini.obj.scene, mini.obj.camera);
    const ro = mini.host.querySelector('.readout'); if (ro){ const html = mini.obj.info(mini.p); if (ro.dataset.h !== html){ ro.innerHTML = html; ro.dataset.h = html; } } } }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

/* ---------- level ---------- */
let cur = null, tab = 'lesson';
function openLevel(id){ cur = L.find(l => l.id === id); const i = L.indexOf(cur);
  $('lw').textContent = (cur.world === 'E' ? 'Мир 1 · Электричество · ' : 'Мир 2 · Магнетизм · ') + cur.lect;
  $('lt').textContent = cur.title; $('len').innerHTML = esc(cur.en) + ` <button class="filmb" data-film="${cur.id}">🎬 Фильм по теме</button>`; $('len').querySelector('.filmb').onclick = () => openFilm(cur.id); show('level'); setTab('lesson'); }
$('ltabs').onclick = e => { const b = e.target.closest('button'); if (b) setTab(b.dataset.t); };
function setTab(t){ if (TEACH.on) stopT(true); tab = t; document.querySelectorAll('#ltabs button').forEach(b => b.classList.toggle('on', b.dataset.t === t)); dropStage();
  ({ lesson:drawLesson, cards:drawCards, tasks:drawTasks, test:drawTest })[t](); }

function drawLesson(){
  const s = lv(cur.id), n = Math.max(1, s.steps);
  $('lbody').innerHTML = `<div class="lesson"><div><div class="steps" id="steps"></div><div class="row" style="justify-content:flex-start;margin-top:12px"><button class="go" id="nextStep"></button></div><div id="fwrap"></div></div><div class="stage" id="stage"></div></div>`;
  mountStage($('stage'), cur.scene);
  const render = k => {
    $('steps').innerHTML = cur.story.slice(0,k).map((h,i) => `<div class="step"><div class="k">Шаг ${i+1} из ${cur.story.length}</div>${h}${cur.en_steps[i] ? `<div class="en"><span>On the exam (EN):</span> ${cur.en_steps[i]}</div>` : ''}</div>`).join('');
    const done = k >= cur.story.length; $('nextStep').textContent = done ? 'К карточкам →' : 'Понял, дальше →';
    $('fwrap').innerHTML = done ? `<h3 style="margin-top:18px">Формулы уровня</h3>${fcards(cur.id)}` : ''; if (done) tex($('fwrap'));
  };
  render(n); if (!s.steps){ s.steps = 1; save(); }
  $('nextStep').onclick = e => { if (s.steps >= cur.story.length) return setTab('cards'); s.steps++; addXP(10, e); render(s.steps); $('steps').lastElementChild.scrollIntoView({ behavior:'smooth', block:'nearest' }); };
}

function drawCards(){
  const s = lv(cur.id); let i = 0;
  $('lbody').innerHTML = `<div class="deck"><p class="muted" id="cnum"></p><button class="flip" id="flip"><div class="in"><div class="face front"><small>вопрос · нажми, чтобы перевернуть</small><span id="cf"></span></div><div class="face back"><small>ответ</small><span id="cb"></span></div></div></button>
   <div class="row"><button class="ghost" id="cprev">←</button><button id="again">Ещё повторю</button><button class="go" id="know">Знаю ✓</button><button class="ghost" id="cnext">→</button></div><p class="muted" id="cstat"></p></div>`;
  const r = () => { const c = cur.cards[i]; $('flip').classList.remove('on'); $('cf').innerHTML = c[0]; $('cb').innerHTML = c[1]; $('cnum').textContent = `Карточка ${i+1} / ${cur.cards.length}`;
    const k = Object.values(s.cards).filter(v => v === 2).length; $('cstat').textContent = `Знаю: ${k} из ${cur.cards.length}` + (Object.keys(s.cards).length >= cur.cards.length ? ' · колода пройдена → вкладка «Задачи»' : ''); };
  $('flip').onclick = () => $('flip').classList.toggle('on');
  const mark = (v, e) => { const was = s.cards[i]; s.cards[i] = v; if (v === 2 && was !== 2) addXP(5, e); else save(); i = (i+1) % cur.cards.length; r(); };
  $('know').onclick = e => mark(2, e); $('again').onclick = e => mark(1, e);
  $('cprev').onclick = () => { i = (i - 1 + cur.cards.length) % cur.cards.length; r(); }; $('cnext').onclick = () => { i = (i+1) % cur.cards.length; r(); };
  r();
}

/* ---------- answer checking ---------- */
function num(str){
  let s = String(str).trim().replace(/\s/g,'').replace(/−/g,'-').replace(/,/g,'.');
  s = s.replace(/[×x*·]10\^?\(?([-+]?\d+)\)?/i, 'e$1').replace(/^10\^?([-+]?\d+)$/, '1e$1');
  s = s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+/g, m => [...m].map(c => '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c) >= 0 ? '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c) : '-').join(''));
  const v = parseFloat(s); return isFinite(v) ? v : NaN;
}
function check(part, raw){
  const x = num(raw); if (isNaN(x)) return { ok:false, m:'Введи число (можно 1.6e-19 или 1.6×10^-19)' };
  if (part.abs || part.a === 0) return Math.abs(x) < 1e-9 ? { ok:true } : { ok:false, m:'Подумай: может, тут вообще ноль?' };
  const tol = part.tol || .02, rel = Math.abs(x - part.a) / Math.abs(part.a);
  if (rel <= tol) return { ok:true };
  if (Math.abs(Math.abs(x) - Math.abs(part.a)) / Math.abs(part.a) <= tol) return { ok:true, m:'Модуль верный 👍 (знак тут не спрашивали)' };
  const ratio = Math.log10(Math.abs(x / part.a)); if (Math.abs(ratio - Math.round(ratio)) < .02 && Math.round(ratio) !== 0) return { ok:false, m:`Цифры верные, но ошибка в 10^${Math.round(ratio)} — проверь приставки (µ, m, n, cm→m) и степени.` };
  return { ok:false, m: rel < .15 ? 'Очень близко — проверь округление/константы.' : 'Пока не то. Возьми подсказку.' };
}
const FIGS = {
 cap5:`<svg viewBox="0 0 420 170" fill="none" stroke="#222" stroke-width="2" font-family="Rubik" font-size="13"><path d="M20 40h40M70 40h40v-20h40M190 20h40v20h50M290 40h100v110H20V40"/><path d="M60 25v30M70 25v30M150 8v24M158 8v24M180 8v24M188 8v24M150 20h8M170 20h10M158 20h22"/><path d="M110 40v30h50M190 70h40V40"/><path d="M160 58v24M170 58v24M160 70h0"/><path d="M280 25v30M290 25v30"/><path d="M200 138v24M210 130v40"/><g fill="#222" stroke="none"><text x="40" y="18">C₁=9µF</text><text x="104" y="12">C₂=6µF</text><text x="188" y="12">C₃=6µF</text><text x="150" y="100">C₄=6µF</text><text x="262" y="18">C₅=9µF</text><text x="185" y="125">12 V</text></g></svg>`,
 cap3:`<svg viewBox="0 0 360 120" fill="none" stroke="#222" stroke-width="2" font-family="Rubik" font-size="13"><path d="M10 60h60M80 60h60M140 60V25h60M210 25h60v35h80M140 60v35h60M210 95h60V60"/><path d="M70 45v30M80 45v30M200 10v30M210 10v30M200 80v30M210 80v30"/><g fill="#222" stroke="none"><text x="55" y="38">C₁=2µF</text><text x="185" y="8" dy="0">C₂=4µF</text><text x="185" y="122" dy="-4">C₃=4µF</text></g></svg>`,
 r3:`<svg viewBox="0 0 360 150" fill="none" stroke="#222" stroke-width="2" font-family="Rubik" font-size="13"><path d="M40 20h300M40 130h300M40 20v45M40 85v45M30 65h20M34 85h12"/><path d="M140 20v30l8 6-16 8 16 8-16 8 8 6v44M230 20v30l8 6-16 8 16 8-16 8 8 6v44M320 20v30l8 6-16 8 16 8-16 8 8 6v44"/><g fill="#222" stroke="none"><text x="0" y="80">18 V</text><text x="152" y="80">3 Ω</text><text x="242" y="80">6 Ω</text><text x="332" y="80" dx="-30" dy="40">9 Ω</text></g></svg>`,
 r4:`<svg viewBox="0 0 400 150" fill="none" stroke="#222" stroke-width="2" font-family="Rubik" font-size="13"><path d="M10 70h30M40 70V30h20l6-8 8 16 8-16 8 16 6-8h20M130 30h20v-15h40M150 30v15h40M230 15h20v15M230 45h20V30M250 30h80v40h60M40 70v40h120M240 110h90V70"/><path d="M190 15l5-7 7 14 7-14 7 14 5-7M190 45l5-7 7 14 7-14 7 14 5-7M160 110l8-10 10 20 10-20 10 20 10-20 10 20 8-10"/><g fill="#222" stroke="none"><text x="70" y="16">8 Ω</text><text x="198" y="8" dy="0">12 Ω</text><text x="200" y="66">6 Ω</text><text x="188" y="140">24 Ω</text><text x="0" y="90">A</text><text x="385" y="90">B</text></g></svg>`
};
function taskHTML(t, key, opts={}){
  return `<div class="task" id="${key}"><div class="src">${esc(t.src)} ${t.exam ? '<em>· экзамен</em>' : ''}</div><p class="t">${t.t}</p>${t.fig ? `<div class="fig">${FIGS[t.fig]}</div>` : ''}
   ${t.parts.map((p,j) => `<div class="part"><span class="q">${esc(p.q)}</span><input id="${key}-in${j}" inputmode="decimal" autocomplete="off" placeholder="ответ${p.u ? ', '+esc(p.u) : ''}"><button data-k="${key}" data-j="${j}" class="chk">Проверить</button></div>`).join('')}
   <div class="msg" id="${key}-msg"></div><div class="row" style="justify-content:flex-start"><button class="ghost hintb" data-k="${key}">${opts.exam ? 'Подсказка (−1 балл)' : 'Подсказка'} <span id="${key}-hn">0/${t.hints.length}</span></button><button class="ghost nb" data-k="${key}">✎ Решил в тетради — сверить</button><button class="ghost solb" data-k="${key}">Показать решение</button><button class="ghost v3b" data-k="${key}">🧊 3D-разбор</button>${opts.exam ? '' : `<button class="ghost aib" data-k="${key}">💬 Спросить ИИ</button>`}</div><div id="${key}-nb"></div><div id="${key}-v3"></div><div id="${key}-ai"></div>
   <div class="hints" id="${key}-h"></div><div id="${key}-sol"></div></div>`;
}
function wireTasks(root, list, onSolve, opts={}){
  const st = {}; list.forEach(([t,key]) => st[key] = { t, ok: t.parts.map(() => false), h:0, sol:false });
  root.onclick = e => {
    const b = e.target.closest('button'); if (!b || !b.dataset.k) return; const s = st[b.dataset.k], key = b.dataset.k;
    if (b.classList.contains('chk')){ const j = +b.dataset.j, inp = $(`${key}-in${j}`), r = check(s.t.parts[j], inp.value);
      inp.classList.toggle('ok', r.ok); inp.classList.toggle('bad', !r.ok); $(`${key}-msg`).textContent = r.m || (r.ok ? 'Верно! ⚡' : '');
      if (r.ok && !s.ok[j]){ s.ok[j] = true; if (s.ok.every(Boolean)) onSolve(key, s, e); } }
    if (b.classList.contains('hintb')){ if (s.h < s.t.hints.length){ s.h++; $(`${key}-h`).insertAdjacentHTML('beforeend', `<div class="hint"><b>Подсказка ${s.h}:</b> ${s.t.hints[s.h-1]}</div>`); $(`${key}-hn`).textContent = `${s.h}/${s.t.hints.length}`; } }
    if (b.classList.contains('nb')){ $(`${key}-nb`).innerHTML = `<div class="hint"><b>Ответы для сверки:</b> ${s.t.parts.map(p => `${esc(p.q)} = <b>$${texNum(p.a)}${texU(p.u)}$</b>`).join(' · ')}<div class="row" style="justify-content:flex-start;margin-top:8px"><button class="go nbok" data-k="${key}">Совпало ✓</button><button class="ghost nbno" data-k="${key}">Не совпало — покажи решение</button></div></div>`; tex($(`${key}-nb`)); }
    if (b.classList.contains('nbok')){ if (!s.ok.every(Boolean)){ s.ok = s.ok.map(() => true); s.t.parts.forEach((p,j) => $(`${key}-in${j}`).classList.add('ok')); onSolve(key, s, e); } $(`${key}-nb`).innerHTML = '<div class="msg">Отлично, решено в тетради ⚡</div>'; $(`${key}-msg`).textContent = 'Верно! ⚡'; }
    if (b.classList.contains('nbno')){ s.sol = !!opts.exam; $(`${key}-sol`).innerHTML = solHTML(s.t); tex($(`${key}-sol`)); $(`${key}-nb`).innerHTML = '<div class="msg">Разберись в решении и попробуй ещё раз в тетради.</div>'; }
    if (b.classList.contains('aib')){ aiOpen(s, key); }
    if (b.classList.contains('v3b')){ v3Open(s, key); }
    if (b.classList.contains('v3n')){ v3Step(s, key, +b.dataset.d); }
    if (b.classList.contains('ais')){ aiSend(s, key); }
    if (b.classList.contains('solb')){ if (opts.exam && !s.sol && !confirm2(b)) return; s.sol = true; $(`${key}-sol`).innerHTML = solHTML(s.t); tex($(`${key}-sol`)); }
  };
  root.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && (e.target.tagName === 'INPUT' || e.target.classList.contains('aiq'))){ e.preventDefault(); e.target.nextElementSibling?.click(); } };
  return st;
}

/* ---------- pretty math in plain text: q_in → q<sub>in</sub>, r^2 → r<sup>2</sup>, sqrt → √ ---------- */
const GREEK = { varepsilon:'ε', epsilon:'ε', mu:'μ', omega:'ω', Phi:'Φ', phi:'φ', Delta:'Δ', theta:'θ', lambda:'λ', tau:'τ', sigma:'σ', rho:'ρ', pi:'π', alpha:'α', beta:'β' };
const SUBD = { '0':'₀','1':'₁','2':'₂','3':'₃','4':'₄','5':'₅','6':'₆','7':'₇','8':'₈','9':'₉' };
const PRE = /\b(varepsilon|epsilon|mu|omega|Phi|phi|Delta|theta|lambda|tau|sigma|rho|alpha|beta)(?=[_^])/g;
const SS = /([_^])(\{[^{}]*\}|\([^()]*\)|[−\-]?[A-Za-zА-я0-9.]+)/g;
const SKIP = new Set(['TEXTAREA','INPUT','SCRIPT','STYLE','CODE','PRE','SUB','SUP','svg','text','tspan']);
function prettyNode(n){
  const s = n.nodeValue;
  if (!s || s.includes('$') || !/[_^]|sqrt|\*/.test(s)) return;
  for (let p = n.parentNode; p && p !== document.body; p = p.parentNode){ if (SKIP.has(p.nodeName) || (p.classList && (p.classList.contains('katex') || p.classList.contains('nopretty')))) return; }
  let t = s.replace(PRE, m => GREEK[m]).replace(/\bsqrt\s*/g, '√').replace(/(\S)\s*\*\s*(?=\S)/g, '$1·');
  if (!/[_^]/.test(t)){ if (t !== s) n.nodeValue = t; return; }
  const frag = document.createDocumentFragment(); let last = 0, m; SS.lastIndex = 0;
  while ((m = SS.exec(t))){
    const prev = t[m.index - 1];
    if (!prev || /\s/.test(prev)) continue;                       // "_" must stick to a symbol
    let body = m[2]; if (body[0] === '{') body = body.slice(1, -1);
    frag.append(t.slice(last, m.index));
    if (m[1] === '_' && /^\d$/.test(body)) frag.append(SUBD[body]);
    else { const el = document.createElement(m[1] === '_' ? 'sub' : 'sup'); el.textContent = body.replace(/-/g, '−'); frag.append(el); }
    last = SS.lastIndex;
  }
  if (!last){ if (t !== s) n.nodeValue = t; return; }
  frag.append(t.slice(last)); n.replaceWith(frag);
}
function prettyTree(root){
  if (root.nodeType === 3) return prettyNode(root);
  if (root.nodeType !== 1 || SKIP.has(root.nodeName)) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), list = []; while (w.nextNode()) list.push(w.currentNode);
  list.forEach(prettyNode);
}
new MutationObserver(ms => ms.forEach(m => { m.addedNodes.forEach(prettyTree); if (m.type === 'characterData') prettyNode(m.target); }))
  .observe(document.body, { childList:true, subtree:true, characterData:true });
prettyTree(document.body);

/* ---------- 3D walkthrough per task ---------- */
let mini = null, miniSweep = null;
const V3_TIP = {
  coulomb: ['Два заряда толкают/тянут друг друга. Стрелки = сила. Двигай расстояние: в 2 раза дальше → сила в 4 раза меньше (1/r²).', 'Like charges repel, opposite attract; F = k|q₁q₂|/r².'],
  gauss: ['Прозрачный «пузырь» вокруг заряда. Поток через него зависит ТОЛЬКО от заряда внутри — меняй R и смотри: Φ не меняется.', 'Flux through a closed surface = q_enc/ε₀, independent of its size.'],
  potential: ['Цветной «рельеф» — это потенциал V. Работа = q·ΔV: заряд скатывается с «горки» как шарик.', 'Potential is energy per charge: W = qΔV, V = kq/r.'],
  capacitor: ['Две пластины и заряды на них. Уменьши зазор d или вставь диэлектрик κ — ёмкость C = κε₀A/d растёт.', 'C = κε₀A/d, Q = CV, U = ½CV².'],
  current: ['Бегущие точки — электроны. Больше V → быстрее поток (I = V/R). Нагрев увеличивает R.', 'Ohm’s law I = V/R; P = IV = I²R.'],
  circuit: ['Батарея с внутренним сопротивлением r и нагрузка R. Ток I = ε/(R + r), на клеммах V = ε − Ir.', 'I = ε/(R+r), terminal voltage V = ε − Ir.'],
  lorentz: ['Заряд в магнитном поле ходит по кругу: сила F = qvB всегда ⊥ скорости. Радиус r = mv/(qB).', 'F = qv×B, circular motion r = mv/(|q|B).'],
  loop: ['Рамка с током в поле B — на неё действует вращающий момент τ = NIAB·sinθ, как в моторе.', 'Torque on a loop τ = μB sinθ, μ = NIA.'],
  wire: ['Вокруг провода с током — кольца поля B = μ₀I/(2πr). Токи в одну сторону притягиваются, в разные — отталкиваются.', 'B = μ₀I/(2πr); parallel currents attract.'],
  faraday: ['Магнит двигается — поток через катушку меняется — появляется ЭДС ε = −N·ΔΦ/Δt. Быстрее → больше.', 'Faraday: ε = −N dΦ/dt; Lenz: opposes the change.'],
  inductor: ['Катушка «сопротивляется» изменению тока: ток растёт плавно, за τ = L/R до 63%.', 'RL: I = (ε/R)(1 − e^(−t/τ)), τ = L/R.'],
  ac: ['Вращающийся вектор (фазор) — это переменный ток. В L ток отстаёт, в C опережает на 90°.', 'X_L = ωL, X_C = 1/(ωC), resonance ω₀ = 1/√(LC).'],
  wave: ['Электрическое E и магнитное B поле колеблются перпендикулярно и бегут со скоростью света.', 'E ⊥ B ⊥ direction, E = cB, c = λf.'],
};
const v3Scene = (t, lvl) => lvl.scene;   // the level's own scene always matches the topic
const clampC = (c, v) => Math.max(c.min, Math.min(c.max, Math.round(v / c.step) * c.step));
function v3Preset(st, name, t){
  const txt = plain(t.t), num = re => [...txt.matchAll(re)].map(m => parseFloat(m[1].replace('−','-')));
  const C = id => st.obj.controls.find(c => c.id === id), set = (id, v) => { const c = C(id); if (c && isFinite(v)) setCtl(st, id, clampC(c, v)); };
  const uC = num(/([−-]?\d+(?:\.\d+)?)\s*(?:µ|μ|u)C/g), nC = num(/([−-]?\d+(?:\.\d+)?)\s*nC/g), cm = num(/(\d+(?:\.\d+)?)\s*cm\b/g), m = num(/(\d+(?:\.\d+)?)\s*m\b/g);
  const V = num(/(\d+(?:\.\d+)?)\s*V\b/g), Om = num(/(\d+(?:\.\d+)?)\s*Ω/g), A = num(/([−-]?\d+(?:\.\d+)?)\s*A\b/g);
  let n = 0; const S = (id, v) => { if (v !== undefined && isFinite(v)){ set(id, v); n++; } };
  if (name === 'coulomb'){ S('q1', uC[0] ?? nC[0]); S('q2', uC[1] ?? nC[1]); const d = cm.length ? cm[0] / 100 : m[0]; if (d) S('r', d / 2); }
  if (name === 'gauss'){ S('q', nC[0] ?? uC[0]); }
  if (name === 'capacitor'){ S('V', V[0]); }
  if (name === 'current'){ S('V', V[0]); S('R', Om[0]); }
  if (name === 'circuit'){ S('E', V[0]); if (Om.length > 1){ S('r', Math.min(...Om)); S('R', Math.max(...Om)); } else S('R', Om[0]); }
  if (name === 'wire'){ S('I1', A[0]); S('I2', A[1] !== undefined ? -Math.abs(A[1]) : undefined); if (cm[0]) S('d', cm[0]); }
  if (name === 'inductor'){ S('R', Om[0]); }
  return n;
}
function v3Steps(t){ return [...t.hints, t.sol]; }
function v3Open(s, key){
  const box = $(`${key}-v3`);
  if (box.innerHTML){ box.innerHTML = ''; return; }
  document.querySelectorAll('.v3box').forEach(b => b.parentElement.innerHTML = '');   // one 3D at a time
  if (mini){ mini.r.dispose(); mini.r.forceContextLoss(); mini = null; }
  const lvl = L.find(l => s.t.id.startsWith(l.id + ':')) || cur;
  let own = null; try { own = buildTaskScene(s.t.id); } catch(e) { console.warn(e); }
  const name = lvl.scene, tip = own ? [TIP3D[own.kind] || '', ''] : (V3_TIP[name] || ['', '']);
  box.innerHTML = `<div class="v3box"><div class="v3stage stage"></div><div class="v3side">
    <div class="v3tip"><b>🧊 Что видишь:</b> ${esc(tip[0])}${tip[1] ? `<div class="en">${esc(tip[1])}</div>` : ''}<div class="muted v3pre"></div></div>
    <div class="v3step"><div class="v3h"></div><div class="v3txt"></div></div>
    <div class="row" style="justify-content:flex-start"><button class="ghost v3n" data-k="${key}" data-d="-1">← Назад</button><button class="go v3n" data-k="${key}" data-d="1">Дальше →</button></div>
    <div class="muted" style="font-size:12px">${own ? 'Это сцена именно этой задачи: числа на картинке — из условия. Крути мышкой/пальцем.' : 'Крути сцену, двигай ползунки — на каждом шаге один ползунок двигается сам.'}</div></div></div>`;
  mini = mountStage(box.querySelector('.v3stage'), own || name, true);
  if (!mini) return;
  if (own){ mini.host.querySelector('.ctrls').remove(); mini.host.querySelector('.readout').innerHTML = ''; mini.obj.info = () => 'Ищем: ' + s.t.parts.map(p => esc(p.q)).join(' · '); }
  else { const n = v3Preset(mini, name, s.t); box.querySelector('.v3pre').textContent = n ? `Ползунки выставлены по числам из задачи (${n}).` : ''; }
  s.v3 = 0; v3Step(s, key, 0);
}
function v3Step(s, key, d){
  const box = $(`${key}-v3`); if (!box || !box.innerHTML) return;
  const steps = v3Steps(s.t); s.v3 = Math.max(0, Math.min(steps.length - 1, (s.v3 || 0) + d));
  box.querySelector('.v3h').textContent = s.v3 === steps.length - 1 ? `Шаг ${s.v3 + 1}/${steps.length} · итог` : `Шаг ${s.v3 + 1}/${steps.length}`;
  const tx = box.querySelector('.v3txt'); tx.innerHTML = steps[s.v3]; tex(tx);
  if (mini && mini.obj.controls.length){ const c = mini.obj.controls[s.v3 % mini.obj.controls.length]; miniSweep = { id:c.id, c, base:mini.p[c.id], t:0 };
    mini.host.querySelectorAll('.ctrls label').forEach(l => l.classList.toggle('hot', !!l.querySelector(`[data-s="${c.id}"]`))); }
}
function miniAnimate(dt){
  if (!miniSweep || !mini) return; const w = miniSweep; w.t += dt;
  if (w.t > 4){ setCtl(mini, w.id, w.base); miniSweep = null; mini.host.querySelectorAll('.ctrls label.hot').forEach(l => l.classList.remove('hot')); return; }
  const span = (w.c.max - w.c.min) * .35, v = clampC(w.c, w.base + Math.sin(w.t / 4 * Math.PI * 2) * span);
  if (mini.p[w.id] !== v) setCtl(mini, w.id, v);
}

/* ---------- AI chat per task ---------- */
const ART = 'https://claude.ai/artifact/9aRWM4uNbtZcPMsGDUfNUb';
let SAMPLE = null, SAMPLE_P = null;
function getSample(){
  if (!window.claude || !window.claude.use) return Promise.resolve(null);
  if (!SAMPLE_P) SAMPLE_P = Promise.race([window.claude.use('sample'), new Promise(r => setTimeout(() => r(null), 60000))]).then(x => (SAMPLE = x));
  return SAMPLE_P;
}
const plain = h => new DOMParser().parseFromString(String(h), 'text/html').body.textContent;
function aiContext(t){
  const r = (window.SOLS || {})[t.id];
  return `ЗАДАЧА (${plain(t.src)}):\n${plain(t.t)}\nЧто найти: ${t.parts.map(p => `${plain(p.q)} = ${p.a} ${p.u || ''}`).join('; ')}\nПодсказки: ${t.hints.map(plain).join(' | ')}\nКраткое решение: ${plain(t.sol)}` +
    (r ? `\nПодробно: Дано ${r.given}; Найти ${r.find}; Шаги: ${r.steps.map(([a,f]) => plain(a) + (f ? ' ' + f : '')).join(' → ')}; Ответ ${r.ans}` : '');
}
const AI_SYS = `Ты — добрый репетитор по Физике 2 (электричество и магнетизм, SDU CSS 251) для студента, который начинает с нуля; экзамен сегодня, на английском.
Отвечай по-русски, ОЧЕНЬ просто, коротко (до ~120 слов), с бытовой аналогией, если она помогает. Ключевые термины дублируй по-английски в скобках.
Формулы пиши в LaTeX между $...$ (или $$...$$ для отдельной строки). Без markdown-заголовков и таблиц.
Если студент просит только подсказку или спрашивает «с чего начать», не выдавай сразу окончательный ответ — дай следующий шаг. Если просит полное решение — дай по шагам.
Если студент присылает свой ответ или ход решения — проверь и укажи, где ошибка. Ниже — условие и правильное решение (студент их не видит целиком, это для тебя).`;
function aiOpen(s, key){
  const box = $(`${key}-ai`);
  if (box.innerHTML){ box.innerHTML = ''; return; }
  s.chat = s.chat || [];
  box.innerHTML = `<div class="aichat"><div class="aih">💬 ИИ‑репетитор по этой задаче <span class="muted">— спроси что угодно: «с чего начать?», «что такое ε₀?», «проверь: у меня вышло 3.2»</span></div><div class="aimsgs" id="${key}-am"></div>
   <div class="aichips">${['С чего начать?','Объясни идею простыми словами','Какую формулу взять и почему?','Объясни ответ по шагам'].map(q => `<button class="chip aic" data-k="${key}">${q}</button>`).join('')}</div>
   <div class="airow"><textarea class="aiq" id="${key}-aq" rows="2" placeholder="Твой вопрос по задаче… (Enter — отправить)"></textarea><button class="go ais" data-k="${key}">➤</button></div><div class="muted aist" id="${key}-as"></div></div>`;
  s.chat.forEach(m => aiBubble(key, m.role, m.content));
  box.querySelectorAll('.aic').forEach(c => c.onclick = () => { $(`${key}-aq`).value = c.textContent; aiSend(s, key); });
  getSample().then(x => { if (!x) $(`${key}-as`).textContent = 'Вопрос откроется в Claude в новой вкладке — условие задачи подставится само.'; });
  $(`${key}-aq`).focus();
}
function aiBubble(key, role, text){
  const d = document.createElement('div'); d.className = 'aimsg ' + (role === 'user' ? 'me' : 'bot'); d.textContent = text;
  const m = $(`${key}-am`); m.appendChild(d); m.scrollTop = m.scrollHeight; if (role !== 'user') tex(d); return d;
}
async function aiSend(s, key){
  const q = $(`${key}-aq`), text = q.value.trim(); if (!text || s.busy) return;
  const st = $(`${key}-as`), sample = await getSample();
  if (!sample){
    const prompt = `${AI_SYS}\n\n${aiContext(s.t)}\n\nВОПРОС СТУДЕНТА: ${text}`.slice(0, 6000);
    window.open('https://claude.ai/new?q=' + encodeURIComponent(prompt), '_blank', 'noopener');
    aiBubble(key, 'user', text); q.value = '';
    st.textContent = 'Открыл Claude в новой вкладке с условием этой задачи — ответ там. Если вопрос не подставился, вставь его вручную.';
    return;
  }
  q.value = ''; s.busy = true; s.chat.push({ role:'user', content:text }); aiBubble(key, 'user', text);
  const bot = aiBubble(key, 'assistant', 'Думаю…'); st.textContent = '';
  const msgs = s.chat.map((m, i) => ({ role:m.role, content: i === 0 ? `${AI_SYS}\n\n${aiContext(s.t)}\n\nВОПРОС СТУДЕНТА: ${m.content}` : m.content }));
  try {
    const r = await sample(msgs, { cache:false, onText: ({ text }) => { bot.textContent = text; $(`${key}-am`).scrollTop = 1e9; } });
    bot.textContent = r.text; tex(bot); s.chat.push({ role:'assistant', content:r.text });
  } catch (err){
    s.chat.pop(); bot.textContent = err && err.code === 'rate_limited' ? 'Слишком много вопросов подряд — подожди минутку.' : err && err.code === 'not_granted' ? 'Нужно разрешить странице спрашивать Claude.' : 'Не получилось ответить: ' + (err && err.message || 'ошибка');
    if (err && err.text) bot.textContent = err.text;
  }
  s.busy = false; $(`${key}-am`).scrollTop = 1e9;
}
function confirm2(b){ if (b.dataset.sure) return true; b.dataset.sure = 1; b.textContent = 'Точно? (задача = 0 баллов)'; return false; }

function drawTasks(){
  const s = lv(cur.id);
  $('lbody').innerHTML = `<p class="muted">Два способа: <b>введи число</b> в поле — или <b>реши в тетради</b> и нажми «✎ сверить». Подсказки работают в обоих случаях. Сначала решай сам: Подсказки открываются по одной: сначала формула, потом подстановка. «Экзамен» — задачи из квизов/мидтерма/билета/Materials.</p><div id="tlist">${cur.tasks.map((t,i) => taskHTML(t, `t${i}`)).join('')}</div>`;
  cur.tasks.forEach((t,i) => { if (s.tasks[i]) $(`t${i}-msg`).textContent = '✓ уже решена раньше'; });
  wireTasks($('tlist'), cur.tasks.map((t,i) => [t, `t${i}`]), (key, st, e) => { const i = +key.slice(1); if (!s.tasks[i]){ s.tasks[i] = true; addXP(st.h ? 20 : 30, e); } });
}

/* ---------- MCQ ---------- */
function mcqHTML(q, key, opts={}){
  const ru = (window.MCQ_RU || [])[MCQ.indexOf(q)] || null;
  return `<div class="mcq mq2" id="${key}"><div class="mwhy"><button class="ghost mwb" data-wk="${key}" ${opts.exam ? 'data-lock="1"' : ''}>💡 Почему так?<small>${opts.exam ? 'откроется после ответа' : 'нажми, чтобы открыть'}</small></button><div class="mwt" id="${key}-wt" hidden><b>Почему:</b> ${esc(ru ? ru.w : q.w)}<div class="mok">Ответ: <b>${'ABCDE'[q.a]}) ${esc(q.o[q.a])}</b></div></div></div>
   <div class="mmain"><div class="src muted" style="font-size:12px">${esc(q.src)}</div><b class="men">${esc(q.q)}</b>${ru ? `<div class="mru">🇷🇺 ${esc(ru.q)}</div>` : ''}
   <div class="opts">${q.o.map((o,j) => `<button data-k="${key}" data-j="${j}">${'ABCDE'[j]}) ${esc(o)}${ru && ru.o && ru.o[j] && ru.o[j] !== o ? `<small class="oru">${esc(ru.o[j])}</small>` : ''}</button>`).join('')}</div><div class="why" id="${key}-w"></div></div></div>`;
}
function wireMCQ(root, list, onAns){
  const done = {};
  root.addEventListener('click', e => { const b = e.target.closest('.opts button'); if (!b) return; const key = b.dataset.k; if (done[key] !== undefined) return;
    const q = list[key], j = +b.dataset.j, ok = j === q.a; done[key] = ok;
    b.classList.add(ok ? 'right' : 'wrong'); if (!ok) $(key).querySelectorAll('.opts button')[q.a].classList.add('right');
    $(key+'-w').innerHTML = (ok ? '✓ Верно' : '✗ Неверно') + ' — открой «Почему так?» слева'; const wb = $(key).querySelector('.mwb'); if (wb){ delete wb.dataset.lock; wb.querySelector('small').textContent = 'нажми, чтобы открыть'; wb.classList.add('pulse'); } onAns(ok, e, done); });
  root.addEventListener('click', e => { const b = e.target.closest('.mwb'); if (!b) return; if (b.dataset.lock){ b.querySelector('small').textContent = 'сначала ответь 🙂'; return; } const t = $(b.dataset.wk + '-wt'); t.hidden = !t.hidden; b.classList.remove('pulse'); b.firstChild.textContent = t.hidden ? '💡 Почему так?' : '🙈 Скрыть'; b.querySelector('small').textContent = t.hidden ? 'нажми, чтобы открыть' : 'нажми, чтобы спрятать'; tex(t); });
}
function drawTest(){
  const qs = MCQ.filter(q => q.l === cur.id), s = lv(cur.id);
  if (!qs.length){ $('lbody').innerHTML = '<p>Для этого уровня тестов нет — переходи к следующему.</p>'; return; }
  const map = {}; qs.forEach((q,i) => map['q'+i] = q);
  $('lbody').innerHTML = `<p class="muted">Лучший результат: ${Math.round(s.test*100)}% · для третьей звезды нужно 80%.</p><div id="qlist">${qs.map((q,i) => mcqHTML(q, 'q'+i)).join('')}</div><p id="qres" class="muted"></p>`;
  wireMCQ($('qlist'), map, (ok, e, done) => { if (ok) addXP(10, e); const n = Object.keys(done).length;
    if (n === qs.length){ const sc = Object.values(done).filter(Boolean).length / n; s.test = Math.max(s.test, sc); save(); $('qres').innerHTML = `<b>Итог: ${Math.round(sc*100)}%</b> ${sc >= .8 ? '— третья звезда твоя ★' : '— открой вкладку заново и попробуй ещё раз.'}`; } });
}

/* ---------- BOSS: exam cards ---------- */
const pick = (a, n) => [...a].sort(() => Math.random() - .5).slice(0, n);
let exT = null;
function bossHome(){
  clearInterval(exT);
  const hist = S.exams.slice(-6).reverse();
  $('boss').innerHTML = `<div class="lhead"><div><h2>Босс: экзаменационный билет</h2><p>Формат финала: Part 1 — 2 теории × 10, Part 2 — 2 задачи × 7.5, Part 3 — 5 тестов × 1. Всего 40.</p></div></div>
   <div class="strip">
    <div class="card"><h3>Билет №0 (настоящий)</h3><p class="muted">Ровно тот, что дали как образец: AC + EM-волны, конденсаторы C₃, катушка 25 mH, 5 тестов.</p><button class="go" id="b0">Начать</button></div>
    <div class="card"><h3>Случайный билет</h3><p class="muted">1 тема по электричеству + 1 по магнетизму, задачи из пула «экзамен», 5 случайных тестов. Можно генерировать бесконечно.</p><button class="go" id="br">Сгенерировать</button></div>
    <div class="card"><h3>Блиц: 15 тестов</h3><p class="muted">Только Part 3, быстро. Хорошо для разминки перед сном и утром.</p><button class="go" id="bb">Поехали</button></div>
   </div>
   ${hist.length ? `<div class="card"><h3>Твои попытки</h3>${hist.map(h => `<div class="f"><code>${h.s.toFixed(1)} / ${h.max}</code><span>${esc(h.n)} · ${esc(h.d)}</span></div>`).join('')}</div>` : ''}`;
  $('b0').onclick = () => runExam(realCard(), 'Билет №0');
  $('br').onclick = () => runExam(randomCard(), 'Случайный билет');
  $('bb').onclick = () => runExam({ theory:[], problems:[], mcq:pick(MCQ, 15) }, 'Блиц');
}
function realCard(){ const R = window.REAL_CARD; return { theory: R.theory.map(n => TH.find(t => t.n === n)), problems: R.problems.map(([l,i]) => L.find(x => x.id === l).tasks[i]), mcq: R.mcq.map(src => MCQ.find(q => q.src === src)) }; }
function randomCard(){
  const eT = TH.filter(t => t.n[0] === 'E'), mT = TH.filter(t => t.n[0] === 'M');
  const pool = w => L.filter(l => l.world === w).flatMap(l => l.tasks.filter(t => t.exam));
  return { theory:[pick(eT,1)[0], pick(mT,1)[0]], problems:[pick(pool('E'),1)[0], pick(pool('M'),1)[0]], mcq:pick(MCQ, 5) };
}
function runExam(card, name){
  const t0 = Date.now(); const score = { th:[0,0], pr:[0,0], mc:{} };
  const maxS = card.theory.length*10 + card.problems.length*7.5 + card.mcq.length;
  $('boss').innerHTML = `<div class="exhead"><div><h2>${esc(name)}</h2><p class="muted">Пиши эссе по-английски (на бумаге или тут), потом открой план и честно отметь, что написал.</p></div><div class="timer" id="tm">0:00</div></div>
   ${card.theory.length ? `<h3>Part 1 · Theoretical questions (2 × 10)</h3>${card.theory.map((t,i) => `<div class="task"><div class="src">Тема ${t.n}</div><p class="t"><b>${i+1}. ${esc(t.t)}</b></p><textarea id="ess${i}" rows="6" placeholder="Definition… Formula… Units… Example…"></textarea><div class="row" style="justify-content:flex-start;margin-top:8px"><button class="ghost" data-plan="${i}">Проверить по плану</button></div><div id="plan${i}"></div></div>`).join('')}` : ''}
   ${card.problems.length ? `<h3>Part 2 · Problems (2 × 7.5)</h3><div id="eprob">${card.problems.map((t,i) => taskHTML(t, `x${i}`, { exam:true })).join('')}</div>` : ''}
   <h3>Part 3 · Multiple choice (${card.mcq.length} × 1)</h3><div id="emcq">${card.mcq.map((q,i) => mcqHTML(q, 'm'+i, { exam:true })).join('')}</div>
   <div class="row" style="margin:20px 0 40px"><button class="go" id="fin">Сдать билет</button><button class="ghost" id="quit">Выйти</button></div><div id="res"></div>`;
  exT = setInterval(() => { const s = Math.floor((Date.now()-t0)/1000); $('tm') && ($('tm').textContent = `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`); }, 1000);
  $('boss').querySelectorAll('[data-plan]').forEach(b => b.onclick = () => { const i = +b.dataset.plan, t = card.theory[i];
    $('plan'+i).innerHTML = `<div class="plan">${t.p.map((p,j) => `<label><input type="checkbox" data-th="${i}"> <span>${p}</span></label>`).join('')}</div><p class="muted" id="ths${i}">Отмечено 0 / ${t.p.length} → 0 из 10</p>`;
    $('plan'+i).onchange = () => { const c = $('plan'+i).querySelectorAll('input:checked').length; score.th[i] = 10*c/t.p.length; $('ths'+i).textContent = `Отмечено ${c} / ${t.p.length} → ${score.th[i].toFixed(1)} из 10`; }; });
  let pst = {};
  if (card.problems.length) pst = wireTasks($('eprob'), card.problems.map((t,i) => [t, `x${i}`]), () => {}, { exam:true });
  const mmap = {}; card.mcq.forEach((q,i) => mmap['m'+i] = q);
  wireMCQ($('emcq'), mmap, (ok, e, done) => { score.mc = done; });
  $('quit').onclick = bossHome;
  $('fin').onclick = e => { clearInterval(exT);
    const pr = card.problems.map((t,i) => { const s = pst[`x${i}`]; if (s.sol) return 0; const f = s.ok.filter(Boolean).length / s.ok.length; return Math.max(0, 7.5*f - s.h); });
    const mc = Object.values(score.mc).filter(Boolean).length, th = score.th.slice(0, card.theory.length).reduce((a,b) => a+b, 0), tot = th + pr.reduce((a,b) => a+b, 0) + mc;
    S.exams.push({ n:name, s:tot, max:maxS, d:new Date().toLocaleString('ru-RU', { hour:'2-digit', minute:'2-digit', day:'numeric', month:'short' }) }); addXP(Math.round(tot*5), e);
    const pct = tot/maxS;
    $('res').innerHTML = `<div class="card" style="text-align:center"><div class="score">${tot.toFixed(1)} / ${maxS}</div><p>Теория ${th.toFixed(1)} · задачи ${pr.map(x => x.toFixed(1)).join(' + ')} · тесты ${mc}/${card.mcq.length}</p><p><b>${pct >= .85 ? 'Босс повержен! Ты готов.' : pct >= .6 ? 'Хорошо. Добей слабые уровни и возьми ещё билет.' : 'Нормально для первого раза. Вернись к уровням, где ошибся, и повтори.'}</b></p><button class="go" id="again2">Ещё билет</button></div>`;
    $('again2').onclick = () => runExam(randomCard(), 'Случайный билет'); $('res').scrollIntoView({ behavior:'smooth' }); };
}

/* ---------- theory: write it yourself + AI check ---------- */
const EKEY = 'p2-essays-v1';
let ESS = {}; try { ESS = JSON.parse(localStorage.getItem(EKEY) || '{}'); } catch(e) {}
const essSave = () => { try { localStorage.setItem(EKEY, JSON.stringify(ESS)); } catch(e) {} };
const essState = {};
function essHTML(t){
  const e = ESS[t.n] || {};
  return `<div class="ess" data-en="${t.n}"><div class="essh">✍️ Напиши ответ сам — по-английски, как на экзамене (10 баллов за тему)</div>
   <textarea class="essq" data-en="${t.n}" rows="7" placeholder="Например: Charge is conserved: the total charge of an isolated system... (пиши по памяти, потом жми «Проверить»)">${esc(e.text || '')}</textarea>
   <div class="row" style="justify-content:flex-start"><button class="go" data-ess="check" data-en="${t.n}">🤖 Проверить ИИ</button><button class="ghost" data-ess="hide" data-en="${t.n}">🙈 Спрятать план, пока пишу</button><label class="muted essauto"><input type="checkbox" data-ess="auto" data-en="${t.n}" ${e.auto === false ? '' : 'checked'}> проверять сам, когда я останавливаюсь</label><span class="muted esscount"></span></div>
   <div class="essres">${e.res ? essResHTML(e.res) : ''}</div></div>`;
}
function essResHTML(r){
  const sc = Math.max(0, Math.min(10, +r.score || 0)), col = sc >= 8 ? '#3fbf7f' : sc >= 5 ? '#e0b03f' : '#e05a4f';
  const li = a => (a || []).map(x => `<li>${esc(x)}</li>`).join('');
  return `<div class="essbox"><div class="esssc" style="--c:${col}"><b>${sc}</b>/10</div><div>
    ${r.verdict ? `<p><b>${esc(r.verdict)}</b></p>` : ''}
    ${(r.errors || []).length ? `<p class="essl">❌ Ошибки и как правильно:</p><ul>${r.errors.map(x => `<li><s>${esc(x.wrong || '')}</s> → <b>${esc(x.right || '')}</b>${x.why ? ` <span class="muted">— ${esc(x.why)}</span>` : ''}</li>`).join('')}</ul>` : ''}
    ${(r.missing || []).length ? `<p class="essl">➕ Не хватает (допиши):</p><ul>${li(r.missing)}</ul>` : ''}
    ${(r.good || []).length ? `<p class="essl">✅ Уже есть:</p><ul>${li(r.good)}</ul>` : ''}
    ${(r.tips || []).length ? `<div class="esstips"><p class="essl">✍️ Как написать лучше:</p><ul>${li(r.tips)}</ul></div>` : ''}
    ${r.corrected ? `<details><summary>Исправленный вариант (на 10/10)</summary><div class="esscor">${esc(r.corrected)}</div></details>` : ''}</div></div>`;
}
function essPrompt(t, text){
  return `You grade a Physics 2 (Electricity & Magnetism, SDU CSS 251) final-exam THEORY answer. The question is worth 10 points.
QUESTION: ${t.t}
WHAT A FULL ANSWER CONTAINS (reference plan): ${t.p.map(plain).join(' | ')}
STUDENT ANSWER (written in English by a beginner; may contain spelling/grammar mistakes and some Russian):
"""${text}"""
Grade fairly like a university teacher: physics correctness and completeness matter most; English grammar only matters when it changes the meaning.
Reply ONLY with JSON, feedback texts in RUSSIAN (very simple words), corrected answer in ENGLISH:
{"score":0-10,"verdict":"одно короткое предложение","errors":[{"wrong":"exact wrong phrase from the student","right":"correct English phrase","why":"почему, очень коротко"}],"missing":["что добавить (по-русски, с английским термином)"],"good":["что уже верно"],"tips":["2-4 совета, КАК писать лучше именно этот ответ (структура, какую фразу/формулу/рисунок добавить, как начать предложение) — по-русски, с готовой английской фразой в кавычках"],"corrected":"the student's answer rewritten correctly and completely in English, keeping their words where possible, 5-9 short sentences with key formulas"}`;
}
async function essCheck(n, auto){
  const t = TH.find(x => x.n === n), box = document.querySelector(`.ess[data-en="${n}"]`); if (!t || !box) return;
  const text = box.querySelector('.essq').value.trim(), res = box.querySelector('.essres'), est = essState[n] || (essState[n] = {});
  if (text.length < 15){ if (!auto) res.innerHTML = '<div class="msg">Напиши хотя бы пару предложений — тогда проверю.</div>'; return; }
  if (auto && est.last === text) return;
  const sample = await getSample();
  if (!sample){
    if (auto) return;
    window.open('https://claude.ai/new?q=' + encodeURIComponent(essPrompt(t, text).slice(0, 7000)), '_blank', 'noopener');
    res.innerHTML = '<div class="msg">Открыл Claude в новой вкладке — там проверка твоего ответа. (Прямо здесь ИИ работает в версии сайта на Claude.)</div>'; return;
  }
  est.ctl?.abort(); est.ctl = new AbortController(); est.last = text;
  res.insertAdjacentHTML('afterbegin', '<div class="msg essbusy">🤖 Проверяю…</div>');
  try {
    let r;
    if (sample.json) r = await sample.json(essPrompt(t, text), { signal: est.ctl.signal, cache:false });
    else { const o = await sample(essPrompt(t, text), { signal: est.ctl.signal, cache:false }); r = JSON.parse(o.text.slice(o.text.indexOf('{'), o.text.lastIndexOf('}') + 1)); }
    ESS[n] = { ...(ESS[n] || {}), text, res: r }; essSave();
    res.innerHTML = essResHTML(r);
    if (+r.score >= 8 && (S.theory[n] === true ? 2 : S.theory[n] || 0) < 2){ S.theory[n] = 2; addXP(15); res.insertAdjacentHTML('afterbegin', '<div class="msg">Тема отмечена «Знаю» ⚡ +15 XP</div>'); }
  } catch (err){
    if (err && err.name === 'AbortError') return;
    res.querySelector('.essbusy')?.remove();
    res.insertAdjacentHTML('afterbegin', `<div class="msg">${err && err.code === 'rate_limited' ? 'Слишком часто — подожди минутку и нажми «Проверить».' : err && err.code === 'not_granted' ? 'Разреши странице спрашивать Claude и нажми ещё раз.' : 'Не получилось проверить: ' + esc(err && err.message || 'ошибка')}</div>`);
    est.last = null;
  }
}
function essInput(ta){
  const n = ta.dataset.en, est = essState[n] || (essState[n] = {}), box = ta.closest('.ess');
  ESS[n] = { ...(ESS[n] || {}), text: ta.value }; essSave();
  box.querySelector('.esscount').textContent = `${ta.value.trim().split(/\s+/).filter(Boolean).length} слов`;
  clearTimeout(est.tm);
  if ((ESS[n].auto !== false) && ta.value.trim().length >= 60) est.tm = setTimeout(() => essCheck(n, true), 4000);
}

const THGUIDE = `<details class="th thguide"><summary><b>📘</b><span>Как правильно писать теорию на экзамене (10 баллов за тему)</span></summary>
<div class="gd"><p><b>Схема ответа — 6 блоков, ~половина страницы, 8–10 минут на тему:</b></p><ol>
<li><b>Определение (1 предложение).</b> <i>“Electric flux is the number of field lines passing through a surface.”</i></li>
<li><b>Главная формула + что значит каждая буква + единицы.</b> <i>“Φ = EA cosθ, where E is the field, A is the area, θ is the angle between E and the normal. Unit: N·m²/C.”</i></li>
<li><b>Рисунок.</b> Линии поля, поверхность Гаусса, схема, направления стрелок. За рисунок часто дают отдельный балл.</li>
<li><b>Объяснение идеи / вывод (2–3 предложения).</b> Почему формула такая: <i>“By symmetry, E is the same at every point of the sphere, so…”</i></li>
<li><b>Свойства и частные случаи (2–3 пункта).</b> <i>“If θ = 90°, the flux is zero.” · “The flux does not depend on the size of the surface.”</i></li>
<li><b>Пример или применение.</b> Короткий численный пример или где это используется (конденсатор, мотор, трансформатор).</li></ol>
<p><b>Полезные английские фразы:</b></p><div class="gph">
<span>… is defined as …</span><span>… is proportional to …</span><span>… is inversely proportional to …</span><span>where … is …</span><span>The SI unit of … is …</span><span>It follows that …</span><span>By symmetry, …</span><span>In the case when …</span><span>This means that …</span><span>For example, …</span><span>… is directed along / opposite to …</span><span>… does not depend on …</span></div>
<p><b>Частые ошибки (снимают баллы):</b></p><ul>
<li>Формула без объяснения букв и единиц.</li><li>Путать вектор и скаляр (E — вектор, V — скаляр).</li><li>Нет рисунка там, где он нужен (поле, поток, сила Лоренца, правило правой руки).</li>
<li>Писать «воду» без формул — или только формулы без слов.</li><li>Знак: «minus sign means Lenz’s law», «force on a negative charge is opposite to E».</li></ul>
<p><b>Как учить:</b> открой тему → прочитай план → нажми «🙈 Спрятать план» → напиши по памяти в поле ниже → «🤖 Проверить» → исправь по замечаниям → повтори, пока не будет 8+/10.</p></div></details>`;
/* ---------- theory & formulas ---------- */
function drawTheory(){
  const q = ($('thq').value || '').toLowerCase();
  $('thlist').innerHTML = (q ? '' : THGUIDE) + TH.filter(t => !q || (t.t + t.p.join(' ') + (t.ru||'')).toLowerCase().includes(q)).map(t => `<details class="th" data-w="${t.n[0]}"><summary><b>${t.n}</b><span>${esc(t.t)}</span>${(S.theory[t.n] === true || S.theory[t.n] === 2) ? ' <span class="stars">✓</span>' : S.theory[t.n] === 1 ? ' <span class="muted">· учу</span>' : ''}</summary>${t.ru ? `<div class="an">Суть по-русски: ${t.ru}</div>` : ''}<p class="muted" style="margin:.6em 0 0">Пиши на экзамене по-английски, по пунктам:</p><ol>${t.p.map(p => `<li>${p}</li>`).join('')}</ol><div class="row" style="justify-content:flex-start"><button class="ghost" data-rec="1">Скрыть и вспомнить</button><button class="ghost" data-thl="${t.l}">Урок по теме</button><span class="rate3">${['Не начато','Учу','Знаю'].map((x,k) => `<button data-tn="${t.n}" data-r="${k}" class="${(S.theory[t.n] === true ? 2 : S.theory[t.n] || 0) === k ? 'on' : ''}">${x}</button>`).join('')}</span></div>${essHTML(t)}</details>`).join('');
}
$('thq').oninput = drawTheory;
$('thlist').oninput = e => { if (e.target.classList.contains('essq')) essInput(e.target); if (e.target.dataset.ess === 'auto'){ const n = e.target.dataset.en; ESS[n] = { ...(ESS[n] || {}), auto: e.target.checked }; essSave(); } };
$('thlist').onkeydown = e => { if (e.target.classList.contains('essq') && e.key === 'Enter' && (e.metaKey || e.ctrlKey)){ e.preventDefault(); essCheck(e.target.dataset.en, false); } };
$('thlist').onclick = e => { const li = e.target.closest('details.recall li'); if (li){ li.classList.add('shown'); return; }
  const b = e.target.closest('button'); if (!b) return; if (b.dataset.thl) return openLevel(b.dataset.thl);
  if (b.dataset.ess === 'check') return essCheck(b.dataset.en, false);
  if (b.dataset.ess === 'hide'){ const d = b.closest('details'), ol = d.querySelector(':scope > ol'), an = d.querySelector(':scope > .an'); const h = !ol.classList.contains('esshide'); [ol, an].forEach(x => x && x.classList.toggle('esshide', h)); b.textContent = h ? '👀 Показать план' : '🙈 Спрятать план, пока пишу'; return; }
  if (b.dataset.rec){ const d = b.closest('details'); d.classList.toggle('recall'); d.querySelectorAll('li').forEach(x => x.classList.remove('shown')); b.textContent = d.classList.contains('recall') ? 'Показать всё' : 'Скрыть и вспомнить'; return; }
  const n = b.dataset.tn, r = +b.dataset.r, was = S.theory[n] === true ? 2 : S.theory[n] || 0; S.theory[n] = r; if (r === 2 && was !== 2) addXP(15, e); else save(); drawTheory(); document.querySelector(`[data-tn="${n}"]`)?.closest('details')?.setAttribute('open',''); };
function drawFormulas(){ $('flist').innerHTML = `<div class="consts">${window.CONSTS.map(c => `$$${c}$$`).join('')}</div><div class="card" style="grid-column:1/-1"><h3>Словарь: русский → English</h3><div class="gloss">${window.GLOSS.map(g => `<div class="f"><span>${esc(g[0])}</span><code>${esc(g[1])}</code></div>`).join('')}</div></div>` + L.map(l => `<div style="grid-column:1/-1"><h3 style="color:${l.world==='E'?'var(--cu)':'var(--blue)'};margin:14px 0 0">${esc(l.title)} · <span class="muted">${esc(l.en)}</span></h3>${fcards(l.id)}</div>`).join(''); tex($('flist')); }


/* ---------- Вольта-сэнсэй: учитель с голосом ---------- */
const SENSEI = `<svg viewBox="0 0 200 230" aria-label="Вольта-сэнсэй">
 <defs><radialGradient id="bgS" cx=".5" cy=".45" r=".6"><stop offset="0" stop-color="#2a4552"/><stop offset="1" stop-color="#13212a"/></radialGradient>
 <linearGradient id="irS" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b6f8f"/><stop offset=".6" stop-color="#4cc3ff"/><stop offset="1" stop-color="#b9f0ff"/></linearGradient>
 <linearGradient id="hrS" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2b2140"/><stop offset="1" stop-color="#1a1528"/></linearGradient></defs>
 <circle cx="100" cy="110" r="96" fill="url(#bgS)"/>
 <path d="M38 230c4-44 28-62 62-62s58 18 62 62z" fill="#f4f1ea"/>
 <path d="M86 170l14 22 14-22" fill="#e0793f"/><path d="M100 192l-7 30h14z" fill="#e0793f"/>
 <path d="M70 172l30 26-18 32-22-8zM130 172l-30 26 18 32 22-8z" fill="#ffffff" stroke="#d9d4c8" stroke-width="2"/>
 <path d="M88 150h24v22c-6 6-18 6-24 0z" fill="#f2cfb3"/>
 <path d="M46 92c0-44 26-66 56-66s54 22 54 64c0 18-6 46-8 52l-10-40-10 10-8-26-28 18-14-14-12 36-8 6c-6-12-12-28-12-40z" fill="url(#hrS)"/>
 <ellipse cx="100" cy="104" rx="44" ry="50" fill="#ffe2cc"/>
 <path d="M58 86c10-30 30-40 46-40 20 0 34 12 42 36l-18-10-6 14-14-18-16 16-6-16z" fill="url(#hrS)"/>
 <path class="bolt" d="M132 50l-14 20h10l-8 18 20-24h-10l8-14z" fill="#ffc94a" stroke="#c98a12" stroke-width="1.5"/>
 <g class="eyes">
  <ellipse cx="81" cy="108" rx="12" ry="15" fill="#fff"/><ellipse cx="119" cy="108" rx="12" ry="15" fill="#fff"/>
  <ellipse cx="82" cy="110" rx="8.5" ry="12" fill="url(#irS)"/><ellipse cx="118" cy="110" rx="8.5" ry="12" fill="url(#irS)"/>
  <circle cx="82" cy="112" r="4.5" fill="#0b2230"/><circle cx="118" cy="112" r="4.5" fill="#0b2230"/>
  <circle cx="78" cy="104" r="3.6" fill="#fff"/><circle cx="114" cy="104" r="3.6" fill="#fff"/><circle cx="85" cy="116" r="1.6" fill="#fff"/><circle cx="121" cy="116" r="1.6" fill="#fff"/>
 </g>
 <path d="M67 90q14-8 26-2M107 88q12-6 26 2" stroke="#2b2140" stroke-width="3" fill="none" stroke-linecap="round"/>
 <g fill="none" stroke="#e0793f" stroke-width="2.5"><circle cx="81" cy="109" r="17"/><circle cx="119" cy="109" r="17"/><path d="M98 108h4M64 106l-8-3M136 106l8-3"/></g>
 <ellipse cx="68" cy="126" rx="7" ry="4" fill="#ff9e9e" opacity=".55"/><ellipse cx="132" cy="126" rx="7" ry="4" fill="#ff9e9e" opacity=".55"/>
 <path d="M99 122l-2 6h4" stroke="#d9a888" stroke-width="1.6" fill="none"/>
 <path class="mc" d="M90 138q10 6 20 0" stroke="#7a3b2e" stroke-width="3" fill="none" stroke-linecap="round"/>
 <path class="mo" d="M89 135q11-2 22 0q-2 13-11 13t-11-13z" fill="#7a2b2b"/><path class="mo" d="M93 143q7 4 14 0" fill="#ff7b7b"/>
 <g class="arm"><path d="M150 230c0-26 6-44 18-56l10 8c-8 14-10 30-8 48z" fill="#f4f1ea" stroke="#d9d4c8" stroke-width="2"/>
  <circle cx="174" cy="176" r="9" fill="#ffe2cc"/><path d="M176 170l20-58" stroke="#8a5a2b" stroke-width="4" stroke-linecap="round"/><circle cx="196" cy="112" r="4" fill="#ff3d7f"/></g>
</svg>`;
let TEACH = { on:false, lang:'ru', voice:'', rate:1, idx:0, ctl:0, render:null };
try { Object.assign(TEACH, JSON.parse(localStorage.getItem('p2-teach') || '{}'), { on:false, idx:0 }); } catch(e) {}
const saveTeach = () => { try { localStorage.setItem('p2-teach', JSON.stringify({ lang:TEACH.lang, voice:TEACH.voice, rate:TEACH.rate })); } catch(e) {} };
function textOf(html){ const d = document.createElement('div'); d.innerHTML = html; d.querySelectorAll('div,code').forEach(e => { e.prepend(' '); e.append('. '); }); d.querySelectorAll('.fx span').forEach(e => e.append('; '));
  return d.textContent.replace(/\s+/g, ' ').replace(/\.\s*\./g, '.').replace(/:\s*\./g, ':').trim(); }
function teacherHTML(){ return `<div class="teacher"><div class="sensei" id="sensei">${SENSEI}</div><div class="tbox"><div class="bubble" id="bubble">Привет! Я <b>Вольта-сэнсэй</b>. Нажми «Объяснить» — покажу тему шаг за шагом в облачке и на 3D-модели справа.</div>
  <div class="trow"><button class="go" id="tplay">▶ Объяснить</button><button class="ghost" id="tstop" aria-label="Стоп">■</button><button class="ghost" id="tlang" title="Язык объяснения">RU</button><label class="rate">скорость<input type="range" id="trate" min="0.7" max="1.4" step="0.05"></label></div></div></div>`; }
function wireTeacher(render){
  TEACH.render = render;

  $('tlang').textContent = TEACH.lang.toUpperCase(); $('trate').value = TEACH.rate;
  $('tlang').onclick = () => { const was = TEACH.on; stopT(true); TEACH.lang = TEACH.lang === 'ru' ? 'en' : 'ru'; $('tlang').textContent = TEACH.lang.toUpperCase(); saveTeach(); if (was) $('tplay').click(); };
  $('trate').oninput = e => { TEACH.rate = +e.target.value; saveTeach(); };
  $('tplay').onclick = () => { if (TEACH.on){ stopT(true); return; } TEACH.on = true; $('tplay').textContent = '⏸ Пауза'; sayStep(TEACH.idx >= cur.story.length ? 0 : TEACH.idx); };
  $('tstop').onclick = () => { stopT(); TEACH.idx = 0; };
}
function stopT(keep){ TEACH.on = false; clearTimeout(TEACH.tm); clearInterval(TEACH.ty); if (!keep) TEACH.idx = 0;
  $('sensei')?.classList.remove('talk'); if ($('tplay')) $('tplay').textContent = keep && TEACH.idx ? '▶ Продолжить' : '▶ Объяснить'; document.querySelectorAll('.step.speaking').forEach(x => x.classList.remove('speaking')); }
function sayStep(i){
  if (!TEACH.on || view !== 'level' || tab !== 'lesson' || !$('bubble')) return;
  const s = lv(cur.id), ru = TEACH.lang === 'ru';
  if (i >= cur.story.length){ stopT(); TEACH.idx = 0; $('bubble').innerHTML = ru ? 'Вот и вся тема! Теперь <b>карточки</b> и <b>задачи</b> — у тебя получится.' : 'That is the whole topic! Now try the <b>cards</b> and <b>problems</b>.'; return; }
  TEACH.idx = i; TEACH.ctl = i;
  if (s.steps < i + 1){ s.steps = i + 1; addXP(10); TEACH.render(s.steps); }
  const el = $('steps').children[i]; document.querySelectorAll('.step.speaking').forEach(x => x.classList.remove('speaking'));
  if (el){ el.classList.add('speaking'); el.scrollIntoView({ behavior:'smooth', block:'center' }); }
  const shown = textOf(ru ? cur.story[i] : (cur.en_steps[i] || cur.story[i]));
  const sen = $('sensei'); sen.classList.add('talk');
  let done = false; const next = () => { if (done) return; done = true; sen.classList.remove('talk'); if (TEACH.on) TEACH.tm = setTimeout(() => sayStep(i + 1), 400); };
  // без голоса: текст печатается в облачке, потом пауза на чтение
  const bub = $('bubble'); let n = 0; bub.textContent = ''; clearInterval(TEACH.ty);
  TEACH.ty = setInterval(() => { n += 2; bub.textContent = shown.slice(0, n); if (n >= shown.length){ clearInterval(TEACH.ty); sen.classList.remove('talk'); TEACH.tm = setTimeout(next, Math.max(1800, shown.length * 45 / TEACH.rate)); } }, 28 / TEACH.rate);
}
// во время объяснения 3D-модель «играет сама»: плавно двигает ползунки
function teachAnimate(){
  if (!TEACH.on || !stage) return;
  const cs = stage.obj.controls, c = cs[TEACH.ctl % cs.length]; if (!c || c.max <= c.min) return;
  let v = c.min + (c.max - c.min) * (.5 + .5 * Math.sin(T * .7)); v = +(Math.round(v / c.step) * c.step).toFixed(3);
  if (stage.p[c.id] !== v){ stage.p[c.id] = v; const sl = $('s-' + c.id); if (sl){ sl.value = v; $('o-' + c.id).textContent = v; } }
}

/* ---------- Таймер ---------- */
const EXAM = new Date(2026, 11, 25, 15, 0, 0);
if (!S.startAt){ S.startAt = Date.now(); save(); }
const TM = { mode:'exam', total:25*60, left:25*60, run:false, phase:'focus', end:0, prev:'' };
const CIRC = 691.15;
$('ticks').innerHTML = Array.from({ length:60 }, (_, i) => { const a = i / 60 * Math.PI * 2, r1 = i % 5 ? 121 : 118, r2 = 127; return `<line class="${i % 5 ? '' : 'b'}" x1="${130 + r1 * Math.cos(a)}" y1="${130 + r1 * Math.sin(a)}" x2="${130 + r2 * Math.cos(a)}" y2="${130 + r2 * Math.sin(a)}"/>`; }).join('');
$('tparts').innerHTML = Array.from({ length:26 }, (_, i) => `<span style="left:${(i * 37) % 100}%;animation-duration:${6 + (i * 7) % 9}s;animation-delay:-${(i * 13) % 9}s;background:${['#ffc94a','#e0793f','#4cc3ff'][i % 3]}"></span>`).join('');
const two = n => String(n).padStart(2, '0');
function setDigits(str){ const d = $('dig'); if (TM.prev !== str){ d.textContent = str; if (TM.prev.slice(0,-1) !== str.slice(0,-1) || true){ d.classList.remove('tick'); void d.getBBox(); d.classList.add('tick'); } TM.prev = str; } }
function chime(){ try { const ac = TM.ac || (TM.ac = new AudioContext()); [523, 659, 784, 1047].forEach((f, i) => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; o.type = 'triangle'; g.gain.setValueAtTime(0, ac.currentTime + i * .15); g.gain.linearRampToValueAtTime(.25, ac.currentTime + i * .15 + .02); g.gain.exponentialRampToValueAtTime(.001, ac.currentTime + i * .15 + .6); o.connect(g).connect(ac.destination); o.start(ac.currentTime + i * .15); o.stop(ac.currentTime + i * .15 + .7); }); } catch(e) {} }
function tmrCtl(){
  $('tctl').innerHTML = TM.mode === 'exam'
    ? `<button class="go" id="toFocus">Начать фокус-сессию 25 мин</button>`
    : `${[15, 25, 45].map(m => `<button class="ghost ${TM.total === m * 60 ? 'on' : ''}" data-min="${m}">${m} мин</button>`).join('')}<button class="go" id="tgo">${TM.run ? '⏸ Пауза' : '▶ Старт'}</button><button class="ghost" id="treset">↺</button>`;
}
$('tctl').onclick = e => { const b = e.target.closest('button'); if (!b) return;
  if (b.id === 'toFocus'){ TM.mode = 'focus'; tabsT(); startF(); }
  if (b.dataset.min){ TM.total = TM.left = +b.dataset.min * 60; TM.run = false; TM.phase = 'focus'; }
  if (b.id === 'tgo') TM.run ? (TM.left = Math.max(0, (TM.end - Date.now()) / 1000), TM.run = false) : startF();
  if (b.id === 'treset'){ TM.run = false; TM.left = TM.total; }
  tmrCtl(); tick(); };
function startF(){ if (!TM.ac) try { TM.ac = new AudioContext(); } catch(e) {} TM.run = true; TM.end = Date.now() + TM.left * 1000; tmrCtl(); }
function tabsT(){ document.querySelectorAll('#tmrTabs button').forEach(b => b.classList.toggle('on', b.dataset.m === TM.mode)); tmrCtl(); TM.prev = ''; tick(); }
$('tmrTabs').onclick = e => { const b = e.target.closest('button'); if (b){ TM.mode = b.dataset.m; tabsT(); } };
$('tmrBtn').onclick = () => { $('tmr').hidden = false; tabsT(); };
$('tmrX').onclick = () => $('tmr').hidden = true;
$('tmr').onclick = e => { if (e.target.id === 'tmr') $('tmr').hidden = true; };
addEventListener('keydown', e => { if (e.key === 'Escape') $('tmr').hidden = true; });
function tick(){
  const now = Date.now();
  if (TM.run){ TM.left = Math.max(0, (TM.end - now) / 1000);
    if (TM.left <= 0){ chime(); const wasFocus = TM.phase === 'focus'; TM.phase = wasFocus ? 'break' : 'focus'; TM.total = TM.left = wasFocus ? 5 * 60 : 25 * 60; TM.end = now + TM.left * 1000;
      toast(wasFocus ? 'Фокус закончен! 5 минут отдыха' : 'Перерыв всё — снова в бой!'); burst({ clientX: innerWidth / 2, clientY: innerHeight / 2 }); if (wasFocus) addXP(25); } }
  const exLeft = Math.max(0, (EXAM - now) / 1000), exFrac = Math.min(1, exLeft / Math.max(1, (EXAM - S.startAt) / 1000));
  const fFrac = TM.left / TM.total;
  // мини-кольцо в шапке
  const showF = TM.run || TM.mode === 'focus' && TM.left < TM.total;
  $('miniArc').setAttribute('stroke-dashoffset', 94.2 * (1 - (showF ? fFrac : exFrac)));
  $('miniArc').setAttribute('stroke', showF ? (TM.phase === 'focus' ? '#ffc94a' : '#7be0a0') : '#e0793f');
  $('clock').textContent = showF ? `${TM.phase === 'focus' ? 'фокус' : 'отдых'} ${two(Math.floor(TM.left / 60))}:${two(Math.floor(TM.left % 60))}` : exLeft > 0 ? `до экзамена ${Math.floor(exLeft / 3600)} ч ${two(Math.floor(exLeft % 3600 / 60))} мин` : 'удачи на экзамене!';
  $('tmrBtn').classList.toggle('run', TM.run);
  if ($('tmr').hidden) return;
  const frac = TM.mode === 'exam' ? exFrac : fFrac;
  $('arc').style.strokeDashoffset = $('arc2').style.strokeDashoffset = CIRC * (1 - frac);
  const a = frac * Math.PI * 2; $('spark').setAttribute('transform', `translate(${130 + 110 * Math.cos(a)} ${130 + 110 * Math.sin(a)})`);
  if (TM.mode === 'exam'){ setDigits(`${two(Math.floor(exLeft / 3600))}:${two(Math.floor(exLeft % 3600 / 60))}:${two(Math.floor(exLeft % 60))}`);
    const done = L.filter(l => lv(l.id).stars >= 2).length; $('tsub').textContent = `до 15:00 · пройдено ${done}/${L.length}`; }
  else { setDigits(`${two(Math.floor(TM.left / 60))}:${two(Math.floor(TM.left % 60))}`); $('tsub').textContent = TM.phase === 'focus' ? (TM.run ? 'фокус · телефон в сторону' : 'выбери длину → Старт') : 'отдых · встань, попей воды'; }
}
setInterval(tick, 250); tick();

calcStars(); drawXP(); drawGrid();
}
