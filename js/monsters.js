// Monstros feitos em código: cada um devolve { group, update(t, andando, preparando) }.
import * as THREE from 'three';
import { glow } from './world.js';

const M = (color, extra) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness:.75, flatShading:true }, extra));
const ROCK = new THREE.DodecahedronGeometry(1, 0), ORB = new THREE.IcosahedronGeometry(1, 2), CONE = new THREE.ConeGeometry(1, 1, 7), LIMB = new THREE.CylinderGeometry(1, .7, 1, 7);
function add(g, geo, mat, x, y, z, sx, sy = sx, sz = sx){ const m = new THREE.Mesh(geo, mat); m.position.set(x,y,z); m.scale.set(sx,sy,sz); m.castShadow = true; g.add(m); return m; }
function eyes(g, color, x, y, z, r){ const m = new THREE.MeshBasicMaterial({ color }); for (const s of [-1,1]) add(g, ORB, m, s*x, y, z, r, r*.75, r*.6); }
// perna com duas partes, saindo do corpo para o chão
function leg(g, mat, hip, knee, foot, r){
  const p = new THREE.Group(); p.position.copy(hip); g.add(p);
  const seg = (a, b, w) => { const d = b.clone().sub(a), m = add(p, LIMB, mat, 0,0,0, w, d.length(), w); m.position.copy(a).addScaledVector(d,.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0), d.normalize().negate()); };
  const k = knee.clone().sub(hip), f = foot.clone().sub(hip); seg(new THREE.Vector3(), k, r); seg(k, f, r*.65); return p;
}
const v = (x,y,z) => new THREE.Vector3(x,y,z);

