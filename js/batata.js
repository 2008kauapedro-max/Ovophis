// PC fraco: tira as texturas e deixa cada peça numa cor chapada ("de massinha"). Guarda tudo para devolver depois.
import * as THREE from 'three';

const guardado = new Map(), simples = new WeakMap(), media = new WeakMap();
const ehCanvas = img => typeof HTMLCanvasElement !== 'undefined' && img instanceof HTMLCanvasElement;
function desenha(img, lado){ const c = document.createElement('canvas'); c.width = c.height = lado; const x = c.getContext('2d', { willReadFrequently:lado === 1 }); x.drawImage(img, 0, 0, lado, lado); return c; }
// textura desenhada pelo jogo (chão, muro, calçamento): vira uma cor só
function corMedia(t){
  if (!media.has(t)){ const d = desenha(t.image, 1).getContext('2d').getImageData(0,0,1,1).data;
    media.set(t, new THREE.Color().setRGB(d[0]/255, d[1]/255, d[2]/255, t.colorSpace || THREE.SRGBColorSpace)); }
  return media.get(t);
}
// textura de modelo: fica minúscula, mantendo as manchas de cor (olho, roupa, pele) e sem detalhe nenhum
function miniatura(t){
  if (!simples.has(t)){
    const n = new THREE.CanvasTexture(desenha(t.image, 32));
    for (const k of ['wrapS','wrapT','flipY','colorSpace','channel']) n[k] = t[k];
    n.offset.copy(t.offset); n.repeat.copy(t.repeat); n.center.copy(t.center); n.rotation = t.rotation; n.anisotropy = 1;
    simples.set(t, n);
  }
  return simples.get(t);
}
function achata(m){
  if (guardado.has(m) || !(m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial)) return;
  const antes = { map:m.map, color:m.color.clone(), metalness:m.metalness, roughness:m.roughness };
  guardado.set(m, antes);
  if (m.metalness !== undefined){ m.metalness = 0; m.roughness = 1; }
  const t = m.map;
  if (t?.image && !t.isCompressedTexture){
    try {
      if (ehCanvas(t.image) && !m.alphaTest && !m.transparent){ m.color.multiply(corMedia(t)); m.map = null; }
      else m.map = miniatura(t);
    } catch (e) { m.map = t; }
  }
  m.needsUpdate = true;
}
let ligado = false;
export function batata(scene, on){
  if (on){ ligado = true; scene.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) achata(m); }); return; }
  if (!ligado) return;
  ligado = false;
  for (const [m, a] of guardado){ m.map = a.map; m.color.copy(a.color); if (a.metalness !== undefined){ m.metalness = a.metalness; m.roughness = a.roughness; } m.needsUpdate = true; }
  guardado.clear();
}
