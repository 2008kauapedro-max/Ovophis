// Mapa com névoa: preto onde ainda não passou; cores de cada ambiente e bolinhas para as árvores.
import { AREAS, ZONES, WORLD, CHUNK, PEAKS, PRACA, CAMINHOS, noCaminho, biomeAt, colorAt, ground, terrain as relevo, planChunk } from './world.js';
import { CASAS, TORRES } from './vila.js';
import { DUNGEONS, CHESTS } from './dungeons.js';
import { data } from './save.js';
import { noSalaoEscuro, noCaverna, SALAO } from './salaoarea.js';
import { CAMARAS, CAVERNA } from './caverna.js';
import * as THREE from 'three';

const CELL = 40, N = Math.ceil(WORLD*2/CELL), R = 60;
const seen = new Uint8Array(N*N); if (data.seen.length === N*N) for (let i = 0; i < N*N; i++) seen[i] = data.seen[i] === '1';

export function reveal(x, z){
  let changed = false;
  for (let i = Math.floor((x-R+WORLD)/CELL); i <= (x+R+WORLD)/CELL; i++) for (let j = Math.floor((z-R+WORLD)/CELL); j <= (z+R+WORLD)/CELL; j++){
    if (i < 0 || j < 0 || i >= N || j >= N || seen[j*N+i]) continue;
    if (Math.hypot((i+.5)*CELL-WORLD-x, (j+.5)*CELL-WORLD-z) > R) continue;
    seen[j*N+i] = 1; changed = true;
  }
  if (changed) data.seen = Array.from(seen, v => v ? '1' : '0').join('');
}
const known = (x, z) => !!seen[Math.floor((z+WORLD)/CELL)*N + Math.floor((x+WORLD)/CELL)];

