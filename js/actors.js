import * as THREE from 'three';
import { makeCharacter } from './assets.js';
import { glow } from './world.js';

const lam = (color, extra) => new THREE.MeshLambertMaterial(Object.assign({ color }, extra));
const SPH = new THREE.SphereGeometry(1, 20, 16);
function ball(color, x, y, z, sx, sy = sx, sz = sx, mat){
  const m = new THREE.Mesh(SPH, mat || lam(color)); m.position.set(x,y,z); m.scale.set(sx,sy,sz); m.castShadow = true; return m;
}
function eyes(g, y, z, gap, r){
  for (const s of [-1,1]){
    g.add(ball(0xffffff, s*gap, y, z, r, r*1.15, r*.7));
    g.add(ball(0x15121c, s*gap, y, z + r*.6, r*.55, r*.7, r*.35));
    g.add(ball(0xffffff, s*gap + r*.18, y + r*.28, z + r*.92, r*.16));
  }
}

// Boneco animado: anda ou corre conforme a velocidade, inclina nas curvas, pula e amassa ao cair.
export class Hero {
  constructor(kind, color, height){
    Object.assign(this, makeCharacter(kind, color, height));
    this.kind = kind; this.current = null; this.busy = 0; this.base = 'Idle'; this.dead = false;
    this.body = this.group.children[0]; this.size = this.body.scale.x; this.squash = 0; this.air = false;
    this.play('Idle', 0);
  }
  play(name, fade = .15, once = false, speed = 1){
    const a = this.actions[name]; if (!a) return 0;
    a.reset(); a.timeScale = speed; a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity); a.clampWhenFinished = once;
    if (this.current && this.current !== a){ this.current.fadeOut(fade); a.fadeIn(fade); }
    a.play(); this.current = a; return a.getClip().duration / speed;
  }
  // v: velocidade em passos por segundo (true = correndo)
  move(v){
    const speed = v === true ? 5 : v || 0;
    const run = speed > (this.base === 'Running_A' ? 3 : 3.6);
    const b = speed < .4 ? 'Idle' : run || !this.actions.Walking_A ? 'Running_A' : 'Walking_A';
    const free = this.busy <= 0 && !this.dead && !this.air;
    if (b !== this.base){ this.base = b; if (free) this.play(b, .18); }
    if (free && this.current && b !== 'Idle') this.current.timeScale = b === 'Walking_A' ? Math.max(.6, speed/2.6) : Math.max(.75, speed/5.6);
  }
  act(name, time, speed){ if (this.dead) return; this.play(name, .07, true, speed); this.busy = time; }
  jump(){ if (this.dead) return; this.air = true; this.busy = 0; this.play('Jump_Start', .06, true, 2.2); this.floatIn = .2; }
  land(){ if (!this.air) return; this.air = false; this.squash = 1; if (!this.dead && this.busy <= 0) this.play(this.base, .12); }
  lean(forward, side, dt){
    const k = Math.min(1, dt*9), r = this.body.rotation;
    r.x += ((this.dead ? 0 : forward) - r.x)*k; r.z += ((this.dead ? 0 : side) - r.z)*k;
  }
  die(){ this.dead = true; this.busy = 0; this.air = false; this.play('Death_A', .1, true); }
  revive(){ this.dead = false; this.air = false; this.busy = 0; this.base = 'Idle'; this.body.rotation.set(0,0,0); this.mixer.stopAllAction(); this.current = null; this.play('Idle', 0); }
  update(dt){
    if (this.air && this.floatIn > 0){ this.floatIn -= dt; if (this.floatIn <= 0 && this.busy <= 0) this.play('Jump_Idle', .1); }
    if (this.busy > 0){ this.busy -= dt; if (this.busy <= 0 && !this.dead) this.play(this.air ? 'Jump_Idle' : this.base); }
    this.squash = Math.max(0, this.squash - dt*6);
    const q = Math.sin(this.squash*Math.PI)*.12, k = this.size; this.body.scale.set(k*(1+q*.6), k*(1-q), k*(1+q*.6));
    this.mixer.update(dt);
  }
  dispose(){ this.mixer.stopAllAction(); this.mat.dispose(); this.group.removeFromParent(); }
}

