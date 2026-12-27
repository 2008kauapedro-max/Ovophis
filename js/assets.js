import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { humanize } from './body.js';
import { flora, rock } from './flora.js';
import { part, SKINS, HAIRS } from './look.js';
import { accessories } from './extras.js';
import { loadHuman, makeHuman, HUMAN_FILES } from './human.js';

export const HEROES = {
  rogue_hooded:{ nome:'Capuz',    tex:'rogue',     show:['Knife'] },
  rogue:       { nome:'Ladino',   tex:'rogue',     show:['Knife','Knife_Offhand'] },
  knight:      { nome:'Cavaleiro',tex:'knight',    show:['1H_Sword','Round_Shield','Knight_Helmet','Knight_Cape'] },
  barbarian:   { nome:'Bárbaro',  tex:'barbarian', show:['1H_Axe','Barbarian_Round_Shield','Barbarian_Hat','Barbarian_Cape'] },
  mage:        { nome:'Mago',     tex:'mage',      show:['2H_Staff','Mage_Hat','Mage_Cape'] },
};
export const COLORS = [ {nome:'Original',hue:null,chip:'#c9c2b8'}, {nome:'Vermelho',hue:0,chip:'#d9443c'},
  {nome:'Azul',hue:215,chip:'#3b7be0'}, {nome:'Roxo',hue:275,chip:'#8b52d9'}, {nome:'Verde',hue:135,chip:'#3fae5c'},
  {nome:'Dourado',hue:46,chip:'#e8b93a'}, {nome:'Rosa',hue:325,chip:'#e0559f'}, {nome:'Laranja',hue:24,chip:'#e8702a'}, {nome:'Ciano',hue:184,chip:'#19b8c4'},
  {nome:'Preto',hue:260,sat:.12,light:.42,chip:'#2c2a33'}, {nome:'Branco',hue:215,sat:.08,light:2.1,chip:'#eef0f4'}, {nome:'Marrom',hue:22,sat:.55,light:.7,chip:'#7a4a28'} ];
const WEAPONS = /^(1H_|2H_|Knife|Throwable|Mug|Spellbook|Badge_|Rectangle_|Round_|Spike_|Barbarian_Round)/;
const PROPS = ['building_home_A_red','building_home_B_blue','building_tavern_red','building_market_yellow','building_blacksmith_blue',
 'building_church_blue','building_well_blue','building_tower_A_red','building_windmill_red','building_castle_blue',
 'tree_single_A','tree_single_B','trees_A_small','trees_B_small','rock_single_A','rock_single_C','rock_single_E',
 'mountain_A_grass_trees','mountain_B_grass','mountain_C','cloud_big','barrel','crate_A_big','tent','flag_blue',
 'wheelbarrow','sack','weaponrack','fence_wood_straight','tree_dead_large','tree_dead_medium','lantern_standing','gravestone','arch_gate'];
const HALLOWEEN = /^(tree_dead|lantern|gravestone|arch)/;
const CHARS = ['knight','barbarian','mage','rogue','rogue_hooded','sk_minion','sk_warrior'];

const models = {}, textures = {}, tinted = new Map();

export async function loadAll(progress){
  const gl = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), tl = new THREE.TextureLoader();
  const texNames = ['knight','barbarian','mage','rogue','skeleton','hex','halloween'];
  const total = texNames.length + CHARS.length + PROPS.length + HUMAN_FILES; let done = 0;
  const tick = () => progress(++done / total);
  await Promise.all([
    ...texNames.map(async n => { const t = await tl.loadAsync(`assets/t/${n}.png`);
      t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; textures[n] = t; tick(); }),
    ...[...CHARS, ...PROPS].map(async n => { models[n] = await gl.loadAsync(`assets/m/${n}.glb`); if (CHARS.includes(n)) humanize(models[n]); tick(); }),
    loadHuman(gl, tl, tick),
  ]);
}

// Troca só as cores fortes da roupa; pele, cabelo e metal continuam iguais.
function recolor(texName, color){
  const { hue, sat, light = 1 } = color;
  if (hue === null) return textures[texName];
  const key = [texName, hue, sat, light].join(); if (tinted.has(key)) return tinted.get(key);
  const img = textures[texName].image, c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const x = c.getContext('2d', { willReadFrequently:true }); x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height), p = d.data, col = new THREE.Color(), hsl = {};
  for (let i = 0; i < p.length; i += 4){
    col.setRGB(p[i]/255, p[i+1]/255, p[i+2]/255, THREE.LinearSRGBColorSpace); col.getHSL(hsl, THREE.LinearSRGBColorSpace);
    const h = hsl.h * 360;
    if (hsl.s < 0.22 || (h > 8 && h < 48)) continue;
    col.setHSL(hue/360, sat ?? Math.max(hsl.s, .5), Math.min(.92, hsl.l*light), THREE.LinearSRGBColorSpace);
    p[i] = col.r*255; p[i+1] = col.g*255; p[i+2] = col.b*255;
  }
  x.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace;
  tinted.set(key, t); return t;
}

