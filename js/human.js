// Boneco com corpo de gente (Universal Base Characters, roupas e animações do Quaternius, CC0).
// Devolve o mesmo formato do boneco antigo (grupo, mixer, ações), com os mesmos nomes de ossos.
import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { SKINS, HAIRS } from './look.js';
import { FIT, cut, measure, skinned, pin } from './veste.js';
import { wearArmor } from './armadura.js';
import { slim } from './magro.js';
const DIR = 'assets/h/', CUT = ['body','arms','legs','feet'];
const PIECES = { peasant:CUT, ranger:[...CUT, 'belts','bracer','pauldron','hood'] };
const HAIR = ['long','simpleparted','beard','buzzed','buzzedfemale'];
const EXTRA = { sword:'Sword', punch:'Punch' };
const parts = {}, maps = {}; let anim = null, restHips = 1;
// cabeça própria do homem (nas medidas do corpo do jogo), com o corte pintado
const HEAD = 1.14;
let faceGeo = null, faceImg = null, faceMask = null; const faceMaps = new Map();
// pele e cabelo escolhidos no criador: recolore só o que a máscara marca (R = cabelo, G = pele)
function faceMap(skin, hair){
  const key = skin + ':' + hair; if (faceMaps.has(key)) return faceMaps.get(key);
  const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d', { willReadFrequently:true });
  x.drawImage(faceMask, 0, 0, 1024, 1024); const m = x.getImageData(0, 0, 1024, 1024).data;
  x.drawImage(faceImg, 0, 0, 1024, 1024); const im = x.getImageData(0, 0, 1024, 1024), d = im.data;
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const s = rgb(SKINS[skin] || SKINS[0]), s0 = rgb(SKINS[0]), k = s.map((v, i) => v/s0[i]);
  const h = hair === 1 ? null : rgb(HAIRS[hair] || HAIRS[1]);   // 1 = o castanho original da pintura
  for (let i = 0; i < d.length; i += 4){
    const pele = m[i+1]/255, fio = h ? m[i]/255 : 0, lum = (d[i]*.3 + d[i+1]*.59 + d[i+2]*.11)/52;
    for (let j = 0; j < 3; j++){ let v = d[i+j]*(1 + (k[j] - 1)*pele); if (fio) v += (Math.min(255, h[j]*lum*.85) - v)*fio; d[i+j] = v; }
  }
  x.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; faceMaps.set(key, t); return t;
}

export async function loadHuman(gl, tl, tick = () => {}){
  const files = [...HAIR.map(h => 'hair_' + h), 'eyebrows_regular', 'eyebrows_female'];
  for (const g of ['m','f']){ files.push(g + '_body'); for (const [set, list] of Object.entries(PIECES)) for (const p of list) files.push(`${g}_${set}_${p}`); }
  const tex = ['eye','hair1','hair2','peasant1','peasant2','peasant3','peasant_n','ranger1','ranger2','ranger3','ranger_n','m_skin','f_skin'];
  await Promise.all([
    ...files.map(async n => { parts[n] = (await gl.loadAsync(DIR + n + '.glb?v=4')).scene; tick(); }),
    ...tex.map(async n => { const t = await tl.loadAsync(DIR + n + '.jpg'); t.flipY = false; if (!n.endsWith('_n')) t.colorSpace = THREE.SRGBColorSpace; maps[n] = t; tick(); }),
    gl.loadAsync(DIR + 'rosto.glb?v=3').then(a => { a.scene.updateMatrixWorld(true); a.scene.traverse(o => { if (o.isMesh) faceGeo = o.geometry.clone().applyMatrix4(o.matrixWorld); }); tick(); }),
    tl.loadAsync(DIR + 'rosto.jpg?v=3').then(t => { faceImg = t.image; tick(); }),
    tl.loadAsync(DIR + 'rosto_m.png?v=3').then(t => { faceMask = t.image; tick(); }),
    gl.loadAsync(DIR + 'anim.glb').then(a => { anim = a; tick(); }),
  ]);
  for (const g of ['m','f']) slim(g, parts[g + '_body']);
  restHips = anim.scene.getObjectByName('hips').position.length();
}
export const HUMAN_FILES = 2*(1 + PIECES.peasant.length + PIECES.ranger.length) + HAIR.length + 2 + 13 + 1 + 3;

