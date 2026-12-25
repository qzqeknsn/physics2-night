// three.js сцены-объяснялки. Каждая: {scene,camera,controls,update(t,dt,p),info(p)}
import * as THREE from 'three';

const C = { cu:0xe0793f, blue:0x4cc3ff, pink:0xff3d7f, plus:0xff5a4e, minus:0x3d8bff, ink:0x101820, gold:0xffc94a, white:0xeef3f6, dim:0x41505c };
const mat = (c, o={}) => new THREE.MeshStandardMaterial({ color:c, roughness:.45, metalness:.15, ...o });
const sph = (r, c, o) => new THREE.Mesh(new THREE.SphereGeometry(r, 32, 16), mat(c, o));
function label(txt, color='#fff', size=64){
  const cv=document.createElement('canvas'); cv.width=cv.height=128; const g=cv.getContext('2d');
  g.fillStyle=color; g.font=`700 ${size}px Rubik, sans-serif`; g.textAlign='center'; g.textBaseline='middle'; g.fillText(txt,64,68);
  const s=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(cv),depthTest:false,transparent:true})); s.scale.set(.6,.6,1); return s;
}
function arrow(dir, origin, len, color){ const a=new THREE.ArrowHelper(dir.clone().normalize(), origin, len, color, Math.min(.35,len*.35), Math.min(.2,len*.22)); return a; }
function base(camPos=[0,2.5,7], look=[0,0,0]){
  const scene=new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x223344, 1.1));
  const d=new THREE.DirectionalLight(0xffffff, 1.4); d.position.set(4,8,5); scene.add(d);
  const camera=new THREE.PerspectiveCamera(45, 1, .1, 200); camera.position.set(...camPos); camera.lookAt(...look);
  const grid=new THREE.GridHelper(20, 40, 0x2a3a46, 0x1c2a33); grid.position.y=-2; scene.add(grid);
  return {scene, camera};
}
const fmt = (x, d=3) => { if(!isFinite(x)) return '∞'; if(x===0) return '0'; const a=Math.abs(x); if(a>=1e4||a<1e-2){ const e=Math.floor(Math.log10(a)); return (x/10**e).toFixed(2)+'×10'+String(e).replace('-','⁻').replace(/\d/g,c=>'⁰¹²³⁴⁵⁶⁷⁸⁹'[c]); } return (+x.toPrecision(d)).toString(); };
export { fmt };
const k=8.99e9, mu0=4e-7*Math.PI, e0=8.85e-12;

