// A pele de cobra solta na floresta (como na série) e o que vem dela:
// o desenho da pele, o gelo que prende o inimigo, o fogo azul gelado e o corpo da serpente dona da pele.
import * as THREE from 'three';
import { glow, ground } from './world.js';
import { makeKind } from './filhote.js';

export const PELE = { x:46, z:118 };

// escamas desenhadas, quase transparentes
function scales(){
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = 'rgba(214,232,240,.55)'; g.fillRect(0, 0, 128, 128); g.strokeStyle = 'rgba(80,120,150,.85)'; g.lineWidth = 2;
  for (let y = 0; y <= 128; y += 16) for (let x = (y/16 % 2)*8; x <= 128; x += 16){ g.beginPath(); g.arc(x, y, 9, 0, Math.PI); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(14, 2); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function criarPele(scene){
  const group = new THREE.Group(), y = ground(PELE.x, PELE.z);
  const pts = []; for (let i = 0; i <= 24; i++){ const k = i/24, x = PELE.x - 5 + k*10, z = PELE.z + Math.sin(k*7.5)*1.6; pts.push(new THREE.Vector3(x, ground(x, z) + .22, z)); }
  const curve = new THREE.CatmullRomCurve3(pts), geo = new THREE.TubeGeometry(curve, 90, .46, 10, false);
  // afina na ponta do rabo e amassa como pele vazia
  const pos = geo.attributes.position, c = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++){ const ring = Math.floor(i/11), u = ring/90; curve.getPointAt(Math.min(1, u), c);
    const r = (1 - u*.85)*(1 + Math.sin(ring*1.7)*.12);
    pos.setXYZ(i, c.x + (pos.getX(i) - c.x)*r, c.y - .2*u + (pos.getY(i) - c.y)*r*.45, c.z + (pos.getZ(i) - c.z)*r); }
  geo.computeVertexNormals();
  const skin = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map:scales(), transparent:true, opacity:.85, side:THREE.DoubleSide, roughness:.25, metalness:.15, emissive:0x24506a, emissiveIntensity:.35 }));
  const halo = glow(0x7fd8ff, 4); halo.position.set(PELE.x, y + .8, PELE.z); halo.material.opacity = .25;
  // facho de luz que aparece quando a cobra está pronta
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(.5, 1.1, 30, 16, 1, true), new THREE.MeshBasicMaterial({ color:0x6fd0ff, transparent:true, opacity:.22, side:THREE.DoubleSide, depthWrite:false, blending:THREE.AdditiveBlending }));
  beam.position.set(PELE.x, y + 15, PELE.z); beam.visible = false;
  group.add(skin, halo, beam); scene.add(group);
  return { group, beam, update(t, ready){ beam.visible = ready; beam.material.opacity = .18 + Math.sin(t*3)*.07; halo.material.opacity = ready ? .45 + Math.sin(t*4)*.15 : .18; } };
}

const ICE = new THREE.IcosahedronGeometry(1, 0);
export function blocoDeGelo(e){
  const m = new THREE.Mesh(ICE, new THREE.MeshBasicMaterial({ color:0x9fe4ff, transparent:true, opacity:.42, depthWrite:false }));
  const s = e.group.scale.x || 1, h = Math.min(e.h, 5);
  m.scale.set(e.r*1.35/s, h*.52/s, e.r*1.35/s); m.position.y = h*.45/s; e.group.add(m); return m;
}

// jato de fogo azul da boca da cobra até o alvo
const jatos = [];
export function fogoGelado(scene, a, b){
  const n = 12;
  for (let i = 0; i < n; i++){ const s = glow(i % 3 ? 0x3fb4ff : 0xd8f6ff, .5 + i*.11); s.visible = false; scene.add(s); jatos.push({ s, a:a.clone(), b:b.clone(), t:-i*.022 }); }
}
export function atualizaFogo(dt){
  for (let i = jatos.length - 1; i >= 0; i--){ const j = jatos[i]; j.t += dt; const k = j.t/.32; if (k < 0) continue;
    if (k >= 1){ j.s.removeFromParent(); j.s.material.dispose(); jatos.splice(i, 1); continue; }
    j.s.visible = true; j.s.position.lerpVectors(j.a, j.b, k); j.s.position.y += Math.sin(k*9 + i)*.2; j.s.material.opacity = 1 - k*.6; }
}

// a serpente azul, dona da pele: corpo da cobra adulta, gigante e azul claro
export function corpoDona(){
  const w = makeKind('adulta', 11); if (!w) return null;
  const group = new THREE.Group(), pose = new THREE.Group(); pose.add(w.group); group.add(pose);
  w.group.traverse(o => { if (o.isMesh){ o.material.color.set(0x9fdcff); o.material.emissive.set(0x1c6ea8); o.material.emissiveIntensity = .55; } });
  let fase = 0, morta = 0, rear = 0, dead = false;
  return { group, busy:false,
    update(t, moving, wind){ const dt = 1/60; fase += dt*(moving ? 11 : 3); w.wave.uTime.value = fase; w.wave.uAmp.value = moving ? .06 : .018;
      rear += ((wind > 0 ? 1 : 0) - rear)*.15; if (dead) morta = Math.min(1, morta + dt*.8);
      pose.rotation.set(-rear*.22, 0, morta*1.35); pose.position.y = -morta*1.4; },
    hit(){}, die(){ dead = true; }, revive(){ dead = false; morta = 0; },
    dispose(){ group.traverse(o => { o.geometry?.dispose(); }); } };
}