// roupa medieval fixa de cada um; a pessoa só troca as cores
const OUTFIT = { m:'ranger', f:'peasant' };
// armadura de peito troca a roupa por um conjunto completo, na cor dela
const SETS = { a_patrulheiro:[1,.82,.7], a_manto:[.6,.8,2.1], a_pele:[1.25,1,.85], a_coruja:[1.35,.95,.55], a_escama:[1,1.15,1], a_espinhos:[.5,.45,.55], a_dourada:[2.4,1.6,.35] };

const clips = new Map();
function clipsFor(g, hips){
  if (clips.has(g)) return clips.get(g);
  const k = hips.position.length() / restHips;
  const out = anim.animations.map(a => { const c = a.clone(); if (g === 'm') c.tracks = c.tracks.filter(t => t.name !== 'head.scale');   // senão a animação desfaz o tamanho
    for (const t of c.tracks) if (t.name === 'hips.position'){ t.values = t.values.slice(); for (let i = 0; i < t.values.length; i++) t.values[i] *= k; } return c; });
  clips.set(g, out); return out;
}

// pano: um granulado leve para a roupa não parecer plástico
let weave = null;
function fabric(){
  if (weave) return weave; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); let n = 3;
  for (let i = 0; i < 64; i++) for (let j = 0; j < 64; j++){ n = (n*16807) % 2147483647; x.fillStyle = `hsl(0,0%,${86 + n%14}%)`; x.fillRect(i, j, 1, 1); }
  weave = new THREE.CanvasTexture(c); weave.wrapS = weave.wrapT = THREE.RepeatWrapping; weave.repeat.set(14, 14); weave.colorSpace = THREE.SRGBColorSpace; return weave;
}

