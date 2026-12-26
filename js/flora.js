// Árvores e capim feitos em código: copas cheias, folhagem com sombra e degradê, sem cara de cone liso.
import * as THREE from 'three';

// versão simplificada (para longe): mesmas formas, muito menos triângulos
let LOW = false;
const cyl = (a, b, h, seg, rows) => new THREE.CylinderGeometry(a, b, h, LOW ? 4 : seg, LOW ? 1 : rows);
const rng = seed => () => (seed = (seed*16807) % 2147483647) / 2147483647;
// junta várias peças numa malha só, pintando cada vértice
function build(){
  const pos = [], col = [], nor = [], c = new THREE.Color(), v = new THREE.Vector3(), n = new THREE.Vector3();
  return {
    add(geo, matrix, paint){
      const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, nn = g.attributes.normal, nm = new THREE.Matrix3().getNormalMatrix(matrix);
      for (let i = 0; i < p.count; i++){ v.fromBufferAttribute(p, i).applyMatrix4(matrix); n.fromBufferAttribute(nn, i).applyMatrix3(nm).normalize();
        pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z); paint(v, n, c); col.push(c.r, c.g, c.b); }
    },
    done(){ const g = new THREE.BufferGeometry(); for (const [k, a] of [['position',pos],['normal',nor],['color',col]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3)); g.computeBoundingBox(); return g; },
  };
}
const M = (x, y, z, sx = 1, sy = sx, sz = sx, ry = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x,y,z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0,ry,rz)), new THREE.Vector3(sx,sy,sz));
const fade = (a, b, y0, y1) => { const A = new THREE.Color(a), B = new THREE.Color(b); return (v, n, c) => { c.copy(A).lerp(B, THREE.MathUtils.clamp((v.y - y0)/(y1 - y0), 0, 1)); c.multiplyScalar(.88 + .22*Math.max(0, n.y) + .06*Math.sin(v.x*23 + v.z*17 + v.y*11)); }; };

