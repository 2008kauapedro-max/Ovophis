// Itens: 25 modelos base (feitos com o Sculta) x materiais x raridades = mais de 1.000 itens sem pesar o jogo.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// reflexo de estúdio: é o que faz o metal parecer metal
export const studio = renderer => { const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(new RoomEnvironment(renderer), .04).texture; g.dispose(); return t; };
const TEX = {};
async function textures(){
  const tl = new THREE.TextureLoader();
  await Promise.all(['metal','madeira','couro','pedra','gelo','lava'].map(async n => {
    const [map, normal] = await Promise.all([tl.loadAsync(`assets/p/${n}.jpg`), tl.loadAsync(`assets/p/${n}_n.jpg`)]);
    for (const t of [map, normal]) t.wrapS = t.wrapT = THREE.RepeatWrapping; map.colorSpace = THREE.SRGBColorSpace; TEX[n] = { map, normal };
  }));
}
// textura, quanto é metal e quanto é áspero, na ordem de MATS
const SURF = [['madeira',0,.62],['pedra',0,.85],['metal',.9,.42],['metal',.95,.34],['metal',1,.2],['metal',1,.26],['gelo',.35,.08],['gelo',.55,.1],['lava',.3,.6],['pedra',.65,.14]];
// coloca a textura nas faces conforme o lado para o qual cada uma aponta
function uvs(geo){
  const p = geo.attributes.position, n = geo.attributes.normal, uv = new Float32Array(p.count*2), k = 2.6;
  for (let i = 0; i < p.count; i++){
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    const [u, v] = ax > ay && ax > az ? [p.getZ(i), p.getY(i)] : ay > az ? [p.getX(i), p.getZ(i)] : [p.getX(i), p.getY(i)];
    uv[i*2] = u*k; uv[i*2+1] = v*k;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

// g = gênero do nome (para "rara/raro")
const eq = (nome, g, slot, extra) => Object.assign({ nome, g, slot }, extra);
export const BASES = {
  espada:eq('Espada','f','weapon',{ style:'sword', k:1 }), espadao:eq('Espadão','m','weapon',{ style:'heavy', k:1.25 }),
  adaga:eq('Adaga','f','weapon',{ style:'sword', k:.85 }), sabre:eq('Sabre','m','weapon',{ style:'sword', k:1.05 }),
  machado:eq('Machado','m','weapon',{ style:'heavy', k:1.15 }), martelo:eq('Martelo','m','weapon',{ style:'heavy', k:1.2 }),
  lanca:eq('Lança','f','weapon',{ style:'heavy', k:1.1 }), foice:eq('Foice','f','weapon',{ style:'heavy', k:1.15 }),
  cajado:eq('Cajado','m','weapon',{ style:'magic', k:1.1 }), varinha:eq('Varinha','f','weapon',{ style:'magic', k:.9 }),
  escudo:eq('Escudo redondo','m','shield',{ def:5 }), broquel:eq('Escudo de brasão','m','shield',{ def:6 }),
  elmo:eq('Elmo','m','head',{ def:4 }), coroa:eq('Coroa','f','head',{ def:2, hp:12 }),
  peitoral:eq('Peitoral','m','chest',{ def:8 }), bota:eq('Bota','f','boots',{ def:3 }),
  anel:eq('Anel','m','ring',{ hp:14, atk:1 }), amuleto:eq('Amuleto','m','neck',{ hp:22 }),
  chave:eq('Chave antiga','f','relic',{}), presa:eq('Presa','f','relic',{}),
  osso:eq('Osso','m','junk',{}), gosma:eq('Gosma','f','junk',{}), pergaminho:eq('Pergaminho','m','junk',{}), gema:eq('Gema','f','junk',{}),
};
export const MATS = [ ['de Madeira',0xa9713f,1], ['de Pedra',0x8d8a85,3], ['de Ferro',0x9aa5b1,6], ['de Bronze',0xc47a3a,10], ['de Prata',0xe4ecf5,14],
  ['de Ouro',0xffc233,19], ['de Gelo',0x9fe4ff,24], ['de Esmeralda',0x2fd07a,30], ['de Lava',0xff5a1f,37], ['de Obsidiana',0x3d2b55,45] ]
  .map(([nome, color, lv]) => ({ nome, color, lv }));
export const RARS = [ { id:'comum', m:'comum', f:'comum', color:0xcfd8e8, mult:1, price:1 }, { id:'incomum', m:'incomum', f:'incomum', color:0x5ee07a, mult:1.2, price:1.8 },
  { id:'raro', m:'raro', f:'rara', color:0x4aa8ff, mult:1.45, price:3.2 }, { id:'epico', m:'épico', f:'épica', color:0xc06cff, mult:1.8, price:6 },
  { id:'lendario', m:'lendário', f:'lendária', color:0xffc94a, mult:2.3, price:12 } ];
export const SLOTS = { weapon:'Arma', shield:'Escudo', head:'Cabeça', chest:'Peito', boots:'Pés', ring:'Anel', neck:'Pescoço' };
const JUNK = id => BASES[id].slot === 'junk';
// total de itens diferentes (tralhas só variam na raridade)
export const TOTAL = Object.keys(BASES).reduce((n, b) => n + (JUNK(b) ? 1 : MATS.length)*RARS.length, 0);

export const key = (base, mat, rar) => `${base}.${JUNK(base) ? 0 : mat}.${rar}`;
const cache = new Map();
export function info(id){
  if (cache.has(id)) return cache.get(id);
  const [base, m, r] = String(id).split('.'), B = BASES[base]; if (!B || !MATS[m] || !RARS[r]) return null;
  const M = MATS[m], R = RARS[r], tier = +m, junk = B.slot === 'junk';
  const power = (1 + tier*.75)*R.mult, it = { id, base, mat:tier, rar:+r, slot:B.slot, style:B.style, rarity:R.id,
    nome:`${B.nome}${junk ? '' : ' ' + M.nome} ${R[B.g]}`, lv:junk ? 1 : M.lv,
    atk:B.slot === 'weapon' ? Math.round(3*power*B.k) : B.atk ? Math.round(B.atk*power) : 0,
    def:B.def ? Math.round(B.def*power*.6) : 0, hp:B.hp ? Math.round(B.hp*power*.6) : 0 };
  it.value = Math.round((junk ? 3 : 6 + tier*tier*3 + tier*6)*R.price);
  it.price = it.value*4;
  cache.set(id, it); return it;
}
export const stats = it => [it.atk && `⚔️ +${it.atk}`, it.def && `🛡️ +${it.def}`, it.hp && `❤️ +${it.hp}`].filter(Boolean).join('  ');
// itens do jogo antigo (guardados por número)
export const fromOld = v => typeof v === 'number' ? ['gosma.0.0','osso.0.0','espada.4.2','anel.5.3','peitoral.5.4'][v] || 'osso.0.0' : v;

// o que o monstro solta: quanto mais forte o monstro, melhor o material e a raridade
const ODDS = [ [8,[88,11,1,0,0]], [14,[68,25,6.5,.5,0]], [24,[46,34,16,3.5,.5]], [999,[30,35,25,8.5,1.5]] ];
export function loot(lv, boss){
  const top = Math.max(0, MATS.reduce((a, m, i) => m.lv <= lv + 1 ? i : a, 0));
  const odds = boss ? (lv < 15 ? [0,35,50,14,1] : lv < 30 ? [0,0,55,40,5] : [0,0,30,50,20]) : ODDS.find(o => lv < o[0])[1];
  let roll = Math.random()*100, rar = 0; while (rar < 4 && (roll -= odds[rar]) >= 0) rar++;
  const all = Object.keys(BASES), junk = !boss && Math.random() < (lv < 8 ? .65 : lv < 20 ? .45 : .3), pool = all.filter(b => JUNK(b) === junk);
  return key(pool[Math.random()*pool.length|0], Math.max(0, top - (boss || Math.random() < .55 ? 0 : 1)), rar);
}

/* ---------- 3D ---------- */
const geos = {};
export async function loadItems(){
  const gl = new GLTFLoader();
  await Promise.all([textures(), ...[...Object.keys(BASES), 'pocao'].map(async n => {
    const g = await gl.loadAsync(`assets/i/${n}.glb`); g.scene.updateMatrixWorld(true); const parts = [];
    g.scene.traverse(o => { if (!o.isMesh) return; const geo = toCreasedNormals(o.geometry.clone().applyMatrix4(o.matrixWorld), .7); uvs(geo); parts.push({ geo, role:o.material.name }); });
    geos[n] = parts;
  })]);
  extras();
}
const mats = new Map();
function pbr(tex, color, metalness, roughness, extra){
  const t = TEX[tex];
  return new THREE.MeshStandardMaterial(Object.assign({ color, map:t.map, normalMap:t.normal, metalness, roughness }, extra));
}
function material(role, m, r){
  const k = role + m + '.' + r; if (mats.has(k)) return mats.get(k);
  const main = MATS[m].color, [tex, metal, rough] = SURF[m];
  let out;
  if (role === 'brilho') out = new THREE.MeshStandardMaterial({ color:RARS[r].color, metalness:.65, roughness:.07, emissive:RARS[r].color, emissiveIntensity:.12, flatShading:true });
  else if (role === 'cabo') out = pbr('couro', 0x6e4427, 0, .72);
  else if (role === 'deta') out = r >= 3 ? pbr('metal', 0xffc552, 1, .24) : pbr(tex, new THREE.Color(main).multiplyScalar(.55), Math.max(metal, .5), Math.min(rough + .05, .7));
  else if (tex === 'lava') out = pbr(tex, 0x8a3a24, metal, rough, { emissive:0xff5a14, emissiveIntensity:1.3, emissiveMap:TEX.lava.map });
  else out = pbr(tex, main, metal, rough);
  mats.set(k, out); return out;
}
// de noite o reflexo acompanha a luz do dia
export function daylight(k){ for (const m of mats.values()) m.envMapIntensity = .25 + .85*k; for (const m of JUNK_ALL) m.envMapIntensity = .25 + .85*k; }
// geometrias e materiais são compartilhados: remover o item da cena já basta
export function model(id){
  const g = new THREE.Group(), it = id === 'potion' ? null : info(id), parts = geos[it ? it.base : 'pocao'] || [];
  for (const p of parts){
    const own = p.role === 'prin' && it && JUNK_COLOR[it.base];
    const mat = own || (it ? material(p.role, it.mat, it.rar) : material(p.role, 4, 0));
    const mesh = new THREE.Mesh(p.geo, id === 'potion' && p.role === 'brilho' ? POTION : mat); mesh.castShadow = true; g.add(mesh);
  }
  return g;
}
let JUNK_COLOR = {}, POTION = null; const JUNK_ALL = [];
function extras(){
  JUNK_COLOR = { osso:pbr('pedra', 0xf1e8d0, 0, .6), pergaminho:pbr('couro', 0xead5a0, 0, .85) };
  POTION = new THREE.MeshStandardMaterial({ color:0xff3550, metalness:.3, roughness:.05, emissive:0xb0102a, emissiveIntensity:.45 });
  JUNK_ALL.push(...Object.values(JUNK_COLOR), POTION);
}
/* ---------- imagem do item ---------- */
let shot = null; const icons = new Map();
export function icon(id){
  if (icons.has(id)) return icons.get(id);
  if (!shot){
    const r = new THREE.WebGLRenderer({ alpha:true, antialias:true, preserveDrawingBuffer:true }); r.setSize(128, 128); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = .9;
    const s = new THREE.Scene(), c = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 20); c.position.set(0, 0, 6);
    const sun = new THREE.DirectionalLight(0xfff2e0, 2.2); sun.position.set(-2, 3, 4); s.add(sun, new THREE.HemisphereLight(0xffffff, 0x40304a, .5));
    s.environment = studio(r); shot = { r, s, c };
  }
  const obj = model(id), tilt = new THREE.Group(), box = new THREE.Box3().setFromObject(obj), mid = box.getCenter(new THREE.Vector3());
  obj.position.sub(mid); tilt.add(obj); daylight(1);
  const it = id === 'potion' ? null : info(id), long = it && it.slot === 'weapon';
  tilt.rotation.set(long ? 0 : .35, long ? .25 : -.45, long ? -.75 : 0, 'ZYX');
  shot.s.add(tilt); tilt.updateMatrixWorld(true);
  const size = new THREE.Box3().setFromObject(tilt).getSize(new THREE.Vector3()), h = Math.max(size.x, size.y)*.56;
  Object.assign(shot.c, { left:-h, right:h, top:h, bottom:-h }); shot.c.updateProjectionMatrix();
  shot.r.render(shot.s, shot.c); shot.s.remove(tilt);
  const url = shot.r.domElement.toDataURL(); icons.set(id, url); return url;
}
