// Cidadela do centro: terraço alto com escadarias, castelo no fundo e o ovo preto no meio.
// Tudo que é do mesmo material vira uma malha só, para pesar pouco.
import { fire } from './fogo.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const CIT = { x:15, z0:-48, z1:2, h:6, run:12, frente:7, lado0:-14, lado1:-6 };
export const OVO = { x:0, z:-13 };
// salão do castelo (parte de dentro)
export const SALA = { x:13.9, fundo:-46, frente:-22.8, porta:2.3 };
export const noSalao = (x, z) => Math.abs(x) < SALA.x && z > SALA.fundo && z < -22;

// as lojas: onde o jogador para (x,z), onde fica o vendedor e o texto do passeio
const L = (id, nome, lado, zc, cor, label, texto, dono) => Object.assign({ id, nome, lado, zc, cor, label, texto, x:lado*7.8, z:zc, lx:lado*(dono ? 11.3 : 9.6), lz:zc, top:dono ? 2.8 : 2.3, loja:true }, dono);
export const LOJAS = [
  L('mercado', 'Mercado', -1, -27.5, 0x2e8b57, 'Abrir mercado', 'Compre armas, armaduras, relíquias e poções. Maiores de 18 também vendem itens aqui.', { dono:'Mercadora Lia', kind:'mage', color:4 }),
  L('forja', 'Forja', -1, -34, 0xb4532a, 'Abrir a forja', 'Escolha um item e toque em Forjar para deixar ele mais forte.', { dono:'Ferreiro Dário', kind:'barbarian', color:5 }),
  L('roupa', 'Alfaiataria', -1, -40.5, 0x8b3fc7, 'Trocar visual', 'Troque o visual do seu boneco: cores, capuz, máscara, barba e cabelo.', { dono:'Alfaiate Nico', kind:'barbarian', color:3 }),
  L('bau', 'Cofre', 1, -27.5, 0xc9972b, 'Abrir o baú', 'O que você guarda no baú não se perde, mesmo morrendo fora da cidade.', { dono:'Guarda Bento', kind:'knight', color:2 }),
  L('missoes', 'Missões', 1, -34, 0x2f6fb0, 'Ver missões', 'O mural tem as missões com recompensa. Aceite só as que quiser fazer.'),
  L('criadouro', 'Criadouro', 1, -40.5, 0xc2487a, 'Ver meu pet', 'Aqui você cuida do seu pet: nível, atributos e itens dele.'),
];
// paredes e balcões: retângulos [x0, x1, z0, z1]
const PAREDES = [
  [-14.7, -SALA.porta, -22.8, -22], [SALA.porta, 14.7, -22.8, -22], [-14.7, -SALA.x, -46.8, -22.8], [SALA.x, 14.7, -46.8, -22.8], [-14.7, 14.7, -46.8, -46], [-3.6, 3.6, -46, -43.6],
  ...LOJAS.map(l => l.lado < 0 ? [-SALA.x, -9.1, l.zc - 2.55, l.zc + 2.55] : [9.1, SALA.x, l.zc - 2.55, l.zc + 2.55]),
];
export const solido = (x, z, r = .42) => z < -21 && PAREDES.some(([a, b, c, d]) => x > a - r && x < b + r && z > c - r && z < d + r);

// até onde a câmera pode ir (0 a 1 do caminho entre o que ela olha e onde queria ficar) sem atravessar o salão
export function camLimite(lx, ly, lz, cx, cy, cz){
  const H = CIT.h, livre = (x, y) => Math.abs(x) < 2 && y < H + 5;
  let t = 1;
  if (noSalao(lx, lz)){
    for (const [a, b, lim] of [[lx, cx, SALA.x - .4], [lx, cx, -(SALA.x - .4)], [lz, cz, SALA.fundo + .4]]) if ((b - lim)*Math.sign(lim) > 0 && b !== a) t = Math.min(t, Math.max(0, (lim - a)/(b - a)));
    if (cz > -22.9 && cz !== lz){ const k = (-22.9 - lz)/(cz - lz); if (k > 0 && !livre(lx + (cx - lx)*k, ly + (cy - ly)*k)) t = Math.min(t, k); }
    if (cy > H + 9.6 && cy !== ly) t = Math.min(t, (H + 9.6 - ly)/(cy - ly));
  } else if (lz > -22 && cz < -21.7 && cz !== lz){
    const k = (-21.7 - lz)/(cz - lz), x = lx + (cx - lx)*k, y = ly + (cy - ly)*k; if (k > 0 && Math.abs(x) < 15 && y < H + 12 && !livre(x, y)) t = k;
  }
  return Math.max(.2, t);
}

// altura do piso da cidadela acima do terreno (0 fora dela). A escada é uma rampa lisa para os pés.
export function floorH(x, z){
  const ax = Math.abs(x);
  if (ax <= CIT.x && z >= CIT.z0 && z <= CIT.z1) return CIT.h;
  if (ax <= CIT.frente && z > CIT.z1 && z < CIT.z1 + CIT.run) return CIT.h*(CIT.z1 + CIT.run - z)/CIT.run;
  if (z >= CIT.lado0 && z <= CIT.lado1 && ax > CIT.x && ax < CIT.x + CIT.run) return CIT.h*(CIT.x + CIT.run - ax)/CIT.run;
  return 0;
}
export const naCidadela = (x, z, m = 1) => floorH(x, z) > 0 || Math.abs(x) < CIT.x + m && z > CIT.z0 - m && z < CIT.z1 + m;

// relevo tirado do próprio desenho: claro = alto
export function reliefFrom(canvas, strength = 2){
  const W = canvas.width, H = canvas.height, src = canvas.getContext('2d').getImageData(0, 0, W, H).data;
  const out = document.createElement('canvas'); out.width = W; out.height = H; const x = out.getContext('2d'), img = x.createImageData(W, H);
  const h = (i, j) => { const p = (((j + H) % H)*W + ((i + W) % W))*4; return (src[p] + src[p+1] + src[p+2])/765; };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++){
    const dx = (h(i-2, j) - h(i+2, j))*strength, dy = (h(i, j+2) - h(i, j-2))*strength, l = Math.hypot(dx, dy, 1), p = (j*W + i)*4;
    img.data[p] = (dx/l*.5 + .5)*255; img.data[p+1] = (dy/l*.5 + .5)*255; img.data[p+2] = (1/l*.5 + .5)*255; img.data[p+3] = 255;
  }
  x.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(out); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}