// desenha o terreno de um quadrado do mundo; guarda o resultado para não refazer toda hora
const cache = new Map();
function terrain(cx, cz, span, res){
  const step = span/8, gx = Math.round(cx/step)*step, gz = Math.round(cz/step)*step, size = span*1.3, key = [gx, gz, span, res].join();
  if (cache.has(key)) return cache.get(key);
  const art = document.createElement('canvas'); art.width = art.height = res; const c = art.getContext('2d');
  const img = c.createImageData(res, res), col = new THREE.Color(), px = size/res, x0 = gx - size/2, z0 = gz - size/2;
  for (let j = 0; j < res; j++) for (let i = 0; i < res; i++){
    const x = x0 + (i+.5)*px, z = z0 + (j+.5)*px, k = (j*res + i)*4;
    if (Math.hypot(x,z) > WORLD + 30) col.setRGB(0,0,0); else colorAt(x,z,col); col.convertLinearToSRGB();
    const h = ground(x,z), light = 1 + Math.max(-.35, Math.min(.35, (h - ground(x+2,z+2))*.11)) + h*.004;
    img.data[k] = col.r*255*light; img.data[k+1] = col.g*255*light; img.data[k+2] = col.b*255*light; img.data[k+3] = 255;
  }
  c.putImageData(img, 0, 0);
  const at = (x, z) => [(x - x0)/px, (z - z0)/px], dot = (x, z, r, color) => { c.fillStyle = color; c.beginPath(); c.arc(...at(x,z), r, 0, 7); c.fill(); };
  if (span <= 200) for (let a = Math.floor(x0/CHUNK); a*CHUNK < x0 + size; a++) for (let b = Math.floor(z0/CHUNK); b*CHUNK < z0 + size; b++){
    const p = planChunk(a, b);
    for (const l of p.lavas) dot(l.x, l.z, l.r/px, '#ff7a1a');
    for (const q of p.props){ const tree = q.name.startsWith('tree'); dot(q.x, q.z, (tree ? Math.max(1.4, q.h*.16) : .9)/px, tree ? AREAS[p.biome].tree : '#77706a'); }
  }
  for (const q of CASAS){ const [u,v] = at(q.x, q.z); c.save(); c.translate(u, v); c.rotate(-q.rot); c.fillStyle = '#a8442f'; c.fillRect(-q.w/2/px, -q.d/2/px, q.w/px, q.d/px); c.restore(); }
  { const [u,v] = at(-15,-48); c.fillStyle = '#6a5a86'; c.fillRect(u, v, 30/px, 50/px); }
  const made = { art, x0, z0, px };
  if (cache.size > 6) cache.delete(cache.keys().next().value);
  cache.set(key, made); return made;
}
// desenha o pedaço do mundo centrado em (cx,cz) com "span" unidades de lado
function draw(ctx, info, cx, cz, span, res){
  const W = ctx.canvas.width, k = W/span, t = terrain(cx, cz, span, res);
  ctx.fillStyle = '#000'; ctx.fillRect(0,0,W,W);
  ctx.drawImage(t.art, (cx - span/2 - t.x0)/t.px, (cz - span/2 - t.z0)/t.px, span/t.px, span/t.px, 0, 0, W, W);
  const X = x => (x - cx)*k + W/2, Z = z => (z - cz)*k + W/2;
  // névoa: preto onde ainda não passou
  if (span < 3000){
    ctx.fillStyle = '#000'; const s = CELL*k;
    for (let i = Math.floor((cx-span/2+WORLD)/CELL); i <= (cx+span/2+WORLD)/CELL; i++) for (let j = Math.floor((cz-span/2+WORLD)/CELL); j <= (cz+span/2+WORLD)/CELL; j++)
      if (!seen[j*N+i]) ctx.fillRect(Math.floor(X(i*CELL-WORLD)), Math.floor(Z(j*CELL-WORLD)), Math.ceil(s)+1, Math.ceil(s)+1);
  }
  const dot = (x,z,r,c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(X(x), Z(z), r*W/220, 0, 7); ctx.fill(); };
  if (span < 3000) for (const n of info.npcs) if (known(n.x,n.z)) dot(n.x, n.z, 5, '#ffd666');
  if (span < 200) for (const e of info.enemies) if (known(e.x,e.z)) dot(e.x, e.z, e.boss ? 8 : 4, '#ff5468');
  for (const p of info.others || []) dot(p.x, p.z, 5, data.clan && p.clanId === data.clan.id ? '#5ef0a0' : '#5ac8ff');
  ctx.fillStyle = '#ff3b55'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const [,x,z] of info.bosses) if (known(x,z) && span < 3000) star(ctx, X(x), Z(z), W/45);
  // anéis das terras de bichos fortes
  if (span >= 800) for (const q of ZONES){ ctx.strokeStyle = '#' + q.color.toString(16).padStart(6,'0'); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X(0), Z(0), q.r*k, 0, 7); ctx.stroke(); }
  ctx.strokeStyle = '#fff'; ctx.lineWidth = W/110; ctx.beginPath(); ctx.moveTo(X(info.x), Z(info.z)); ctx.lineTo(X(info.x) + Math.sin(info.yaw)*W*.07, Z(info.z) + Math.cos(info.yaw)*W*.07); ctx.stroke();
  if (info.way){ ctx.strokeStyle = '#ff5468'; ctx.lineWidth = 3; ctx.setLineDash([8,6]); ctx.beginPath(); ctx.moveTo(X(info.x), Z(info.z)); ctx.lineTo(X(info.way.x), Z(info.way.z)); ctx.stroke(); ctx.setLineDash([]); dot(info.way.x, info.way.z, 8, '#ff5468'); }
  dot(info.x, info.z, 6, '#fff');
  if (span > 200){ ctx.fillStyle = '#fff'; ctx.font = `900 ${W/18}px sans-serif`; for (const [t2,x,y] of [['N',W/2,W*.04],['S',W/2,W*.96],['L',W*.96,W/2],['O',W*.04,W/2]]) ctx.fillText(t2,x,y); }
}
// no salão do gigante o minimapa é uma planta escura das salas, sem o terreno de fora
function mapaSalao(ctx, info){
  const W = ctx.canvas.width, k = W/110, X = x => (x - info.x)*k + W/2, Z = z => (z - info.z)*k + W/2;
  ctx.fillStyle = '#07060a'; ctx.fillRect(0,0,W,W);
  ctx.fillStyle = '#2b2533';
  if (noCaverna(info.x, info.z)){ for (const c of CAMARAS){ ctx.beginPath(); ctx.arc(X(CAVERNA.x + c.x), Z(CAVERNA.z + c.z), c.r*k, 0, 7); ctx.fill(); }
    ctx.strokeStyle = '#2b2533'; ctx.lineWidth = 7*k; ctx.beginPath(); CAMARAS.forEach((c, i) => ctx[i ? 'lineTo' : 'moveTo'](X(CAVERNA.x + c.x), Z(CAVERNA.z + c.z))); ctx.stroke(); }
  else ctx.fillRect(X(SALAO.x - 20), Z(SALAO.z - 112), 40*k, 113*k);
  const dot = (x,z,r,c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(X(x), Z(z), r*W/220, 0, 7); ctx.fill(); };
  for (const e of info.enemies) if (noSalaoEscuro(e.x, e.z)) dot(e.x, e.z, e.boss ? 9 : 4, '#ff5468');
  ctx.strokeStyle = '#fff'; ctx.lineWidth = W/110; ctx.beginPath(); ctx.moveTo(X(info.x), Z(info.z)); ctx.lineTo(X(info.x) + Math.sin(info.yaw)*W*.07, Z(info.z) + Math.cos(info.yaw)*W*.07); ctx.stroke();
  dot(info.x, info.z, 6, '#fff');
}
export const drawMini = (ctx, info) => noSalaoEscuro(info.x, info.z) ? mapaSalao(ctx, info) : draw(ctx, info, info.x, info.z, 110, 110);
// ---------- mapa grande, desenhado à mão ----------
// 'reino' mostra tudo o que há de principal; 'perto' a volta do jogador; 'mundo' os anéis distantes
// cores de cada região: [baixo, alto]
const TINTA = { cidade:['#86bd5a','#a8d272'], floresta:['#4f8c3d','#79ad4e'], deserto:['#d9ab5c','#f3d592'], neve:['#c3d5e4','#fbfdff'], vulcao:['#5d3d42','#8d6052'], pantano:['#4c6654','#74895c'] };
export const vistaDe = (modo, info) => modo === 'mundo' ? { x:0, z:0, span:WORLD*2 } : modo === 'perto' ? { x:info.x, z:info.z, span:150 } : { x:0, z:0, span:340 };
const hash = (i, j) => { const s = Math.sin(i*127.1 + j*311.7)*43758.5453; return s - Math.floor(s); };
function ruido(x, z){ const i = Math.floor(x), j = Math.floor(z), a = x - i, b = z - j, u = a*a*(3 - 2*a), v = b*b*(3 - 2*b);
  return (hash(i,j)*(1-u) + hash(i+1,j)*u)*(1-v) + (hash(i,j+1)*(1-u) + hash(i+1,j+1)*u)*v; }
