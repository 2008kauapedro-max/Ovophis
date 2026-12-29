// Mapa com névoa: preto onde ainda não passou; cores de cada ambiente e bolinhas para as árvores.
import { AREAS, ZONES, WORLD, CHUNK, PEAKS, PRACA, CAMINHOS, noCaminho, biomeAt, colorAt, ground, terrain as relevo, planChunk } from './world.js';
import { CASAS, TORRES } from './vila.js';
import { DUNGEONS, CHESTS } from './dungeons.js';
import { data } from './save.js';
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
export const drawMini = (ctx, info) => draw(ctx, info, info.x, info.z, 110, 110);
// ---------- mapa grande, desenhado à mão ----------
// 'reino' mostra tudo o que há de principal; 'perto' a volta do jogador; 'mundo' os anéis distantes
const TINTA = { cidade:'#8fc766', floresta:'#5d9c47', deserto:'#e3c27a', neve:'#e9f0f6', vulcao:'#8a5a55', pantano:'#6b8562' };
export const vistaDe = (modo, info) => modo === 'mundo' ? { x:0, z:0, span:WORLD*2 } : modo === 'perto' ? { x:info.x, z:info.z, span:150 } : { x:0, z:0, span:340 };
const bases = new Map();
function pintura(v){
  const gx = Math.round(v.x/10)*10, gz = Math.round(v.z/10)*10, size = v.span*1.2, key = [gx, gz, v.span].join();
  if (bases.has(key)) return bases.get(key);
  const x0 = gx - size/2, z0 = gz - size/2;
  // cores das regiões em baixa resolução: esticadas, as divisas ficam macias
  const N2 = 110, low = document.createElement('canvas'); low.width = low.height = N2; const l = low.getContext('2d'), img = l.createImageData(N2, N2), col = new THREE.Color();
  for (let j = 0; j < N2; j++) for (let i = 0; i < N2; i++){
    const x = x0 + (i+.5)*size/N2, z = z0 + (j+.5)*size/N2, k = (j*N2 + i)*4, h = relevo(x,z), luz = Math.max(.72, Math.min(1.2, 1 + (h - relevo(x+4,z+4))*.05));
    col.set(TINTA[biomeAt(x,z)]); img.data[k] = col.r**(1/2.2)*255*luz; img.data[k+1] = col.g**(1/2.2)*255*luz; img.data[k+2] = col.b**(1/2.2)*255*luz; img.data[k+3] = 255;
  }
  l.putImageData(img, 0, 0);
  const W = 900, art = document.createElement('canvas'); art.width = art.height = W; const c = art.getContext('2d'), k = W/size;
  c.imageSmoothingEnabled = true; c.drawImage(low, 0, 0, W, W);
  const X = x => (x - x0)*k, Z = z => (z - z0)*k, u = Math.max(1, 340/v.span)**.5;   // tamanho dos desenhos
  const poly = (pts, cor) => { c.fillStyle = cor; c.beginPath(); pts.forEach(([a,b], i) => i ? c.lineTo(a,b) : c.moveTo(a,b)); c.fill(); };
  const disco = (x, y, r, cor) => { c.fillStyle = cor; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  // árvores, pedras e lava exatamente onde existem no mundo
  const enfeites = [];
  for (let a = Math.floor(x0/CHUNK); a*CHUNK < x0 + size; a++) for (let b = Math.floor(z0/CHUNK); b*CHUNK < z0 + size; b++){
    const p = planChunk(a, b); for (const q of p.lavas){ disco(X(q.x), Z(q.z), q.r*k + 2, '#5a1d12'); disco(X(q.x), Z(q.z), q.r*k, '#ff8a2a'); }
    let n = 0; for (const q of p.props){ if (q.name.startsWith('bush') || q.name === 'gravestone') continue; if (v.span > 200 && n++ % 2) continue; enfeites.push([q, p.biome]); }
  }
  enfeites.sort((a,b) => a[0].z - b[0].z);
  for (const [q, bio] of enfeites){
    const x = X(q.x), y = Z(q.z), s = 7*u*(.8 + (q.h % 3)*.12);
    disco(x + s*.25, y + s*.1, s*.55, 'rgba(0,0,0,.16)');
    if (q.name.startsWith('rock')) poly([[x - s*.7, y], [x - s*.2, y - s*.7], [x + s*.6, y - s*.3], [x + s*.7, y]], bio === 'vulcao' ? '#4d3a3e' : '#9b9288');
    else if (q.name.includes('dead')){ c.strokeStyle = '#3b2a24'; c.lineWidth = 2*u; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - s*1.3); c.moveTo(x, y - s*.7); c.lineTo(x - s*.5, y - s*1.2); c.moveTo(x, y - s*.9); c.lineTo(x + s*.5, y - s*1.4); c.stroke(); }
    else if (bio === 'neve' || q.name.includes('snow')){ poly([[x - s*.65, y], [x, y - s*1.6], [x + s*.65, y]], '#4f7f86'); poly([[x - s*.28, y - s*.9], [x, y - s*1.6], [x + s*.28, y - s*.9]], '#ffffff'); }
    else { const esc = bio === 'pantano' ? '#2f4a30' : '#2c6330', cla = bio === 'pantano' ? '#4d6b45' : '#4c9140'; disco(x, y - s*.7, s*.68, esc); disco(x - s*.18, y - s*.9, s*.42, cla); }
  }
  // montanhas onde há picos de verdade
  for (const [px, pz, R, H] of PEAKS){ const x = X(px), y = Z(pz), w = R*k*.55, h = H*k*1.25 + 8;
    if (x < -w || y < -h || x > W + w || y > W + h) continue;
    for (const [dx, m] of [[-.55, .65], [.55, .72], [0, 1]]){ const cx = x + dx*w, ww = w*m, hh = h*m, neve = biomeAt(px,pz) === 'neve';
      poly([[cx - ww, y + 4], [cx, y - hh], [cx + ww, y + 4]], '#8d8074'); poly([[cx, y - hh], [cx + ww, y + 4], [cx + ww*.15, y + 4]], '#6f6359');
      poly([[cx - ww*.32, y - hh*.66], [cx, y - hh], [cx + ww*.32, y - hh*.66], [cx + ww*.08, y - hh*.56], [cx - ww*.1, y - hh*.7]], neve || H > 30 ? '#ffffff' : '#d8cdb8'); }
  }
  // praça, caminhos, castelo e casas
  disco(X(PRACA.x), Z(PRACA.z), PRACA.r*k, '#cbbd9c'); c.strokeStyle = '#8a775a'; c.lineWidth = 3; c.stroke();
  c.lineCap = c.lineJoin = 'round';
  for (const [larg, cor] of [[Math.max(8, 7*k), '#7d6440'], [Math.max(4.5, 4.6*k), '#f0dcab']]){ c.strokeStyle = cor; c.lineWidth = larg;
    for (const q of CAMINHOS){ c.beginPath(); for (let t = q.saida - 2; t < size; t += 3){ const [x, z] = noCaminho(q, t); c.lineTo(X(x), Z(z)); } c.stroke(); } }
  for (const q of CASAS){ c.save(); c.translate(X(q.x), Z(q.z)); c.rotate(-q.rot); const w = q.w*k, d = q.d*k; c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(-w/2 + 2, -d/2 + 3, w, d);
    c.fillStyle = '#b84a32'; c.fillRect(-w/2, -d/2, w, d/2); c.fillStyle = '#8e3522'; c.fillRect(-w/2, 0, w, d/2); c.restore(); }
  c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(X(-15) + 4, Z(-47) + 5, 30*k, 49*k);
  c.fillStyle = '#b7adc4'; c.fillRect(X(-15), Z(-47), 30*k, 49*k); c.fillStyle = '#5b3a94'; c.fillRect(X(-14), Z(-46), 28*k, 24*k); c.fillStyle = '#7652b3'; c.fillRect(X(0), Z(-46), 14*k, 24*k);
  c.fillStyle = '#d8d0e0'; c.fillRect(X(-7), Z(2), 14*k, 12*k);
  for (const [tx, tz] of [[-15,-46],[15,-46],[-15,-22],[15,-22],...TORRES]){ disco(X(tx), Z(tz), 3*k + 1, '#8b8098'); disco(X(tx), Z(tz), 2.2*k, '#4a2b80'); }
  disco(X(0), Z(23.5), 2.6*k + 1, '#8a775a'); disco(X(0), Z(23.5), 2*k, '#49b6e8');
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
  // o que ainda não foi explorado fica na penumbra, com bordas macias
  const step = v.span/90, m = document.createElement('canvas'); m.width = m.height = 90; const mc = m.getContext('2d'); mc.fillStyle = 'rgba(24,14,44,.48)';
  for (let j = 0; j < 90; j++) for (let i = 0; i < 90; i++){ const x = v.x - v.span/2 + (i+.5)*step, z = v.z - v.span/2 + (j+.5)*step; if (!known(x,z) && Math.hypot(x - PRACA.x, z - PRACA.z) > PRACA.r + 8) mc.fillRect(i, j, 1, 1); }
  ctx.imageSmoothingEnabled = true; ctx.drawImage(m, 0, 0, W, W);
  // nomes das regiões
  if (modo === 'reino') for (const [id, x, z] of [['floresta',-22,128],['deserto',128,8],['neve',0,-128],['vulcao',-128,8],['pantano',102,128]]) rotulo(ctx, AREAS[id].nome.toUpperCase(), Math.max(95*U, Math.min(W - 95*U, X(x))), Z(z), 15*U);
  rotulo(ctx, 'Cidade de Aurora', X(0), Z(-62), 17*U, '#ffe9a0');
  const r = 12*U;
  icone(ctx, 'castelo', X(0), Z(-30), r*1.35); rotulo(ctx, 'Lojas', X(0), Z(-30) + r*2.1, 11*U);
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
