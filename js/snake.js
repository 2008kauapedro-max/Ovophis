// A cobrinha preta: corpo contínuo que segue o dono, pescoço levantado e seis formas.
import * as THREE from 'three';
import { glow, ground } from './world.js';
import { levelOf } from './balance.js';
import { makeModel } from './filhote.js';
import { Wings } from './asas.js';
const shoulder = new THREE.Vector3();

export const STAGES = [
  { nome:'Filhote', lv:1 }, { nome:'Serpente', lv:4 }, { nome:'Serpente Sombria', lv:9 }, { nome:'Víbora de Chifres', lv:15 },
  { nome:'Serpente Adulta', lv:22 }, { nome:'Serpente Alada', lv:30 }, { nome:'Serpente de Duas Cabeças', lv:40 }, { nome:'Serpente de Três Cabeças', lv:52 },
  { nome:'Serpente de Quatro Cabeças', lv:68 }, { nome:'Serpente de Cinco Cabeças', lv:85 } ];
export { levelOf };
export const stageOf = xp => { const { lv } = levelOf(xp); let i = STAGES.length - 1; while (lv < STAGES[i].lv) i--; return i; };

//           costas    barriga   detalhe   olho      aura
const LOOK = [
  [0x2a2540, 0xe8c65a, 0x3d3560, 0xffd23e, 0],
  [0x221d36, 0xf0b83c, 0x5a3f8c, 0xffc22e, 0],
  [0x1b1530, 0x9a5cf0, 0xb06cff, 0xc98bff, 0x9b4dff],
  [0x1f2a18, 0xc9d86a, 0xd8ff4a, 0xffe45a, 0],
  [0x141a26, 0xe9d18a, 0xffc53a, 0xff5a3c, 0xffc53a],
  [0x10293f, 0xbfe9ff, 0x5ac8ff, 0xaef4ff, 0x5ac8ff],
  [0x2a1010, 0xff8a2a, 0xff4a14, 0xffe45a, 0xff5a14],
  [0x102a26, 0x8affd0, 0x2affc0, 0xeaff6a, 0x2affc0],
  [0x0b0a12, 0x8a1f34, 0xff2e4d, 0xff2e4d, 0xff1f4a],
  [0x08060c, 0xffd86a, 0xffb81f, 0xffffff, 0xffd23e] ];

const RINGS = 48, SIDES = 12;
const SPH = new THREE.SphereGeometry(1, 20, 16);
const std = (color, extra) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness:.5, metalness:.12 }, extra));
function part(parent, geo, mat, x, y, z, sx, sy = sx, sz = sx){
  const m = new THREE.Mesh(geo, mat); m.position.set(x,y,z); m.scale.set(sx,sy,sz); m.castShadow = true; parent.add(m); return m;
}

export class Snake {
  constructor(stage){
    this.group = new THREE.Group(); this.stage = stage;
    const s = this.size = .18 + stage*.038; this.length = s*(17 + stage*.55);
    const [back, belly, trim, eye, aura] = LOOK[stage];
    const skin = std(back), under = std(belly), deco = std(trim, stage >= 2 ? { emissive:trim, emissiveIntensity:.45 } : {});

    // corpo
    const geo = new THREE.BufferGeometry(), col = [], idx = [], c = new THREE.Color();
    for (let i = 0; i < RINGS; i++) for (let j = 0; j < SIDES; j++){
      const low = Math.sin(j/SIDES*Math.PI*2) < -.45, band = i % 5 === 2 && !low;
      c.set(low ? (i % 2 ? belly : new THREE.Color(belly).multiplyScalar(.82)) : band ? trim : back); col.push(c.r, c.g, c.b);
      if (i < RINGS-1){ const a = i*SIDES + j, b = i*SIDES + (j+1)%SIDES; idx.push(a, a+SIDES, b, b, a+SIDES, b+SIDES); }
    }
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(RINGS*SIDES*3), 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx);
    this.body = new THREE.Mesh(geo, std(0xffffff, { vertexColors:true, side:THREE.DoubleSide }));
    this.body.castShadow = true; this.body.frustumCulled = false; this.group.add(this.body);