// ajusta o cabelo ao capuz: encolhe um pouco para dentro do pano e corta as pontas abaixo do queixo.
// As contas são na posição de vestir (bindMatrix), porque o arquivo guarda os pontos compactados.
const fitted = new Map();
function underHood(mesh, L, low = .11, top = .085, fit = .9){
  const geo = mesh.geometry, key = geo.uuid + [low, top, fit]; if (fitted.has(key)) return fitted.get(key);
  const P = geo.attributes.position, back = mesh.userData.rest.clone().invert(), c = new THREE.Vector3(0, L.eye - .02, L.hz || 0), v = new THREE.Vector3();
  const pos = new Float32Array(P.count*3), y = [];
  for (let i = 0; i < P.count; i++){
    v.fromBufferAttribute(P, i).applyMatrix4(mesh.userData.rest); y.push(v.y);
    v.sub(c).multiply({ x:fit, y:fit, z:fit + .02 }).add(c).applyMatrix4(back); pos.set([v.x, v.y, v.z], i*3);
  }
  const I = geo.index.array, keep = [];
  for (let i = 0; i < I.length; i += 3) if (Math.min(y[I[i]], y[I[i+1]], y[I[i+2]]) > L.eye - low && Math.max(y[I[i]], y[I[i+1]], y[I[i+2]]) < L.eye + top) keep.push(I[i], I[i+1], I[i+2]);
  const out = geo.clone(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setIndex(keep); out.clearGroups(); fitted.set(key, out); return out;
}
// mecha solta: fita fina que acompanha a pele, grossa na raiz e afinando na ponta
function lock(points, width, material){
  const curve = new THREE.CatmullRomCurve3(points), N = 22, pos = [], idx = [], p = new THREE.Vector3(), t = new THREE.Vector3(), side = new THREE.Vector3(), out = new THREE.Vector3(), front = new THREE.Vector3(0, 0, 1);
  for (let i = 0; i <= N; i++){
    const k = i/N; curve.getPoint(k, p); curve.getTangent(k, t); side.crossVectors(t, front).normalize(); out.crossVectors(side, t).normalize();
    const w = width*Math.max(.08, Math.sin(Math.PI*(.18 + .82*k)));
    for (const [a, b] of [[-1,0], [0,.45], [1,0]]) pos.push(p.x + side.x*w*a + out.x*w*b, p.y + side.y*w*a + out.y*w*b, p.z + side.z*w*a + out.z*w*b);
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < 2; j++){ const a = i*3 + j; idx.push(a, a+1, a+3, a+1, a+4, a+3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); g.userData.own = true;
  return new THREE.Mesh(g, material);
}
// franja dividida no meio e duas mechas de cada lado do rosto; ficam por fora da pele e por dentro de capuz, elmo, óculos e máscara
function faceLocks(body, L, material, cover){
  const P = body.geometry.attributes.position, group = new THREE.Group();
  const skinZ = (x, y) => { let z = -9; for (let i = 0; i < P.count; i++) if (Math.abs(P.getX(i) - x) < .012 && Math.abs(P.getY(i) - y) < .012) z = Math.max(z, P.getZ(i)); return z; };
  // debaixo do elmo a franjinha começa logo abaixo do aro, para não passar por cima do metal
  // no capuz: franjinha rala e curta, só até a altura do queixo
  const paths = cover === 'capuz' ? [
    [[.004,.074], [.022,.064], [.038,.048], [.05,.03]],
    [[.008,.076], [.038,.062], [.058,.036], [.064,.004], [.062,-.022]],
    [[.02,.072], [.052,.052], [.068,.016], [.07,-.03], [.064,-.062], [.058,-.078]],
  ] : cover === 'elmo' ? [
    [[.008,.036], [.034,.031], [.055,.016], [.066,-.012], [.064,-.06], [.052,-.104], [.056,-.128]],
    [[.014,.035], [.046,.028], [.068,.006], [.074,-.035], [.068,-.085], [.07,-.112]],
  ] : [
    [[.005,.082], [.032,.064], [.056,.036], [.067,-.004], [.064,-.055], [.052,-.104], [.056,-.128]],
    [[.012,.088], [.048,.068], [.071,.032], [.075,-.025], [.068,-.08], [.07,-.112]],
  ];
  for (const side of [-1, 1]) paths.forEach((path, n) => {
    let last = skinZ(0, L.eye + .06);
    const points = path.map(([x, y]) => { let z = skinZ(side*x, L.eye + y); if (z < last - .009) z = last - .009; last = z; return new THREE.Vector3(side*x, L.eye + y, z + (y < -.02 ? .013 : .007) - n*.002); });
    group.add(lock(points, cover === 'capuz' ? .0065 - n*.0008 : n ? .0075 : .0115, material));
  });
  return group;
}
// capuz solto: afasta o pano da cabeça, abre a boca do capuz para trás (testa e cabelo aparecem) e faz uma ponta caída nas costas
const loosened = new Map();
function loosen(mesh, L){
  const geo = mesh.geometry; if (loosened.has(geo)) return loosened.get(geo);
  const P = geo.attributes.position, back = mesh.userData.rest.clone().invert(), v = new THREE.Vector3(), pos = new Float32Array(P.count*3), hz = L.hz || 0, { clamp, smoothstep } = THREE.MathUtils;
  for (let i = 0; i < P.count; i++){
    v.fromBufferAttribute(P, i).applyMatrix4(mesh.userData.rest);
    const k = smoothstep(v.y, L.eye - .14, L.eye - .02), up = clamp((v.y - L.eye)/.1, 0, 1);
    const front = smoothstep(v.z - hz, .02, .09), rear = smoothstep(hz - v.z, .03, .11);
    v.x *= 1 + .3*k; v.z = hz + (v.z - hz)*(1 + .24*k); v.y += .05*up;
    v.z -= .045*front*k; v.y += .012*front*up;                       // boca do capuz recuada
    v.z -= .07*rear*up; v.y -= .075*rear*rear*up;                    // ponta caída atrás
    v.applyMatrix4(back); pos.set([v.x, v.y, v.z], i*3);
  }
  const out = geo.clone(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.computeVertexNormals(); loosened.set(geo, out); return out;
}
// monta o corpo vestido
export function makeHuman(look, height, outfitMap, chips){
  const g = look.body === 'f' ? 'f' : 'm', armor = look.armor || {};
  const root = SkeletonUtils.clone(parts[g + '_body']), bones = {}, base = [];
  root.traverse(o => { if (o.isBone) bones[o.name] = o; else if (o.isMesh) base.push(o); });
  const rig = bones.root.parent, mats = [], cache = new Map(), meshes = [];
  const mat = (key, make) => cache.get(key) || (cache.set(key, make()), mats.push(cache.get(key)), cache.get(key));
  const skin = new THREE.Color(SKINS[look.skin] || SKINS[0]), ref = new THREE.Color(SKINS[0]);
  const tint = new THREE.Color(skin.r/ref.r, skin.g/ref.g, skin.b/ref.b).multiplyScalar(1.15);
  const hairColor = new THREE.Color(HAIRS[look.hair] || HAIRS[1]).multiplyScalar(2.4);
  const full = SETS[armor.chest];
  const material = (name, slot) => {
    if (/Eyes/.test(name)) return mat('eye', () => new THREE.MeshLambertMaterial({ map:maps.eye }));
    if (/Superhero/.test(name)) return mat('skin', () => g === 'm' && faceGeo
      // mesma cor do rosto pintado
      ? new THREE.MeshLambertMaterial({ color:new THREE.Color().setRGB(214/255*skin.r/ref.r, 158/255*skin.g/ref.g, 124/255*skin.b/ref.b, THREE.SRGBColorSpace), vertexColors:true })
      : new THREE.MeshLambertMaterial({ map:maps[g + '_skin'], color:tint, vertexColors:true }));
    if (/Hair/.test(name)) return mat('hair' + name, () => new THREE.MeshLambertMaterial({ map:maps[/2/.test(name) ? 'hair2' : 'hair1'], color:hairColor, side:THREE.DoubleSide }));
    const set = /Peasant/.test(name) ? 'peasant' : 'ranger', map = outfitMap(set, full ? 0 : look.colors?.[slot] || 0, maps);
    return mat(set + map.uuid, () => new THREE.MeshLambertMaterial({ map, normalMap:maps[set + '_n'], normalScale:new THREE.Vector2(1, -1), side:THREE.DoubleSide, color:full ? new THREE.Color(...full) : 0xffffff }));
  };
  const body = base.find(m => /Superhero/.test(m.userData.mats?.[0] || ''));
  const { L } = measure(g, body);
  const add = (file, slot, material2) => (parts[file]?.updateMatrixWorld(true), parts[file]?.traverse(s => { if (!s.isSkinnedMesh) return;
    const m = s.clone(false); rig.add(m);
    m.bind(new THREE.Skeleton(s.skeleton.bones.map(b => bones[b.name]), s.skeleton.boneInverses.map(i => i.clone())), s.bindMatrix);
    m.material = material2 || material(m.userData.mats?.[0] || '', slot); m.castShadow = true; m.frustumCulled = false;
    m.userData.rest = new THREE.Matrix4().multiplyMatrices(s.skeleton.bones[0].matrixWorld, s.skeleton.boneInverses[0]).multiply(s.bindMatrix); meshes.push(m); }));
  const sew = (name, f, off, material, opt) => meshes.push(skinned(rig, bones, body, cut(g, body, name, f, off, opt), material));

  // roupa
  const set = full ? 'ranger' : OUTFIT[g], covered = [];
  add(`${g}_${set}_body`, 'torso'); add(`${g}_${set}_arms`, 'torso'); add(`${g}_${set}_legs`, 'legs'); add(`${g}_${set}_feet`, 'boots');
  if (set === 'ranger'){ add(g + '_ranger_belts', 'torso'); add(g + '_ranger_bracer', 'torso'); if (full) add(g + '_ranger_pauldron', 'torso'); }
  const short = set === 'peasant' && g === 'm';
  covered.push(FIT.top(L, short ? .28 : 1, 0, .02), FIT.legs(L, L.ankle + .02), FIT.feet(L, L.ankle + .1));
  if (!short) covered.push(FIT.hands(L, L.wx - .1));
  const own = g === 'm' && faceGeo;
  if (own) covered.push(p => Math.min(p.y - (L.head - .2), .2 - Math.abs(p.x)));   // o pescoço inteiro é o nosso: pele do corpo ali vazava pela gola em pedaços
  // a barra da calça é curta: completa por baixo para não ficar vão antes do calçado
  const shin = FIT.legs(L, L.ankle + .01);
  sew('meia', p => Math.min(shin(p), L.knee - .08 - p.y), .004, mat('meia', () => new THREE.MeshLambertMaterial({ color:0x1d2119, map:fabric(), vertexColors:true })));

  // pele: tira o que está coberto, com folga para não aparecer buraco na barra
  const bare = cut(g, body, 'pele:' + set + (own ? ':rosto' : ''), p => -Math.max(...covered.map(f => f(p))) + .022, 0, { hem:0 });
  body.visible = false;
  meshes.push(skinned(rig, bones, body, bare, material(body.userData.mats[0])));
  for (const m of base) if (m !== body){ m.material = material(m.userData.mats?.[0] || ''); m.frustumCulled = false; if (own) m.visible = false; }
  if (own){
    const map = faceMap(SKINS[look.skin] ? look.skin : 0, HAIRS[look.hair] ? look.hair : 1);
    const face = new THREE.Mesh(faceGeo, mat('rosto' + map.uuid, () => new THREE.MeshLambertMaterial({ map, color:new THREE.Color(1, 1, 1) })));
    pin(bones, body, 'head', face); meshes.push(face);
  }

  // capuz ou cabelo
  const hood = armor.head === 'capuz' || (!armor.head && (look.hood === 'on' || !!full));
  if (hood){ const color = full ? new THREE.Color(...full) : new THREE.Color(0xffffff), map = outfitMap('ranger', full ? 0 : look.colors?.torso || 0, maps);
    const n0 = meshes.length; add(g + '_ranger_hood', 'torso', mat('hood', () => new THREE.MeshLambertMaterial({ map, color, side:THREE.DoubleSide }))); for (const h of meshes.slice(n0)) h.geometry = loosen(h, L); }
  // o cabelo nunca some: debaixo do capuz ou do elmo fica o contorno na testa e, nela, o comprido caindo
  const covering = hood || !!armor.head;
  const from = meshes.length;
  if (covering && !(g === 'f') && !own) add('hair_buzzed', 'head');
  if (hood && g === 'f') add('hair_buzzedfemale', 'head');   // no capuz: curtinho e ralo, rente à cabeça
  if (g === 'f'){ if (!hood) add('hair_long', 'head');
  } else if (!covering && !own) add('hair_simpleparted', 'head');
  if (g === 'f'){
    const front = faceLocks(body, L, mat('locks', () => new THREE.MeshLambertMaterial({ color:new THREE.Color(HAIRS[look.hair] ?? HAIRS[1]).multiplyScalar(.8), side:THREE.DoubleSide })), hood ? 'capuz' : armor.head ? 'elmo' : '');
    pin(bones, body, 'head', front); front.traverse(o => o.isMesh && meshes.push(o));
  }
  // no elmo: o topo fica por dentro e as pontas aparecem por baixo da aba
  if (!hood && armor.head) for (const m of meshes.slice(from)) if (m.isSkinnedMesh) m.geometry = underHood(m, L, .2, .012, .93);
  if (g === 'm' && look.beard === 'on'){ const n0 = meshes.length; add('hair_beard', 'head');
    if (own) for (const m of meshes.slice(n0)) m.geometry = underHood(m, L, .2, .0, .91); }   // o rosto novo é mais estreito

  // máscara de pano no rosto
  if (look.mask === 'on') sew('mascara', p => Math.min(L.eye - .03 - p.y, p.y - (L.head - .012), p.z - (L.hz + .012), .082 - Math.abs(p.x)), .004,
    mat('mask', () => new THREE.MeshLambertMaterial({ color:0x2b2d33, map:fabric(), vertexColors:true, side:THREE.DoubleSide })));
  // óculos redondos
  if (look.glasses === 'on'){
    const metal = mat('glasses', () => new THREE.MeshPhongMaterial({ color:0x8a6a35, specular:0x999999, shininess:60 })), P = body.geometry.attributes.position;
    let z = -9; for (let i = 0; i < P.count; i++) if (Math.abs(P.getY(i) - L.eye) < .02 && Math.abs(P.getX(i)) < .05) z = Math.max(z, P.getZ(i));
    const frame = new THREE.Group();
    for (const s of [-1,1]){ const ring = new THREE.Mesh(new THREE.TorusGeometry(.0165, .0022, 8, 24), metal); ring.position.x = s*.028; frame.add(ring);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(.002, .002, .09), metal); arm.position.set(s*.046, 0, -.045); frame.add(arm); }
    frame.add(new THREE.Mesh(new THREE.BoxGeometry(.022, .0022, .0022), metal)); frame.traverse(o => o.geometry && (o.geometry.userData.own = true));
    frame.position.set(0, L.eye + .014, z + .006); pin(bones, body, 'head', frame); frame.traverse(o => o.isMesh && meshes.push(o));
  }

  // armaduras avulsas (elmo, manoplas, colar); peito e botas já vêm no conjunto
  wearArmor({ g, rig, bones, body, L }, { ...armor, chest:undefined, boots:undefined });

  // cabeça maior, na proporção do corpo; capuz, elmo, máscara e óculos crescem junto porque vão no mesmo osso
  // para onde a ponta e o peito de cada pé apontam, na pose original (usado para virar o pé na deslizada)
  rig.updateMatrixWorld(true);
  for (const n of ['footl','footr']){ const b = bones[n]; if (!b) continue; const inv = b.getWorldQuaternion(new THREE.Quaternion()).invert();
    b.userData.toe = new THREE.Vector3(0,0,1).applyQuaternion(inv); b.userData.up = new THREE.Vector3(0,1,0).applyQuaternion(inv); }
  if (own) bones.head.scale.setScalar(HEAD);
  const scale = height / L.top;
  const group = new THREE.Group(); root.scale.setScalar(scale); group.add(root); root.userData.human = g;
  const mixer = new THREE.AnimationMixer(root), actions = {};
  for (const c of clipsFor(g, bones.hips)) actions[c.name] = mixer.clipAction(c);
  // nomes de golpe que o jogo já pede
  const alias = { Spellcast_Shoot:'Punch',   // a animação original lançava com o braço do escudo
    '1H_Melee_Attack_Chop':'Sword', '1H_Melee_Attack_Slice_Diagonal':'Sword', '1H_Melee_Attack_Slice_Horizontal':'Punch', '1H_Melee_Attack_Stab':'Jab', '2H_Melee_Attack_Chop':'Sword', Unarmed_Melee_Attack_Punch_A:'Punch' };
  for (const [n, from] of Object.entries(alias)) actions[n] = actions[from];
  return { group, root, bones, mixer, actions, meshes, scale, mats };
}