// copa de pinheiro: saia com pontas caídas
function skirt(r, h, rand){
  const seg = LOW ? 10 : 18, pts = [], idx = [];
  pts.push(0, h, 0);
  for (let ring = 1; ring <= 2; ring++) for (let i = 0; i < seg; i++){
    const a = i/seg*Math.PI*2, tooth = ring === 2 ? (i % 2 ? .76 : 1.04 + rand()*.1) : .55;
    pts.push(Math.sin(a)*r*tooth, ring === 1 ? h*.45 : (i % 2 ? .1*h : -.08*h), Math.cos(a)*r*tooth);
  }
  if (LOW) for (let i = 0; i < 4; i++) rand();   // mesma sequência da versão de perto: o formato não muda
  pts.push(0, h*.12, 0); const base = pts.length/3 - 1;
  for (let i = 0; i < seg; i++){ const j = (i+1)%seg, a = 1+i, b = 1+j, c = 1+seg+i, d = 1+seg+j; idx.push(0,a,b, a,c,d, a,d,b, base,d,c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function pine(out, x, z, h, rand, snow){
  out.add(cyl(.045*h, .085*h, .32*h, 9), M(x, .16*h, z), fade(0x4a2c1a, 0x7a5232, 0, .3*h));
  const tiers = 5;
  for (let i = 0; i < tiers; i++){ const t = i/(tiers-1), y = h*(.2 + .56*t), r = h*(.31 - .2*t);
    const paint = fade(0x12452c, snow ? 0x2f6b55 : 0x4fa04a, y - .03*h, y + .2*h);
    out.add(skirt(r, h*(.27 - .06*t), rand), M(x, y, z, 1, 1, 1, rand()*6), snow ? (v, n, c) => { paint(v, n, c); const k = THREE.MathUtils.clamp((v.y - y - .045*h)/(.08*h), 0, 1); c.lerp(new THREE.Color(0xeef4ff), k*.9); } : paint); }
}
// árvore de folhas: várias bolas irregulares formando a copa
function leaves(r, rand, detail = 2){
  const g = new THREE.IcosahedronGeometry(r, LOW ? (detail > 1 ? 1 : 0) : detail), p = g.attributes.position, v = new THREE.Vector3(), seed = rand()*9;
  for (let i = 0; i < p.count; i++){ v.fromBufferAttribute(p, i); const k = 1 + .13*Math.sin(v.x/r*5 + seed)*Math.sin(v.y/r*6 + seed)*Math.sin(v.z/r*4) + .09*Math.sin((v.x + v.z)/r*11 + seed); v.multiplyScalar(k); p.setXYZ(i, v.x, v.y, v.z); }
  // normais de bola: folhagem macia, sem facetas
  const nor = g.attributes.normal; for (let i = 0; i < p.count; i++){ v.fromBufferAttribute(p, i).normalize(); nor.setXYZ(i, v.x, v.y, v.z); }
  return g;
}
function oak(out, x, z, h, rand){
  const bark = fade(0x4a2c1a, 0x8a5e3a, 0, .55*h);
  out.add(cyl(.05*h, .1*h, .5*h, 9), M(x, .25*h, z), bark);
  for (const s of [-1,1]) out.add(cyl(.022*h, .04*h, .26*h, 7), M(x + s*.08*h, .46*h, z, 1,1,1, 0, -s*.7), bark);
  const paint = fade(0x1f5a2a, 0x8ac84a, .42*h, h);
  for (const [dx,dy,dz,r] of [[0,.72,0,.25],[-.2,.62,.05,.18],[.2,.64,-.04,.18],[.04,.62,.2,.17],[-.03,.63,-.2,.17],[.06,.86,.03,.16],[-.11,.82,-.07,.14]])
    out.add(leaves(r*h, rand), M(x + dx*h, dy*h, z + dz*h, 1, .86, 1, rand()*6), paint);
}

// árvore antiga: tronco grosso, raízes à mostra, galhos e copa fechada lá no alto
function giant(out, x, z, h, rand){
  const bark = fade(0x22150e, 0x5a3d28, 0, .7*h), moss = fade(0x2a3a16, 0x4a3522, 0, .14*h);
  out.add(cyl(.038*h, .066*h, .72*h, 10, 3), M(x, .36*h, z), bark);
  for (let i = 0; i < 5; i++){ const a = i/5*6.283 + rand()*.5;
    out.add(new THREE.ConeGeometry(.03*h, .2*h, LOW ? 3 : 6), M(x + Math.cos(a)*.075*h, .03*h, z - Math.sin(a)*.075*h, 1, 1, 1, a, -1.22), moss); }
  const paint = fade(0x081f14, 0x2f6a30, .5*h, h);
  for (let i = 0; i < 5; i++){ const a = i/5*6.283 + rand(), y = .56 + rand()*.14;
    out.add(cyl(.01*h, .022*h, .3*h, 6), M(x + Math.cos(a)*.12*h, y*h, z - Math.sin(a)*.12*h, 1, 1, 1, a, -.95), bark);
    out.add(leaves(.17*h, rand, 1), M(x + Math.cos(a)*.25*h, (y+.1)*h, z - Math.sin(a)*.25*h, 1, .62, 1, rand()*6), paint); }
  for (const [dx,dy,dz,r] of [[0,.82,0,.24],[.13,.9,.08,.17],[-.12,.92,-.07,.16]]) out.add(leaves(r*h, rand, 1), M(x + dx*h, dy*h, z + dz*h, 1, .72, 1, rand()*6), paint);
}
// árvore alta e fina, de mata fechada
function tall(out, x, z, h, rand){
  const bark = fade(0x2a1a10, 0x66472e, 0, .7*h);
  out.add(cyl(.022*h, .05*h, .75*h, 8), M(x, .375*h, z), bark);
  const paint = fade(0x0c2a19, 0x3f7d35, .45*h, h);
  for (const [dx,dy,dz,r] of [[0,.82,0,.18],[.12,.68,.03,.13],[-.11,.72,-.05,.13],[.02,.6,-.11,.1],[-.03,.93,.04,.11]]) out.add(leaves(r*h, rand, 1), M(x + dx*h, dy*h, z + dz*h, 1, .8, 1, rand()*6), paint);
}

const MAT = new THREE.MeshLambertMaterial({ vertexColors:true });
const CLUSTER = [[0,0,1],[.34,.18,.78],[-.3,.24,.66],[.05,-.36,.72]];
export function flora(name, low = false){
  LOW = low;
  const rand = rng(name.length*97 + name.charCodeAt(name.length-1) + name.charCodeAt(5)), out = build(), snow = name.includes('snow'), many = name.startsWith('trees_');
  const kind = name.includes('giant') ? giant : name.includes('tall') ? tall : name.includes('_B') && !snow ? oak : pine;
  if (many) for (const [x,z,s] of CLUSTER) kind(out, x, z, s, rand, snow);
  else kind(out, 0, 0, 1, rand, snow);
  const geo = out.done(), size = geo.boundingBox.getSize(new THREE.Vector3());
  return { parts:[{ geo, mat:MAT }], height:size.y, width:Math.max(size.x, size.z) };
}
// tufo de capim: lâminas curvas
export function tuft(){
  const pos = [], col = [], rand = rng(33);
  for (let i = 0; i < 9; i++){
    const a = rand()*6.28, r = rand()*.2, x = Math.cos(a)*r, z = Math.sin(a)*r, h = .2 + rand()*.26, w = .028, lean = .05 + rand()*.12, dx = Math.cos(a)*lean, dz = Math.sin(a)*lean, sx = -Math.sin(a)*w, sz = Math.cos(a)*w;
    const A = [x-sx, 0, z-sz], B = [x+sx, 0, z+sz], C = [x+dx*.4-sx*.6, h*.65, z+dz*.4-sz*.6], D = [x+dx*.4+sx*.6, h*.65, z+dz*.4+sz*.6], E = [x+dx, h, z+dz];
    for (const p of [A,B,C, B,D,C, C,D,E]){ pos.push(...p); const k = .62 + p[1]*1.3; col.push(k, k, k); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length:pos.length/3 }, () => [0,1,0]).flat(), 3)); return g;
}

export function rock(name, snow, low = false){
  const rand = rng(name.charCodeAt(name.length-1)*131 + name.length), out = build();
  const stone = new THREE.Color(0x9a9488), dark = new THREE.Color(0x5f5a55), top = new THREE.Color(snow ? 0xeef4ff : 0x6f9c38);
  const paint = (v, n, c) => { c.copy(dark).lerp(stone, THREE.MathUtils.clamp(v.y*1.6, 0, 1)).multiplyScalar(.9 + .2*Math.sin(v.x*13 + v.y*7)*Math.sin(v.z*11)); c.lerp(top, THREE.MathUtils.smoothstep(n.y + .25*Math.sin(v.x*9 + v.z*8), .55, .92)*.85); };
  for (const [x,y,z,r] of [[0,.28,0,.5],[.42,.15,.16,.26],[-.38,.13,-.2,.23]]){
    const g = new THREE.IcosahedronGeometry(r, low ? 1 : 3), p = g.attributes.position, v = new THREE.Vector3(), a = rand()*9, b = rand()*9;
    for (let i = 0; i < p.count; i++){ v.fromBufferAttribute(p, i).normalize(); const k = 1 + .2*Math.sin(v.x*3 + a)*Math.sin(v.y*4 + b) + .14*Math.sin(v.z*5 + a*2) + .05*Math.sin((v.x + v.y)*13); v.multiplyScalar(r*k); v.y = Math.max(v.y*.78, -y); p.setXYZ(i, v.x, v.y, v.z); }
    g.computeVertexNormals();
    out.add(g, M(x, y, z, 1, 1, 1, rand()*6), paint);
  }
  const geo = out.done(), size = geo.boundingBox.getSize(new THREE.Vector3());
  return { parts:[{ geo, mat:MAT }], height:size.y, width:Math.max(size.x, size.z) };
}
