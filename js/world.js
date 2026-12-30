import { boxHidden } from './oculta.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { fire, dropFire } from './fogo.js';
import { noSalaoEscuro } from './salaoarea.js';
import { brecha, troncoBaixo, barraca } from './passagens.js';
import * as THREE from 'three';
import { propParts } from './assets.js';
import { natureFar, stoneArch } from './nature.js';

import { tuft } from './flora.js';
import { buildVila, CASAS } from './vila.js';
import { buildCitadel, reliefFrom, floorH, naCidadela, LOJAS } from './cidadela.js';
export const AREAS = {
  cidade:  { nome:'Cidade de Aurora', sub:'Zona segura', x:0,    z:0,    ground:0x86cc46, tree:'#3f8f3a', safe:true },
  floresta:{ nome:'Floresta Verde',   sub:'Perigo: se morrer, perde a mochila', x:0, z:105, ground:0x67ad3c, tree:'#1f5c2c' },
  deserto: { nome:'Deserto Dourado',  sub:'Escorpiões e vermes gigantes', x:118, z:0, ground:0xdcb56a, tree:'#8a6a3a' },
  neve:    { nome:'Montanhas Geladas',sub:'Cuidado com o Yeti', x:0, z:-118, ground:0xe6eef6, tree:'#6f93a8' },
  vulcao:  { nome:'Vale da Lava',     sub:'Muito perigoso', x:-118, z:0,  ground:0x4a3438, tree:'#1d1416' },
  pantano: { nome:'Pântano Sombrio',  sub:'Algo se mexe na água', x:95, z:105, ground:0x55684a, tree:'#27382a' },
};
export const WORLD = 6300, CHUNK = 40;   // cerca de mil vezes a área do primeiro mapa
// o centro: um círculo calçado em volta do castelo, de onde saem os caminhos
export const PRACA = { x:0, z:-17, r:50 };
export const naPraca = (x, z, m = 0) => Math.hypot(x - PRACA.x, z - PRACA.z) < PRACA.r + m;
// um caminho por região, saindo do meio do mapa na direção dela
export const CAMINHOS = Object.entries(AREAS).filter(([id]) => id !== 'cidade').map(([id, a]) => { const D = Math.hypot(a.x, a.z), ux = a.x/D, uz = a.z/D;
  const b = PRACA.x*ux + PRACA.z*uz, saida = b + Math.sqrt(b*b - PRACA.x*PRACA.x - PRACA.z*PRACA.z + PRACA.r*PRACA.r);   // onde cruza a borda do círculo
  return { id, nome:a.nome, ux, uz, saida }; });
const curva = t => Math.sin(t*.09)*5*smooth(60, 92, t);
// ponto do caminho a t metros do meio do mapa
export const noCaminho = (c, t) => [t*c.ux - curva(t)*c.uz, t*c.uz + curva(t)*c.ux];
// picos: [x, z, raio, altura]
export const PEAKS = [[-62,72,42,19],[68,-70,46,23],[-30,-140,55,34],[60,-145,40,22],[-95,-85,40,20],[150,60,45,24],[-105,100,50,28],[35,150,35,14]];

// ruído suave e repetível
const hash = (x, z) => { const n = Math.sin(x*127.1 + z*311.7)*43758.5453; return n - Math.floor(n); };
function noise(x, z){
  const ix = Math.floor(x), iz = Math.floor(z), fx = x-ix, fz = z-iz, u = fx*fx*(3-2*fx), v = fz*fz*(3-2*fz);
  const a = hash(ix,iz), b = hash(ix+1,iz), c = hash(ix,iz+1), d = hash(ix+1,iz+1);
  return a + (b-a)*u + (c-a)*v + (a-b-c+d)*u*v;
}
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x-a)/(b-a))); return t*t*(3-2*t); };
export const ground = (x, z) => terrain(x, z) + floorH(x, z);   // o que se pisa: terreno + cidadela
// lagoas do vale: [x, z, raio]. O chão fica plano em volta e afunda um pouco no meio
export const LAGOAS = [[-44,64,7.5],[62,70,8.5],[-80,34,7],[24,-72,6.5]];
export const naLagoa = (x, z, m = 0) => LAGOAS.some(([px,pz,r]) => Math.hypot(x-px, z-pz) < r + m);
export function terrain(x, z){
  if (noSalaoEscuro(x, z)) return 0;
  const h = relevo(x, z);
  for (const [px,pz,R] of LAGOAS){ const d = Math.hypot(x-px, z-pz); if (d < R + 6){ const h0 = relevo(px, pz), k = smooth(R + 6, R, d); return h + (h0 - h)*k - .45*smooth(R, R*.45, d); } }
  return h;
}
export const nivelLagoa = ([px,pz]) => relevo(px, pz) - .08;
function relevo(x, z){
  const r = Math.hypot(x,z), out = smooth(52, 84, r)*smooth(PRACA.r + 2, PRACA.r + 22, Math.hypot(x - PRACA.x, z - PRACA.z));
  if (!out) return 0;
  let h = (noise(x*.045, z*.045) - .35)*5 + noise(x*.13, z*.13)*.9;
  for (const [px,pz,R,H] of PEAKS){ const d = Math.hypot(x-px, z-pz)/R; if (d < 1) h += H*(1-d*d)*(1-d*d); }
  // cordilheiras espalhadas pelo mundo distante
  if (r > 260) h += smooth(260, 520, r)*smooth(.6, .92, noise(x*.005 + 31, z*.005 + 17))*34;
  return h*out + smooth(WORLD-8, WORLD+30, r)*38;   // paredão na borda do mundo
}
const warp = (x,z) => { const far = smooth(120, 600, Math.hypot(x,z))*360;
  return [x + (noise(x*.04+9, z*.04)-.5)*34 + (noise(x*.004+2, z*.004)-.5)*far, z + (noise(x*.04, z*.04+5)-.5)*34 + (noise(x*.004, z*.004+8)-.5)*far]; };
