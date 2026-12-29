// Brechas estreitas (passa de lado) e lugares baixos (passa abaixado).
import * as THREE from 'three';
import { perto } from './colisao.js';

const lam = c => new THREE.MeshLambertMaterial({ color:c, flatShading:true });
const bark = lam(0x4a3424), wood = lam(0x8a5c34), cloth = lam(0xc0392b), cloth2 = lam(0xf0e2c0), leaf = lam(0x2f5a2c);
function cyl(g, mat, x, y, z, r, h, top = r){ const m = new THREE.Mesh(new THREE.CylinderGeometry(top, r, h, 9), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; }
function box(g, mat, x, y, z, w, h, d){ const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; }
export const GAP = .7;

// duas árvores quase encostadas; a passagem segue a direção "a"
export function brecha(g, solid, x, z, a, ground, r = .8){
  const d = r + GAP/2;
  for (const s of [-1, 1]){
    const px = x + Math.cos(a)*d*s, pz = z - Math.sin(a)*d*s, y = ground(px, pz);
    cyl(g, bark, px, y + 3.4, pz, r, 7, r*.7);
    for (let i = 0; i < 3; i++){ const k = i*2.1 + s; cyl(g, bark, px + Math.cos(k)*r*.8, y + .25, pz + Math.sin(k)*r*.8, .26, .8, .06); }
    cyl(g, leaf, px, y + 7.6, pz, r*3, 2.6, .2);
    solid.push({ x:px, z:pz, r, gap:true });
  }
}
// tronco caído atravessado no alto, apoiado em duas estacas
export function troncoBaixo(g, solid, x, z, a, ground, width = 3.6, height = 1.42){
  const y = ground(x, z), ax = Math.cos(a), az = -Math.sin(a);
  const log = cyl(g, bark, x, y + height + .34, z, .34, width + 1, .3); log.rotation.set(0, a, Math.PI/2, 'YXZ');
  for (const s of [-1, 1]){ const px = x + ax*width/2*s, pz = z + az*width/2*s; cyl(g, bark, px, ground(px,pz) + height/2, pz, .3, height + .3); solid.push({ x:px, z:pz, r:.34 }); }
  for (let i = -2; i <= 2; i++) solid.push({ x:x + ax*i*width/6, z:z + az*i*width/6, r:.45, ghost:true, low:height });
}
// barraca de feira com o toldo baixo
export function barraca(g, solid, x, z, a, ground, height = 1.45){
  const y = ground(x, z), W = 3.2, D = 2.8, c = Math.cos(a), s = Math.sin(a);
  const at = (u, v) => [x + u*c + v*s, z - u*s + v*c];
  for (const u of [-1, 1]) for (const v of [-1, 1]){ const [px, pz] = at(u*W/2, v*D/2); cyl(g, wood, px, y + (height+.2)/2, pz, .11, height + .2); solid.push({ x:px, z:pz, r:.13 }); }
  for (let i = 0; i < 6; i++){ const [px, pz] = at(-W/2 + W/12 + i*W/6, 0); const m = box(g, i % 2 ? cloth2 : cloth, px, y + height + .3, pz, W/6 + .01, .16, D + .5); m.rotation.y = a;
    for (const v of [-1, 1]){ const [qx, qz] = at(-W/2 + W/12 + i*W/6, v*(D/2 + .25)); const f = box(g, i % 2 ? cloth2 : cloth, qx, y + height + .12, qz, W/6 + .01, .26, .08); f.rotation.y = a; } }
  for (const u of [-.8, 0, .8]) for (const v of [-.6, .6]){ const [px, pz] = at(u, v); solid.push({ x:px, z:pz, r:.75, ghost:true, low:height }); }
}
// o que está em volta do boneco: espremido dos dois lados, encostando em um lado ou embaixo de algo
export function sentir(obstacles, x, z, dir, air, pes){
  const fx = Math.sin(dir), fz = Math.cos(dir);
  let left = 9, right = 9, duck = false;
  for (let o of obstacles){
    if (o.top !== undefined && pes > o.top - .9) continue;   // em cima ou quase: não encolhe
    if (o.box){ const q = perto(o, x, z); if (q[2] > 1.7) continue; o = { x:q[0], z:q[1], r:.3 }; }
    const dx = o.x - x, dz = o.z - z, m = o.r + 1.7; if (dx*dx + dz*dz > m*m) continue;
    if (o.low){ for (const ahead of [0, .55]) if (Math.hypot(dx - fx*ahead, dz - fz*ahead) < o.r + .2) duck = true; continue; }
    if (o.ghost || o.r < .25 || air > .3) continue;
    for (const ahead of [0, .45]){
      const ex = dx - fx*ahead, ez = dz - fz*ahead, edge = Math.hypot(ex, ez) - o.r, side = ex*fz - ez*fx, along = ex*fx + ez*fz;
      if (Math.abs(along) > o.r + .2) continue;
      if (side > 0) left = Math.min(left, edge); else right = Math.min(right, edge);
    }
  }
  const narrow = left < .9 && right < .9 && left + right < 1.3;
  return { narrow, duck, touch:narrow ? null : left < .72 ? 'left' : right < .72 ? 'right' : null };
}