// Poeirinha dos passos, do pulo e da esquiva (um conjunto fixo, reaproveitado).
export function makeDust(scene){
  const geo = new THREE.SphereGeometry(1, 7, 5), list = [];
  for (let i = 0; i < 28; i++){ const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color:0xe8dcc0, transparent:true, depthWrite:false })); m.visible = false; scene.add(m); list.push({ m, life:0 }); }
  let next = 0;
  return {
    puff(x, z, n = 1, spread = .3, size = .13){ for (let i = 0; i < n; i++){ const p = list[next++ % list.length], a = Math.random()*6.28;
      p.life = 1; p.size = size*(.7 + Math.random()*.6); p.vx = Math.cos(a)*spread*2.4; p.vz = Math.sin(a)*spread*2.4;
      p.m.position.set(x + Math.cos(a)*spread*.4, .1, z + Math.sin(a)*spread*.4); p.m.visible = true; } },
    update(dt){ for (const p of list){ if (p.life <= 0) continue; p.life -= dt*2.4;
      p.m.position.x += p.vx*dt; p.m.position.z += p.vz*dt; p.m.position.y += dt*.5;
      p.m.scale.setScalar(p.size*(1.6 - p.life*.6)); p.m.material.opacity = Math.max(0, p.life)*.55; if (p.life <= 0) p.m.visible = false; } },
  };
}

export function makeSlime(color){
  const g = new THREE.Group(), body = new THREE.Group();
  body.add(ball(0, 0,.55,0, .75,.62,.75, lam(color, { transparent:true, opacity:.93 })));
  body.add(ball(0xffffff, -.28,.92,.3, .13,.09,.08));
  eyes(body, .68, .63, .26, .14);
  body.add(ball(0x3a1020, 0,.4,.74, .14,.07,.05));
  g.add(body);
  return { group:g, update(t, moving){ const k = Math.sin(t*(moving?11:4)); body.scale.set(1 - k*.07, 1 + k*.1, 1 - k*.07); body.position.y = moving ? Math.abs(Math.sin(t*5.5))*.45 : 0; } };
}

export function makeWolf(color = 0x8d93a8){
  const g = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group(), legs = [];
  body.add(ball(color, 0,.8,0, .48,.45,.75)); body.add(ball(0xf2f0ea, 0,.66,.32, .33,.3,.42));
  head.add(ball(color, 0,0,0, .42,.38,.38)); head.add(ball(0xf2f0ea, 0,-.1,.32, .22,.17,.26)); head.add(ball(0x15121c, 0,-.05,.57, .08));
  eyes(head, .08, .31, .17, .09);
  for (const s of [-1,1]){ const e = new THREE.Mesh(new THREE.ConeGeometry(.15,.36,8), lam(color)); e.position.set(s*.25,.4,-.02); e.rotation.z = -s*.25; e.castShadow = true; head.add(e); }
  head.position.set(0,1.18,.66);
  for (const [x,z] of [[-.27,.4],[.27,.4],[-.27,-.4],[.27,-.4]]){ const l = new THREE.Group(); l.position.set(x,.62,z);
    l.add(ball(color,0,-.25,0,.14,.32,.15)); l.add(ball(0xf2f0ea,0,-.53,.06,.15,.1,.2)); body.add(l); legs.push(l); }
  const tail = ball(color, 0,1.02,-.82, .17,.17,.45); tail.rotation.x = .6; body.add(tail);
  body.add(head); g.add(body);
  return { group:g, update(t, moving){ legs.forEach((l,i) => l.rotation.x = moving ? Math.sin(t*13 + (i===1||i===2 ? Math.PI : 0))*.7 : 0);
    tail.rotation.y = Math.sin(t*6)*.4; head.position.y = 1.18 + Math.sin(t*3)*.025; } };
}

