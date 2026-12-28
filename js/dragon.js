// O dragão da série: quatro tamanhos (modelos próprios) e uma cor nova a cada evolução.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { Snake } from './snake.js';
import { glow, ground } from './world.js';
import { skin, bones, pose } from './rig.js';

// giro de cada modelo para ficar de frente (+z)
// back: puxa o modelo para trás (o adulto tem a cauda comprida: o quadril fica no centro, embaixo de quem monta)
const FORMS = [ { turn:0 }, { turn:0 }, { turn:0 }, { turn:0, back:-.45 } ];
// cada fase do jogo: forma, cor e altura. Quando muda de tamanho ele leva a cor que já tinha.
const LARANJA = 22, AZUL = 212, ROXO = 278, VERDE = 128, DOURADO = 47;
const STEPS = [ [0,LARANJA,.36], [0,AZUL,.4], [1,AZUL,1.05], [1,ROXO,1.18], [2,ROXO,1.6], [2,VERDE,1.75], [3,VERDE,3.4], [3,DOURADO,4.2], [3,DOURADO,4.9], [3,DOURADO,5.6] ];
export const RIDE_DRAGON = 6;   // dá para montar quando vira adulto
// o que o dragão ganha em cada fase (título e o que muda de verdade)
export const DRAGON_NEWS = [ null,
  ['Seu dragão ficou azul!', 'As escamas e o fogo mudaram de cor. Ele está com mais vida e o sopro bate mais forte.'],
  ['Ele desceu pro chão!', 'Seu filhote cresceu: agora anda ao seu lado, voa no dash e cospe fogo voando.'],
  ['Seu dragão ficou roxo!', 'Fogo roxo, mais vida e sopro mais forte.'],
  ['Virou um dragão jovem!', 'Corpo novo, maior e com asas fortes. Ele aguenta muito mais luta.'],
  ['Seu dragão ficou verde!', 'Fogo verde, mais vida e sopro mais forte. Falta pouco pra ele virar adulto.'],
  ['Seu dragão é adulto!', 'Ele ganhou uma sela! Agora você pode montar e usar o dragão como transporte.'],
  ['Dragão dourado!', 'Uma aura dourada envolve ele. Mais vida e um sopro ainda mais forte.'],
  ['Ele ficou ainda maior!', 'Mais tamanho, mais vida e mais força.'],
  ['Tamanho máximo!', 'Seu dragão chegou no auge. É o maior que existe.'] ];

// o filhote veio com um olho aberto e o outro quase fechado: o olho bom é espelhado por cima do outro.
// Só um círculo em volta do olho é trocado; a boca e o resto da cabeça ficam como vieram.
function sameEyes(src){
  const C = .085, EX = -.1, EY = .775, R = .155, geo = src.index ? src.toNonIndexed() : src, names = Object.keys(geo.attributes), out = Object.fromEntries(names.map(n => [n, []]));
  const read = (v, flip) => Object.fromEntries(names.map(n => { const a = geo.attributes[n], p = Array.from(a.array.subarray(v*a.itemSize, (v+1)*a.itemSize));
    if (flip){ if (n === 'position') p[0] = 2*C - p[0]; if (n === 'normal' || n === 'tangent') p[0] = -p[0]; if (n === 'tangent') p[3] = -p[3]; } return [n, p]; }));
  // positivo = fora do círculo do olho (só na frente da cabeça)
  const outside = p => { const [x, y, z] = p.position; return z < .05 ? 1 : Math.hypot(x - EX, y - EY) - R; };
  const add = (tri, sign) => { const poly = [], f = tri.map(p => outside(p)*sign);
    for (let k = 0; k < 3; k++){ const j = (k+1)%3, a = tri[k], b = tri[j]; if (f[k] >= 0) poly.push(a);
      if ((f[k] >= 0) !== (f[j] >= 0)){ const t = f[k]/(f[k] - f[j]); poly.push(Object.fromEntries(names.map(n => [n, a[n].map((x, i) => x + (b[n][i] - x)*t)]))); } }
    for (let k = 1; k + 1 < poly.length; k++) for (const p of [poly[0], poly[k], poly[k+1]]) for (const n of names) out[n].push(...p[n]); };
  for (let v = 0; v < geo.attributes.position.count; v += 3){
    add([read(v), read(v+1), read(v+2)], 1);                               // original, sem o olho ruim
    add([read(v+2, true), read(v+1, true), read(v, true)], -1);            // espelho, só o olho
  }
  const r = new THREE.BufferGeometry(); for (const n of names) r.setAttribute(n, new THREE.Float32BufferAttribute(out[n], geo.attributes[n].itemSize));
  r.computeBoundingBox(); r.computeBoundingSphere(); return r;
}