    // cabeça
    const h = this.head = new THREE.Group(), white = std(eye, { emissive:eye, emissiveIntensity:.55 }), black = std(0x07060a, { roughness:.2 });
    part(h, SPH, skin, 0, 0, 0, s*1.3, s*.95, s*1.55);
    part(h, SPH, skin, 0, -s*.12, s*1.15, s*.9, s*.6, s*1.05);
    part(h, SPH, under, 0, -s*.45, s*.7, s*.85, s*.38, s*1.35);
    for (const x of [-1,1]){
      part(h, SPH, white, x*s*.82, s*.32, s*.85, s*.34, s*.36, s*.34);
      part(h, SPH, black, x*s*1.06, s*.33, s*1.03, s*.07, s*.27, s*.1);
      const brow = part(h, SPH, skin, x*s*.8, s*.68, s*.82, s*.55, s*.16, s*.5); brow.rotation.z = x*.38;
      part(h, SPH, black, x*s*.3, s*.12, s*2.1, s*.09);
    }
    this.tongue = new THREE.Group(); h.add(this.tongue);
    const red = std(0xff3a5c);
    part(this.tongue, SPH, red, 0, -s*.3, s*2.35, s*.09, s*.04, s*.5);
    for (const x of [-1,1]){ const f = part(this.tongue, SPH, red, x*s*.14, -s*.3, s*2.95, s*.06, s*.03, s*.28); f.rotation.y = x*.45; }
    if (stage >= 1) for (const x of [-1,1]){ const f = part(h, new THREE.ConeGeometry(1,1,8), std(0xfff6e0), x*s*.45, -s*.55, s*1.7, s*.12, s*.5, s*.12); f.rotation.x = Math.PI; }
    const cone = new THREE.ConeGeometry(1,1,7);
    if (stage >= 2) for (const x of [-1,1]){ const horn = part(h, cone, deco, x*s*.75, s*1.05, -s*.35, s*.28, s*(1 + stage*.14), s*.28); horn.rotation.set(-.6, 0, -x*.4); }
    if (stage >= 4){   // capuz de naja
      part(h, SPH, skin, 0, -s*.55, -s*.9, s*2.3, s*1.7, s*.28);
      for (const x of [-1,1]) part(h, SPH, deco, x*s*1.1, -s*.5, -s*1.14, s*.42, s*.65, s*.1).rotation.z = x*.3;
      const gem = part(h, new THREE.OctahedronGeometry(1), deco, 0, s*1.05, s*.55, s*.28, s*.4, s*.28); this.gem = gem;
    }
    if (stage >= 8) for (const x of [-1,1]){ const horn = part(h, cone, deco, x*s*1.25, s*.5, -s*.55, s*.2, s*1.5, s*.2); horn.rotation.set(-1.1, 0, -x*.8); }
    if (stage >= 9) for (let i = -2; i <= 2; i++) part(h, cone, deco, i*s*.34, s*(1.35 - Math.abs(i)*.14), s*.1, s*.13, s*.6, s*.13);
    if (aura){ const g = glow(aura, s*9); g.material.opacity = .28; h.add(g); }
    this.group.add(h);

