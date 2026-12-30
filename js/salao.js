// O Salão do Gigante: um lugar escuro embaixo da terra, com salas cheias de caveiras até o trono.
import * as THREE from 'three';
import { loadProp, prop } from './rigs.js';
import { fire, dropFire } from './fogo.js';
import { SALAO, noSalaoEscuro } from './salaoarea.js';
export { SALAO, noSalaoEscuro };

const X = SALAO.x, Z = SALAO.z;
// salas em sequência, indo para "o fundo" (z menor). meia = metade da largura
export const SALAS = [
  { z0:0, z1:-22, meia:12, bichos:[['esq',-6,-14],['esq',0,-17],['esq',6,-14]] },
  { z0:-22, z1:-46, meia:13, bichos:[['esq',-8,-32],['esq',-3,-39],['esq',3,-39],['esq',8,-32]] },
  { z0:-46, z1:-70, meia:13, bichos:[['esq',-7,-58],['guer',0,-63],['esq',7,-58],['esq',0,-53]] },
  { z0:-70, z1:-112, meia:18, bichos:[['gigante',0,-97]] },
];
export const ENTRADA = { x:X, z:Z - 4 }, SAIDA = { x:X, z:Z - 1.2 }, TRONO = { x:X, z:Z - 106 };
export const ESPERA = 600000;   // o gigante leva 10 minutos para voltar
export const load = () => Promise.all(['gigante', 'espada', 'trono', 'bau'].map(loadProp));
export const salaDe = z => SALAS.findIndex(s => z - Z <= s.z0 && z - Z > s.z1);

function canvasTex(size, draw, rep){ const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (rep) t.repeat.set(...rep); t.colorSpace = THREE.SRGBColorSpace; return t; }
let seed = 5; const rnd = () => (seed = (seed*16807) % 2147483647)/2147483647;
const pisoTex = (x, S) => { x.fillStyle = '#0b0a0e'; x.fillRect(0,0,S,S); const n = 4, q = S/n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++){ const v = 26 + rnd()*16; x.fillStyle = `rgb(${v},${v*.94},${v*1.08})`; x.fillRect(i*q+3, j*q+3, q-6, q-6);
    for (let k = 0; k < 60; k++){ x.fillStyle = `rgba(0,0,0,${rnd()*.3})`; x.fillRect(i*q+rnd()*q, j*q+rnd()*q, 2+rnd()*5, 2+rnd()*3); } } };
const fendaTex = (x, S) => { x.fillStyle = '#000'; x.fillRect(0,0,S,S); x.lineCap = 'round';
  for (let k = 0; k < 7; k++){ let px = rnd()*S, py = rnd()*S, a = rnd()*6.28; const pts = [[px,py]]; for (let i = 0; i < 9; i++){ a += (rnd()-.5)*1.4; px += Math.cos(a)*14; py += Math.sin(a)*14; pts.push([px,py]); }
    for (const [w, col] of [[9,'rgba(255,170,0,.18)'],[4,'rgba(255,190,30,.6)'],[1.5,'#ffefae']]){ x.strokeStyle = col; x.lineWidth = w; x.beginPath(); pts.forEach(([a,b], i) => i ? x.lineTo(a,b) : x.moveTo(a,b)); x.stroke(); } } };
const muroTex = (x, S) => { x.fillStyle = '#08070a'; x.fillRect(0,0,S,S); const h = S/6;
  for (let j = 0; j < 6; j++) for (let i = -1; i < 4; i++){ const w = S/4, v = 30 + rnd()*20; x.fillStyle = `rgb(${v},${v*.9},${v})`; x.fillRect(i*w + (j%2)*w/2 + 3, j*h + 3, w - 6, h - 6); x.fillStyle = 'rgba(255,255,255,.05)'; x.fillRect(i*w + (j%2)*w/2 + 3, j*h + 3, w - 6, 3); } };
