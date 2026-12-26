// Efeitos do dash e do golpe pesado: anel de vento, riscos de velocidade e estalo do impacto.
import * as THREE from 'three';
import { glow } from './world.js';

let scene = null; const live = [];
const ringGeo = new THREE.TorusGeometry(1, .035, 6, 40), haloGeo = new THREE.TorusGeometry(1, .012, 5, 40), lineGeo = new THREE.BoxGeometry(.035, .035, 1);
const flat = o => new THREE.MeshBasicMaterial({ color:0xffffff, transparent:true, depthWrite:false, opacity:o, blending:THREE.AdditiveBlending });
export const initFx = s => { scene = s; };
let amount = 1;   // quantos efeitos pequenos aparecem (cai no gráfico Baixa e Média)
export const setFxAmount = k => { amount = k; };
export const fxCount = () => live.length;
function add(obj, life, tick){ scene.add(obj); live.push({ obj, life, max:life, tick }); }
// anel aberto de frente para a direção do movimento
export function burst(x, y, z, angle, size = 1.6){
  for (const [geo, k, o] of [[ringGeo, 1, .8], [haloGeo, 1.45, .5]]){ const m = new THREE.Mesh(geo, flat(o)); m.position.set(x, y, z); m.rotation.y = angle;
    add(m, .28, t => { m.scale.setScalar(size*k*(.35 + .9*(1 - (1-t)*(1-t)))); m.material.opacity = o*(1-t); }); }
}
export function streak(x, y, z, angle, length = 2.2){
  if (Math.random() > amount) return;
  const m = new THREE.Mesh(lineGeo, flat(.75)); m.rotation.y = angle; if (Math.random() < .6) m.material.color.set(0x9fd8ff); length *= .6 + Math.random()*.8; y += (Math.random()-.5)*.2;
  add(m, .24, t => { const l = length*(1 - t*.7); m.scale.set(1 - t, 1 - t, l); m.position.set(x - Math.sin(angle)*l/2, y, z - Math.cos(angle)*l/2); m.material.opacity = .75*(1-t); });
}
export function impact(x, y, z){
  const g = glow(0xffffff, 1); g.position.set(x, y, z); add(g, .16, t => { g.scale.setScalar(1.2 + t*2.4); g.material.opacity = 1 - t; });
  for (const k of [1, 1.6]){ const m = new THREE.Mesh(haloGeo, flat(.6)); m.position.set(x, y, z); m.rotation.set(Math.random()*3, Math.random()*3, 0); add(m, .25, t => { m.scale.setScalar(k*(.4 + t)); m.material.opacity = .6*(1-t); }); }
}
export function updateFx(dt){
  for (let i = live.length-1; i >= 0; i--){ const f = live[i]; f.life -= dt;
    if (f.life <= 0){ f.obj.removeFromParent(); f.obj.material.dispose(); live.splice(i, 1); continue; }
    f.tick(1 - f.life/f.max); }
}

// faíscas, estalo dourado, estrela e cúpula de impacto
const bit = new THREE.BoxGeometry(.04, .04, .22), domeGeo = new THREE.SphereGeometry(1, 24, 14, 0, Math.PI*2, 0, Math.PI/2), starGeo = new THREE.OctahedronGeometry(1, 0);
const tone = (color, o) => { const m = flat(o); m.color.set(color); m.side = THREE.DoubleSide; return m; };
export function sparks(x, y, z, n = 10, color = 0xffc44a){
  n = Math.ceil(n*amount);
  for (let i = 0; i < n; i++){ const m = new THREE.Mesh(bit, tone(color, 1)), v = new THREE.Vector3(Math.random()-.5, Math.random()*.7, Math.random()-.5).normalize().multiplyScalar(3 + Math.random()*5);
    add(m, .2 + Math.random()*.25, t => { m.position.set(x + v.x*t*.45, y + v.y*t*.45 - t*t*.7, z + v.z*t*.45); m.lookAt(x + v.x, y + v.y - t*3, z + v.z); m.material.opacity = 1 - t*t; }); }
}
export function hitFlash(x, y, z, color = 0xffd666, size = 1){
  for (const [rz, len] of [[0, 1.5], [Math.PI/2, .8], [Math.PI/4, .55], [-Math.PI/4, .55]]){ const m = new THREE.Mesh(starGeo, tone(color, 1)); m.position.set(x, y, z); m.rotation.set(0, Math.random(), rz + .35);
    add(m, .17, t => { m.scale.set(len*size*(.4 + t), .06*size*(1-t), .06*size*(1-t)); m.material.opacity = 1 - t; }); }
  const r = new THREE.Mesh(ringGeo, tone(color, .9)); r.position.set(x, y, z); r.rotation.set(Math.random()*.6 - .3, Math.random()*3, 0); add(r, .26, t => { r.scale.setScalar(size*(.3 + 1.1*(1 - (1-t)*(1-t)))); r.material.opacity = .9*(1-t); });
}
export function dome(x, y, z, size = 3, color = 0xbfe4ff){
  const m = new THREE.Mesh(domeGeo, tone(color, .35)); m.position.set(x, y, z); add(m, .4, t => { m.scale.setScalar(size*(.25 + .75*(1 - (1-t)*(1-t)))); m.material.opacity = .35*(1-t); });
  const r = new THREE.Mesh(ringGeo, tone(0xffffff, .9)); r.position.set(x, y + .08, z); r.rotation.x = Math.PI/2; add(r, .42, t => { r.scale.setScalar(size*(.3 + t)); r.material.opacity = .9*(1-t); });
}
// rastro da lâmina: fita que segue a arma, clara na ponta e sumindo atrás
const LEN = 14;
export function makeTrail(color){
  const geo = new THREE.BufferGeometry(), pos = new Float32Array(LEN*6), col = new Float32Array(LEN*6), idx = [];
  for (let i = 0; i < LEN-1; i++){ const a = i*2; idx.push(a, a+1, a+2, a+1, a+3, a+2); }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors:true, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, side:THREE.DoubleSide }));
  mesh.frustumCulled = false; mesh.visible = false; scene.add(mesh);
  const points = [], c = new THREE.Color(), white = new THREE.Color(0xffffff);
  return {
    // chamar todo quadro; base e tip = null quando não está golpeando
    feed(base, tip, tint = color){
      if (base) points.unshift([base.clone(), tip.clone()]); else points.pop(), points.pop();
      if (points.length > LEN) points.length = LEN;
      mesh.visible = points.length > 1; if (!mesh.visible) return;
      for (let i = 0; i < LEN; i++){ const p = points[Math.min(i, points.length-1)], k = Math.max(0, 1 - i/(points.length-1));
        pos.set([p[0].x, p[0].y, p[0].z, p[1].x, p[1].y, p[1].z], i*6);
        c.set(tint).multiplyScalar(k*k*.4); col.set([c.r, c.g, c.b], i*6); c.set(tint).lerp(white, .6).multiplyScalar(k*k*.85 + k*.1); col.set([c.r, c.g, c.b], i*6+3); }
      geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true;
    },
  };
}