// textura de uma peça: cor da roupa, tom de pele e cor do cabelo (cada um é um quadradinho da paleta)
const looks = new Map();
const looksSet = () => new Set(looks.values());
function partTexture(texName, color, skin, hair){
  const tone = COLORS[color || 0] || COLORS[0], key = [texName, color || 0, skin, hair].join();
  if (looks.has(key)) return looks.get(key);
  const img = recolor(texName, tone).image, orig = textures[texName].image, c = document.createElement('canvas');
  c.width = orig.width; c.height = orig.height;
  const x = c.getContext('2d', { willReadFrequently:true }); x.drawImage(img, 0, 0);
  const w = c.width/8, h = c.height/4;
  const paint = (cell, hex) => {
    x.clearRect(cell*w, 0, w, h); x.drawImage(orig, cell*w, 0, w, h, cell*w, 0, w, h);
    if (!hex) return;
    const d = x.getImageData(cell*w, 0, w, h), p = d.data, lum = i => p[i]*.3 + p[i+1]*.59 + p[i+2]*.11;
    const mid = lum(((h/2|0)*w + (w/3|0))*4) || 1, to = [1,3,5].map(i => parseInt(hex.slice(i,i+2), 16));
    for (let i = 0; i < p.length; i += 4){ const k = Math.min(1.5, lum(i)/mid); p[i] = to[0]*k; p[i+1] = to[1]*k; p[i+2] = to[2]*k; }
    x.putImageData(d, cell*w, 0);
  };
  paint(0, skin >= 0 ? SKINS[skin] : null); paint(1, hair >= 0 ? HAIRS[hair] : null); paint(2, null);
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace;
  looks.set(key, t); return t;
}

