import * as THREE from 'three';
import { makeCharacter } from './assets.js';
import { glow, ground } from './world.js';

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
    this.guarding = false; this.body = this.group.children[0]; this.size = this.body.scale.x; this.squash = 0; this.air = false;
    // guarda a postura de pé (antes de qualquer animação): é a base do andar agachado
    this.stand = ['hips','upperlegl','upperlegr','lowerlegl','lowerlegr','footl','footr'].map(n => this.body.getObjectByName(n)).filter(Boolean).map(b => [b, b.quaternion.clone(), b.position.clone()]);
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
    const free = this.busy <= 0 && !this.dead && !this.air && !this.guarding;
    if (b !== this.base){ this.base = b; if (free) this.play(b, .18); }
    if (free && this.current && b !== 'Idle') this.current.timeScale = b === 'Walking_A' ? Math.max(.6, speed/2.6) : Math.max(.75, speed/5.6);
  }
  act(name, time, speed){ if (this.dead) return; this.play(name, .07, true, speed); this.busy = time; }
  rest(){ return this.air ? 'Jump_Idle' : this.guarding ? 'Blocking' : this.base; }
  guard(on){ if (on === this.guarding) return; this.guarding = on; if (!this.dead && !this.air && this.busy <= 0) this.play(this.rest(), .1); }
  jump(){ if (this.dead) return; this.air = true; this.busy = 0; this.play('Jump_Start', .06, true, 2.2); this.floatIn = .2; }
  land(){ if (!this.air) return; this.air = false; this.squash = 1; if (!this.dead && this.busy <= 0) this.play(this.rest(), .12); }
  lean(forward, side, dt){
    const k = Math.min(1, dt*9), r = this.body.rotation;
    r.x += ((this.dead ? 0 : forward) - r.x)*k; r.z += ((this.dead ? 0 : side) - r.z)*k;
  }
  die(){ this.dead = true; this.busy = 0; this.air = false; this.play('Death_A', .1, true); }
  revive(){ this.guarding = false; this.dead = false; this.air = false; this.busy = 0; this.base = 'Idle'; this.body.rotation.set(0,0,0); this.mixer.stopAllAction(); this.current = null; this.play('Idle', 0); }
  update(dt){
    if (this.air && this.floatIn > 0){ this.floatIn -= dt; if (this.floatIn <= 0 && this.busy <= 0) this.play('Jump_Idle', .1); }
    if (this.busy > 0){ this.busy -= dt; if (this.busy <= 0 && !this.dead) this.play(this.rest()); }
    this.squash = Math.max(0, this.squash - dt*6);
    const q = Math.sin(this.squash*Math.PI)*.12, k = this.size; this.low = (this.low || 0) + ((this.crouching && !this.dead ? 1 : 0) - (this.low || 0))*Math.min(1, dt*12);
    this.body.scale.set(k*(1+q*.6), k*(1-q), k*(1+q*.6));
    for (const [o, v] of this.saved || []) o.copy(v);   // desfaz o ajuste do quadro anterior
    this.saved = null;
    this.mixer.update(dt);
    this.gait = (this.gait || 0) + dt*(this.pace || 0)*3.4;
    if (this.low > .01) this.squat(this.low);
    this.flat = (this.flat || 0) + ((this.prone && !this.dead ? 1 : 0) - (this.flat || 0))*Math.min(1, dt*9);
    if (this.flat > .01) this.crawl(this.flat, dt); else if (this.body.position.lengthSq()) this.body.position.set(0,0,0);
  }
  // deitado de barriga: braços à frente puxando, pernas empurrando
  crawl(k, dt){
    this.bones();
    const body = this.body; body.position.set(0, .3*k, -1.05*k);
    this.phase = (this.phase || 0) + dt*(this.pace || 0)*4.5;
    const saved = this.saved ||= [], keep = v => saved.push([v, v.clone()]);
    this.group.updateMatrixWorld(true);
    const axis = new THREE.Vector3(1,0,0).applyQuaternion(this.group.getWorldQuaternion(new THREE.Quaternion()));
    const R = new THREE.Quaternion(), P = new THREE.Quaternion();
    const set = (bone, angle) => { if (!bone) return; keep(bone.quaternion); bone.parent.getWorldQuaternion(P); R.setFromAxisAngle(axis, angle*k);
      bone.quaternion.premultiply(P).premultiply(R).premultiply(P.invert()); bone.updateMatrixWorld(true); };
    const s = Math.sin(this.phase);
    this.armBones.forEach((arm, i) => set(arm, -2.55 + (i ? -s : s)*.4));
    this.legs.forEach(([thigh, shin], i) => { set(thigh, (i ? s : -s)*.22); set(shin, .25 + Math.max(0, i ? s : -s)*.6); });
    set(this.neck, -.95);
  }
  bones(){
    if (this.legs) return; const find = n => this.body.getObjectByName(n);
    this.legs = ['l','r'].map(s => [find('upperleg'+s), find('lowerleg'+s), find('foot'+s)]); this.hips = find('hips'); this.spine = find('spine'); this.neck = find('head'); this.armBones = ['l','r'].map(s => find('upperarm'+s));
  }
  // agachar de verdade: as pernas saem da postura de pé, dobram e dão passos; o quadril desce até os pés tocarem o chão
  squat(k){
    this.bones();
    if (!this.hips || !this.legs[0][2] || !this.stand.length) return;
    const saved = this.saved = [], keep = v => saved.push([v, v.clone()]);
    for (const [bone, q, p] of this.stand){ keep(bone.quaternion); keep(bone.position); bone.quaternion.slerp(q, k); bone.position.lerp(p, k); }
    this.group.updateMatrixWorld(true);
    const axis = new THREE.Vector3(1,0,0).applyQuaternion(this.body.getWorldQuaternion(new THREE.Quaternion()));
    const R = new THREE.Quaternion(), P = new THREE.Quaternion(), V = new THREE.Vector3();
    const bend = (bone, angle) => { if (!bone) return; keep(bone.quaternion); bone.parent.getWorldQuaternion(P); R.setFromAxisAngle(axis, angle*k);
      bone.quaternion.premultiply(P).premultiply(R).premultiply(P.invert()); bone.updateMatrixWorld(true); };
    const feet = () => this.legs.map(leg => this.body.worldToLocal(leg[2].getWorldPosition(V)).y);
    const floor = Math.min(...feet());
    const walking = Math.min(1, this.pace || 0);
    this.legs.forEach(([thigh, shin, foot], i) => {
      const a = this.gait + i*Math.PI, swing = Math.sin(a)*.44*walking, lift = Math.max(0, Math.cos(a))*.5*walking;
      // parado: um pé à frente e outro atrás; andando: os dois alternam em volta do meio
      const base = walking*-.75 + (1 - walking)*(i ? -.35 : -1.15), knee = 1.7 + lift;
      const t = base + swing - lift*.35;
      bend(thigh, t); bend(shin, knee); bend(foot, -(t + knee));
    });
    const rise = Math.min(...feet()) - floor;
    keep(this.hips.position);
    const at = this.hips.getWorldPosition(new THREE.Vector3()); at.y -= rise*this.body.getWorldScale(V).y; this.hips.position.copy(this.hips.parent.worldToLocal(at)); this.hips.updateMatrixWorld(true);
    bend(this.spine, .3); bend(this.neck, -.26);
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
      p.m.position.set(x + Math.cos(a)*spread*.4, ground(x,z) + .1, z + Math.sin(a)*spread*.4); p.m.scale.setScalar(p.size); p.m.material.opacity = .5; p.m.visible = true; } },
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

export function makeEgg(color, spots){
  const g = new THREE.Group();
  const shell = ball(color, 0,.75,0, .55,.75,.55); g.add(shell);
  for (let i = 0; i < 14; i++){ const a = i*2.4, h = -.6 + (i%7)*.2, r = Math.sqrt(1-h*h);
    g.add(ball(spots, Math.cos(a)*r*.54, .75 + h*.74, Math.sin(a)*r*.54, .09,.11,.09)); }
  return g;
}
