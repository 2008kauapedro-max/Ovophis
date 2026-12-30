// Cavernas das quatro masmorras: três câmaras de pedra ligadas por túneis, cada uma com o seu bando.
import * as THREE from 'three';
import { fire, dropFire } from './fogo.js';
import { CAVERNA, noCaverna } from './salaoarea.js';
export { CAVERNA, noCaverna };

const X = CAVERNA.x, Z = CAVERNA.z;
// câmaras (centro e raio) e os túneis que ligam uma na outra; z menor = mais fundo
export const CAMARAS = [{ x:0, z:-11, r:11 }, { x:9, z:-40, r:13 }, { x:-3, z:-72, r:15 }];
const TUNEIS = [[0,-18, 9,-34], [9,-48, -3,-62]];
export const ENTRADA = { x:X, z:Z - 6 }, SAIDA = { x:X, z:Z - 1.5 };
const TEMAS = {
  mata:{ cristal:0x4dff8a, chao:0x26301f, pedra:0x3b4232, luz:0x66ff99 },
  areia:{ cristal:0xffb020, chao:0x4a3820, pedra:0x6a5232, luz:0xffc060 },
  gelo:{ cristal:0x59d6ff, chao:0x22323f, pedra:0x46606e, luz:0x8fe0ff },
  lava:{ cristal:0xff4a12, chao:0x241412, pedra:0x3a2420, luz:0xff6a2a },
};
// quanto falta para sair de dentro da pedra (negativo = no vazio da caverna)
function fora(x, z){
  let d = Math.min(...CAMARAS.map(c => Math.hypot(x - c.x, z - c.z) - c.r));
  for (const [ax, az, bx, bz] of TUNEIS){ const vx = bx - ax, vz = bz - az, t = THREE.MathUtils.clamp(((x-ax)*vx + (z-az)*vz)/(vx*vx + vz*vz), 0, 1); d = Math.min(d, Math.hypot(x - ax - vx*t, z - az - vz*t) - 3.6); }
  return d;
}
// câmara onde a pessoa está (o túnel conta como a câmara de trás)
export const camaraDe = (x, z) => { const lx = x - X, lz = z - Z; const i = CAMARAS.findIndex(c => Math.hypot(lx - c.x, lz - c.z) < c.r); return i; };

let semente = 1; const rnd = () => (semente = (semente*16807) % 2147483647)/2147483647;
function canvasTex(size, draw, rep){ const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.colorSpace = THREE.SRGBColorSpace; return t; }
const terra = (x, S) => { x.fillStyle = '#b8b8b8'; x.fillRect(0,0,S,S);
  for (let i = 0; i < 2600; i++){ const v = 110 + rnd()*140; x.fillStyle = `rgba(${v},${v},${v},${.25 + rnd()*.4})`; x.beginPath(); x.ellipse(rnd()*S, rnd()*S, 1 + rnd()*7, 1 + rnd()*5, rnd()*3, 0, 7); x.fill(); } };