export const SCENES = {

coulomb(){
  const {scene,camera}=base([0,2,7]);
  const a=sph(.35,C.plus), b=sph(.35,C.minus); scene.add(a,b);
  const la=label('+'), lb=label('−'); a.add(la); b.add(lb);
  const fa=arrow(new THREE.Vector3(1,0,0),new THREE.Vector3(),1,C.gold), fb=arrow(new THREE.Vector3(1,0,0),new THREE.Vector3(),1,C.gold); scene.add(fa,fb);
  return { scene, camera,
    controls:[{id:'r',label:'половина расстояния, m (r = 2×)',min:.5,max:3,step:.05,v:1.5},{id:'q1',label:'q₁, µC',min:-5,max:5,step:1,v:3},{id:'q2',label:'q₂, µC',min:-5,max:5,step:1,v:-2}],
    update(t,dt,p){
      a.position.x=-p.r; b.position.x=p.r;
      a.material.color.set(p.q1>=0?C.plus:C.minus); b.material.color.set(p.q2>=0?C.plus:C.minus);
      la.visible=lb.visible=false;
      const F=k*Math.abs(p.q1*p.q2)*1e-12/((2*p.r)**2), L=Math.min(2.6, .25+Math.log10(1+F*400)*.9);
      const rep = p.q1*p.q2>0, dirA=new THREE.Vector3(rep?-1:1,0,0);
      fa.visible=fb.visible=!!(p.q1&&p.q2);
      fa.position.copy(a.position).setY(.6); fb.position.copy(b.position).setY(.6);
      fa.setDirection(dirA); fb.setDirection(dirA.clone().negate()); fa.setLength(L,.3,.18); fb.setLength(L,.3,.18);
      const s=1+.05*Math.sin(t*4); a.scale.setScalar(s); b.scale.setScalar(s);
    },
    info:p=>{ const F=k*Math.abs(p.q1*p.q2)*1e-12/((2*p.r)**2); return `r = ${(2*p.r).toFixed(2)} m · F = k|q₁q₂|/r² = <b>${fmt(F)} N</b> · ${p.q1*p.q2>0?'отталкиваются':p.q1*p.q2<0?'притягиваются':'нет силы'}`; } };
},

gauss(){
  const {scene,camera}=base([0,2.5,8]);
  const q=sph(.3,C.plus); scene.add(q); const lp=label('+'), lm=label('−'); q.add(lp, lm);
  const shell=new THREE.Mesh(new THREE.SphereGeometry(1,32,16), new THREE.MeshStandardMaterial({color:C.blue,transparent:true,opacity:.15,side:THREE.DoubleSide}));
  const wire=new THREE.Mesh(new THREE.SphereGeometry(1,16,10), new THREE.MeshBasicMaterial({color:C.blue,wireframe:true,transparent:true,opacity:.35}));
  scene.add(shell, wire);
  const arrows=new THREE.Group(); scene.add(arrows);
  const dirs=[]; for(let i=0;i<26;i++){ const y=1-(i/25)*2, r=Math.sqrt(1-y*y), th=i*2.4; dirs.push(new THREE.Vector3(Math.cos(th)*r,y,Math.sin(th)*r)); }
  dirs.forEach(d=>arrows.add(arrow(d,d.clone().multiplyScalar(.35),2.6,C.cu)));
  return { scene, camera,
    controls:[{id:'R',label:'радиус «пузыря» R',min:.6,max:2.6,step:.05,v:1.3},{id:'q',label:'заряд внутри q, nC',min:-5,max:5,step:1,v:3}],
    update(t,dt,p){ shell.scale.setScalar(p.R); wire.scale.setScalar(p.R); arrows.rotation.y=t*.15; shell.rotation.y=wire.rotation.y=t*.1;
      q.material.color.set(p.q>=0?C.plus:C.minus); lp.visible=p.q>=0; lm.visible=p.q<0; arrows.visible=p.q!==0;
      arrows.children.forEach((ar,i)=>{ const d=dirs[i]; if(p.q<0){ ar.setDirection(d.clone().negate()); ar.position.copy(d.clone().multiplyScalar(2.95)); } else { ar.setDirection(d); ar.position.copy(d.clone().multiplyScalar(.35)); } }); },
    info:p=>`Φ = q/ε₀ = <b>${fmt(p.q*1e-9/e0)} N·m²/C</b> — не зависит от R! А E на поверхности = kq/R² = ${fmt(k*Math.abs(p.q)*1e-9/p.R**2)} N/C` };
},

potential(){
  const {scene,camera}=base([0,6,7.5]);
  const N=80, geo=new THREE.PlaneGeometry(8,8,N,N); geo.rotateX(-Math.PI/2);
  const m=new THREE.MeshStandardMaterial({vertexColors:true, side:THREE.DoubleSide, roughness:.6, flatShading:false});
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count*3),3));
  const surf=new THREE.Mesh(geo,m); surf.position.y=-1; scene.add(surf);
  const wf=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color:0x000000,wireframe:true,transparent:true,opacity:.12})); wf.position.y=-1; scene.add(wf);
  const ball=sph(.12,C.gold,{emissive:C.gold,emissiveIntensity:.5}); scene.add(ball);
  let bp=new THREE.Vector2(.3,1.6), bv=new THREE.Vector2(0,0);
  const Vf=(x,z,p)=>{ const r1=Math.hypot(x+1.3,z)+.25, r2=Math.hypot(x-1.3,z)+.25; return p.q1/r1+p.q2/r2; };
  return { scene, camera,
    controls:[{id:'q1',label:'левый заряд',min:-3,max:3,step:1,v:2},{id:'q2',label:'правый заряд',min:-3,max:3,step:1,v:-2}],
    update(t,dt,p){
      const pos=geo.attributes.position, col=geo.attributes.color, c=new THREE.Color();
      for(let i=0;i<pos.count;i++){ const x=pos.getX(i), z=pos.getZ(i); const v=Math.max(-3,Math.min(3,Vf(x,z,p)*.55)); pos.setY(i,v); c.setHSL(v>0? .02:.58, .85, .3+Math.min(.35,Math.abs(v)*.12)); col.setXYZ(i,c.r,c.g,c.b); }
      pos.needsUpdate=true; col.needsUpdate=true; geo.computeVertexNormals();
      // ball = positive test charge rolls downhill (F = -grad V)
      const h=.02, gx=(Vf(bp.x+h,bp.y,p)-Vf(bp.x-h,bp.y,p))/(2*h), gz=(Vf(bp.x,bp.y+h,p)-Vf(bp.x,bp.y-h,p))/(2*h);
      bv.x+=-gx*dt*2; bv.y+=-gz*dt*2; bv.multiplyScalar(.985); bp.addScaledVector(bv,dt);
      if(Math.abs(bp.x)>3.8||Math.abs(bp.y)>3.8||Math.hypot(bp.x+1.3,bp.y)<.35||Math.hypot(bp.x-1.3,bp.y)<.35||t%9<dt){ bp.set((Math.random()-.5)*3,(Math.random()>.5?1:-1)*(1.2+Math.random()*1.5)); bv.set(0,0); }
      ball.position.set(bp.x, -1+Math.max(-3,Math.min(3,Vf(bp.x,bp.y,p)*.55))+.12, bp.y);
      surf.rotation.y=wf.rotation.y=0;
    },
    info:p=>`Высота поверхности = потенциал V. Жёлтый шарик — пробный «+» заряд: катится с горы (от высокого V к низкому). Работа W = q·ΔV.` };
},