export function makeSpider(color = 0x2d2233){
  const g = new THREE.Group(), body = new THREE.Group(), legs = [], m = M(color), red = M(0xc0203a);
  add(body, ORB, m, 0,.95,-.55, .7,.6,.82); add(body, ORB, m, 0,.82,.3, .45,.38,.45);
  add(body, ORB, red, 0,1.45,-.62, .26,.14,.45);
  eyes(body, 0xff3040, .14,.95,.7,.1); eyes(body, 0xff3040, .3,.86,.64,.06);
  for (const s of [-1,1]) add(body, CONE, M(0xeee5d0), s*.16,.6,.7, .07,.3,.07).rotation.x = Math.PI;
  for (const s of [-1,1]) for (let i = 0; i < 4; i++){ const z = .5 - i*.28; legs.push(leg(body, m, v(s*.3,.85,z), v(s*1.05,1.5,z + (1.5-i)*.3), v(s*1.6,0,z + (1.5-i)*.65), .09)); }
  g.add(body);
  return { group:g, update(t, moving){ legs.forEach((l,i) => l.rotation.x = moving ? Math.sin(t*14 + i*1.7)*.22 : Math.sin(t*2+i)*.02); body.position.y = Math.sin(t*3)*.04; } };
}
export function makeScorpion(color = 0xb0561f){
  const g = new THREE.Group(), body = new THREE.Group(), legs = [], claws = [], tail = [], m = M(color), dark = M(0x6a2a10);
  for (let i = 0; i < 4; i++) add(body, ORB, i%2 ? dark : m, 0,.6,.5 - i*.42, .6 - i*.07, .32, .34);
  eyes(body, 0x101010, .18,.82,.75,.09);
  for (let i = 0; i < 7; i++){ const a = i/6*2.5, p = add(body, ORB, m, 0, .7 + Math.sin(a*.75)*1.35, -1.05 - Math.sin(a)*.75 + i*.12, .28 - i*.022); tail.push(p); }
  const sting = add(body, CONE, M(0x2a0d08), 0, 2.02, -.3, .14,.55,.14); sting.rotation.x = 1.9;
  for (const s of [-1,1]){ const c = new THREE.Group(); c.position.set(s*.55,.6,.55);
    add(c, ORB, m, s*.3,0,.35, .18,.16,.45); add(c, ORB, dark, s*.42,0,.9, .34,.22,.4);
    for (const k of [-1,1]) add(c, CONE, dark, s*.42 + k*.17,0,1.35, .11,.5,.11).rotation.x = Math.PI/2;
    body.add(c); claws.push(c); }
  for (const s of [-1,1]) for (let i = 0; i < 3; i++){ const z = .25 - i*.4; legs.push(leg(body, dark, v(s*.45,.55,z), v(s*1,.95,z), v(s*1.35,0,z - .2 + i*.1), .08)); }
  g.add(body);
  return { group:g, update(t, moving, wind){ legs.forEach((l,i) => l.rotation.x = moving ? Math.sin(t*15 + i*2)*.25 : 0); claws.forEach((c,i) => c.rotation.y = Math.sin(t*4+i*3)*.15);
    sting.position.z = -.3 + (wind > 0 ? (.5-wind)*2.2 : Math.sin(t*3)*.08); } };
}
// golem: serve para rocha, gelo, lava e pântano
export function makeGolem(color = 0x7d7468, core = 0x7fe8ff){
  const g = new THREE.Group(), body = new THREE.Group(), m = M(color), lit = new THREE.MeshBasicMaterial({ color:core }), legs = [], arms = [];
  add(body, ROCK, m, 0,2.05,0, 1.05,.95,.75); add(body, ROCK, m, 0,1.2,0, .6,.45,.5); add(body, ROCK, m, 0,3.15,.15, .48,.45,.48);
  eyes(body, core, .18,3.2,.6,.1); add(body, ROCK, lit, 0,2.1,.66, .28,.34,.16);
  const gl = glow(core, 2.4); gl.position.set(0,2.1,.8); gl.material.opacity = .5; body.add(gl);
  for (const s of [-1,1]){
    add(body, ROCK, m, s*1.15,2.65,0, .55,.5,.55);
    const a = new THREE.Group(); a.position.set(s*1.3,2.55,0); add(a, ROCK, m, s*.15,-.6,0, .34,.55,.34); add(a, ROCK, m, s*.22,-1.55,.1, .55,.6,.55); body.add(a); arms.push(a);
    const l = new THREE.Group(); l.position.set(s*.48,1.1,0); add(l, ROCK, m, 0,-.35,0, .34,.5,.36); add(l, ROCK, m, 0,-.88,.1, .45,.3,.55); body.add(l); legs.push(l);
  }
  g.add(body);
  return { group:g, update(t, moving, wind){ legs.forEach((l,i) => l.rotation.x = moving ? Math.sin(t*5 + i*Math.PI)*.45 : 0);
    arms.forEach((a,i) => a.rotation.x = wind > 0 ? -2.4*Math.min(1,(.5-wind)*3) : moving ? Math.sin(t*5 + i*Math.PI + Math.PI)*.35 : Math.sin(t*2)*.06);
    body.position.y = moving ? Math.abs(Math.sin(t*5))*.12 : 0; } };
}
export function makeYeti(){
  const g = new THREE.Group(), body = new THREE.Group(), fur = M(0xf2f6fb), skin = M(0x6f9fc4), legs = [], arms = [];
  add(body, ORB, fur, 0,2,0, 1.05,1.15,.85); add(body, ORB, fur, 0,3.25,.25, .66,.62,.6); add(body, ORB, skin, 0,3.15,.72, .44,.4,.22);
  eyes(body, 0xff2a2a, .17,3.3,.93,.08); add(body, ORB, M(0x2a1420), 0,2.95,.9, .22,.14,.08);
  for (const s of [-1,1]){
    add(body, CONE, M(0x4a5568), s*.5,3.85,.2, .16,.6,.16).rotation.z = -s*.6;
    add(body, CONE, M(0xffffff), s*.12,3.0,.95, .05,.2,.05).rotation.x = Math.PI;
    const a = new THREE.Group(); a.position.set(s*1.05,2.6,.05); add(a, ORB, fur, s*.2,-.55,0, .38,.75,.38); add(a, ORB, skin, s*.3,-1.4,.15, .38,.34,.38); body.add(a); arms.push(a);
    const l = new THREE.Group(); l.position.set(s*.5,1.15,0); add(l, ORB, fur, 0,-.45,0, .42,.65,.42); add(l, ORB, skin, 0,-1,.18, .38,.2,.55); body.add(l); legs.push(l);
  }
  g.add(body);
  return { group:g, update(t, moving, wind){ legs.forEach((l,i) => l.rotation.x = moving ? Math.sin(t*6 + i*Math.PI)*.5 : 0);
    arms.forEach((a,i) => { a.rotation.x = wind > 0 ? -2.6*Math.min(1,(.5-wind)*3) : moving ? Math.sin(t*6 + i*Math.PI + Math.PI)*.45 : Math.sin(t*2)*.08; });
    body.scale.y = 1 + Math.sin(t*2.4)*.015; } };
}
export function makeBat(color = 0x3a1d4a){
  const g = new THREE.Group(), body = new THREE.Group(), m = M(color), wings = [];
  add(body, ORB, m, 0,0,0, .42,.46,.4); eyes(body, 0xffe23a, .15,.12,.37,.09);
  for (const s of [-1,1]){ add(body, CONE, m, s*.22,.52,0, .12,.36,.12).rotation.z = -s*.3; add(body, CONE, M(0xffffff), s*.09,-.14,.38, .04,.16,.04).rotation.x = Math.PI; }
  const sh = new THREE.Shape(); sh.moveTo(0,.15); sh.lineTo(.8,.6); sh.lineTo(1.7,.45); sh.lineTo(1.35,0); sh.lineTo(1.25,-.4); sh.lineTo(.85,-.1); sh.lineTo(.55,-.45); sh.lineTo(.3,-.15); sh.lineTo(0,-.2);
  const wg = new THREE.ShapeGeometry(sh), wm = M(0x5a2a5e, { side:THREE.DoubleSide });
  for (const s of [-1,1]){ const w = new THREE.Group(); w.position.x = s*.25; const q = new THREE.Mesh(wg, wm); q.scale.x = s; q.castShadow = true; w.add(q); body.add(w); wings.push([w,s]); }
  g.add(body);
  return { group:g, update(t, moving, wind){ wings.forEach(([w,s]) => w.rotation.y = s*Math.sin(t*16)*.7); body.position.y = 1.7 + Math.sin(t*4)*.25 - (wind > 0 ? (.5-wind)*1.6 : 0); } };
}
export function makeWorm(color = 0xc9925a){
  const g = new THREE.Group(), segs = [], m = M(color), dark = M(0x8a5a34);
  for (let i = 0; i < 9; i++) segs.push(add(g, ORB, i%2 ? dark : m, 0,0,0, .85 - i*.02));
  const head = new THREE.Group(); add(head, ORB, m, 0,0,0, 1,.95,1); add(head, ORB, M(0x3a0a12), 0,0,.75, .65,.65,.35);
  for (let i = 0; i < 10; i++){ const a = i/10*Math.PI*2, f = add(head, CONE, M(0xfff0d0), Math.cos(a)*.62, Math.sin(a)*.62, 1.05, .13,.45,.13); f.rotation.x = Math.PI/2; }
  eyes(head, 0xffd23e, .45,.72,.55,.13); g.add(head);
  return { group:g, update(t, moving, wind){
    const dip = wind > 0 ? (.5-wind)*3 : 0;
    segs.forEach((s,i) => { const k = i/8; s.position.set(Math.sin(t*3 - i*.6)*.22*k, .2 + Math.sin(k*2.4)*2.6, -1.6 + k*1.9 + dip*k*k); });
    head.position.set(Math.sin(t*3 - 5.4)*.22, 2.45 - dip*.7, .75 + dip*1.3); head.rotation.x = .25 + dip*.4; } };
}
export function makeEnt(){
  const g = new THREE.Group(), body = new THREE.Group(), wood = M(0x6a4526), leaf = M(0x2f7a35), legs = [], arms = [];
  add(body, LIMB, wood, 0,2.3,0, .85,2.3,.85); eyes(body, 0xffc12a, .28,2.9,.78,.14); add(body, ORB, M(0x1a0d05), 0,2.35,.76, .32,.2,.1);
  for (const [x,y,z,r] of [[0,4.2,0,1.3],[-.9,3.8,.2,.8],[.9,3.9,-.2,.9],[0,4.8,.2,.8]]) add(body, ROCK, leaf, x,y,z, r);
  for (const s of [-1,1]){
    const a = new THREE.Group(); a.position.set(s*.75,2.8,0); add(a, LIMB, wood, s*.55,-.55,0, .24,1.5,.24).rotation.z = s*.75; add(a, ROCK, leaf, s*1.1,-1.15,0, .45); body.add(a); arms.push(a);
    const l = new THREE.Group(); l.position.set(s*.45,1.25,0); add(l, LIMB, wood, s*.12,-.65,0, .36,1.35,.36); body.add(l); legs.push(l);
  }
  g.add(body);
  return { group:g, update(t, moving, wind){ legs.forEach((l,i) => l.rotation.x = moving ? Math.sin(t*4 + i*Math.PI)*.4 : 0);
    arms.forEach((a,i) => a.rotation.x = wind > 0 ? -2.3*Math.min(1,(.5-wind)*3) : Math.sin(t*2+i*2)*.12); body.rotation.z = Math.sin(t*1.7)*.025; } };
}
