// Fogo simulado: cada chama é um cartão virado para a câmera com ruído subindo. Uma só liga/desliga para todas.
import * as THREE from 'three';
export const FOGO = { t:{ value:0 }, on:true, all:new Set() };
const geo = new THREE.PlaneGeometry(1, 1).translate(0, .42, 0);
const vert = `varying vec2 vUv; varying float vSeed; uniform float uT;
void main(){ vUv = uv; vec4 c = modelViewMatrix*vec4(0.,0.,0.,1.); vec2 s = vec2(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz));
  vSeed = fract(dot(modelMatrix[3].xyz, vec3(.137,.211,.173)))*20.;
  c.xy += position.xy*s; gl_Position = projectionMatrix*c; }`;
const frag = `varying vec2 vUv; varying float vSeed; uniform float uT; uniform vec3 uHot; uniform vec3 uCold;
float h(vec2 p){ return fract(sin(dot(p, vec2(41.3,289.1)))*43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
void main(){
  float t = uT + vSeed; vec2 p = vec2(vUv.x - .5, vUv.y);
  float w = n(vec2(vUv.x*4. + vSeed, vUv.y*3. - t*2.6))*.65 + n(vec2(vUv.x*9., vUv.y*7. - t*4.3))*.35;
  float x = abs(p.x + (w - .5)*.34*vUv.y)*2.;
  float body = 1. - smoothstep(.0, 1., x/(max(.02, 1. - vUv.y*.92)*.82));
  float a = clamp(body*1.5 - vUv.y*.55 + (w - .55)*1.3*vUv.y, 0., 1.)*smoothstep(.0, .12, vUv.y);
  if (a < .02) discard;
  vec3 col = mix(uCold, uHot, smoothstep(.25, .95, a*(1. - vUv.y*.6)));
  col += vec3(1.,.85,.5)*smoothstep(.8, 1., a*(1. - vUv.y*1.3))*.8;
  gl_FragColor = vec4(col*1.7, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const mats = new Map();
function material(hot, cold){
  const k = hot + ':' + cold;
  if (!mats.has(k)) mats.set(k, new THREE.ShaderMaterial({ vertexShader:vert, fragmentShader:frag, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
    uniforms:{ uT:FOGO.t, uHot:{ value:new THREE.Color(hot) }, uCold:{ value:new THREE.Color(cold) } } }));
  return mats.get(k);
}
export function fire(parent, x, y, z, w = .5, h = .9, hot = 0xffb52a, cold = 0xd0300a){
  const m = new THREE.Mesh(geo, material(hot, cold)); m.position.set(x, y, z); m.scale.set(w, h, 1); m.visible = FOGO.on;
  m.userData.fogo = true; m.renderOrder = 5; parent.add(m); FOGO.all.add(m); return m;
}
export function dropFire(root){ root.traverse(o => { if (o.userData.fogo) FOGO.all.delete(o); }); }
export function setFire(on){ FOGO.on = on; for (const m of FOGO.all) m.visible = on; }
