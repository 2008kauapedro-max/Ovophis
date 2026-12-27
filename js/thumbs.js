// Miniaturas do criador de boneco: cada opção aparece como imagem, sem nome.
import { makeHero } from './heroi.js';
import * as THREE from 'three';
import { makeCharacter } from './assets.js';
import { makePet } from './pet.js';

let shot = null; const cache = new Map();
// altura do centro e meia largura do enquadramento, nas medidas do boneco
const FRAME = { body:[1.08,1.15], hood:[1.95,.32], mask:[1.85,.28], glasses:[1.85,.28], beard:[1.8,.3], style:[1.95,.32], head:[1.95,.32], hat:[2.4,.55], face:[2.14,.38], torso:[1.45,.5], arms:[1.4,.6], legs:[.62,.66], boots:[.24,.4], cape:[1.2,1], back:[1.5,1.05], shoulder:[1.75,.55], weapon:[1.15,1.15], shield:[1.1,.8] };
function studio(){
  if (shot) return shot;
  const r = new THREE.WebGLRenderer({ alpha:true, antialias:true, preserveDrawingBuffer:true }); r.setSize(120, 120);
  const s = new THREE.Scene(), c = new THREE.OrthographicCamera(-1,1,1,-1,.1,40), sun = new THREE.DirectionalLight(0xfff2e0, 2.2); sun.position.set(-2,3,4);
  s.add(sun, new THREE.HemisphereLight(0xffffff, 0x50406a, 1.5)); return shot = { r, s, c };
}
function snap(obj, cx, cy, half, lift = 0){
  const { r, s, c } = studio();
  Object.assign(c, { left:-half, right:half, top:half, bottom:-half }); c.position.set(cx, cy + lift, 8); c.lookAt(cx, cy, 0); c.updateProjectionMatrix();
  s.add(obj); r.render(s, c); s.remove(obj); return r.domElement.toDataURL();
}
export function partImage(look, slot){
  const key = slot + JSON.stringify(look); if (cache.has(key)) return cache.get(key);
  const h = makeCharacter(look, 0, 2.1), k = 1, [y, half] = FRAME[slot] || [1.3,1.2];
  h.actions.Idle?.play(); h.mixer.update(0);
  h.group.rotation.y = slot === 'cape' || slot === 'back' ? Math.PI - .45 : slot === 'boots' || slot === 'legs' ? .65 : slot === 'weapon' || slot === 'shield' ? .25 : .35;
  const url = snap(h.group, 0, y*k, half*k, slot === 'boots' ? 3 : 0);
  h.mixer.stopAllAction(); h.mat.dispose(); cache.set(key, url); return url;
}
export function petImage(kind){
  const key = 'pet' + kind; if (cache.has(key)) return cache.get(key);
  const p = makePet(kind, 2); p.place(0,0); p.dir = 1.1; p.update(.016, 1, p.pos, 0, { x:0, z:0 });
  const box = new THREE.Box3().setFromObject(p.group), m = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
  const url = snap(p.group, m.x, m.y, Math.max(size.x, size.y)*.56, 3); p.dispose(); cache.set(key, url); return url;
}
// boneco inteiro, para a tela de inventário
// com equip, mostra o boneco vestido do mesmo jeito que ele anda pelo mapa
export function heroImage(look, equip){
  const key = 'hero' + JSON.stringify([look, equip]); if (cache.has(key)) return cache.get(key);
  const h = equip ? makeHero(look, equip) : makeCharacter(look, 0, 2.1), { r } = studio();
  h.actions.Idle?.play(); h.mixer.update(0); h.group.rotation.y = .35; if (equip) h.group.scale.setScalar(2.1/1.75);
  r.setSize(360, 360); const url = snap(h.group, 0, 1.22, 1.38); r.setSize(120, 120);
  h.mixer.stopAllAction(); h.mat.dispose(); cache.set(key, url); return url;
}