let seed = 77; const rnd = () => (seed = (seed*16807) % 2147483647)/2147483647;
export function canvas(W, H = W){ const c = document.createElement('canvas'); c.width = W; c.height = H; return [c, c.getContext('2d')]; }
export function texture(c, relief){
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (relief) t.userData.relief = reliefFrom(c, relief); return t;
}
// blocos de pedra em fiadas, cada um com seu tom, borda gasta e manchas
export function blocos(base, junta, linhas, porLinha){
  const S = 512, [c, x] = canvas(S), hl = S/linhas; x.fillStyle = junta; x.fillRect(0, 0, S, S);
  for (let j = 0; j < linhas; j++){
    const larg = []; let soma = 0; for (let i = 0; i < porLinha; i++){ const w = .7 + rnd()*.6; larg.push(w); soma += w; }
    let px = rnd()*S;
    for (const w of larg){
      const bw = w/soma*S, tom = (rnd() - .5)*26, cor = base.map(v => Math.round(v + tom + (rnd() - .5)*8));
      for (const ox of [-S, 0]){
        const a = px + ox + 3, b = j*hl + 3, cw = bw - 6, ch = hl - 6;
        const g = x.createLinearGradient(a, b, a, b + ch); g.addColorStop(0, `rgb(${cor.map(v => v + 20)})`); g.addColorStop(.2, `rgb(${cor})`); g.addColorStop(1, `rgb(${cor.map(v => v - 24)})`);
        x.fillStyle = g; x.beginPath(); x.roundRect(a, b, cw, ch, 7 + rnd()*7); x.fill();
        for (let k = 0; k < 26; k++){ x.fillStyle = rnd() < .5 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.11)'; x.beginPath(); x.ellipse(a + rnd()*cw, b + 4 + rnd()*(ch - 8), 2 + rnd()*9, 1 + rnd()*5, rnd()*3, 0, 7); x.fill(); }
      }
      px = (px + bw) % S;
    }
  }
  return c;
}
function telhas(){
  const S = 256, [c, x] = canvas(S), n = 8, p = S/n; x.fillStyle = '#1c1230'; x.fillRect(0, 0, S, S);
  for (let j = n; j >= -1; j--) for (let i = -1; i <= n; i++){
    const a = i*p + (j % 2 ? p/2 : 0), b = j*p, t = rnd()*24;
    const g = x.createLinearGradient(a, b, a, b + p*1.3); g.addColorStop(0, `rgb(${48+t},${28+t*.6},${86+t})`); g.addColorStop(1, `rgb(${104+t},${70+t},${168+t})`);
    x.fillStyle = g; x.beginPath(); x.moveTo(a + 1, b); x.lineTo(a + p - 1, b); x.lineTo(a + p - 1, b + p*.75); x.quadraticCurveTo(a + p/2, b + p*1.4, a + 1, b + p*.75); x.fill();
  }
  return c;
}
function madeira(){
  const [c, x] = canvas(256); for (let i = 0; i < 6; i++){ const t = rnd()*18; x.fillStyle = `rgb(${92+t},${58+t*.7},${36+t*.4})`; x.fillRect(i*256/6, 0, 256/6 - 3, 256);
    for (let k = 0; k < 14; k++){ x.fillStyle = 'rgba(0,0,0,.16)'; x.fillRect(i*256/6 + rnd()*36, rnd()*256, 1.5, 20 + rnd()*70); } }
  x.fillStyle = '#2b2730'; for (const y of [40, 200]){ x.fillRect(0, y, 256, 16); x.fillStyle = '#6a6474'; for (let i = 10; i < 256; i += 36) x.fillRect(i, y + 5, 6, 6); x.fillStyle = '#2b2730'; }
  return c;
}
// vitral aceso em arco gótico
function vitral(){
  const [c, x] = canvas(128, 256);
  const arco = (m) => { x.beginPath(); x.moveTo(m, 256 - m); x.lineTo(m, 96); x.quadraticCurveTo(m, 28, 64, m); x.quadraticCurveTo(128 - m, 28, 128 - m, 96); x.lineTo(128 - m, 256 - m); x.closePath(); };
  arco(1); x.fillStyle = '#2a2238'; x.fill();
  arco(11); const g = x.createRadialGradient(64, 120, 6, 64, 140, 150); g.addColorStop(0, '#fff1c4'); g.addColorStop(.45, '#ffb65c'); g.addColorStop(1, '#8a45c9'); x.fillStyle = g; x.fill();
  x.save(); arco(11); x.clip(); x.strokeStyle = '#2a2238'; x.lineWidth = 5; for (let i = -256; i < 256; i += 34){ x.beginPath(); x.moveTo(0, i); x.lineTo(128, i + 180); x.stroke(); x.beginPath(); x.moveTo(128, i); x.lineTo(0, i + 180); x.stroke(); }
  x.fillStyle = '#2a2238'; x.fillRect(60, 0, 8, 256); x.restore(); return c;
}
function rosacea(){
  const [c, x] = canvas(256); x.translate(128, 128);
  x.fillStyle = '#2a2238'; x.beginPath(); x.arc(0, 0, 127, 0, 7); x.fill();
  const g = x.createRadialGradient(0, 0, 4, 0, 0, 112); g.addColorStop(0, '#fff4d0'); g.addColorStop(.5, '#ffb04f'); g.addColorStop(1, '#9148d6'); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 112, 0, 7); x.fill();
  x.strokeStyle = '#2a2238'; x.lineWidth = 7; for (let i = 0; i < 12; i++){ x.rotate(Math.PI/6); x.beginPath(); x.moveTo(0, 0); x.lineTo(0, 112); x.stroke(); x.beginPath(); x.arc(0, 82, 20, 0, 7); x.stroke(); }
  x.beginPath(); x.arc(0, 0, 40, 0, 7); x.stroke(); return c;
}
// estandarte com o ovo rachado da logo
function estandarte(){
  const [c, x] = canvas(128, 320);
  const corte = () => { x.beginPath(); x.moveTo(0, 0); x.lineTo(128, 0); x.lineTo(128, 318); x.lineTo(64, 262); x.lineTo(0, 318); x.closePath(); };
  corte(); const g = x.createLinearGradient(0, 0, 0, 320); g.addColorStop(0, '#5a22a8'); g.addColorStop(1, '#2c0f5c'); x.fillStyle = g; x.fill();
  corte(); x.strokeStyle = '#d9b45c'; x.lineWidth = 10; x.stroke();
  x.fillStyle = '#0b0714'; x.beginPath(); x.moveTo(64, 70); x.bezierCurveTo(100, 70, 112, 140, 104, 168); x.bezierCurveTo(94, 210, 34, 210, 24, 168); x.bezierCurveTo(16, 140, 28, 70, 64, 70); x.fill();
  x.strokeStyle = '#e9c9ff'; x.lineWidth = 3; x.shadowColor = '#b44dff'; x.shadowBlur = 14; x.stroke();
  x.beginPath(); x.moveTo(78, 74); x.lineTo(66, 108); x.lineTo(80, 128); x.lineTo(56, 156); x.lineTo(64, 176); x.moveTo(66, 108); x.lineTo(48, 118); x.moveTo(80, 128); x.lineTo(96, 140); x.stroke();
  return c;
}
// rachaduras roxas do ovo: ramos que se partem
function rachaduras(){
  const [c, x] = canvas(1024, 512); x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 512); x.lineCap = x.lineJoin = 'round';
  const ramo = (px, py, ang, len, w) => {
    const pts = [[px, py]]; for (let i = 0; i < len; i++){ ang += (rnd() - .5)*1.3; px += Math.cos(ang)*17; py += Math.sin(ang)*17; pts.push([px, py]); if (w > 2.4 && rnd() < .28) ramo(px, py, ang + (rnd() < .5 ? -1 : 1), len*.5 | 0, w*.55); }
    for (const [lw, cor, b] of [[w*2.6, 'rgba(120,20,210,.55)', 18], [w, '#c46bff', 8], [w*.38, '#fbeaff', 0]]){ x.lineWidth = lw; x.strokeStyle = cor; x.shadowColor = '#9b30ff'; x.shadowBlur = b; x.beginPath(); pts.forEach(([a, b2], i) => i ? x.lineTo(a, b2) : x.moveTo(a, b2)); x.stroke(); }
  };
  // a rachadura grande fica na frente (u = .25 da esfera aponta para +z)
  ramo(300, 40, 1.9, 13, 7); ramo(250, 230, .4, 8, 5); ramo(250, 200, 2.9, 6, 4);
  for (const [px, py, a] of [[640, 470, -1.7], [820, 90, 2.3], [980, 340, -2.6], [80, 440, -.9]]) ramo(px, py, a, 8, 4);
  return c;
}
function brilho(cor){
  const [c, x] = canvas(128), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, cor); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function buildCitadel(parent, obstacles, glows){
  const root = new THREE.Group(), deco = new THREE.Group(); root.name = 'cidadela'; parent.add(root); root.add(deco);
  seed = 77;
  const stone = texture(blocos([138,132,150], '#3b354a', 6, 3), 3.2), piso = texture(blocos([168,160,166], '#56505f', 5, 4), 2.2),
    claro = texture(blocos([188,178,180], '#6c6472', 4, 2), 2.4), roof = texture(telhas(), 2.6), wood = texture(madeira(), 2);
  const lam = (map, o = {}) => new THREE.MeshLambertMaterial(Object.assign({ map, emissive:0x0d0a16 }, map?.userData.relief ? { normalMap:map.userData.relief } : {}, o));
  const M = {
    pedra:lam(stone), piso:lam(piso), claro:lam(claro), telha:lam(roof, { side:THREE.DoubleSide }), madeira:lam(wood),
    escuro:new THREE.MeshLambertMaterial({ color:0x2a2436 }), vao:new THREE.MeshBasicMaterial({ color:0x12091f }),
    ouro:new THREE.MeshPhongMaterial({ color:0xc9a24e, specular:0xfff0b0, shininess:60 }),
    vitral:new THREE.MeshBasicMaterial({ map:texture(vitral()), transparent:true, alphaTest:.5 }),
    rosa:new THREE.MeshBasicMaterial({ map:texture(rosacea()), transparent:true, alphaTest:.5 }),
    pano:new THREE.MeshLambertMaterial({ map:texture(estandarte()), alphaTest:.5, side:THREE.DoubleSide, emissive:0x24104a }),
    fogo:new THREE.MeshBasicMaterial({ color:0xd58cff }),
  };
  const lists = new Map();
  const add = (mat, geo, x = 0, y = 0, z = 0, target = root) => {
    geo.translate(x, y, z); const g = geo.index ? geo.toNonIndexed() : geo, key = target.uuid + mat;
    if (!lists.has(key)) lists.set(key, { target, mat, list:[] }); lists.get(key).list.push(g);
  };
  // textura no tamanho do mundo: um ladrilho a cada `t` metros, em qualquer caixa
  const box = (w, h, d, t = 3.2) => {
    const g = new THREE.BoxGeometry(w, h, d), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++){ const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i)); uv.setXY(i, (nx > .5 ? p.getZ(i) : p.getX(i))/t, (ny > .5 ? p.getZ(i) : p.getY(i))/t); }
    return g;
  };
  const uvx = (g, sx, sy) => { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i)*sx, uv.getY(i)*sy); return g; };
  const cyl = (r0, r1, h, s = 14) => uvx(new THREE.CylinderGeometry(r0, r1, h, s), Math.max(1, Math.round(r1*6.28/3.2)), h/3.2);
  const H = CIT.h, X = CIT.x, Z0 = CIT.z0, Z1 = CIT.z1, W = CIT.frente, RUN = CIT.run, mz = (Z0 + Z1)/2, D = Z1 - Z0;

  // ---------- terraço ----------
  add('pedra', box(X*2, H - .12, D), 0, (H - .12)/2 - .12, mz);
  add('piso', box(X*2, .12, D), 0, H - .06, mz);
  add('claro', box(X*2 + .5, .28, D + .5, 2), 0, H - .34, mz);        // cornija
  add('claro', box(X*2 + .7, .5, D + .7, 2), 0, .2, mz);              // rodapé
  // contrafortes e muretas com ameias
  const merlao = (x, z) => add('pedra', box(.62, .42, .62, 1.6), x, H + 1.16, z);
  const mureta = (x, z, w, d) => { add('pedra', box(w, .95, d), x, H + .47, z); const n = Math.floor(Math.max(w, d)/1.35); for (let i = 0; i <= n; i++){ const k = n ? i/n - .5 : 0; merlao(x + (w > d ? k*(w - .62) : 0), z + (d > w ? k*(d - .62) : 0)); } };
  const vao = X - W - .9;
  for (const s of [-1, 1]){
    mureta(s*(W + .9 + vao/2), Z1 - .3, vao, .55);                                                   // frente
    mureta(s*(X - .3), (CIT.lado1 + Z1)/2, .55, Z1 - CIT.lado1);                                      // lado, antes da escada
    mureta(s*(X - .3), (-22 + CIT.lado0)/2, .55, CIT.lado0 + 22);                                     // lado, até o castelo
    for (const z of [-18, -27, -36, -45]) add('pedra', box(.9, H*.85, 1.2), s*(X + .35), H*.42, z);
    for (const x of [9.6, 13]){ add('pedra', box(1.2, H*.85, .9), s*x, H*.42, Z1 + .35); }
    add('claro', box(1.5, .3, 1.2, 2), s*9.6, H*.87, Z1 + .35); add('claro', box(1.5, .3, 1.2, 2), s*13, H*.87, Z1 + .35);
  }

  // ---------- escadarias ----------
  const N = 24;
  const escada = (largura, gira, ox, oz) => {
    const put = (mat, g, x, y, z) => { g.translate(x, y, z); g.rotateY(gira); add(mat, g, ox, 0, oz); };
    const run = RUN/N, rise = H/N;
    for (let i = 0; i < N; i++){ const top = H - rise*(i + .5) + .02;
      put('claro', box(largura, .12, run + .08, 2), 0, top - .06, run*(i + .5));
      put('pedra', box(largura, top - .12, run), 0, (top - .12)/2, run*(i + .5)); }
    for (const s of [-1, 1]){
      const x = s*(largura/2 + .45);
      // corrimão inclinado de pedra
      const lado = new THREE.Shape(); lado.moveTo(0, -.2); lado.lineTo(RUN, -.2); lado.lineTo(RUN, .85); lado.lineTo(0, H + .85);
      const g = new THREE.ExtrudeGeometry(lado, { depth:.75, bevelEnabled:false }); uvx(g, .31, .31); g.rotateY(-Math.PI/2);
      put('pedra', g, x + .37, 0, 0);
      const capa = box(1, .22, Math.hypot(RUN, H) + .3, 2); capa.rotateX(Math.atan2(H, RUN)); put('claro', capa, x, H/2 + .92, RUN/2);
      for (const [z, y] of [[.15, H], [RUN/2, H/2], [RUN - .15, 0]]){
        put('pedra', box(1.15, 2, 1.15, 2), x, y + .7, z); put('claro', box(1.4, .22, 1.4, 2), x, y + 1.8, z);
      }
    }
  };
  escada(W*2, 0, 0, Z1);
  escada(CIT.lado1 - CIT.lado0 - .2, Math.PI/2, X, (CIT.lado0 + CIT.lado1)/2);
  escada(CIT.lado1 - CIT.lado0 - .2, -Math.PI/2, -X, (CIT.lado0 + CIT.lado1)/2);

  // ---------- braseiros com fogo roxo ----------
  const fogoTex = brilho('rgba(214,140,255,.95)');
  const braseiro = (x, y, z, s = 1) => {
    add('escuro', cyl(.34*s, .18*s, .36*s, 8), x, y + .18*s, z, deco); add('fogo', new THREE.IcosahedronGeometry(.2*s, 0).scale(1, 1.6, 1), x, y + .55*s, z, deco);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map:fogoTex, blending:THREE.AdditiveBlending, depthWrite:false, transparent:true, opacity:.6 })); sp.scale.setScalar(2.4*s); sp.position.set(x, y + .65*s, z); deco.add(sp); glows.push(sp);
    fire(deco, x, y + .5*s, z, .75*s, 1.15*s, 0xf2b8ff, 0x6a18c8);
  };
  for (const s of [-1, 1]){
    braseiro(s*(W + .45), H + 1.9, Z1 + .15); braseiro(s*(W + .45), H/2 + 1.9, Z1 + RUN/2); braseiro(s*(W + .45), 1.9, Z1 + RUN - .15, 1.25);
    for (const z of [CIT.lado0 + .1, CIT.lado1 - .1]) braseiro(s*(X + RUN - .15), 1.9, z);
  }

  // ---------- castelo: paredes, telhado e porta aberta ----------
  const plano = (w, h) => new THREE.PlaneGeometry(w, h);
  const P0 = SALA.porta, fz = -46.4, comp = -22 - fz, mz2 = (-22 + fz)/2;
  const arco = (w, h) => { const sh = new THREE.Shape(); sh.moveTo(-w/2, 0); sh.lineTo(w/2, 0); sh.lineTo(w/2, h*.62); sh.quadraticCurveTo(w/2, h*.9, 0, h); sh.quadraticCurveTo(-w/2, h*.9, -w/2, h*.62); sh.closePath(); return sh; };
  // parede da frente com o vão em arco, de verdade
  const fr = new THREE.Shape(); fr.moveTo(-14.7, 0); fr.lineTo(-P0, 0); fr.lineTo(-P0, 3.9); fr.quadraticCurveTo(-P0, 5.6, 0, 6.3); fr.quadraticCurveTo(P0, 5.6, P0, 3.9); fr.lineTo(P0, 0); fr.lineTo(14.7, 0); fr.lineTo(14.7, 11); fr.lineTo(-14.7, 11); fr.closePath();
  add('pedra', uvx(new THREE.ExtrudeGeometry(fr, { depth:.8, bevelEnabled:false }), .31, .31), 0, H, -22.8);
  for (const s of [-1, 1]) add('pedra', box(.8, 11, comp - .8), s*14.3, H + 5.5, mz2 - .4);
  add('pedra', box(29.4, 11, .8), 0, H + 5.5, fz);
  add('claro', box(29.9, .45, .6, 2), 0, H + 11.1, -22.3); add('claro', box(29.9, .45, .6, 2), 0, H + 11.1, fz);
  const tri = new THREE.Shape(); tri.moveTo(-14.7, 0); tri.lineTo(14.7, 0); tri.lineTo(0, 8); tri.closePath();
  for (const z of [-22.8, fz - .4]) add('pedra', uvx(new THREE.ExtrudeGeometry(tri, { depth:.8, bevelEnabled:false }), .31, .31), 0, H + 11, z);
  for (const s of [-1, 1]){
    const agua = box(Math.hypot(14.7, 8) + .9, .35, comp + .8, 3); agua.rotateZ(-s*Math.atan2(8, 14.7)); add('telha', agua, s*7.45, H + 15.2, mz2);
    const beira = box(Math.hypot(14.7, 8) + .9, .4, .5, 2); beira.rotateZ(-s*Math.atan2(8, 14.7)); add('claro', beira, s*7.45, H + 15.15, -21.8);
  }
  add('ouro', new THREE.OctahedronGeometry(.55).scale(.7, 1.6, .7), 0, H + 19.9, -21.8);
  const moldura = arco(5.9, 7.1); moldura.holes.push(arco(4.55, 6.25));
  add('claro', uvx(new THREE.ExtrudeGeometry(moldura, { depth:.6, bevelEnabled:false }), .5, .5), 0, H, -22.05);
  for (const s of [-1, 1]){ const folha = box(2.2, 4.4, .18, 2.2); folha.translate(1.1*s, 2.2, 0); folha.rotateY(-s*1.2); add('madeira', folha, s*2.6, H, -21.45); }
  for (const x of [-12, -5.9, 5.9, 12]){ add('claro', box(.75, 11, .7, 2), x, H + 5.5, -21.8); add('telha', new THREE.ConeGeometry(.55, 1.6, 4), x, H + 12.2, -21.8); }
  add('rosa', plano(4.2, 4.2), 0, H + 13.8, -21.94); add('claro', new THREE.TorusGeometry(2.15, .2, 8, 40), 0, H + 13.8, -21.9);
  for (const s of [-1, 1]){
    add('vitral', plano(1.5, 3.4), s*9, H + 3.4, -21.94); add('vitral', plano(1.1, 2.4), s*9, H + 8.4, -21.94);
    add('pano', plano(1.7, 4.4), s*4.3, H + 7.6, -21.35, deco);
  }
  // ---------- torres ----------
  const torre = (x, z, r, y0, alt, janelas) => {
    add('pedra', cyl(r, r*1.1, alt), x, y0 + alt/2, z);
    add('claro', cyl(r*1.18, r*1.08, .55), x, y0 + alt, z); add('claro', cyl(r*1.14, r*1.14, .3), x, y0 + alt*.55, z);
    add('pedra', cyl(r*.92, r*.92, 1.4), x, y0 + alt + .9, z);
    add('telha', uvx(new THREE.ConeGeometry(r*1.3, r*2.3, 14), 6, r*1.3), x, y0 + alt + 1.6 + r*1.15, z);
    add('ouro', new THREE.SphereGeometry(r*.11, 8, 8), x, y0 + alt + 1.6 + r*2.3, z); add('escuro', cyl(.05, .05, 1.8, 6), x, y0 + alt + 2.5 + r*2.3, z);
    add('pano', plano(.7, 1.1).rotateZ(Math.PI/2), x + .55, y0 + alt + 3.1 + r*2.3, z, deco);
    for (const [y, w, h] of janelas) add('vitral', plano(w, h), x, y0 + y, z + r*1.06 + .04);
  };
  for (const s of [-1, 1]){
    torre(s*15.1, -22.4, 2.2, H - .1, 13.5, [[3.2, .8, 2], [9.6, .8, 2]]);
    torre(s*15.1, -46.4, 2.2, H - .1, 15, []);
    torre(s*(X - .2), Z1 - .2, 1.55, 0, H + 3.2, [[H + 1.6, .55, 1.25], [2.8, .55, 1.25]]);       // guaritas da frente
    add('pano', plano(1.6, 4), s*11.3, 3.4, Z1 + .42, deco);
    add('pano', plano(1.5, 3.8), s*15.1, H + 7, -19.9, deco);
  }
  torre(0, -46, 2.6, H + 11, 11, [[8, .8, 1.8]]);

  salao({ H, add, box, cyl, uvx, M, deco, root, lists, glows, obstacles, plano });

  // ---------- altar e o ovo preto ----------
  const { x:ex, z:ez } = OVO;
  const lathe = (pts, s = 28) => uvx(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), s), 5, 1);
  add('claro', lathe([[2.5,0],[2.5,.3],[2.1,.34],[2.1,.6],[1.7,.64],[1.7,.9],[0,.9]]), ex, H, ez);
  add('pedra', lathe([[1,.9],[.75,1.2],[.6,1.5],[.95,1.85],[.8,2],[0,2]]), ex, H, ez);
  add('ouro', new THREE.TorusGeometry(1.72, .05, 6, 48).rotateX(Math.PI/2), ex, H + .92, ez);
  for (let i = 0; i < 6; i++){ const a = i/6*6.283 + .52; add('escuro', new THREE.ConeGeometry(.2, 1.25, 5), ex + Math.cos(a)*1.45, H + 1.5, ez + Math.sin(a)*1.45); add('fogo', new THREE.OctahedronGeometry(.11).scale(1, 1.8, 1), ex + Math.cos(a)*1.45, H + 2.3, ez + Math.sin(a)*1.45); }

  const ovo = new THREE.Group(); ovo.position.set(ex, H + 3.45, ez); root.add(ovo);
  const geo = new THREE.SphereGeometry(1, 48, 40), P = geo.attributes.position;
  for (let i = 0; i < P.count; i++){ const y = P.getY(i), k = 1 - .2*Math.max(0, y) - .05*Math.max(0, y)**3; P.setXYZ(i, P.getX(i)*k, y*1.34, P.getZ(i)*k); }
  geo.computeVertexNormals();
  const casca = new THREE.MeshPhongMaterial({ color:0x0a0712, specular:0xd9c8ff, shininess:110, emissive:0xffffff, emissiveMap:texture(rachaduras()) });
  // borda roxa acesa, como na logo
  casca.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>
    float borda = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 2.6);
    gl_FragColor.rgb += vec3(.62, .22, 1.0)*borda*1.25;`); };
  const corpo = new THREE.Mesh(geo, casca); ovo.add(corpo);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map:brilho('rgba(150,60,255,.75)'), blending:THREE.AdditiveBlending, depthWrite:false, transparent:true, opacity:.55 })); halo.scale.set(5.4, 6, 1); ovo.add(halo);
  const luz = new THREE.MeshBasicMaterial({ color:0xc56bff, transparent:true, opacity:.9, blending:THREE.AdditiveBlending, depthWrite:false });
  const aneis = [[1.75, .028, 1.32, .25], [2.05, .014, 1.55, -.35]].map(([r, t, rx, rz]) => { const a = new THREE.Mesh(new THREE.TorusGeometry(r, t, 8, 90), luz); a.rotation.set(rx, 0, rz); ovo.add(a); return a; });
  const n = 90, pos = new Float32Array(n*3), seeds = [...Array(n)].map(() => [rnd()*6.283, 1.2 + rnd()*1.7, rnd(), .15 + rnd()*.35]);
  const poeira = new THREE.BufferGeometry(); poeira.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pontos = new THREE.Points(poeira, new THREE.PointsMaterial({ map:brilho('rgba(235,200,255,1)'), size:.24, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending }));
  pontos.position.set(ex, H + 1.2, ez); pontos.frustumCulled = false; deco.add(pontos);

  // ---------- colisão ----------
  for (const x of [-12, -5.9, 5.9, 12]) obstacles.push({ x, z:-21.8, r:.45 });
  // pilares e corrimãos das três escadarias
  for (const s of [-1, 1]) for (let k = 0; k <= RUN; k += .7){
    obstacles.push({ x:s*(W + .55), z:Z1 + k, r:.45, nocam:true });
    for (const z of [CIT.lado0 - .35, CIT.lado1 + .35]) obstacles.push({ x:s*(X + k), z, r:.45, nocam:true });
  }
  obstacles.push({ x:ex, z:ez, r:2.45 });
  for (const s of [-1, 1]) obstacles.push({ x:s*15.1, z:-22.4, r:2.35, nocam:true }, { x:s*(X - .2), z:Z1 - .2, r:1.65 });

  for (const { target, mat, list } of lists.values()){
    const m = new THREE.Mesh(mergeGeometries(list), M[mat]), in_ = !!M[mat].userData.dentro; m.receiveShadow = !in_; m.castShadow = !in_ && !['vitral','rosa','vao','fogo','piso'].includes(mat); target.add(m);
    list.forEach(g => g.dispose());
  }
  return {
    update(t){
      ovo.position.y = H + 3.45 + Math.sin(t*1.1)*.16; corpo.rotation.y = Math.sin(t*.35)*.5;
      const p = .5 + .5*Math.sin(t*2.1); casca.emissive.setScalar(.75 + p*.35); halo.material.opacity = .42 + p*.2;
      aneis[0].rotation.y = t*.5; aneis[1].rotation.y = -t*.32;
      for (let i = 0; i < n; i++){ const [a, r, f, v] = seeds[i], h = (f + t*v*.2) % 1, ang = a + t*v; pos.set([Math.cos(ang)*r*(1 - h*.4), h*5.5, Math.sin(ang)*r*(1 - h*.4)], i*3); }
      poeira.attributes.position.needsUpdate = true;
    },
    setDeco(on){ deco.visible = on; },
  };
}

// ---------- o salão por dentro: tapete, colunas, lustres e as lojas ----------
function placa(nome, cor){
  const [c, x] = canvas(512, 160); x.fillStyle = '#241308'; x.beginPath(); x.roundRect(4, 4, 504, 152, 26); x.fill();
  x.strokeStyle = '#d9b45c'; x.lineWidth = 9; x.stroke(); x.fillStyle = '#' + cor.toString(16).padStart(6, '0'); x.fillRect(30, 132, 452, 9);
  x.fillStyle = '#ffe7a8'; x.font = '800 74px Nunito, system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(nome.toUpperCase(), 256, 76, 440);
  return texture(c);
}
function toldo(cor){
  const [c, x] = canvas(256, 64), h = '#' + cor.toString(16).padStart(6, '0');
  x.fillStyle = h; x.fillRect(0, 0, 256, 64); x.fillStyle = 'rgba(255,240,215,.82)'; for (let i = 0; i < 8; i += 2) x.fillRect(i*32, 0, 32, 64);
  return texture(c);
}
function salao({ H, add, box, cyl, uvx, M, deco, root, glows, obstacles, plano }){
  const dentro = (nome, o) => { const m = o.basic ? new THREE.MeshBasicMaterial(o.p) : new THREE.MeshLambertMaterial(o.p); m.userData.dentro = true; M[nome] = m; return nome; };
  const stone = M.pedra.map, piso = M.piso.map, relevo = t => t.userData.relief ? { normalMap:t.userData.relief } : {};
  dentro('parede', { p:{ map:stone, color:0xd9c6c0, emissive:0x2e2028, ...relevo(stone) } });
  dentro('assoalho', { p:{ map:piso, color:0xb9a49a, emissive:0x2c1e22, ...relevo(piso) } });
  dentro('forro', { p:{ map:M.madeira.map, color:0x8a6a58, emissive:0x21150f } });
  // cor lisa com um pouco de luz própria, para o salão não ficar escuro
  const C = hex => { const n = 'c' + hex; if (!M[n]){ const c = new THREE.Color(hex); dentro(n, { p:{ color:c, emissive:c.clone().multiplyScalar(.28) } }); } return n; };
  const chama = dentro('chama', { basic:true, p:{ color:0xffc15e } });
  const luzTex = brilho('rgba(255,190,100,.9)'), roxoTex = brilho('rgba(190,110,255,.9)');
  const luz = (x, y, z, s, tex = luzTex, op = .5) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map:tex, blending:THREE.AdditiveBlending, depthWrite:false, transparent:true, opacity:op })); sp.scale.setScalar(s); sp.position.set(x, y, z); root.add(sp); };
  const mancha = (x, z, s, tex = luzTex) => { const m = new THREE.Mesh(plano(s, s).rotateX(-Math.PI/2), new THREE.MeshBasicMaterial({ map:tex, blending:THREE.AdditiveBlending, depthWrite:false, transparent:true, opacity:.22 })); m.position.set(x, H + .06, z); root.add(m); };

  // chão, paredes e forro
  add('assoalho', box(27.8, .1, 23.6, 3), 0, H - .02, -34.4);
  for (const s of [-1, 1]) add('parede', box(.08, 10.4, 23.2), s*13.86, H + 5.2, -34.4);
  add('parede', box(27.8, 10.4, .08), 0, H + 5.2, -45.96);
  for (const s of [-1, 1]) add('parede', box(11.6, 10.4, .08), s*8.1, H + 5.2, -22.84);
  add('forro', box(27.8, .2, 23.6), 0, H + 10.5, -34.4);
  for (const z of [-24.6, -30.8, -37, -43.2]) add(C(0x3a2417), box(27.8, .45, .5), 0, H + 10.2, z);
  // tapete
  add(C(0x3f1a72), box(4.4, .04, 21.4), 0, H + .045, -32.8);
  for (const s of [-1, 1]) add(C(0xd2a94f), box(.18, .05, 21.4), s*2.2, H + .05, -32.8);
  // colunas entre as lojas
  for (const s of [-1, 1]) for (const z of [-24.6, -30.8, -37, -43.2]){
    add('parede', cyl(.42, .46, 10.2, 10), s*13.45, H + 5.1, z); add('claro', box(1.15, .4, 1.15, 2), s*13.45, H + .2, z);
    add(C(0x2a2030), cyl(.16, .1, .3, 6), s*12.9, H + 3.6, z); add(chama, new THREE.IcosahedronGeometry(.13, 0).scale(1, 1.7, 1), s*12.9, H + 3.9, z); fire(root, s*12.85, H + 3.78, z, .36, .62); luz(s*12.8, H + 3.95, z, 1.7);
  }
  // lustres
  for (const z of [-27.5, -34, -40.5]){
    add(C(0x2a2030), cyl(.04, .04, 2.2, 5), 0, H + 9.3, z); add(C(0xc9972b), new THREE.TorusGeometry(1.25, .08, 6, 24).rotateX(Math.PI/2), 0, H + 8.2, z);
    for (let i = 0; i < 8; i++){ const a = i*Math.PI/4, x = Math.cos(a)*1.25, dz = Math.sin(a)*1.25; add(C(0xf3e6c8), cyl(.05, .05, .28, 5), x, H + 8.4, z + dz); add(chama, new THREE.IcosahedronGeometry(.08, 0).scale(1, 1.8, 1), x, H + 8.66, z + dz); }
    luz(0, H + 8.5, z, 4.2, luzTex, .42); mancha(0, z, 8);
  }
  // fundo: trono do ovo, estandartes e vitrais
  add('claro', box(7.2, .3, 2.4, 2), 0, H + .15, -44.8); add('claro', box(5.6, .3, 1.8, 2), 0, H + .45, -45.1);
  add(C(0x3f1a72), box(1.9, .25, 1.1), 0, H + 1.15, -45.2); add(C(0xc9972b), box(2.3, .55, 1.2), 0, H + .8, -45.2);
  add(C(0xc9972b), box(2.3, 3.2, .25), 0, H + 2.2, -45.75); add(C(0x3f1a72), box(1.6, 2.4, .1), 0, H + 2.4, -45.58);
  for (const s of [-1, 1]){ add(C(0xc9972b), box(.3, 1.1, 1.2), s*1.3, H + 1.25, -45.2); add('vitral', plano(1.9, 4.4), s*8.5, H + 5, -45.9); add('pano', plano(2, 5.2), s*4.6, H + 5.4, -45.85, deco); }
  add('rosa', plano(4, 4), 0, H + 7.2, -45.9); luz(0, H + 3, -44.8, 5, roxoTex, .4); mancha(0, -44, 7, roxoTex);

  for (const l of LOJAS) loja(l);
  // estrado dos vendedores, para aparecerem atrás do balcão
  for (const l of LOJAS) if (l.dono) add('madeira', box(1.3, .34, 1.8, 2), l.lx, H + .17, l.lz);
  function loja(l){
    const s = l.lado, z = l.zc, gira = -s*Math.PI/2, X = d => s*d;            // d = distância do corredor para a parede
    const cor = C(l.cor), pano = dentro('toldo' + l.id, { p:{ map:toldo(l.cor), side:THREE.DoubleSide, emissive:0x241a1c } });
    const bx = (mat, w, h, d, dist, y, dz = 0) => add(mat, mat === 'madeira' || mat === 'claro' ? box(w, h, d, 2) : new THREE.BoxGeometry(w, h, d), X(dist), H + y, z + dz);
    // balcão
    bx('madeira', .9, 1, 4.4, 9.65, .5); bx('claro', 1.15, .12, 4.7, 9.65, 1.06); bx(cor, .06, .5, 4.4, 9.18, .55); bx(C(0xc9972b), .08, .07, 4.4, 9.17, .84);
    // postes, toldo e placa
    for (const k of [-2.45, 2.45]){ bx('madeira', .2, 4.3, .2, 9.15, 2.15, k); bx('madeira', .2, 5.2, .2, 12.9, 2.6, k); }
    const g = box(4.1, .08, 5.3, 1); uvx(g, 1, 1); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getZ(i)/5.3, p.getX(i)/4.1);
    g.rotateZ(s*.24); add(pano, g, X(10.9), H + 4.75, z);
    for (let k = -2.4; k <= 2.41; k += .6) add(pano, new THREE.ConeGeometry(.3, .45, 3).rotateX(Math.PI).scale(.25, 1, 1), X(8.95), H + 4.04, z + k);
    const nome = dentro('placa' + l.id, { basic:true, p:{ map:placa(l.nome, l.cor), transparent:true, alphaTest:.3 } });
    add(nome, plano(3.3, 1.03).rotateY(gira), X(8.86), H + 3.55, z);
    // tapetinho onde o jogador para, luz e lampião
    add(cor, cyl(1.15, 1.15, .03, 24), X(7.8), H + .06, z); add(C(0xd2a94f), new THREE.TorusGeometry(1.15, .05, 4, 28).rotateX(Math.PI/2), X(7.8), H + .09, z);
    for (const k of [-2.45, 2.45]){ add(chama, new THREE.IcosahedronGeometry(.15, 0).scale(1, 1.5, 1), X(9.15), H + 2.75, z + k); fire(root, X(9.05), H + 2.62, z + k, .4, .7); luz(X(9.05), H + 2.75, z + k, 1.8); }
    mancha(X(10), z, 6.5);
    // prateleiras no fundo
    if (l.id !== 'missoes'){ for (const y of [1.5, 2.6]) bx('madeira', .7, .12, 4.4, 13.45, y); for (const k of [-2.2, 2.2]) bx('madeira', .7, 2.7, .14, 13.45, 1.35, k); }
    const frasco = (dist, y, dz, hex, k = 1) => { add(C(hex), new THREE.SphereGeometry(.17*k, 10, 8), X(dist), H + y + .15*k, z + dz); add(C(hex), cyl(.05*k, .07*k, .2*k, 6), X(dist), H + y + .36*k, z + dz); add(C(0x8a5a32), cyl(.06*k, .06*k, .07*k, 6), X(dist), H + y + .49*k, z + dz); };
    const bau = (dist, y, dz, k = 1) => { bx('madeira', .8*k, .55*k, 1.15*k, dist, y + .28*k, dz); add('madeira', new THREE.CylinderGeometry(.4*k, .4*k, 1.15*k, 10, 1, false, 0, Math.PI).rotateX(Math.PI/2).rotateZ(Math.PI/2).scale(1, .75, 1), X(dist), H + y + .55*k, z + dz); for (const q of [-.38, .38]) bx(C(0xc9972b), .84*k, .62*k, .1*k, dist, y + .34*k, dz + q*k); bx(C(0xc9972b), .06, .18*k, .2*k, dist - .42*k, y + .45*k, dz); };
    const saco = (dist, dz, hex, k = 1) => { add(C(hex), new THREE.SphereGeometry(.42*k, 10, 8).scale(1, 1.15, 1), X(dist), H + .45*k, z + dz); add(C(hex), cyl(.1*k, .18*k, .22*k, 8), X(dist), H + .98*k, z + dz); };
    const moedas = (dist, y, dz, n) => { for (let i = 0; i < n; i++) add(C(0xf0c04a), cyl(.1, .1, .045, 10), X(dist + (rnd() - .5)*.5), H + y + rnd()*.14, z + dz + (rnd() - .5)*.5); };
    const espada = (dist, y, dz) => { bx(C(0xcfd6e6), .07, 1.15, .14, dist, y + .2, dz); bx(C(0xc9972b), .1, .09, .5, dist, y - .4, dz); bx(C(0x5a3320), .09, .32, .09, dist, y - .6, dz); };
    if (l.id === 'mercado'){
      const cores = [0xe0455a, 0x4aa3ff, 0x55d07a, 0xc56cf0, 0xffc13d];
      for (let i = 0; i < 6; i++) frasco(9.55, 1.12, -1.9 + i*.42, cores[i % 5]);
      for (let i = 0; i < 9; i++){ frasco(13.4, 1.56, -1.9 + i*.47, cores[(i + 2) % 5]); if (i % 2 === 0) frasco(13.4, 2.66, -1.8 + i*.45, cores[i % 5], 1.25); }
      for (let i = 0; i < 14; i++) add(C(i % 2 ? 0xd9402f : 0xe8a22b), new THREE.IcosahedronGeometry(.11, 1), X(9.4 + rnd()*.5), H + 1.22, z + .7 + rnd()*1.2);
      saco(10.2, -2.1, 0xb89a6a); bau(12.6, 0, 1.7, .9); saco(12.4, -1.8, 0x9a7b50, 1.2);
      for (const k of [-1.4, -.5, .4, 1.3]){ bx(C(0x8a6a3a), .03, .5, .03, 11.2, 3.75, k); add(C(k > 0 ? 0x6a9a3a : 0x9a7b50), new THREE.ConeGeometry(.2, .5, 7).rotateX(Math.PI), X(11.2), H + 3.3, z + k); }
    } else if (l.id === 'forja'){
      add('parede', box(1.3, 2.6, 2.4, 2), X(13.1), H + 1.3, z - .9); add('parede', cyl(.5, .9, 7, 8), X(13.3), H + 6, z - .9);
      add(C(0x120a08), box(.1, 1.1, 1.3), X(12.42), H + 1.05, z - .9); add(chama, new THREE.BoxGeometry(.06, .5, 1.05), X(12.36), H + .8, z - .9);
      for (let i = 0; i < 9; i++) add(chama, new THREE.ConeGeometry(.12, .3 + rnd()*.35, 5), X(12.3), H + 1.15, z - 1.35 + i*.11);
      luz(X(12), H + 1.2, z - .9, 3.6); mancha(X(11.6), z - .9, 4);
      const ferro = C(0x4a4a58); bx('madeira', .7, .5, .7, 10.7, .25, 1.4); bx(ferro, .4, .25, .9, 10.7, .63, 1.4); bx(ferro, .55, .22, 1.35, 10.7, .86, 1.4); add(ferro, new THREE.ConeGeometry(.16, .55, 6).rotateX(Math.PI/2), X(10.7), H + .86, z + 2.3);
      bx(C(0x8a5a32), .07, .07, .7, 10.7, 1.02, 1.3); bx(ferro, .18, .18, .3, 10.7, 1.02, .95);
      bx('madeira', .2, .14, 2.3, 13.5, 2.75, 1.2); for (let i = 0; i < 4; i++) espada(13.4, 2.4, .35 + i*.55);
      for (let i = 0; i < 4; i++) bx(C(i % 2 ? 0xb8bfd0 : 0xe0b050), .3, .11, .55, 9.55, 1.18 + (i > 1 ? .12 : 0), -1.4 + (i % 2)*.42);
      espada(9.6, 1.25, 1.2); add(C(0x6b4a2a), cyl(.45, .4, .9, 10), X(10.2), H + .45, z - 2); add(C(0x3a6a8a), cyl(.4, .4, .04, 10), X(10.2), H + .9, z - 2);
    } else if (l.id === 'roupa'){
      const cores = [0x8b3fc7, 0x2f6fb0, 0xc0392b, 0x2e8b57, 0xd9a62e];
      for (let i = 0; i < 10; i++) add(C(cores[i % 5]), cyl(.17, .17, .7, 10).rotateZ(Math.PI/2), X(13.4), H + 1.74 + (i > 4 ? 1.1 : 0), z - 1.7 + (i % 5)*.85);
      for (const [k, hex] of [[-1.5, 0x8b3fc7], [.3, 0xc0392b], [1.9, 0x2f6fb0]]){      // manequins com capa
        const d = 11.9; add('madeira', cyl(.05, .05, 1, 6), X(d), H + .5, z + k); add('madeira', cyl(.3, .34, .08, 10), X(d), H + .04, z + k);
        add(C(hex), cyl(.2, .33, .85, 10), X(d), H + 1.42, z + k); add(C(0xcbb294), new THREE.SphereGeometry(.17, 10, 8), X(d), H + 2.06, z + k);
        add(pano, plano(.85, 1.35).rotateY(gira).rotateZ(0), X(d + .3), H + 1.25, z + k); bx(C(0xc9972b), .5, .07, .5, d, 1.84, k);
      }
      for (let i = 0; i < 4; i++) add(C(cores[i]), cyl(.13, .13, 1.1, 8).rotateX(Math.PI/2), X(9.55), H + 1.25, z - 1.1 + (i % 2)*.05 + i*.0 + (i > 1 ? 1.9 : 0) + (i % 2)*.3);
    } else if (l.id === 'bau'){
      add(C(0x55505e), cyl(1.5, 1.5, .2, 28).rotateZ(Math.PI/2), X(13.75), H + 2.3, z); add(C(0xc9972b), new THREE.TorusGeometry(1.5, .13, 8, 32).rotateY(Math.PI/2), X(13.6), H + 2.3, z);
      for (let i = 0; i < 4; i++) bx(C(0xd9b45c), .1, .09, 1.7, 13.55, 2.3, 0); for (let i = 0; i < 4; i++) add(C(0xd9b45c), new THREE.BoxGeometry(.1, .09, 1.7).rotateX(i*Math.PI/4), X(13.52), H + 2.3, z);
      bau(12.3, 0, -1.6); bau(12.5, 0, 0, 1.2); bau(12.3, 0, 1.65); bau(12.3, .75, -1.55, .7); moedas(11.3, .03, -.9, 40); moedas(11.4, .03, 1, 40); moedas(9.6, 1.13, 1.2, 26); moedas(9.6, 1.13, -1.3, 14); bau(9.65, 1.12, 0, .6);
      luz(X(11.5), H + .8, z, 3, luzTex, .3);
    } else if (l.id === 'missoes'){
      bx('madeira', .2, 3.4, 4.6, 13.6, 2.3); bx('claro', .3, .18, 4.9, 13.55, 4.05); bx('claro', .3, .18, 4.9, 13.55, .55);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++){ const w = .65 + rnd()*.2, h = .7 + rnd()*.2, q = new THREE.PlaneGeometry(w, h).rotateZ((rnd() - .5)*.22).rotateY(gira);
        const py = 1.25 + j*.98, pz = -1.65 + i*1.1; add(C(0xe9d9ae), q, X(13.46), H + py, z + pz); add(C(0xb3261e), new THREE.IcosahedronGeometry(.07, 0), X(13.43), H + py + h*.36, z + pz);
        for (let k = 0; k < 3; k++) bx(C(0x6a5638), .02, .035, w*(.45 + rnd()*.25), 13.44, py + .08 - k*.14, pz); }
      for (let i = 0; i < 7; i++) add(C(0xe9d9ae), cyl(.08, .08, .6, 8).rotateX(Math.PI/2).rotateY(rnd()*1.4 - .7), X(9.5 + rnd()*.3), H + 1.2, z - 1.6 + i*.5);
      add(C(0xf3e6c8), cyl(.08, .08, .4, 6), X(9.6), H + 1.3, z + 1.9); add(chama, new THREE.IcosahedronGeometry(.08, 0).scale(1, 1.8, 1), X(9.6), H + 1.6, z + 1.9); luz(X(9.6), H + 1.65, z + 1.9, 1.2);
      bau(11.6, 0, 1.6, .8);
    } else {
      const ovo = (dist, y, dz, hex, k = 1) => { add(C(0xb08a4a), new THREE.TorusGeometry(.3*k, .11*k, 6, 14).rotateX(Math.PI/2), X(dist), H + y + .08*k, z + dz); add(C(hex), new THREE.SphereGeometry(.22*k, 12, 10).scale(1, 1.32, 1), X(dist), H + y + .34*k, z + dz); };
      ovo(9.6, 1.12, -1.4, 0x7ad0ff); ovo(9.6, 1.12, -.4, 0xffd23e); ovo(9.6, 1.12, .6, 0xff7a6a);
      for (let i = 0; i < 5; i++){ ovo(13.4, 1.56, -1.7 + i*.85, [0x9be870, 0xe0a0ff, 0xffffff, 0x70e0d0, 0xffb060][i], .8); if (i % 2 === 0) ovo(13.4, 2.66, -1.7 + i*.85, 0x2a1c3a, .9); }
      ovo(11.6, 0, -1.3, 0x6a35b0, 2.4); ovo(11.8, 0, 1.4, 0xe8e2d0, 1.9); luz(X(11.6), H + 1, z - 1.3, 2.6, roxoTex, .45);
      bx('madeira', .14, 2.2, .14, 10.4, 1.1, 2); bx('madeira', .14, .14, 1.1, 10.4, 2.2, 1.6);
      for (const k of [-.3, .9]){ add(C(0x8a8a9a), cyl(.3, .22, .18, 12), X(8.95 + .9), H + .09, z + 2.1 - (k + .3)*3); }
    }
  }
}