capacitor(){
  const {scene,camera}=base([5,2.5,6]);
  const pg=new THREE.BoxGeometry(.08,2.4,2.4);
  const P1=new THREE.Mesh(pg,mat(C.plus,{metalness:.6})), P2=new THREE.Mesh(pg,mat(C.minus,{metalness:.6})); scene.add(P1,P2);
  const slab=new THREE.Mesh(new THREE.BoxGeometry(1,2.2,2.2), new THREE.MeshStandardMaterial({color:C.gold,transparent:true,opacity:.25})); scene.add(slab);
  const arrows=new THREE.Group(); scene.add(arrows);
  for(let i=0;i<4;i++) for(let j=0;j<4;j++){ const a=arrow(new THREE.Vector3(1,0,0),new THREE.Vector3(0,-.9+i*.6,-.9+j*.6),1,C.cu); arrows.add(a); }
  const signs=new THREE.Group(); scene.add(signs);
  for(let i=0;i<9;i++){ const s1=label('+','#ff8c80',54), s2=label('−','#8fbcff',54); s1.userData.y=s2.userData.y=-1+(i%3)*1; s1.userData.z=s2.userData.z=-1+Math.floor(i/3); signs.add(s1,s2); s1.userData.side=-1; s2.userData.side=1; s1.scale.setScalar(.35); s2.scale.setScalar(.35);}
  return { scene, camera,
    controls:[{id:'d',label:'зазор d, mm',min:1,max:4,step:.1,v:2},{id:'kap',label:'диэлектрик κ',min:1,max:5,step:.5,v:1},{id:'V',label:'напряжение батареи, V',min:0,max:24,step:1,v:12}],
    update(t,dt,p){ const half=p.d*.4; P1.position.x=-half; P2.position.x=half; slab.visible=p.kap>1; slab.scale.x=Math.max(.05,(2*half-.1)); slab.material.opacity=.12+.06*p.kap;
      const E=p.V/(p.d)/p.kap; arrows.children.forEach((a,i)=>{ a.position.x=-half+.06; a.setLength(Math.max(.1,2*half-.15), .18, .12); a.visible=p.V>0; a.material && (a.line.material.opacity=1); a.line.material.color.set(C.cu); const s=.5+Math.min(1,E/6)*.5; a.cone.scale.setScalar(s); });
      signs.children.forEach(s=>{ s.position.set(s.userData.side*(half+.25), s.userData.y, s.userData.z); s.visible=p.V>0; }); scene.rotation.y=Math.sin(t*.3)*.25; },
    info:p=>{ const A=.01, Cc=p.kap*e0*A/(p.d*1e-3), Q=Cc*p.V; return `A = 100 cm². C = κε₀A/d = <b>${fmt(Cc*1e12)} pF</b> · Q = CV = ${fmt(Q*1e9)} nC · U = ½CV² = ${fmt(.5*Cc*p.V**2*1e9)} nJ`; } };
},

current(){
  const {scene,camera}=base([0,2,6.5]);
  const tube=new THREE.Mesh(new THREE.CylinderGeometry(.6,.6,9,32,1,true), new THREE.MeshStandardMaterial({color:C.cu,transparent:true,opacity:.18,side:THREE.DoubleSide,metalness:.5})); tube.rotation.z=Math.PI/2; scene.add(tube);
  const ions=new THREE.Group(); scene.add(ions);
  for(let i=0;i<40;i++){ const s=sph(.07,C.dim); s.position.set(-4+(i%10)*.9, -.35+Math.floor(i/10)*.25, ((i*7)%5-2)*.18); ions.add(s); }
  const el=[]; const eg=new THREE.SphereGeometry(.05,10,8), em=new THREE.MeshStandardMaterial({color:C.blue,emissive:C.blue,emissiveIntensity:.8});
  for(let i=0;i<160;i++){ const m=new THREE.Mesh(eg,em); m.position.set(Math.random()*9-4.5,(Math.random()-.5)*1, (Math.random()-.5)*1); m.userData.j=new THREE.Vector3(); scene.add(m); el.push(m); }
  const Iarrow=arrow(new THREE.Vector3(1,0,0), new THREE.Vector3(-1.2,1.1,0), 2.4, C.gold); scene.add(Iarrow); const lab=label('I','#ffc94a'); lab.position.set(1.5,1.1,0); scene.add(lab);
  return { scene, camera,
    controls:[{id:'V',label:'напряжение V, V',min:0,max:12,step:.5,v:6},{id:'R',label:'сопротивление R, Ω',min:1,max:12,step:.5,v:3},{id:'T',label:'температура (нагрев)',min:0,max:1,step:.05,v:0}],
    update(t,dt,p){ const Rt=p.R*(1+p.T), I=p.V/Rt, vd=I*.5;
      el.forEach(m=>{ m.position.x-=vd*dt; m.userData.j.set((Math.random()-.5),(Math.random()-.5),(Math.random()-.5)).multiplyScalar(.03+p.T*.05); m.position.add(m.userData.j); m.position.y=Math.max(-.5,Math.min(.5,m.position.y)); m.position.z=Math.max(-.5,Math.min(.5,m.position.z)); if(m.position.x<-4.5) m.position.x+=9; });
      ions.children.forEach((s,i)=>{ s.position.y+=Math.sin(t*30+i)*.004*p.T*5; s.material.color.setHSL(.05,.6*p.T,.3+.3*p.T); });
      Iarrow.visible=lab.visible=p.V>0; },
    info:p=>{ const Rt=p.R*(1+p.T), I=p.V/Rt; return `Синие точки — электроны (ползут против I). R = R₀(1+αΔT) = ${Rt.toFixed(2)} Ω · I = V/R = <b>${I.toFixed(2)} A</b> · P = I²R = ${(I*I*Rt).toFixed(2)} W`; } };
},

