// Cidadela do centro: terraço alto com escadarias, castelo no fundo e o ovo preto no meio.
// Tudo que é do mesmo material vira uma malha só, para pesar pouco.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const CIT = { x:15, z0:-30, z1:2, h:6, run:12, frente:7, lado0:-14, lado1:-6 };
export const OVO = { x:0, z:-13 };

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
function canvas(W, H = W){ const c = document.createElement('canvas'); c.width = W; c.height = H; return [c, c.getContext('2d')]; }
function texture(c, relief){
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (relief) t.userData.relief = reliefFrom(c, relief); return t;
}
// blocos de pedra em fiadas, cada um com seu tom, borda gasta e manchas
function blocos(base, junta, linhas, porLinha){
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
    mureta(s*(X - .3), (Z0 + CIT.lado0)/2, .55, CIT.lado0 - Z0);                                      // lado, depois
    for (const z of [-18, -25]) add('pedra', box(.9, H*.85, 1.2), s*(X + .35), H*.42, z);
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
  };
  for (const s of [-1, 1]){
    braseiro(s*(W + .45), H + 1.9, Z1 + .15); braseiro(s*(W + .45), H/2 + 1.9, Z1 + RUN/2); braseiro(s*(W + .45), 1.9, Z1 + RUN - .15, 1.25);
    for (const z of [CIT.lado0 + .1, CIT.lado1 - .1]) braseiro(s*(X + RUN - .15), 1.9, z);
  }

  // ---------- salão do castelo ----------
  const frente = -22, fundo = Z0 + .2, meio = (frente + fundo)/2, fd = frente - fundo;
  add('pedra', box(15, 11, fd), 0, H + 5.5, meio);
  // empena (triângulo) e telhado de duas águas
  const tri = new THREE.Shape(); tri.moveTo(-7.5, 0); tri.lineTo(7.5, 0); tri.lineTo(0, 6); tri.closePath();
  add('pedra', uvx(new THREE.ExtrudeGeometry(tri, { depth:fd, bevelEnabled:false }), .31, .31), 0, H + 11, fundo);
  for (const s of [-1, 1]){
    const agua = box(Math.hypot(7.5, 6) + .7, .35, fd + .8, 2.4); agua.rotateZ(-s*Math.atan2(6, 7.5)); add('telha', agua, s*3.85, H + 14.15, meio);
    const beira = box(Math.hypot(7.5, 6) + .7, .4, .5, 2); beira.rotateZ(-s*Math.atan2(6, 7.5)); add('claro', beira, s*3.85, H + 14.1, frente + .35);
  }
  add('ouro', new THREE.OctahedronGeometry(.45).scale(.7, 1.6, .7), 0, H + 17.6, frente + .35);
  add('claro', box(15.6, .4, fd + .6, 2), 0, H + 11.1, meio);
  for (const x of [-7.3, -3.4, 3.4, 7.3]){ add('claro', box(.75, 11, .7, 2), x, H + 5.5, frente + .2); add('telha', new THREE.ConeGeometry(.55, 1.6, 4), x, H + 12.2, frente + .2); }
  // portal em arco, degraus, vão escuro e as duas folhas abertas
  const arco = (w, h) => { const s = new THREE.Shape(); s.moveTo(-w/2, 0); s.lineTo(w/2, 0); s.lineTo(w/2, h*.62); s.quadraticCurveTo(w/2, h*.9, 0, h); s.quadraticCurveTo(-w/2, h*.9, -w/2, h*.62); s.closePath(); return s; };
  const moldura = arco(5.4, 6.6); moldura.holes.push(arco(4, 5.6));
  add('claro', uvx(new THREE.ExtrudeGeometry(moldura, { depth:.6, bevelEnabled:false }), .5, .5), 0, H, frente);
  add('vao', new THREE.ShapeGeometry(arco(4.05, 5.65)), 0, H, frente + .03);
  for (const s of [-1, 1]){ const folha = box(1.9, 4.3, .18, 1.9); folha.translate(.95*s, 2.15, 0); folha.rotateY(-s*1.15); add('madeira', folha, s*2.05, H, frente + .55); }
  // rosácea, vitrais e estandartes
  const plano = (w, h) => new THREE.PlaneGeometry(w, h);
  add('rosa', plano(3.6, 3.6), 0, H + 9, frente + .06);
  add('claro', new THREE.TorusGeometry(1.85, .17, 8, 40), 0, H + 9, frente + .1);
  for (const s of [-1, 1]){
    add('vitral', plano(1.5, 3.4), s*5.35, H + 3.4, frente + .06); add('vitral', plano(1.1, 2.4), s*5.35, H + 8.4, frente + .06);
    add('pano', plano(1.7, 4.4), s*3.4, H + 7.4, frente + .65, deco);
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
    torre(s*11.2, -25, 2.9, H - .1, 13.5, [[3.2, .9, 2.1], [9.6, .9, 2.1]]);
    torre(s*6.6, Z0 + 1, 1.6, H + 9, 9, [[6.5, .6, 1.4]]);
    torre(s*(X - .2), Z1 - .2, 1.55, 0, H + 3.2, [[H + 1.6, .55, 1.25], [2.8, .55, 1.25]]);       // guaritas da frente
    add('pano', plano(1.6, 4), s*11.3, 3.4, Z1 + .42, deco);
    add('pano', plano(1.5, 3.8), s*11.2, H + 7, -21.75, deco);
  }
  torre(0, Z0 + 1.2, 2.3, H + 11, 9.5, [[7, .8, 1.8]]);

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
  obstacles.push({ x:ex, z:ez, r:2.45 });
  for (let x = -13.6; x <= 13.7; x += 2.72) obstacles.push({ x, z:-23.9, r:1.95 });
  for (const s of [-1, 1]) obstacles.push({ x:s*11.2, z:-25, r:3.2 }, { x:s*(X - .2), z:Z1 - .2, r:1.65 });

  for (const { target, mat, list } of lists.values()){
    const m = new THREE.Mesh(mergeGeometries(list), M[mat]); m.receiveShadow = true; m.castShadow = !['vitral','rosa','vao','fogo','piso'].includes(mat); target.add(m);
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