let brilhoTex = null;
const brilho = () => brilhoTex ||= canvasTex(64, x => { const g = x.createRadialGradient(32,32,0,32,32,32); g.addColorStop(0,'rgba(255,255,255,1)'); g.addColorStop(1,'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0,0,64,64); });
function sprite(color, size, op = .6){ const s = new THREE.Sprite(new THREE.SpriteMaterial({ map:brilho(), color, transparent:true, opacity:op, depthWrite:false, blending:THREE.AdditiveBlending })); s.scale.setScalar(size); return s; }

export function criarSalao(scene){
  const g = new THREE.Group(); g.position.set(X, 0, Z); g.visible = false; scene.add(g);
  const solids = [], portas = [], divisorias = [], luzes = [];
  const muro = canvasTex(256, muroTex), matMuro = (w, h) => { const t = muro.clone(); t.repeat.set(w/6, h/6); t.needsUpdate = true; return new THREE.MeshStandardMaterial({ map:t, color:0xb9a8b4, roughness:.95 }); };
  // chão escuro com rachaduras que brilham
  const piso = canvasTex(512, pisoTex, [9, 24]), fenda = canvasTex(256, fendaTex, [3.2, 8]);
  const chao = new THREE.Mesh(new THREE.PlaneGeometry(40, 116).rotateX(-Math.PI/2), new THREE.MeshStandardMaterial({ map:piso, emissiveMap:fenda, emissive:0xffc23a, emissiveIntensity:1.5, roughness:.55, metalness:.25 }));
  chao.position.set(0, 0, -56); chao.receiveShadow = true; g.add(chao);
  // parede: caixa que também vira sólido (sem topo = não dá para subir)
  function parede(x, z, w, d, h = 9, list = solids){
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), matMuro(Math.max(w, d), h)); m.position.set(x, h/2, z); m.receiveShadow = true; g.add(m);
    list.push({ x:X + x, z:Z + z, box:[w/2, d/2], r:Math.hypot(w, d)/2, nocam:true }); return m;
  }
  parede(0, 1, 26, 1.2);
  SALAS.forEach((s, i) => {
    const meio = (s.z0 + s.z1)/2, len = s.z0 - s.z1;
    for (const lado of [-1, 1]) parede(lado*(s.meia + .6), meio, 1.2, len);
    if (i < 3){   // divisória com passagem no meio
      const viz = Math.max(s.meia, SALAS[i+1].meia), w = viz - 3.5, muros = [-1, 1].map(l => parede(l*(3.5 + w/2), s.z1, w, 1.4, 5.5));
      divisorias.push({ z:s.z1, muros });
      const grade = new THREE.Group(), ferro = new THREE.MeshStandardMaterial({ color:0x3a3440, metalness:.7, roughness:.4, emissive:0x2a1200 });
      for (let k = -3; k <= 3; k++){ const b = new THREE.Mesh(new THREE.CylinderGeometry(.13, .13, 5, 8), ferro); b.position.set(k*1.05, 2.5, s.z1); grade.add(b); }
      for (const y of [1.2, 3.8]){ const b = new THREE.Mesh(new THREE.BoxGeometry(7, .18, .18), ferro); b.position.set(0, y, s.z1); grade.add(b); }
      g.add(grade); portas.push({ i, grade, solid:{ x:X, z:Z + s.z1, box:[3.6, .5], r:3.7, nocam:true }, aberta:false });
    }
    // pilares e braseiros
    for (const lado of [-1, 1]) for (const f of [.28, .75]){
      const x = lado*(s.meia - 2.2), z = s.z0 - len*f, h = i === 3 ? 10 : 7;
      const p = new THREE.Mesh(new THREE.CylinderGeometry(.75, .95, h, 8), matMuro(5, h)); p.position.set(x, h/2, z); p.castShadow = p.receiveShadow = true; g.add(p); solids.push({ x:X + x, z:Z + z, r:1, nocam:true });
    }
    for (const lado of [-1, 1]){
      const x = lado*(s.meia - 1.6), z = meio, taca = new THREE.Mesh(new THREE.CylinderGeometry(.75, .35, .5, 10), new THREE.MeshStandardMaterial({ color:0x2a232c, metalness:.6, roughness:.5 }));
      const pe = new THREE.Mesh(new THREE.CylinderGeometry(.16, .26, 1.3, 8), taca.material); pe.position.set(x, .65, z); taca.position.set(x, 1.5, z); g.add(pe, taca); solids.push({ x:X + x, z:Z + z, r:.8, nocam:true });
      fire(g, x, 1.65, z, 1.25, 1.9, 0xffe27a, 0xc07a00); const s2 = sprite(0xffb020, 5, .35); s2.position.set(x, 2.2, z); g.add(s2);
    }
    const l = new THREE.PointLight(0xffb438, i === 3 ? 60 : 50, i === 3 ? 42 : 30, 1.6); l.position.set(0, 7, meio); g.add(l); luzes.push(l);
  });
  parede(0, -112.6, 38, 1.2, 12);
  // o trono, no fundo
  const trono = prop('trono').scene.clone(); trono.scale.setScalar(12); trono.position.set(0, 0, -107); g.add(trono); solids.push({ x:X, z:Z - 107, box:[5, 4], r:6.5, nocam:true });
  const aura = new THREE.PointLight(0xffb020, 60, 24, 1.5); aura.position.set(0, 5, -100); g.add(aura);
  // saída: um arco azul atrás de quem entra
  const arco = new THREE.Mesh(new THREE.TorusGeometry(2, .28, 8, 24, Math.PI), new THREE.MeshBasicMaterial({ color:0xffc23a })); arco.position.set(0, .1, .2); g.add(arco);
  const véu = sprite(0xffb020, 5, .4); véu.position.set(0, 1.6, .1); g.add(véu);

  // a luz que sai da armadura do Gigante: é ela que ilumina a sala dele
  const dele = new THREE.PointLight(0xffb020, 0, 30, 1.3); g.add(dele);
  let escuro = false;
  // escuro: sem luz de fora, só o dourado do chão, dos braseiros, do Gigante e dos golpes. Claro: versão do PC fraco.
  function escurece(on){
    if (on === escuro) return; escuro = on;
    luzes.forEach((l, i) => l.intensity = on ? (i === 3 ? 0 : 38) : (i === 3 ? 60 : 50));
    chao.material.emissiveIntensity = on ? 2.1 : 1.5; chao.material.color.setScalar(on ? .55 : 1);
  }

  // ---------- efeitos ----------
  const fx = new THREE.Group(); scene.add(fx);
  const orbs = [], waves = [], orbGeo = new THREE.SphereGeometry(.16, 10, 8), orbMat = new THREE.MeshBasicMaterial({ color:0xffdc6a });
  let premio = null, bau = null, perola = null;
  function ondaChoque(x, z, r, cor = 0xffa020){
    const m = new THREE.Mesh(new THREE.RingGeometry(.82, 1, 48).rotateX(-Math.PI/2), new THREE.MeshBasicMaterial({ color:cor, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, side:THREE.DoubleSide }));
    m.position.set(x, .12, z); fx.add(m); waves.push({ m, t:0, r, dur:.55 });
  }
  function orbes(x, y, z, n = 26){
    for (let i = 0; i < n; i++){ const m = new THREE.Mesh(orbGeo, orbMat); m.add(sprite(0xffb020, 1.1, .7)); m.position.set(x, y, z); fx.add(m);
      orbs.push({ m, t:-i*.025, v:new THREE.Vector3((Math.random()-.5)*9, 4 + Math.random()*7, (Math.random()-.5)*9) }); }
  }
  // cilindro de luz onde a espada se refaz
  function cilindro(x, z, item){
    const c = new THREE.Group(); c.position.set(x, 0, z);
    const mat = new THREE.ShaderMaterial({ transparent:true, depthWrite:false, side:THREE.DoubleSide, blending:THREE.AdditiveBlending, uniforms:{ uT:{ value:0 }, uK:{ value:0 } },
      vertexShader:'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader:`varying vec2 vUv; uniform float uT; uniform float uK;
        void main(){ float s = .5 + .5*sin(vUv.x*75. + sin(vUv.y*9. - uT*3.)*2.); float a = (1. - vUv.y)*(.28 + .3*s*s) + smoothstep(.05, 0., vUv.y)*.5; gl_FragColor = vec4(vec3(1.,.72,.16)*a*uK*1.3, a*uK); }` });
    const tubo = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 5.5, 40, 1, true), mat); tubo.position.y = 2.75; c.add(tubo);
    const espada = prop('espada').scene.clone(); espada.scale.setScalar(2.4); espada.position.y = .4; c.add(espada);
    const base = sprite(0xffb020, 4, .5); base.position.y = .2; c.add(base);
    fx.add(c); premio = { c, mat, espada, item, t:0, x, z };
  }
  function abreBau(){
    if (bau) return; const m = prop('bau').scene.clone(); m.scale.setScalar(2.4); m.position.set(TRONO.x, 0, TRONO.z + 5.5); fx.add(m);
    const s = sprite(0xffd24a, 5, .5); s.position.set(TRONO.x, 1.6, TRONO.z + 5.5); fx.add(s);
    bau = { m, s, x:TRONO.x, z:TRONO.z + 5.5, aberto:false, t:0 };
  }
  function soltaPerola(x, z){
    const m = new THREE.Mesh(new THREE.SphereGeometry(.32, 20, 16), new THREE.MeshStandardMaterial({ color:0xf4ecff, metalness:.4, roughness:.12, emissive:0x7a5ab0 })); m.add(sprite(0xc9a8ff, 1.8, .8)); m.position.set(x, .5, z); fx.add(m); perola = { m, x, z, t:0 };
  }
  function limpa(){ for (const o of [...fx.children]) fx.remove(o); orbs.length = waves.length = 0; premio = bau = perola = null; }

  return { group:g, solids, portas, on:false, ondaChoque, orbes, cilindro, abreBau, soltaPerola, limpa,
    get premio(){ return premio; }, get bau(){ return bau; }, get perola(){ return perola; },
    tiraPremio(){ if (premio){ fx.remove(premio.c); premio = null; } }, comePerola(){ if (perola){ fx.remove(perola.m); perola = null; } },
    abre(i){ const p = portas[i]; if (!p || p.aberta) return false; p.aberta = true; return true; },
    fecha(){ for (const p of portas){ p.aberta = false; p.grade.position.y = 0; } },
    paredes(){ return solids.concat(portas.filter(p => !p.aberta).map(p => p.solid)); },
    // a câmera fica dentro do salão e a divisória que taparia a visão some
    camera(cam, pz){
      const i = Math.max(0, salaDe(pz)), meia = SALAS[i].meia - .7;
      cam.x = THREE.MathUtils.clamp(cam.x, X - meia, X + meia); cam.z = THREE.MathUtils.clamp(cam.z, Z - 111.5, Z + .2); cam.y = Math.min(cam.y, 11);
      for (const d of divisorias){ const tapa = pz - Z < d.z && cam.z - Z > d.z; for (const m of d.muros) m.visible = !tapa; portas[divisorias.indexOf(d)].grade.visible = !tapa; }
    },
    escurece,
    foco(e){ dele.intensity = e && escuro ? 45 : 0; if (e) dele.position.set(e.x - X, 5, e.z - Z + 2); },
    update(t, dt, p){
      for (const q of portas) if (q.aberta && q.grade.position.y > -5.2) q.grade.position.y -= dt*4;
      for (let i = waves.length - 1; i >= 0; i--){ const w = waves[i]; w.t += dt; const k = w.t/w.dur; w.m.scale.setScalar(.5 + w.r*Math.min(1, k)); w.m.material.opacity = 1 - k; if (k >= 1){ fx.remove(w.m); waves.splice(i, 1); } }
      let chegaram = 0;
      for (let i = orbs.length - 1; i >= 0; i--){ const o = orbs[i]; o.t += dt; if (o.t < 0) continue;
        if (o.t < .7){ o.v.y -= 16*dt; o.m.position.addScaledVector(o.v, dt); if (o.m.position.y < .3){ o.m.position.y = .3; o.v.y *= -.5; } }
        else { const d = new THREE.Vector3(p.x, 1.2, p.z).sub(o.m.position), l = d.length(); o.m.position.addScaledVector(d.normalize(), Math.min(l, dt*(8 + o.t*14))); if (l < .7){ fx.remove(o.m); orbs.splice(i, 1); chegaram++; } } }
      if (premio){ const q = premio; q.t += dt; q.mat.uniforms.uT.value = t; q.mat.uniforms.uK.value = Math.min(1, q.t/1.2); q.espada.rotation.y = t*1.6; q.espada.position.y = .35 + Math.min(1, q.t/1.6)*.5 + Math.sin(t*2)*.08; q.espada.scale.setScalar(2.4*Math.min(1, q.t/1.4)); }
      if (bau){ bau.t += dt; bau.s.material.opacity = bau.aberto ? .15 : .35 + Math.sin(t*3)*.15; }
      if (perola){ perola.t += dt; perola.m.position.y = .5 + Math.sin(t*3)*.12; }
      aura.intensity = (escuro ? 14 : 50) + Math.sin(t*2)*(escuro ? 4 : 12);
      return chegaram;
    },
    dispose(){ dropFire(g); limpa(); },
  };
}