circuit(){
  const {scene,camera}=base([0,4.5,6.5]);
  const path=new THREE.CurvePath(); const pts=[[-3,0,-1.6],[3,0,-1.6],[3,0,1.6],[-3,0,1.6],[-3,0,-1.6]];
  for(let i=0;i<4;i++) path.add(new THREE.LineCurve3(new THREE.Vector3(...pts[i]),new THREE.Vector3(...pts[i+1])));
  scene.add(new THREE.Mesh(new THREE.TubeGeometry(path,200,.06,8,false), mat(C.cu,{metalness:.7,roughness:.3})));
  const bat=new THREE.Mesh(new THREE.BoxGeometry(.9,.6,.6), mat(0x2b2f36)); bat.position.set(-3,.1,0); scene.add(bat);
  const cap=new THREE.Mesh(new THREE.BoxGeometry(.3,.62,.62), mat(C.plus)); cap.position.set(-3,.1,-.45); scene.add(cap);
  const lb=label('ε, r','#fff',40); lb.position.set(-3.9,.5,0); scene.add(lb);
  const res=new THREE.Mesh(new THREE.CylinderGeometry(.18,.18,1.2,16), mat(0xd8c7a0)); res.rotation.z=Math.PI/2; res.position.set(0,0,-1.6); scene.add(res);
  for(let i=0;i<4;i++){ const b=new THREE.Mesh(new THREE.CylinderGeometry(.19,.19,.06,16), mat([0x8b4513,0x111111,0xff0000,C.gold][i])); b.rotation.z=Math.PI/2; b.position.set(-.35+i*.22,0,-1.6); scene.add(b);}
  const lr=label('R','#fff',44); lr.position.set(0,.6,-1.6); scene.add(lr);
  const bulb=sph(.35,0xfff4c0,{emissive:0xffd36b,emissiveIntensity:0,transparent:true,opacity:.9}); bulb.position.set(3,.35,0); scene.add(bulb);
  const glow=new THREE.PointLight(0xffd36b,0,6); glow.position.copy(bulb.position); scene.add(glow);
  const dots=[]; const dg=new THREE.SphereGeometry(.07,10,8), dm=new THREE.MeshStandardMaterial({color:C.gold,emissive:C.gold,emissiveIntensity:.8});
  for(let i=0;i<50;i++){ const m=new THREE.Mesh(dg,dm); m.userData.u=i/50; scene.add(m); dots.push(m); }
  return { scene, camera,
    controls:[{id:'E',label:'ЭДС ε, V',min:0,max:24,step:1,v:12},{id:'r',label:'внутреннее r, Ω',min:0,max:5,step:.5,v:1},{id:'R',label:'нагрузка R, Ω',min:.5,max:20,step:.5,v:5}],
    update(t,dt,p){ const I=p.E/(p.R+p.r), P=I*I*p.R;
      dots.forEach(m=>{ m.userData.u=(m.userData.u+I*dt*.03)%1; m.position.copy(path.getPointAt(1-m.userData.u)); });
      bulb.material.emissiveIntensity=Math.min(3,P/15); glow.intensity=Math.min(8,P/6); },
    info:p=>{ const I=p.E/(p.R+p.r); return `I = ε/(R+r) = <b>${I.toFixed(2)} A</b> · V клемм = ε − Ir = ${(p.E-I*p.r).toFixed(2)} V · P_R = ${(I*I*p.R).toFixed(1)} W · потери I²r = ${(I*I*p.r).toFixed(1)} W`; } };
},

lorentz(){
  const {scene,camera}=base([0,6,6]);
  const field=new THREE.Group(); scene.add(field);
  for(let i=-3;i<=3;i++) for(let j=-3;j<=3;j++){ field.add(arrow(new THREE.Vector3(0,1,0), new THREE.Vector3(i*1.1,-1.6,j*1.1), .9, 0x335566)); }
  const lb=label('B ↑','#4cc3ff',44); lb.position.set(3.8,0,-3.8); scene.add(lb);
  const p=sph(.14,C.plus,{emissive:C.plus,emissiveIntensity:.6}); scene.add(p);
  const trailN=300, tg=new THREE.BufferGeometry(); tg.setAttribute('position',new THREE.BufferAttribute(new Float32Array(trailN*3),3));
  const trail=new THREE.Line(tg,new THREE.LineBasicMaterial({color:C.gold})); scene.add(trail); const hist=[];
  const vA=arrow(new THREE.Vector3(1,0,0),new THREE.Vector3(),1,C.white), fA=arrow(new THREE.Vector3(1,0,0),new THREE.Vector3(),1,C.pink); scene.add(vA,fA);
  let ang=0;
  return { scene, camera,
    controls:[{id:'v',label:'скорость v',min:.5,max:3,step:.1,v:1.5},{id:'B',label:'поле B',min:.3,max:3,step:.1,v:1},{id:'s',label:'знак заряда (+1 / −1)',min:-1,max:1,step:2,v:1},{id:'vy',label:'скорость вдоль B (спираль)',min:0,max:1,step:.1,v:0}],
    update(t,dt,q){ const r=Math.min(3.2,q.v/q.B), w=q.v/r*q.s; ang+=w*dt;
      const y=((t*q.vy*.6)%3.2)-1.4; p.position.set(r*Math.cos(ang),q.vy?y:0,r*Math.sin(ang)); p.material.color.set(q.s>0?C.plus:C.minus);
      hist.push(p.position.clone()); if(hist.length>trailN) hist.shift(); const arr=tg.attributes.position.array; hist.forEach((h,i)=>{arr[i*3]=h.x;arr[i*3+1]=h.y;arr[i*3+2]=h.z;}); tg.setDrawRange(0,hist.length); tg.attributes.position.needsUpdate=true;
      const vdir=new THREE.Vector3(-Math.sin(ang),0,Math.cos(ang)).multiplyScalar(Math.sign(w)); vA.position.copy(p.position); vA.setDirection(vdir); vA.setLength(.9,.25,.15);
      fA.position.copy(p.position); fA.setDirection(p.position.clone().setY(0).negate().normalize()); fA.setLength(.3+q.B*.3,.25,.15); },
    info:q=>`Белая стрелка — v, розовая — сила F = qvB (всегда к центру ⟂ v → работы нет). r = mv/(qB): больше v → больше круг, больше B → меньше круг. Знак заряда меняет направление вращения.` };
},