// cada região é uma fatia do mundo que começa na cidade e vai até a borda
const SLICE = Object.entries(AREAS).filter(([id]) => id !== 'cidade').map(([id,a]) => [id, Math.atan2(a.x, a.z)]);
const dists = (x,z) => { const [wx,wz] = warp(x,z), ang = Math.atan2(wx,wz), r = Math.min(Math.hypot(wx,wz), 160);
  return SLICE.map(([id,a]) => [id, Math.abs(Math.atan2(Math.sin(ang-a), Math.cos(ang-a)))*r]); };
// quanto mais longe da vila, mais bravos ficam os bichos
export const ZONES = [
  { id:'alfa', r:600, nome:'Terras Alfa', pre:'Alfa', hp:1.6, dmg:1.35, xp:1.6, size:1.25, color:0xffa030 },
  { id:'anciao', r:1500, nome:'Terras Anciãs', pre:'Ancião', hp:2.4, dmg:1.7, xp:2.5, size:1.5, color:0xb060ff },
  { id:'lendario', r:3000, nome:'Terras Lendárias', pre:'Lendário', hp:3.6, dmg:2.2, xp:4, size:1.85, color:0xff2e4d },
];
export const zoneAt = (x, z) => { if (noSalaoEscuro(x, z)) return null; const r = Math.hypot(x,z); let out = null; for (const q of ZONES) if (r >= q.r) out = q; return out; };
export function biomeAt(x, z){
  if (noSalaoEscuro(x, z)) return 'salao';
  if (Math.hypot(x,z) < 58 || naPraca(x, z, 4)) return 'cidade';
  let best = 'floresta', d = 1e9; for (const [id,k] of dists(x,z)) if (k < d){ d = k; best = id; } return best;
}
const PATH = new THREE.Color(0xd9b57c), STONE = new THREE.Color(0xc4b7a3), ROCK = new THREE.Color(0x8b8478), SNOW = new THREE.Color(0xf4f8ff);
const SUN_GRASS = new THREE.Color(0xd6e05a), AREIA = new THREE.Color(0x9a8558);
const BASE = Object.fromEntries(Object.entries(AREAS).map(([id,a]) => [id, new THREE.Color(a.ground)]));
function nearRoad(x, z){
  for (const c of CAMINHOS){ const t = x*c.ux + z*c.uz; if (t < 0 || t > WORLD*.92) continue;
    if (Math.abs(x*c.uz - z*c.ux + curva(t)) < 3) return true; }
  return false;
}
export function colorAt(x, z, out){
  const list = dists(x,z), min = Math.min(...list.map(a => a[1])); let total = 0; out.setRGB(0,0,0);
  for (const [id,d] of list){ const w = Math.exp(-(d-min)/5); total += w; out.r += BASE[id].r*w; out.g += BASE[id].g*w; out.b += BASE[id].b*w; }
  out.multiplyScalar(1/total);
  const h = terrain(x,z), r = Math.hypot(x,z);
  if (r < 74) out.lerp(BASE.cidade, smooth(74, 50, r));
  const slope = Math.abs(terrain(x+1,z)-h) + Math.abs(terrain(x,z+1)-h);
  out.lerp(ROCK, smooth(.45, 1.1, slope)); out.lerp(SNOW, smooth(17, 24, h));
  if (naLagoa(x, z, 2)) for (const [px,pz,R] of LAGOAS){ const d = Math.hypot(x-px, z-pz); if (d < R + 2) out.lerp(AREIA, smooth(R + 2, R, d)*.8).multiplyScalar(1 - .35*smooth(R, R*.5, d)); }
  if (nearRoad(x,z)) out.lerp(PATH, .95);
  if (naPraca(x, z)) out.copy(STONE).multiplyScalar(((Math.floor(x/1.4)+Math.floor(z/1.4))&1 ? .92 : 1.04));
  const patch = noise(x*.11 + 3, z*.11 - 7);
  if (patch > .62 && out.g > out.r) out.lerp(SUN_GRASS, smooth(.62, .9, patch)*.55);
  return out.multiplyScalar(.9 + noise(x*.6, z*.6)*.12 + noise(x*.19, z*.19)*.1);
}
function rng(seed){ return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
const lam = (color, extra) => new THREE.MeshLambertMaterial(Object.assign({ color }, extra));

export function glowTexture(){
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32,32,0,32,32,32); g.addColorStop(0,'rgba(255,255,255,1)'); g.addColorStop(1,'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0,0,64,64); return new THREE.CanvasTexture(c);
}
let GLOW = null;
export function glow(color, size){ GLOW ||= glowTexture();
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map:GLOW, color, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending }));
  s.scale.setScalar(size); return s; }


