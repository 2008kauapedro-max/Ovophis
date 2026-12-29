// A cidadezinha em volta do castelo: casas de enxaimel com telhado vermelho, fonte, torres, pinheiros e canteiros.
// Tudo é juntado por material, então a vila inteira custa poucas chamadas de desenho.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvas, texture, blocos } from './cidadela.js';

// onde fica cada casa: [x, z, largura, fundo, andares, torre (-1, 0, 1)]. A frente olha para "olha".
const volta = (graus, R, w, d, andares, torre = 0) => { const a = graus*Math.PI/180, x = Math.sin(a)*R, z = -17 + Math.cos(a)*R; return { x, z, w, d, andares, torre, rot:a + Math.PI }; };
export const CASAS = [
  // fileira em volta do círculo, deixando livres as cinco saídas
  volta(48, 41, 7, 6, 2), volta(87.5, 42, 5.5, 5.5, 1), volta(102, 41.5, 8, 6, 2, -1), volta(118, 41.5, 7, 6, 1), volta(133, 42, 7.5, 6, 2, 1), volta(148, 42, 6.5, 5.5, 1),
  volta(163, 41.5, 7, 6, 2), volta(-163, 41.5, 7, 6, 1), volta(-148, 42, 7.5, 6, 2, -1), volta(-133, 42, 6.5, 5.5, 1), volta(-118, 41.5, 8, 6, 2, 1), volta(-102, 41.5, 6.5, 6, 2),
  volta(-87, 42, 5.5, 5.5, 1), volta(-40, 41, 7, 6, 2, 1),
  // a rua da frente, das escadas até o portão
  { x:-13.5, z:27, w:6, d:5.5, andares:2, torre:0, rot:Math.PI/2 }, { x:-25.5, z:13.5, w:7, d:6, andares:1, torre:0, rot:2.2 },
  { x:23.5, z:13, w:7.5, d:6, andares:2, torre:-1, rot:-2.15 },
];
export const TORRES = [[-24, -54], [24, -54]];
const FONTE = [0, 23.5];
const PINHOS = [[-7.5,17],[7.5,17],[-8.5,30],[8.5,31.5],[-20,-52],[20,-52],[-31,-42],[31,-42],[-41,-12],[41,-12],[-31,9],[30,6],[14,33],[-30,-30]];
const MOITAS = [[-8,14.8],[8,14.8],[-10,15.2],[10,15.2],[-5,30.5],[5,30.5],[-17,23],[18,21],[-33,-4],[33,-4],[-33,-24],[33,-26],[-12,-52],[12,-52],[0,-55]];
const POSTES = [[-5,17.5],[5,17.5],[-5,29],[5,29]];

let seed = 5; const rnd = () => (seed = (seed*16807) % 2147483647)/2147483647;
function telhado(){
  const S = 256, [c, x] = canvas(S), n = 8, p = S/n; x.fillStyle = '#3a1410'; x.fillRect(0, 0, S, S);
  for (let j = n; j >= -1; j--) for (let i = -1; i <= n; i++){
    const a = i*p + (j % 2 ? p/2 : 0), b = j*p, t = rnd()*30;
    const g = x.createLinearGradient(a, b, a, b + p*1.3); g.addColorStop(0, `rgb(${112+t},${42+t*.4},${30+t*.2})`); g.addColorStop(1, `rgb(${188+t},${82+t*.6},${50+t*.3})`);
    x.fillStyle = g; x.beginPath(); x.moveTo(a + 1, b); x.lineTo(a + p - 1, b); x.lineTo(a + p - 1, b + p*.75); x.quadraticCurveTo(a + p/2, b + p*1.4, a + 1, b + p*.75); x.fill();
  }
  return c;
}
function reboco(){
  const [c, x] = canvas(256); x.fillStyle = '#e6d5b4'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++){ x.fillStyle = rnd() < .5 ? 'rgba(255,255,255,.12)' : 'rgba(110,80,40,.08)'; x.beginPath(); x.arc(rnd()*256, rnd()*256, 1 + rnd()*7, 0, 7); x.fill(); }
  return c;
}
function janela(){
  const [c, x] = canvas(64, 96); x.fillStyle = '#3b2414'; x.fillRect(0, 0, 64, 96);
  const g = x.createLinearGradient(0, 0, 0, 96); g.addColorStop(0, '#ffe7a6'); g.addColorStop(1, '#e8913a'); x.fillStyle = g; x.fillRect(7, 7, 50, 82);
  x.fillStyle = '#3b2414'; x.fillRect(30, 0, 5, 96); x.fillRect(0, 36, 64, 5); x.fillRect(0, 64, 64, 4); return c;
}

