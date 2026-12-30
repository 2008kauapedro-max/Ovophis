// Masmorras: portais no mapa. São ondas de monstros com um chefe no fim, e cada vitória libera um andar mais difícil.
import * as THREE from 'three';
import { glow, ground } from './world.js';

export const DUNGEONS = [
  { id:'mata', nome:'Cripta da Mata', x:34, z:96, lv:3, pool:['slime','lobo','aranha'], boss:'ent', color:0x5ee07a },
  { id:'areia', nome:'Tumba das Dunas', x:104, z:-22, lv:10, pool:['escorp','esq'], boss:'verme', color:0xffb83a },
  { id:'gelo', nome:'Caverna Congelada', x:24, z:-108, lv:18, pool:['lobogelo','golemgelo'], boss:'yeti', color:0x6fd8ff },
  { id:'lava', nome:'Fornalha do Rei', x:-102, z:26, lv:27, pool:['guer','morcego','golemlava'], boss:'chefe', color:0xff5a1f },
];
// baús escondidos pelo mapa, para quem gosta de explorar
export const CHESTS = [[-48,82],[72,104],[118,48],[92,-96],[-84,-92],[-122,58],[-58,-128],[44,-52]];

export function buildPortals(scene, obstacles){
  const stone = new THREE.MeshStandardMaterial({ color:0x6b6577, roughness:.9, flatShading:true }), rock = new THREE.DodecahedronGeometry(1, 0);
  for (const d of DUNGEONS){
    // afasta o portal de pedras e árvores que já estavam ali
    for (let i = 0; i < 40 && obstacles.some(o => !o.ghost && Math.hypot(o.x-d.x, o.z-d.z) < o.r + 3.2); i++){ d.x += Math.cos(i*2.4)*2; d.z += Math.sin(i*2.4)*2; }
    const g = new THREE.Group();
    for (let i = 0; i <= 10; i++){ const a = i/10*Math.PI, m = new THREE.Mesh(rock, stone); m.position.set(Math.cos(a)*2.3, Math.sin(a)*3.1 + .2, 0); m.scale.setScalar(.55 + (i%2)*.1); m.rotation.set(i, i*2, 0); m.castShadow = true; g.add(m); }
    const door = new THREE.Mesh(new THREE.CircleGeometry(1.9, 24, 0, Math.PI), new THREE.MeshBasicMaterial({ color:0x050406, transparent:true, opacity:.96, side:THREE.DoubleSide })); door.scale.y = 1.4; g.add(door);
    const a = glow(d.color, 6); a.position.y = 1.6; a.material.opacity = .4; g.add(a);
    g.position.set(d.x, ground(d.x,d.z), d.z); g.rotation.y = Math.atan2(-d.x, -d.z); scene.add(g); d.group = g;
    for (const s of [-1,1]) obstacles.push({ x:d.x + Math.cos(g.rotation.y)*2.3*s, z:d.z - Math.sin(g.rotation.y)*2.3*s, r:.7 });
  }
}
export function buildChests(scene){
  const wood = new THREE.MeshStandardMaterial({ color:0x8a5a2c, roughness:.8 }), gold = new THREE.MeshStandardMaterial({ color:0xffc94a, metalness:.9, roughness:.25 });
  return CHESTS.map(([x,z], i) => {
    const g = new THREE.Group(), box = (mat, sx, sy, sz, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz), mat); m.position.y = y; m.castShadow = true; g.add(m); };
    box(wood, 1.1,.55,.75, .3); box(wood, 1.14,.25,.79, .7); box(gold, 1.18,.09,.83, .58); box(gold, .2,.24,.86, .55);
    const a = glow(0xffd24a, 2.4); a.position.y = .8; a.material.opacity = .35; g.add(a);
    g.position.set(x, ground(x,z), z); g.rotation.y = i; scene.add(g);
    return { i, x, z, group:g };
  });
}
