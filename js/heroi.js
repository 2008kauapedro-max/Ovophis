// Monta o boneco com o que está equipado (o meu e o dos amigos).
import * as THREE from 'three';
import { Hero } from './actors.js';
import * as Items from './items.js';
import { part } from './look.js';

export function makeHero(look, equip){
  const it = s => equip?.[s] ? Items.info(equip[s]) : null, worn = {};
  for (const slot of ['weapon','shield']){ const i = it(slot); if (i && i.slot === slot) worn[slot] = { obj:Items.model(i.id), y:slot === 'weapon' ? -.12 : 0 }; }
  if (worn.weapon && it('weapon').style === 'bow'){ const bow = new THREE.Group(), inner = worn.weapon.obj; inner.rotation.set(Math.PI/2, 0, 0); bow.add(inner); worn.shield = { obj:bow, y:-.02 }; worn.weapon = { obj:new THREE.Group(), y:0 }; }
  const shown = Object.assign({}, look, { item:worn });
  shown.armor = Object.fromEntries(['head','chest','boots','hands','neck'].map(s => [s, it(s)?.art]).filter(x => x[1]));
  const hero = new Hero(shown, 0, 1.75);
  const style = it('weapon')?.style || part('weapon', look.weapon).style;
  hero.setWeapon(style === 'heavy'); hero.sword = style === 'sword' || style === 'heavy';
  return hero;
}