// ---------- água: espelho de verdade quando ligado, lisa quando desligado ----------
export const AGUA = { t:{ value:0 }, espelho:true, lista:[] };
const aguaShader = {
  uniforms:{ color:{ value:null }, tDiffuse:{ value:null }, textureMatrix:{ value:null } },
  vertexShader:`uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW; void main(){ vUv = textureMatrix*vec4(position,1.); vW = (modelMatrix*vec4(position,1.)).xyz; gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.); }`,
  fragmentShader:`uniform vec3 color; uniform sampler2D tDiffuse; uniform float uT; varying vec4 vUv; varying vec3 vW;
    void main(){ vec2 w = vec2(sin(vW.x*2.1 + uT*1.3) + sin((vW.x + vW.z)*3.7 - uT*1.9), sin(vW.z*2.4 - uT*1.1) + sin((vW.x - vW.z)*3.1 + uT*1.6));
      vec4 uv = vUv; uv.xy += w*.006*uv.w; vec3 refl = texture2DProj(tDiffuse, uv).rgb;
      vec3 v = normalize(cameraPosition - vW), n = normalize(vec3(w.x*.05, 1., w.y*.05)); float f = .25 + .75*pow(1. - max(0., dot(v, n)), 3.);
      vec3 c = mix(color*.55, refl, f); c += vec3(1.)*pow(max(0., dot(reflect(-v, n), normalize(vec3(.4,.8,.4)))), 120.)*.6;
      gl_FragColor = vec4(c, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};
function lagoas(){
  const g = new THREE.Group();
  for (const l of LAGOAS){
    const geo = new THREE.CircleGeometry(l[2] - .15, 40), y = nivelLagoa(l);
    const espelho = new Reflector(geo, { shader:aguaShader, color:0x2c7d9a, textureWidth:512, textureHeight:512, clipBias:.003, multisample:0 });
    espelho.material.uniforms.uT = AGUA.t;
    const lisa = new THREE.Mesh(geo, new THREE.MeshPhongMaterial({ color:0x2f8fb8, emissive:0x0d3a4c, shininess:110, transparent:true, opacity:.86 }));
    // o espelho desenha o mundo de novo: só de perto
    const par = new THREE.Group(); par.position.set(l[0], y, l[1]); for (const m of [espelho, lisa]){ m.rotation.x = -Math.PI/2; par.add(m); }
    g.add(par); AGUA.lista.push({ x:l[0], z:l[1], espelho, lisa });
  }
  agua(0, 0);
  return g;
}
export function agua(x, z){ for (const a of AGUA.lista){ const perto = AGUA.espelho && Math.hypot(a.x - x, a.z - z) < 45; a.espelho.visible = perto; a.lisa.visible = !perto; } }

// o que existe em cada pedaço do mapa (sempre igual, sem precisar guardar)
// [nomes, quantas por pedaço, altura, colisão] (colisão negativa = proporcional à altura)
const DECOR = {
  floresta:[[['tree_giant_A','tree_giant_B'],7,25,-.062],[['tree_tall_A','tree_tall_B'],13,13,-.05],[['tree_single_A','tree_single_B'],10,6,.8],[['rock_single_A','rock_single_C','rock_single_E'],6,1.1,0],[['bush','bush_flowers'],14,1.3,0]],
  cidade:  [[['tree_single_A','tree_single_B'],10,7,.9],[['rock_single_A','rock_single_C'],4,.6,0],[['bush','bush_flowers'],7,1.1,0]],
  deserto: [[['rock_single_A','rock_single_C','rock_single_E'],12,2.8,.9],[['tree_dead_medium'],3,5,.5]],
  neve:    [[['tree_snow_A','tree_snow_B'],13,10,.9],[['rock_single_A','rock_single_E'],9,2.4,.9]],
  vulcao:  [[['tree_dead_large','tree_dead_medium'],11,8,.7],[['rock_single_A','rock_single_C','rock_single_E'],10,2,.7],[['gravestone'],3,1.4,.5]],
  pantano: [[['tree_tall_A'],7,12,-.05],[['tree_dead_large','tree_dead_medium'],9,7,.7],[['rock_single_C'],5,.8,0]],
};
export function planChunk(cx, cz){
  const rand = rng(((cx+500)*92821 + (cz+500)*689287 + 7) % 2147483646 + 1); rand(); rand();
  const x0 = cx*CHUNK, z0 = cz*CHUNK, props = [], lavas = [];
  const biome = biomeAt(x0+CHUNK/2, z0+CHUNK/2);
  const free = (x,z) => Math.hypot(x,z) > 50 && !naPraca(x,z,3) && Math.hypot(x,z) < WORLD+6 && !nearRoad(x,z);
  if (biome === 'salao') return { biome, props:[], lavas, rand };
  if (biome === 'vulcao') for (let i = 0; i < 2; i++){ const x = x0 + 6 + rand()*28, z = z0 + 6 + rand()*28, r = 2.5 + rand()*3; if (free(x,z) && ground(x,z) < 6 && Math.abs(ground(x+r,z)-ground(x-r,z)) < 1.6) lavas.push({ x, z, r }); }
  for (const [names, count, h, block] of DECOR[biome]) for (let i = 0; i < count; i++){
    const x = x0 + rand()*CHUNK, z = z0 + rand()*CHUNK, k = (rand()*names.length)|0, s = h*(.75 + rand()*.55), rot = rand()*6.28;
    const tall = block < 0, near = Math.hypot(x,z);
    // perto da cidade as árvores são menores e vão crescendo mata adentro
    const grow = tall ? .45 + .55*smooth(55, 105, near) : 1;
    if (free(x,z) && !(tall && near < 58) && !lavas.some(l => Math.hypot(l.x-x,l.z-z) < l.r+1)) props.push({ name:names[k], x, z, h:s*grow, rot, block:tall ? -block*s*grow : block });
  }
  // no vale: menos árvores umas em cima das outras e clareiras grandes só com grama
  const vale = biome === 'floresta' || biome === 'cidade' || biome === 'pantano';
  const abertos = props.filter(p => {
    if (naLagoa(p.x, p.z, 2.5)) return false;
    if (!vale || !p.name.startsWith('tree')) return true;
    return noise(p.x*.026 + 17, p.z*.026 - 5) < .56 && hash(p.x, p.z) < .68;
  });
  return { biome, props:abertos, lavas, rand };
}

// calçamento de pedras irregulares, desenhado uma vez
function cobbleTexture(){
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), rand = rng(777);
  x.fillStyle = '#958670'; x.fillRect(0,0,S,S);
  const n = 7, step = S/n, pts = []; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) pts.push([(i + .5 + (rand()-.5)*.5)*step + (j%2)*step*.4, (j + .5 + (rand()-.5)*.4)*step, rand()]);
  for (const [px,py,k] of pts) for (const ox of [-S,0,S]) for (const oy of [-S,0,S]){
    const r = step*.56, poly = []; const rr = rng(1 + (k*1e6|0));
    for (let a = 0; a < 8; a++){ const t = a/8*6.283, q = r*(.82 + rr()*.28); poly.push([px+ox + Math.cos(t)*q*1.08, py+oy + Math.sin(t)*q*.92]); }
    const path = (dy) => { x.beginPath(); poly.forEach(([a,b], i) => { const [c2,d] = poly[(i+1)%8], mx = (a+c2)/2, my = (b+d)/2; i ? x.quadraticCurveTo(a, b+dy, mx, my+dy) : x.moveTo(mx, my+dy); }); x.quadraticCurveTo(poly[0][0], poly[0][1]+dy, (poly[0][0]+poly[1][0])/2, (poly[0][1]+poly[1][1])/2+dy); x.closePath(); };
    path(5); x.fillStyle = '#6d6252'; x.fill();
    const tone = 190 + k*34, g = x.createRadialGradient(px+ox-r*.3, py+oy-r*.3, 2, px+ox, py+oy, r*1.15);
    g.addColorStop(0, `rgb(${tone+18},${tone+6},${tone-24})`); g.addColorStop(1, `rgb(${tone-26},${tone-40},${tone-66})`); path(0); x.fillStyle = g; x.fill();
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; t.userData.relief = reliefFrom(c, 2.2); return t;
}
// disco calçado no centro e as duas ruas principais, um pouco acima do chão
function paving(){
  const map = cobbleTexture(), mat = lam(0xffffff, { map, normalMap:map.userData.relief, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-2 }), g = new THREE.Group();
  const disco = new THREE.CircleGeometry(PRACA.r, 96); disco.rotateX(-Math.PI/2); disco.translate(PRACA.x, 0, PRACA.z);
  const p = disco.attributes.position, uv = disco.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i)/4, p.getZ(i)/4);
  const chao = new THREE.Mesh(disco, mat); chao.position.y = .025; chao.receiveShadow = true; g.add(chao);
  const aro = (r0, r1, cor, y) => { const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 96), lam(cor, { polygonOffset:true, polygonOffsetFactor:-3, polygonOffsetUnits:-3 }));
    m.rotation.x = -Math.PI/2; m.position.set(PRACA.x, y, PRACA.z); m.receiveShadow = true; g.add(m); };
  aro(PRACA.r - 1.2, PRACA.r, 0x8a7f6d, .03); aro(PRACA.r - 3, PRACA.r - 2.6, 0xb8a98c, .031); aro(33, 34, 0x8a7f6d, .031);
  return g;
}
// faixa de pedra de cada caminho, da saída do círculo até dentro da região
function estradas(){
  const map = cobbleTexture(), mat = lam(0xd8bf94, { map, normalMap:map.userData.relief, polygonOffset:true, polygonOffsetFactor:-4, polygonOffsetUnits:-4 }), g = new THREE.Group();
  const COLS = 5, LARG = 5.6, PASSO = 1.2;
  for (const c of CAMINHOS){
    for (let t0 = c.saida - 1; t0 < 280; t0 += 40){   // em trechos, para a câmera descartar o que está longe
      const n = Math.ceil(Math.min(40, 280 - t0)/PASSO), pos = [], uv = [], idx = [];
      for (let i = 0; i <= n; i++){ const t = t0 + i*PASSO, [x, z] = noCaminho(c, t), [bx, bz] = noCaminho(c, t + .5);
        const dx = bx - x, dz = bz - z, L = Math.hypot(dx, dz), nx = dz/L, nz = -dx/L;
        for (let k = 0; k < COLS; k++){ const o = (k/(COLS - 1) - .5)*LARG, px = x + nx*o, pz = z + nz*o; pos.push(px, terrain(px, pz) + .1, pz); uv.push(px/4, pz/4); } }
      for (let i = 0; i < n; i++) for (let k = 0; k < COLS - 1; k++){ const a = i*COLS + k, b = a + COLS; idx.push(a, b, a+1, a+1, b, b+1); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; g.add(m);
    }
  }
  return g;
}
// placa com o nome da região, pendurada no arco da saída
function placa(nome){
  const c = document.createElement('canvas'); c.width = 512; c.height = 112; const x = c.getContext('2d');
  x.fillStyle = '#241a12'; x.fillRect(0,0,512,112); x.strokeStyle = '#d9b45c'; x.lineWidth = 8; x.strokeRect(6,6,500,100);
  x.fillStyle = '#ffe9b0'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '900 46px sans-serif'; x.fillText(nome.toUpperCase(), 256, 60, 470);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const g = new THREE.Group(), geo = new THREE.PlaneGeometry(5.6, 1.22), mat = new THREE.MeshBasicMaterial({ map });
  for (const s of [1, -1]){ const m = new THREE.Mesh(geo, mat); m.position.z = s*.72; m.rotation.y = s > 0 ? 0 : Math.PI; g.add(m); }
  return g;
}
// flor: cabinho, pétalas e miolo
function flowerGeo(){
  const pos = [], col = [], tri = (a, b, c, k) => { for (const p of [a,b,c]){ pos.push(...p); col.push(...k); } };
  const green = [.16,.38,.08], white = [1,1,1], yellow = [1,.7,.05];
  tri([-.012,0,0],[.012,0,0],[0,.3,0], green);
  for (let i = 0; i < 6; i++){ const a = i/6*6.283, b = a + .8, m = a + .4; tri([0,.3,0],[Math.cos(a)*.07,.33,Math.sin(a)*.07],[Math.cos(m)*.1,.335,Math.sin(m)*.1], white); tri([0,.3,0],[Math.cos(m)*.1,.335,Math.sin(m)*.1],[Math.cos(b)*.07,.33,Math.sin(b)*.07], white); }
  for (let i = 0; i < 5; i++){ const a = i/5*6.283, b = (i+1)/5*6.283; tri([0,.355,0],[Math.cos(a)*.032,.338,Math.sin(a)*.032],[Math.cos(b)*.032,.338,Math.sin(b)*.032], yellow); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length:pos.length/3 }, () => [0,1,0]).flat(), 3)); return g;
}
function tile(name, color){
  const t = new THREE.TextureLoader().load(`assets/p/${name}.jpg`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(13, 13); t.anisotropy = 16;
  if (color) t.colorSpace = THREE.SRGBColorSpace; return t;
}
// bem longe (dentro da névoa): um sólido de 10 triângulos com o tamanho e a cor da peça
export function buildWorld(){
  const group = new THREE.Group(), glows = [], npcs = [], spinners = [], clouds = [];
  const city = [], obstacles = [], lavas = [], chunks = new Map();
  const groundMat = lam(0xffffff, { vertexColors:true, map:tile('chao', true), normalMap:tile('chao_n') }), lavaMat = new THREE.MeshBasicMaterial({ color:0xff6b1a }), rimMat = lam(0x23181c);
  const blade = tuft(); const bladeMat = lam(0xffffff, { vertexColors:true, side:THREE.DoubleSide }), flower = flowerGeo();

  // nível de detalhe: quanta grama aparece e se pedras e árvores fazem sombra
  const detail = { grass:1, vegShadow:true, lod:45, grassDist:75 };
  // dist = distância do jogador até a borda do pedaço: perto usa o modelo completo, longe o simplificado e sem mato
  function apply(c){
    const hi = c.dist < detail.lod, shade = detail.vegShadow && c.dist < 28, grass = c.dist < detail.grassDist ? detail.grass : 0;
    const far = c.dist > detail.lod + 23;
    const key = hi + ',' + shade + ',' + grass + ',' + far; if (c.key === key) return; c.key = key;
    c.g.traverse(o => {
      if (o.userData.full !== undefined){ o.count = Math.round(o.userData.full*grass); o.visible = o.count > 0; }
      else if (o.isInstancedMesh && 'veg' in o.userData){ if (o.userData.only) o.visible = (o.userData.only === 'hi') === hi; o.castShadow = o.userData.veg && shade; } });
  }
  const reach = (c, x, z) => Math.hypot(Math.max(c.cx*CHUNK - x, 0, x - (c.cx+1)*CHUNK), Math.max(c.cz*CHUNK - z, 0, z - (c.cz+1)*CHUNK));
  function setDetail(d){ for (const k in detail) detail[k] = d[k]; for (const c of chunks.values()){ c.key = ''; apply(c); } }

  function many(parent, name, list, shadow = true){
    const p = propParts(name), far = natureFar(name), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0,1,0);
    const make = (part, only) => {
      const im = new THREE.InstancedMesh(part.geo, part.mat, list.length);
      list.forEach((it, i) => { const s = it.h / p.height; q.setFromAxisAngle(up, it.rot || 0);
        m.compose(new THREE.Vector3(it.x, it.y ?? ground(it.x,it.z) - .12, it.z), q, new THREE.Vector3(s,s,s)); im.setMatrixAt(i, m); });
      im.userData.only = only; im.userData.veg = shadow && only !== 'lo'; im.castShadow = im.userData.veg && detail.vegShadow; im.receiveShadow = true; im.computeBoundingSphere(); parent.add(im);
    };
    const small = name.startsWith('bush');   // moita longe quase não aparece: nem desenha
    for (const part of p.parts) make(part, far || small ? 'hi' : undefined);
    if (far) make(far, 'lo');
  }

  function load(cx, cz){
    const g = new THREE.Group(), plan = planChunk(cx,cz), solid = [];
    const geo = new THREE.PlaneGeometry(CHUNK, CHUNK, 26, 26); geo.rotateX(-Math.PI/2); geo.translate(cx*CHUNK + CHUNK/2, 0, cz*CHUNK + CHUNK/2);
    const pos = geo.attributes.position, cols = new Float32Array(pos.count*3), col = new THREE.Color();
    for (let i = 0; i < pos.count; i++){ const x = pos.getX(i), z = pos.getZ(i); pos.setY(i, terrain(x,z)); colorAt(x,z,col); cols.set([col.r,col.g,col.b], i*3); }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3)); geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, groundMat); mesh.receiveShadow = true; g.add(mesh);
    const by = {}; for (const p of plan.props){ (by[p.name] ||= []).push(p); if (p.name.startsWith('rock')){ const m = propParts(p.name); solid.push({ x:p.x, z:p.z, r:p.h*m.width/m.height*.4, top:ground(p.x,p.z) + p.h - .12 }); }
      else if (p.block) solid.push({ x:p.x, z:p.z, r:p.block, ...(p.name === 'gravestone' ? { top:ground(p.x,p.z) + p.h*.9 } : {}) });
      else if (p.name.startsWith('bush')) solid.push({ x:p.x, z:p.z, r:p.h*.5, top:ground(p.x,p.z) + Math.min(1, p.h*.7) }); }
    for (const n in by) many(g, n, by[n]);
    // passagens da mata: brechas entre árvores e troncos caídos
    if (plan.biome === 'floresta' || plan.biome === 'pantano') for (let i = 0; i < 3; i++){
      const px = cx*CHUNK + 6 + plan.rand()*(CHUNK-12), pz = cz*CHUNK + 6 + plan.rand()*(CHUNK-12), a = plan.rand()*6.28;
      if (Math.hypot(px,pz) < 70 || plan.lavas.some(l => Math.hypot(l.x-px,l.z-pz) < l.r+4) || solid.some(q => Math.hypot(q.x-px,q.z-pz) < q.r+3.2)) continue;
      (i < 2 ? brecha : troncoBaixo)(g, solid, px, pz, a, ground);
    }
    for (const l of plan.lavas){ const y = ground(l.x,l.z) + .25;
      for (const [geo2, mat, dy] of [[new THREE.CircleGeometry(l.r,32), lavaMat, 0],[new THREE.RingGeometry(l.r,l.r+.6,32), rimMat, .02]]){ const m = new THREE.Mesh(geo2, mat); m.rotation.x = -Math.PI/2; m.position.set(l.x, y+dy, l.z); g.add(m); }
      const fogo = glow(0xff8a30, l.r*1.6); fogo.position.set(l.x, y+.5, l.z); g.add(fogo);
      for (let i = 0; i < 7; i++){ const a = i*2.4, d = l.r*(i ? .28 + .09*i : 0); fire(g, l.x + Math.sin(a)*d, y, l.z + Math.cos(a)*d, .8 + (i%3)*.3, 1.1 + (i%2)*.7); } }
    if (plan.biome === 'floresta' || plan.biome === 'cidade' || plan.biome === 'pantano'){
      const dummy = new THREE.Object3D(), c = new THREE.Color(), pick = list => list[(plan.rand()*list.length)|0];
      const paved = (x,z) => naPraca(x,z,1) || naLagoa(x,z,.3);
      const scatter = (geo, count, per, spread, tones, size) => { const im = new THREE.InstancedMesh(geo, bladeMat, count); const made = []; let cx0 = 0, cz0 = 0, tone = 0;
        for (let i = 0; i < count; i++){ if (i % per === 0){ cx0 = cx*CHUNK + plan.rand()*CHUNK; cz0 = cz*CHUNK + plan.rand()*CHUNK; tone = pick(tones); }
          const x = cx0 + (plan.rand()-.5)*spread, z = cz0 + (plan.rand()-.5)*spread; if (paved(x,z) || nearRoad(x,z) || naCidadela(x,z)) continue;
          dummy.position.set(x, ground(x,z), z); dummy.rotation.y = plan.rand()*6.28; dummy.scale.setScalar(size*(.75 + plan.rand()*.6)); dummy.updateMatrix();
          made.push([dummy.matrix.clone(), tone, (made.length*.6180339887) % 1]); }
        // embaralha a ordem: cortando o final, a grama rareia por igual no pedaço todo
        made.sort((a, b) => a[2] - b[2]).forEach(([mx, t], n) => { im.setMatrixAt(n, mx); im.setColorAt(n, c.set(t)); });
        im.count = made.length; im.userData.full = made.length; im.computeBoundingSphere(); im.receiveShadow = true; g.add(im); };
      const swamp = plan.biome === 'pantano';
      scatter(blade, 620, 6, 2.6, swamp ? [0x6f7f4a,0x56683a] : [0x8fd24a,0xa9e05c,0x74b93c,0xc3dc62], 1);
      scatter(flower, swamp ? 30 : 130, 7, 2, swamp ? [0xb9a7d8] : [0xff4757,0xffd32a,0xffffff,0xc56cf0,0xff7eb3,0xff6b35], 1.15);
    }
    group.add(g);
    // caixa do pedaço (até a copa mais alta), para saber se um morro tampa tudo
    let low = 1e9, high = -1e9; for (let i = 0; i < pos.count; i++){ const y = pos.getY(i); low = Math.min(low, y); high = Math.max(high, y); }
    for (const p of plan.props) high = Math.max(high, ground(p.x, p.z) + p.h);
    const box = new THREE.Box3(new THREE.Vector3(cx*CHUNK, low, cz*CHUNK), new THREE.Vector3((cx+1)*CHUNK, high + 1, (cz+1)*CHUNK));
    return { box, g, solid, lavas:plan.lavas, cx, cz, biome:plan.biome };
  }
  function unload(c){ dropFire(c.g); group.remove(c.g); c.g.traverse(o => { if (o.isSprite) o.material.dispose(); else if (o.isInstancedMesh) o.dispose(); else if (o.isMesh) o.geometry.dispose(); }); }
  let dentro = null;   // no salão escuro só valem as paredes dele
  function refresh(){
    obstacles.length = 0; lavas.length = 0;
    if (dentro){ obstacles.push(...dentro()); return; } obstacles.push(...city);
    for (const c of chunks.values()){ obstacles.push(...c.solid); for (const l of c.lavas){ lavas.push(l); obstacles.push({ x:l.x, z:l.z, r:l.r, ghost:true }); } }
  }

  // esconde o que o morro ou a casa tampam; devolve quantos pedaços ficaram escondidos
  let houses = null;
  function occlude(cam, on = true){
    if (!houses){ staticGroup.updateMatrixWorld(true); houses = staticGroup.children.map(g => ({ group:g, all:new THREE.Box3().setFromObject(g) }))
      // o miolo da construção: telhado e beiral não contam como parede
      .map(h => { const s = h.all.getSize(new THREE.Vector3()); h.box = h.all.clone().expandByVector(new THREE.Vector3(-s.x*.14, 0, -s.z*.14)); h.box.max.y -= s.y*.3; h.big = s.x > 3 && s.y > 3; return h; });
      occlude.walls = houses.filter(h => h.big); }
    let n = 0;
    for (const c of chunks.values()){ c.g.visible = !on || !boxHidden(cam, c.box); if (!c.g.visible) n++; }
    for (const h of houses) h.group.visible = !on || !boxHidden(cam, h.all, occlude.walls, h.group);
    return n;
  }
  const walls = () => occlude.walls || [];

  // carrega o que está perto e, mais longe, só para onde a câmera olha
  function stream(x, z, yaw, budget, onLoad, onUnload, view = 1){
    if (dentro) return;
    for (const c of chunks.values()){ c.dist = reach(c, x, z); apply(c); }
    const want = [], fx = Math.sin(yaw), fz = Math.cos(yaw);
    const R = Math.ceil(140*view/CHUNK) + 1, ox = Math.floor(x/CHUNK), oz = Math.floor(z/CHUNK), edge = WORLD/CHUNK + 1;
    sky.position.set(x, 0, z);
    for (const [key, c] of chunks) if (Math.abs(c.cx-ox) > R || Math.abs(c.cz-oz) > R){ unload(c); chunks.delete(key); onUnload(key); refresh(); }
    for (let cx = Math.max(-edge, ox-R); cx <= Math.min(edge-1, ox+R); cx++) for (let cz = Math.max(-edge, oz-R); cz <= Math.min(edge-1, oz+R); cz++){
      const dx = (cx+.5)*CHUNK - x, dz = (cz+.5)*CHUNK - z, d = Math.hypot(dx,dz), ahead = d ? (dx*fx + dz*fz)/d : 1;
      const k = view, need = d < 55*k || (d < 125*k && ahead > .45), keep = d < 72*k || (d < 140*k && ahead > .2);
      const key = cx + ',' + cz;
      if (need && !chunks.has(key)) want.push([d - ahead*20, cx, cz, key]);
      else if (!keep && chunks.has(key)){ const c = chunks.get(key); unload(c); chunks.delete(key); onUnload(key); refresh(); }
    }
    want.sort((a,b) => a[0]-b[0]);
    for (const [, cx, cz, key] of want.slice(0, budget)){ const c = load(cx,cz); c.dist = reach(c, x, z); apply(c); chunks.set(key, c); refresh(); onLoad(key, c); }
  }

  // ---------- cidade ----------
  const staticGroup = new THREE.Group(); group.add(staticGroup);
  const rand = rng(4242), lamps = [];
  function one(name, x, z, width, rot = 0, block = true){
    // construções em tamanho de gente grande: a porta é mais alta que o boneco
    if (name.startsWith('building')){ x *= 1.7; z *= 1.7; width *= 1.9; }
    const p = propParts(name), s = width / p.width, g = new THREE.Group();
    for (const part of p.parts){ const mesh = new THREE.Mesh(part.geo, part.mat); mesh.castShadow = mesh.receiveShadow = true; g.add(mesh); }
    g.scale.setScalar(s); g.position.set(x,0,z); g.rotation.y = rot; staticGroup.add(g);
    if (block){ const b = new THREE.Box3().setFromObject(g); city.push({ x, z, r:width*.42, top:ground(x,z) + (b.max.y - b.min.y)*.95 }); }
    return g;
  }
    // ali na praça, para experimentar o desvio e o abaixar
    brecha(staticGroup, city, -17, 17, 0, ground, .75); barraca(staticGroup, city, 13.5, 25, 0, ground);
    one('crate_A_big', 19, 10, 1.5, .4); one('barrel', 20.6, 10.8, 1.1); one('barrel', 18, 11.6, 1.1);
    one('weaponrack', -20, 0, 2, 1.6); one('wheelbarrow', 20, -1, 1.8, .9);
    buildVila(group, city, glows, glow);
    npcs.push(...LOJAS);      // as lojas ficam dentro do castelo
    for (const [x,z] of [[-12,-1.5],[12,-1.5],[-12,-18],[12,-18],[9,16],[-9,16]]){ lamps.push({x,z}); }

  // em cada saída do círculo, um portão de pedra com o nome do lugar para onde o caminho leva
  for (const c of CAMINHOS){
    const [x, z] = noCaminho(c, c.saida), turn = Math.atan2(c.ux, c.uz);
    const arch = stoneArch(c.id === 'deserto'); arch.position.set(x, ground(x,z) - .1, z); arch.rotation.y = turn;
    const nome = placa(c.nome); nome.position.y = 5.5; arch.add(nome); staticGroup.add(arch);
    for (const s of [-3.8, 3.8]) city.push({ x:x + Math.cos(turn)*s, z:z - Math.sin(turn)*s, r:.9 });
  }
  // postes pela borda do círculo, sem fechar as saídas
  for (let i = 0; i < 16; i++){ const a = i/16*6.2832 + .2, x = PRACA.x + Math.sin(a)*(PRACA.r - 4), z = PRACA.z + Math.cos(a)*(PRACA.r - 4);
    if (!CASAS.some(q => Math.hypot(q.x - x, q.z - z) < q.w/2 + 3.5) && !CAMINHOS.some(c => { const [ex, ez] = noCaminho(c, c.saida); return Math.hypot(ex - x, ez - z) < 9; })) lamps.push({ x, z }); }
  const pole = new THREE.CylinderGeometry(.07,.11,2.5,8), box = new THREE.BoxGeometry(.38,.44,.38), cap = new THREE.ConeGeometry(.36,.26,4);
  const iron = lam(0x2f2a3a), light = new THREE.MeshBasicMaterial({ color:0xffd98a });
  for (const l of lamps){
    for (const [geo, mat, y] of [[pole,iron,1.25],[box,light,2.7],[cap,iron,3.05]]){ const m = new THREE.Mesh(geo, mat); m.position.set(l.x,y + ground(l.x,l.z),l.z); if (geo === cap) m.rotation.y = Math.PI/4; m.castShadow = true; staticGroup.add(m); }
    const g = glow(0xffc766, 3.5); g.position.set(l.x, 2.7 + ground(l.x,l.z), l.z); staticGroup.add(g); glows.push(g); city.push({ x:l.x, z:l.z, r:.3 }); }
  // nuvens que acompanham o jogador
  const sky = new THREE.Group(); group.add(sky);
  for (let i = 0; i < 14; i++){ const c = one('cloud_big', (rand()-.5)*260, (rand()-.5)*260, 9, 0, false); c.position.y = 46 + rand()*10; c.traverse(o => o.castShadow = false); sky.add(c); clouds.push(c); }
  staticGroup.add(paving()); group.add(estradas()); group.add(lagoas());
  // a cidadela fica fora do grupo das casas: a caixa dela esconderia o que está em volta
  const cidadela = buildCitadel(group, city, glows);
  const setExtras = ({ clouds:sk = true, deco = true }) => { sky.visible = sk; cidadela.setDeco(deco); refresh(); };
  refresh();

  const setDentro = f => { dentro = f; group.visible = !f; refresh(); };
  return { setDentro, setDetail, setExtras, group, obstacles, fixos:city, refresh, lavas, npcs, glows, chunks, occlude, walls, stream, radius:WORLD-6, id:'cidade',
    update(t, dt){ cidadela.update(t); lavaMat.color.setHSL(.055 + Math.sin(t*2)*.015, 1, .55); clouds.forEach(c => { c.position.x += dt*.6; if (c.position.x > 150) c.position.x = -150; }); } };
}
