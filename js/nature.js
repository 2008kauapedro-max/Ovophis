// Árvores, moitas e pedras do pacote "Ultimate Stylized Nature" (Quaternius, CC0).
// Perto: modelo completo. Longe: duas "fotos" cruzadas da mesma árvore (4 triângulos), para não pesar no celular.
import * as THREE from 'three';

// nome usado pelo jogo -> modelo do pacote
const MAP = { tree_single_A:'NormalTree_5', tree_single_B:'MapleTree_4', tree_giant_A:'NormalTree_5', tree_giant_B:'MapleTree_4',
  tree_tall_A:'BirchTree_4', tree_tall_B:'PineTree_3', tree_snow_A:'PineTree_5', tree_snow_B:'PineTree_3',
  tree_dead_large:'DeadTree_5', tree_dead_medium:'DeadTree_9', rock_single_A:'Rock_1', rock_single_C:'Rock_2', rock_single_E:'Rock_3', bush:'Bush', bush_flowers:'Bush_Flowers' };
export const isNature = name => name in MAP;
let scene = null;
const cache = new Map(), mats = new Map();

export async function loadNature(loader){ scene = (await loader.loadAsync('assets/m/nature.glb')).scene; scene.updateMatrixWorld(true); }

// folha com neve: clareia o desenho sem mexer no recorte
function snowy(map){
  const img = map.image, c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const x = c.getContext('2d'); x.drawImage(img, 0, 0); x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(235,244,252,.62)'; x.fillRect(0,0,c.width,c.height);
  const t = map.clone(); t.source = new THREE.Source(c); t.needsUpdate = true; return t;
}
function material(src, snow){
  const key = src.uuid + snow; if (mats.has(key)) return mats.get(key);
  const cut = src.alphaTest > 0 || src.transparent || /leaf|leaves|flower/i.test(src.name);
  const m = new THREE.MeshLambertMaterial({ map: snow && cut ? snowy(src.map) : src.map, color:src.color, alphaTest: cut ? .45 : 0, side: cut ? THREE.DoubleSide : THREE.FrontSide });
  mats.set(key, m); return m;
}
// mesmas medidas que o mundo espera: apoiado no chão e centrado
export function natureParts(name){
  if (cache.has(name)) return cache.get(name);
  const root = scene.getObjectByName(MAP[name]), box = new THREE.Box3().setFromObject(root), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3()), parts = [];
  root.traverse(o => { if (!o.isMesh) return;
    // os números vêm compactados: passa para decimais antes de mover e girar
    const geo = new THREE.BufferGeometry(); for (const k of ['position','normal','uv']){ const a = o.geometry.attributes[k]; if (!a) continue;
      const out = new Float32Array(a.count*a.itemSize); for (let i = 0; i < a.count; i++) for (let j = 0; j < a.itemSize; j++) out[i*a.itemSize + j] = j === 0 ? a.getX(i) : j === 1 ? a.getY(i) : j === 2 ? a.getZ(i) : a.getW(i); geo.setAttribute(k, new THREE.BufferAttribute(out, a.itemSize)); }
    geo.setIndex(o.geometry.index); geo.applyMatrix4(o.matrixWorld); geo.translate(-c.x, -box.min.y, -c.z); geo.computeBoundingSphere(); geo.userData.keep = true;
    parts.push({ geo, mat:material(o.material, name.startsWith('tree_snow')) }); });
  const res = { parts, height:size.y, width:Math.max(size.x, size.z) }; cache.set(name, res); return res;
}
// tira a foto de cada árvore uma vez só, sem sombra (a luz do jogo ilumina depois, igual ao chão: escurece à noite)
const far = new Map();
export function bakeNature(renderer){
  const s = new THREE.Scene(); s.add(new THREE.AmbientLight(0xffffff, 2.4)); const sun = new THREE.DirectionalLight(0xffffff, 1.1); sun.position.set(1,2,2); s.add(sun);
  const old = renderer.getRenderTarget(), color = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha();
  renderer.setClearColor(0x3f6a34, 0);
  for (const name of Object.keys(MAP)){
    if (!name.startsWith('tree')) continue;
    const p = natureParts(name), w = p.width, h = p.height, group = new THREE.Group(); for (const q of p.parts) group.add(new THREE.Mesh(q.geo, q.mat)); s.add(group);
    const rt = new THREE.WebGLRenderTarget(128, 256); rt.texture.colorSpace = THREE.SRGBColorSpace;
    const cam = new THREE.OrthographicCamera(-w/2, w/2, h/2, -h/2, .1, w*4); cam.position.set(0, h/2, w*2); cam.lookAt(0, h/2, 0);
    renderer.setRenderTarget(rt); renderer.clear(); renderer.render(s, cam); s.remove(group);
    const a = new THREE.PlaneGeometry(w, h).translate(0, h/2, 0), b = a.clone().rotateY(Math.PI/2), geo = new THREE.BufferGeometry();
    for (const k of ['position','uv']){ const x = a.attributes[k], y = b.attributes[k]; geo.setAttribute(k, new THREE.Float32BufferAttribute([...x.array, ...y.array], x.itemSize)); }
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(8).fill([0,1,0]).flat(), 3));
    geo.setIndex([...a.index.array, ...Array.from(b.index.array, i => i + 4)]); geo.computeBoundingSphere(); geo.userData.keep = true;
    far.set(name, { geo, mat:new THREE.MeshLambertMaterial({ map:rt.texture, alphaTest:.4, side:THREE.DoubleSide }) });
  }
  renderer.setRenderTarget(old); renderer.setClearColor(color, alpha);
}
export const natureFar = name => far.get(name);

