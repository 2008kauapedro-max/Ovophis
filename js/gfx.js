// Gráficos extras, cada um com liga/desliga: brilho HDR, névoa com volume, cor de cinema, contorno de luz e luz atravessando.
import * as THREE from 'three';

export const GFX = [
  ['gBrilho', 'Brilho HDR (luzes e poderes brilham)'], ['gSombra', 'Sombras suaves de cinema'], ['gFilme', 'Curva de cor de filme'],
  ['gNevoa', 'Névoa com volume'], ['gAgua', 'Reflexo na água'], ['gFogo', 'Fogo simulado'],
  ['gRim', 'Luz de contorno nos personagens'], ['gSSS', 'Luz atravessando pele e folhas'],
];
export const GFX_LEVEL = {
  baixa:{ gFilme:true }, media:{ gFilme:true, gBrilho:true, gSombra:true, gFogo:true, gRim:true, gSSS:true, gNevoa:true },
  alta:{ gFilme:true, gBrilho:true, gSombra:true, gFogo:true, gRim:true, gSSS:true, gNevoa:true, gAgua:true },
};
GFX_LEVEL.ultra = GFX_LEVEL.alta; GFX_LEVEL.fraco = {};
export const gfxDefaults = level => Object.fromEntries(GFX.map(([k]) => [k, !!(GFX_LEVEL[level] || {})[k]]));