loop(){
  const {scene,camera}=base([0,3,7]);
  const field=new THREE.Group(); scene.add(field);
  for(let i=-2;i<=2;i++) for(let j=-1;j<=1;j++) field.add(arrow(new THREE.Vector3(1,0,0), new THREE.Vector3(-3.6,i*.8,j*1.2), 7.2, 0x2f4c60));
  const lb=label('B →','#4cc3ff',44); lb.position.set(3.4,2,0); scene.add(lb);
  const rot=new THREE.Group(); scene.add(rot);
  const sq=new THREE.CurvePath(); const s=[[0,-1,-1.2],[0,1,-1.2],[0,1,1.2],[0,-1,1.2],[0,-1,-1.2]];
  for(let i=0;i<4;i++) sq.add(new THREE.LineCurve3(new THREE.Vector3(...s[i]),new THREE.Vector3(...s[i+1])));
  rot.add(new THREE.Mesh(new THREE.TubeGeometry(sq,120,.06,8,false), mat(C.cu,{metalness:.7})));
  const mu=arrow(new THREE.Vector3(1,0,0),new THREE.Vector3(),1.6,C.gold); rot.add(mu); const ml=label('μ','#ffc94a',50); ml.position.set(1.9,0,0); rot.add(ml);
  const f1=arrow(new THREE.Vector3(0,1,0),new THREE.Vector3(0,0,-1.2),1,C.pink), f2=arrow(new THREE.Vector3(0,-1,0),new THREE.Vector3(0,0,1.2),1,C.pink); rot.add(f1,f2);
  const dots=[]; for(let i=0;i<24;i++){ const m=sph(.05,C.gold,{emissive:C.gold}); m.userData.u=i/24; rot.add(m); dots.push(m);}
  let th=.3, om=0;
  return { scene, camera,
    controls:[{id:'I',label:'ток I',min:0,max:5,step:.5,v:2},{id:'B',label:'поле B',min:0,max:2,step:.1,v:1},{id:'motor',label:'мотор: коммутатор (0/1)',min:0,max:1,step:1,v:1}],
    update(t,dt,p){ const tq=p.motor? p.I*p.B*(Math.abs(Math.sin(th))+.15) : -p.I*p.B*Math.sin(th); om+=(tq*1.2-om*.5)*dt; th+=om*dt; rot.rotation.y=th;
      const L=.3+p.I*p.B*.3; f1.setLength(L,.2,.12); f2.setLength(L,.2,.12); f1.visible=f2.visible=p.I*p.B>0;
      dots.forEach(m=>{ m.userData.u=(m.userData.u+p.I*dt*.05)%1; m.position.copy(sq.getPointAt(m.userData.u)); }); },
    info:p=>`τ = NIAB·sinθ, сейчас θ ≈ ${((Math.abs(th*180/Math.PI))%360).toFixed(0)}° · μ = NIA (жёлтая стрелка) хочет встать вдоль B. Розовые стрелки — силы на стороны рамки: равны и противоположны → суммарная сила 0, но есть момент.` };
},

wire(){
  const {scene,camera}=base([0,4,7.5]);
  const w1=new THREE.Mesh(new THREE.CylinderGeometry(.08,.08,6,16), mat(C.cu,{metalness:.7})); w1.position.x=-1.2; scene.add(w1);
  const w2=w1.clone(); w2.position.x=1.2; scene.add(w2);
  const i1=arrow(new THREE.Vector3(0,1,0),new THREE.Vector3(-1.2,2,0),1,C.gold), i2=arrow(new THREE.Vector3(0,1,0),new THREE.Vector3(1.2,2,0),1,C.gold); scene.add(i1,i2);
  const rings=new THREE.Group(); scene.add(rings);
  const mk=(cx,sign,scale)=>{ const g=new THREE.Group(); [.45,.9,1.4].forEach((r,ri)=>{ for(let y=-1;y<=1;y++){ const ring=new THREE.Mesh(new THREE.TorusGeometry(r,.012,6,64),new THREE.MeshBasicMaterial({color:C.blue,transparent:true,opacity:.6/(ri+1)*scale})); ring.rotation.x=Math.PI/2; ring.position.set(cx,y*1.3,0); g.add(ring);
        for(let k2=0;k2<4;k2++){ const a=k2*Math.PI/2+ri; const cone=new THREE.Mesh(new THREE.ConeGeometry(.07,.18,8),new THREE.MeshBasicMaterial({color:C.blue})); cone.position.set(cx+r*Math.cos(a),y*1.3,r*Math.sin(a)); cone.userData={cx,r,a,y:y*1.3}; cone.lookAt(cx+r*Math.cos(a-sign*.1),y*1.3,r*Math.sin(a-sign*.1)); cone.rotateX(Math.PI/2); g.add(cone);} } }); return g; };
  const fa=arrow(new THREE.Vector3(1,0,0),new THREE.Vector3(-1.2,0,0),1,C.pink), fb=arrow(new THREE.Vector3(1,0,0),new THREE.Vector3(1.2,0,0),1,C.pink); scene.add(fa,fb);
  let last='';
  return { scene, camera,
    controls:[{id:'I1',label:'I₁, A',min:-10,max:10,step:1,v:10},{id:'I2',label:'I₂, A (минус = обратно)',min:-10,max:10,step:1,v:-5},{id:'d',label:'расстояние d, cm',min:5,max:40,step:1,v:20}],
    update(t,dt,p){ const half=Math.max(.5,p.d/20*1.2)/1; w1.position.x=-half; w2.position.x=half; i1.position.x=-half; i2.position.x=half;
      i1.setDirection(new THREE.Vector3(0,Math.sign(p.I1)||1,0)); i2.setDirection(new THREE.Vector3(0,Math.sign(p.I2)||1,0)); i1.visible=!!p.I1; i2.visible=!!p.I2;
      const key=[p.I1,p.I2,half].join(); if(key!==last){ last=key; rings.clear(); if(p.I1) rings.add(mk(-half,Math.sign(p.I1),Math.abs(p.I1)/10)); if(p.I2) rings.add(mk(half,Math.sign(p.I2),Math.abs(p.I2)/10)); }
      rings.rotation.y=0; rings.children.forEach((g,gi)=>g.children.forEach(o=>{ if(o.userData.r){ } }));
      const att=p.I1*p.I2>0, L=Math.min(1.5,.2+Math.abs(p.I1*p.I2)/60); fa.position.set(-half,0,0); fb.position.set(half,0,0);
      fa.setDirection(new THREE.Vector3(att?1:-1,0,0)); fb.setDirection(new THREE.Vector3(att?-1:1,0,0)); fa.setLength(L,.22,.14); fb.setLength(L,.22,.14); fa.visible=fb.visible=!!(p.I1*p.I2);
      scene.rotation.y=Math.sin(t*.25)*.4; },
    info:p=>{ const d=p.d/100, B1=mu0*Math.abs(p.I1)/(2*Math.PI*d), F=mu0*Math.abs(p.I1*p.I2)/(2*Math.PI*d); return `B₁ у провода 2 = μ₀I₁/(2πd) = <b>${fmt(B1)} T</b> · F/L = μ₀I₁I₂/(2πd) = ${fmt(F)} N/m · ${p.I1*p.I2>0?'токи в одну сторону → притяжение':p.I1*p.I2<0?'токи навстречу → отталкивание':'—'}`; } };
},

