// Os pets: todos evoluem até o mesmo tamanho de bicho gigante e têm a mesma força.
import * as THREE from 'three';
import { Snake } from './snake.js';
import { makeModel } from './models.js';
import { glow, ground } from './world.js';
import { Dragon } from './dragon.js';

// Só os bichos da série. Cada jogador recebe um, sorteado no ovo, e fica com ele.
export const PETS = { cobra:'Cobra', lobo:'Lobo', leao:'Leão', aguia:'Águia', dragao:'Dragão', raposa:'Raposa', cervo:'Cervo', touro:'Touro', cavalo:'Cavalo', husky:'Husky' };
export const drawPet = () => { const k = Object.keys(PETS); return k[Math.floor(Math.random()*k.length)]; };
export const BORN = { cobra:'Nasceu uma cobrinha preta!', lobo:'Nasceu um lobinho!', leao:'Nasceu um leãozinho!', aguia:'Nasceu um filhote de águia!', dragao:'Nasceu um dragãozinho!', raposa:'Nasceu uma raposinha!', cervo:'Nasceu um filhote de cervo!', touro:'Nasceu um bezerro bravo!', cavalo:'Nasceu um potrinho!', husky:'Nasceu um filhote de husky!' };
const LOOK = { lobo:['lobo'], leao:['leao'], aguia:['aguia'], dragao:['dragon'], raposa:['raposa'], cervo:['cervo'], touro:['touro'], cavalo:['cavalo'], husky:['husky'] };
// força igual para todos: só o nível conta
export const petStats = (lv, stage) => ({ hp:Math.round(90 + lv*11 + stage*15), dmg:Math.round(9 + lv*2 + stage*3) });

class Beast {
  constructor(kind, stage){
    // o dragão ganha a forma adulta a partir do 4º estágio
    const [name, tint] = kind === 'dragao' && stage >= 4 ? ['dragon_evolved'] : LOOK[kind], made = makeModel(name, 1, tint);
    this.anim = made; this.group = new THREE.Group(); this.body = made.group; this.group.add(this.body); this.stage = stage;
    const k = .55 + stage*.15; this.body.scale.setScalar(k); this.size = .2 + stage*.05; this.reach = k;
    if (stage >= 5){ const a = glow(stage >= 8 ? 0xff2e4d : 0x8a5cff, 3.2); a.position.y = .9; a.material.opacity = .3; this.body.add(a); }
    this.pos = new THREE.Vector3(); this.lunge = 0; this.dir = 0;
  }
  place(x, z){ this.pos.set(x,0,z); this.group.position.set(x, ground(x,z), z); }
  push(v, r){ Snake.prototype.push.call(this, v, r); }
  attack(target){ this.lunge = this.wind = .55; this.target = target; }
  update(dt, t, owner, facing, goal){
    let tx = goal ? goal.x : owner.x - Math.sin(facing + 1.15)*(2 + this.reach), tz = goal ? goal.z : owner.z - Math.cos(facing + 1.15)*(2 + this.reach);
    if (this.lunge > 0){ this.lunge -= dt; tx = this.target.x; tz = this.target.z; }
    const dx = tx - this.pos.x, dz = tz - this.pos.z, d = Math.hypot(dx,dz);
    if (d > 16){ this.place(tx,tz); return; }
    let moving = false;
    if (d > .3){ const v = Math.min(d, dt*(this.boost || (this.lunge > 0 ? 18 : Math.min(11, d*4)))); this.pos.x += dx/d*v; this.pos.z += dz/d*v; this.push(this.pos, this.size*1.5); moving = v/(dt || 1) > .6;
      this.dir += Math.atan2(Math.sin(Math.atan2(dx,dz)-this.dir), Math.cos(Math.atan2(dx,dz)-this.dir))*Math.min(1, dt*12); }
    this.group.position.set(this.pos.x, ground(this.pos.x,this.pos.z) + (this.lunge > 0 ? Math.sin(this.lunge*7)*.4 : 0), this.pos.z); this.group.rotation.y = this.dir;
    this.wind = Math.max(0, (this.wind || 0) - dt);
    this.anim.update(t, moving, this.wind/.55);
  }
  dispose(){ this.group.removeFromParent(); this.group.traverse(o => { o.material?.dispose(); if (o.geometry && !o.geometry.userData.keep && !o.isSprite) o.geometry.dispose(); }); this.anim.dispose(); }
}
export const makePet = (kind, stage) => kind === 'dragao' ? new Dragon(stage) : kind && kind !== 'cobra' && PETS[kind] ? new Beast(kind, stage) : new Snake(stage);
