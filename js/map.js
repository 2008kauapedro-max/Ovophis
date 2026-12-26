// Mapa com névoa: preto onde ainda não passou; cores de cada ambiente e bolinhas para as árvores.
import { AREAS, WORLD, CHUNK, colorAt, ground, planChunk } from './world.js';
import { data } from './save.js';
import * as THREE from 'three';

const CELL = 8, N = Math.ceil(WORLD*2/CELL), PX = 2;   // PX = unidades do mundo por pixel
const seen = new Uint8Array(N*N); for (let i = 0; i < data.seen.length && i < seen.length; i++) seen[i] = data.seen[i] === '1';
const fog = document.createElement('canvas'); fog.width = fog.height = WORLD*2/PX; const fx = fog.getContext('2d');
fx.fillStyle = '#000'; fx.fillRect(0,0,fog.width,fog.height);
const clearCell = (i, j) => fx.clearRect(i*CELL/PX - 1, j*CELL/PX - 1, CELL/PX + 2, CELL/PX + 2);
seen.forEach((v,k) => v && clearCell(k%N, (k/N)|0));

export function reveal(x, z){
  let changed = false; const R = 26;
  for (let i = Math.floor((x-R+WORLD)/CELL); i <= (x+R+WORLD)/CELL; i++) for (let j = Math.floor((z-R+WORLD)/CELL); j <= (z+R+WORLD)/CELL; j++){
    if (i < 0 || j < 0 || i >= N || j >= N || seen[j*N+i]) continue;
    if (Math.hypot((i+.5)*CELL-WORLD-x, (j+.5)*CELL-WORLD-z) > R) continue;
    seen[j*N+i] = 1; clearCell(i,j); changed = true;
  }
  if (changed) data.seen = Array.from(seen, v => v ? '1' : '0').join('');
}
const known = (x, z) => !!seen[Math.floor((z+WORLD)/CELL)*N + Math.floor((x+WORLD)/CELL)];

let art = null;
function paint(){
  art = document.createElement('canvas'); art.width = art.height = WORLD*2/PX; const c = art.getContext('2d');
  const img = c.createImageData(art.width, art.height), col = new THREE.Color();
  for (let j = 0; j < art.height; j++) for (let i = 0; i < art.width; i++){
    const x = i*PX - WORLD, z = j*PX - WORLD; colorAt(x,z,col); col.convertLinearToSRGB();
    const h = ground(x,z), light = 1 + Math.max(-.35, Math.min(.35, (h - ground(x+2,z+2))*.11)) + h*.004, k = (j*art.width + i)*4;
    img.data[k] = col.r*255*light; img.data[k+1] = col.g*255*light; img.data[k+2] = col.b*255*light; img.data[k+3] = 255;
  }
  c.putImageData(img, 0, 0);
  const n = WORLD/CHUNK;
  for (let cx = -n; cx < n; cx++) for (let cz = -n; cz < n; cz++){
    const p = planChunk(cx,cz);
    for (const l of p.lavas){ c.fillStyle = '#ff7a1a'; c.beginPath(); c.arc((l.x+WORLD)/PX, (l.z+WORLD)/PX, l.r/PX, 0, 7); c.fill(); }
    for (const q of p.props){ const tree = q.name.startsWith('tree'); c.fillStyle = tree ? AREAS[p.biome].tree : '#77706a';
      c.beginPath(); c.arc((q.x+WORLD)/PX, (q.z+WORLD)/PX, tree ? 1.3 : .8, 0, 7); c.fill(); }
  }
  c.fillStyle = '#b5543a'; for (const [x,z] of [[0,-22],[-14,-12],[14,-12],[-19,7],[-12,17],[13,15],[20,6],[-23,-8],[23,-9],[8.5,-6.5]]) c.fillRect((x+WORLD)/PX-2, (z+WORLD)/PX-2, 4, 4);
}
// desenha o pedaço do mundo centrado em (cx,cz) com "span" unidades de lado
function draw(ctx, info, cx, cz, span){
  if (!art) paint();
  const W = ctx.canvas.width, k = W/span, sx = (cx - span/2 + WORLD)/PX, sz = (cz - span/2 + WORLD)/PX, s = span/PX;
  ctx.fillStyle = '#000'; ctx.fillRect(0,0,W,W);
  ctx.drawImage(art, sx, sz, s, s, 0, 0, W, W); ctx.drawImage(fog, sx, sz, s, s, 0, 0, W, W);
  const X = x => (x - cx)*k + W/2, Z = z => (z - cz)*k + W/2;
  const dot = (x,z,r,c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(X(x), Z(z), r*W/220, 0, 7); ctx.fill(); };
  for (const n of info.npcs) if (known(n.x,n.z)) dot(n.x, n.z, 5, '#ffd666');
  if (span < 200) for (const e of info.enemies) if (known(e.x,e.z)) dot(e.x, e.z, e.boss ? 8 : 4, '#ff5468');
  for (const p of info.others || []) dot(p.x, p.z, 5, data.clan && p.clanId === data.clan.id ? '#5ef0a0' : '#5ac8ff');
  ctx.fillStyle = '#ff3b55'; ctx.font = `${W/22}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const [,x,z] of info.bosses) if (known(x,z)) star(ctx, X(x), Z(z), ctx.canvas.width/45);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = W/110; ctx.beginPath(); ctx.moveTo(X(info.x), Z(info.z)); ctx.lineTo(X(info.x) + Math.sin(info.yaw)*W*.07, Z(info.z) + Math.cos(info.yaw)*W*.07); ctx.stroke();
  if (info.way){ ctx.strokeStyle = '#ff5468'; ctx.lineWidth = 3; ctx.setLineDash([8,6]); ctx.beginPath(); ctx.moveTo(X(info.x), Z(info.z)); ctx.lineTo(X(info.way.x), Z(info.way.z)); ctx.stroke(); ctx.setLineDash([]); dot(info.way.x, info.way.z, 8, '#ff5468'); }
  dot(info.x, info.z, 6, '#fff');
  if (span > 200){ ctx.fillStyle = '#fff'; ctx.font = `900 ${W/18}px sans-serif`; for (const [t,x,y] of [['N',W/2,W*.04],['S',W/2,W*.96],['L',W*.96,W/2],['O',W*.04,W/2]]) ctx.fillText(t,x,y); }
}
export const drawMini = (ctx, info) => draw(ctx, info, info.x, info.z, 110);
export const drawFull = (ctx, info) => draw(ctx, info, 0, 0, WORLD*2);

function star(c, x, y, r){ c.beginPath(); for (let i = 0; i < 10; i++){ const a = i*Math.PI/5 - Math.PI/2, k = i % 2 ? r*.45 : r; c.lineTo(x + Math.cos(a)*k, y + Math.sin(a)*k); } c.closePath(); c.fill(); }
