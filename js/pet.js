// Os pets: todos evoluem até o mesmo tamanho de bicho gigante e têm a mesma força.
import * as THREE from 'three';
import { Snake } from './snake.js';
import { makeWolf } from './actors.js';
import { glow, ground } from './world.js';

export const PETS = { cobra:'Cobra', lobo:'Lobo', urso:'Urso', leao:'Leão', dragao:'Dragão' };
// força igual para todos: só o nível conta
export const petStats = (lv, stage) => ({ hp:Math.round(90 + lv*11 + stage*15), dmg:Math.round(9 + lv*2 + stage*3) });

const SPH = new THREE.SphereGeometry(1, 18, 14), CONE = new THREE.ConeGeometry(1, 1, 8);
const std = (color, extra) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness:.7 }, extra));
function part(g, mat, x, y, z, sx, sy = sx, sz = sx, geo = SPH){ const m = new THREE.Mesh(geo, mat); m.position.set(x,y,z); m.scale.set(sx,sy,sz); m.castShadow = true; g.add(m); return m; }
function beast(kind){
  const g = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group(), legs = [], wings = [];
  const C = { urso:[0x5a3a24, 0xb8906a], leao:[0xd9a03c, 0xf3d999], dragao:[0x1d1830, 0xb03a4a] }[kind];
  const skin = std(C[0]), soft = std(C[1]), black = std(0x0b080c, { roughness:.25 }), eye = std(0xffd23e, { emissive:0xffb000, emissiveIntensity:.7 });
  const fat = kind === 'urso' ? 1.3 : 1;
  part(body, skin, 0,.85,0, .46*fat,.45*fat,.8); part(body, soft, 0,.72,.32, .3*fat,.28,.45);
  head.position.set(0, 1.25, .75);
  part(head, skin, 0,0,0, .36,.33,.34); part(head, kind === 'dragao' ? skin : soft, 0,-.08,.32, .2,.16,kind === 'dragao' ? .36 : .22);
  part(head, black, 0,-.03,kind === 'dragao' ? .66 : .53, .07);
  for (const s of [-1,1]){
    part(head, eye, s*.17,.08,.27, .065);
    part(head, black, s*.18,.08,.325, .025,.05,.02);
    if (kind === 'dragao'){ const h = part(head, soft, s*.2,.36,-.18, .09,.55,.09, CONE); h.rotation.x = -.8; }
    else part(head, skin, s*.25,.3,-.02, .12,.13,.07);
  }
  if (kind === 'leao'){ const mane = std(0x8a4a18); for (let i = 0; i < 14; i++){ const a = i/14*Math.PI*2; part(head, mane, Math.cos(a)*.37, Math.sin(a)*.37, -.1, .17); } part(head, mane, 0,0,-.22, .42); }
  for (const [x,z] of [[-.28,.45],[.28,.45],[-.28,-.45],[.28,-.45]]){ const l = new THREE.Group(); l.position.set(x*fat,.66,z);
    part(l, skin, 0,-.25,0, .15*fat,.34,.16*fat); part(l, soft, 0,-.56,.07, .15*fat,.1,.2); body.add(l); legs.push(l); }
  const tail = new THREE.Group(); tail.position.set(0,.95,-.7);
  if (kind === 'leao'){ for (let i = 0; i < 6; i++) part(tail, skin, 0,i*.07,-i*.14, .07); part(tail, std(0x8a4a18), 0,.46,-.84, .15); }
  else if (kind === 'dragao'){ for (let i = 0; i < 9; i++) part(tail, skin, 0,-i*.05,-i*.19, .25 - i*.024); }
  else part(tail, skin, 0,0,-.05, .14);
  body.add(tail);
  if (kind === 'dragao'){
    for (let i = 0; i < 6; i++) part(body, soft, 0,1.3 - Math.abs(i-2)*.03,.45 - i*.22, .07,.26,.07, CONE);
    const sh = new THREE.Shape(); sh.moveTo(0,0); sh.lineTo(.9,.85); sh.lineTo(2.1,1); sh.lineTo(1.7,.3); sh.lineTo(1.8,-.3); sh.lineTo(1.15,-.05); sh.lineTo(.9,-.55); sh.lineTo(.5,-.15); sh.lineTo(0,-.3);
    const wg = new THREE.ShapeGeometry(sh), wm = std(0x7a1f38, { side:THREE.DoubleSide, emissive:0x2a0610 });
    for (const s of [-1,1]){ const w = new THREE.Group(); w.position.set(s*.3,1.15,.1); const m = new THREE.Mesh(wg, wm); m.scale.x = s; m.castShadow = true; w.add(m); body.add(w); wings.push([w,s]); }
  }
  body.add(head); g.add(body);
  return { group:g, update(t, moving){ legs.forEach((l,i) => l.rotation.x = moving ? Math.sin(t*12 + (i===1||i===2 ? Math.PI : 0))*.65 : 0);
    tail.rotation.y = Math.sin(t*3)*.35; head.position.y = 1.25 + Math.sin(t*2.5)*.03;
    wings.forEach(([w,s]) => { w.rotation.z = s*(.15 + Math.sin(t*(moving ? 9 : 3))*.35); }); } };
}

class Beast {
  constructor(kind, stage){
    const made = kind === 'lobo' ? makeWolf(0x3f4558) : beast(kind);
    this.anim = made; this.group = new THREE.Group(); this.body = made.group; this.group.add(this.body); this.stage = stage;
    const k = .55 + stage*.15; this.body.scale.setScalar(k); this.size = .2 + stage*.05; this.reach = k;
    if (stage >= 5){ const a = glow(stage >= 8 ? 0xff2e4d : 0x8a5cff, 3.2); a.position.y = .9; a.material.opacity = .3; this.body.add(a); }
    this.pos = new THREE.Vector3(); this.lunge = 0; this.dir = 0;
  }
  place(x, z){ this.pos.set(x,0,z); this.group.position.set(x, ground(x,z), z); }
  push(v, r){ Snake.prototype.push.call(this, v, r); }
  attack(target){ this.lunge = .45; this.target = target; }
  update(dt, t, owner, facing, goal){
    let tx = goal ? goal.x : owner.x - Math.sin(facing + 1.15)*(2 + this.reach), tz = goal ? goal.z : owner.z - Math.cos(facing + 1.15)*(2 + this.reach);
    if (this.lunge > 0){ this.lunge -= dt; tx = this.target.x; tz = this.target.z; }
    const dx = tx - this.pos.x, dz = tz - this.pos.z, d = Math.hypot(dx,dz);
    if (d > 16){ this.place(tx,tz); return; }
    let moving = false;
    if (d > .3){ const v = Math.min(d, dt*(this.lunge > 0 ? 18 : Math.min(11, d*4))); this.pos.x += dx/d*v; this.pos.z += dz/d*v; this.push(this.pos, this.size*1.5); moving = v/(dt || 1) > .6;
      this.dir += Math.atan2(Math.sin(Math.atan2(dx,dz)-this.dir), Math.cos(Math.atan2(dx,dz)-this.dir))*Math.min(1, dt*12); }
    this.group.position.set(this.pos.x, ground(this.pos.x,this.pos.z) + (this.lunge > 0 ? Math.sin(this.lunge*7)*.4 : 0), this.pos.z); this.group.rotation.y = this.dir;
    this.anim.update(t, moving);
  }
  dispose(){ this.group.removeFromParent(); this.group.traverse(o => { if (o.material) o.material.dispose(); }); }
}
export const makePet = (kind, stage) => kind && kind !== 'cobra' && PETS[kind] ? new Beast(kind, stage) : new Snake(stage);
