// Régua de direções no alto da tela: mostra para onde a câmera olha, onde você está e onde ficam as coisas.
// No mapa, +z é o SUL e +x é o LESTE.
const NAMES = ['N','NE','L','SE','S','SO','O','NO'];
const HALF = 100;   // graus visíveis para cada lado
const bearing = (dx, dz) => (Math.atan2(dx, -dz)*180/Math.PI + 360) % 360;
const delta = (a, b) => ((a - b + 540) % 360) - 180;
// "Sul 6 · Leste 3": cada número é um quadrado de 10 passos a partir do centro da vila
export function whereText(x, z){
  const n = Math.round(-z/10), e = Math.round(x/10), out = [];
  if (n) out.push(`${n > 0 ? 'Norte' : 'Sul'} ${Math.abs(n)}`);
  if (e) out.push(`${e > 0 ? 'Leste' : 'Oeste'} ${Math.abs(e)}`);
  return out.join(' · ') || 'Centro da vila';
}
const FULL = { N:'Norte', NE:'Nordeste', L:'Leste', SE:'Sudeste', S:'Sul', SO:'Sudoeste', O:'Oeste', NO:'Noroeste' };
// "olhe para Sul, puxando um pouco pro Sudoeste (SO)"
export function heading(fx, fz, tx, tz){
  const b = bearing(tx - fx, tz - fz), i = Math.round(b/45) % 8, off = delta(b, i*45), main = NAMES[i];
  if (Math.abs(off) < 11) return `${FULL[main]} (${main})`;
  const next = NAMES[(i + (off > 0 ? 1 : 7)) % 8];
  return `${FULL[main]} (${main}), puxando um pouco pro ${FULL[next]} (${next})`;
}
const ICON = {
  alvo(c, x, y){ c.fillStyle = '#ff5468'; c.beginPath(); c.moveTo(x, y+8); c.lineTo(x-6, y-2); c.arc(x, y-2, 6, Math.PI, 0); c.closePath(); c.fill(); c.stroke(); },
  casa(c, x, y){ c.fillStyle = '#ffd666'; c.beginPath(); c.moveTo(x-8,y); c.lineTo(x,y-8); c.lineTo(x+8,y); c.lineTo(x+5.5,y); c.lineTo(x+5.5,y+7); c.lineTo(x-5.5,y+7); c.lineTo(x-5.5,y); c.closePath(); c.fill(); },
  amigo(c, x, y){ c.fillStyle = '#4aa8ff'; c.beginPath(); c.arc(x, y, 5.5, 0, 7); c.fill(); c.stroke(); },
  grupo(c, x, y){ c.fillStyle = '#ffd23e'; c.beginPath(); c.arc(x, y, 5.5, 0, 7); c.fill(); c.stroke(); },
  outro(c, x, y){ c.fillStyle = '#c9c4e4'; c.beginPath(); c.arc(x, y, 3.5, 0, 7); c.fill(); },
  clan(c, x, y, color){ c.fillStyle = color; c.beginPath(); c.moveTo(x-6,y-7); c.lineTo(x+6,y-7); c.lineTo(x+6,y); c.lineTo(x,y+8); c.lineTo(x-6,y); c.closePath(); c.fill(); c.stroke(); },
};
export function drawCompass(cv, { x, z, yaw, marks }){
  const k = Math.min(2, devicePixelRatio), W = cv.clientWidth, H = cv.clientHeight; if (!W) return;
  if (cv.width !== Math.round(W*k)){ cv.width = Math.round(W*k); cv.height = Math.round(H*k); }
  const c = cv.getContext('2d'); c.setTransform(k,0,0,k,0,0); c.clearRect(0,0,W,H);
  const head = bearing(Math.sin(yaw), Math.cos(yaw)), at = d => W/2 + d/HALF*(W/2 - 6);
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.strokeStyle = '#fff'; c.lineWidth = 1;
  for (let a = 0; a < 360; a += 15){ const d = delta(a, head); if (Math.abs(d) > HALF) continue; const px = at(d), main = a % 45 === 0;
    c.globalAlpha = 1 - Math.abs(d)/HALF*.6; c.fillStyle = '#fff';
    if (main){ c.font = `900 ${a % 90 ? 10 : 14}px Nunito, sans-serif`; c.fillStyle = a === 0 ? '#ff7a7a' : '#fff'; c.fillText(NAMES[a/45], px, 10); }
    else c.fillRect(px - .5, 6, 1, 8); }
  c.globalAlpha = 1; c.strokeStyle = '#120f26'; c.lineWidth = 1.5;
  for (const m of marks){ const dist = Math.hypot(m.x-x, m.z-z); if (dist < 6) continue; const d = delta(bearing(m.x-x, m.z-z), head), px = at(Math.max(-HALF, Math.min(HALF, d)));
    ICON[m.kind](c, px, 24, m.color); c.fillStyle = '#fff'; c.font = '700 8px Nunito, sans-serif'; c.fillText(Math.round(dist/10) || '', px, 37); }
  c.fillStyle = '#ffb52e'; c.beginPath(); c.moveTo(W/2-5,0); c.lineTo(W/2+5,0); c.lineTo(W/2,6); c.fill();
}