    // espinhos e asas
    this.spikes = [];
    if (stage >= 6) for (let i = 0; i < 9; i++) this.spikes.push(part(this.group, cone, deco, 0,0,0, s*.3*(1 - i*.07), s*1.1*(1 - i*.07), s*.3*(1 - i*.07)));
    this.wings = stage >= 6 ? new Wings(this.group, this.length*[.5, .5, .55, .6][stage-6]) : null;
    // recém-nascida: usa o modelo pronto no lugar do corpo feito em código
    this.baby = makeModel(stage);
    if (this.baby){ this.body.visible = this.head.visible = false; this.spikes.forEach(m => m.visible = false); this.group.add(this.baby.group); }
    // a alada já vem com as asas dele no modelo: as asas soltas só aparecem quando viram escudo
    if (this.wings && this.baby){ this.wings.onlyShield = this.baby.winged; this.wings.span = this.baby.size*.75; }
    this.crawl = 0; this.hop = 0; this.was = new THREE.Vector3();
    this.lunge = 0; this.pos = new THREE.Vector3(); this.trail = []; this.dir = 0;
    this.pts = Array.from({ length:RINGS }, () => new THREE.Vector3());
  }
  place(x, z){ this.pos.set(x,0,z); this.trail = []; for (let i = 0; i < 200; i++) this.trail.push({ x:x + Math.sin(i*.09)*.45, z:z - i*.035 }); }
  // empurra um ponto para fora das pedras, árvores e casas
  push(v, r){ for (const o of this.solid || []){ if (o.ghost) continue; const dx = v.x-o.x, dz = v.z-o.z, m = o.r + r, q = dx*dx + dz*dz; if (q < m*m && q > 1e-6){ const d = Math.sqrt(q); v.x = o.x + dx/d*m; v.z = o.z + dz/d*m; } } }
  attack(target){ this.lunge = .45; this.target = target; }
  update(dt, t, owner, facing, goal){
    let tx = goal ? goal.x : owner.x - Math.sin(facing + 1.15)*2.6, tz = goal ? goal.z : owner.z - Math.cos(facing + 1.15)*2.6;
    if (this.lunge > 0){ this.lunge -= dt; tx = this.target.x; tz = this.target.z; }
    const dx = tx - this.pos.x, dz = tz - this.pos.z, d = Math.hypot(dx,dz);
    if (d > 14){ this.place(tx,tz); return; }
    if (d > .25){ const v = Math.min(d, dt*(this.boost || (this.lunge > 0 ? 18 : Math.min(11, d*4)))); this.pos.x += dx/d*v; this.pos.z += dz/d*v;
      this.push(this.pos, this.size*1.2);
      this.dir += Math.atan2(Math.sin(Math.atan2(dx,dz)-this.dir), Math.cos(Math.atan2(dx,dz)-this.dir))*Math.min(1, dt*12); }
    const first = this.trail[0];
    if (Math.hypot(this.pos.x-first.x, this.pos.z-first.z) > .05){ this.trail.unshift({ x:this.pos.x, z:this.pos.z }); if (this.trail.length > 320) this.trail.pop(); }

    const s = this.size, step = this.length/(RINGS-1), pts = this.pts, tr = this.trail;
    let seg = 0, done = 0, len = Math.hypot(tr[1].x-tr[0].x, tr[1].z-tr[0].z);
    for (let i = 0; i < RINGS; i++){
      const want = i*step;
      while (done + len < want && seg < tr.length-2){ done += len; seg++; len = Math.hypot(tr[seg+1].x-tr[seg].x, tr[seg+1].z-tr[seg].z); }
      const a = tr[seg], b = tr[seg+1], k = len ? (want-done)/len : 0, u = i/(RINGS-1);
      const bx = b.x - a.x, bz = b.z - a.z, bl = Math.hypot(bx,bz) || 1;
      const wave = Math.sin(t*5 - i*.34)*s*.75*Math.min(1, u*3);
      const rise = u < .3 ? Math.pow(1 - u/.3, 1.7)*s*3.6*(this.ridden ? .3 : 1) : 0;
      const px = a.x + bx*k - bz/bl*wave, pz = a.z + bz*k + bx/bl*wave;
      pts[i].set(px, 0, pz); this.push(pts[i], s); pts[i].y = ground(pts[i].x,pts[i].z) + s*(1 - u*.55) + rise;
    }
    const pos = this.body.geometry.attributes.position, T = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3(), Y = new THREE.Vector3(0,1,0);
    for (let i = 0; i < RINGS; i++){
      const u = i/(RINGS-1);
      T.subVectors(pts[Math.max(0,i-1)], pts[Math.min(RINGS-1,i+1)]).normalize(); side.crossVectors(Y, T).normalize(); up.crossVectors(T, side);
      const r = s*(u < .2 ? .78 + u : .98)*(1 - Math.pow(u,1.7)*.9);
      for (let j = 0; j < SIDES; j++){ const a = j/SIDES*Math.PI*2, cx = Math.cos(a)*r*1.08, cy = Math.sin(a)*r, p = pts[i];
        pos.setXYZ(i*SIDES + j, p.x + side.x*cx + up.x*cy, p.y + side.y*cx + up.y*cy, p.z + side.z*cx + up.z*cy); }
    }
    pos.needsUpdate = true; this.body.geometry.computeVertexNormals();
    if (this.baby){
      const moved = Math.min(1, Math.hypot(this.pos.x - this.was.x, this.pos.z - this.was.z)/Math.max(dt, .001)/2.5); this.was.copy(this.pos);
      this.crawl += (moved - this.crawl)*Math.min(1, dt*8); this.hop += dt*(5 + this.crawl*9);
      this.baby.wave.uTime.value = this.hop; this.baby.wave.uAmp.value = .012 + this.crawl*.07;
      this.seatY = this.baby.ride(!!this.ridden);
      const g = this.baby.group; g.position.set(this.pos.x, ground(this.pos.x, this.pos.z) + (this.ridden ? this.alt || 0 : 0) + (this.lunge > 0 ? Math.sin(this.lunge/.45*Math.PI)*.45 : 0), this.pos.z);
      g.rotation.set(this.lunge > 0 ? -.2 : 0, this.dir, 0);
    }

    const hp = pts[0];
    this.head.position.set(hp.x, hp.y + s*.25 + Math.sin(t*3)*.04, hp.z); this.head.rotation.set(this.lunge > 0 ? .35 : Math.sin(t*2)*.05, this.dir, 0);
    this.tongue.visible = Math.sin(t*4) > .5;
    if (this.gem) this.gem.rotation.y = t*2;
    this.spikes.forEach((m, i) => { const p = pts[9 + i*3]; m.position.set(p.x, p.y + s*1.15, p.z); });
    if (this.wings){ this.shieldT = Math.max(0, (this.shieldT || 0) - dt);
      const moving = this.baby ? this.crawl > .3 || !!(this.ridden && this.alt) : Math.hypot(this.pos.x - this.was.x, this.pos.z - this.was.z) > dt*1.2;
      if (this.baby){ const g = this.baby.group.position; shoulder.set(g.x, g.y + this.baby.size*.16, g.z); }
      else { this.was.copy(this.pos); shoulder.set(pts[9].x, pts[9].y + s*.6, pts[9].z); }
      this.wings.update(dt, t, this.dir, shoulder, owner, ground(owner.x, owner.z), moving, this.stage >= 7 && this.ridden && (this.protect || this.shieldT > 0)); }
  }
  dispose(){ this.group.removeFromParent(); this.group.traverse(o => { if (o.material) o.material.dispose(); if (o.geometry && o.geometry !== SPH && !o.userData.shared) o.geometry.dispose(); }); }
}