faraday(){
  const {scene,camera}=base([0,3,7.5]);
  const helix=new THREE.Curve(); helix.getPoint=function(u){ const a=u*Math.PI*2*8; return new THREE.Vector3(-.8+u*1.6, Math.cos(a)*.9, Math.sin(a)*.9); };
  const coilM=mat(C.cu,{metalness:.7,emissive:C.cu,emissiveIntensity:0}); const coil=new THREE.Mesh(new THREE.TubeGeometry(helix,400,.05,8,false),coilM); scene.add(coil);
  const mag=new THREE.Group(); const n=new THREE.Mesh(new THREE.BoxGeometry(1,.6,.6),mat(0xe8453c)), s=new THREE.Mesh(new THREE.BoxGeometry(1,.6,.6),mat(0x3d6dff)); n.position.x=-.5; s.position.x=.5; mag.add(n,s);
  const nl=label('N'), sl=label('S'); nl.position.set(-.5,.5,0); sl.position.set(.5,.5,0); mag.add(nl,sl); scene.add(mag);
  // galvanometer
  const g=new THREE.Group(); g.position.set(0,-1.2,1.8); scene.add(g);
  const dial=new THREE.Mesh(new THREE.CylinderGeometry(.8,.8,.08,40,1,false,0,Math.PI), mat(0xf2efe6)); dial.rotation.x=Math.PI/2; dial.rotation.z=-Math.PI/2; g.add(dial);
  const needle=new THREE.Mesh(new THREE.BoxGeometry(.03,.7,.03), mat(C.pink)); needle.geometry.translate(0,.35,0); needle.position.z=.06; g.add(needle);
  const gl=label('ε','#101820',48); gl.position.set(0,.45,.1); g.add(gl);
  let prevX=null, prevF=0, emf=0;
  return { scene, camera,
    controls:[{id:'sp',label:'скорость магнита',min:0,max:3,step:.1,v:1.2},{id:'N',label:'число витков N',min:2,max:16,step:2,v:8},{id:'flip',label:'перевернуть магнит (0/1)',min:0,max:1,step:1,v:0}],
    update(t,dt,p){ const x=2.6+1.9*Math.sin(t*p.sp); mag.position.x=-x+0; mag.rotation.y=p.flip?Math.PI:0;
      const d=Math.abs(mag.position.x)+.3, flux=(p.flip?-1:1)*1/(d*d*d); const dF=(flux-prevF)/Math.max(dt,1e-3); prevF=flux; emf+= (-p.N*dF*.05-emf)*.2;
      needle.rotation.z=Math.max(-1.3,Math.min(1.3,emf*.9)); coilM.emissiveIntensity=Math.min(1.5,Math.abs(emf)*.8); },
    info:p=>`ε = −N·dΦ/dt. Стрелка отклоняется, только пока магнит ДВИЖЕТСЯ. Подлетает — стрелка в одну сторону, улетает — в другую (Ленц). Больше витков или скорость → больше ЭДС. Скорость 0 → ε = 0.` };
},

inductor(){
  const {scene,camera}=base([0,2.5,7.5]);
  const helix=new THREE.Curve(); helix.getPoint=u=>{ const a=u*Math.PI*2*10; return new THREE.Vector3(-1.8+u*3.6, Math.cos(a)*.7+1, Math.sin(a)*.7); };
  scene.add(new THREE.Mesh(new THREE.TubeGeometry(helix,500,.05,8,false),mat(C.cu,{metalness:.7})));
  const core=new THREE.Group(); scene.add(core);
  for(let i=0;i<5;i++){ const a=arrow(new THREE.Vector3(1,0,0),new THREE.Vector3(-2.2,1+(i-2)*.22,0),4.4,C.blue); core.add(a); }
  const graph=new THREE.Group(); graph.position.set(-2.5,-1.7,0); scene.add(graph);
  const ax=new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0,1.6,0),new THREE.Vector3(0,0,0),new THREE.Vector3(5,0,0)]),new THREE.LineBasicMaterial({color:0x8899aa})); graph.add(ax);
  const N=200, cg=new THREE.BufferGeometry(); cg.setAttribute('position',new THREE.BufferAttribute(new Float32Array(N*3),3)); const curve=new THREE.Line(cg,new THREE.LineBasicMaterial({color:C.gold})); graph.add(curve);
  const dot=sph(.08,C.pink,{emissive:C.pink}); graph.add(dot);
  const bl=label('ε_L','#ff3d7f',40); bl.position.set(2.4,2,0); scene.add(bl);
  const back=arrow(new THREE.Vector3(-1,0,0),new THREE.Vector3(2.2,2,0),1,C.pink); scene.add(back);
  return { scene, camera,
    controls:[{id:'L',label:'индуктивность L, H',min:.1,max:2,step:.1,v:.5},{id:'R',label:'сопротивление R, Ω',min:1,max:20,step:1,v:10}],
    update(t,dt,p){ const tau=p.L/p.R, T=Math.max(6*tau,.6), tm=(t%(2*T)); const on=tm<T; const I=on?1-Math.exp(-tm/tau):Math.exp(-(tm-T)/tau);
      const arr=cg.attributes.position.array; for(let i=0;i<N;i++){ const tt=i/(N-1)*2*T; const v=tt<T?1-Math.exp(-tt/tau):Math.exp(-(tt-T)/tau); arr[i*3]=i/(N-1)*5; arr[i*3+1]=v*1.4; arr[i*3+2]=0; } cg.attributes.position.needsUpdate=true;
      dot.position.set(tm/(2*T)*5, I*1.4, 0); core.children.forEach(a=>{ a.setLength(Math.max(.2,I*4.4),.25,.15); a.position.x=-2.2; });
      const dIdt=on?Math.exp(-tm/tau)/tau:-Math.exp(-(tm-T)/tau)/tau; back.setDirection(new THREE.Vector3(dIdt>0?-1:1,0,0)); back.setLength(.3+Math.min(1.4,Math.abs(dIdt)*tau*1.2),.25,.15); },
    info:p=>`τ = L/R = <b>${(p.L/p.R).toFixed(3)} s</b>. Жёлтый график — ток I(t): растёт плавно (катушка = «инерция» тока), при выключении плавно падает. Розовая стрелка ε_L всегда против изменения тока.` };
},