const lib = [];
export async function loadDragon(){
  const gl = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  await Promise.all(FORMS.map(async (f, i) => {
    const g = await gl.loadAsync(`assets/m/q/dragao${i}.glb?v=6`); g.scene.updateMatrixWorld(true);
    let mesh; g.scene.traverse(o => { if (o.isMesh) mesh = o; });
    // passa para números soltos, vira de frente e deixa com 1 de altura, em pé no chão
    const geo = new THREE.BufferGeometry(), src = mesh.geometry;
    for (const [name, a] of Object.entries(src.attributes)){ const out = new Float32Array(a.count*a.itemSize);
      for (let v = 0; v < a.count; v++) for (let k = 0; k < a.itemSize; k++) out[v*a.itemSize+k] = k === 0 ? a.getX(v) : k === 1 ? a.getY(v) : k === 2 ? a.getZ(v) : a.getW(v);
      geo.setAttribute(name, new THREE.BufferAttribute(out, a.itemSize)); }
    geo.setIndex(src.index); geo.applyMatrix4(mesh.matrixWorld); geo.rotateY(f.turn); geo.computeBoundingBox();
    const b = geo.boundingBox, h = b.max.y - b.min.y; geo.translate(-(b.min.x+b.max.x)/2, -b.min.y, -(b.min.z+b.max.z)/2); geo.scale(1/h, 1/h, 1/h); if (f.back) geo.translate(0, 0, f.back); geo.computeBoundingBox();
    const out = i === 0 ? sameEyes(geo) : geo;
    out.userData.keep = true; skin(out, i);
    lib[i] = { geo:out, mat:mesh.material };
  }));
}

// a cor muda só no que é colorido: a escama preta continua preta
const HUE = `uniform float hueTurn; vec3 turnHue(vec3 c){ const vec3 k = vec3(.57735); float a = cos(hueTurn); return max(vec3(0.), c*a + cross(k, c)*sin(hueTurn) + k*dot(k, c)*(1.-a)); }`;
function dress(src, u){
  const m = src.clone(); m.emissiveIntensity = .95;
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + HUE)
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = turnHue(diffuseColor.rgb);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance = turnHue(totalEmissiveRadiance);');
  };
  m.customProgramCacheKey = () => 'dragao';
  return m;
}
const turnOf = hue => THREE.MathUtils.degToRad(hue - LARANJA);
const colorOf = hue => new THREE.Color().setHSL(hue/360, 1, .5);

// sela de couro com guidão; medidas na escala do dragão (altura 1)
function makeSaddle(){
  const g = new THREE.Group(), M = (color, metalness = .1, roughness = .7) => new THREE.MeshStandardMaterial({ color, metalness, roughness });
  const couro = M(0x6b3a1c), escuro = M(0x2c170c), ouro = M(0xd9a53a, .85, .35);
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x,y,z); m.rotation.set(rx,ry,rz); m.castShadow = true; g.add(m); return m; };
  add(new THREE.SphereGeometry(.085, 18, 12), escuro, 0, -.02, 0).scale.set(1.15, .36, 1.35);           // manta
  add(new THREE.SphereGeometry(.062, 18, 12), couro, 0, .004, 0).scale.set(1, .5, 1.45);                // assento
  add(new THREE.TorusGeometry(.05, .015, 8, 16, Math.PI), couro, 0, .012, -.07, -.25);                  // encosto
  add(new THREE.TorusGeometry(.05, .0045, 6, 16, Math.PI), ouro, 0, .024, -.076, -.25);
  add(new THREE.CylinderGeometry(.011, .015, .11, 8), escuro, 0, .048, .097, .28);                      // haste
  add(new THREE.CylinderGeometry(.008, .008, .15, 8), ouro, 0, .1, .112, 0, 0, Math.PI/2);              // guidão
  for (const s of [-1,1]){
    add(new THREE.CylinderGeometry(.0125, .0125, .04, 10), couro, s*.075, .1, .112, 0, 0, Math.PI/2);    // punho
    add(new THREE.SphereGeometry(.012, 8, 6), ouro, s*.098, .1, .112);
    add(new THREE.BoxGeometry(.012, .11, .03), escuro, s*.098, -.075, .01, 0, 0, s*.14);                 // estribo
    add(new THREE.TorusGeometry(.022, .006, 6, 12), ouro, s*.107, -.14, .01, 0, Math.PI/2);
  }
  g.seat = new THREE.Object3D(); g.seat.position.set(0, .036, -.005); g.add(g.seat);
  g.grips = [-1,1].map(s => { const o = new THREE.Object3D(); o.position.set(s*.072, .102, .11); g.add(o); return o; });
  return g;
}
// deitado pra frente quando montado, girando em volta do quadril
const TILT = 1, PIVOT = new THREE.Vector3(0, .32, .03);
// onde a sela fica: em pé no chão e deitado no voo
const SEAT_UP = new THREE.Vector3(0, .6, -.075), SEAT_FLY = new THREE.Vector3(0, .575, .055);

