import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { humanize } from './body.js';

export const HEROES = {
  rogue_hooded:{ nome:'Capuz',    tex:'rogue',     show:['Knife'] },
  rogue:       { nome:'Ladino',   tex:'rogue',     show:['Knife','Knife_Offhand'] },
  knight:      { nome:'Cavaleiro',tex:'knight',    show:['1H_Sword','Round_Shield','Knight_Helmet','Knight_Cape'] },
  barbarian:   { nome:'Bárbaro',  tex:'barbarian', show:['1H_Axe','Barbarian_Round_Shield','Barbarian_Hat','Barbarian_Cape'] },
  mage:        { nome:'Mago',     tex:'mage',      show:['2H_Staff','Mage_Hat','Mage_Cape'] },
};
export const COLORS = [ {nome:'Original',hue:null,chip:'#c9c2b8'}, {nome:'Vermelho',hue:0,chip:'#d9443c'},
  {nome:'Azul',hue:215,chip:'#3b7be0'}, {nome:'Roxo',hue:275,chip:'#8b52d9'}, {nome:'Verde',hue:135,chip:'#3fae5c'},
  {nome:'Dourado',hue:46,chip:'#e8b93a'} ];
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
  const gl = new GLTFLoader(), tl = new THREE.TextureLoader();
  const texNames = ['knight','barbarian','mage','rogue','skeleton','hex','halloween'];
  const total = texNames.length + CHARS.length + PROPS.length; let done = 0;
  const tick = () => progress(++done / total);
  await Promise.all([
    ...texNames.map(async n => { const t = await tl.loadAsync(`assets/t/${n}.png`);
      t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; textures[n] = t; tick(); }),
    ...[...CHARS, ...PROPS].map(async n => { models[n] = await gl.loadAsync(`assets/m/${n}.glb`); if (CHARS.includes(n)) humanize(models[n]); tick(); }),
  ]);
}

// Troca só as cores fortes da roupa; pele, cabelo e metal continuam iguais.
function recolor(texName, hue){
  if (hue === null) return textures[texName];
  const key = texName + hue; if (tinted.has(key)) return tinted.get(key);
  const img = textures[texName].image, c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const x = c.getContext('2d', { willReadFrequently:true }); x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height), p = d.data, col = new THREE.Color(), hsl = {};
  for (let i = 0; i < p.length; i += 4){
    col.setRGB(p[i]/255, p[i+1]/255, p[i+2]/255, THREE.LinearSRGBColorSpace); col.getHSL(hsl, THREE.LinearSRGBColorSpace);
    const h = hsl.h * 360;
    if (hsl.s < 0.22 || (h > 8 && h < 48)) continue;
    col.setHSL(hue/360, Math.max(hsl.s, .5), hsl.l, THREE.LinearSRGBColorSpace);
    p[i] = col.r*255; p[i+1] = col.g*255; p[i+2] = col.b*255;
  }
  x.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace;
  tinted.set(key, t); return t;
}

export function makeCharacter(kind, colorIndex = 0, height = 2.1){
  const src = models[kind], root = SkeletonUtils.clone(src.scene);
  const hero = HEROES[kind];
  const tex = hero ? recolor(hero.tex, COLORS[colorIndex].hue) : textures.skeleton;
  const mat = new THREE.MeshLambertMaterial({ map:tex });
  root.traverse(o => {
    if (!o.isMesh) return;
    o.material = mat; o.castShadow = true; o.frustumCulled = false;
    if (hero && WEAPONS.test(o.name)) o.visible = hero.show.includes(o.name);
  });
  const g = new THREE.Group(); root.scale.setScalar(height / src.userData.height); g.add(root);
  const mixer = new THREE.AnimationMixer(root), actions = {};
  for (const a of src.animations) actions[a.name] = mixer.clipAction(a);
  return { group:g, mixer, actions, mat };
}

const propCache = new Map();
// Devolve as malhas do cenário já na altura pedida e apoiadas no chão.
export function propParts(name){
  if (propCache.has(name)) return propCache.get(name);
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