ac(){
  const {scene,camera}=base([0,0,9]); scene.children.filter(o=>o.isGridHelper).forEach(o=>o.visible=false);
  const circle=new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({length:65},(_,i)=>new THREE.Vector3(Math.cos(i/64*Math.PI*2)*1.5-3.2,Math.sin(i/64*Math.PI*2)*1.5,0))),new THREE.LineBasicMaterial({color:0x3a4b58})); scene.add(circle);
  const O=new THREE.Vector3(-3.2,0,0);
  const vA=arrow(new THREE.Vector3(1,0,0),O,1.5,C.cu), iA=arrow(new THREE.Vector3(1,0,0),O,1.1,C.blue); scene.add(vA,iA);
  const axis=new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-1.4,0,0),new THREE.Vector3(4.6,0,0)]),new THREE.LineBasicMaterial({color:0x3a4b58})); scene.add(axis);
  const N=200; const mk=c=>{ const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(N*3),3)); const l=new THREE.Line(g,new THREE.LineBasicMaterial({color:c})); scene.add(l); return g; };
  const gv=mk(C.cu), gi=mk(C.blue);
  const lv=label('V','#e0793f',48), li=label('I','#4cc3ff',48); scene.add(lv,li);
  return { scene, camera,
    controls:[{id:'mode',label:'элемент: 0 = R, 1 = L, 2 = C',min:0,max:2,step:1,v:1},{id:'f',label:'скорость вращения (частота)',min:.1,max:1.5,step:.05,v:.4}],
    update(t,dt,p){ const w=p.f*2*Math.PI, ph=[0,-Math.PI/2,Math.PI/2][p.mode]; const a=w*t;
      vA.setDirection(new THREE.Vector3(Math.cos(a),Math.sin(a),0)); iA.setDirection(new THREE.Vector3(Math.cos(a+ph),Math.sin(a+ph),0));
      lv.position.set(-3.2+Math.cos(a)*1.85,Math.sin(a)*1.85,0); li.position.set(-3.2+Math.cos(a+ph)*1.4,Math.sin(a+ph)*1.4,0);
      const A=gv.attributes.position.array, B=gi.attributes.position.array;
      for(let i=0;i<N;i++){ const x=-1.2+i/(N-1)*5.8, tt=a-(i/(N-1))*Math.PI*3; A[i*3]=x;A[i*3+1]=Math.sin(tt)*1.5;A[i*3+2]=0; B[i*3]=x;B[i*3+1]=Math.sin(tt+ph)*1.1;B[i*3+2]=0; }
      gv.attributes.position.needsUpdate=gi.attributes.position.needsUpdate=true; },
    info:p=>['<b>R</b>: ток и напряжение в фазе. P = I²R.','<b>L</b>: напряжение (оранж.) ОПЕРЕЖАЕТ ток (синий) на 90°. X_L = ωL — растёт с частотой. ELI.','<b>C</b>: ток (синий) ОПЕРЕЖАЕТ напряжение на 90°. X_C = 1/(ωC) — падает с частотой. ICE.'][p.mode] };
},

wave(){
  const {scene,camera}=base([4.5,3,7]); const N=36;
  const E=[], B=[]; for(let i=0;i<N;i++){ const x=-5+i*10/N; const e=arrow(new THREE.Vector3(0,1,0),new THREE.Vector3(x,0,0),1,C.plus), b=arrow(new THREE.Vector3(0,0,1),new THREE.Vector3(x,0,0),1,C.blue); scene.add(e,b); E.push(e); B.push(b); }
  scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-5.4,0,0),new THREE.Vector3(5.6,0,0)]),new THREE.LineBasicMaterial({color:0x8899aa})));
  const le=label('E','#ff5a4e'), lb=label('B','#4cc3ff'), lc=label('c →','#ffc94a',44); le.position.set(-5.4,1.6,0); lb.position.set(-5.4,0,1.6); lc.position.set(5.2,.5,0); scene.add(le,lb,lc);
  return { scene, camera,
    controls:[{id:'lam',label:'длина волны λ (усл.)',min:1.5,max:8,step:.1,v:4},{id:'amp',label:'амплитуда E₀',min:.3,max:2,step:.1,v:1.4}],
    update(t,dt,p){ const kk=2*Math.PI/p.lam, w=kk*1.2; for(let i=0;i<N;i++){ const x=E[i].position.x, v=Math.sin(kk*x-w*t)*p.amp; const s=Math.sign(v)||1, L=Math.max(.02,Math.abs(v));
      E[i].setDirection(new THREE.Vector3(0,s,0)); E[i].setLength(L,Math.min(.2,L*.4),.1); B[i].setDirection(new THREE.Vector3(0,0,s)); B[i].setLength(L*.8,Math.min(.2,L*.4),.1); } },
    info:p=>`E ⟂ B ⟂ направлению движения — волна поперечная. E/B = c, c = λf = 3×10⁸ m/s. Короче λ → выше f → больше энергия (к рентгену и гамма).` };
}
};

