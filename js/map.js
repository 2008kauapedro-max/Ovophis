// Mapa com névoa: preto onde ainda não passou; cores de cada ambiente e bolinhas para as árvores.
import { AREAS, ZONES, WORLD, CHUNK, colorAt, ground, planChunk } from './world.js';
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
  for (const [x,z] of [[0,-22],[-14,-12],[14,-12],[-19,7],[-12,17],[13,15],[20,6],[-23,-8],[23,-9],[8.5,-6.5]]){ c.fillStyle = '#b5543a'; const s = Math.max(2, 9/px), [u,v] = at(x*1.7,z*1.7); c.fillRect(u - s/2, v - s/2, s, s); }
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
// mapa grande: a região em volta ou o mundo inteiro
export const drawFull = (ctx, info, world) => world ? draw(ctx, info, 0, 0, WORLD*2, 320) : draw(ctx, info, info.x, info.z, 800, 320);

function star(c, x, y, r){ c.beginPath(); for (let i = 0; i < 10; i++){ const a = i*Math.PI/5 - Math.PI/2, k = i % 2 ? r*.45 : r; c.lineTo(x + Math.cos(a)*k, y + Math.sin(a)*k); } c.closePath(); c.fill(); }