// arco de pedra antigo, como portão nas saídas da cidade: blocos tortos, musgo em cima e uma ponta quebrada
export function stoneArch(broken = false){
  const g = new THREE.Group(); let seed = broken ? 91 : 17; const r = () => (seed = seed*16807 % 2147483647)/2147483647;
  const tones = [0x8f8b80,0x7d7a72,0x9c978a,0x858276].map(c => new THREE.MeshLambertMaterial({ color:c, flatShading:true })), moss = new THREE.MeshLambertMaterial({ color:0x5d7a34, flatShading:true });
  const block = (w, h, d, x, y, rz = 0, mat) => { const geo = new THREE.BoxGeometry(w, h, d, 2, 2, 2), p = geo.attributes.position, off = new Map();
    for (let i = 0; i < p.count; i++){ const k = [p.getX(i),p.getY(i),p.getZ(i)].map(v => v.toFixed(2)).join(); if (!off.has(k)) off.set(k, [r()-.5, r()-.5, r()-.5]); const o = off.get(k); p.setXYZ(i, p.getX(i) + o[0]*.14, p.getY(i) + o[1]*.1, p.getZ(i) + o[2]*.14); }
    geo.computeVertexNormals(); const m = new THREE.Mesh(geo, mat || tones[(r()*4)|0]); m.position.set(x, y, (r()-.5)*.08); m.rotation.z = rz + (r()-.5)*.05; m.castShadow = m.receiveShadow = true; g.add(m); };
  for (const s of [-1,1]){ block(1.7, .5, 1.7, s*3.8, .25); for (let i = 0; i < 6; i++) block(1.25 + r()*.15, .68, 1.2, s*3.8, .84 + i*.69); block(1.6, .35, 1.5, s*3.8, 5.05); }
  const N = 13; for (let i = 0; i < N; i++){ if (broken && i > 8 && i < 12) continue; const a = Math.PI*(i + .5)/N, x = Math.cos(a)*3.8, y = 5.2 + Math.sin(a)*2.5;
    block(.95, 1.15, 1.15, x, y, a - Math.PI/2); if (r() < .6) block(.8, .14, 1.22, x*1.13, 5.2 + Math.sin(a)*3.15, a - Math.PI/2, moss); }
  return g;
}