let halo = null;
function brilho(color, size, op){ halo ||= canvasTex(64, x => { const g = x.createRadialGradient(32,32,0,32,32,32); g.addColorStop(0,'rgba(255,255,255,1)'); g.addColorStop(1,'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0,0,64,64); }, 1);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map:halo, color, transparent:true, opacity:op, depthWrite:false, blending:THREE.AdditiveBlending })); s.scale.setScalar(size); return s; }

export function criarCaverna(scene){
  const g = new THREE.Group(); g.position.set(X, 0, Z); g.visible = false; scene.add(g);
  const solids = [], luzes = [];
  semente = 7;
  const matChao = new THREE.MeshStandardMaterial({ map:canvasTex(512, terra, 14), roughness:.95 });
  const chao = new THREE.Mesh(new THREE.PlaneGeometry(90, 110).rotateX(-Math.PI/2), matChao); chao.position.set(0, 0, -40); chao.receiveShadow = true; g.add(chao);
  // paredes: blocos de pedra em volta de tudo que é vazio
  const pontos = [];
  for (let z = 6; z >= -93; z -= 2.3) for (let x = -26; x <= 30; x += 2.3){
    const px = x + (rnd() - .5)*.7, pz = z + (rnd() - .5)*.7, d = fora(px, pz);
    if (d > .7 && d < 4.4) pontos.push([px, pz, d]);
  }
  const matPedra = new THREE.MeshStandardMaterial({ map:canvasTex(256, terra, 2), roughness:.9, flatShading:true });
  const pedras = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), matPedra, pontos.length), m = new THREE.Object3D();
  pontos.forEach(([x, z, d], i) => {
    const h = 2.2 + rnd()*2.2 + Math.max(0, d - 1.5)*.9;
    m.position.set(x, h*.55, z); m.rotation.set(rnd()*.5, rnd()*6.3, rnd()*.5); m.scale.set(1.5 + rnd()*.5, h, 1.5 + rnd()*.5); m.updateMatrix(); pedras.setMatrixAt(i, m.matrix);
    if (d < 2.9) solids.push({ x:X + x, z:Z + z, r:1.35, nocam:true });
  });
  pedras.receiveShadow = true; g.add(pedras);
  // cristais encostados nas paredes: é deles que vem a cor do lugar
  const matCristal = new THREE.MeshStandardMaterial({ color:0x222222, emissive:0xffffff, emissiveIntensity:1.6, roughness:.25, flatShading:true });
  const cacho = new THREE.OctahedronGeometry(.34, 0).scale(1, 2.6, 1), halos = [];
  CAMARAS.forEach((c, i) => {
    const n = 5 + i;
    for (let k = 0; k < n; k++){
      const a = k/n*6.283 + .5 + i, x = c.x + Math.sin(a)*(c.r - .2), z = c.z + Math.cos(a)*(c.r - .2);
      if (fora(x, z) < -1.2) continue;   // boca de túnel: não tapa a passagem
      for (let j = 0; j < 3; j++){ const q = new THREE.Mesh(cacho, matCristal); q.position.set(x + (rnd()-.5)*1.3, .35 + rnd()*.4, z + (rnd()-.5)*1.3); q.rotation.set((rnd()-.5)*.9, rnd()*6, (rnd()-.5)*.9); q.scale.setScalar(.6 + rnd()*.9); g.add(q); }
      const h = brilho(0xffffff, 4.5, .28); h.position.set(x, 1, z); g.add(h); halos.push(h);
    }
    const l = new THREE.PointLight(0xffffff, 60, c.r*2.6, 1.4); l.position.set(c.x, 6.5, c.z); g.add(l); luzes.push(l);
  });
  // tocha na entrada e arco da saída
  for (const lado of [-1, 1]){
    const pe = new THREE.Mesh(new THREE.CylinderGeometry(.09, .12, 1.8, 6), new THREE.MeshStandardMaterial({ color:0x3a2616 })); pe.position.set(lado*3.2, .9, -3); g.add(pe);
    fire(g, lado*3.2, 1.75, -3, .6, 1); const h = brilho(0xff8a2a, 3, .35); h.position.set(lado*3.2, 2.1, -3); g.add(h);
  }
  const arco = new THREE.Mesh(new THREE.TorusGeometry(1.7, .14, 8, 24, Math.PI), new THREE.MeshBasicMaterial({ color:0x8fb4d8, transparent:true, opacity:.4, depthWrite:false })); arco.position.set(0, .1, 0); g.add(arco);

  let tema = null, escuro = false;
  function pinta(){
    const t = TEMAS[tema]; if (!t) return;
    matChao.color.set(t.chao).multiplyScalar(escuro ? 1.7 : 3); matPedra.color.set(t.pedra).multiplyScalar(escuro ? 2.4 : 2.6);
    matCristal.emissive.set(t.cristal); for (const h of halos) h.material.color.set(t.cristal);
    luzes.forEach(l => { l.color.set(t.luz); l.intensity = escuro ? 70 : 30; });
  }
  return { group:g, solids, on:false, d:null,
    abrir(d){ this.d = d; tema = d.id; pinta(); },
    escurece(on){ if (on !== escuro){ escuro = on; pinta(); } },
    camaraDe,
    // a câmera não entra na pedra: puxa para perto da pessoa até sair da parede
    camera(cam, p){
      let k = 1; const lx = cam.x - X, lz = cam.z - Z, px = p.x - X, pz = p.z - Z;
      while (k > .15 && fora(px + (lx - px)*k, pz + (lz - pz)*k) > -.3) k -= .05;
      cam.x = X + px + (lx - px)*k; cam.z = Z + pz + (lz - pz)*k; cam.y = Math.min(cam.y, 9);
    },
    dispose(){ dropFire(g); },
  };
}