export function buildVila(parent, obstacles, glows, glow){
  const lam = (map, o = {}) => new THREE.MeshLambertMaterial(Object.assign({ map }, map?.userData.relief ? { normalMap:map.userData.relief } : {}, o));
  seed = 5;
  const M = {
    pedra:lam(texture(blocos([156,146,140], '#4a4248', 6, 3), 3)), reboco:lam(texture(reboco(), 1)),
    telha:lam(texture(telhado(), 2.6), { side:THREE.DoubleSide }), viga:new THREE.MeshLambertMaterial({ color:0x4a2d1c }),
    janela:new THREE.MeshBasicMaterial({ map:texture(janela()), color:0xd9d0c4 }),
    pinho:new THREE.MeshLambertMaterial({ color:0x2f6b3c, flatShading:true }), folha:new THREE.MeshLambertMaterial({ color:0x4f9a3e, flatShading:true }),
    agua:new THREE.MeshPhongMaterial({ color:0x49b6e8, emissive:0x14506e, shininess:90, transparent:true, opacity:.88 }),
  };
  const listas = new Map(), Y = new THREE.Vector3(0, 1, 0);
  // coloca uma peça no referencial de uma construção (px,pz,rot)
  const por = (mat, geo, x, y, z, base) => {
    geo.translate(x, y, z); if (base){ geo.applyQuaternion(new THREE.Quaternion().setFromAxisAngle(Y, base.rot)); geo.translate(base.x, 0, base.z); }
    const g = geo.index ? geo.toNonIndexed() : geo; (listas.get(mat) || listas.set(mat, []).get(mat)).push(g);
  };
  // caixa com a textura no tamanho do mundo
  const caixa = (w, h, d, t = 3) => { const g = new THREE.BoxGeometry(w, h, d), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++){ const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i)); uv.setXY(i, (nx > .5 ? p.getZ(i) : p.getX(i))/t, (ny > .5 ? p.getZ(i) : p.getY(i))/t); } return g; };
  const esc = (g, sx, sy) => { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i)*sx, uv.getY(i)*sy); return g; };
  const cil = (r0, r1, h, s = 12) => esc(new THREE.CylinderGeometry(r0, r1, h, s), Math.max(1, Math.round(r1*2)), h/3);
  const cone = (r, h, s = 12) => esc(new THREE.ConeGeometry(r, h, s), Math.max(2, Math.round(r*2.4)), h/2.4);
  const vidro = (w, h) => new THREE.PlaneGeometry(w, h);

  for (const c of CASAS){
    const { w, d, andares, torre } = c, terreo = 3.1, H = terreo + (andares - 1)*2.9, sobe = andares > 1 ? .35 : 0, W = w + sobe*2, D = d + sobe*2;
    por('pedra', caixa(w + .3, .5, d + .3), 0, .25, 0, c);
    por('pedra', caixa(w, terreo, d), 0, terreo/2, 0, c);
    if (andares > 1){
      por('reboco', caixa(W, H - terreo, D), 0, (H + terreo)/2, 0, c);
      por('viga', caixa(W + .14, .24, D + .14), 0, terreo, 0, c);
      for (const s of [-1, 1]){
        for (const x of [-W/2, -W/6, W/6, W/2]) por('viga', caixa(.2, H - terreo, .12), x, (H + terreo)/2, s*(D/2 + .02), c);
        for (const x of [-W/3, W/3]){ const t = caixa(.14, 2.9, .1); t.rotateZ((x < 0 ? -1 : 1)*.55); por('viga', t, x, terreo + 1.4, s*(D/2 + .02), c); }
        for (const z of [-D/2, 0, D/2]) por('viga', caixa(.12, H - terreo, .2), s*(W/2 + .02), (H + terreo)/2, z, c);
      }
      for (const x of [-W/4 - .05, W/4 + .05]){ por('janela', vidro(1, 1.35), x*.0 + (x < 0 ? -W/3 : W/3)*.02 + x, terreo + 1.5, D/2 + .09, c); }
      por('janela', vidro(1, 1.35), 0, terreo + 1.5, D/2 + .09, c);
    }
    por('viga', caixa(W + .3, .3, D + .3), 0, H + .05, 0, c);
    // telhado de duas águas, bem inclinado, com a empena de reboco
    const alt = D*.62, meio = D/2 + .55, agua = Math.hypot(meio, alt), ang = Math.atan2(alt, meio);
    for (const s of [-1, 1]){ const t = caixa(W + .9, .2, agua + .15, 2.4); t.rotateX(s*ang); por('telha', t, 0, H + alt/2 + .12, s*meio/2, c); }
    por('viga', caixa(W + 1, .22, .28), 0, H + alt + .16, 0, c);
    const emp = new THREE.Shape(); emp.moveTo(-D/2, 0); emp.lineTo(D/2, 0); emp.lineTo(0, alt*(D/2)/meio); emp.closePath();
    for (const s of [-1, 1]){ const g = esc(new THREE.ExtrudeGeometry(emp, { depth:.18, bevelEnabled:false }), .33, .33); g.translate(0, 0, -.09); g.rotateY(Math.PI/2); por('reboco', g, s*(W/2 - .1), H + .1, 0, c);
      por('viga', caixa(.12, alt*.78, .16), s*(W/2 + .02), H + alt*.39, 0, c); const j = vidro(.6, .8); j.rotateY(s*Math.PI/2); por('janela', j, s*(W/2 + .11), H + alt*.3, D*.17, c); }
    por('pedra', caixa(.7, alt + 1, .7), w*.28, H + alt/2 + .5, -d*.18, c);
    // porta e janelas do térreo
    por('viga', caixa(1.5, 2.45, .16), 0, 1.22, d/2 + .02, c); por('pedra', caixa(1.9, .28, .4), 0, 2.56, d/2 + .08, c);
    for (const s of [-1, 1]){ por('janela', vidro(1, 1.2), s*w*.31, 1.75, d/2 + .03, c); por('viga', caixa(1.2, .16, .34), s*w*.31, 1.06, d/2 + .1, c);
      por('folha', new THREE.IcosahedronGeometry(.24, 0).scale(2.2, .9, .9), s*w*.31, 1.24, d/2 + .2, c);
      const l = vidro(.9, 1.1); l.rotateY(s*Math.PI/2); por('janela', l, s*(w/2 + .02), 1.75, 0, c); }
    if (torre){
      const x = torre*(w/2 + .1), z = d/2 - .5, a = H + 1.6;
      por('pedra', cil(1.45, 1.6, a), x, a/2, z, c); por('viga', cil(1.65, 1.55, .25), x, a, z, c);
      por('telha', cone(1.95, 3.6), x, a + 1.9, z, c); por('viga', cil(.05, .05, 1.1, 5), x, a + 4.2, z, c);
      for (const y of [1.9, a - 1.3]) por('janela', vidro(.6, .95), x, y, z + 1.57, c);
    }
    const lado = [Math.cos(c.rot), -Math.sin(c.rot)], k = Math.max(0, w - d)/2 + .25;
    // a casa inteira é sólida e dá para escalar até o telhado
    obstacles.push({ x:c.x, z:c.z, rot:c.rot, r:Math.min(W, D)/2, box:[W/2 + .05, D/2 + .05], h:(u, v) => H + .2 + alt*Math.max(0, 1 - Math.abs(v)/meio) });
    if (torre) obstacles.push({ x:c.x + lado[0]*torre*(w/2) + Math.sin(c.rot)*(d/2 - .5), z:c.z + lado[1]*torre*(w/2) + Math.cos(c.rot)*(d/2 - .5), r:1.65 });
  }
  // duas torres altas ao fundo
  for (const [x, z] of TORRES){
    por('pedra', cil(2.6, 3.1, 17), x, 8.5, z); por('viga', cil(3, 2.7, .5), x, 17, z); por('pedra', cil(2.4, 2.4, 2), x, 18.2, z);
    por('telha', cone(3.4, 7), x, 22.7, z); por('viga', cil(.08, .08, 2, 5), x, 27, z);
    for (const y of [5, 10, 14.5]) por('janela', vidro(.8, 1.5), x, y, z + 3.06 - y*.028);
    obstacles.push({ x, z, r:3.2 });
  }
  // fonte na rua da frente
  { const [x, z] = FONTE, torno = p => esc(new THREE.LatheGeometry(p.map(v => new THREE.Vector2(...v)), 24), 6, 1);
    por('pedra', torno([[2.6,0],[2.6,.75],[2.25,.82],[2.15,.3],[0,.3]]), x, 0, z);
    por('pedra', torno([[.55,.3],[.3,1.4],[.45,1.9],[1.2,2.15],[1.2,2.35],[.95,2.3],[.2,2.2],[.18,2.9],[.34,3.15],[0,3.45]]), x, 0, z);
    por('agua', new THREE.CircleGeometry(2.2, 28).rotateX(-Math.PI/2), x, .62, z); por('agua', new THREE.CircleGeometry(1, 20).rotateX(-Math.PI/2), x, 2.3, z);
    por('agua', new THREE.CylinderGeometry(1.15, 1.28, 1.6, 20, 1, true), x, 1.45, z);
    obstacles.push({ x, z, r:2.65, top:.8 }, { x, z, r:.65 }); }
  // pinheiros em canteiros e moitas
  for (const [x, z] of PINHOS){ const k = .85 + rnd()*.35;
    por('pedra', cil(1.05, 1.15, .45, 10), x, .22, z); por('viga', cil(.2, .28, 1.4, 6), x, 1.1, z);
    for (let i = 0; i < 4; i++) por('pinho', new THREE.ConeGeometry((1.5 - i*.3)*k, 1.6*k, 8), x, 1.9 + i*.85*k, z);
    obstacles.push({ x, z, r:1.1, top:.45 }, { x, z, r:.35 }); }
  for (const [x, z] of MOITAS) obstacles.push({ x, z, r:1, top:.85 });
  for (const [x, z] of MOITAS) for (let i = 0; i < 3; i++) por('folha', new THREE.IcosahedronGeometry(.55 + rnd()*.3, 0).scale(1, .8, 1), x + (i - 1)*.65, .4, z + (rnd() - .5)*.5);
  // postes da rua da frente
  for (const [x, z] of POSTES){ por('viga', cil(.08, .13, 2.7, 7), x, 1.35, z); por('janela', new THREE.BoxGeometry(.4, .48, .4), x, 2.9, z); por('telha', cone(.42, .35, 4), x, 3.32, z);
    const g = glow(0xffc766, 3.5); g.position.set(x, 2.9, z); parent.add(g); glows.push(g); obstacles.push({ x, z, r:.3 }); }

  const vila = new THREE.Group(); vila.name = 'vila'; parent.add(vila);
  for (const [mat, list] of listas){ const m = new THREE.Mesh(mergeGeometries(list), M[mat]); m.castShadow = !['janela','agua'].includes(mat); m.receiveShadow = true; vila.add(m); list.forEach(g => g.dispose()); }
  return vila;
}