// com penteado escolhido, usa a cabeça de cabelo curto e pinta o cabelo dela da cor da pele (as sobrancelhas ficam)
const bald = new Map();
function shave(geo){
  if (bald.has(geo)) return bald.get(geo);
  const g = geo.clone(), uv = g.attributes.uv.clone(), p = g.attributes.position.clone(), done = new Set();
  for (let i = 0; i < uv.count; i++){
    const u = uv.getX(i), v = uv.getY(i), y = p.getY(i), z = p.getZ(i), x = p.getX(i);
    if (!(u >= .125 && u < .25 && v < .25) || (z > .15 && y < 2.36 && Math.abs(x) < .32)) continue;
    uv.setX(i, u - .125); p.setXYZ(i, x*.9, 2.2 + (y - 2.2)*.78, z*.86);
  }
  g.setAttribute('uv', uv); g.setAttribute('position', p); g.userData.keep = true; bald.set(geo, g); return g;
}
// direção da lâmina no espaço da mão
export const bladeAxis = () => new THREE.Vector3(0,1,0).applyQuaternion(models.knight.scene.getObjectByName('1H_Sword').quaternion);
// monta o boneco pegando cada peça de um modelo diferente; todos usam o mesmo esqueleto
function makeLook(look, height){
  const base = models.knight, root = SkeletonUtils.clone(base.scene), bones = {}, old = [];
  root.traverse(o => { if (o.isBone) bones[o.name] = o; else if (o.isMesh) old.push(o); });
  old.forEach(o => o.removeFromParent());
  const rig = bones.root ? bones.root.parent : root, mats = [], used = new Map();
  const material = (src, color, hair) => { const tex = src === 'rogue_hooded' ? 'rogue' : src, key = tex + color + hair;
    if (!used.has(key)){ const m = new THREE.MeshLambertMaterial({ map:partTexture(tex, color, look.skin, hair) }); used.set(key, m); mats.push(m); } return used.get(key); };
  const dress = (o, mat) => o.traverse(m => { if (m.isMesh){ m.material = mat; m.visible = true; m.castShadow = true; m.frustumCulled = false; } });
  const meshes = { head:[], torso:[], arms:[] };
  function skinned(src, name, mat, group){
    models[src].scene.getObjectByName(name)?.traverse(s => { if (!s.isSkinnedMesh) return;
      const m = s.clone(false); rig.add(m);
      m.bind(new THREE.Skeleton(s.skeleton.bones.map(b => bones[b.name]), s.skeleton.boneInverses.map(i => i.clone())), s.bindMatrix);
      dress(m, mat); meshes[group]?.push(m); });
  }
  function held(src, name, mat){
    const o = models[src].scene.getObjectByName(name); if (!o) return;
    const c = o.clone(true); bones[o.parent.name]?.add(c); dress(c, mat);
  }
  // item do jogo na mão: entra no lugar da arma/escudo do modelo, no mesmo osso
  function attach(like, obj, y){
    const ref = models.knight.scene.getObjectByName(like); if (!ref) return;
    const holder = new THREE.Group(); holder.position.copy(ref.position); holder.quaternion.copy(ref.quaternion); holder.scale.copy(ref.scale);
    obj.position.y = y; obj.traverse(m => { m.frustumCulled = false; }); holder.add(obj); bones[ref.parent.name]?.add(holder);
  }
  const color = slot => look.colors[slot] || 0;
  const styled = look.style && look.style !== 'none', head = part('head', styled ? 'knight' : look.head); skinned(head.src, head.mesh, material(head.src, color('head'), look.hair), 'head');
  if (styled) for (const m of meshes.head) m.geometry = shave(m.geometry);
  const torso = part('torso', look.torso); skinned(torso.src, torso.mesh, material(torso.src, color('torso'), -1), 'torso');
  for (const slot of ['arms','legs']){ const p = part(slot, look[slot]); for (const s of ['Left','Right']) skinned(p.src, p.mesh + s, material(p.src, color(slot), -1), slot); }
  for (const slot of ['hat','cape']){ const p = part(slot, look[slot]); if (p.src) held(p.src, p.mesh, material(p.src, color(slot), -1)); }
  const w = part('weapon', look.weapon), own = look.item?.weapon, ownShield = look.item?.shield;
  if (own) attach('1H_Sword', own.obj, own.y);
  else { held(w.src, w.right, material(w.src, 0, -1)); if (w.left) held(w.src, w.left, material(w.src, 0, -1)); }
  const sh = part('shield', look.shield); if (ownShield) attach('Round_Shield', ownShield.obj, 0); else if (sh.src && !(w.left && !own)) held(sh.src, sh.mesh, material(sh.src, 0, -1));
  root.updateMatrixWorld(true); for (const list of Object.values(meshes)) for (const m of list){ m.skeleton.update(); m.computeBoundingSphere(); }
  accessories(look, bones, mats, i => (COLORS[i] || COLORS[0]).chip, meshes);
  const g = new THREE.Group(); root.scale.setScalar(height / base.userData.height); g.add(root);
  const mixer = new THREE.AnimationMixer(root), actions = {};
  for (const a of base.animations) actions[a.name] = mixer.clipAction(a);
  // pinturas são compartilhadas entre bonecos: só saem da placa quando o último que usa for embora
  const maps = new Set(mats.map(m => m.map).filter(t => t && looksSet().has(t)));
  maps.forEach(t => t.userData.users = (t.userData.users || 0) + 1);
  const ownGeos = new Set();
  root.traverse(o => { if (o.isMesh && o.geometry.userData.own) ownGeos.add(o.geometry); });
  let gone = false;
  return { group:g, mixer, actions, mat:{ dispose(){ if (gone) return; gone = true;
    mats.forEach(m => m.dispose()); root.traverse(o => o.skeleton?.dispose()); ownGeos.forEach(x => x.dispose());
    maps.forEach(t => { if (--t.userData.users <= 0) t.dispose(); }); } } };
}