const fbm = (x, z) => ruido(x, z)*.55 + ruido(x*2.1 + 9, z*2.1 + 4)*.3 + ruido(x*4.3 + 2, z*4.3 + 7)*.15;
const bases = new Map();
function pintura(v){
  const gx = Math.round(v.x/10)*10, gz = Math.round(v.z/10)*10, size = v.span*1.2, key = [gx, gz, v.span].join();
  if (bases.has(key)) return bases.get(key);
  const x0 = gx - size/2, z0 = gz - size/2;
  // terreno pintado: divisas tortas e misturadas, relevo com luz vindo de cima à esquerda
  const N2 = 440, low = document.createElement('canvas'); low.width = low.height = N2; const l = low.getContext('2d'), img = l.createImageData(N2, N2), d = img.data;
  const rgb = Object.fromEntries(Object.entries(TINTA).map(([k, l2]) => [k, l2.map(h => [1,3,5].map(n => parseInt(h.slice(n, n+2), 16)))]));
  const alt = new Float32Array((N2+2)*(N2+2)), passo = size/N2;
  for (let j = 0; j < N2+2; j++) for (let i = 0; i < N2+2; i++){ const x = x0 + (i-.5)*passo, z = z0 + (j-.5)*passo;
    alt[j*(N2+2) + i] = relevo(x,z)*.75 + fbm(x/22, z/22)*9 + fbm(x/6, z/6)*1.6; }
  for (let j = 0; j < N2; j++) for (let i = 0; i < N2; i++){
    const x = x0 + (i+.5)*passo, z = z0 + (j+.5)*passo, wx = x + (fbm(x/19, z/19) - .5)*34, wz = z + (fbm(x/19 + 31, z/19 + 17) - .5)*34;
    const h = alt[(j+1)*(N2+2) + i+1], tom = Math.max(0, Math.min(1, (h - 3)/9 + (fbm(x/9 + 5, z/9) - .5)*.9));
    let r = 0, g = 0, b = 0;
    for (const [ox, oz] of [[-5,-2],[5,2],[2,-5],[-2,5]]){ const [a, c2] = rgb[biomeAt(wx + ox, wz + oz)] || [[36,32,42],[58,50,66]]; r += a[0] + (c2[0]-a[0])*tom; g += a[1] + (c2[1]-a[1])*tom; b += a[2] + (c2[2]-a[2])*tom; }
    const dh = (h - alt[(j+2)*(N2+2) + i+2])/passo, luz = Math.max(.68, Math.min(1.28, 1 + dh*.3)), k = (j*N2 + i)*4, grao = (hash(i, j) - .5)*9;
    d[k] = r/4*luz + grao; d[k+1] = g/4*luz + grao; d[k+2] = b/4*luz + grao; d[k+3] = 255;
  }
  l.putImageData(img, 0, 0);
  const W = 1100, art = document.createElement('canvas'); art.width = art.height = W; const c = art.getContext('2d'), k = W/size;
  c.imageSmoothingEnabled = true; c.drawImage(low, 0, 0, W, W);
  const X = x => (x - x0)*k, Z = z => (z - z0)*k, u = (W/900)*Math.max(1, 340/v.span)**.5;   // tamanho dos desenhos
  const poly = (pts, cor) => { c.fillStyle = cor; c.beginPath(); pts.forEach(([a,b], i) => i ? c.lineTo(a,b) : c.moveTo(a,b)); c.closePath(); c.fill(); };
  const disco = (x, y, r, cor) => { c.fillStyle = cor; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  const sombra = (x, y, rx, ry) => { c.fillStyle = 'rgba(20,12,30,.22)'; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); };
  // árvores, pedras e lava exatamente onde existem no mundo
  const enfeites = [];
  for (let a = Math.floor(x0/CHUNK); a*CHUNK < x0 + size; a++) for (let b = Math.floor(z0/CHUNK); b*CHUNK < z0 + size; b++){
    const p = planChunk(a, b);
    for (const q of p.lavas){ const x = X(q.x), y = Z(q.z), r = q.r*k + 2, g = c.createRadialGradient(x, y, 0, x, y, r*2.4); g.addColorStop(0, 'rgba(255,130,30,.65)'); g.addColorStop(1, 'rgba(255,90,20,0)'); disco(x, y, r*2.4, g);
      disco(x, y, r, '#3d1712'); disco(x, y, r*.75, '#ff7a1c'); disco(x - r*.15, y - r*.15, r*.35, '#ffd257'); }
    for (const q of p.props){ if (q.name === 'gravestone' || q.name.startsWith('bush')) continue; enfeites.push([q, p.biome]); }
  }
  enfeites.sort((a,b) => a[0].z - b[0].z);
  for (const [q, bio] of enfeites){
    const x = X(q.x), y = Z(q.z), s = 8.5*u*(.8 + (q.h % 3)*.14);
    sombra(x + s*.35, y + s*.1, s*.75, s*.32);
    if (q.name.startsWith('rock')){ const e = bio === 'vulcao'; poly([[x - s*.7, y], [x - s*.3, y - s*.75], [x + s*.15, y - s*.6], [x + s*.75, y]], e ? '#6a4c4e' : '#aaa298'); poly([[x + s*.15, y - s*.6], [x + s*.75, y], [x + s*.05, y]], e ? '#44303a' : '#7e766e'); }
    else if (q.name.includes('dead')){ c.strokeStyle = '#3b2a24'; c.lineWidth = 2*u; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - s*1.4); c.moveTo(x, y - s*.7); c.lineTo(x - s*.55, y - s*1.25); c.moveTo(x, y - s*.9); c.lineTo(x + s*.55, y - s*1.45); c.stroke(); }
    else if (bio === 'neve' || q.name.includes('snow') || q.name.includes('pine')){ const n = bio === 'neve' || q.name.includes('snow');
      for (const [a, m] of [[0, 1], [.55, .72]]){ const base = y - s*a; poly([[x - s*.7*m, base], [x, base - s*1.25*m], [x, base]], n ? '#5f8f97' : '#3f7a3c'); poly([[x, base - s*1.25*m], [x + s*.7*m, base], [x, base]], n ? '#3f6a74' : '#285a2d'); }
      if (n) poly([[x - s*.26, y - s*1.02], [x, y - s*1.45], [x + s*.26, y - s*1.02]], '#fff'); }
    else { const pa = bio === 'pantano'; c.fillStyle = '#5a3d26'; c.fillRect(x - s*.1, y - s*.4, s*.2, s*.45);
      disco(x, y - s*.85, s*.7, pa ? '#2e4632' : '#2b5c2e'); disco(x - s*.12, y - s*.98, s*.54, pa ? '#47603f' : '#458a37'); disco(x - s*.26, y - s*1.14, s*.26, pa ? '#66804f' : '#74b34a'); }
  }
  // montanhas onde há picos de verdade, com cristas, neve e sombra
  for (const [px, pz, R, H] of [...PEAKS].sort((a, b) => a[1] - b[1])){ const x = X(px), y = Z(pz), w = R*k*.66, h = H*k*1.3 + 14*u;
    if (x < -w*2 || y < -h || x > W + w*2 || y > W + h) continue;
    const bio = biomeAt(px,pz), neve = bio === 'neve' || H > 30, claro = bio === 'deserto' ? '#c89a66' : bio === 'vulcao' ? '#7d5a55' : bio === 'neve' ? '#a9b7c9' : '#a2958a', escuro = bio === 'deserto' ? '#8f6540' : bio === 'vulcao' ? '#4a3139' : bio === 'neve' ? '#6c7a92' : '#655a58';
    sombra(x + w*.45, y + 6*u, w*1.45, w*.32);
    for (const [dx, m] of [[-.7, .6], [.7, .7], [0, 1]]){ const cx = x + dx*w, ww = w*m, hh = h*m, t = [cx + (hash(px + dx, pz) - .5)*ww*.3, y - hh];
      poly([[cx - ww, y + 5], [cx - ww*.5, y - hh*.42], [cx - ww*.34, y - hh*.5], t, [cx + ww*.4, y - hh*.55], [cx + ww*.55, y - hh*.5], [cx + ww, y + 5]], claro);
      poly([t, [cx + ww*.4, y - hh*.55], [cx + ww*.55, y - hh*.5], [cx + ww, y + 5], [cx + ww*.1, y + 5], [cx + ww*.18, y - hh*.4]], escuro);
      if (neve) poly([[t[0] - ww*.33, y - hh*.66], t, [t[0] + ww*.34, y - hh*.66], [t[0] + ww*.14, y - hh*.58], [t[0] + ww*.02, y - hh*.72], [t[0] - ww*.14, y - hh*.56]], '#f7fbff');
      else if (bio === 'vulcao' && m === 1){ poly([[t[0] - ww*.14, y - hh*.86], t, [t[0] + ww*.14, y - hh*.86]], '#ff8a2a'); } } }
  // caminhos
  c.lineCap = c.lineJoin = 'round';
  const trilha = q => { c.beginPath(); for (let t = q.saida - 2; t < size; t += 3){ const [x, z] = noCaminho(q, t); c.lineTo(X(x), Z(z)); } c.stroke(); };
  for (const [larg, cor, traco] of [[Math.max(10, 7*k), 'rgba(60,40,20,.45)'], [Math.max(6, 4.6*k), '#ecd39c'], [2*u, '#b48f57', [7*u, 9*u]]]){
    c.strokeStyle = cor; c.lineWidth = larg; c.setLineDash(traco || []); for (const q of CAMINHOS) trilha(q); }
  c.setLineDash([]);
  // cidade: praça de pedra com muralha e portões nos caminhos
  const px0 = X(PRACA.x), pz0 = Z(PRACA.z), pr = PRACA.r*k;
  sombra(px0 + 5*u, pz0 + 7*u, pr*1.04, pr*1.04);
  const g = c.createRadialGradient(px0, pz0, pr*.2, px0, pz0, pr); g.addColorStop(0, '#e6d8b6'); g.addColorStop(1, '#c2ac84'); disco(px0, pz0, pr, g);
  c.strokeStyle = 'rgba(110,88,60,.35)'; c.lineWidth = 1.5*u; for (const f of [.45, .66, .84]){ c.beginPath(); c.arc(px0, pz0, pr*f, 0, 7); c.stroke(); }
  c.lineCap = 'butt';
  const saidas = CAMINHOS.map(q => { const [x, z] = noCaminho(q, q.saida); return Math.atan2(Z(z) - pz0, X(x) - px0); }).sort((a, b) => a - b);
  saidas.forEach((a, i) => { const b = i + 1 < saidas.length ? saidas[i+1] : saidas[0] + Math.PI*2, abre = 9*u/pr;
    for (const [lw, cor] of [[11*u, '#5d5262'], [6*u, '#b9aebc']]){ c.strokeStyle = cor; c.lineWidth = lw; c.beginPath(); c.arc(px0, pz0, pr, a + abre, b - abre); c.stroke(); }
    for (const t of [a - abre, a + abre]){ const x = px0 + Math.cos(t)*pr, y = pz0 + Math.sin(t)*pr; disco(x, y, 8*u, '#5d5262'); disco(x, y - 3*u, 6.5*u, '#7b3f9c'); } });
  // casas com telhado de duas águas
  for (const q of [...CASAS].sort((a, b) => a.z - b.z)){ const w = q.w*k*1.08, dp = q.d*k*1.08; c.save(); c.translate(X(q.x), Z(q.z)); c.rotate(-q.rot);
    c.fillStyle = 'rgba(30,15,20,.3)'; c.fillRect(-w/2 + 4*u, -dp/2 + 5*u, w, dp); c.fillStyle = '#efe0c0'; c.fillRect(-w/2, -dp/2, w, dp);
    c.fillStyle = '#d3603f'; c.fillRect(-w/2 - u, -dp/2 - u, w + 2*u, dp/2 + u); c.fillStyle = '#9c3a26'; c.fillRect(-w/2 - u, 0, w + 2*u, dp/2 + u); c.fillStyle = '#f0a37a'; c.fillRect(-w/2 - u, -u, w + 2*u, 2*u); c.restore(); }
  // fonte
  disco(X(0), Z(23.5), 2.8*k + 2*u, '#6f6272'); disco(X(0), Z(23.5), 2.4*k, '#58c3ee'); disco(X(0), Z(23.5), .8*k, '#eafaff');
  // castelo visto de cima e um pouco de frente: muralha, salão, torres com telhado pontudo
  const bloco = (x, z, w, dp, alto, parede, teto) => { const a = X(x), b = Z(z), ww = w*k, dd = dp*k, h = alto*k; c.fillStyle = 'rgba(30,15,40,.3)'; c.fillRect(a + h*.5, b, ww, dd + h*.3);
    c.fillStyle = parede; c.fillRect(a, b - h, ww, dd + h); c.fillStyle = teto; c.fillRect(a, b - h, ww, dd); };
  bloco(-15, -47, 30, 26, 5, '#8d819c', '#c3b9cd');
  { const a = X(-12), m = X(0), b = X(12), t = Z(-46) - 9*k, f = Z(-25) - 9*k; poly([[a, t], [m, t - 3*k], [m, f - 3*k], [a, f]], '#7a55b8'); poly([[m, t - 3*k], [b, t], [b, f], [m, f - 3*k]], '#4d3184'); poly([[a, f], [m, f - 3*k], [b, f], [b, f + 4*k], [a, f + 4*k]], '#d5cbe0'); }
  c.fillStyle = '#2a1636'; c.beginPath(); c.arc(X(0), Z(-25) - 5*k, 3*k, Math.PI, 0); c.lineTo(X(3), Z(-25) - 3*k); c.lineTo(X(-3), Z(-25) - 3*k); c.fill();
  poly([[X(-6), Z(-21)], [X(6), Z(-21)], [X(9), Z(2)], [X(-9), Z(2)]], '#d9d0e2'); c.strokeStyle = '#9d91ad'; c.lineWidth = 1.6*u; for (let z = -19; z < 2; z += 3){ const m = 6 + (z + 21)/23*3; c.beginPath(); c.moveTo(X(-m), Z(z)); c.lineTo(X(m), Z(z)); c.stroke(); }
  for (const [tx, tz] of [[-15,-47],[15,-47],[-15,-22],[15,-22],...TORRES].sort((a, b) => a[1] - b[1])){ const x = X(tx), y = Z(tz), r = 3.4*k, h = 11*k;
    sombra(x + r, y + r*.3, r*1.5, r*.7); c.fillStyle = '#b4a9c0'; c.fillRect(x - r, y - h, r*2, h); c.fillStyle = '#857a95'; c.fillRect(x, y - h, r, h);
    poly([[x - r*1.35, y - h], [x, y - h - r*2.6], [x, y - h]], '#8a63c9'); poly([[x, y - h - r*2.6], [x + r*1.35, y - h], [x, y - h]], '#54358f');
    c.fillStyle = '#ffd27a'; c.fillRect(x - r*.18, y - h*.65, r*.36, r*.7); }
  // nuvens fofas na borda do mapa
  const meio = W/2, raio = (v.span/2)*k;
  for (let i = 0; i < 150; i++){ const lado = i % 4, t = -raio + 2*raio*((i/4|0) + hash(i, 3))/38, fora = raio*(.99 + hash(i, 7)*.07), x = meio + (lado < 2 ? t : lado === 2 ? -fora : fora), y = meio + (lado > 1 ? t : lado ? fora : -fora), r = raio*(.035 + hash(i, 11)*.045);
    const gr = c.createRadialGradient(x, y, r*.2, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.93)'); gr.addColorStop(.6, 'rgba(236,240,252,.7)'); gr.addColorStop(1, 'rgba(230,235,250,0)'); disco(x, y, r, gr); }
  const made = { art, x0, z0, size };
  if (bases.size > 4) bases.delete(bases.keys().next().value);
  bases.set(key, made); return made;
}
// ícones: medalhão com desenho
export function icone(c, tipo, x, y, r){
  const fundo = { castelo:'#5b3a94', masmorra:'#8b2fd0', bau:'#c98a1b', chefe:'#c22f45', marca:'#e8435a', portao:'#6b5334' }[tipo] || '#333';
  c.save(); c.translate(x, y); c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.arc(1, 2, r, 0, 7); c.fill();
  c.fillStyle = fundo; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); c.lineWidth = r*.16; c.strokeStyle = '#ffe7a8'; c.stroke();
  c.fillStyle = '#fff'; const q = r*.1;
  const rect = (a, b, w, h) => c.fillRect(a*q, b*q, w*q, h*q);
  if (tipo === 'castelo'){ rect(-6,-2,3,7); rect(3,-2,3,7); rect(-3,0,6,5); rect(-6,-5,1,3); rect(-4,-5,1,3); rect(3,-5,1,3); rect(5,-5,1,3); rect(-1,-3,2,3); c.fillStyle = fundo; rect(-1,2,2,3); }
  else if (tipo === 'masmorra'){ c.beginPath(); c.moveTo(-5*q, 5*q); c.lineTo(-5*q, -q); c.arc(0, -q, 5*q, Math.PI, 0); c.lineTo(5*q, 5*q); c.fill(); c.fillStyle = fundo; c.beginPath(); c.moveTo(-2.5*q, 5*q); c.lineTo(-2.5*q, 0); c.arc(0, 0, 2.5*q, Math.PI, 0); c.lineTo(2.5*q, 5*q); c.fill(); }
  else if (tipo === 'bau'){ rect(-5,-1,10,6); c.beginPath(); c.arc(0, -q, 5*q, Math.PI, 0); c.fill(); c.fillStyle = fundo; rect(-5,-1.5,10,1); rect(-1,-2,2,3); }
  else if (tipo === 'chefe'){ c.beginPath(); c.arc(0, -q, 5*q, 0, 7); c.fill(); rect(-3,2,6,4); c.fillStyle = fundo; for (const s of [-2,2]){ c.beginPath(); c.arc(s*q, -q, 1.5*q, 0, 7); c.fill(); } rect(-.5,4,1,2); }
  else if (tipo === 'marca'){ rect(-4,-6,1.5,12); c.beginPath(); c.moveTo(-2.5*q, -6*q); c.lineTo(6*q, -3*q); c.lineTo(-2.5*q, 0); c.fill(); }
  c.restore();
}
// nome em uma faixa de pergaminho
function faixa(c, texto, x, y, tam, fundo = '#f3e0b5', tinta = '#3f2414'){
  c.font = `900 ${tam}px Nunito, system-ui, sans-serif`; const w = c.measureText(texto).width + tam*1.3, h = tam*1.75;
  const forma = (dx, dy) => { c.beginPath(); c.moveTo(x - w/2 - tam*.6 + dx, y - h/2 + dy); c.lineTo(x + w/2 + tam*.6 + dx, y - h/2 + dy); c.lineTo(x + w/2 + dx, y + dy); c.lineTo(x + w/2 + tam*.6 + dx, y + h/2 + dy); c.lineTo(x - w/2 - tam*.6 + dx, y + h/2 + dy); c.lineTo(x - w/2 + dx, y + dy); c.closePath(); };
  forma(tam*.15, tam*.22); c.fillStyle = 'rgba(20,10,20,.35)'; c.fill(); forma(0, 0); c.fillStyle = fundo; c.fill(); c.lineWidth = tam*.13; c.strokeStyle = '#7a5530'; c.stroke();
  c.fillStyle = tinta; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(texto, x, y + tam*.06);
}
function rotulo(c, texto, x, y, tam, cor = '#fff8e2'){
  c.font = `900 ${tam}px Nunito, system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  c.lineWidth = tam*.3; c.strokeStyle = 'rgba(30,18,10,.85)'; c.strokeText(texto, x, y); c.fillStyle = cor; c.fillText(texto, x, y);
}
export function drawFull(ctx, info, modo){
  if (modo === 'mundo') return draw(ctx, info, 0, 0, WORLD*2, 320);
  const W = ctx.canvas.width, v = vistaDe(modo, info), t = pintura(v), k = W/v.span, U = W/600;
  const X = x => (x - v.x)*k + W/2, Z = z => (z - v.z)*k + W/2, dentro = (x, z) => X(x) > 10 && Z(z) > 10 && X(x) < W - 10 && Z(z) < W - 10;
  const s = t.art.width/t.size;
  ctx.drawImage(t.art, (v.x - v.span/2 - t.x0)*s, (v.z - v.span/2 - t.z0)*s, v.span*s, v.span*s, 0, 0, W, W);
  // nomes das regiões
  if (modo === 'reino') for (const [id, x, z] of [['floresta',-22,128],['deserto',128,8],['neve',0,-128],['vulcao',-128,8],['pantano',102,128]]) faixa(ctx, AREAS[id].nome, Math.max(95*U, Math.min(W - 95*U, X(x))), Z(z), 13*U);
  faixa(ctx, 'Cidade de Aurora', X(0), Z(-68), 15*U, '#5b3a94', '#ffe9a0');
  const r = 12*U;
  rotulo(ctx, 'Lojas', X(0), Z(-14), 12*U);
  for (const d of DUNGEONS) if (dentro(d.x, d.z)){ icone(ctx, 'masmorra', X(d.x), Z(d.z), r); rotulo(ctx, `Nv ${d.lv}`, X(d.x), Z(d.z) + r*1.8, 11*U, '#e9c4ff'); }
  for (const [x, z] of CHESTS) if (known(x,z) && dentro(x,z)) icone(ctx, 'bau', X(x), Z(z), r*.8);
  for (const [, x, z] of info.bosses) if (known(x,z) && dentro(x,z)) icone(ctx, 'chefe', X(x), Z(z), r);
  const ponto = (x, z, raio, cor) => { ctx.beginPath(); ctx.arc(X(x), Z(z), raio*U, 0, 7); ctx.fillStyle = cor; ctx.fill(); ctx.lineWidth = 2*U; ctx.strokeStyle = '#1b1028'; ctx.stroke(); };
  if (modo === 'perto') for (const e of info.enemies) if (known(e.x,e.z) && dentro(e.x,e.z)) ponto(e.x, e.z, e.boss ? 8 : 4.5, '#ff5468');
  for (const p of info.others || []) if (dentro(p.x,p.z)) ponto(p.x, p.z, 6, data.clan && p.clanId === data.clan.id ? '#5ef0a0' : '#5ac8ff');
  const w = info.way;
  if (w){ ctx.strokeStyle = '#e8435a'; ctx.lineWidth = 3.5*U; ctx.setLineDash([9*U, 7*U]); ctx.beginPath(); ctx.moveTo(X(info.x), Z(info.z)); ctx.lineTo(X(w.x), Z(w.z)); ctx.stroke(); ctx.setLineDash([]);
    ctx.beginPath(); ctx.arc(X(w.x), Z(w.z), r*1.55, 0, 7); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3*U; ctx.stroke(); if (w.id === 'ponto') icone(ctx, 'marca', X(w.x), Z(w.z), r); }
  // você: seta apontando para onde olha
  ctx.save(); ctx.translate(Math.max(12, Math.min(W - 12, X(info.x))), Math.max(12, Math.min(W - 12, Z(info.z)))); ctx.rotate(Math.PI - info.yaw); const a = 13*U;
  ctx.beginPath(); ctx.moveTo(0, -a); ctx.lineTo(a*.75, a*.8); ctx.lineTo(0, a*.35); ctx.lineTo(-a*.75, a*.8); ctx.closePath(); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 3*U; ctx.strokeStyle = '#1b1028'; ctx.stroke(); ctx.restore();
  // moldura e rosa dos ventos
  ctx.strokeStyle = '#d9b45c'; ctx.lineWidth = 8*U; ctx.strokeRect(4*U, 4*U, W - 8*U, W - 8*U);
  ctx.fillStyle = '#1b1028cc'; ctx.beginPath(); ctx.arc(W - 34*U, 34*U, 20*U, 0, 7); ctx.fill(); rotulo(ctx, 'N', W - 34*U, 34*U, 16*U, '#ffe9a0');
}

function star(c, x, y, r){ c.beginPath(); for (let i = 0; i < 10; i++){ const a = i*Math.PI/5 - Math.PI/2, k = i % 2 ? r*.45 : r; c.lineTo(x + Math.cos(a)*k, y + Math.sin(a)*k); } c.closePath(); c.fill(); }
