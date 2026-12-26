// Efeitos do dash e do golpe pesado: anel de vento, riscos de velocidade e estalo do impacto.
import * as THREE from 'three';
import { glow } from './world.js';

let scene = null; const live = [];
const ringGeo = new THREE.TorusGeometry(1, .035, 6, 40), haloGeo = new THREE.TorusGeometry(1, .012, 5, 40), lineGeo = new THREE.BoxGeometry(.035, .035, 1);
const flat = o => new THREE.MeshBasicMaterial({ color:0xffffff, transparent:true, depthWrite:false, opacity:o, blending:THREE.AdditiveBlending });
export const initFx = s => { scene = s; };
function add(obj, life, tick){ scene.add(obj); live.push({ obj, life, max:life, tick }); }
// anel aberto de frente para a direção do movimento
export function burst(x, y, z, angle, size = 1.6){
  for (const [geo, k, o] of [[ringGeo, 1, .8], [haloGeo, 1.45, .5]]){ const m = new THREE.Mesh(geo, flat(o)); m.position.set(x, y, z); m.rotation.y = angle;
    add(m, .28, t => { m.scale.setScalar(size*k*(.35 + .9*(1 - (1-t)*(1-t)))); m.material.opacity = o*(1-t); }); }
}
export function streak(x, y, z, angle, length = 2.2){
  const m = new THREE.Mesh(lineGeo, flat(.75)); m.rotation.y = angle;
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
