// Parry: o cilindro azul com escudos girando em volta do boneco.
import * as THREE from 'three';

function escudos(){
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const x = c.getContext('2d');
  const um = (px, py, s) => {
    x.save(); x.translate(px, py); x.scale(s, s);
    x.beginPath(); x.moveTo(0,-44); x.lineTo(36,-30); x.quadraticCurveTo(36,22, 0,46); x.quadraticCurveTo(-36,22, -36,-30); x.closePath();
    x.fillStyle = 'rgba(90,180,255,.45)'; x.fill(); x.lineWidth = 7; x.strokeStyle = '#d8f2ff'; x.stroke();
    x.beginPath(); x.moveTo(0,-26); x.lineTo(0,26); x.moveTo(-19,-8); x.lineTo(19,-8); x.lineWidth = 6; x.stroke(); x.restore();
  };
  // parede azul fraca, com os escudos em duas fileiras desencontradas e um aro em cima e embaixo
  const g = x.createLinearGradient(0,0,0,256); g.addColorStop(0,'rgba(60,150,255,0)'); g.addColorStop(.5,'rgba(60,150,255,.22)'); g.addColorStop(1,'rgba(60,150,255,.4)');
  x.fillStyle = g; x.fillRect(0,0,512,256);
  for (let i = 0; i < 4; i++){ um(64 + i*128, 82, 1); um(128 + i*128, 178, .8); }
  um(0, 178, .8);
  x.fillStyle = '#bfe6ff'; x.fillRect(0,244,512,6); x.fillRect(0,14,512,4);
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function criarParry(scene){
  const g = new THREE.Group(); g.visible = false; scene.add(g);
  const tex = escudos();
  const mat = new THREE.MeshBasicMaterial({ map:tex, color:0x9fd4ff, transparent:true, opacity:0, depthWrite:false, side:THREE.DoubleSide, blending:THREE.AdditiveBlending });
  const cil = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 2.2, 40, 1, true), mat); cil.position.y = 1.15; g.add(cil);
  const aroMat = new THREE.MeshBasicMaterial({ color:0x6fc4ff, transparent:true, opacity:0, depthWrite:false, side:THREE.DoubleSide, blending:THREE.AdditiveBlending });
  const aro = new THREE.Mesh(new THREE.RingGeometry(.96, 1.22, 40).rotateX(-Math.PI/2), aroMat); aro.position.y = .06; g.add(aro);
  let t = 0, dur = 0, forte = false;
  return {
    group:g,
    abrir(){ if (forte && t > 0) return; t = dur = .38; forte = false; },
    acerto(){ t = dur = .85; forte = true; },
    get ativo(){ return t > 0; },
    update(dt, x, y, z, grande){
      if (t <= 0){ g.visible = false; return; }
      t -= dt; g.visible = true; g.position.set(x, y, z);
      const k = Math.max(0, t/dur), idade = 1 - k;
      // no acerto ele dá um estouro para fora e depois encolhe de volta
      const s = (grande ? 2.1 : 1)*(forte ? 1 + Math.sin(Math.min(1, idade*4)*Math.PI)*.35 : .9 + .1*Math.min(1, idade*5));
      g.scale.set(s, grande ? 1.4 : 1, s);
      cil.rotation.y += dt*(forte ? 5.5 : 3);
      mat.opacity = (forte ? 1 : .7)*Math.min(1, k*2.2); mat.color.set(forte && idade < .18 ? 0xffffff : 0x9fd4ff);
      aroMat.opacity = mat.opacity*.8;
    },
  };
}