// roupa: três estampas do pacote; as outras cores do criador tingem a primeira
function outfitMap(set, color, maps){
  if (!color) return maps[set + '1'];
  if (color === 4) return maps[set + '2'];
  if (color === 9 || color === 11) return maps[set + '3'];
  textures[set] ||= maps[set + '1']; return recolor(set, COLORS[color]);
}
// onde a arma fica na mão nova: mesma direção que na mão do boneco antigo
let grip = null;
function grips(body){
  if (grip) return grip;
  const pose = (root, clip) => { const m = new THREE.AnimationMixer(root); m.clipAction(clip).play(); m.update(0); root.updateMatrixWorld(true); };
  const kay = SkeletonUtils.clone(models.knight.scene); pose(kay, models.knight.animations.find(a => a.name === 'Idle'));
  const two = SkeletonUtils.clone(body.root); two.scale.setScalar(1); pose(two, body.actions.Idle.getClip());
  grip = {}; for (const s of ['l','r']){ const k = kay.getObjectByName('handslot' + s).getWorldQuaternion(new THREE.Quaternion()), h = two.getObjectByName('wrist' + s).getWorldQuaternion(new THREE.Quaternion()); grip[s] = h.invert().multiply(k); }
  return grip;
}
function makeNew(look, height){
  const body = makeHuman(look, height, outfitMap, COLORS.map(c => c.chip)), { root, bones, mats } = body, q = grips(body), slots = {};
  const size = height / models.knight.userData.height / body.scale * .85;
  for (const s of ['l','r']){
    const slot = new THREE.Group(); slot.name = 'handslot' + s; slot.quaternion.copy(q[s]); slot.scale.setScalar(size);
    const finger = bones['middle_01_' + s]; if (finger) slot.position.copy(finger.position).multiplyScalar(.8);
    const hand = new THREE.Object3D(); hand.name = 'hand' + s; bones['wrist' + s].add(slot, hand); slots['handslot' + s] = slot;
  }
  const paint = (o, tex) => { const m = new THREE.MeshLambertMaterial({ map:textures[tex] }); mats.push(m); o.traverse(x => { if (x.isMesh){ x.material = m; x.visible = true; x.castShadow = true; x.frustumCulled = false; } }); };
  function held(src, name){
    const o = models[src].scene.getObjectByName(name); if (!o) return;
    const c = o.clone(true); slots[o.parent.name]?.add(c); paint(c, src === 'rogue_hooded' ? 'rogue' : src);
  }
  function attach(like, obj, y){
    const ref = models.knight.scene.getObjectByName(like), holder = new THREE.Group(); holder.position.copy(ref.position); holder.quaternion.copy(ref.quaternion); holder.scale.copy(ref.scale);
    obj.position.y = y; obj.traverse(m => { m.frustumCulled = false; }); holder.add(obj); slots[ref.parent.name]?.add(holder);
  }
  const w = part('weapon', look.weapon), own = look.item?.weapon, ownShield = look.item?.shield;
  if (own) attach('1H_Sword', own.obj, own.y); else { held(w.src, w.right); if (w.left) held(w.src, w.left); }
  const sh = part('shield', look.shield); if (ownShield) attach('Round_Shield', ownShield.obj, 0); else if (sh.src && !(w.left && !own)) held(sh.src, sh.mesh);
  let gone = false;
  return { group:body.group, mixer:body.mixer, actions:body.actions, mat:{ dispose(){ if (gone) return; gone = true; mats.forEach(m => m.dispose()); root.traverse(o => o.skeleton?.dispose()); } } };
}
// moradores: mesma gente, com detalhes diferentes
const FOLK = { rogue_hooded:{ hood:'on', mask:'on', weapon:'knife' }, rogue:{ body:'f', weapon:'knife' },
  knight:{ weapon:'sword', shield:'round' }, barbarian:{ beard:'on', weapon:'axe' }, mage:{ body:'f', glasses:'on', weapon:'staff' } };

export function makeCharacter(kind, colorIndex = 0, height = 2.1){
  if (typeof kind === 'object') return makeNew(kind, height);
  if (FOLK[kind]){ const f = FOLK[kind]; return makeNew(Object.assign({ skin:1, hair:1, shield:'none' }, f, { colors:{ torso:colorIndex } }), height); }
  const src = models[kind], root = SkeletonUtils.clone(src.scene);
  const hero = HEROES[kind];
  const tex = hero ? recolor(hero.tex, COLORS[colorIndex]) : textures.skeleton;
  const mat = new THREE.MeshLambertMaterial({ map:tex });
  root.traverse(o => {
    if (!o.isMesh) return;
    o.material = mat; o.castShadow = true; o.frustumCulled = false;
    if (hero && WEAPONS.test(o.name)) o.visible = hero.show.includes(o.name);
  });
  const g = new THREE.Group(); root.scale.setScalar(height / src.userData.height); g.add(root);
  const mixer = new THREE.AnimationMixer(root), actions = {};
  for (const a of src.animations) actions[a.name] = mixer.clipAction(a);
  return { group:g, mixer, actions, mat:{ dispose(){ mat.dispose(); root.traverse(o => o.skeleton?.dispose()); } } };
}

const propCache = new Map();
// Devolve as malhas do cenário já na altura pedida e apoiadas no chão.
export function propParts(name, low = false){
  const natural = /^(rock_single|trees?_(single|snow|giant|tall|A|B))/.test(name), key = natural && low ? name + '|low' : name;
  if (propCache.has(key)) return propCache.get(key);
  if (name.startsWith('rock_single')){ const made = rock(name, false, low); propCache.set(key, made); return made; }
  if (natural){ const made = flora(name, low); propCache.set(key, made); return made; }
  const scene = models[name].scene; scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(scene), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  const mat = new THREE.MeshLambertMaterial({ map: textures[HALLOWEEN.test(name) ? 'halloween' : 'hex'] });
  const parts = [];
  scene.traverse(o => { if (!o.isMesh) return;
    const geo = o.geometry.clone(); geo.applyMatrix4(o.matrixWorld); geo.translate(-c.x, -box.min.y, -c.z);
    parts.push({ geo, mat }); });
  const res = { parts, height:size.y, width:Math.max(size.x, size.z) };
  propCache.set(name, res); return res;
}