export class Dragon {
  constructor(stage){
    const [form, hue, h] = STEPS[stage], f = lib[form];
    this.stage = stage; this.hue = hue; this.h = h; this.form = form; this.anim = { update(){}, hit(){}, dispose(){} };
    this.u = { hueTurn:{ value:turnOf(hue) } };
    this.mat = dress(f.mat, this.u);
    const mesh = new THREE.SkinnedMesh(f.geo, this.mat); mesh.castShadow = true; mesh.frustumCulled = false;
    const rig = bones(form); this.rig = rig.map; mesh.add(rig.map.hips); mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(rig.list)); this.stepPhase = 0; this.walkK = 0; this.flyK = 0;
    this.group = new THREE.Group(); this.body = new THREE.Group(); this.tilt = new THREE.Group(); this.tilt.rotation.order = 'ZXY'; this.tilt.position.copy(PIVOT); mesh.position.copy(PIVOT).negate(); this.tilt.add(mesh); this.body.add(this.tilt); this.body.scale.setScalar(h); this.group.add(this.body);
    if (stage >= RIDE_DRAGON){ this.saddle = makeSaddle(); this.saddle.position.copy(SEAT_UP).sub(PIVOT); this.tilt.add(this.saddle); }
    this.bank = 0; this.tiltK = 0; this.moved = 0;
    this.size = .15 + h*.12; this.reach = Math.min(1.6, h*.6); this.flyer = form === 0;
    this.seatY = h*1.1*.42; this.air = false; this.alt = 0;
    // chamas do sopro e faíscas da evolução
    this.fire = Array.from({ length:14 }, () => { const s = glow(colorOf(hue), 1); s.visible = false; this.group.add(s); return s; });
    this.aura = glow(colorOf(hue), h*3); this.aura.position.y = h*.5; this.aura.material.opacity = stage >= 7 ? .22 : 0; this.group.add(this.aura);
    this.pos = new THREE.Vector3(); this.dir = 0; this.lunge = 0; this.wind = 0; this.lift = 0; this.phase = 0; this.evo = 0; this.breath = 0;
  }
  place(x, z){ this.pos.set(x,0,z); this.group.position.set(x, ground(x,z), z); }
  push(v, r){ Snake.prototype.push.call(this, v, r); }
  attack(target){ this.lunge = this.wind = .7; this.breath = .65; this.target = target; }
  mount(on){ this.ridden = on; this.air = false; this.alt = 0; this.body.scale.setScalar(this.h*(on ? 1.1 : 1)); if (!on) this.lastDir = undefined; }
  // fica transparente quando atrapalha a visão
  fade(want, dt){
    this.see = (this.see ?? 1) + (want - (this.see ?? 1))*Math.min(1, dt*8);
    const clear = this.see < .97; if (clear !== this.mat.transparent){ this.mat.transparent = clear; this.mat.needsUpdate = true; }
    this.mat.opacity = clear ? this.see : 1;
    if (this.saddle) this.saddle.visible = this.ridden || this.see > .6;
  }
  seatPoint(out){ this.saddle.seat.updateWorldMatrix(true, false); return this.saddle.seat.getWorldPosition(out); }
  gripPoint(i, out){ return this.saddle.grips[i].getWorldPosition(out); }
  // evolução: sobe girando, com a cor antiga virando a nova
  evolve(from){
    const old = STEPS[from]; this.evo = this.evoTime = 3; this.hue0 = old[1]; this.h0 = old[2];
    this.u.hueTurn.value = turnOf(this.hue0); this.body.scale.setScalar(this.h0);
  }
  update(dt, t, owner, facing, goal){
    const side = this.flyer ? (this.show ? .75 : .46) : 1.2 + Math.max(this.reach, this.h*.6), ang = facing + (this.flyer ? 1.5 : 1.15);
    let tx = goal ? goal.x : owner.x - Math.sin(ang)*side, tz = goal ? goal.z : owner.z - Math.cos(ang)*side;
    // o recém-nascido acompanha junto, sem ficar para trás (senão ele para na frente da câmera)
    const ox = this.last ? owner.x - this.last.x : 0, oz = this.last ? owner.z - this.last.z : 0, step = Math.hypot(ox, oz);
    this.last = { x:owner.x, z:owner.z }; this.moved = step < 3 ? step/(dt || 1) : 0;
    if (this.flyer && !goal && this.lunge <= 0 && step < 3){ this.pos.x += ox; this.pos.z += oz; }
    if (this.lunge > 0){ this.lunge -= dt; const ax = this.pos.x - this.target.x, az = this.pos.z - this.target.z, ad = Math.hypot(ax,az) || 1, keep = 1.2 + this.h*.5;
      tx = this.target.x + ax/ad*keep; tz = this.target.z + az/ad*keep; this.dir = Math.atan2(-ax, -az); }
    const dx = tx - this.pos.x, dz = tz - this.pos.z, d = Math.hypot(dx,dz);
    if (d > 16){ this.place(tx,tz); return; }
    let speed = 0;
    if (d > (this.flyer ? .12 : .3) && this.evo <= 0){ const v = Math.min(d, dt*(this.boost || Math.min(12, d*(this.flyer ? 7 : 4)))); this.pos.x += dx/d*v; this.pos.z += dz/d*v; speed = v/(dt || 1);
      if (!this.flyer) this.push(this.pos, this.size*1.5);
      if (speed > .6 && this.lunge <= 0) this.turnTo(Math.atan2(dx,dz), dt); }
    else if (this.lunge <= 0 && this.flyer) this.turnTo(facing, dt*.5);
    // voa quando dá dash, quando corre muito e quando briga
    // montado ele só voa quando o dono levanta voo; no chão anda normal
    const flying = this.ridden ? this.air : this.flyer || this.boost > 0 || speed > 8 || !!goal || this.lunge > 0;
    if (this.ridden) speed = this.moved;
    const high = this.ridden ? (this.air ? .25 : 0) : this.flyer ? (this.show ? .5 : 1.32 + (this.ownerY || 0)) : flying ? .55 + this.h*.2 : 0;
    // montado: inclina pra frente e tomba pro lado nas curvas
    const turn = this.ridden && this.lastDir !== undefined && dt ? Math.atan2(Math.sin(this.dir - this.lastDir), Math.cos(this.dir - this.lastDir))/dt : 0; this.lastDir = this.dir;
    this.bank += (THREE.MathUtils.clamp(-turn*.14, -.42, .42) - this.bank)*Math.min(1, dt*5);
    this.tiltK += ((this.ridden && this.air ? 1 : 0) - this.tiltK)*Math.min(1, dt*6);
    if (this.saddle){ const k = this.tiltK; this.saddle.position.lerpVectors(SEAT_UP, SEAT_FLY, k).sub(PIVOT); this.saddle.rotation.x = THREE.MathUtils.lerp(0, -TILT, k); }
    this.tilt.rotation.set(TILT*this.tiltK, 0, this.bank);
    this.lift += (high - this.lift)*Math.min(1, dt*6);
    this.phase += dt*(this.flyer ? 14 - this.h*4 : flying ? 10 : speed > .6 ? 7 : 2.2);
    // mistura suave entre parado, andando e voando
    const walking = !flying && speed > .5;
    this.walkK += ((walking ? 1 : 0) - this.walkK)*Math.min(1, dt*8); this.flyK += ((flying || this.evo > 0 ? 1 : 0) - this.flyK)*Math.min(1, dt*7);
    this.stepPhase += dt*(walking ? Math.min(13, 4 + speed*1.6/Math.max(.6, this.h*.6)) : 0);
    const hop = walking ? Math.abs(Math.cos(this.stepPhase))*.035*this.h : 0, bob = this.flyer || flying ? Math.sin(this.phase*.45)*.08 : 0;
    this.body.position.y = hop; this.body.rotation.x += ((this.ridden ? 0 : flying ? .16 : speed > .6 ? .08 : 0) - this.body.rotation.x)*Math.min(1, dt*6);
    this.body.scale.y = this.body.scale.x*(1 + (flying ? 0 : Math.sin(t*2.6)*.012));
    let y = this.lift + bob + (this.ridden ? this.alt || 0 : 0), spin = 0;
    if (this.evo > 0){
      this.evo -= dt; const k = 1 - Math.max(0, this.evo)/this.evoTime, ease = k*k*(3 - 2*k);
      spin = ease*Math.PI*10; y += Math.sin(Math.PI*k)*1.1;
      const morph = THREE.MathUtils.smoothstep(k, .35, .75);
      this.u.hueTurn.value = turnOf(this.hue0 + (this.hue - this.hue0)*morph); this.body.scale.setScalar(this.h0 + (this.h - this.h0)*morph);
      this.phase += dt*16;
      this.aura.material.opacity = Math.sin(Math.PI*k)*.45; this.aura.scale.setScalar(this.h*(2 + Math.sin(Math.PI*k)*1.5 + Math.sin(t*30)*.2));
      // faíscas em espiral em volta dele
      this.fire.forEach((s, i) => { const a = t*7 + i*.9, r = this.h*(.5 + .5*Math.sin(Math.PI*k)) + .25, up = (i/this.fire.length + k*2) % 1;
        s.visible = this.evo > 0; s.position.set(Math.cos(a)*r, this.lift + up*(this.h + 1.4), Math.sin(a)*r); s.scale.setScalar(.22 + .2*Math.sin(Math.PI*up)); s.material.color.copy(colorOf(morph > .5 ? this.hue : this.hue0)); s.material.opacity = 1; });
      if (this.evo <= 0){ this.aura.material.opacity = this.stage >= 7 ? .22 : 0; this.aura.scale.setScalar(this.h*3); this.u.hueTurn.value = turnOf(this.hue); this.body.scale.setScalar(this.h); this.fire.forEach(s => { s.visible = false; s.material.color.copy(colorOf(this.hue)); }); }
    } else this.blow(dt, t, y + hop);
    pose(this.rig, this.form, { walk:this.walkK, fly:this.flyK, step:this.stepPhase, flap:this.phase, t, attack:this.lunge > 0 ? 1 - this.lunge/.7 : 0, ride:this.tiltK });
    this.group.position.set(this.pos.x, ground(this.pos.x,this.pos.z) + y, this.pos.z); this.group.rotation.y = this.dir + spin;
  }
  turnTo(a, dt){ this.dir += Math.atan2(Math.sin(a-this.dir), Math.cos(a-this.dir))*Math.min(1, dt*12); }
  // sopro de fogo: as chamas saem da boca e abrem em leque até o alvo
  blow(dt, t, y){
    if (this.breath <= 0){ for (const s of this.fire) s.visible = false; return; }
    this.breath -= dt;
    const far = Math.max(1, Math.hypot(this.target.x - this.pos.x, this.target.z - this.pos.z));
    // o fogo sai de onde a cabeça está agora
    this.rig.head.updateWorldMatrix(true, false); const at = this.group.worldToLocal(this.rig.head.getWorldPosition(this.mouth ||= new THREE.Vector3())), from = at.z + this.h*.14, mouth = at.y;
    this.fire.forEach((s, i) => { const k = (t*2.6 + i/this.fire.length) % 1;
      s.visible = this.breath > 0; s.position.set(Math.sin(i*7.3)*k*.45, mouth + (.6 - mouth - y)*k + Math.cos(i*5.1)*k*.3, from + k*(far - from));
      s.scale.setScalar((.18 + k*.75)*(.7 + this.h*.25)); s.material.opacity = 1 - k*k; });
  }
  dispose(){ this.group.removeFromParent(); this.group.traverse(o => { if (o.isSprite || o.isMesh) o.material?.dispose(); }); }
}