// ---------- contorno de luz e luz atravessando (entram no próprio material) ----------
export const U = { rim:{ value:0 }, sss:{ value:0 }, sol:{ value:new THREE.Vector3(0,1,0) }, rimCor:{ value:new THREE.Color(0x9fc4ff) } };
const feitos = new WeakSet();
function vestir(mat, folha){
  if (feitos.has(mat) || !(mat.isMeshStandardMaterial || mat.isMeshLambertMaterial || mat.isMeshPhongMaterial)) return;
  feitos.add(mat);
  const antes = mat.onBeforeCompile, chave = Object.prototype.hasOwnProperty.call(mat, 'customProgramCacheKey') ? mat.customProgramCacheKey() : '';
  mat.onBeforeCompile = (sh, r) => {
    antes.call(mat, sh, r);
    Object.assign(sh.uniforms, { uRim:U.rim, uSSS:U.sss, uSol:U.sol, uRimCor:U.rimCor });
    sh.fragmentShader = 'uniform float uRim; uniform float uSSS; uniform vec3 uSol; uniform vec3 uRimCor;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', `
      { vec3 vv = normalize(vViewPosition); float borda = pow(1. - clamp(abs(dot(normal, vv)), 0., 1.), 3.);
        float atras = pow(clamp(dot(-vv, uSol), 0., 1.), 2.);
        ${folha ? 'outgoingLight += diffuseColor.rgb*vec3(.9, 1., .35)*(.12 + atras*.9)*uSSS;'
                : 'outgoingLight += uRimCor*borda*.55*uRim; float pele = clamp((diffuseColor.r - diffuseColor.b)*3., 0., 1.); outgoingLight += diffuseColor.rgb*vec3(1., .35, .2)*pele*(.07 + borda*.5 + atras*.6)*uSSS;'} }
      #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => chave + (folha ? 'folha' : 'corpo');
  mat.needsUpdate = true;
}
export function dressScene(scene){
  if (!U.rim.value && !U.sss.value) return;
  scene.traverse(o => { if (!o.isMesh) return;
    const folha = o.isInstancedMesh && (o.userData.full !== undefined || 'veg' in o.userData);
    if (!folha && !o.isSkinnedMesh) return;
    for (const m of [].concat(o.material)) if (!folha || m.side === THREE.DoubleSide || m.alphaTest > 0) vestir(m, folha); });
}

// ---------- pós-processamento ----------
const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const passe = (fragmentShader, uniforms, extra) => new THREE.ShaderMaterial(Object.assign({ vertexShader:VERT, fragmentShader, uniforms, depthTest:false, depthWrite:false }, extra));
export function criarPos(renderer){
  const tela = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), cena = new THREE.Scene(); tela.frustumCulled = false; cena.add(tela);
  let rt = null, mips = [], samples = -1;
  const corta = passe(`uniform sampler2D t; uniform vec2 px; uniform float corte; varying vec2 vUv;
    void main(){ vec3 c = (texture2D(t, vUv + px*vec2(-1,-1)).rgb + texture2D(t, vUv + px*vec2(1,-1)).rgb + texture2D(t, vUv + px*vec2(-1,1)).rgb + texture2D(t, vUv + px).rgb)*.25;
      c = min(c, vec3(12.)); float b = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c*max(0., b - corte)/max(b, 1e-4), 1.); }`, { t:{ value:null }, px:{ value:new THREE.Vector2() }, corte:{ value:1 } });
  const final = passe(`uniform sampler2D t; uniform sampler2D b0; uniform sampler2D b1; uniform sampler2D b2; uniform sampler2D b3; uniform highp sampler2D fundo;
    uniform float brilho; uniform float cinema; uniform float nevoa; uniform float tempo; uniform float chao; uniform float longe;
    uniform mat4 invProj; uniform mat4 mundo; uniform vec3 corNevoa; uniform vec3 olho; varying vec2 vUv;
    float h(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7)))*43758.5453); }
    float n(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f);
      return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x), mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y), mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x), mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
    void main(){
      vec3 c = texture2D(t, vUv).rgb;
      if (nevoa > 0.){
        float d = texture2D(fundo, vUv).x;
        vec4 v = invProj*vec4(vUv*2. - 1., d*2. - 1., 1.); v /= v.w;
        vec3 w = (mundo*v).xyz, raio = w - olho; float dist = length(raio); vec3 dir = raio/max(dist, 1e-4);
        float ceu = step(.99999, d), m = 0.;
        // caminha pelo raio somando a névoa baixa, com manchas que se mexem
        float alcance = min(dist, longe);
        for (int i = 0; i < 6; i++){ vec3 p = olho + dir*alcance*(float(i) + .5)/6.;
          float baixo = exp(-max(0., p.y - chao - .4)*.55);
          m += baixo*smoothstep(.25, .85, n(p*.09 + vec3(tempo*.12, 0., tempo*.07))); }
        float f = (1. - exp(-m/6.*alcance*.016))*smoothstep(6., 26., dist)*(1. - ceu);
        // o horizonte some na névoa: não aparece onde o mundo ainda não foi desenhado
        float horizonte = 1. - smoothstep(-.02, .16, dir.y);
        f = max(f, max(smoothstep(longe*.55, longe, dist)*(1. - ceu), horizonte*ceu*.92));
        c = mix(c, corNevoa, clamp(f*nevoa, 0., .96));
      }
      if (brilho > 0.) c += (texture2D(b0, vUv).rgb*.35 + texture2D(b1, vUv).rgb*.3 + texture2D(b2, vUv).rgb*.25 + texture2D(b3, vUv).rgb*.25)*brilho;
      if (cinema > 0.){
        float l = dot(c, vec3(.2126,.7152,.0722));
        c *= mix(vec3(.86,.84,1.08), vec3(1.08,1.0,.9), smoothstep(.02, .6, l));   // sombra fria, luz quente
        c = mix(vec3(l), c, 1.08); c *= .94;
        vec2 q = vUv - .5; c *= 1. - dot(q, q)*.55;
      }
      gl_FragColor = vec4(c, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`, { t:{ value:null }, b0:{ value:null }, b1:{ value:null }, b2:{ value:null }, b3:{ value:null }, fundo:{ value:null }, brilho:{ value:0 }, cinema:{ value:0 }, nevoa:{ value:0 },
    tempo:{ value:0 }, chao:{ value:0 }, longe:{ value:90 }, invProj:{ value:new THREE.Matrix4() }, mundo:{ value:new THREE.Matrix4() }, corNevoa:{ value:new THREE.Color() }, olho:{ value:new THREE.Vector3() } });
  const tam = new THREE.Vector2();
  function ajusta(aa){
    renderer.getDrawingBufferSize(tam); const w = tam.x, h = tam.y, s = aa ? 4 : 0;
    if (rt && rt.width === w && rt.height === h && samples === s) return;
    solta(); samples = s;
    rt = new THREE.WebGLRenderTarget(w, h, { type:THREE.HalfFloatType, samples:s }); rt.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    mips = [2,4,8,16].map(k => new THREE.WebGLRenderTarget(Math.max(1, w/k|0), Math.max(1, h/k|0), { type:THREE.HalfFloatType, depthBuffer:false }));
  }
  function solta(){ rt?.depthTexture.dispose(); rt?.dispose(); mips.forEach(m => m.dispose()); rt = null; mips = []; }
  function desenha(mat, alvo){ tela.material = mat; renderer.setRenderTarget(alvo); renderer.render(cena, cam); }
  return {
    solta,
    // o = { aa, brilho, cinema, nevoa, tempo, chao, longe, cor }
    render(scene, camera, o){
      ajusta(o.aa);
      renderer.setRenderTarget(rt); renderer.render(scene, camera);
      const u = final.uniforms;
      if (o.brilho){
        let de = rt;
        mips.forEach((m, i) => { corta.uniforms.t.value = de.texture; corta.uniforms.px.value.set(1/de.width, 1/de.height); corta.uniforms.corte.value = i ? 0 : o.corte; desenha(corta, m); de = m; });
        mips.forEach((m, i) => u['b' + i].value = m.texture);
      }
      u.t.value = rt.texture; u.fundo.value = rt.depthTexture; u.brilho.value = o.brilho ? o.brilho : 0; u.cinema.value = o.cinema ? 1 : 0; u.nevoa.value = o.nevoa ? 1 : 0;
      u.tempo.value = o.tempo; u.chao.value = o.chao; u.longe.value = o.longe; u.corNevoa.value.copy(o.cor);
      u.invProj.value.copy(camera.projectionMatrixInverse); u.mundo.value.copy(camera.matrixWorld); u.olho.value.setFromMatrixPosition(camera.matrixWorld);
      desenha(final, null);
    },
  };
}