// A cobrinha preta: segue o dono deixando um rastro de gomos.
export const STAGES = [ { nome:'Filhote', need:0 }, { nome:'Serpente', need:60 }, { nome:'Serpente Sombria', need:200 } ];
export const stageOf = xp => xp >= 200 ? 2 : xp >= 60 ? 1 : 0;
export class Snake {
  constructor(stage){
    this.group = new THREE.Group(); this.stage = stage; const N = 22 + stage*7, s = .25 + stage*.055; this.size = s;
    const dark = lam(0x2b2440), belly = lam(stage === 2 ? 0xb06cff : 0xe8c65a);
    this.segs = [];
    for (let i = 0; i < N; i++){ const seg = new THREE.Group(), k = s*(1 - (i/N)*.62);
      seg.add(ball(0,0,0,0,k,k,k,dark)); if (i % 2 === 0) seg.add(ball(0,0,-k*.34,0,k*.82,k*.7,k*.82,belly)); this.group.add(seg); this.segs.push(seg); }
    const h = this.head = new THREE.Group();
    h.add(ball(0,0,0,0,s*1.55,s*1.3,s*1.65,dark));
    eyes(h, s*.45, s*1.22, s*.68, s*.46);
    this.tongue = ball(0xff4466, 0,-s*.35,s*1.9, s*.14,s*.06,s*.55); h.add(this.tongue);
    if (stage >= 1){ for (const x of [-1,1]) h.add(ball(0, x*s*1.35, -s*.15, -s*.5, s*.8, s*1.15, s*.35, dark)); }
    if (stage >= 2){ for (const x of [-1,1]){ const c = new THREE.Mesh(new THREE.ConeGeometry(s*.35,s*1.5,8), belly); c.position.set(x*s*.8,s*1.4,-s*.2); c.rotation.z = -x*.45; h.add(c); }
      const aura = glow(0x9b4dff, s*7); aura.material.opacity = .35; h.add(aura); }
    this.group.add(h); this.lunge = 0; this.pos = new THREE.Vector3(); this.trail = [];
  }
  place(x,z){ this.pos.set(x,0,z); this.trail = []; for (let i = 0; i < 200; i++) this.trail.push({ x:x + Math.sin(i*.09)*.45, z:z - i*.035 }); }
  attack(target){ this.lunge = .45; this.target = target; }
  update(dt, t, owner, facing){
    let tx = owner.x - Math.sin(facing + .7)*1.8, tz = owner.z - Math.cos(facing + .7)*1.8;
    if (this.lunge > 0){ this.lunge -= dt; tx = this.target.x; tz = this.target.z; }
    const dx = tx - this.pos.x, dz = tz - this.pos.z, d = Math.hypot(dx,dz);
    if (d > 14){ this.place(tx,tz); return; }
    if (d > .25){ const v = Math.min(d, dt*(this.lunge > 0 ? 18 : Math.min(11, d*4))); this.pos.x += dx/d*v; this.pos.z += dz/d*v; this.dir = Math.atan2(dx,dz); }
    const first = this.trail[0];
    if (Math.hypot(this.pos.x-first.x, this.pos.z-first.z) > .05){ this.trail.unshift({ x:this.pos.x, z:this.pos.z }); if (this.trail.length > 260) this.trail.pop(); }
    const gap = this.size*.6; let acc = 0, k = 0;
    for (let i = 1; i < this.trail.length && k < this.segs.length; i++){
      acc += Math.hypot(this.trail[i].x-this.trail[i-1].x, this.trail[i].z-this.trail[i-1].z);
      while (acc >= gap*(k+1) && k < this.segs.length){ const p = this.trail[i], w = Math.sin(t*5 - k*.6)*.05;
        this.segs[k].position.set(p.x + w, this.size*(1 - k/this.segs.length*.7), p.z); this.segs[k].rotation.y = this.dir || 0; k++; }
    }
    this.head.position.set(this.pos.x, this.size*2.4 + Math.sin(t*3)*.05, this.pos.z); this.head.rotation.y = this.dir || 0;
    this.tongue.visible = Math.sin(t*4) > .6;
  }
  dispose(){ this.group.removeFromParent(); this.group.traverse(o => { if (o.material) o.material.dispose(); }); }
}

export function makeEgg(color, spots){
  const g = new THREE.Group();
  const shell = ball(color, 0,.75,0, .55,.75,.55); g.add(shell);
  for (let i = 0; i < 14; i++){ const a = i*2.4, h = -.6 + (i%7)*.2, r = Math.sqrt(1-h*h);
    g.add(ball(spots, Math.cos(a)*r*.54, .75 + h*.74, Math.sin(a)*r*.54, .09,.11,.09)); }
  return g;
}
