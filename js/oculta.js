// Occlusion culling simples: o que está atrás de um morro ou de uma construção não é desenhado.
import * as THREE from 'three';
import { ground } from './world.js';

const ray = new THREE.Ray(), dir = new THREE.Vector3(), hit = new THREE.Vector3(), tmp = new THREE.Vector3();
export function byHill(cam, x, y, z){
  const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z, d = Math.hypot(dx, dz), step = 2.5;
  for (let k = 3; k < d - 3; k += step){ const t = k/d; if (ground(cam.x + dx*t, cam.z + dz*t) > cam.y + dy*t + .25) return true; }
  return false;
}
export function byHouse(cam, x, y, z, houses, self){
  dir.set(x, y, z).sub(cam); const d = dir.length(); ray.set(cam, dir.divideScalar(d));
  for (const h of houses) if (h.group !== self && ray.intersectBox(h.box, hit) && hit.distanceTo(cam) < d - 1) return true;
  return false;
}
// só esconde quando TODOS os pontos da caixa estão tampados (na dúvida, desenha)
export function boxHidden(cam, b, houses, self){
  if (Math.hypot(Math.max(b.min.x - cam.x, 0, cam.x - b.max.x), Math.max(b.min.z - cam.z, 0, cam.z - b.max.z)) < 14) return false;
  for (const x of [b.min.x, (b.min.x + b.max.x)/2, b.max.x]) for (const z of [b.min.z, (b.min.z + b.max.z)/2, b.max.z])
    if (!byHill(cam, x, b.max.y, z) && !(houses && byHouse(cam, x, b.max.y, z, houses, self))) return false;
  return true;
}
// monstros, moradores e outros jogadores: confere a cabeça e os dois lados
export function figureHidden(cam, g, height, radius, houses){
  const p = g.position; tmp.set(p.z - cam.z, 0, cam.x - p.x).normalize();
  if (Math.hypot(p.x - cam.x, p.z - cam.z) < 12) return false;
  for (const s of [-1, 0, 1]){ const x = p.x + tmp.x*radius*s, z = p.z + tmp.z*radius*s, y = p.y + height*(s ? .7 : 1);
    if (!byHill(cam, x, y, z) && !byHouse(cam, x, y, z, houses)) return false; }
  return true;
}
