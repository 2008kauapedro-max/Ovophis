import * as THREE from 'three';
import { propParts } from './assets.js';

export const AREAS = {
  cidade:  { nome:'Cidade de Aurora', sub:'Zona segura', safe:true,  r:30, ground:0x74b84a },
  floresta:{ nome:'Floresta Verde',   sub:'Perigo: se morrer, perde a mochila', safe:false, r:34, ground:0x4f9440 },
  vulcao:  { nome:'Vale da Lava',     sub:'Muito perigoso', safe:false, r:30, ground:0x4a3438 },
};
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

export function buildArea(id){
  const A = AREAS[id], R = A.r, rand = rng(id.length * 7919 + R);
  const group = new THREE.Group(), obstacles = [], lamps = [], lavas = [], portals = [], npcs = [], spinners = [], clouds = [], own = [];
  const track = o => { own.push(o); return o; };

  // chão pintado
  const geo = track(new THREE.PlaneGeometry(R*3.2, R*3.2, 120, 120)); geo.rotateX(-Math.PI/2);
  const pos = geo.attributes.position, cols = new Float32Array(pos.count*3), base = new THREE.Color(A.ground), col = new THREE.Color();
  const path = new THREE.Color(id === 'vulcao' ? 0x6b4a46 : 0xd9b57c), stone = new THREE.Color(0xc4b7a3);
  for (let i = 0; i < pos.count; i++){
    const x = pos.getX(i), z = pos.getZ(i);
    col.copy(base).multiplyScalar(.92 + .12*Math.sin(x*.31)*Math.cos(z*.27) + rand()*.08);
    if (Math.abs(x + Math.sin(z*.16)*(id==='cidade'?0:2)) < 2.6 || (id==='cidade' && Math.abs(z) < 2.4)) col.copy(path).multiplyScalar(.93 + rand()*.12);
    if (id === 'cidade' && Math.hypot(x,z) < 9) col.copy(stone).multiplyScalar(((Math.floor(x/1.4)+Math.floor(z/1.4))&1 ? .92 : 1.04));
    cols.set([col.r,col.g,col.b], i*3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  const ground = new THREE.Mesh(geo, track(lam(0xffffff, { vertexColors:true }))); ground.receiveShadow = true; group.add(ground);

  // muitos objetos iguais = um desenho só (instancing)
  function many(name, list, shadow = true){
    const p = propParts(name), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0,1,0);
    for (const part of p.parts){
      const im = new THREE.InstancedMesh(part.geo, part.mat, list.length);
      list.forEach((it, i) => { const s = it.h / p.height; q.setFromAxisAngle(up, it.rot || 0);
        m.compose(new THREE.Vector3(it.x, it.y || 0, it.z), q, new THREE.Vector3(s,s,s)); im.setMatrixAt(i, m); });
      im.castShadow = shadow; im.receiveShadow = true; im.computeBoundingSphere(); group.add(im); own.push(im);
    }
  }
  function one(name, x, z, width, rot = 0, block = true){
    const p = propParts(name), s = width / p.width, g = new THREE.Group();
    for (const part of p.parts){ const mesh = new THREE.Mesh(part.geo, part.mat); mesh.castShadow = mesh.receiveShadow = true; g.add(mesh); }
    g.scale.setScalar(s); g.position.set(x,0,z); g.rotation.y = rot; group.add(g);
    if (block) obstacles.push({ x, z, r:width*.42 });
    return g;
  }
  const clear = (x,z) => Math.abs(x) > 5 && !(id==='cidade' && Math.abs(z) < 5);
  function scatter(names, count, minR, maxR, h, block){
    const buckets = names.map(() => []);
    for (let i = 0, t = 0; i < count && t < count*20; t++){
      const a = rand()*Math.PI*2, d = minR + Math.sqrt(rand())*(maxR-minR), x = Math.cos(a)*d, z = Math.sin(a)*d;
      if (!clear(x,z) || obstacles.some(o => Math.hypot(o.x-x, o.z-z) < o.r + 1.4)) continue;
      const k = (rand()*names.length)|0, s = h*(.75 + rand()*.5);
      buckets[k].push({ x, z, h:s, rot:rand()*6.28 }); if (block) obstacles.push({ x, z, r:block }); i++;
    }
    names.forEach((n,k) => buckets[k].length && many(n, buckets[k]));
  }
  function portal(x, z, to, color){
    const g = new THREE.Group();
    const ring = new THREE.Mesh(track(new THREE.TorusGeometry(1.7,.22,10,40)), track(new THREE.MeshBasicMaterial({ color }))); ring.position.y = 2;
    const disc = new THREE.Mesh(track(new THREE.CircleGeometry(1.55,32)), track(new THREE.MeshBasicMaterial({ color, transparent:true, opacity:.4, side:THREE.DoubleSide }))); disc.position.y = 2;
    const gl = glow(color, 6); gl.position.y = 2; g.add(ring, disc, gl); g.position.set(x,0,z); group.add(g);
    spinners.push(disc); portals.push({ x, z, to, label:AREAS[to].nome });
  }

  // montanhas ao redor (escondem o fim do mapa)
  const mts = { mountain_A_grass_trees:[], mountain_B_grass:[], mountain_C:[] }, names = Object.keys(mts);
  for (let i = 0; i < 26; i++){ const a = i/26*Math.PI*2, d = R + 9 + rand()*5;
    const n = id === 'vulcao' ? 'mountain_C' : names[i%3];
    mts[n].push({ x:Math.cos(a)*d, z:Math.sin(a)*d, h:9 + rand()*7, rot:rand()*6.28 }); }
  for (const n of names) if (mts[n].length) many(n, mts[n], false);

  if (id === 'cidade'){
    one('building_castle_blue', 0, -22, 13);
    one('building_tavern_red', -14, -12, 8, .7); one('building_church_blue', 14, -12, 8, -.7);
    one('building_home_A_red', -19, 7, 6, 1.4); one('building_home_B_blue', -12, 17, 7, 2.4);
    one('building_blacksmith_blue', 13, 15, 7, -2.4); one('building_home_A_red', 20, 6, 6, -1.6);
    const mill = one('building_windmill_red', -23, -8, 7, 1);
    one('building_tower_A_red', 23, -9, 5, -1);
    one('building_well_blue', -5, -5, 2.6);
    one('building_market_yellow', 8.5, -6.5, 5, -.8);
    one('tent', -8.5, 7, 3.6, 2.2); one('crate_A_big', 7, 7.2, 1.5, .4); one('barrel', 8.6, 8, 1.1); one('barrel', 6, 8.8, 1.1);
    one('weaponrack', -10.5, 3.6, 2, 1.6); one('wheelbarrow', 11, -3.5, 1.8, .9); one('flag_blue', -3.5, -11, 1, 0, false); one('flag_blue', 3.5, -11, 1, 0, false);
    npcs.push({ id:'mercado', nome:'Mercadora Lia', x:6.4, z:-4.6, kind:'mage', color:4, label:'Abrir mercado' },
              { id:'bau',     nome:'Guarda Bento',  x:-6.6, z:-3.4, kind:'knight', color:2, label:'Abrir o baú' },
              { id:'roupa',   nome:'Alfaiate Nico', x:-6.8, z:5.2, kind:'barbarian', color:3, label:'Trocar visual' });
    for (const [x,z] of [[-7.5,-7.5],[7.5,-10],[-9,-2.8],[9,3],[3.6,11],[-3.6,11],[3.6,21],[-3.6,21]]){ lamps.push({x,z}); }
    scatter(['tree_single_A','tree_single_B'], 36, 17, R, 4.6, .8);
    scatter(['rock_single_A','rock_single_C'], 14, 11, R, .6);
    portal(0, 26, 'floresta', 0x55e07a);
  } else if (id === 'floresta'){
    scatter(['tree_single_A','tree_single_B'], 130, 7, R+3, 4.1, .9);
    scatter(['trees_A_small','trees_B_small'], 30, 10, R+4, 3.6, 1.6);
    scatter(['rock_single_A','rock_single_C','rock_single_E'], 45, 4, R, .9);
    lamps.push({x:3.6,z:-24},{x:-3.6,z:-8},{x:3.6,z:10},{x:-3.6,z:24});
    portal(0, -29, 'cidade', 0x5ac8ff); portal(0, 29, 'vulcao', 0xff6a2a);
  } else {
    for (const [x,z,r] of [[-12,-8,5],[13,4,6],[-10,13,4.5],[11,-15,4],[-20,3,3.5]]){
      const m = new THREE.Mesh(track(new THREE.CircleGeometry(r,40)), track(new THREE.MeshBasicMaterial({ color:0xff6b1a })));
      m.rotation.x = -Math.PI/2; m.position.set(x,.06,z);
      const rim = new THREE.Mesh(track(new THREE.RingGeometry(r,r+.6,40)), track(lam(0x23181c))); rim.rotation.x = -Math.PI/2; rim.position.set(x,.07,z);
      group.add(m, rim); lavas.push({ x, z, r, mesh:m });
      for (let i = 0; i < 5; i++){ const b = glow(0xff8a30, 1.2 + rand()*1.6); b.position.set(x+(rand()-.5)*r, .4, z+(rand()-.5)*r); group.add(b); }
      obstacles.push({ x, z, r, ghost:true });
    }
    scatter(['tree_dead_large','tree_dead_medium'], 38, 7, R+2, 4.2, .6);
    scatter(['rock_single_A','rock_single_C','rock_single_E'], 40, 5, R, 1.4, .7);
    scatter(['gravestone'], 12, 6, 24, 1.4, .5);
    lamps.push({x:3.6,z:-20},{x:-3.6,z:0},{x:3.6,z:18});
    portal(0, -25, 'floresta', 0x55e07a);
  }

  // postes (luz que acende à noite)
  const glows = [];
  if (lamps.length){
    const pole = track(new THREE.CylinderGeometry(.07,.11,2.5,8)), box = track(new THREE.BoxGeometry(.38,.44,.38)), cap = track(new THREE.ConeGeometry(.36,.26,4));
    const iron = track(lam(0x2f2a3a)), light = track(new THREE.MeshBasicMaterial({ color:0xffd98a }));
    for (const l of lamps){
      for (const [geo, mat, y] of [[pole,iron,1.25],[box,light,2.7],[cap,iron,3.05]]){ const m = new THREE.Mesh(geo, mat); m.position.set(l.x,y,l.z); if (geo === cap) m.rotation.y = Math.PI/4; m.castShadow = true; group.add(m); }
      const g = glow(0xffc766, 3.5); g.position.set(l.x, 2.7, l.z); group.add(g); glows.push(g); obstacles.push({ x:l.x, z:l.z, r:.3 }); } }

  // graminha e flores
  if (id !== 'vulcao'){
    const blade = track(new THREE.ConeGeometry(.09,.42,4)); blade.translate(0,.2,0);
    const petal = track(new THREE.SphereGeometry(.11,6,5)); petal.translate(0,.18,0);
    for (const [g, n, colors] of [[blade, 700, [0x6fb23f,0x87c94d,0x5a9c36]], [petal, 160, [0xffffff,0xffd84a,0xff8fb0]]]){
      const im = new THREE.InstancedMesh(g, track(lam(0xffffff)), n), m = new THREE.Matrix4(), c = new THREE.Color();
      for (let i = 0; i < n; i++){ let x, z; do { x = (rand()-.5)*R*2; z = (rand()-.5)*R*2; } while (!clear(x,z) || (id==='cidade' && Math.hypot(x,z) < 10));
        m.makeTranslation(x,0,z); im.setMatrixAt(i,m); im.setColorAt(i, c.set(colors[(rand()*colors.length)|0])); }
      im.receiveShadow = true; group.add(im); own.push(im);
    }
    for (let i = 0; i < 6; i++){ const c = one('cloud_big', (rand()-.5)*60, -18 - rand()*20, 7, 0, false); c.position.y = 16 + rand()*4;
      c.traverse(o => o.castShadow = false); clouds.push(c); }
  }

  return { id, group, obstacles, lavas, portals, npcs, glows, radius:R,
    update(t, dt){ spinners.forEach(s => s.rotation.z = t*1.5);
      lavas.forEach((l,i) => l.mesh.material.color.setHSL(.055 + Math.sin(t*2+i)*.015, 1, .55));
      clouds.forEach(c => { c.position.x += dt*.5; if (c.position.x > 40) c.position.x = -40; }); },
    dispose(){ own.forEach(o => o.dispose && o.dispose()); group.traverse(o => o.isSprite && o.material.dispose()); } };
}