/* ============ КАРТА МИРА (circuit board) ============ */
export function makeMap(levels, state){
  const scene=new THREE.Scene(); scene.fog=new THREE.Fog(0x0b1318, 14, 34);
  scene.add(new THREE.HemisphereLight(0xcfe8ff,0x10202a,1)); const dl=new THREE.DirectionalLight(0xffffff,1.6); dl.position.set(-6,12,8); scene.add(dl);
  const camera=new THREE.PerspectiveCamera(42,1,.1,100);
  const board=new THREE.Mesh(new THREE.BoxGeometry(30,.4,16), mat(0x14262e,{roughness:.8})); board.position.y=-.4; scene.add(board);
  // decorative traces
  const deco=new THREE.Group(); scene.add(deco);
  for(let i=0;i<40;i++){ const len=1+Math.random()*4, t=new THREE.Mesh(new THREE.BoxGeometry(len,.02,.06), mat(0x24414c)); t.position.set((Math.random()-.5)*28,-.19,(Math.random()-.5)*15); t.rotation.y=Math.random()>.5?0:Math.PI/2; deco.add(t);}
  const n=levels.length+1; const pts=[];
  for(let i=0;i<n;i++){ const x=-12+i*24/(n-1); const z=Math.sin(i*.9)*3.2+(i%2?1:-1)*.6; pts.push(new THREE.Vector3(x,0,z)); }
  const curve=new THREE.CatmullRomCurve3(pts);
  const trace=new THREE.Mesh(new THREE.TubeGeometry(curve,400,.12,8,false), mat(C.cu,{metalness:.8,roughness:.25})); scene.add(trace);
  const nodes=[]; const pulse=sph(.22,0xfff0c0,{emissive:0xffd36b,emissiveIntensity:2}); scene.add(pulse); const pl=new THREE.PointLight(0xffc070,6,5); pulse.add(pl);
  pts.forEach((p,i)=>{
    const boss=i===n-1; const lv=levels[i];
    const g=new THREE.Group(); g.position.copy(p); scene.add(g);
    const chip=boss? new THREE.Mesh(new THREE.IcosahedronGeometry(1.1,0), mat(C.pink,{metalness:.4,emissive:C.pink,emissiveIntensity:.3,flatShading:true}))
                   : new THREE.Mesh(new THREE.CylinderGeometry(.75,.85,.5,lv.world==='E'?6:8), mat(0x555f66,{metalness:.5}));
    chip.position.y=boss?1.3:.25; g.add(chip);
    const ring=new THREE.Mesh(new THREE.TorusGeometry(boss?1.6:1.05,.05,8,48), new THREE.MeshBasicMaterial({color:C.gold,transparent:true,opacity:0})); ring.rotation.x=Math.PI/2; ring.position.y=.05; g.add(ring);
    const stars=new THREE.Group(); g.add(stars);
    for(let s=0;s<3;s++){ const st=new THREE.Mesh(new THREE.OctahedronGeometry(.13,0), mat(C.gold,{emissive:C.gold,emissiveIntensity:.6})); st.position.set((s-1)*.38,.85,0); stars.add(st);}
    nodes.push({g,chip,ring,stars,boss,i});
  });
  const t0=performance.now();
  function refresh(st){ nodes.forEach(nd=>{ const id=nd.boss?'boss':levels[nd.i].id, s=st.levels[id]||{}, open=nd.boss? true : (nd.i===0||levels.slice(0,nd.i).every(l=>(st.levels[l.id]||{}).stars>=1)||true);
      const done=(s.stars||0); if(!nd.boss) nd.chip.material.color.set(done>=1? (levels[nd.i].world==='E'?C.cu:C.blue) : 0x55626b);
      nd.chip.material.emissive?.set(done>=1?(nd.boss?C.pink:levels[nd.i]?.world==='E'?C.cu:C.blue):0x000000); if(!nd.boss) nd.chip.material.emissiveIntensity=done>=1?.25:0;
      nd.stars.children.forEach((x,j)=>x.visible=j<done); nd.ring.material.opacity= (id===st.next)?.9:0; }); }
  refresh(state);
  return { scene, camera, nodes, curve, refresh,
    update(t,w,h,hover){ const aspect=w/h; const far=aspect<1.1; camera.position.set(0, far?26:17, far?14:11); camera.fov=far?55:42; camera.aspect=aspect; camera.updateProjectionMatrix(); camera.lookAt(0,0,far?0:1.2);
      const u=(t*.06)%1; pulse.position.copy(curve.getPointAt(u)).add(new THREE.Vector3(0,.15,0));
      nodes.forEach((nd,i)=>{ nd.chip.rotation.y=t*(nd.boss?.6:.25)+i; nd.chip.position.y=(nd.boss?1.3:.25)+Math.sin(t*2+i)*.06+(hover===i?.35:0); nd.ring.scale.setScalar(1+.08*Math.sin(t*4)); nd.stars.rotation.y=t; }); }
  };
}
