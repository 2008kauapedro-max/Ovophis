import { figureHidden } from './oculta.js';
import * as THREE from 'three';
import { loadAll, COLORS } from './assets.js';
import { bakeNature } from './nature.js';
import * as Items from './items.js';
import * as Quests from './quests.js';
import { PARTS, SKINS, HAIRS, part, copy, fromOld, random } from './look.js';
import { WORLD, planChunk, buildWorld, AGUA, agua, AREAS, glow, ground, biomeAt, ZONES, zoneAt } from './world.js';
import { floorH, solido, camLimite, noSalao } from './cidadela.js';
import { loadMonsters, makeModel } from './models.js';
import { empurra, apoio, beirada } from './colisao.js';
import { reveal, drawMini, drawFull, vistaDe, icone } from './map.js';
import { Hero, makeDust, makeSlime, makeEgg } from './actors.js';
import { Snake, STAGES, stageOf, levelOf } from './snake.js';
import { makePet, PETS, BORN, drawPet } from './pet.js';
import { DUNGEONS, CHESTS, buildPortals, buildChests } from './dungeons.js';
import './noemoji.js';
import { makeRig, loadProp, prop } from './rigs.js';
import { criarSalao, load as loadSalao, noSalaoEscuro, salaDe, SALAS, ENTRADA, SAIDA, TRONO, ESPERA, SALAO } from './salao.js';
import { GFX, gfxDefaults, criarPos, dressScene, U as GFXU } from './gfx.js';
import { setFire, FOGO } from './fogo.js';
import { svg } from './icons.js';
import { makeHero } from './heroi.js';
import { drawCompass, whereText, heading } from './compass.js';
import { initPanel, openSocial, refreshSocial, setupChat, incoming, openChat, closeChat } from './panel.js';
import { partImage, heroImage } from './thumbs.js';
import { sentir } from './passagens.js';
import { batata } from './batata.js';
import { criarCaverna, noCaverna, CAVERNA, ENTRADA as CAV_ENTRADA, SAIDA as CAV_SAIDA } from './caverna.js';
import { criarParry } from './parry.js';
import { setFxAmount, fxCount, initFx, burst, streak, impact, sparks, hitFlash, dome, makeTrail, greyFlash, updateFx } from './fx.js';
import { COMBO_TIME, HIT_AT } from './poses.js';
import { ring, initSkills, useSkill, updateSkills, skillHud, resetSkills, arc as slashArc, SKILLS, barSlots, barChoices, barThing, BAR_SIZE } from './skills.js';
import { initInv, openBag, openBank, visitMarket, visitForge, visitPet } from './invui.js';
import { criarPasseio } from './passeio.js';
import { data, save, wipe, TEST, GIGANTE, PELE_TESTE } from './save.js';
import { PELE, criarPele, blocoDeGelo, fogoGelado, atualizaFogo, corpoDona } from './pele.js';
import { petItem, petLoot, petLevel, petPrep } from './petgear.js';
import * as B from './balance.js';
import { xpFor } from './balance.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RIDE_DRAGON, DRAGON_NEWS } from './dragon.js';
import { setupTest } from './teste.js';
import { celebrate } from './celebrate.js';
import * as social from './social.js';
import { createMobs } from './mobs.js';
import { auto, autoFrame, autoReset, panelSetup, panelFrame } from './perf.js';
import { play, ambient, step, petSound, clang } from './sound.js';
import { initHud, draggable, apply as applyHud, startEdit, isEditing } from './hud.js';

const $ = id => document.getElementById(id);
const touch = matchMedia('(pointer:coarse)').matches;

/* ---------- cena ---------- */
// configurações de vídeo (o que não foi mexido segue o nível de qualidade)
// os níveis gráficos: resolução máxima, sombra, quanto da grama/flores aparece, se a mata faz sombra e distância de visão
const LEVELS = {
  baixa:{ pr:1,    shadow:0,    grass:.25, vegShadow:false, view:80,  lod:4, grassDist:30, fx:.4 },
  media:{ pr:1.2,  shadow:1024, grass:.35, vegShadow:false, view:90,  lod:10, grassDist:32, fx:.7 },
  alta: { pr:1.5,  shadow:1024, grass:.6,  vegShadow:false, view:110, lod:24, grassDist:48, fx:1 },
  ultra:{ pr:2,    shadow:4096, grass:1,   vegShadow:true,  view:140, lod:70, grassDist:95, fx:1 },
  // opção "PC fraco": corta o que mais pesa e deixa as texturas como estão
  fraco:{ pr:1,    shadow:0,    grass:.12, vegShadow:false, view:70,  lod:4,  grassDist:18, fx:.35 },
};
const level = () => data.video?.weak ? 'fraco' : LEVELS[data.quality] ? data.quality : auto.level;
const VIDEO = { scale:100, shadows:-1, view:100, viewSet:false, fov:45, camDist:100, bright:100, contrast:100, sat:100, fps:0, showFps:false, dust:true, aa:true, autoRes:true,
  relief:true, grass:1, fx:1, clouds:true, deco:true, farAnim:true };
// userVideo = o que a pessoa escolheu (é o que se grava); video = o que vale agora
const userVideo = () => { const v = Object.assign({}, VIDEO, matchMedia('(pointer:coarse)').matches ? { aa:false } : null, data.video); if (!v.viewSet) v.view = LEVELS[level()].view; return v; };
const WEAK = () => ({ scale:matchMedia('(pointer:coarse)').matches ? 80 : 70, shadows:0, view:70, fps:0, aa:false, dust:false, relief:false, grass:1, fx:1, clouds:false, deco:true, farAnim:false, ...gfxDefaults('fraco') });
// no PC fraco as mudanças da pessoa ficam em weakSet: desligando, volta tudo como era
const video = () => { const v = userVideo(); if (v.weak) Object.assign(v, WEAK(), v.weakSet);
  const d = gfxDefaults(level()); for (const [k] of GFX) v[k] ??= d[k]; return v; };
// texturas com relevo: guarda o mapa de cada material para poder devolver
const reliefOf = new WeakMap(); let reliefOn = true, farAnim = 32, reliefT = 0;
function applyRelief(){
  scene.traverse(o => { for (const m of [].concat(o.material || [])){
    if (!reliefOn && m.normalMap){ reliefOf.set(m, m.normalMap); m.normalMap = null; m.needsUpdate = true; }
    else if (reliefOn && !m.normalMap && reliefOf.has(m)){ m.normalMap = reliefOf.get(m); reliefOf.delete(m); m.needsUpdate = true; }
  } });
}
const detailNow = () => { const L = LEVELS[level()], v = video(); return Object.assign({}, L, { grass:L.grass*v.grass }); };
function applyExtras(){ const v = video(); area?.setDetail?.(detailNow()); area?.setExtras?.(v); setFxAmount(LEVELS[level()].fx*v.fx); reliefOn = v.relief; farAnim = v.farAnim ? 32 : 16; applyRelief(); }
const renderer = new THREE.WebGLRenderer({ canvas:$('game'), antialias:video().aa, powerPreference:'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
const scene = new THREE.Scene(); scene.environment = Items.studio(renderer); scene.background = new THREE.Color(0x87ceeb); scene.fog = new THREE.Fog(0x87ceeb, 38, 95);
// céu em degradê: mais fundo no alto, claro no horizonte (mesma cor da neblina)
const sky = new THREE.Mesh(new THREE.SphereGeometry(150, 24, 14), new THREE.ShaderMaterial({ side:THREE.BackSide, depthWrite:false, fog:false,
  uniforms:{ low:{ value:new THREE.Color() }, high:{ value:new THREE.Color() }, drift:{ value:0 }, day:{ value:1 } },
  vertexShader:'varying float h; varying vec3 d; void main(){ d = normalize(position); h = d.y; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader:'uniform vec3 low; uniform vec3 high; uniform float drift; uniform float day; varying float h; varying vec3 d; float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); vec4 v = fract(sin(vec4(dot(i,vec2(127.1,311.7)), dot(i+vec2(1,0),vec2(127.1,311.7)), dot(i+vec2(0,1),vec2(127.1,311.7)), dot(i+1.0,vec2(127.1,311.7))))*43758.5453); return mix(mix(v.x,v.y,f.x), mix(v.z,v.w,f.x), f.y); } void main(){ vec3 sky = mix(low, high, smoothstep(0.02, 0.6, h)); vec2 p = d.xz/(abs(d.y)+0.22)*1.7 + vec2(drift, drift*0.4); float c = n(p)*0.55 + n(p*2.3)*0.27 + n(p*5.1)*0.13 + n(p*11.0)*0.05; float k = smoothstep(0.5, 0.74, c)*smoothstep(0.02, 0.2, h)*day; gl_FragColor = vec4(mix(sky, vec3(1.0, 0.98, 0.95)*(0.82 + 0.25*smoothstep(0.55, 0.9, c)), k), 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }' }));
sky.renderOrder = 1000;   // o céu é desenhado por último: só nos pontos que sobraram sky.frustumCulled = false; sky.onBeforeRender = () => {}; scene.add(sky);
const dust = makeDust(scene), rawPuff = dust.puff;
dust.puff = (...a) => { if (video().dust) rawPuff(...a); };
const camera = new THREE.PerspectiveCamera(45, 1, .5, 200);
const hemi = new THREE.HemisphereLight(0xdfefff, 0x6a5a3a, 1.6); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.castShadow = true;
Object.assign(sun.shadow.camera, { left:-22, right:22, top:22, bottom:-22, near:1, far:80 }); sun.shadow.bias = -.0008;
scene.add(sun, sun.target);
const stars = (() => { const p = []; for (let i = 0; i < 350; i++){ const a = i*2.39996, h = 14 + (i*37%40); p.push(Math.cos(a)*80, h, Math.sin(a)*80); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  const s = new THREE.Points(g, new THREE.PointsMaterial({ color:0xffffff, size:1.6, sizeAttenuation:false, transparent:true, fog:false })); scene.add(s); return s; })();

let trauma = 0, freeze = 0;   // tremor da tela e pausa de impacto
// cada pet tem a própria experiência
data.petXp ||= { [data.petKind]:data.xp };
// quem tinha um pet que saiu do jogo volta para a cobra, sem perder a experiência dele
if (!PETS[data.petKind]){ data.petXp.cobra = Math.max(data.petXp.cobra || 0, data.petXp[data.petKind] || 0); data.petKind = 'cobra'; }
const petXp = () => data.petXp[data.petKind] || 0, gainXp = n => { data.xp += n; data.petXp[data.petKind] = petXp() + n; };
// a quinta cabeça só vem depois que a cobra encosta na pele solta (como na série)
// quem já tinha chegado nela antes continua com as cinco
if (data.pele === undefined) data.pele = levelOf(data.petXp.cobra || 0).lv >= STAGES[9].lv;
const petStage = () => { const st = stageOf(petXp()); return data.petKind === 'cobra' && st === 9 && !data.pele ? 8 : st; };
const lvl = () => levelOf(data.xp).lv, maxHp = () => Math.round(stats().hp);
const shake = v => { if (data.shake) trauma = Math.min(1, trauma + v); };
let zoom = 1, yaw = Math.PI, pitch = .26, blockHold = false, shots = [];
function resize(){
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth/innerHeight; camera.updateProjectionMatrix();
}
// resolução automática: quando engasga, o mundo é desenhado um pouco menor (o menu continua nítido)
let basePR = 1, dyn = 1, dynSum = 0, dynN = 0, dynHold = 0, odd = false;
function dynRes(ms, cap){
  if (ms > 400) return;
  dynSum += ms; dynN++; dynHold -= ms; if (dynSum < 1500) return;
  const avg = dynSum/dynN, goal = 1000/(cap || 60); dynSum = dynN = 0;
  let to = dyn;
  if (avg > goal*1.3){ to = Math.max(data.video?.weak ? .85 : .65, dyn - .1); dynHold = 12000; }
  else if (avg < goal*1.12 && dynHold <= 0) to = Math.min(1, dyn + .05);
  if (to !== dyn){ dyn = to; renderer.setPixelRatio(basePR*dyn); resize(); }
}
let pos = null;
function setQuality(){
  const L = LEVELS[level()], v = video();
  const base = Math.min(devicePixelRatio, L.pr);
  basePR = Math.max(.4, Math.min(3, base*v.scale/100)); if (!v.autoRes) dyn = 1;
  renderer.setPixelRatio(basePR*dyn);
  const size = v.shadows >= 0 ? v.shadows : L.shadow;
  renderer.shadowMap.enabled = size > 0; renderer.shadowMap.type = level() === 'ultra' || v.gSombra ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
  // fora do Ultra a sombra é redesenhada um quadro sim, um não
  renderer.shadowMap.autoUpdate = level() === 'ultra'; renderer.shadowMap.needsUpdate = true;
  if (!size || sun.shadow.mapSize.x !== size){ sun.shadow.map?.dispose(); sun.shadow.map = null; }
  if (size) sun.shadow.mapSize.set(size,size);
  GFXU.rim.value = v.gRim ? 1 : 0; GFXU.sss.value = v.gSSS ? 1 : 0; setFire(!!v.gFogo); AGUA.espelho = !!v.gAgua;
  renderer.toneMapping = v.gFilme ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
  if (!v.gBrilho && !v.gNevoa && !v.gSombra) pos?.solta();
  applyExtras();
  batata(scene, !!v.weak);
  renderer.toneMappingExposure = v.bright/100;
  $('game').style.filter = v.contrast === 100 && v.sat === 100 ? '' : `contrast(${v.contrast}%) saturate(${v.sat}%)`;
  scene.fog.near = 38*v.view/100; scene.fog.far = 95*v.view/100; camera.far = Math.max(200, 200*v.view/100); camera.fov = v.fov;
  $('fps').classList.toggle('hidden', !v.showFps);
  $('compass').classList.toggle('hidden', !data.showRuler); document.body.classList.toggle('no-names', !data.showNames); document.body.classList.toggle('no-feed', !data.showChat);
  scene.traverse(o => { if (o.material) o.material.needsUpdate = true; });
  resize();
}
// os três perfis prontos; depois de escolher um, dá para mexer em cada item
const PERFIS = {
  mediano:{ quality:'media', video:{ scale:75, shadows:1024, gFilme:true, gBrilho:true, gFogo:true, gRim:true, gNevoa:true, gSombra:false, gAgua:false, gSSS:false } },
  forte:{ quality:'ultra', video:{ scale:100, shadows:-1, ...gfxDefaults('ultra') } },
};
const perfil = () => data.video?.weak ? 'fraco' : data.video?.perfil;
function setPerfil(k){
  const u = userVideo(); delete u.weakSet; u.weak = k === 'fraco'; u.perfil = k; dyn = 1;
  const p = PERFIS[k];
  if (p){ data.quality = p.quality; Object.assign(u, { relief:true, clouds:true, farAnim:true, dust:true, fps:0, aa:!matchMedia('(pointer:coarse)').matches, viewSet:false }, p.video); }
  data.video = u; save(); setQuality();
}
function setVideo(key, value){
  const u = userVideo();
  if (!u.weak) delete u.perfil;
  if (u.weak && key !== 'weak' && key in WEAK()) u.weakSet = Object.assign({}, u.weakSet, { [key]:value });
  else { u[key] = value; if (key === 'view') u.viewSet = true; if (key === 'weak') delete u.weakSet; }
  data.video = u; save(); setQuality();
}
addEventListener('resize', resize);
addEventListener('orientationchange', () => setTimeout(resize, 300));
window.visualViewport?.addEventListener('resize', resize);
let gpuLost = false, lostTimer = 0;
$('game').addEventListener('webglcontextlost', ev => {
  ev.preventDefault(); gpuLost = true; if (data.started) save();
  const box = document.createElement('div'); box.id = 'gpu-lost'; box.textContent = 'O celular pausou os gráficos. Recuperando…'; document.body.append(box);
  lostTimer = setTimeout(() => { const b = document.createElement('button'); b.className = 'primary'; b.textContent = 'Recarregar o jogo'; b.onclick = () => location.reload(); box.append(b); }, 6000);
});
$('game').addEventListener('webglcontextrestored', () => {
  clearTimeout(lostTimer); gpuLost = false; $('gpu-lost')?.remove();
  scene.environment?.dispose(); scene.environment = Items.studio(renderer);   // o reflexo é desenhado pela placa e se perde junto
  sun.shadow.map?.dispose(); sun.shadow.map = null; setQuality();
});

/* ---------- avisos e som ---------- */
let toastTimer;
function toast(msg){ const t = $('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 2200); }
// quanto mais longe, mais baixo
const at = (x, z, vol) => vol*Math.max(0, 1 - Math.hypot(x-P.pos.x, z-P.pos.z)/28);
let footT = 0, nightT = 6;
function soundscape(dt, speed){
  const here = area.id, high = ground(P.pos.x, P.pos.z) > 8, night = data.time < .26 || data.time > .8;
  ambient('windsnow', here === 'neve' || high ? .35 : 0);
  ambient('wind', here === 'neve' || high ? 0 : here === 'cidade' ? .1 : .22);
  if ((footT -= dt) <= 0 && speed > 1.2 && P.y === 0){ footT = speed > 4 ? .29 : .44;
    step(here === 'neve' ? 'stepn' : here === 'floresta' || here === 'pantano' || here === 'cidade' && Math.hypot(P.pos.x,P.pos.z) >= 12 ? 'stepg' : here === 'cidade' || here === 'vulcao' ? 'steps' : 'step', speed > 4 ? .2 : .12); }
  if (night && here !== 'cidade' && (nightT -= dt) <= 0){ nightT = 9 + Math.random()*14; play(Math.random() < .6 ? 'owl' : 'howl', .22); }
}

/* ---------- jogo ---------- */
const P = { pos:new THREE.Vector3(0,0,4), face:Math.PI, hp:100, maxHp:100, atkCd:0, atkMax:1, skillCd:0, potCd:0, heal:0, healRate:0, vx:0, vz:0, y:0, vy:0, slam:false, combo:0, comboT:0, step:0, dodgeCd:0, dodge:0, invul:0, hitQueue:[] };
let area, hero, snake, mode = 'start', enemies = [], npcActors = [], drops = [], clockT = 0, nearUse = null, traveling = false, duel = null;
const showroom = new THREE.Group(); scene.add(showroom);
// peças iguais usadas o tempo todo existem uma vez só; o brilho (sprite) é de cada objeto e é descartado com ele
const made = new Map(), shared = (key, make) => made.get(key) || made.set(key, make()).get(key);
const paint = color => shared('cor' + color, () => new THREE.MeshBasicMaterial({ color }));
function toss(obj){ obj.traverse(o => { if (o.isSprite) o.material.dispose(); }); obj.removeFromParent(); }

const equipped = slot => data.equip[slot] ? Items.info(data.equip[slot]) : null;
// força atual do personagem: soma o que está vestido e entrega para balance.js
let statsMemo = null;
function stats(){
  if (statsMemo) return statsMemo;
  const w = equipped('weapon'), sum = { df:0, hp:0, atkPct:0, crit:0, cdmg:0, mov:0 };
  for (const slot of Object.keys(Items.SLOTS)){ const it = equipped(slot); if (!it) continue;
    sum.df += it.def || 0; sum.hp += it.hp || 0; sum.atkPct += it.atkPct || 0; sum.crit += it.crit || 0; sum.cdmg += it.cdmg || 0; sum.mov += it.spd || 0; }
  // sem arma na mochila vale a arma do visual, igual a uma comum de madeira
  return statsMemo = B.combine(lvl(), { ...sum, weapon:w ? w.atk : B.weaponAtk(1, 0), affix:w ? B.AFFIX[w.rar] : 0, attr:data.attr || {} });
}
const gear = k => { const s = stats(); return k === 'spd' ? s.mov : k === 'luck' ? Math.round(s.luck*100) : k === 'def' ? Math.round(s.df) : 0; };
const category = () => { const w = equipped('weapon'); return w ? B.catOf(w.base, w.style) : staff() ? 'cajado' : B.catOf(null, weaponStyle()); };
const ownerDps = () => B.dps(stats(), category());
const weaponStyle = () => equipped('weapon')?.style || part('weapon', data.look.weapon).style;
function newHero(){
  data.look = data.look ? copy(data.look) : fromOld(data.skin, data.color);
  data.look.body = 'm';   // por enquanto só o personagem masculino
  const old = hero; hero = makeHero(data.look, data.equip);
  if (old){ hero.group.position.copy(old.group.position); hero.group.rotation.y = old.group.rotation.y; old.dispose(); }
  // marco do nível 100: aura dourada no personagem
  if (lvl() >= 100){ const aura = glow(0xffc83a, 2.6); aura.position.y = .9; aura.material.opacity = .22; hero.group.add(aura); }
  scene.add(hero.group);
}
function newSnake(){ snake?.dispose(); snake = makePet(data.petKind, petStage()); snake.solid = area?.obstacles; scene.add(snake.group);
  if (petLevel().lv >= 100){ const aura = glow(0xffc83a, 3); aura.position.y = .8; aura.material.opacity = .2; snake.group.add(aura); } snake.place(P.pos.x + 1.4, P.pos.z + 1); petIcons(); }
function petIcons(){ const k = PETS[data.petKind] ? data.petKind : 'cobra', face = k;
  $('b-skill').querySelector('.ico')?.remove(); $('b-skill').insertAdjacentHTML('afterbegin', svg(face)); $('s-ico').innerHTML = svg(face, 'mini-ico'); }
// vida do pet e o que ele está fazendo
const pet = { hp:100, max:100, down:0, fight:false, target:null, cd:0, a:0 };
const petAlive = () => pet.down <= 0;
// força do pet: nível dele, fase, pontos e peças
// força do pet: orçamento sobre o DPS do dono, com o preparo (peças e pontos)
function petNow(){ const n = B.pet(data.petKind, petLevel().lv, ownerDps(), petPrep()); n.hp = n.hpMax; return n; }
function petReset(){ pet.max = petNow().hp; pet.hp = pet.max; pet.down = 0; pet.fight = false; pet.target = null; }
const petRange = e => e.r + 2.4 + snake.size*3 + (snake.saddle ? snake.h*.5 : 0);
// habilidade do pet: sai sozinha na luta quando a recarga acaba
function petSkill(e, n){
  pet.spCd = n.sp.cd; snake.attack({ x:e.x, z:e.z }); petSound(data.petKind, 'atk', 1, .5);
  const list = n.sp.aoe ? enemies.filter(o => !o.gone && Math.hypot(o.x-e.x, o.z-e.z) < n.sp.aoe + o.r) : [e], each = B.perTarget(n.spHit, list.length);
  dust.puff(e.x, e.z, 14, 1.2, .3); play('boom', .5); float(e.x, 3.2, e.z, 'Golpe especial!', '#ffd23e');
  if (n.sp.stun && !e.boss) e.stun = n.sp.stun;
  for (const o of list) P.hitQueue.push({ t:.3, dmg:each, target:o, pet:true, pierce:!!n.sp.pierce });
}
// montado, o jogador controla o pet: o alvo é o monstro mais perto dele
function mountTarget(extra = 0){ const reach = petRange({ r:0 }) + (P.flying ? 4 : 1.5) + extra;
  const list = enemies.filter(e => !e.gone && Math.hypot(e.x-P.pos.x, e.z-P.pos.z) < reach + e.r).sort((a, b) => Math.hypot(a.x-P.pos.x, a.z-P.pos.z) - Math.hypot(b.x-P.pos.x, b.z-P.pos.z));
  if (list[0]) P.face = Math.atan2(list[0].x-P.pos.x, list[0].z-P.pos.z); else if (!touch) P.face = yaw;
  return list; }
function petMove(voz = 'atk'){ snake.attack({ x:P.pos.x + Math.sin(P.face)*4, z:P.pos.z + Math.cos(P.face)*4 }); petSound(data.petKind, voz, 1, 1); }
function petStrike(){
  const n = petNow(), e = mountTarget()[0]; P.atkCd = P.atkMax = Math.max(.6, n.int); petMove();
  if (e) P.hitQueue.push({ t:.2, dmg:n.autoHit*(.9 + Math.random()*.2), target:e, pet:true });
}
// os poderes do pet (valem só montado)
function petPower(id){
  const n = petNow(), name = data.petKind, x = P.pos.x, z = P.pos.z;
  if (id === 'pet:golpe'){ petStrike(); return n.int; }
  if (id === 'pet:especial'){
    const list = mountTarget(3); petMove(name === 'dragao' ? 'voz' : 'atk');
    const area = n.sp?.aoe || 2.5, first = list[0], alvos = first ? enemies.filter(o => !o.gone && Math.hypot(o.x-first.x, o.z-first.z) < area + o.r) : [];
    const each = B.perTarget(n.spHit || n.autoHit*2, alvos.length);
    for (const o of alvos){ P.hitQueue.push({ t:.3, dmg:each, target:o, pet:true, pierce:!!n.sp?.pierce }); if (n.sp?.stun && !o.boss) o.stun = n.sp.stun; }
    const fx = first || { x:x + Math.sin(P.face)*4, z:z + Math.cos(P.face)*4 };
    if (name === 'dragao'){ for (let i = 1; i <= 5; i++){ const k = i/5; dust.puff(x + (fx.x-x)*k, z + (fx.z-z)*k, 4, .5, .2); ring(x + (fx.x-x)*k, z + (fx.z-z)*k, i % 2 ? 0xff7a2a : 0xffd23e, .8 + k*1.6); } }
    else ring(fx.x, fx.z, 0xffd23e, area);
    play('boom', .7); shake(.3); return n.sp?.cd || 10;
  }
  // rugido: atordoa quem estiver em volta, sem dano
  petMove('voz'); for (const o of enemies) if (!o.gone && !o.boss && Math.hypot(o.x-x, o.z-z) < 6 + o.r) o.stun = Math.max(o.stun || 0, 1.5);
  ring(x, z, 0xc07bff, 6, .6); play('roar', .7); shake(.2); return 14;
}
function petCommand(){
  if (!canAct()) return;
  if (P.riding) return petStrike();
  if (pet.fight){ pet.fight = false; pet.target = null; toast('Seu pet voltou pra perto de você'); return play('click', .5); }
  if (!petAlive()) return toast(`Pet desmaiado: volta em ${Math.ceil(pet.down)}s`);
  const e = nearest(12); if (!e) return toast('Nenhum monstro por perto');
  pet.fight = true; pet.target = e; petSound('', 'assobio'); setTimeout(() => petSound(data.petKind, 'voz', .9, 2), 420);
}
function petHurt(dmg, from){
  if (!petAlive()) return;
  dmg = B.damageTaken(dmg, petNow().df, from?.lv ?? lvl()); pet.hp -= dmg; float(snake.pos.x, 1.8, snake.pos.z, '-' + B.short(dmg), '#ff9a5c');
  if (pet.hp > 0) return;
  pet.hp = 0; pet.down = B.PET_DOWN; pet.fight = false; pet.target = null; toast(`Seu pet desmaiou! Volta em ${B.PET_DOWN} segundos.`); play('lose', .4);
}
// asas batendo no voo e passos pesados no chão
let flapN = 0, stepT = 0;
function dragonSounds(dt){
  const far = Math.hypot(snake.pos.x - P.pos.x, snake.pos.z - P.pos.z), vol = Math.max(0, 1 - far/22);
  const n = Math.floor((snake.phase - 1.2)/(Math.PI*2));
  if (n !== flapN){ flapN = n; if (snake.flyK > .6 && pet.down <= 0) petSound('dragao', 'asa', P.flying ? 1 : vol*.6, .3); }
  if (P.riding && !P.flying && Math.hypot(P.vx, P.vz) > 1.5){ if ((stepT -= dt) <= 0){ stepT = .36; petSound('dragao', 'passo'); dust.puff(P.pos.x, P.pos.z, 2, .5); } }
}
// levanta voo, pousa
function takeOff(){
  P.flying = true; P.y = Math.max(P.y, .01); P.vy = 8; dust.puff(P.pos.x, P.pos.z, 14, 1.4, .2); petSound('dragao', 'pulo');
}
function touchDown(){
  P.flying = false; P.y = 0; P.vy = 0; dust.puff(P.pos.x, P.pos.z, 18, 1.8, .2); shake(.25); petSound('dragao', 'pouso');
}
const lift = { up:false, down:false };
function updatePet(dt, t){
  const n = petNow(); pet.max = n.hp; pet.hp = Math.min(pet.hp, pet.max); pet.spCd = (pet.spCd || 0) - dt;
  if (pet.down > 0){ pet.down -= dt; if (pet.down <= 0){ pet.hp = pet.max*.6; toast('Seu pet acordou'); } }
  let goal = null;
  if (pet.fight){
    let e = pet.target;
    if (!e || e.gone || !enemies.includes(e) || Math.hypot(e.x-P.pos.x, e.z-P.pos.z) > 22) e = pet.target = nearest(12) || null;
    if (!e) pet.fight = false;
    else { pet.a += dt*1.6; const r = e.r + .9 + snake.size + (snake.saddle ? snake.h*.4 : 0); goal = { x:e.x + Math.sin(pet.a)*r, z:e.z + Math.cos(pet.a)*r };
      const close = Math.hypot(e.x-snake.pos.x, e.z-snake.pos.z) < petRange(e);
      if ((pet.cd -= dt) <= 0 && close){ pet.cd = n.int; snake.attack({ x:e.x, z:e.z }); petSound(data.petKind, 'atk', .8, 1.1); P.hitQueue.push({ t:.2, dmg:n.autoHit*(.9 + Math.random()*.2), target:e, pet:true }); }
      if (close && n.sp && pet.spCd <= 0) petSkill(e, n);
      // veneno (cobra) e cura (cervo)
      if (close && n.dotDps && (pet.dotT = (pet.dotT || 0) + dt) >= 1){ pet.dotT = 0; damageEnemy(e, n.dotDps, true); }
      if (n.heal && (pet.healT = (pet.healT || 0) + dt) >= n.healCd && !hero.dead && P.hp < P.maxHp){ pet.healT = 0; const g = Math.round(P.maxHp*n.heal); P.hp = Math.min(P.maxHp, P.hp + g); float(P.pos.x, 2.4, P.pos.z, '+' + B.short(g), '#6dff9c'); } }
  } else if (petAlive()) pet.hp = Math.min(pet.max, pet.hp + dt*pet.max*(enemies.some(e => !e.gone && e.aggro > 0) ? .02 : .12));
  if (P.riding && (!petAlive() || hero.dead)) mount(false);
  if (P.riding){ const ahead = snake.anim || snake.baby ? 0 : Math.min(2, snake.length*.24); snake.ridden = true; goal = { x:P.pos.x + Math.sin(P.face)*ahead, z:P.pos.z + Math.cos(P.face)*ahead };
    if (snake.anim || snake.baby){ snake.pos.x = goal.x; snake.pos.z = goal.z; snake.dir = hero.group.rotation.y; snake.boost = 0; } else snake.boost = 40; }
  else goal = petDashStep(dt, goal);
  if (!P.riding && salao?.perola?.t > 1.5 && !pet.fight) goal = { x:salao.perola.x, z:salao.perola.z };
  snake.protect = !!P.blocking; snake.air = !!P.flying; snake.alt = P.riding ? P.y : 0;
  snake.update(dt, t, P.pos, P.face, goal);
  if (snake.saddle) dragonSounds(dt);
  if (snake.anim && P.riding && !snake.saddle){ snake.group.position.y += P.y; snake.anim.update(t + .0001, Math.hypot(P.vx,P.vz) > 1, 0); }
  snake.group.rotation.z = petAlive() ? 0 : .12;
}

/* ---------- a pele solta, a quinta cabeça e a serpente dona da pele ---------- */
let peleCena = null, peleAviso = false, donaEm = 0;
const boca = new THREE.Vector3(), mira = new THREE.Vector3();
const quinta = () => data.petKind === 'cobra' && data.pele && petStage() === 9;
function nascerDona(){
  if (data.dona || enemies.some(e => e.type === 'dona')) return;
  const e = makeEnemy('dona', PELE.x + 2, PELE.z + 11, Math.max(1, lvl()));
  e.chunk = 'dona'; e.face = Math.PI; e.aggro = 8;
  toast('A dona da pele voltou: a Serpente Azul!'); play('roar', 1, .6); shake(.6);
}
function atualizaPele(dt, t){
  peleCena ||= criarPele(scene);
  atualizaFogo(dt);
  const pronta = data.petKind === 'cobra' && !data.pele && stageOf(petXp()) === 9;
  peleCena.update(t, pronta);
  // gelo derretendo
  for (const e of enemies) if (e.ice){ e.iceT -= dt; if (e.iceT <= 0 || e.gone){ e.ice.removeFromParent(); e.ice.material.dispose(); e.ice = null; } }
  if (hero.dead) return;
  const perto = Math.hypot(P.pos.x - PELE.x, P.pos.z - PELE.z);
  if (perto > 12){ peleAviso = false; }
  if (data.petKind === 'cobra' && perto < 4.5){
    if (pronta && petAlive()){
      data.pele = true; save(); petEvolved(8); donaEm = t + 5;
      dome(PELE.x, ground(PELE.x, PELE.z), PELE.z, 7, 0x6fd0ff); ring(P.pos.x, P.pos.z, 0x9fe4ff, 6, .8);
      for (let i = 0; i < 5; i++) sparks(snake.pos.x, ground(snake.pos.x, snake.pos.z) + 1 + i*.6, snake.pos.z, 14, 0x7fd8ff);
    } else if (!data.pele && !peleAviso){ peleAviso = true; toast(`Uma pele de cobra solta... Sua cobra ainda não está pronta (nível ${STAGES[9].lv}).`); }
  }
  // a dona da pele aparece depois da evolução e, se ninguém a venceu, quando você volta ali
  if (data.pele && !data.dona && data.petKind === 'cobra' && t > donaEm && perto < 30) nascerDona();
}
// cada ataque da cobra de cinco cabeças pode soltar o fogo azul gelado e congelar o alvo
function geloTenta(e){
  if (!quinta() || e.gone || (e.iceCd || 0) > clockT || Math.random() > .35) return;
  const dur = e.boss ? 1 : 2.5; e.iceCd = clockT + 6;
  boca.set(snake.pos.x, ground(snake.pos.x, snake.pos.z) + 2.4, snake.pos.z); mira.set(e.x, ground(e.x, e.z) + Math.min(2.5, e.h*.5), e.z);
  fogoGelado(scene, boca, mira); sparks(mira.x, mira.y, mira.z, 20, 0x8fe0ff);
  e.stun = Math.max(e.stun || 0, dur); e.cd = Math.max(e.cd, dur); e.wind = 0; e.rtele = 0; e.iceT = dur;
  e.ice ||= blocoDeGelo(e); float(e.x, e.h*.9, e.z, 'Congelado!', '#9fe4ff'); play('cast', at(e.x, e.z, .8), .8);
}

const beastEnemy = make => { const m = make(), up = m.update; m.update = (t, moving, wind) => up(t, moving, wind > 0 ? Math.min(1, wind*2) : 0); return m; };
// r = tamanho do corpo, h = altura da barra de vida
const TYPES = {
  slime:   { nome:'Gosminha', hp:45, dmg:7, sp:2.6, xp:8, coin:4, range:1.4, r:.3, h:1.6, model:['greenblob',1] },
  lobo:    { nome:'Raptor da Mata', hp:75, dmg:11, sp:4.2, xp:14, coin:7, range:1.7, r:.5, h:2.6, model:['dino',1.8] },
  aranha:  { nome:'Sapo Venenoso', hp:95, dmg:13, sp:3.6, xp:18, coin:10, range:1.9, r:.8, h:2.4, model:['frog',1.5] },
  ent:     { nome:'🌳 Rei Cogumelo', hp:620, dmg:26, sp:1.8, xp:140, coin:130, range:2.6, r:1.6, h:6.9, model:['mushroomking',6.5], boss:true },
  escorp:  { nome:'Caveira das Dunas', hp:130, dmg:17, sp:3.2, xp:28, coin:16, range:2.1, r:1, h:3.0, model:['orc_skull',2.6, 0xffe0b0] },
  verme:   { nome:'🐛 Lula das Dunas', hp:780, dmg:30, sp:2.2, xp:180, coin:170, range:3.4, r:2, h:6.9, model:['squidle',6.5, 0xffc070], boss:true },
  lobogelo:{ nome:'Gárgula de Gelo', hp:110, dmg:15, sp:4.4, xp:22, coin:12, range:1.7, r:.5, h:2.6, model:['goleling',2.2, 0xbfe4ff] },
  golemgelo:{ nome:'Yeti Jovem', hp:260, dmg:22, sp:2.2, xp:55, coin:40, range:2.4, r:1.1, h:4.2, model:['yeti',3.8] },
  yeti:    { nome:'❄️ Yeti Gigante', hp:900, dmg:34, sp:2.9, xp:230, coin:220, range:3.6, r:2.2, h:8.9, model:['yeti',8.5, 0xd8ecff], boss:true },
  morcego: { nome:'Diabrete', hp:85, dmg:14, sp:4.6, xp:20, coin:11, range:1.6, r:.5, h:2.6, model:['demon',1.8] },
  esq:     { nome:'Caveira do Deserto', hp:80, dmg:11, sp:3.2, xp:15, coin:8, range:1.9, r:.5, h:2.5, rig:'caveira' },
  gigante: { nome:'☠️ Gigante de Nyx', hp:1500, dmg:36, sp:2.6, xp:420, coin:380, range:4.4, r:1.7, h:8.5, rig:'gigante', boss:true },
  guer:    { nome:'Guerreiro Ossudo', hp:140, dmg:18, sp:3.0, xp:30, coin:18, range:1.9, r:.5, h:2.9 },
  chefe:   { nome:'👑 Rei da Lava', hp:720, dmg:30, sp:2.8, xp:200, coin:200, range:2.8, r:1.1, h:5.2, model:['demon_s',4.8, 0xff7a50], boss:true },
  golemlava:{ nome:'Brutamontes de Lava', hp:300, dmg:25, sp:2.1, xp:65, coin:48, range:2.6, r:1.2, h:4.6, model:['orc',4.2, 0xff6a40] },
  brejo:   { nome:'Monstro do Brejo', hp:230, dmg:19, sp:2.3, xp:50, coin:34, range:2.3, r:1, h:3.8, model:['mushroomking',3.4, 0x7fd070] },
  colosso: { nome:'⛰️ Colosso da Montanha', hp:1200, dmg:38, sp:1.9, xp:320, coin:300, range:4.6, r:2.8, h:10.4, model:['goleling_evolved',10, 0xc8b890], boss:true },
  urso:    { nome:'Ogro da Mata', hp:240, dmg:21, sp:3.0, xp:55, coin:34, range:2.3, r:1, h:3.6, model:['orc',3.2] },
  leao:    { nome:'Fera Chifruda', hp:200, dmg:22, sp:4.3, xp:58, coin:36, range:2.1, r:.9, h:3.2, model:['demon_s',2.8, 0xffc890] },
  dragao:  { nome:'Dragão Selvagem', hp:520, dmg:30, sp:3.2, xp:140, coin:110, range:3.2, r:1.3, h:4.6, model:['dragon_evolved',4.2] },
  rival:   { nome:'Caio (ovo dourado)', hp:170, dmg:13, sp:3.8, xp:30, coin:20, range:1.8, r:.5, h:2.6, model:['dino',2.2, 0xffc040] },
};
const POOL = { floresta:['slime','slime','lobo','aranha','lobo','aranha','urso'], deserto:['escorp','escorp','esq','leao'], neve:['lobogelo','lobogelo','golemgelo'],
  vulcao:['guer','morcego','golemlava','esq','morcego','guer','dragao'], pantano:['slime','aranha','brejo','morcego'] };
TYPES.dona = { nome:'Serpente Azul, a dona da pele', hp:1100, dmg:30, sp:3.4, xp:320, coin:300, range:4.2, r:2, h:6, boss:true, snake:true };
const BOSSES = [['ent',-22,128], ['verme',140,26], ['yeti',-30,-140], ['chefe',-135,-10], ['colosso',68,-70]];
// mais chefões espalhados pelo mundo distante
for (const far of [700, 1800, 3400]) for (const [t, k] of [['ent',0], ['verme',1.571], ['yeti',3.142], ['chefe',-1.571], ['colosso',2.35]]){ const a = k + (far % 7)*.03; BOSSES.push([t, Math.round(Math.sin(a)*far), Math.round(Math.cos(a)*far)]); }
// cada golpe: quando acerta (s da animação), velocidade, alcance a mais, força. "mao" = de que lado a espada precisa estar
const GOLPES = {
  caveira:[{ clip:'bater1', speed:1.15, at:.45, reach:.9, mult:1 }, { clip:'bater2', speed:1.15, at:.45, reach:.9, mult:1 }],
  gigante:[{ clip:'espadada', mao:'Right', speed:1.05, at:.87, reach:1.6, mult:1, fio:true }, { clip:'golpe', mao:'Left', speed:1.05, at:1.33, reach:2, mult:1.3, fio:true },
    { clip:'soco', mao:'Left', speed:.75, at:.33, reach:.8, mult:.9, low:true }, { clip:'pulo', mao:'Right', speed:1.1, at:2.05, aoe:8.5, mult:1.45 }],
};
function rigThink(e){
  const giant = e.rig === 'gigante';
  if (giant && !e.roared){ e.roared = true; e.cd = e.anim.attack('rugido', 2.1) + .2; play('roar', at(e.x, e.z, 1), .6); return; }
  if (giant && !e.rage && e.hp < e.max*.35){ e.rage = true; e.cd = e.anim.attack('grito2', 1.9) + .1; play('roar', at(e.x, e.z, 1), .8); toast('O Gigante ficou furioso!'); return; }
  let m = e.next; e.next = null;
  if (!m){ const list = GOLPES[e.rig]; do m = list[Math.random()*list.length|0]; while (list.length > 2 && m === e.golpe); }
  // precisa da espada na outra mão: joga de uma para a outra antes
  if (m.mao && e.anim.hand !== m.mao){ const t = e.anim.pass(m.mao, .75); e.cd = t; e.next = m; play('swing2', at(e.x, e.z, .6), .7); return; }
  const speed = m.speed*(e.rage ? 1.2 : 1), total = e.anim.attack(m.clip, speed, m.low);
  e.golpe = m; e.wind = m.at/speed; e.cd = total + (giant ? (e.rage ? .15 : .4) : e.react);
  e.taunted = pet.fight && petAlive() && Math.random() < (B.PETS[data.petKind]?.taunt || 0);
  play(giant ? 'swing2' : 'growl', at(e.x, e.z, giant ? .7 : .3), giant ? .65 : 1.5); float(e.x, e.h, e.z, '❗', '#ffd23e');
}
// o golpe chegou: só tem efeito de pancada se pegar em alguém
function rigStrike(e, d, dx, dz, onPet, hid){
  const m = e.golpe, giant = e.rig === 'gigante';
  if (m.aoe){ salao?.ondaChoque(e.x, e.z, m.aoe); shake(.55); play('boom', at(e.x, e.z, .9), .8); dust.puff(e.x, e.z, 24, 2.5, .5); }
  const diff = Math.abs(Math.atan2(Math.sin(Math.atan2(dx, dz) - e.face), Math.cos(Math.atan2(dx, dz) - e.face)));
  const hit = m.aoe ? d < m.aoe : d < e.range + m.reach - .5 && diff < 1.25;
  if (!hit) return;
  const dmg = e.dmg*m.mult, color = giant || e.hall && !video().weak ? 0xffb020 : 0x7fc8ff;
  if (onPet){ petHurt(dmg*B.gapTake(petLevel().lv, e.lv), e); hitFlash(snake.pos.x, ground(snake.pos.x, snake.pos.z) + 1, snake.pos.z, color, 1.4); sparks(snake.pos.x, ground(snake.pos.x, snake.pos.z) + 1, snake.pos.z, 16, color); return; }
  if (hid) return float(P.pos.x, 2.2, P.pos.z, 'Escondido!', '#9fe8ff');
  const before = P.hp; hurtPlayer(dmg*B.gapTake(lvl(), e.lv), e);
  if (P.hp < before){ const y = ground(P.pos.x, P.pos.z) + P.y + 1.1; sparks(P.pos.x, y, P.pos.z, giant ? 26 : 12, color); if (giant){ impact(P.pos.x, y, P.pos.z); hitFlash(P.pos.x, y, P.pos.z, color, 1.6); shake(.4); } else hitFlash(P.pos.x, y, P.pos.z, color, .9); }
}
const RESPAWN = 20*60;   // monstro morto só volta depois de 20 minutos, mesmo fechando o jogo
const deadUntil = id => data.slain?.[id] || 0;
// monstros ficam mais fortes (e dão mais essência) quanto mais longe e perigoso o lugar
const DANGER = { floresta:0, pantano:4, deserto:7, neve:11, vulcao:15 };
const BOSSLV = { ent:8, verme:18, yeti:26, chefe:34, colosso:45 };
const MEAN = {};
for (const boss of [true, false]){ const l = Object.values(TYPES).filter(t => !!t.boss === boss && t.rig !== 'gigante' && !t.snake); MEAN[boss] = { hp:l.reduce((n, t) => n + t.hp, 0)/l.length, dmg:l.reduce((n, t) => n + t.dmg, 0)/l.length }; }
function power(type, x, z, forced){
  const T = TYPES[type];
  // chefes e bichos escalam com a distância; o nível do lugar nunca depende de quem olha (vale igual para todos na sala)
  const far = B.worldLv(Math.hypot(x, z));
  const lv = forced || (type === 'rival' ? Math.max(1, lvl()) : T.boss ? Math.max(BOSSLV[type] || 1, far) : Math.max(far, 1 + (DANGER[biomeAt(x,z)] || 0)));
  const zone = type === 'rival' ? null : zoneAt(x,z);
  const tier = T.boss ? 'chefe' : type === 'rival' || zone ? 'elite' : 'comum';
  const w = type === 'rival' ? B.ZONE_ELITE.alfa : zone && !T.boss ? B.ZONE_ELITE[zone.id] : { hp:1, dmg:1, xp:1 };
  const mean = MEAN[!!T.boss], m = B.monster(lv, tier, B.species(T.hp, mean.hp)*w.hp, B.species(T.dmg, mean.dmg)*w.dmg);
  return { T, lv, tier, zone, xpW:w.xp, hp:m.hp, dmg:m.dmg, df:m.df };
}
// onde fica o monstro i do pedaço (cx, cz)
function spot(cx, cz, i, biome){
  const n = Math.abs(Math.sin((cx*13.1 + cz*7.7 + i*3.3))*9999), x = cx*40 + 4 + (n%32), z = cz*40 + 4 + ((n*7)%32);
  return { x, z, type:POOL[biome][(n*13|0) % POOL[biome].length] };
}
function campSpot(d, i){
  const boss = i === 7, a = i*.9 + .4, r = boss ? 4 : 6 + (i%3)*2.2;
  return { x:d.x + Math.sin(a)*r, z:d.z + Math.cos(a)*r - (boss ? 6 : 0), type:boss ? d.boss : d.pool[i % d.pool.length] };
}
function mobSpec(id){
  const camp = /^camp-([a-z]+)([0-7])$/.exec(id); if (camp){ const d = DUNGEONS.find(q => q.id === camp[1]); if (!d) return null; const c = campSpot(d, +camp[2]); return { x:c.x, z:c.z, hp:power(c.type, c.x, c.z).hp }; }
  const boss = BOSSES.find(([t, x]) => t + x === id); if (boss) return { x:boss[1], z:boss[2], hp:power(...boss).hp };
  const m = /^(-?\d{1,4}),(-?\d{1,4}):([01])$/.exec(id); if (!m) return null;
  const cx = +m[1], cz = +m[2], biome = planChunk(cx, cz).biome; if (!POOL[biome]) return null;
  const p = spot(cx, cz, +m[3], biome); if (Math.hypot(p.x, p.z) < 75 || Math.hypot(p.x, p.z) > WORLD - 14) return null;
  return { x:p.x, z:p.z, hp:power(p.type, p.x, p.z).hp };
}
function makeEnemy(type, x, z, forced){
  const { T, lv, tier, xpW, hp, dmg, df, zone } = power(type, x, z, forced);
  const e = Object.assign({ type, x, z, hx:x, hz:z, cd:1, wind:0, gone:0, face:0, kx:0, kz:0, hit:0, stun:0, stunCd:0, aggro:0, dying:0 }, T,
    { lv, tier, xpW, hp, max:hp, dmg, df, coin:Math.round(T.coin*(T.boss ? 1 : 1 + .06*(Math.min(lv, 100) - 1))) });
  if (T.rig){ const w = makeRig(T.rig, T.h); e.group = w.group; e.anim = w; e.react = .35 + Math.random()*.85; }
  else if (T.snake){ const w = corpoDona(); e.group = w ? w.group : new THREE.Group(); e.anim = w || { update(){}, die(){}, revive(){}, hit(){}, dispose(){} }; e.busyAnim = false; }
  else if (T.model){ const w = makeModel(...T.model); e.group = w.group; e.anim = w; }
  else { e.hero = new Hero(type === 'esq' ? 'sk_minion' : 'sk_warrior', 0, type === 'guer' ? 2 : 1.7); e.group = e.hero.group; }
  e.group.position.set(x, ground(x,z), z); scene.add(e.group);
  if (zone){   // bicho de longe: maior, mais forte, rende mais e tem uma aura
    e.nome = `${zone.pre} · ${e.nome}`; e.coin = Math.round(e.coin*zone.xp);
    const k = T.boss ? 1.15 : zone.size; e.group.scale.multiplyScalar(k); e.h *= k; e.r *= k; e.range *= 1 + (k-1)*.6;
    e.aura = glow(zone.color, (e.h/k)*.9); e.aura.position.y = (e.h/k)*.45; e.aura.material.opacity = .28; e.group.add(e.aura); }
  e.base = e.group.scale.x;
  e.label = makeLabel(`${e.nome} · Nv ${e.lv}`, true); enemies.push(e); return e;
}
function spawnChunk(key, c){
  const add = (type, x, z, id) => { const e = makeEnemy(type, x, z); e.chunk = key; e.id = id; const until = deadUntil(id);
    if (until > Date.now()){ e.until = until; e.gone = (until - Date.now())/1000; e.hp = 0; e.group.visible = false; e.label.style.display = 'none'; }
    else { const m = social.hosting() ? mobs.where(id) : remoteHp.get(id); if (m && !m.until && m.hp > 0){ e.hp = Math.min(e.max, m.hp); e.owner = m.owner; } } };
  for (const [type, x, z] of BOSSES) if (Math.floor(x/40) === c.cx && Math.floor(z/40) === c.cz) add(type, x, z, type + x);
  // masmorras: um bando parado em volta da entrada, com o chefe no meio
  for (const d of DUNGEONS) if (Math.floor(d.x/40) === c.cx && Math.floor(d.z/40) === c.cz) for (let i = 0; i <= 7; i++){
    const q = campSpot(d, i), id = 'camp-' + d.id + i, n = enemies.length;
    add(q.type, q.x, q.z, id);
    if (enemies.length === n) continue;
    const e = enemies.at(-1); e.camp = d.id;
  }
  if (!POOL[c.biome]) return;
  for (let i = 0; i < 2; i++){
    const { x, z, type } = spot(c.cx, c.cz, i, c.biome);
    if (DUNGEONS.some(d => Math.hypot(d.x-x, d.z-z) < 22)) continue;
    if (Math.hypot(x,z) < 75 || Math.hypot(x,z) > WORLD - 14 || area.obstacles.some(o => Math.hypot(o.x-x, o.z-z) < o.r + 1)) continue;
    add(type, x, z, key + ':' + i);
  }
}
const CAMP_BACK = 600000;   // o bando só volta depois de 10 minutos
function dropChunk(key){ for (const e of enemies.filter(e => e.chunk === key)) removeEnemy(e); enemies = enemies.filter(e => e.chunk !== key); }
function removeEnemy(e){ unwhiten(e); e.label.remove(); e.aura?.material.dispose(); if (e.hero) e.hero.dispose(); else { e.group.traverse(o => o.material?.dispose()); e.anim.dispose(); e.group.removeFromParent(); } }
function makeLabel(text, bar, color){
  const d = document.createElement('div'); d.className = 'lb'; d.textContent = text; if (color) d.style.color = color;
  if (bar){ const b = document.createElement('div'); b.className = 'bar'; b.innerHTML = '<s style="width:100%"></s><i style="width:100%"></i>'; d.append(b); }
  d.style.visibility = 'hidden'; $('labels').append(d); return d;
}


// não manda desenhar monstro e gente que está atrás de morro ou casa
let occT = 0, dressT = 0;
function drawVisible(dt){
  // a sombra é desenhada um quadro sim, um não, e o three.js achava que o esqueleto já estava atualizado no quadro seguinte:
  // o corpo saía atrasado e a cabeça e a espada não. Um número de quadro novo obriga a atualizar.
  renderer.info.render.frame++;
  if (!area) return renderer.render(scene, camera);   // no lobby o mundo ainda não existe
  if ((dressT -= dt) <= 0){ dressT = .7; dressScene(scene); batata(scene, !!video().weak); }
  GFXU.sol.value.copy(sun.position).sub(sun.target.position).normalize().transformDirection(camera.matrixWorldInverse);
  const off = window.__noocclusion;
  if ((occT -= dt) <= 0){ occT = .15; area.occlude(camera.position, !off); }
  const hide = [];
  const test = (g, h, r) => { if (!off && g.visible && figureHidden(camera.position, g, h, r, area.walls())){ g.visible = false; hide.push(g); } };
  for (const e of enemies) test(e.group, e.h || 2, e.r || 1);
  for (const n of npcActors) if (n.group) test(n.group, 2, .6);
  for (const p of social.players.values()) test(p.hero.group, 2, .6);
  agua(P.pos.x, P.pos.z);
  const v = video(), dark = !!salao?.on;
  if (v.gBrilho || v.gNevoa || v.gSombra){
    pos ||= criarPos(renderer);
    pos.render(scene, camera, { aa:v.aa && level() !== 'media', brilho:v.gBrilho ? (dark ? 1 : .42) : 0, corte:dark ? .72 : 1.15, cinema:v.gSombra, nevoa:v.gNevoa && mode === 'play',
      tempo:clockT, chao:dark ? 0 : ground(P.pos.x, P.pos.z), longe:scene.fog.far*.95, cor:scene.fog.color });
  } else renderer.render(scene, camera);
  for (const g of hide) g.visible = true;
}
const stream = budget => area.stream(P.pos.x, P.pos.z, yaw, budget, spawnChunk, dropChunk, video().view/100);
// coloca o jogador em um ponto do mundo (começo do jogo e volta para a cidade)
function place(x, z, face = Math.PI){
  if (salao?.on && !noSalaoEscuro(x, z)) sairSalao();
  if (cave?.on && !noCaverna(x, z)) sairCaverna();
  if (!x && !z) pitch = .09;   // nascendo na cidadela: olha reto para o ovo e o castelo
  P.vx = P.vz = P.kx = P.kz = P.y = P.vy = P.sup = 0; P.climb = null; endSlide(); trauma = freeze = 0; P.slam = false; P.comboT = 0; P.heal = 0; P.potCd = 0; P.atkCd = 0; P.hitQueue = []; P.land = null; P.sta = 100; P.tired = false; P.runOn = false; P.riding = false; P.dj = false; resetSkills(); blockHold = false; duel = null;
  shots.forEach(o => toss(o.obj)); shots = []; drops.forEach(d => toss(d.obj)); drops = [];
  enemies.filter(e => e.type === 'rival').forEach(removeEnemy); enemies = enemies.filter(e => e.type !== 'rival');
  P.pos.set(x,0,z); P.face = yaw = face; stream(99);
  snake && snake.place(x + 1.4, z + 1); setCrouch(false); setProne(false); pet.fight = false; pet.target = null; reveal(x, z); enterBiome(biomeAt(x,z));
}
function enterBiome(id){
  area.id = id; if (mode === 'play') quest('reach', id); const A = id === 'salao' ? cave?.on ? { nome:cave.d.nome, sub:'Três câmaras. O chefe está na última' } : { nome:'Salão do Gigante', sub:'Limpe cada sala para avançar' } : AREAS[id]; $('ban-t').textContent = A.nome; $('ban-s').textContent = A.sub; $('banner').classList.add('on'); setTimeout(() => $('banner').classList.remove('on'), 2300);
}
function loadWorld(){
  initFx(scene);
  bakeNature(renderer); area = buildWorld(); scene.add(area.group); applyExtras();
  for (const n of area.npcs){
    // loja com vendedor: o boneco fica atrás do balcão; sem vendedor (mural, criadouro) é só o ponto
    const h = n.kind ? new Hero(n.kind, n.color, 1.75) : null, g = h ? h.group : new THREE.Group();
    g.position.set(n.lx, ground(n.lx, n.lz) + (h ? .34 : 0), n.lz); g.rotation.y = -n.lado*Math.PI/2; scene.add(g);
    npcActors.push({ ...n, use:n.label, hero:h, group:g, label:makeLabel(n.dono || n.nome, false, '#ffd666') }); }
  const h = new Hero('barbarian', 5, 1.75); h.group.position.set(-4.5, ground(-4.5,70), 70); h.group.rotation.y = 1.2; scene.add(h.group);
  npcActors.push({ id:'rival', x:-4.5, z:70, hero:h, group:h.group, label:makeLabel('Caio · ovo dourado', false, '#ff9d5c'), use:'Desafiar (PvP)' });
  // portais e baús entram na lista fixa: a outra é refeita a cada pedaço de mundo carregado
  buildPortals(area.group, area.fixos); chests = buildChests(area.group);
  for (const [x, z] of CHESTS) area.fixos.push({ x, z, r:.7, top:ground(x,z) + .9 }); area.refresh();
  for (const d of DUNGEONS) npcActors.push({ id:'dg', d, x:d.x, z:d.z, group:d.group, top:5.2, label:makeLabel(`${d.nome} · Nv ${d.lv}`, false, '#8fe0ff'), use:'Entrar na caverna' });
  npcActors.push({ id:'cave-out', x:CAV_SAIDA.x, z:CAV_SAIDA.z, group:new THREE.Group(), top:3, label:makeLabel('Saída', false, '#d9f2ff'), use:'Sair da caverna' });
  // a entrada de pedra do salão escuro, na floresta perto da vila
  const porta = prop('entrada').scene.clone(), gx = -30, gz = 54; porta.scale.setScalar(8); porta.position.set(gx, ground(gx, gz) - .1, gz); porta.rotation.y = Math.atan2(-gx, -gz); area.group.add(porta);
  const rot = porta.rotation.y; for (const s of [-1, 1]) area.fixos.push({ x:gx + Math.cos(rot)*3*s, z:gz - Math.sin(rot)*3*s, r:1.2 }); area.fixos.push({ x:gx - Math.sin(rot)*1.4, z:gz - Math.cos(rot)*1.4, r:2 }); area.refresh();
  const boca = glow(0xffa020, 5); boca.position.set(gx + Math.sin(rot)*.6, ground(gx, gz) + 2.2, gz + Math.cos(rot)*.6); boca.material.opacity = .45; area.group.add(boca);
  const ix = gx + Math.sin(rot)*3, iz = gz + Math.cos(rot)*3;
  npcActors.push({ id:'salao-in', x:ix, z:iz, group:porta, top:8.6, label:makeLabel('Salão do Gigante ☠️', false, '#ffb840'), use:'Descer ao salão' });
  for (const [id, x, z, nome, use] of [['salao-out', SAIDA.x, SAIDA.z, 'Saída', 'Sair do salão'], ['salao-bau', TRONO.x, TRONO.z + 5.5, 'Baú do Gigante', 'Abrir baú']]){
    const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g); npcActors.push({ id, x, z, group:g, label:makeLabel(nome, false, '#8fe0ff'), use }); }
  npcActors.forEach(n => n.group.visible = false);
}
/* ---------- masmorras e baús ---------- */
let chests = [], run = null;
function startDungeon(d, floor, leader){
  if (run) return toast('Você já está numa masmorra');
  const n = floor ?? data.dungeons?.[d.id] ?? 0;
  // leader = quem abriu: os monstros são dele e os outros só acompanham
  run = { d, floor:n, wave:0, wait:2, team:party.size, list:[], leader:leader || null, members:new Map(), sent:0, heard:performance.now() };
  toast(`${d.nome} · andar ${n+1}. Fique perto do portal!`); play('invite', .8);
  if (floor === undefined) say('masmorra', { d:d.id, floor:n });
}
function endDungeon(){ if (!run) return; for (const e of run.list) if (enemies.includes(e)){ removeEnemy(e); enemies = enemies.filter(x => x !== e); } run = null; }
function dungeonWin(){
  const { d } = run, lv = B.dungeonLv(d.lv, lvl(), run.floor), coins = Math.round((25 + Math.min(lv, 100)*5)*(run.team ? 1.5 : 1));
  data.coins += coins; data.dungeons ||= {}; data.dungeons[d.id] = Math.max(data.dungeons[d.id] || 0, run.floor + 1);
  for (let i = 0; i < 3 + (run.team ? 1 : 0); i++) dropAt(d.x + Math.sin(i*1.8)*3, d.z + Math.cos(i*1.8)*3, { item:Items.loot(lv + 4, i === 0) });
  if (!run.leader) for (const id of run.members.keys()) social.send(id, 'dgfim');
  feed(B.dungeonXp(lvl(), lv)); quest('dungeon', d.id); toast(`Masmorra vencida! +${coins} moedas. Andar ${run.floor+2} liberado.`); play('win', .9); run = null; save();
}
function dgMonster(type, x, z, lv){
  const e = makeEnemy(type, x, z, lv); e.dg = true; e.aggro = 600; e.hx = run.d.x; e.hz = run.d.z; e.chunk = 'dg'; e.gi = run.list.length; run.list.push(e); return e;
}
// convidado: o que o dono da masmorra mandou
function dgState(id, m){
  if (!run || run.leader !== id || run.d.id !== m.d || !Array.isArray(m.list)) return;
  if (m.end){ run.leader = null; return; }
  run.heard = performance.now(); run.floor = Math.max(0, Math.min(999, m.floor|0));
  if (m.wave !== run.wave){
    run.wave = Math.max(0, Math.min(3, m.wave|0)); for (const e of run.list) if (enemies.includes(e) && !e.gone){ removeEnemy(e); enemies = enemies.filter(x => x !== e); } run.list = [];
    if (run.wave) toast(run.wave === 3 ? 'Chefe!' : `Onda ${run.wave} de 3`), play(run.wave === 3 ? 'roar' : 'growl', .6);
  }
  m.list.slice(0, 16).forEach((a, i) => {
    const [type, x, z, face, moving, hp, max, lv, dmg] = a; if (!TYPES[type] || !Number.isFinite(x) || !Number.isFinite(z)) return;
    let e = run.list[i];
    if (!e){ e = dgMonster(type, x, z); e.lv = lv|0; e.max = +max || e.hp; e.dmg = +dmg || e.dmg; e.hp = Math.min(e.max, +hp || 0); e.label.firstChild.textContent = `${e.nome} · Nv ${e.lv}`; if (!(hp > 0)){ removeEnemy(e); enemies = enemies.filter(x => x !== e); e.gone = 1; } return; }
    if (e.gone) return;
    if (!(hp > 0)) return slay(e, 0, [data.id]);
    if (hp < e.hp){ e.hit = 1; e.anim?.hit(); }
    e.hp = Math.min(e.max, +hp); e.net = { x, z, face:+face || 0, moving:!!moving, at:performance.now() };
  });
}
// dono: golpe de um companheiro
function dgHit(id, m){
  if (!run || run.leader || !run.members.has(id) || m.w !== run.wave) return;
  const e = run.list[m.i|0], v = +m.dmg; if (!e || e.gone || !(v > 0)) return;
  e.hp -= Math.min(v, Math.max(2000, e.max*.4)); e.aggro = 600; e.hit = 1;
  if (e.hp <= 0) slay(e, 0, [data.id]); else if (!e.wind){ e.hero?.act('Hit_A', .3, 1.5); e.anim?.hit(); }
}
function dgSend(){
  const now = performance.now(); if (now - run.sent < 100) return; run.sent = now;
  if (run.leader){ if (!run.ping || now - run.ping > 900){ run.ping = now; social.send(run.leader, 'dg-aqui', { d:run.d.id }); } if (now - run.heard > 8000) run.leader = null; return; }
  for (const [id, at] of run.members) if (now - at > 4000 || !social.players.has(id)) run.members.delete(id);
  if (!run.members.size) return;
  run.team = Math.max(run.team, run.members.size);
  const list = run.list.map(e => [e.type, +e.x.toFixed(2), +e.z.toFixed(2), +e.face.toFixed(2), e.walking ? 1 : 0, e.gone ? 0 : Math.ceil(e.hp), e.max, e.lv, e.dmg]);
  for (const id of run.members.keys()) social.send(id, 'dg', { d:run.d.id, floor:run.floor, wave:run.wave, list });
}
// companheiro mais perto do monstro que eu (só para quem é dono da masmorra)
function closerMate(e, mine){
  let best = null, bd = hero.dead ? 1e9 : mine;
  for (const id of run.members.keys()){ const p = social.players.get(id); if (!p || p.dead) continue; const k = Math.hypot(p.x-e.x, p.z-e.z); if (k < bd){ bd = k; best = p; } }
  return best;
}
function updateDungeon(dt){
  for (const c of chests){ c.group.visible = !hidden(c.x, c.z, 2) && !((data.chests?.[c.i] || 0) > Date.now()); }
  if (!run) return;
  const { d } = run;
  if (Math.hypot(P.pos.x-d.x, P.pos.z-d.z) > 30){ for (const id of run.members.keys()) social.send(id, 'dg', { d:d.id, end:true, list:[] }); endDungeon(); return toast('Você saiu da masmorra'); }
  dgSend();
  if (run.leader) return;
  if (run.list.some(e => !e.gone)) return;
  if ((run.wait -= dt) > 0) return;
  if (run.wave === 3) return dungeonWin();
  run.wave++; run.wait = 2.5; for (const e of run.list) if (enemies.includes(e)){ removeEnemy(e); enemies = enemies.filter(x => x !== e); } run.list = []; run.team = Math.max(run.team, run.members.size); const boss = run.wave === 3, count = boss ? 3 : 2 + run.wave + (run.team ? 2 : 0);
  for (let i = 0; i < count; i++){
    const a = i*2.4 + run.wave, type = boss && i === 0 ? d.boss : d.pool[(i + run.wave) % d.pool.length], lv = B.dungeonLv(d.lv, lvl(), run.floor), e = dgMonster(type, d.x + Math.sin(a)*(7 + i%3*2), d.z + Math.cos(a)*(7 + i%3*2), lv);
    if (run.team) e.max = e.hp = Math.round(e.hp*1.4);
    e.label.firstChild.textContent = `${e.nome} · Nv ${lv}`;
  }
  toast(boss ? 'Chefe!' : `Onda ${run.wave} de 3`); play(boss ? 'roar' : 'growl', .6);
}
function openChest(c){
  data.chests ||= {}; if ((data.chests[c.i] || 0) > Date.now()) return;
  const lv = Math.max(1, lvl()), coins = 8 + lv*2; data.chests[c.i] = Date.now() + 600000; data.coins += coins;
  dropAt(c.x + 1.2, c.z + .6, { item:Items.loot(lv + 2) }); play('chest', .8); toast(`Baú escondido! +${coins} moedas`); save();
}
function travel(to){ const A = AREAS[to]; const k = 150/(Math.hypot(A.x, A.z) || 1); place(A.x*k, A.z*k, Math.atan2(A.x, A.z)); }

/* ---------- salão do gigante ---------- */
let salao = null, indo = false, volta = null, premioXp = 0, premioT = 0, caiu = null, pTrail = null;
const TA = new THREE.Vector3(), TB2 = new THREE.Vector3();
function bossTrail(e){
  pTrail ||= makeTrail(0xffa515);
  const on = e.anim.busy && e.golpe?.fio && !e.gone && e.anim.blade(TA, TB2);
  // só um fio fino de luz na ponta da lâmina, com faíscas soltas ao longo dela
  if (on){ pTrail.feed(TA, TB2); const k = Math.random(); sparks(TA.x + (TB2.x - TA.x)*k, TA.y + (TB2.y - TA.y)*k, TA.z + (TB2.z - TA.z)*k, 2, 0xffc040); } else pTrail.feed(null);
}
async function entrarSalao(){
  if (indo || run) return;
  const falta = (data.hall?.until || 0) - Date.now();
  if (falta > 0 && !TEST) return toast(`O Gigante volta em ${Math.ceil(falta/60000)} min`);
  indo = true; toast('Descendo para o salão...');
  try { await loadSalao(); } catch (e) { indo = false; return toast('Não deu para carregar o salão. Tente de novo.'); }
  indo = false; if (mode !== 'play' || hero.dead) return;
  salao ||= criarSalao(scene);
  volta = { x:P.pos.x, z:P.pos.z };
  if (P.riding) mount(false); P.flying = false;
  salao.on = true; salao.group.visible = true; salao.fecha(); salao.limpa(); caiu = null; premioXp = 0;
  area.setDentro(() => salao.paredes());
  place(ENTRADA.x, ENTRADA.z, Math.PI); pitch = .3;
  const lv = B.dungeonLv(12, lvl(), 0);
  SALAS.forEach((s, i) => s.bichos.forEach(([type, x, z]) => {
    const e = makeEnemy(type, SALAO.x + x, SALAO.z + z, type === 'gigante' ? lv + 2 : lv);
    e.dg = e.hall = true; e.sala = i; e.chunk = 'hall'; e.face = 0; e.group.rotation.y = 0;
  }));
  play('invite', .9);
}
// as quatro masmorras são cavernas: o bando fica lá dentro, morreu fica morto e volta só depois de um tempo
let cave = null, voltaCave = null;
function entrarCaverna(d){
  if (indo || run || salao?.on) return;
  cave ||= criarCaverna(scene);
  voltaCave = { x:P.pos.x, z:P.pos.z };
  if (P.riding) mount(false); P.flying = false;
  cave.on = true; cave.limpa = false; cave.group.visible = true; cave.abrir(d);
  area.setDentro(() => cave.solids);
  place(CAV_ENTRADA.x, CAV_ENTRADA.z, Math.PI); pitch = .3;
  const andar = data.dungeons?.[d.id] || 0, lv = B.dungeonLv(d.lv, lvl(), andar);
  const bandos = [[0,-16,5], [9,-41,7], [-3,-72,5]];
  let n = 0, vivos = 0; cave.falta = 0;
  bandos.forEach(([cx, cz, quantos], sala) => { for (let i = 0; i < quantos; i++, n++){
    const boss = sala === 2 && i === 0, vaga = `cv-${d.id}${n}`, volta = deadUntil(vaga);
    if (volta > Date.now()){ cave.falta = Math.max(cave.falta, volta - Date.now()); continue; }
    const a = i*2.4 + sala, r = boss ? 0 : 3 + (i%3)*2;
    const e = makeEnemy(boss ? d.boss : d.pool[(i + sala) % d.pool.length], CAVERNA.x + cx + Math.sin(a)*r, CAVERNA.z + cz + Math.cos(a)*r - (boss ? 5 : 0), lv);
    e.dg = e.cave = true; e.vaga = vaga; e.sala = sala; e.chunk = 'cave'; e.face = 0; vivos++; } });
  if (!vivos){ cave.limpa = true; toast(`Você já limpou essa caverna. O bando volta em ${Math.ceil(cave.falta/60000)} min`); }
  play('invite', .8);
}
function sairCaverna(){
  if (!cave?.on) return;
  cave.on = false; cave.group.visible = false;
  for (const e of enemies.filter(e => e.cave)) removeEnemy(e); enemies = enemies.filter(e => !e.cave);
  area.setDentro(null);
}
function cavernaLimpa(){
  const d = cave.d, lv = B.dungeonLv(d.lv, lvl(), data.dungeons?.[d.id] || 0), coins = 25 + Math.min(lv, 100)*5;
  cave.limpa = true; data.coins += coins; data.dungeons ||= {}; data.dungeons[d.id] = (data.dungeons[d.id] || 0) + 1;
  for (let i = 0; i < 3; i++) dropAt(P.pos.x + Math.sin(i*2.1)*2, P.pos.z + Math.cos(i*2.1)*2, { item:Items.loot(lv + 4, i === 0) });
  feed(B.dungeonXp(lvl(), lv)); quest('dungeon', d.id); toast(`${d.nome} limpa! +${coins} moedas`); gained(`+${coins} moedas`, '#ffd666'); play('win', .9); save();
}
// ?pele: cobra no nível 85, ainda com quatro cabeças, a poucos passos da pele
function irNaPele(){
  data.xp = Math.max(data.xp, xpFor(85)); data.petKind = 'cobra'; data.petXp.cobra = Math.max(data.petXp.cobra || 0, xpFor(85));
  data.pele = false; data.dona = false; data.potions = 5; data.tut2 = true;
  equipaTeste(); newSnake(); petReset(); place(PELE.x, PELE.z - 13, 0); pitch = .3; P.invul = 4;
  snake.place(P.pos.x + 1.4, P.pos.z - 1); toast('Ande até a pele de cobra (facho azul) pra ganhar a quinta cabeça.');
}
function equipaTeste(){
  for (const [slot, base] of Object.entries({ weapon:'espada', shield:'escudo', head:'elmo', chest:'peitoral', boots:'bota', ring:'anel', neck:'amuleto' })) data.equip[slot] = Items.key(base, 11, 4, 0);
  statsMemo = null; refit(); P.maxHp = maxHp(); P.hp = P.maxHp;
}
// ?gigante: personagem de teste forte, salas da frente já vazias e o Gigante logo adiante
async function irAoGigante(){
  data.xp = Math.max(data.xp, xpFor(45)); data.potions = 5; data.tut2 = true;
  equipaTeste();
  await entrarSalao(); if (!salao?.on) return;
  for (const e of enemies.filter(e => e.hall && e.sala < 3)) removeEnemy(e);
  enemies = enemies.filter(e => !(e.hall && e.sala < 3));
  // só neste atalho: metade da vida e golpe mais fraco, para dar para derrubar rápido e ver o final
  for (const g of enemies) if (g.hall){ g.hp = g.max = Math.round(g.max/2); g.dmg = Math.round(g.dmg*.6); }
  place(SALAO.x, SALAO.z - 83, Math.PI); pitch = .3; P.invul = 4;
}
function sairSalao(){
  if (!salao?.on) return;
  salao.on = false; salao.group.visible = false; salao.limpa(); premioXp = 0; caiu = null; pTrail?.feed(null);
  for (const e of enemies.filter(e => e.hall)) removeEnemy(e); enemies = enemies.filter(e => !e.hall);
  area.setDentro(null);
}
function giganteCaiu(e){
  const coins = 200 + Math.min(e.lv, 100)*8; data.coins += coins; gained(`+${coins} moedas`, '#ffd666');
  premioXp = Math.max(1, Math.round(B.killXp(lvl(), e.lv, e.tier)*e.xpW)); premioT = 0;
  caiu = { x:e.x, z:e.z, lv:e.lv, orbes:false, espada:false };
  data.hall = { until:Date.now() + ESPERA };
  toast('O Gigante de Nyx caiu!'); play('win', .9); save();
}
function atualizaSalao(dt, t){
  if (!salao?.on) return;
  const sala = salaDe(P.pos.z);
  salao.portas.forEach((q, i) => { if (!q.aberta && !enemies.some(e => e.hall && e.sala === i && !e.gone)){ salao.abre(i); area.refresh(); toast('A passagem abriu'); play('chest', .8); } });
  for (const e of enemies) if (e.hall && !e.gone && e.sala === sala) e.aggro = Math.max(e.aggro, 5);
  if (caiu){ premioT += dt;
    // primeiro o corpo se desfaz; depois saem as esferas, a espada se forma e o baú aparece
    if (!caiu.orbes && premioT > 4.6){ caiu.orbes = true; salao.orbes(caiu.x, 2.5, caiu.z, 30); play('essence', .8); }
    if (!caiu.espada && premioT > 5.6){ caiu.espada = true; const rar = Math.random() < .08 ? 4 : Math.random() < .35 ? 3 : 2, tier = Items.relicTop(caiu.lv);
      salao.cilindro(caiu.x, caiu.z, Items.key('presanyx', tier, rar)); salao.abreBau(); salao.soltaPerola(caiu.x + 3, caiu.z + 2); play('forge', .9); }
  }
  const got = salao.update(t, dt, P.pos);
  if (got && premioXp){ const n = premioXp; premioXp = 0; feed(n); }
  const q = salao.premio;
  if (q && q.t > 2 && Math.hypot(P.pos.x - q.x, P.pos.z - q.z) < 1.4){
    if (data.bag.length >= 20){ if (!q.avisou){ q.avisou = true; toast('Mochila cheia: libere um espaço para pegar a espada'); } }
    else { data.bag.push(q.item); const it = Items.info(q.item); gained(it.nome, '#' + new THREE.Color(Items.RARS[it.rar].color).getHexString()); play('pickup', .9); salao.tiraPremio(); save(); }
  }
  const pe = salao.perola;
  if (pe && pe.t > 1.5 && petAlive() && Math.hypot(snake.pos.x - pe.x, snake.pos.z - pe.z) < 1.6 + snake.h*.3){
    salao.comePerola(); const n = Math.max(1, Math.round(B.killXp(lvl(), lvl(), 'elite'))); feed(n); toast('Seu pet comeu a pérola!'); play('essence', .9); }
}
function abrirBau(){
  const b = salao?.bau; if (!b || b.aberto) return; b.aberto = true; b.m.scale.multiplyScalar(1.15);
  const n = Math.max(1, Math.round(B.killXp(lvl(), lvl(), 'chefe')*.6)), coins = 100 + Math.min(lvl(), 100)*4;
  data.coins += coins; gained(`+${coins} moedas`, '#ffd666'); feed(n);
  for (let i = 0; i < 2; i++) dropAt(b.x + (i ? 2 : -2), b.z + 1.6, { item:Items.loot(lvl() + 2, !i) });
  salao.orbes(b.x, 1.5, b.z, 14); play('chest', 1); save();
}

/* ---------- missões ---------- */
// onde cada missão se resolve: o lugar mais perto de você
function questSpot(m){
  if (Quests.isReady(m) || m.type === 'level') return null;
  const boss = BOSSES.find(b => b[0] === m.goal);
  if (m.type === 'kill' && boss) return { x:boss[1], z:boss[2], nome:TYPES[m.goal].nome.replace(/^\P{L}+/u, '') };
  if (m.type === 'dungeon'){ const d = DUNGEONS.find(d => d.id === m.goal); return d && { x:d.x, z:d.z - 3, nome:d.nome }; }
  const list = m.type === 'reach' ? [m.goal] : Object.keys(POOL).filter(k => POOL[k].includes(m.goal));
  return list.map(k => ({ x:AREAS[k].x*1.4, z:AREAS[k].z*1.4, nome:AREAS[k].nome })).sort((a,b) => Math.hypot(a.x-P.pos.x, a.z-P.pos.z) - Math.hypot(b.x-P.pos.x, b.z-P.pos.z))[0] || null;
}
function questWhere(m){
  const s = questSpot(m); if (!s) return '';
  const d = Math.hypot(s.x - P.pos.x, s.z - P.pos.z);
  return d < 25 ? `Você já está em ${s.nome}. Procure por perto.` : `${s.nome}: olhe para ${heading(P.pos.x, P.pos.z, s.x, s.z)} e siga uns ${Math.round(d/10)*10} m.`;
}
function quest(type, goal, friend){ if (!friend && (type === 'reach' || type === 'dungeon')) say('prog', { k:type, g:goal }); for (const m of Quests.event(type, goal, lvl(), friend)){ toast(`Missão pronta: ${m.title}. Abra o caderno 📓 para receber.`); play('invite', .7); } hudT = 0; }
// essência da missão: uma fatia da barra do seu nível
const questPay = m => B.questXp(lvl(), TYPES[m.goal]?.boss || m.type === 'dungeon' ? 25 : Math.max(5, (m.need || 1)*2), m.id[0] === 'h' ? 1.5 : 1);
function claim(id){
  if (Quests.active().find(m => m.id === id)?.reward.item && data.bag.length >= 20) return toast('Mochila cheia: libere um espaço');
  const m = Quests.active().find(q => q.id === id), r0 = Quests.finish(id); if (!r0) return; const r = { ...r0 };
  data.coins += r.coins || 0; if (r.item) data.bag.push(r.item); play('win', .7);
  if (r.xp) feed(r.xp = questPay(m));
  toast(`Recompensa: ${r.coins} 🪙${r.xp ? ` · ${r.xp} essência` : ''}${r.item ? ` · ${Items.info(r.item).nome}` : ''}`); hudT = 0; save(); openQuests();
}
function openQuests(){
  openModal('Caderno de missões', b => {
    b.append(el('p', party.size ? '👥 Você está em grupo: caçadas aceitas agora pedem mais, pagam o dobro e contam para todos. O que você aceitar aparece para o grupo.' : 'Tudo aqui é opcional. Até 4 de uma vez. Chame um amigo (botão 👥) para missões em grupo.', 'note'));
    const card = (m, ...buttons) => { const r = el('div', undefined, 'item quest' + (m.id[0] === 'h' ? ' epico' : '')), tx = el('span');
      const gain = [`${m.reward.coins} 🪙`, m.reward.xp && `${B.short(questPay(m))} essência`, m.reward.item && Items.info(m.reward.item).nome].filter(Boolean).join(' · ');
      tx.append(el('b', m.title), el('small', m.text + (m.have !== undefined ? ` (${Math.min(m.have, m.need)}/${m.need})` : '')));
      const where = questWhere(m), spot = questSpot(m); if (where) tx.append(el('small', where, 'where-tx'));
      tx.append(el('small', 'Prêmio: ' + gain)); r.append(tx, ...buttons);
      if (spot && m.have !== undefined) r.append(btn('Marcar caminho', () => { setWay({ id:'missao', ...spot }); closeModal(); toast(`Siga o marcador vermelho na régua: ${spot.nome}`); }));
      return r; };
    const mine = Quests.active();
    if (mine.length) b.append(el('h3', 'Aceitas'));
    for (const m of mine) b.append(card(m, Quests.isReady(m) ? btn('Receber', () => claim(m.id), 'primary') : btn(Quests.pinned()?.id === m.id ? '📌' : 'Seguir', () => { Quests.pin(m.id); hudT = 0; openQuests(); }),
      btn('✕', () => { Quests.drop(m.id); hudT = 0; openQuests(); })));
    if (party.size && mine.length) b.append(btn('Chamar o grupo para minhas missões', () => { for (const m of mine) shareQuest(m.id); toast('Convite enviado ao grupo'); openQuests(); }));
    b.append(el('h3', 'Disponíveis'));
    for (const m of Quests.offered(lvl())) b.append(card(m, btn('Aceitar', () => { if (!Quests.accept(m, party.size > 0)) return toast('Termine ou solte uma missão antes'); shareQuest(m.id); if (m.type === 'level') quest('level'); if (m.type === 'reach' && area.id === m.goal) quest('reach', m.goal); hudT = 0; openQuests(); }, 'primary')));
  });
}

/* ---------- combate ---------- */
function float(x, y, z, text, color){
  const v = new THREE.Vector3(x, y + ground(x,z), z).project(camera); const d = document.createElement('div'); d.className = 'dmg'; d.textContent = text; d.style.color = color;
  d.style.left = (v.x+1)/2*innerWidth + 'px'; d.style.top = (1-v.y)/2*innerHeight + 'px'; $('labels').append(d); setTimeout(() => d.remove(), 900);
}
// diferença de nível pesa: o fraco bate pouco no forte e apanha muito mais
const weak = gap => Math.max(.08, 1/(1 + gap*.28));
const strong = gap => 1 + Math.min(12, Math.max(0, gap))*.14;
// agachado atrás de pedra ou árvore, o monstro não te vê
function covered(e){
  if (!P.crouch && !P.prone) return false;
  const dx = P.pos.x-e.x, dz = P.pos.z-e.z, q = dx*dx + dz*dz;
  return area.obstacles.some(o => { if (o.ghost || o.r < .6 || q < .1) return false; const k = ((o.x-e.x)*dx + (o.z-e.z)*dz)/q; return k > .1 && k < .97 && Math.hypot(e.x + dx*k - o.x, e.z + dz*k - o.z) < o.r; });
}
function setProne(on){
  if (on && (!canAct() || P.y > 0)) return; if (on && P.crouch) setCrouch(false);
  P.prone = on; if (hero) hero.prone = on; $('b-prone').classList.toggle('on', on);
}
function setCrouch(on){ if (on && (!canAct() || P.y > 0)) return; if (on && startSlide()) return; if (on && P.prone) setProne(false); P.crouch = on; if (hero) hero.crouching = on; $('b-crouch').classList.toggle('on', on); }
const nearest = range => enemies.filter(e => !e.gone).map(e => [Math.hypot(e.x-P.pos.x, e.z-P.pos.z) - e.r, e]).filter(a => a[0] < range).sort((a,b) => a[0]-b[0])[0]?.[1];
function canAct(){ return mode === 'play' && !hero.dead && !isEditing() && $('modal').classList.contains('hidden') && !traveling; }
// três golpes em sequência; o terceiro é mais forte. No ar, vira um golpe de cima pra baixo.
const COMBOS = {
  magic:['Spellcast_Shoot','Spellcast_Shoot','Spellcast_Shoot'],
  heavy:['1H_Melee_Attack_Chop','1H_Melee_Attack_Slice_Horizontal','2H_Melee_Attack_Chop'],
  sword:['1H_Melee_Attack_Slice_Diagonal','1H_Melee_Attack_Slice_Horizontal','1H_Melee_Attack_Stab'],
};
const staff = () => equipped('weapon') ? ['cajado','a_cajadocristal'].includes(equipped('weapon').base) : data.look.weapon === 'staff';
function attack(){
  if (!canAct() || P.atkCd > 0 || P.slam) return;
  if (P.riding) return petStrike();
  if (P.crouch) setCrouch(false); if (P.prone) setProne(false);
  const style = weaponStyle(), mage = style === 'magic';
  const w = equipped('weapon'), fast = Math.min(1.25, w?.speed || 1), reach = w?.range || 0, me = stats(), cat = category();
  // dano de um golpe de peso 1; arma lenta bate mais forte e arma rápida mais fraco, com o mesmo DPS
  const dmg = me.atk*B.CAT[cat].C/fast*(buff('power') ? 1.3 : 1);
  const e = mage ? aimed(15) : nearest(3.6 + reach);
  if (e) P.face = Math.atan2(e.x-P.pos.x, e.z-P.pos.z); else if (!touch) P.face = yaw;
  if (P.y > .25){ P.slam = true; P.atkCd = .9; P.atkMax = .9; P.vy = Math.min(P.vy, -6); hero.act('1H_Melee_Attack_Chop', .55, 1.7); hero.swing(.5, 1, 1.3); play('swing3', .7); return; }
  if (style === 'bow') return shoot(aimed(30), dmg, fast*me.speed);
  if (cat === 'martelo') return hammerAttack(e, dmg, fast*me.speed, reach);
  if (style === 'heavy') return heavyAttack(e, dmg, fast*me.speed, reach);
  const wait = mage ? (staff() ? 2.2 : 1.5)/(fast*me.speed) : 0;
  P.combo = P.comboT > 0 && !P.heavyCombo ? (P.combo + 1) % 3 : 0; P.heavyCombo = false; P.comboT = wait + .9; const last = P.combo === 2;
  P.atkCd = wait || (last ? .7 : .45)/(fast*me.speed); P.atkMax = P.atkCd;
  hero.act(COMBOS[style][P.combo], last ? .55 : .42, last ? 1.6 : 1.9); play(mage ? 'click' : ['swing1','swing2','swing3'][P.combo], .55);
  const side = P.combo === 1 ? -1 : 1; hero.swing(last ? .55 : .42, side, last ? 1.3 : 1); if (last && !mage) hero.spin(.45, 1);
  if (!mage) setTimeout(() => { if (!hero.dead) slashArc({ x:P.pos.x, y:P.y, z:P.pos.z }, P.face, last ? 0xffd666 : 0xdfeaff, { r:(last ? 2.8 : 2.2) + reach, sweep:last ? 5 : 2.6, side, tilt:P.combo === 0 ? .45*side : 0 }); }, last ? 150 : 110);
  const power = staff() ? 2.1 : 1.5;
  if (mage){ P.hitQueue.push({ t:.18, spell:{ face:P.face, dmg: dmg*power*(last ? 1.4 : 1), big:last, cat } }); return; }
  if (!e || Math.hypot(e.x-P.pos.x, e.z-P.pos.z) > 1.4){ const v = last ? 7 : 4; P.vx = Math.sin(P.face)*v; P.vz = Math.cos(P.face)*v; }
  P.hitQueue.push({ t:.2, dmg: last ? dmg*1.6 : dmg, range:(last ? 3 : 2.7) + reach, big:last });
}
// espada pesada: combo de 5 golpes, o último joga o inimigo longe
function heavyAttack(e, dmg, fast, reach){
  const i = P.combo = P.comboT > 0 && P.heavyCombo ? (P.combo + 1) % 5 : 0; P.heavyCombo = true;
  const time = COMBO_TIME[i]/fast, last = i === 4; P.comboT = time + .75; P.atkCd = P.atkMax = time*.86;
  hero.slash(i, time); if (i === 3) hero.spin(time*.8, 1); if (i === 1) hero.sp = null;
  const at = time*HIT_AT[i];
  setTimeout(() => { if (hero.dead || mode !== 'play') return; play(['swing1','swing2','swing3','swing2','swing3'][i], .65, last ? .75 : .9);
    slashArc({ x:P.pos.x, y:P.y, z:P.pos.z }, P.face, 0xffffff, { r:(last ? 3.4 : 2.9) + reach, sweep:[3.2, 3.2, 3, 6, 2.6][i], side:i === 1 ? -1 : 1, tilt:[0, .12, .7, 0, 1.5][i], y:1.05, life:.26 });
    if (last){ dust.puff(P.pos.x + Math.sin(P.face)*2, P.pos.z + Math.cos(P.face)*2, 16, 1.4, .24); shake(.45); } }, at*1000 - 40);
  if (!e || Math.hypot(e.x-P.pos.x, e.z-P.pos.z) > 1.4){ const v = last ? 8 : 4.5; setTimeout(() => { if (!hero.dead){ P.vx = Math.sin(P.face)*v; P.vz = Math.cos(P.face)*v; } }, Math.max(0, at*1000 - 90)); }
  P.hitQueue.push({ t:at, dmg:dmg*[1.05, 1.1, 1.2, 1.3, 2][i], range:(last ? 3.6 : 3.1) + reach, big:last, heavy:true, launch:last, around:i === 3 });
}
const arrowMat = new THREE.MeshLambertMaterial({ vertexColors:true });
function arrowGeometry(){
  const part = (g, hex, z) => { g.rotateX(Math.PI/2); g.translate(0, 0, z); const c = new THREE.Color(hex), n = g.attributes.position.count, col = new Float32Array(n*3);
    for (let i = 0; i < n; i++) c.toArray(col, i*3); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g; };
  return mergeGeometries([part(new THREE.CylinderGeometry(.02, .02, 1, 6), 0x8a5c34, 0), part(new THREE.ConeGeometry(.07, .22, 8), 0xe4ecf5, .6), part(new THREE.ConeGeometry(.08, .18, 4), 0xc0392b, -.45)]);
}
function shoot(e, dmg, fast){
  if (e) P.face = Math.atan2(e.x-P.pos.x, e.z-P.pos.z); else if (!touch) P.face = yaw;
  const wait = .8/fast; P.atkCd = P.atkMax = wait; hero.act('Idle', .5, 1); hero.drawT = .42;
  setTimeout(() => { if (hero.dead || mode !== 'play') return; const y = ground(P.pos.x,P.pos.z) + (P.sup || 0) + P.y + 1.3;
    // flecha numa malha só (um desenho por flecha, mesmo com o leque)
    const obj = new THREE.Mesh(shared('arrowAll', arrowGeometry), arrowMat);
    obj.position.set(P.pos.x + Math.sin(P.face)*.7, y, P.pos.z + Math.cos(P.face)*.7); obj.rotation.y = P.face; scene.add(obj);
    shots.push({ obj, vx:Math.sin(P.face)*34, vz:Math.cos(P.face)*34, life:1, dmg:dmg*1.35, arrow:true, done:new Set() }); burst(obj.position.x, y, obj.position.z, P.face, .5); play('swing1', .7, 1.5);
    // o tiro abre em leque; cada monstro só leva uma flecha do mesmo leque (não multiplica o dano num alvo só)
    const done = shots.at(-1).done, half = (B.VOLLEY.arrows - 1)/2;
    for (let k = -half; k <= half; k++){ if (!k) continue; const a = P.face + k*B.VOLLEY.angle, extra = obj.clone(); extra.rotation.y = a; scene.add(extra);
      shots.push({ obj:extra, vx:Math.sin(a)*34, vz:Math.cos(a)*34, life:1, dmg:dmg*1.35, arrow:true, done }); } }, 260);
}
// martelo: giro, varrida e um salto mortal que esmaga o chão
function hammerAttack(e, dmg, fast, reach){
  const i = P.combo = P.comboT > 0 && P.heavyCombo ? (P.combo + 1) % 3 : 0; P.heavyCombo = true;
  const time = [.62, .6, .95][i]/fast; P.comboT = time + .8; P.atkCd = P.atkMax = time*.9;
  if (i < 2){
    hero.slash(i ? 0 : 3, time); if (!i) hero.spin(time*.75, 1);
    setTimeout(() => { if (!hero.dead) play('swing3', .7, .65); }, time*300);
    P.hitQueue.push({ t:time*(i ? .42 : .5), dmg:dmg*1.35, range:3.2 + reach, big:true, heavy:true, around:!i });
    return;
  }
  hero.slash(4, time); P.vy = 9.2; P.y = Math.max(P.y, .01); hero.jump(); hero.flip(.5); P.invul = Math.max(P.invul, .9); play('jump', .6);
  P.vx = Math.sin(P.face)*7; P.vz = Math.cos(P.face)*7;
  P.land = () => { const x = P.pos.x + Math.sin(P.face)*1.6, z = P.pos.z + Math.cos(P.face)*1.6, y = ground(x,z);
    dome(x, y, z, 4.2, 0xffd08a); sparks(x, y + .3, z, 24); dust.puff(x, z, 24, 2.2, .32); shake(.7); play('boom', .9);
    enemies.slice().forEach(o => { const d = Math.hypot(o.x-x, o.z-z); if (d < 4 + o.r){ o.bigHit = true; damageEnemy(o, dmg*2.4); if (!o.boss){ o.kx = (o.x-x)/(d || 1)*15; o.kz = (o.z-z)/(d || 1)*15; o.stun = .7; } } }); };
}
// montar no pet quando ele já é adulto
const RIDE_STAGE = 3;
const rideStage = () => data.petKind === 'dragao' ? RIDE_DRAGON : RIDE_STAGE;
const canRide = () => snake && petAlive() && petStage() >= rideStage();
function mount(on){
  if (on && (!canAct() || P.y > 0 || !canRide())){ if (!canRide()) toast(`Dá pra montar quando o pet chegar no nível ${STAGES[rideStage()].lv}.`); return; }
  if (on === !!P.riding) return; P.riding = on; P.flying = false; lift.up = lift.down = false; if (!on && P.y > 0) P.vy = 0; snake.ridden = on; setCrouch(false); setProne(false); pet.fight = false;
  const s = snake; if (s.mount) s.mount(on); else if (s.anim){ s.body.scale.setScalar(s.reach*(on ? 2 : 1)); } else { if (on){ s.base0 = s.size; s.size *= 1.7; s.head.scale.setScalar(1.6); } else { s.size = s.base0; s.head.scale.setScalar(1); } }
  hero.riding = on; burst(P.pos.x, ground(P.pos.x,P.pos.z) + .8, P.pos.z, P.face, 1.3); dust.puff(P.pos.x, P.pos.z, 8, .8); play('jump', .5);
  if (on && s.saddle){ petSound('', 'assobio'); setTimeout(() => petSound('dragao', 'voz', 1, 2), 380); toast(touch ? 'Segure ▲ para voar e ▼ para descer' : 'Segure Espaço para voar e Shift para descer'); }
}
// o botão (ou a tecla) de montar: no ar precisa pousar antes
function toggleMount(){ if (P.riding && P.flying) return toast(touch ? 'Desça com ▼ antes de desmontar' : 'Desça com Shift antes de desmontar'); mount(!P.riding); }
// sentado na sela do dragão: o quadril fica no assento, o corpo inclina junto e as mãos vão no guidão
const sitAt = new THREE.Vector3(), hipAt = new THREE.Vector3();
function rideSaddle(){
  const g = hero.group;
  if (!P.riding || !snake?.saddle){ if (hero.grips){ hero.grips = null; g.rotation.set(0, g.rotation.y, 0, 'XYZ'); } return; }
  const y = g.rotation.y; g.rotation.set(.06, y, snake.bank*.85, 'YXZ');
  hero.bones();
  if (hero.hips && !hero.hipH){ g.updateMatrixWorld(true); hero.hipH = g.worldToLocal(hero.hips.getWorldPosition(hipAt)).y; }
  snake.seatPoint(sitAt); hipAt.set(0, (hero.hipH || .6) - .1, 0).applyQuaternion(g.quaternion);
  g.position.copy(sitAt).sub(hipAt);
  hero.grips ||= [new THREE.Vector3(), new THREE.Vector3()]; snake.gripPoint(0, hero.grips[0]); snake.gripPoint(1, hero.grips[1]);
}
function celebrateLevel(was){
  const novas = SKILLS.filter(k => k.lv > was && k.lv <= lvl()).map(k => k.nome);
  celebrate({ kicker:'Subiu de nível', title:`Nível ${lvl()}!`, text:novas.length ? `Nova habilidade liberada: ${novas.join(' e ')}. Vida cheia!` : 'Mais vida, mais força e a vida cheia de novo.' });
}
// o pet mudou de fase: troca o corpo, comemora e, no dragão adulto, a câmera mostra a sela
function petEvolved(before){
  const st = petStage(); newSnake(); snake.evolve?.(before); shake(.4);
  if (data.petKind !== 'dragao') return celebrate({ kicker:'Seu pet evoluiu', big:true, title:data.petKind === 'cobra' ? STAGES[st].nome : `${PETS[data.petKind]} mais forte!`, text:'Ele ficou maior, com mais vida e mais dano.' }, 500);
  // se passou pela fase 7 (mesmo pulando várias), é a hora da sela
  const saddle = before < RIDE_DRAGON && st >= RIDE_DRAGON, [title, text] = DRAGON_NEWS[saddle ? RIDE_DRAGON : st];
  if (saddle){ if (P.riding) mount(false); cine = { t:0, time:9 }; P.invul = Math.max(P.invul, 10); }
  celebrate({ kicker:'Seu dragão evoluiu', big:true, title, text }, saddle ? 3200 : 900);
}
let cine = null;
const cineAt = new THREE.Vector3();
addEventListener('pointerdown', () => { if (cine && cine.t > 3.5){ cine = null; P.invul = Math.min(P.invul, 1); } });
// câmera da sela: gira em volta enquanto ele evolui e termina em cima das costas
function cineCamera(dt){
  if (!cine || !snake?.saddle){ cine = null; return false; }
  cine.t += dt; if (cine.t >= cine.time){ cine = null; return false; }
  const smooth = (a, b) => THREE.MathUtils.smoothstep(cine.t, a, b), turn = smooth(2.6, 5.4), h = snake.h;
  snake.seatPoint(cineAt); const center = snake.group.position;
  const ang = snake.dir + 2.5 - 1.2*smooth(0, 2.6) + (Math.PI - 1.3)*turn + .5*smooth(6, 9), dist = THREE.MathUtils.lerp(h*2.5, h*1.05, turn), up = THREE.MathUtils.lerp(h*.45, h*.62, turn);
  const look = new THREE.Vector3(center.x, center.y + h*.55, center.z).lerp(cineAt, turn);
  camera.position.set(look.x + Math.sin(ang)*dist, look.y + up, look.z + Math.cos(ang)*dist); camera.lookAt(look);
  return true;
}
// onde o boneco senta
const seat = () => snake.seatY ?? (snake.anim ? snake.reach*1.25 : snake.size*1.8);
// inimigo mais perto de onde a câmera está olhando
function aimed(range){
  const cone = e => Math.cos(Math.atan2(e.x-P.pos.x, e.z-P.pos.z) - yaw) > (touch ? -1 : .8);
  return enemies.filter(e => !e.gone && cone(e)).map(e => [Math.hypot(e.x-P.pos.x, e.z-P.pos.z), e]).filter(a => a[0] < range).sort((a,b) => a[0]-b[0])[0]?.[1];
}
function cast({ face, dmg, big, cat }){
  const color = big ? 0xff7ae0 : 0x7ad8ff, obj = new THREE.Group();
  obj.add(new THREE.Mesh(shared(big ? 'orbBig' : 'orb', () => new THREE.IcosahedronGeometry(big ? .34 : .2, 1)), paint(color)), glow(color, big ? 2.6 : 1.6));
  obj.position.set(P.pos.x + Math.sin(face)*.8 - Math.cos(face)*.22, ground(P.pos.x,P.pos.z)+1.3, P.pos.z + Math.cos(face)*.8 + Math.sin(face)*.22);   // sai do lado da mão direita
  scene.add(obj);
  shots.push({ obj, vx:Math.sin(face)*19, vz:Math.cos(face)*19, life:.85, dmg, big, cat }); play('cast', big ? .8 : .5, big ? .9 : 1.35);
}
function updateShots(dt){
  for (const o of shots.slice()){
    o.life -= dt; const p = o.obj.position; p.x += o.vx*dt; p.z += o.vz*dt; if (!o.arrow){ p.y = Math.max(p.y - dt*6, ground(p.x,p.z)+1.3); o.obj.rotation.y += dt*9; } else { p.y = Math.max(p.y - dt*.6, ground(p.x,p.z)+.5); if (Math.random() < .5) streak(p.x, p.y, p.z, P.face, 1); }
    const hit = enemies.find(e => !e.gone && !o.done?.has(e) && Math.hypot(e.x-p.x, e.z-p.z) < e.r + .6);
    const wall = !hit && area.obstacles.some(q => !q.ghost && q.top !== undefined && p.y < q.top && Math.hypot(q.x-p.x, q.z-p.z) < q.r);
    if (wall) dust.puff(p.x, p.z, 5, .4, .14);
    else if (!hit && o.life > 0) continue;
    if (hit){ dust.puff(p.x, p.z, o.big ? 10 : 4, o.big ? 1 : .4, .18);
      if (o.arrow){
        const n = o.n || 0; o.done.add(hit); o.n = n + 1; if (!hit.boss) hit.slowT = B.VOLLEY.slowTime; damageEnemy(hit, o.dmg*B.PIERCE[n]); hitFlash(p.x, p.y, p.z, 0xffffff, .8); sparks(p.x, p.y, p.z, 8);
        if (o.n < B.PIERCE.length && o.life > 0) continue;
      } else {
        const sp = B.SPLASH[o.cat], rad = sp ? (o.big ? sp.big : sp.r) : o.big ? 2.6 : 0, frac = sp && !o.big ? sp.f : 1;
        damageEnemy(hit, o.dmg, false, o.big);
        if (rad) enemies.slice().forEach(e => e !== hit && Math.hypot(e.x-p.x, e.z-p.z) < rad + e.r && damageEnemy(e, o.dmg*frac, false, o.big));
        hitFlash(p.x, p.y, p.z, 0xb46cff, o.big ? 1.5 : .9);
      }
    }
    toss(o.obj); shots.splice(shots.indexOf(o), 1);
  }
}
function jump(){
  if (P.slide) endSlide();
  if (P.climb) return dropClimb();   // pular de novo solta a parede
  if (mode === 'play' && canAct() && !P.riding && !P.prone && tryClimb()) return;
  if (!canAct() || P.dodge > 0) return;
  if (P.riding){ if (P.flying) return; if (snake?.saddle) return takeOff(); if (P.y > 0) return; P.vy = 9; P.y = .01; dust.puff(P.pos.x, P.pos.z, 8, .7); return play('jump', .5); }
  if (P.y > 0){ if (P.dj || P.slam) return; P.dj = true; P.vy = 9; hero.jump(); hero.flip(.42);
    const y = ground(P.pos.x,P.pos.z) + (P.sup || 0) + P.y; dome(P.pos.x, y, P.pos.z, 1.5, 0x9fd8ff); sparks(P.pos.x, y + .2, P.pos.z, 8, 0x9fd8ff); return play('jump', .5, 1.35); }
  setCrouch(false); setProne(false); P.vy = 8.4; P.y = .01; hero.jump(); dust.puff(P.pos.x, P.pos.z, 4, .35); play('jump', .4);
}
let trail = null; const TB = new THREE.Vector3(), TT = new THREE.Vector3();
// dash para a frente, para os lados ou para trás, conforme o que estiver apertando
const DASH_CD = .75, DASH_TIME = .32;
function dodge(){
  if (!canAct() || P.dodgeCd > 0 || P.riding) return; setProne(false); setCrouch(false);
  const moving = Math.hypot(P.mx || 0, P.mz || 0) > .12, dir = moving ? Math.atan2(P.mx, P.mz) : P.face;
  const rel = moving ? Math.atan2(Math.sin(dir - yaw), Math.cos(dir - yaw)) : 0;
  const kind = !moving || Math.abs(rel) < 1.05 ? 'f' : Math.abs(rel) > 2.1 ? 'b' : 's';
  P.face = kind === 'f' ? dir : yaw; P.dashDir = dir; P.dashKind = kind; P.dashSide = kind === 's' ? (rel < 0 ? 1 : -1) : 0;
  P.dodgeCd = DASH_CD; P.dodge = DASH_TIME; P.invul = .45; P.atkCd = Math.min(P.atkCd, .15);
  hero.atk = null; hero.act(kind === 'b' ? 'Jump_Idle' : 'Running_A', DASH_TIME, 1); hero.dodge(kind, DASH_TIME);
  burst(P.pos.x, ground(P.pos.x,P.pos.z) + (P.sup || 0) + P.y + .9, P.pos.z, dir, 1.5); dust.puff(P.pos.x, P.pos.z, 6, .5); play('dodge', .7);
  petDash = { t:0, done:false };
}
// o pet se encolhe, e dispara atrás do dono
let petDash = null;
function petDashStep(dt, goal){
  snake.ownerY = P.y; snake.boost = 0; if (!petDash || pet.fight) return goal;
  petDash.t += dt; const back = { x:snake.pos.x - Math.sin(P.dashDir)*.8, z:snake.pos.z - Math.cos(P.dashDir)*.8 };
  if (petDash.t < .13){ snake.boost = 7; return back; }
  if (!petDash.done){ petDash.done = true; burst(snake.pos.x, ground(snake.pos.x,snake.pos.z) + .6, snake.pos.z, P.dashDir, 1); dust.puff(snake.pos.x, snake.pos.z, 4, .4); }
  snake.boost = 30; for (const y of [.3, .7]) streak(snake.pos.x, ground(snake.pos.x,snake.pos.z) + y, snake.pos.z, P.dashDir, 1.6);
  if (petDash.t > .45) petDash = null;
  return goal;
}
const POT_CD = 14, POT_MAX = 5, potPrice = () => 80 + (lvl()-1)*8;
const POTS = { heal:{ nome:'Poção de vida', desc:'Cura 35% em 3s', filter:'none', k:1 }, speed:{ nome:'Poção de velocidade', desc:'Corre 30% mais por 20s', filter:'hue-rotate(195deg)', k:1.2 },
  power:{ nome:'Poção de força', desc:'+30% de dano por 20s', filter:'hue-rotate(40deg) saturate(1.6)', k:1.6 }, shield:{ nome:'Poção de proteção', desc:'Toma 40% menos dano por 20s', filter:'hue-rotate(285deg)', k:1.4 } };
const potIcon = k => k === 'heal' ? 'potion' : 'potion.' + k;
const potCount = k => k === 'heal' ? data.potions : data.pots?.[k] || 0;
function potAdd(k, n){ if (k === 'heal') data.potions += n; else { data.pots ||= {}; data.pots[k] = (data.pots[k] || 0) + n; } }
const buff = k => (P.buff?.[k] || 0) > 0;
// segurar o botão (ou a tecla) abre as poções em arco; tocar usa a escolhida
const arc = { timer:0, open:false, dx:0, dy:0, pick:null, list:[] };
function potDown(){
  if (!canAct() || arc.timer || arc.open) return;
  arc.timer = setTimeout(() => { arc.timer = 0; openArc(); }, 260);
}
function openArc(){
  const r = $('b-pot').getBoundingClientRect(), cx = r.left + r.width/2, cy = r.top + r.height/2, box = $('arc'), keysList = Object.keys(POTS);
  // o arco abre para o lado que tem espaço na tela
  const mid = Math.atan2(innerHeight*.42 - cy, innerWidth/2 - cx);
  arc.open = true; arc.dx = arc.dy = 0; arc.pick = data.potSel || 'heal'; arc.cx = cx; arc.cy = cy; box.replaceChildren(); box.classList.remove('hidden');
  // as opções ficam numa fileira bem acima do botão, sem uma cobrir a outra
  const GAP = Math.min(82, (innerWidth - 24)/keysList.length), wide = GAP*(keysList.length - 1);
  const left = THREE.MathUtils.clamp(cx - wide/2, GAP/2 + 4, innerWidth - wide - GAP/2 - 4), top = Math.max(70, cy - 170);
  arc.list = keysList.map((k, i) => { const x = left + i*GAP, n = document.createElement('div');
    n.style.left = x + 'px'; n.style.top = top + 'px';
    const img = el('img'); img.src = Items.icon(potIcon(k)); n.append(img, el('b', 'x' + potCount(k)), el('small', POTS[k].nome.replace('Poção de ', ''))); box.append(n); return { k, x, y:top, n }; });
  $('b-pot').classList.add('big'); markArc(); play('click', .4);
}
function markArc(){ for (const o of arc.list) o.n.classList.toggle('on', o.k === arc.pick); }
function aimArc(dx, dy){
  if (Math.hypot(dx,dy) < 26) return;
  const px = arc.cx + dx, py = arc.cy + dy, gap = o => Math.hypot(o.x - px, (o.y - py)*.35);
  arc.pick = arc.list.reduce((b, o) => gap(o) < gap(b) ? o : b).k; markArc();
}
function closeArc(){ arc.open = false; $('arc').classList.add('hidden'); $('b-pot').classList.remove('big'); }
function potUp(){
  if (arc.timer){ clearTimeout(arc.timer); arc.timer = 0; return potion(); }
  if (!arc.open) return;
  data.potSel = arc.pick; save(); closeArc(); hudT = 0; toast(`${POTS[arc.pick].nome} selecionada`);
}
function potion(kind){
  if (!canAct()) return;
  const k = POTS[kind] ? kind : POTS[data.potSel] ? data.potSel : 'heal';
  if (potCount(k) <= 0) return toast(`Sem ${POTS[k].nome.toLowerCase()}. Compre no mercado.`);
  if (k === 'heal' && P.hp >= P.maxHp) return toast('Vida já está cheia');
  if (P.potCd > 0) return toast(`Poção recarregando: ${Math.ceil(P.potCd)}s`);
  potAdd(k, -1); P.potCd = POT_CD; play('drink', .7);
  if (k === 'heal'){ const gain = Math.round(P.maxHp*.35); P.heal = gain; P.healRate = gain/3; float(P.pos.x, 2.4, P.pos.z, '+' + gain, '#6dff9c'); }
  else { (P.buff ||= {})[k] = 20; float(P.pos.x, 2.6, P.pos.z, POTS[k].nome.replace('Poção de ', '↑ '), '#9fe8ff'); }
  save();
}
const critChance = () => stats().crit;
// piscada branca em quem apanhou (o material volta logo em seguida)
const WHITE = new THREE.MeshBasicMaterial({ color:0xffffff });
function whiten(e){
  e.flash = .09;
  e.group.traverse(o => { if (o.isMesh && o.visible && o.material !== WHITE){ o.userData.pele = o.material; o.material = WHITE; } });
}
function unwhiten(e){ e.flash = 0; e.group.traverse(o => { if (o.material === WHITE){ o.material = o.userData.pele; delete o.userData.pele; } }); }
function damageEnemy(e, dmg, byPet, big, pierce){
  if (e.gone) return;
  big ||= e.bigHit; e.bigHit = false;
  const me = stats(), mine = me.L, gap = Math.max(0, e.lv - mine), crit = !byPet && Math.random() < me.crit, roll = byPet ? 1 : B.DMG_ROLL[0] + Math.random()*(B.DMG_ROLL[1] - B.DMG_ROLL[0]);
  // quem foi aparado está aberto: apanha mais
  const raw = dmg*B.gapDeal(mine, e.lv)*(crit ? me.cm : 1)*roll*(e.open > 0 && !byPet ? e.openK : 1), v = Math.max(1, Math.round(pierce ? raw : B.hurtMonster(raw, e.df || 0, mine)));
  // monstro do mundo: quem segura a sala decide; duelo e masmorra são só meus
  const shared = e.id && !e.dg, follow = e.dg && run?.leader;
  if (follow){ social.send(run.leader, 'dghit', { w:run.wave, i:e.gi, dmg:v }); e.hp = Math.max(1, e.hp - v); }
  else if (!shared) e.hp -= v;
  float(e.x, e.h*.7, e.z, (crit ? '💥 CRÍTICO ' : '') + B.short(v), crit ? '#ffd23e' : '#fff'); play(crit ? 'crit' : 'hit', at(e.x, e.z, crit ? .85 : .65));
  // quem apanha passa a perseguir, mesmo de longe
  e.aggro = 9;
  if (!byPet && pet.fight) pet.target = e;
  const a = Math.atan2(e.x-P.pos.x, e.z-P.pos.z), firm = e.boss || gap >= 3, kb = firm ? 0 : (crit ? 6.5 : 3.8);
  e.kx = Math.sin(a)*kb; e.kz = Math.cos(a)*kb; e.hit = 1; whiten(e); if (e.rig) e.anim.hit(crit || big ? 1.5 : 1); if (!firm && e.stunCd <= 0){ e.stun = Math.max(e.stun || 0, .18); e.stunCd = 2.5; }
  dust.puff(e.x - Math.sin(a)*e.r, e.z - Math.cos(a)*e.r, crit ? 8 : 4, .35, .12);
  if (!byPet){ shake(crit ? .42 : .24); }
  // monstro animado: estouro de luz no ponto do golpe, faíscas e uma travadinha
  if (e.rig && !byPet){ const giant = e.rig === 'gigante', x = e.x - Math.sin(a)*e.r, z = e.z - Math.cos(a)*e.r, y = ground(x, z) + (giant ? 1.9 : 1.3);
    impact(x, y, z); hitFlash(x, y, z, e.hall && !video().weak ? 0xffc040 : 0xfff2d0, giant ? 2 : 1.3); sparks(x, y, z, crit ? 30 : 18, 0xffc040);
    shake(crit ? .6 : giant ? .45 : .34); freeze = Math.max(freeze, crit ? .09 : .05); }
  if (shared){
    if (social.hosting()){
      const r = mobs.hit(e.id, v, { id:data.id, x:P.pos.x, z:P.pos.z, lv:lvl(), me:true }); if (!r) return;
      if (social.players.size) social.broadcast(Object.assign({ t:'mob' }, r));
      e.hp = r.hp; e.owner = r.owner;
      if (r.left) return slay(e, r.left, r.by);
    } else {
      social.broadcast({ t:'hit', to:'@sala', id:e.id, dmg:v });
      e.hp = Math.max(1, e.hp - v); e.owner ||= data.id;
    }
  }
  if (e.hp > 0){ if (!e.wind) e.hero?.act('Hit_A', .3, 1.5); return; }
  slay(e, RESPAWN*1000, [data.id]);
}
// guarda a hora de voltar (salva, para continuar valendo depois de fechar o jogo)
function remember(id, left){
  const now = Date.now(); data.slain ||= {}; for (const k in data.slain) if (data.slain[k] <= now) delete data.slain[k];
  if (left > 0) data.slain[id] = now + left; else delete data.slain[id];
}
// cada tipo morre com o seu som
const DEATH = { slime:'dsquish', aranha:'dsquish', brejo:'dsquish', verme:'dsquish', lobo:'dbeast', leao:'dbeast', urso:'dbeast', lobogelo:'dbeast', dragao:'dbeast', morcego:'dbeast', ent:'drock', golemgelo:'drock', golemlava:'drock', colosso:'drock' };
function deathSound(e, vol){
  if (e.boss){ play('dboss', vol, .85); play('boom', vol*.8, .8, .25); return; }
  play(DEATH[e.type] || 'dundead', vol*.8, e.type === 'morcego' ? 1.5 : e.type === 'urso' ? .75 : 1);
}
// morte confirmada. by = quem bateu: cada um ganha a sua recompensa
function slay(e, left, by = [], quiet = false){
  if (e.gone) return;
  if (e.respawn && left) left = e.respawn;
  e.hp = 0; e.wind = 0; e.label.style.display = 'none'; e.dying = .35; if (e.type === 'dona'){ e.dg = true; data.dona = true; save(); toast('Você venceu a dona da pele!'); play('win', .9); }
  e.gone = e.dg ? 998 + (e.type === 'dona' ? 2 : e.rig ? (e.rig === 'gigante' ? 7.5 : 2) : 0) : left/1000;
  if (e.rig === 'gigante'){ e.kx = e.kz = 0; unwhiten(e); }
  if (!e.dg){ e.until = Date.now() + left; if (e.id){ remember(e.id, left); save(); } }
  if (e.hero) e.hero.die(); else e.anim.die();
  if (quiet || !by.includes(data.id)) return deathSound(e, at(e.x, e.z, .3));
  shake(e.boss ? .7 : .2); data.kills++; quest('kill', e.type);
  if (by.find(p => p === data.id || party.has(p)) === data.id) for (const id of party) if (!by.includes(id) && !(e.dg && run?.members.has(id)) && !(e.dg && run?.leader)) social.send(id, 'abate', { k:e.type });
  deathSound(e, at(e.x, e.z, e.boss ? .9 : .55));
  if (e.type === 'rival'){ endDuel(true); return; }
  if (e.camp && !enemies.some(o => o.camp === e.camp && !o.gone)) campClear(DUNGEONS.find(d => d.id === e.camp));
  play('coin', .45, 1, .2);
  const got = Math.max(1, Math.round(e.coin*.22)); data.coins += got; gained(`+${got} moedas`, '#ffd666');
  if (e.cave){ data.slain ||= {}; data.slain[e.vaga] = Date.now() + CAMP_BACK; }
  if (e.hall && e.rig === 'gigante') return giganteCaiu(e);
  dropAt(e.x, e.z, { essence:Math.max(1, Math.round(B.killXp(lvl(), e.lv, e.tier)*e.xpW)) });
  if (e.boss) dropAt(e.x+1, e.z, { item:Items.loot(e.lv, true) });
  else if (Math.random() < (e.lv < 8 ? .28 : .42)*(1 + Math.min(30, gear('luck'))/100 + (data.petKind === 'raposa' && petAlive() ? B.PETS.raposa.loot : 0))) dropAt(e.x+.8, e.z+.4, { item:Items.loot(e.lv) });
  // peça para o pet
  if (e.boss || Math.random() < .16*(1 + Math.min(30, gear('luck'))/100)) dropAt(e.x-.8, e.z-.4, { pet:petLoot(e.lv, e.boss) });
  save();
}
function campClear(d){
  const coins = 25 + d.lv*5; data.coins += coins; data.dungeons ||= {}; data.dungeons[d.id] = Math.max(data.dungeons[d.id] || 0, 1);
  for (let i = 0; i < 3; i++) dropAt(d.x + Math.sin(i*1.8)*3, d.z + Math.cos(i*1.8)*3, { item:Items.loot(d.lv + 4, i === 0) });
  quest('dungeon', d.id); toast(`${d.nome} limpa!`); gained(`+${coins} moedas`, '#ffd666'); play('win', .9);
}
function dropAt(x, z, what){
  const color = what.essence ? 0xc07bff : what.pet ? Items.RARS[petItem(what.pet).rar]?.color ?? 0xffc23c : Items.RARS[Items.info(what.item).rar].color;
  const free = { x, z }; unstick(free, .5); ({ x, z } = free);
  const obj = new THREE.Group();
  let gem;
  if (what.essence) gem = new THREE.Mesh(shared('gem', () => new THREE.OctahedronGeometry(.3)), paint(color));
  else if (what.pet) gem = new THREE.Mesh(shared('petgem', () => new THREE.TorusGeometry(.26, .09, 8, 18)), paint(color));
  else { gem = Items.model(what.item); const box = new THREE.Box3().setFromObject(gem), size = box.getSize(new THREE.Vector3()), k = .8/Math.max(size.x, size.y, size.z);
    gem.scale.setScalar(k); gem.position.copy(box.getCenter(new THREE.Vector3())).multiplyScalar(-k); }
  obj.add(gem, glow(color, 1.8)); obj.position.set(x, ground(x,z)+.7, z); scene.add(obj);
  drops.push({ obj, x, z, what, t:0 });
}
function feed(n){
  gained(`+${B.short(n)} de essência`, '#d8a8ff');
  const before = petStage(), was = lvl(); gainXp(n); statsMemo = null; float(P.pos.x, 2.6, P.pos.z, `✨ +${B.short(n)}`, '#d8a8ff'); play('essence', .5);
  if (lvl() > was){ P.maxHp = maxHp(); P.hp = P.maxHp; float(P.pos.x, 3.1, P.pos.z, `⬆️ Nível ${lvl()}`, '#ffe45a'); quest('level'); celebrateLevel(was); }
  if (petStage() > before) petEvolved(before);
  else if (data.petKind === 'cobra' && !data.pele && stageOf(petXp()) === 9 && before === 8 && levelOf(petXp() - n).lv < STAGES[9].lv) toast('Sua cobra está pronta pra quinta cabeça... Procure a pele de cobra solta na Floresta Verde (o facho azul).');
  if (was < 100 && lvl() >= 100){ refit(); toast('Nível 100! Você virou Lenda: aura dourada, +10% de força e a habilidade Fúria Ovophis (ponha na barra).'); }
}
// lista do que entrou: some sozinha, no máximo cinco linhas
function gained(text, color){
  let box = $('loot'); if (!box){ box = el('div'); box.id = 'loot'; document.body.append(box); }
  const line = el('div'); line.append(el('small', 'Você coletou'), el('b', text)); line.lastChild.style.color = color; box.append(line);
  while (box.children.length > 5) box.firstChild.remove();
  setTimeout(() => line.classList.add('out'), 3200); setTimeout(() => line.remove(), 3700);
}
function collect(d){
  if (d.what.essence){
    feed(d.what.essence);
  } else if (d.what.pet){
    data.petBag ||= []; if (data.petBag.length >= 20) return false;
    data.petBag.push(d.what.pet); const it = petItem(d.what.pet); gained(it.nome + ' (pet)', PET_RCOL[it.rarity]); play('pickup', .6);
  } else {
    if (data.bag.length >= 20){ return false; }
    data.bag.push(d.what.item); const it = Items.info(d.what.item); gained(it.nome, '#' + new THREE.Color(Items.RARS[it.rar].color).getHexString()); play('pickup', .6);
  }
  save(); return true;
}
function take(d){ if (!drops.includes(d)) return; if (!collect(d)) return toast('Mochila cheia'); toss(d.obj); drops.splice(drops.indexOf(d),1); }
// parry: apertar o escudo pouco antes do golpe chegar. No toque a janela é um pouco maior
const JANELA = () => touch ? .3 : .25;
let parryFx = null;
const apertouEscudo = () => { if (!blockHold) P.press = true; blockHold = true; };
// o aviso: um brilho azul no inimigo (e o botão pisca) no instante de apertar
function aviso(e, giant){
  const y = ground(e.x, e.z) + Math.min(giant ? 4.5 : 2.2, e.h*.6), a = Math.atan2(P.pos.x-e.x, P.pos.z-e.z);
  hitFlash(e.x + Math.sin(a)*e.r, y, e.z + Math.cos(a)*e.r, 0x6fd0ff, giant ? 2 : .9); float(e.x, e.h*.85, e.z, '✦', '#8fe0ff'); play('click', .7, 1.9);
  const b = $('b-block'); b.classList.add('agora'); clearTimeout(b.t); b.t = setTimeout(() => b.classList.remove('agora'), 320);
  if (!data.dicaParry){ data.dicaParry = true; toast(touch ? 'Brilhou azul: toque no Escudo na hora para dar o parry!' : 'Brilhou azul: clique direito na hora para dar o parry!'); }
}
function parry(e){
  const mob = enemies.includes(e), a = Math.atan2(e.x-P.pos.x, e.z-P.pos.z), y = ground(P.pos.x, P.pos.z) + (P.sup || 0) + 1.3;
  P.parryLock = 0; P.atkCd = 0; P.face = a; P.guardMin = Math.max(P.guardMin || 0, .18);
  const x = P.pos.x + Math.sin(a)*.9, z = P.pos.z + Math.cos(a)*.9;
  impact(x, y, z); hitFlash(x, y, z, 0x9fe0ff, 1.9); sparks(x, y, z, 30, 0xbfe8ff); dome(P.pos.x, y - 1.3, P.pos.z, 1.8, 0x6fc4ff);
  hero.act('Block_Hit', .2, 1.9); parryFx?.acerto(); shake(.4); freeze = Math.max(freeze, .13);
  float(P.pos.x, 2.9, P.pos.z, '⚔️ PARRY!', '#8fe0ff');
  // tiro de longe (marca no chão) só é defendido: não desmonta quem está lá longe
  if (!mob || Math.hypot(e.x-P.pos.x, e.z-P.pos.z) > e.range + e.r + 6) return clang();
  e.wind = 0; e.next = null; e.glint = false;
  let dur, quebrou = false;
  if (e.boss){
    // chefe tem postura: só quebra depois de várias aparadas seguidas
    const total = e.rig === 'gigante' ? 4 : 3;
    e.postura = (clockT - (e.posturaT || 0) > 10 ? 0 : e.postura || 0) + 1; e.posturaT = clockT;
    if (e.postura >= total){ quebrou = true; e.postura = 0; dur = 3.2; e.openK = 2; toast('Postura quebrada! Bata agora!'); dome(e.x, ground(e.x, e.z), e.z, 4, 0x6fc4ff); freeze = .2; }
    else { dur = .9; e.openK = 1.5; float(e.x, e.h*.95, e.z, `Postura ${e.postura}/${total}`, '#8fe0ff'); }
  } else { dur = 1.6; e.openK = 1.8; e.kx = Math.sin(a)*7; e.kz = Math.cos(a)*7; }
  e.stun = dur; e.cd = dur + .3; e.open = dur + .4;
  if (e.anim?.stagger) e.anim.stagger(dur, quebrou); else { e.hero?.act('Hit_A', dur, .6); e.anim?.hit?.(); }
  float(e.x, e.h, e.z, '💫', '#ffe45a'); clang(quebrou);
}
function hurtPlayer(dmg, from){
  if (hero.dead || P.invul > 0) return;
  if (P.blocking && P.parry > 0 && from && from.x !== undefined) return parry(from);
  if (from && P.flying && P.y > 2.5) return;
  if (from && P.y > .7){ float(P.pos.x, 2.6, P.pos.z, 'Pulou!', '#9fe8ff'); P.invul = .2; return; }
  let kb = from?.boss ? 13 : 6, block = false;
  const wings = P.riding && !!snake?.wings && snake.stage >= 7;
  if (wings && from) snake.shieldT = 1.1;
  if (P.blocking && from && from.x !== undefined && (wings || Math.cos(Math.atan2(from.x-P.pos.x, from.z-P.pos.z) - P.face) > 0)){
    block = true; kb *= .35; float(P.pos.x, 2.7, P.pos.z, '🛡️ Defendeu', '#9fe8ff'); hero.act('Block_Hit', .25, 1.4); play('block', .8);
  }
  if (from?.x !== undefined){ const a = Math.atan2(P.pos.x-from.x, P.pos.z-from.z); P.kx = Math.sin(a)*kb; P.kz = Math.cos(a)*kb; }
  // defesa, corpo a corpo, bloqueio e poção numa regra só (teto de 70%)
  dmg = B.damageTaken(dmg, stats().df, from?.lv ?? lvl(), { melee:!!from && !!B.CAT[category()].melee, block, potion:buff('shield') });
  shake(from?.boss ? .6 : .32);
  P.hurtAt = Date.now();
  P.hp -= dmg; hitFlash(P.pos.x, ground(P.pos.x,P.pos.z) + (P.sup || 0) + P.y + 1.1, P.pos.z, 0xff2a2a, .6); float(P.pos.x, 2.2, P.pos.z, '-' + B.short(dmg), '#ff5d6e'); play('hurt', .8);
  $('hurt').style.opacity = .7; setTimeout(() => $('hurt').style.opacity = 0, 180); P.invul = .25;
  if (P.hp > 0) return;
  P.hp = 0; P.heal = 0; setCrouch(false); setProne(false); pet.fight = false; pet.target = null;
  if (duel){ endDuel(false); return; }
  hero.die();
  // caído: os itens só se perdem se a pessoa aceitar morrer (ou sair do jogo caída)
  data.down = { lose:biomeAt(P.pos.x, P.pos.z) !== 'cidade' };
  save();
  setTimeout(() => { if (hero.dead) openDown(); }, 900);
}
function openDown(){
  const n = data.down?.lose ? data.bag.length : 0;
  openModal('Você caiu!', body => {
    body.append(el('p', 'Espere um amigo vir com uma bandagem para te levantar, ou aceite e volte para a cidade.'),
      el('p', n ? `Se aceitar, você perde ${n} item(ns) da mochila. O que está no baú continua lá.` : 'Se aceitar, nada será perdido.', 'note'));
    if (!social.players.size) body.append(el('p', 'Agora não tem mais ninguém na sua sala.', 'note'));
    body.append(btn('Esperar ajuda', () => { closeModal(); $('downed').classList.remove('hidden'); }, 'primary big'), btn('Aceitar e morrer', respawn, 'danger big'));
  }, true);
}
function respawn(){
  if (data.down?.lose) data.bag = [];
  data.down = null; $('downed').classList.add('hidden'); closeModal(); hero.revive(); P.hp = P.maxHp; endDungeon(); petReset(); place(0, 0); save();
  if (GIGANTE) irAoGigante(); else if (PELE_TESTE) irNaPele();
}
$('b-die').onclick = () => { play('click', .4); respawn(); };
// um amigo gastou uma bandagem em você
function getUp(){
  data.down = null; $('downed').classList.add('hidden'); closeModal(); hero.revive(); P.hp = Math.round(P.maxHp*.4); P.invul = 4; petReset(); save(); play('levelup', .7);
}
// fechou o jogo enquanto estava caído: conta como morte
if (data.down){ if (data.down.lose) data.bag = []; data.down = null; save(); }
const BANDAGE = { price:1000, max:3 };
let reviving = null;

function startDuel(){
  if (duel || enemies.some(e => e.type === 'rival')) return;
  const w = makeEnemy('rival', -3, 73); duel = { e:w };
  P.hp = P.maxHp; toast('Duelo! Vença o raptor do ovo dourado. Não se perde item em duelo.'); play('invite', .7);
}
function endDuel(win){
  const e = duel.e; duel = null; data.points += win ? 20 : -15; P.hp = P.maxHp;
  if (win){ data.coins += 25; gainXp(B.duelXp(lvl())); if (snake.stage !== petStage()) newSnake(); }
  removeEnemy(e); enemies = enemies.filter(x => x !== e); save(); play(win ? 'win' : 'lose', .8);
  toast(win ? 'Você venceu! +20 pontos' : 'Você perdeu o duelo: -15 pontos');
}

/* ---------- janelas ---------- */
// quando o próprio jogo solta o mouse (menu, tutorial, tecla), não é o Esc: não abre as configurações
let soltando = false, mouseLivre = false;
function soltarMouse(){ if (document.pointerLockElement){ soltando = true; document.exitPointerLock(); } }
function prenderMouse(){ if (touch || data.mouseSolto || mouseLivre || document.pointerLockElement) return; try { $('game').requestPointerLock()?.catch?.(() => {}); } catch (x) {} }
function toggleMouse(){ if (document.pointerLockElement){ mouseLivre = true; soltarMouse(); toast('Mouse solto. Aperte de novo para voltar.'); } else { mouseLivre = false; prenderMouse(); } }
function menuKey(){ const typing = document.activeElement?.id === 'c-in'; closeChat(); if (hero?.dead) return; if (!$('modal').classList.contains('hidden')) closeModal(); else if (!typing && mode === 'play') openSettings(); }
const el = (tag, text, cls) => { const n = document.createElement(tag); if (text !== undefined) n.textContent = text; if (cls) n.className = cls; return n; };
const btn = (text, fn, cls) => { const b = el('button', text, cls); b.onclick = () => { play('click', .4); fn(); }; return b; };
function openModal(title, fill, locked, wide){
  $('modal').classList.toggle('wide', !!wide); $('modal').classList.remove('rpg', 'mapa');
  clearTimeout(arc.timer); arc.timer = 0; if (arc.open) closeArc(); keys.clear(); resetJoy(); blockHold = false; waiting = null; social_open = false; soltarMouse();
  const same = $('m-title').textContent === title && !$('modal').classList.contains('hidden'), at0 = same ? $('m-body').scrollTop : 0;
  $('m-title').textContent = title; $('m-body').replaceChildren(); fill($('m-body')); $('m-body').scrollTop = at0;
  $('m-close').classList.toggle('hidden', !!locked); $('modal').classList.remove('hidden');
}
function closeModal(){ waiting = null; social_open = false; $('modal').classList.add('hidden'); }
$('m-close').onclick = closeModal;
function refit(){ statsMemo = null; const hp = P.maxHp; P.maxHp = maxHp(); P.hp = Math.max(1, Math.min(P.maxHp, P.hp + Math.max(0, P.maxHp - hp))); newHero(); hero.group.position.set(P.pos.x, ground(P.pos.x,P.pos.z), P.pos.z); save(); }
function equip(k){
  const id = data.bag[k], it = Items.info(id); if (it.lv > lvl()) return toast(`Precisa de nível ${it.lv}`);
  const old = data.equip[it.slot]; data.bag.splice(k, 1); if (old) data.bag.push(old); data.equip[it.slot] = id; refit(); play('pickup', .6); openBag();
}
function unequip(slot){ if (data.bag.length >= 20) return toast('Mochila cheia'); data.bag.push(data.equip[slot]); delete data.equip[slot]; refit(); openBag(); }
const PET_RCOL = { comum:'#8b93a8', incomum:'#4fd66a', raro:'#3fa2ff', epico:'#b86cff', lendario:'#ffc23c' };
const invCtx = { openModal, btn, toast, play, lvl, gear, maxHp, stats, category, refit:() => refit(), ownerDps, equip, unequip, POTS, POT_MAX, potPrice, potCount, potAdd, BANDAGE,
  dead:() => hero.dead, critChance:() => critChance(), portrait:() => heroImage(data.look, data.equip),
  attrChanged:() => { statsMemo = null; const before = P.maxHp; P.maxHp = maxHp(); P.hp = Math.min(P.maxHp, P.hp + Math.max(0, P.maxHp - before)); hudT = 0; },
  bar:barSlots, barChoices, barThing, pet:() => ({ kind:data.petKind, name:PETS[data.petKind] || 'Pet', stage:petStage(), stages:STAGES.length, cur:pet.hp, down:pet.down, ...petNow(), prep:petPrep() }),
  petChanged:() => { pet.max = petNow().hp; pet.hp = Math.min(pet.hp, pet.max); hudT = 0; },
  redraw:() => invCtx.current?.() };
let testSeen = null;
if (TEST) setupTest({ data, el, btn, toast, openModal:(...a) => { testSeen = { lv:lvl(), stage:petStage(), kind:data.petKind }; openModal(...a); }, PETS, opened:new Set(), changed:() => {
  refit(); P.hp = P.maxHp;
  const was = testSeen; testSeen = { lv:lvl(), stage:petStage(), kind:data.petKind };
  const up = was && was.kind === data.petKind && testSeen.stage > was.stage;
  if (up){ closeModal(); if (snake) petEvolved(was.stage); } else if (snake) newSnake();
  if (was && testSeen.lv > was.lv){ closeModal(); celebrateLevel(was.lv); }
  petReset(); hudT = 0; save(); return up || !!was && testSeen.lv > was.lv; } });
initInv(invCtx);
initSkills({ POTS, potCount, potCdMax:POT_CD, potImg:k => Items.icon(potIcon(k)),
  useItem:id => { if (id.startsWith('pot:')) return potion(id.slice(4)); if (id === 'pet') return petCommand(); if (id === 'mount') return toggleMount(); }, P, scene, canAct, lvl, toast, play, shake, dust, damage:(e, d) => damageEnemy(e, d), shoot:cast, riding:() => !!P.riding, petPower, enemies:() => enemies, hero:() => hero, editing:isEditing,
  keyLabel:id => touch ? '' : keyName(KEYS[id]), stand:() => { if (P.crouch) setCrouch(false); if (P.prone) setProne(false); },
  aim:() => { const e = nearest(9); if (e) P.face = Math.atan2(e.x-P.pos.x, e.z-P.pos.z); else if (!touch) P.face = yaw; },
  damageBase:() => stats().atk*(buff('power') ? 1.3 : 1) });
function chips(box, list, current, onPick){
  box.replaceChildren(...list.map(([key, label, color]) => { const b = btn('', () => onPick(key)); if (color){ const d = el('i', undefined, 'dot'); d.style.background = color; b.append(d); }
    b.append(label); b.classList.toggle('on', key === current); return b; }));
}
/* ---------- criador de boneco ---------- */
const TABS = [['torso','Cor da blusa'],['legs','Cor da calça'],['boots','Cor do sapato'],['hood','Capuz'],['mask','Máscara'],['glasses','Óculos'],['beard','Barba'],['weapon','Arma'],['shield','Escudo'],['pet','Pet']];
const COLORABLE = ['torso','legs','boots'];
let edit = null;   // { tab, done, spin }
function openEditor(done){
  edit = { tab:'torso', done, spin:.35, back:mode };
  keys.clear(); resetJoy(); blockHold = false; soltarMouse();
  if (mode === 'play'){ closeModal(); mode = 'edit'; hero.lean(0,0,1); $('hud').classList.add('hidden'); } else mode = 'edit';
  $('start').classList.add('hidden'); $('editor').classList.remove('hidden'); $('labels').style.display = 'none';
  if (edit.back === 'play'){ hero.group.position.set(0, ground(0,-4.5), -4.5); snake.group.visible = false; }   // na praça alta, com o castelo ao fundo
  drawEditor();
}
function closeEditor(){
  const { done, back } = edit; edit = null; $('editor').classList.add('hidden'); $('labels').style.display = ''; mode = back; if (snake) snake.group.visible = true; save();
  if (back === 'play') $('hud').classList.remove('hidden');
  done?.();
}
function change(fn){
  const dead = hero.dead; fn(data.look); if (edit.tab === 'weapon') delete data.equip.weapon; if (edit.tab === 'shield') delete data.equip.shield; const pos = hero.group.position.clone(); newHero(); hero.group.position.copy(pos); if (dead) hero.die(); play('click', .4); drawEditor();
}
function swatches(box, colors, current, onPick){
  box.replaceChildren(...colors.map((c, i) => { const b = btn('', () => onPick(i), 'sw'); b.style.background = c; b.setAttribute('aria-label', 'Cor ' + (i+1)); b.classList.toggle('on', i === current); return b; }));
}
function drawEditor(){
  const t = edit.tab, L = data.look;
  const tabs = $('e-tabs'); chips(tabs, TABS.map(([k]) => [k, '']), t, k => { edit.tab = k; $('editor').scrollTop = 0; drawEditor(); });
  [...tabs.children].forEach((b, i) => { b.innerHTML = svg(TABS[i][0], 'ico'); b.setAttribute('aria-label', TABS[i][1]); b.title = TABS[i][1]; });
  const opts = $('e-opts'), cols = $('e-colors'); opts.replaceChildren(); cols.replaceChildren(); opts.classList.toggle('pics', !COLORABLE.includes(t));
  // imagem de cada opção, desenhada aos poucos para não travar
  const pictures = (list, current, image, pick, label) => {
    const todo = list.map(id => { const b = btn('', () => pick(id), 'pic' + (id === current ? ' on' : '')); b.setAttribute('aria-label', label(id)); opts.append(b); return [b, id]; });
    const job = ++edit.job || (edit.job = 1);
    const next = () => { if (!edit || edit.job !== job || !todo.length) return; const [b, id] = todo.shift();
      if (id === 'none' && /weapon|shield/.test(edit.tab)) b.textContent = '∅'; else { const img = el('img'); img.alt = ''; img.src = image(id); b.append(img); } setTimeout(next, 0); };
    next();
  };
  if (t === 'pet'){   // o pet é sorteado no ovo; trocar, só no modo de teste
    opts.classList.remove('pics');
    if (TEST) for (const [k, nome] of Object.entries(PETS).sort((a, b) => (b[0] === 'dragao') - (a[0] === 'dragao')))
      opts.append(btn(nome, () => { data.petKind = k; newSnake(); snake.group.visible = false; petReset(); save(); drawEditor(); }, k === data.petKind ? 'primary' : ''));
    else opts.append(el('p', `Seu pet é: ${PETS[data.petKind]}. Ele foi sorteado no ovo. Para ver o dragão e os outros, abra o modo de teste.`),
      btn('Abrir modo de teste', () => { save(); location.search = '?teste'; }, 'primary'));
  } else if (COLORABLE.includes(t)) swatches(opts, COLORS.map(c => c.chip), L.colors[t] || 0, i => change(l => l.colors[t] = i));
  else pictures(PARTS[t].map(p => p.id).filter(() => t !== 'beard' || L.body !== 'f'), L[t] || 'none', id => partImage(Object.assign(copy(L), { [t]:id }, t === 'weapon' ? {} : { shield:'none' }), t),
    k => change(l => { l[t] = k; }), id => part(t, id).nome);
  if (t === 'beard' && L.body === 'f') opts.append(el('p', 'Só no masculino.'));
  $('e-hint').textContent = TABS.find(x => x[0] === t)[1];
}
$('e-ok').onclick = closeEditor;
$('e-rand').onclick = () => change(() => data.look = random());

let cfgTab = 'video';
const CFG_TABS = [['video','Vídeo','tv'], ['audio','Áudio','speaker'], ['controles','Controles','gamepad'], ['jogo','Jogo','round-star'], ['conta','Conta','person']];
function slider(label, value, min, max, step, show, fn){
  const r = el('label', undefined, 'opt'), i = el('input'), o = el('output', show(value)); i.type = 'range'; i.min = min; i.max = max; i.step = step; i.value = value; i.setAttribute('aria-label', label);
  i.oninput = () => { o.textContent = show(+i.value); fn(+i.value); }; r.append(el('span', label), i, o); return r;
}
function choice(label, options, value, fn){
  const r = el('div', undefined, 'opt'), c = el('div', undefined, 'chips'); chips(c, options, value, k => { fn(k); openSettings(); }); r.append(el('span', label), c); return r;
}
const toggle = (label, value, fn) => choice(label, [[true,'Ligado'],[false,'Desligado']], value, fn);
const pct = n => n + '%';
function openSettings(){
  const old = $('m-body').querySelector('.cfg-page'), at = old && old.dataset.tab === cfgTab && !$('modal').classList.contains('hidden') ? old.scrollTop : 0;
  openModal('Configurações', body => {
    const nav = el('nav', undefined, 'cfg-tabs'), b = el('div', undefined, 'cfg-page'), v = video(), slide = (label, key, min, max, step, show = pct) => slider(label, v[key], min, max, step, show, n => setVideo(key, n));
    for (const [id, nome, ic] of CFG_TABS){ const t = btn('', () => { cfgTab = id; openSettings(); }, cfgTab === id ? 'on' : ''); t.innerHTML = svg(ic); t.append(el('span', nome)); nav.append(t); }
    const set = (k, x) => { data[k] = x; save(); setQuality(); };
    if (cfgTab === 'video'){
      const weak = !!v.weak;
      // cada opção já reabre a tela com o valor novo
      const opt = (label, key, list) => choice(label, list, v[key], k => { setVideo(key, k); openSettings(); });
      const sw = (label, key) => opt(label, key, [[true,'Ligado'],[false,'Desligado']]);
      b.append(choice('Meu PC é', [['fraco','PC fraco'],['mediano','PC mediano'],['forte','PC forte']], perfil(), k => { setPerfil(k); openSettings(); }));
      b.append(el('p', 'Ajuste fino (cada um liga e desliga; o PC fraco desliga todos):', 'note'));
      for (const [k, nome] of GFX) b.append(toggle(nome, !!v[k], x => { setVideo(k, x); openSettings(); }));
      if (weak) b.append(el('p', 'Já vem tudo no leve. Você pode ajustar cada item abaixo; escolhendo mediano ou forte, os gráficos voltam.'));
      else b.append(choice('Qualidade', [['auto','Auto'],['baixa','Baixa'],['media','Média'],['alta','Alta'],['ultra','Ultra']], data.quality, k => { data.quality = k; if (k === 'auto') autoReset(); data.video = Object.assign(userVideo(), { scale:100, shadows:-1, viewSet:false }); save(); setQuality(); openSettings(); }));
      b.append(slide('Resolução (nitidez)', 'scale', 40, 200, 5), slide('Distância de visão', 'view', 50, 160, 10),
        opt('Sombras', 'shadows', [[-1,'Auto'],[0,'Sem'],[1024,'Média'],[2048,'Alta'],[4096,'Ultra']]),
        opt('Limite de quadros', 'fps', [[30,'30'],[60,'60'],[0,'Sem limite']]),
        sw('Texturas com relevo', 'relief'),
        opt('Grama e flores', 'grass', [[1,'Padrão'],[.4,'Pouca'],[0,'Nenhuma']]),
        opt('Efeitos de golpes', 'fx', [[1,'Padrão'],[.5,'Menos'],[.25,'Mínimo']]),
        sw('Nuvens', 'clouds'), sw('Enfeites da praça', 'deco'),
        opt('Animação de monstros distantes', 'farAnim', [[true,'Completa'],[false,'Econômica']]),
        sw('Poeira dos passos', 'dust'),
        opt('Suavizar serrilhado (vale ao reabrir o jogo)', 'aa', [[true,'Ligado'],[false,'Desligado']]));
      b.append(slide('Campo de visão (FOV)', 'fov', 40, 90, 1, n => n + '°'),
        slide('Distância da câmera', 'camDist', 70, 160, 5), slide('Brilho', 'bright', 60, 160, 5), slide('Contraste', 'contrast', 80, 130, 5), slide('Saturação', 'sat', 50, 160, 5),
        toggle('Mostrar FPS', v.showFps, k => setVideo('showFps', k)), toggle('Resolução automática', v.autoRes, k => setVideo('autoRes', k)), toggle('Painel de desenvolvedor', !!data.dev, k => set('dev', k)),
        toggle('Tremor da tela', data.shake, k => set('shake', k)));
      if (document.documentElement.requestFullscreen) b.append(btn('Tela cheia', () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()));
      b.append(btn('Restaurar vídeo padrão', () => { data.video = null; data.quality = 'auto'; autoReset(); save(); setQuality(); openSettings(); }));
    } else if (cfgTab === 'audio'){
      b.append(toggle('Som', data.sound, k => set('sound', k)), slider('Volume geral', Math.round((data.vol ?? 1)*100), 0, 100, 5, pct, n => set('vol', n/100)),
        ...[['passos','Passos e pulos'],['golpes','Golpes e poderes'],['dano','Dano e defesa'],['monstros','Monstros'],['ambiente','Vento e bichos ao longe'],['menus','Menus, moedas e itens']].map(([id, nome]) =>
          slider(nome, Math.round((data.vols?.[id] ?? 1)*100), 0, 100, 5, pct, n => { (data.vols ||= {})[id] = n/100; save(); })));
    } else if (cfgTab === 'controles'){
      const quem = touch ? 'da câmera' : 'do mouse';
      b.append(slider(`Sensibilidade ${quem} para os lados (X)`, sensOf('X'), .2, 3, .1, n => n.toFixed(1) + 'x', n => { data.sensX = n; save(); }),
        slider(`Sensibilidade ${quem} para cima e baixo (Y)`, sensOf('Y'), .2, 3, .1, n => n.toFixed(1) + 'x', n => { data.sensY = n; save(); }),
        toggle('Inverter câmera na vertical', !!data.invertY, k => set('invertY', k)));
      if (touch) b.append(choice('Analógico', [['fixo','Fixo no lugar'],['livre','Onde tocar']], data.joyMode, k => { data.joyMode = k; save(); applyHud(); }));
      b.append(btn('Mover e redimensionar os botões (HUD)', () => { closeModal(); keys.clear(); resetJoy(); startEdit(); }, 'primary'), btn('Mesclar botões', () => openMerge()));
      if (!touch){
        b.append(toggle('Mouse sempre solto (segure e arraste para olhar)', !!data.mouseSolto, k => { set('mouseSolto', k); if (k) soltarMouse(); }));
        b.append(el('p', `Clique na tecla e aperte a nova (pode ser o Tab). ${keyName(KEYS.mouse)} solta o mouse sem pausar o jogo. Esc pausa e abre as configurações. Em tela cheia o Ctrl+W não fecha a aba.`, 'note'));
        for (const [id, nome] of ACTIONS){ const r = el('div', undefined, 'item'), k = btn(waiting === id ? 'Aperte…' : keyName(KEYS[id]), () => { setTimeout(() => { waiting = id; k.textContent = 'Aperte…'; }, 0); }); r.append(el('span', nome), k); b.append(r); }
        b.append(btn('Voltar controles ao padrão', () => { for (const x of ACTIONS) KEYS[x[0]] = x[2]; data.keys = KEYS; save(); openSettings(); }));
      }
    } else if (cfgTab === 'jogo'){
      b.append(toggle('Nomes em cima dos personagens', data.showNames, k => set('showNames', k)), toggle('Régua de direções', data.showRuler, k => set('showRuler', k)),
        toggle('Mensagens do chat na tela', data.showChat, k => set('showChat', k)), btn('Ver o tutorial de novo', () => { closeModal(); tutorial(); }),
        // o app instalado não deixa digitar ?teste no endereço
        btn(TEST ? 'Sair do modo de teste' : 'Abrir modo de teste (dragão, níveis e itens)', () => { save(); location.search = TEST ? '' : '?teste'; }, 'primary'),
        el('p', 'Com um menu aberto você fica AFK: os monstros param e os outros jogadores veem “AFK” no seu nome.', 'note'));
    } else {
      b.append(btn('Apagar progresso', confirmWipe, 'danger'),
        el('p', 'Os desenhos dos ícones são de uso grátis, do site game-icons.net (licença CC BY 3.0, que pede para citar o nome). Modelo do leão: Animundo, animundo.app (CC BY 4.0). Árvores e pedras: Quaternius (CC0).', 'note'));
    }
    b.dataset.tab = cfgTab; body.append(nav, b);
  }, false, true);
  $('m-body').querySelector('.cfg-page').scrollTop = at;
}
function confirmWipe(){
  openModal('Apagar tudo?', b => {
    const name = data.name, input = el('input'); input.id = 'in-wipe'; input.autocomplete = 'off'; input.placeholder = name;
    const go = btn('Apagar minha conta para sempre', () => { if (input.value.trim() !== name) return; wipe(); location.reload(); }, 'danger big'); go.disabled = true;
    input.oninput = () => go.disabled = input.value.trim() !== name;
    b.append(el('p', 'Você perde o personagem, o pet, o nível, as moedas e todos os itens. Não tem como voltar atrás.'), el('p', `Para confirmar, digite o seu nome: ${name}`), input, go, btn('Não, quero continuar jogando', closeModal, 'primary big'));
  });
}
function use(){
  if (!canAct() || !nearUse) return;
  const n = nearUse;
  if (n.loja) guia().abriu(n.id);
  if (n.id === 'drop') take(n.d);
  else if (n.id === 'mercado') visitMarket();
  else if (n.id === 'bau') openBank();
  else if (n.id === 'roupa') openEditor();
  else if (n.id === 'forja') visitForge();
  else if (n.id === 'missoes') openQuests();
  else if (n.id === 'criadouro') visitPet();
  else if (n.id === 'reviver'){ if (!data.bandages) return toast('Você não tem bandagem. Ela é vendida no mercado.'); reviving = n.who; social.send(n.who, 'reviver'); toast('Levantando...'); }
  else if (n.id === 'rival') startDuel();
  else if (n.id === 'dg') entrarCaverna(n.d);
  else if (n.id === 'chest') openChest(n.c);
  else if (n.id === 'salao-in') entrarSalao();
  else if (n.id === 'cave-out'){ const b = voltaCave || { x:0, z:4 }; place(b.x, b.z); }
  else if (n.id === 'salao-out'){ const b = volta || { x:0, z:4 }; place(b.x, b.z); }
  else if (n.id === 'salao-bau') abrirBau();
}

/* ---------- controles ---------- */
const keys = new Set(), joy = { x:0, y:0, id:null };
function resetJoy(){ joy.x = joy.y = 0; joy.id = null; $('knob').style.transform = ''; }
// cada ação tem uma tecla (ou botão do mouse) que dá para trocar nas opções
const ACTIONS = [['up','Andar para frente','KeyW'], ['down','Andar para trás','KeyS'], ['left','Andar para a esquerda','KeyA'], ['right','Andar para a direita','KeyD'],
  ['attack','Atacar (ou clique esquerdo)','KeyF'], ['crouch','Agachar (correndo: deslizar)','ControlLeft'], ['prone','Deitar e rastejar','KeyZ'], ['block','Defender','Mouse2'], ['jump','Pular','Space'], ['dodge','Esquivar (segure para correr)','ShiftLeft'], ['mount','Montar / descer do pet','KeyG'],
  ['skill','Pet: atacar / voltar','KeyR'], ['potion','Bandagem / curar','KeyQ'], ['use','Interagir / coletar','KeyE'], ['mouse','Soltar / prender o mouse','CapsLock'], ['bag','Mochila','Tab'], ['map','Mapa','KeyM'],
  ...Array.from({ length:BAR_SIZE }, (_, i) => ['sk' + (i+1), 'Barra: espaço ' + (i+1), 'Digit' + (i+1)])];
if (data.keysV !== 5){ data.keys = null; data.keysV = 5; }   // controles novos
const KEYS = Object.assign(Object.fromEntries(ACTIONS.map(a => [a[0], a[2]])), data.keys);
const ALT = { Mouse0:'attack', ArrowUp:'up', ArrowDown:'down', ArrowLeft:'left', ArrowRight:'right', KeyJ:'attack', KeyI:'bag', KeyK:'skill' };
const actionOf = code => ACTIONS.find(a => KEYS[a[0]] === code)?.[0] || ALT[code];
const NAMES = { Mouse0:'Botão esquerdo', Mouse1:'Botão do meio', Mouse2:'Botão direito', Space:'Espaço', ShiftLeft:'Shift', ControlLeft:'Ctrl', AltLeft:'Alt', CapsLock:'Caps Lock' };
function keyName(c){ if (!c) return 'Sem tecla'; return NAMES[c] || c.replace(/^(Key|Digit)/, '').replace('Arrow', 'Seta '); }
const code = e => e.code.replace(/^(Shift|Control|Alt)Right$/, '$1Left');
let waiting = null;   // ação esperando uma tecla nova

/* ---------- botões mesclados: um botão faz várias ações ---------- */
const MERGE = [['attack','Atacar','b-atk'], ['jump','Pular','b-jump'], ['crouch','Agachar','b-crouch'], ['prone','Deitar','b-prone'], ['block','Defender','b-block'],
  ['dodge','Dash','b-dodge'], ['skill','Pet','b-skill'], ['potion','Poção','b-pot'], ['use','Coletar / interagir','b-use']];
data.combos ||= [];
const comboOf = a => data.combos.find(c => 'combo:' + c.id === a);
const comboName = c => c.acts.map(a => MERGE.find(m => m[0] === a)[1].split(' ')[0]).join(' + ');
function syncCombos(){
  document.querySelectorAll('.combo').forEach(n => n.remove());
  for (let i = ACTIONS.length - 1; i >= 0; i--) if (ACTIONS[i][0].startsWith('combo:')) ACTIONS.splice(i, 1);
  for (const [id, , at] of MERGE) $(at).classList.toggle('merged', data.combos.some(c => c.acts.includes(id)));
  for (const c of data.combos){
    const act = 'combo:' + c.id; ACTIONS.push([act, 'Mesclado: ' + comboName(c), '']); KEYS[act] = data.keys?.[act] || '';
    const b = el('button', undefined, 'act combo'); b.dataset.hud = c.id; b.setAttribute('aria-label', comboName(c));
    b.innerHTML = c.acts.slice(0, 2).map(a => svg({ attack:'swords', use:'hand', skill:'cobra' }[a] || a, 'duo')).join('');
    b.append(el('small', comboName(c))); $('hud').append(b); draggable(b);
    b.addEventListener('pointerdown', e => { e.preventDefault(); if (isEditing()) return; try { b.setPointerCapture(e.pointerId); } catch (x) {} b.classList.add('on'); start(act); });
    for (const t of ['pointerup','pointercancel']) b.addEventListener(t, () => { if (!b.classList.contains('on')) return; b.classList.remove('on'); stop(act); });
  }
  applyHud();
}
function openMerge(fromHud){
  openModal('Mesclar botões', body => {
    body.append(el('p', 'Marque duas ou mais ações. Elas viram um botão só, que faz tudo de uma vez.', 'note'));
    const used = new Set(data.combos.flatMap(c => c.acts)), picked = new Set();
    const ok = btn('Confirmar e posicionar o botão', () => {
      data.combos.push({ id:'c' + Date.now().toString(36), acts:MERGE.map(m => m[0]).filter(a => picked.has(a)) }); save(); syncCombos(); closeModal(); keys.clear(); resetJoy(); startEdit();
    }, 'primary big'); ok.disabled = true;
    const grid = el('div', undefined, 'merge');
    for (const [id, nome] of MERGE){ const l = el('label'), i = el('input'); i.type = 'checkbox'; i.value = id; i.disabled = used.has(id);
      i.onchange = () => { i.checked ? picked.add(id) : picked.delete(id); ok.disabled = picked.size < 2; }; l.append(i, el('span', nome)); grid.append(l); }
    body.append(grid, ok);
    for (const c of data.combos){ const r = el('div', undefined, 'item'); r.append(el('span', comboName(c)), btn('Separar', () => { data.combos = data.combos.filter(x => x !== c); save(); syncCombos(); openMerge(fromHud); })); body.append(r); }
    if (!fromHud) body.append(btn('Voltar', openSettings));
  });
}
function bind(c){
  const act = waiting; waiting = null;
  if (c !== 'Escape'){ const other = ACTIONS.find(a => KEYS[a[0]] === c)?.[0]; if (other) KEYS[other] = KEYS[act]; KEYS[act] = c; data.keys = KEYS; save(); }
  openSettings();
}
function start(a){
  if (a === 'up' || a === 'down' || a === 'left' || a === 'right') return keys.add(a);
  if (a.startsWith('combo:')) return comboOf(a)?.acts.forEach(start);
  if (a.startsWith('sk') && a !== 'skill') return useSkill(+a.slice(2) - 1);
  if (a === 'block'){ apertouEscudo(); return; }
  if (a === 'crouch') return setCrouch(true);
  if (a === 'prone') return setProne(!P.prone);
  if (a === 'dodge') keys.add('sprint');
  if (a === 'run'){ P.runOn = !P.runOn; return; }
  if (a === 'mouse') return toggleMouse();
  ({ mount:toggleMount, attack, jump, dodge, skill:petCommand, potion:() => nearUse?.id === 'reviver' ? use() : potDown(), use, bag:() => mode === 'play' && canAct() && openBag(), map:() => mode === 'play' && canAct() && openMap() })[a]?.();
}
function stop(a){ if (a.startsWith('combo:')) return comboOf(a)?.acts.forEach(stop); if (a === 'potion') potUp(); keys.delete(a); if (a === 'dodge') keys.delete('sprint'); if (a === 'block') blockHold = false; if (a === 'crouch') setCrouch(false); }
addEventListener('keydown', e => {
  if (waiting){ e.preventDefault(); if (!e.repeat) bind(code(e)); return; }
  if (e.target.tagName === 'INPUT' && e.target.type !== 'range' || isEditing()) return;
  if (e.code === 'Tab') e.preventDefault();
  if (e.code === 'Enter' && mode === 'play' && (canAct() || hero?.dead && $('modal').classList.contains('hidden')) && !e.repeat && e.target.tagName !== 'BUTTON'){ e.preventDefault(); keys.clear(); soltarMouse(); openChat(); $('c-in').focus(); return; }
  if (e.code === 'Escape'){
    if (performance.now() - escAt < 400 || e.repeat) return;
    menuKey(); return;
  }
  const c = code(e);
  if (mode === 'play' && P.riding && snake?.saddle && canAct() && (c === 'Space' || c === 'ShiftLeft')){ e.preventDefault(); if (c === 'ShiftLeft') lift.down = true; else { lift.up = true; if (!P.flying) takeOff(); } return; }
  const a = actionOf(c); if (!a) return;
  // a mesma tecla que abre a mochila ou o mapa também fecha
  if ((a === 'bag' || a === 'map') && !hero.dead && !$('modal').classList.contains('hidden')){ e.preventDefault(); if (!e.repeat) closeModal(); return; }
  e.preventDefault(); if (!e.repeat) start(a);
});
addEventListener('mousedown', e => {
  if (waiting){ e.preventDefault(); e.stopPropagation(); bind('Mouse' + e.button); return; }
  if (e.target !== $('game') || isEditing() || mode !== 'play' || touch) return;
  e.preventDefault(); if (!canAct()) return;
  prenderMouse();
  const a = actionOf('Mouse' + e.button); if (a) start(a);
}, true);
// no Mac o Caps Lock avisa "apertou" ao ligar e "soltou" ao desligar
if (/Mac/.test(navigator.platform)) addEventListener('keyup', e => { if (e.code === 'CapsLock' && !waiting && mode === 'play' && KEYS.mouse === 'CapsLock') toggleMouse(); });
// Ctrl+W fecha a aba no navegador: avisa antes de sair e, em tela cheia, segura as teclas do jogo
addEventListener('beforeunload', e => { if (mode === 'play' && !touch){ e.preventDefault(); e.returnValue = ''; } });
document.addEventListener('fullscreenchange', () => { if (document.fullscreenElement) navigator.keyboard?.lock?.(['ControlLeft','ControlRight','KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','KeyR','KeyZ','KeyG','Tab']).catch(() => {}); else navigator.keyboard?.unlock?.(); });
addEventListener('keyup', e => { if (actionOf(code(e)) === 'mouse') e.preventDefault(); });
addEventListener('mouseup', e => { const a = actionOf('Mouse' + e.button); if (a) stop(a); });
const free = () => mode === 'play' && $('modal').classList.contains('hidden') && !isEditing();
let escAt = -1000, locked = false;
document.addEventListener('pointerlockchange', () => {
  const had = locked; locked = !!document.pointerLockElement;
  const foiOJogo = soltando; soltando = false;
  if (locked && !free()){ document.exitPointerLock(); keys.clear(); blockHold = false; }
  // o navegador usa o Esc para soltar o mouse: aproveita e abre as configurações
  else if (had && !locked && !foiOJogo && free() && !hero.dead && document.activeElement?.id !== 'c-in'){ escAt = performance.now(); keys.clear(); blockHold = false; openSettings(); }
});
const sensOf = axis => data['sens' + axis] ?? data.sens ?? 1;
function turnCamera(dx, dy, k){ yaw -= dx*k*sensOf('X'); pitch = THREE.MathUtils.clamp(pitch + (data.invertY ? -dy : dy)*k*sensOf('Y')*.8, .06, 1.15); }
addEventListener('mousemove', e => {
  if (mode !== 'play' || touch || !$('modal').classList.contains('hidden')) return;
  if (arc.open){ if (document.pointerLockElement){ arc.dx += e.movementX; arc.dy += e.movementY; const d = Math.hypot(arc.dx, arc.dy); if (d > 320){ arc.dx *= 320/d; arc.dy *= 320/d; } aimArc(arc.dx, arc.dy); } else aimArc(e.clientX - arc.cx, e.clientY - arc.cy); return; }
  if (document.pointerLockElement === $('game')) turnCamera(e.movementX, e.movementY, .0026);
  else if (e.buttons && e.target === $('game')) turnCamera(e.movementX, e.movementY, .006);
});
// no celular: arrastar o dedo na tela (fora dos botões) gira a câmera
let look = null;
$('game').addEventListener('pointerdown', e => {
  if (data.joyMode === 'livre' && e.pointerType !== 'mouse' && mode === 'play' && !isEditing() && joy.id === null && e.clientX < innerWidth*.45){
    const el = document.querySelector('.joy'); el.style.left = e.clientX + 'px'; el.style.top = e.clientY + 'px'; joy.id = e.pointerId; joyMove(e); return; }
  if ((e.pointerType !== 'mouse' || mode === 'edit') && !look) look = { id:e.pointerId, x:e.clientX, y:e.clientY }; });
addEventListener('pointermove', e => { if (data.joyMode === 'livre' && e.pointerId === joy.id) joyMove(e); });
for (const t of ['pointerup','pointercancel']) addEventListener(t, e => { if (data.joyMode === 'livre' && e.pointerId === joy.id){ resetJoy(); applyHud(); } });
addEventListener('pointermove', e => { if (!look || e.pointerId !== look.id) return; if (mode === 'edit'){ edit.spin += (e.clientX - look.x)*.012; look.x = e.clientX; return; } if (mode !== 'play' || isEditing()) return; turnCamera(e.clientX - look.x, e.clientY - look.y, .008); look.x = e.clientX; look.y = e.clientY; });
for (const t of ['pointerup','pointercancel']) addEventListener(t, e => { if (look && e.pointerId === look.id) look = null; });
addEventListener('keyup', e => { const c = code(e); if (c === 'Space') lift.up = false; if (c === 'ShiftLeft') lift.down = false; const a = actionOf(c); if (a) stop(a); });
for (const [id, k] of [['b-up','up'], ['b-down','down']]){
  $(id).addEventListener('pointerdown', e => { e.preventDefault(); if (isEditing() || !P.riding || !canAct()) return; try { $(id).setPointerCapture(e.pointerId); } catch (x) {} $(id).classList.add('on'); lift[k] = true; if (k === 'up' && !P.flying) takeOff(); });
  for (const t of ['pointerup','pointercancel','lostpointercapture']) $(id).addEventListener(t, () => { $(id).classList.remove('on'); lift[k] = false; });
}
addEventListener('blur', () => { lift.up = lift.down = false; keys.clear(); blockHold = false; look = null; resetJoy(); });
const jel = document.querySelector('.joy');
function joyMove(e){
  const r = jel.getBoundingClientRect(), max = r.width*.36;
  let dx = e.clientX - (r.left + r.width/2), dy = e.clientY - (r.top + r.height/2); const d = Math.hypot(dx,dy);
  if (d > max){ dx *= max/d; dy *= max/d; }
  joy.x = dx/max; joy.y = dy/max; const sc = r.width / jel.offsetWidth; $('knob').style.transform = `translate(${dx/sc}px,${dy/sc}px)`;
}
jel.addEventListener('pointerdown', e => { if (isEditing()) return; joy.id = e.pointerId; try { jel.setPointerCapture(e.pointerId); } catch (x) {} joyMove(e); });
jel.addEventListener('pointermove', e => { if (e.pointerId === joy.id) joyMove(e); });
for (const t of ['pointerup','pointercancel','lostpointercapture']) jel.addEventListener(t, e => { if (e.pointerId === joy.id) resetJoy(); });
const press = (id, fn) => $(id).addEventListener('pointerdown', e => { e.preventDefault(); if (!isEditing()) fn(); });
$('edit-merge').onclick = () => { $('edit-save').click(); openMerge(true); };
press('b-atk', attack); press('b-skill', petCommand); press('b-crouch', () => setCrouch(!P.crouch)); press('b-prone', () => setProne(!P.prone)); press('b-dodge', dodge); press('b-run', () => start('run')); press('b-mount', () => start('mount')); press('b-jump', jump);
$('b-pot').addEventListener('pointerdown', e => { e.preventDefault(); if (isEditing()) return; try { $('b-pot').setPointerCapture(e.pointerId); } catch (x) {} potDown(); });
$('b-pot').addEventListener('pointermove', e => { if (arc.open) aimArc(e.clientX - arc.cx, e.clientY - arc.cy); });
for (const t of ['pointerup','pointercancel']) $('b-pot').addEventListener(t, potUp);
const tap = (id, fn) => $(id).addEventListener('click', () => { if (!isEditing()) fn(); });
// pointerup: funciona mesmo com o outro dedo segurando o analógico
$('b-use').addEventListener('pointerup', () => { if (!isEditing()) use(); }); tap('b-bag', openBag); tap('b-quest', openQuests); tap('b-track', openQuests); $('mini').addEventListener('pointerup', () => { if (!isEditing() && canAct()) openMap(); }); tap('b-cfg', openSettings);
tap('b-full', () => { try { (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())?.catch(() => toast('Tela cheia não disponível aqui')); } catch (e) { toast('Tela cheia não disponível aqui'); } });
$('b-block').addEventListener('pointerdown', e => { e.preventDefault(); if (isEditing()) return; try { e.target.setPointerCapture(e.pointerId); } catch (x) {} apertouEscudo(); });
for (const t of ['pointerup','pointercancel','lostpointercapture']) $('b-block').addEventListener(t, () => blockHold = false);
addEventListener('wheel', e => { if ($('modal').classList.contains('hidden')) zoom = THREE.MathUtils.clamp(zoom + Math.sign(e.deltaY)*.08, .7, 1.5); }, { passive:true });
addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('visibilitychange', () => {
  if (document.hidden){ if (mode === 'play') save(); keys.clear(); blockHold = false; look = null; resetJoy(); }
  else last = performance.now();
});

const mapInfo = () => ({ others:[...social.players.values()], x:P.pos.x, z:P.pos.z, yaw, npcs:npcActors, enemies:enemies.filter(e => !e.gone), bosses:BOSSES });
// Lista de lugares ao lado do mapa: marcar mostra o caminho; teleporte só para lugar seguro.
let mapSel = 'centro';
function places(){
  const npc = (id, nome) => { const n = npcActors.find(o => o.id === id); return n && { id, cat:'Lojas do castelo', nome, x:n.x, z:n.z, ic:id === 'bau' ? 'bag' : id === 'roupa' ? 'torso' : 'coin' }; };
  return [{ id:'centro', cat:'Teleporte', nome:'Centro da vila', x:0, z:5, tp:true, ic:'casa' },
    npc('mercado','Mercado'), npc('forja','Forja'), npc('roupa','Alfaiate'), npc('bau','Baú'), npc('missoes','Missões'), npc('criadouro','Criadouro'),
    ...Object.entries(AREAS).filter(([k]) => k !== 'cidade').map(([k, a]) => ({ id:k, cat:'Regiões', nome:a.nome, x:a.x*1.4, z:a.z*1.4, ic:'round' })),
    ...ZONES.map(q => { const a = Math.hypot(P.pos.x, P.pos.z) > 30 ? Math.atan2(P.pos.x, P.pos.z) : 0, r = q.r + 40; return { id:'z-' + q.id, cat:'Bichos fortes', nome:q.nome, x:Math.sin(a)*r, z:Math.cos(a)*r, ic:'skull' }; }),
    ...(mapPoint || data.way?.id === 'ponto' ? [{ ...(mapPoint || data.way), cat:'Minha marca', ic:'round' }] : []),
    ...DUNGEONS.map(d => ({ id:'d-' + d.id, cat:'Masmorras', nome:d.nome, x:d.x, z:d.z - 3, ic:'skull' }))].filter(Boolean);
}
const inCombat = () => Date.now() - (P.hurtAt || 0) < 8000;
function teleport(p){
  if (run) return toast('Termine a masmorra antes de se teletransportar');
  if (duel) return toast('Não dá para se teletransportar no meio de um duelo');
  if (inCombat()) return toast(`Você está em combate. Espere ${Math.ceil((8000 - (Date.now() - P.hurtAt))/1000)}s sem apanhar.`);
  closeModal(); place(p.x, p.z); data.way = null; save(); play('invite', .5); toast(`Você voltou para: ${p.nome}`);
}
function setWay(p){ data.way = p ? { id:p.id, nome:p.nome, x:p.x, z:p.z } : null; save(); hudT = 0; }
let mapModo = 'reino', mapPoint = null;
// o que cada símbolo do mapa quer dizer
const LEGENDA = [['voce','Você'], ['castelo','Castelo: as lojas'], ['masmorra','Masmorra e nível'], ['chefe','Chefe (já visto)'], ['bau','Baú (já visto)'], ['marca','Sua marca'], ['gente','Outros jogadores']];
function selo(tipo){
  const c = document.createElement('canvas'); c.width = c.height = 40; const x = c.getContext('2d');
  if (tipo === 'voce'){ x.translate(20,20); x.beginPath(); x.moveTo(0,-15); x.lineTo(11,12); x.lineTo(0,5); x.lineTo(-11,12); x.closePath(); x.fillStyle = '#fff'; x.fill(); }
  else if (tipo === 'gente'){ x.beginPath(); x.arc(20,20,11,0,7); x.fillStyle = '#5ac8ff'; x.fill(); }
  else icone(x, tipo, 20, 20, 17);
  return c;
}
function openMap(){
  const rolou = document.querySelector('.map-list')?.scrollTop || 0;
  openModal('Mapa', body => {
    const list = places(), sel = list.find(p => p.id === mapSel) || list[0];
    const main = el('div', undefined, 'map-main'), side = el('aside', undefined, 'map-side');
    // o que mostrar
    const modos = el('div', undefined, 'map-modos');
    for (const [id, nome] of [['reino','Reino'], ['perto','Perto de mim'], ['mundo','Mundo todo']]) modos.append(btn(nome, () => { mapModo = id; openMap(); }, id === mapModo ? 'on' : ''));
    const c = document.createElement('canvas'); c.width = c.height = 720; c.className = 'bigmap';
    drawFull(c.getContext('2d'), Object.assign(mapInfo(), { way:data.way || (mapSel === 'centro' ? null : sel) }), mapModo);
    // tocar num símbolo escolhe o lugar; tocar em outro canto marca o ponto
    c.onclick = ev => { const b = c.getBoundingClientRect(), lado = Math.min(b.width, b.height), u = (ev.clientX - b.left - (b.width - lado)/2)/lado, v = (ev.clientY - b.top - (b.height - lado)/2)/lado;
      if (u < 0 || u > 1 || v < 0 || v > 1) return;
      const vis = vistaDe(mapModo, mapInfo()), x = vis.x + (u - .5)*vis.span, z = vis.z + (v - .5)*vis.span;
      const perto = list.filter(p => p.cat !== 'Regiões').map(p => [Math.hypot(p.x - x, p.z - z), p]).sort((a, b) => a[0] - b[0])[0];
      if (perto && perto[0] < vis.span*.035) mapSel = perto[1].id;
      else { mapPoint = { id:'ponto', nome:'Ponto marcado', x:Math.round(x), z:Math.round(z) }; mapSel = 'ponto'; setWay(mapPoint); }
      play('click', .5); openMap(); };
    main.append(modos, c);
    // lugar escolhido, com os botões juntos
    const card = el('div', undefined, 'map-card'), acts = el('div', undefined, 'map-acts');
    card.append(el('b', sel.nome), el('small', `${whereText(sel.x, sel.z)} · ${Math.round(Math.hypot(sel.x - P.pos.x, sel.z - P.pos.z))} m`));
    if (sel.tp) acts.append(btn('Teleportar', () => teleport(sel), 'primary'));
    acts.append(data.way?.id === sel.id ? btn('Tirar marcação', () => { setWay(null); openMap(); }) : btn('Ir andando', () => { setWay(sel); closeModal(); toast(`Siga o marcador na régua: ${sel.nome}`); }, sel.tp ? '' : 'primary'));
    card.append(acts); side.append(card);
    const nav = el('nav', undefined, 'map-list'); let cat = '';
    for (const p of list){
      if (p.cat !== cat){ cat = p.cat; nav.append(el('h3', cat)); }
      const t = btn('', () => { mapSel = p.id; openMap(); }, p === sel ? 'on' : ''); t.innerHTML = svg(p.ic);
      t.append(el('span', p.nome)); if (data.way?.id === p.id) t.append(el('small', 'marcado')); nav.append(t);
    }
    nav.append(el('h3', 'Símbolos'));
    const leg = el('div', undefined, 'map-leg'); for (const [tipo, nome] of LEGENDA){ const i = el('span'); i.append(selo(tipo), nome); leg.append(i); }
    nav.append(leg, el('p', 'Toque num símbolo para escolher, ou em qualquer canto para marcar. A parte escura você ainda não explorou.', 'note'));
    side.append(nav); body.append(main, side); nav.scrollTop = rolou;
  }, false, true);
  $('modal').classList.add('mapa');
}

/* ---------- monstros compartilhados ---------- */
const mobs = createMobs({ spec:mobSpec, respawn:RESPAWN*1000 });
mobs.load(data.slain);
const remoteHp = new Map();   // convidado: vida que o anfitrião informou
const byId = id => enemies.find(e => e.id === id && !e.dg);
// aplica o que veio do anfitrião
function applyMob(m){
  if (typeof m.id !== 'string' || m.id.length > 40) return;
  const left = Math.max(0, Math.min(RESPAWN*1000, +m.left || 0)), hp = Math.max(0, +m.hp || 0), e = byId(m.id);
  if (left){
    remoteHp.delete(m.id); const by = Array.isArray(m.by) ? m.by : [];
    if (e && !e.gone) slay(e, left, by, !m.by); else { remember(m.id, left); if (e){ e.until = Date.now() + left; e.gone = left/1000; } }
    return;
  }
  remember(m.id, 0);
  if (e && e.gone){ e.until = Date.now(); }
  if (e) { if (hp < e.hp && !e.gone){ e.hit = 1; e.hero?.act('Hit_A', .3, 1.5); e.anim?.hit(); } e.hp = Math.min(e.max, hp || e.max); e.owner = String(m.owner || ''); if (hp >= e.max) e.owner = ''; }
  if (e && hp >= e.max) remoteHp.delete(m.id); else remoteHp.set(m.id, { hp, owner:String(m.owner || '') });
}
function onMob(m){
  if (m.t === 'mob') return applyMob(m);
  // retrato do mundo da sala ao entrar: vale o do anfitrião
  if (!Array.isArray(m.list)) return;
  const dead = new Set(m.list.filter(a => a?.[2] > 0).map(a => a[0]));
  for (const id of Object.keys(data.slain || {})) if (!dead.has(id)){ delete data.slain[id]; const e = byId(id); if (e?.gone) e.until = Date.now(); }
  remoteHp.clear();
  for (const a of m.list.slice(0, 400)) if (Array.isArray(a)) applyMob({ id:a[0], hp:a[1], left:a[2] });
  save();
}
// golpe de um convidado, conferido aqui
function onHit(p, m){
  if (!p) return;
  const r = mobs.hit(m.id, +m.dmg, { id:p.id, x:p.tx, z:p.tz, lv:p.lv }); if (!r) return;
  social.broadcast(Object.assign({ t:'mob' }, r));
  const e = byId(r.id); if (!e || e.gone) { if (r.left) remember(r.id, r.left); return; }
  e.hp = r.hp; e.owner = r.owner; e.aggro = 9;
  if (r.left) slay(e, r.left, r.by); else if (!e.wind){ e.hero?.act('Hit_A', .3, 1.5); e.anim?.hit(); }
}
// posições dos monstros que o outro jogador está conduzindo
function onMobPos(from, list){
  for (const a of list){ if (!Array.isArray(a)) continue; const e = byId(a[0]);
    if (e && e.owner === from && Number.isFinite(a[1]) && Number.isFinite(a[2]) && Math.hypot(a[1]-e.hx, a[2]-e.hz) < 45) e.net = { x:a[1], z:a[2], face:+a[3] || 0, moving:!!a[4], at:performance.now() }; }
}
const myMobs = () => enemies.filter(e => !e.gone && !e.dg && e.id && e.owner === data.id && Math.hypot(e.x-e.hx, e.z-e.hz) > .5).slice(0, 8).map(e => [e.id, +e.x.toFixed(2), +e.z.toFixed(2), +e.face.toFixed(2), e.walking ? 1 : 0]);
setInterval(() => {
  if (!social.hosting()) return;
  for (const r of mobs.tick()){ const e = byId(r.id); if (e){ if (e.gone) e.until = Date.now(); else { e.owner = ''; } } remember(r.id, 0); if (social.players.size) social.broadcast(Object.assign({ t:'mob' }, r)); }
}, 1000);
// virei anfitrião (o outro saiu): assumo com as mortes que eu já conhecia
let wasGuest = false;
function syncRole(){
  const guest = !social.hosting(); if (wasGuest && !guest){ mobs.load(data.slain); for (const e of enemies){ e.owner = ''; e.net = null; } remoteHp.clear(); }
  wasGuest = guest;
}

/* ---------- jogadores online, clã e conversa ---------- */
let online = false, social_open = false;
const asked = new Set();
function goOnline(){
  if (online) return; online = true;
  social.start({ scene, toast, makeLabel, hero:() => hero, solid:() => area.obstacles, changed:socialChanged, invite:askInvite, party:onParty, chat:incoming,
    inView, switched:() => { party.clear(); offers.length = 0; asked.clear(); remoteHp.clear(); wasGuest = false; mobs.load(data.slain); for (const e of enemies){ e.owner = ''; e.net = null; } if (run) run.leader = null; }, mob:onMob, hit:onHit, mobPos:onMobPos, mine:myMobs,
    joined:id => { if (social.hosting()) social.broadcast({ t:'mobs', to:id, list:mobs.snapshot() }); },
    gone:id => { mobs.drop(id); for (const e of enemies) if (e.owner === id){ e.owner = ''; e.net = null; } } });
}
const party = new Set();   // quem está fazendo missão com você
const say = (t, extra) => { for (const id of party) social.send(id, t, extra); };
function leaveParty(){ say('grupo-sai'); party.clear(); offers.length = 0; if (run?.leader) run.leader = null; }
// convites esperam o jogador fechar o que estiver aberto, em vez de se perderem
const offers = [];
function offer(key, title, text, yes, fn){ if (!offers.some(o => o.key === key)) offers.push({ key, title, text, yes, fn }); showOffer(); }
function showOffer(){
  if (!offers.length || !canAct() || mode !== 'play') return;
  const o = offers.shift();
  openModal(o.title, b => b.append(el('p', o.text), btn(o.yes, () => { closeModal(); o.fn(); }, 'primary big'), btn('Agora não', closeModal)));
}
setInterval(showOffer, 700);
// manda uma missão minha para o grupo (ou só para quem acabou de entrar)
function shareQuest(id, only){ const q = Quests.share(id); if (!q) return; for (const p of only ? [only] : party) social.send(p, 'missao', { q }); hudT = 0; }
function questOffer(name, q){
  const m = Quests.incoming(q, lvl()); if (!m || Quests.active().some(a => a.id === m.id && a.group)) return;
  offer('q' + m.id, 'Missão do grupo', `${name} está fazendo "${m.title.replace('👥 ', '')}". ${m.text} Vem junto?`, 'Fazer junto', () => {
    if (!Quests.join(m)) return toast('Caderno cheio: termine ou solte uma missão e peça de novo'); hudT = 0; toast('Missão no seu caderno 📓'); });
}
function addFriend(id, name){ data.friends ||= {}; data.friends[id] = name; save(); }
function ask(title, text, yes, fn){ if (!canAct()) return; openModal(title, b => b.append(el('p', text), btn(yes, fn, 'primary big'), btn('Agora não', closeModal))); }
function onParty(id, name, m){
  if (m.t === 'reviver'){
    const p = social.players.get(id), at = p?.hero.group.position;
    if (hero.dead && data.down && at && Math.hypot(at.x-P.pos.x, at.z-P.pos.z) < 6){ getUp(); social.send(id, 'reviveu'); toast(`${name} te levantou!`); }
  }
  else if (m.t === 'reviveu'){ if (reviving === id && data.bandages > 0){ reviving = null; data.bandages--; save(); play('win', .5); toast(`Você levantou ${name}. Restam ${data.bandages} bandagem(ns).`); } }
  else if (m.t === 'amizade') ask('Pedido de amizade', `${name} quer ser seu amigo.`, 'Aceitar', () => { addFriend(id, name); social.send(id, 'amigo'); closeModal(); });
  else if (m.t === 'amigo' && asked.has('a' + id)){ addFriend(id, name); toast(`${name} agora é seu amigo`); }
  else if (m.t === 'grupo') offer('g' + id, 'Convite de grupo', `${name} te chamou para fazer missões junto.`, 'Entrar no grupo', () => { if (!party.has(id)) leaveParty(); party.add(id); social.send(id, 'grupo-ok'); toast('Você entrou no grupo'); });
  else if (m.t === 'grupo-ok' && asked.has('g' + id)){
    asked.delete('g' + id); party.add(id); toast(`${name} entrou no seu grupo`); socialChanged();
    say('grupo-lista', { ids:[data.id, ...party] });   // todos ficam ligados com todos
    for (const q of Quests.active()) shareQuest(q.id, id);
  }
  else if (!party.has(id)) return;
  else if (m.t === 'grupo-sai'){ party.delete(id); toast(`${name} saiu do grupo`); }
  else if (m.t === 'abate' && TYPES[m.k]) quest('kill', m.k, true);
  else if (m.t === 'grupo-lista' && Array.isArray(m.ids)){ for (const p of m.ids.slice(0, 8)) if (p !== data.id && social.players.has(p)) party.add(p); }
  else if (m.t === 'missao') questOffer(name, m.q);
  else if (m.t === 'prog' && (m.k === 'reach' || m.k === 'dungeon')) quest(m.k, String(m.g), true);
  else if (m.t === 'dg') dgState(id, m);
  else if (m.t === 'dg-aqui'){ if (run && !run.leader && run.d.id === m.d) run.members.set(id, performance.now()); }
  else if (m.t === 'dghit') dgHit(id, m);
  else if (m.t === 'dgfim'){ if (run?.leader === id) dungeonWin(); }
  else if (m.t === 'masmorra'){ const d = DUNGEONS.find(x => x.id === m.d), f = Math.max(0, Math.min(999, m.floor|0)); if (d) offer('d' + id, 'Masmorra em grupo', `${name} entrou na ${d.nome}, andar ${f+1}.`, 'Ir junto', () => { if (run) endDungeon(); place(d.x - d.x/Math.hypot(d.x,d.z)*9, d.z - d.z/Math.hypot(d.x,d.z)*9, Math.atan2(d.x, d.z)); startDungeon(d, f, id); }); }
}
function socialChanged(){
  syncRole();
  for (const id of party) if (!social.players.has(id)) party.delete(id);
  if (run?.leader && !social.players.has(run.leader)) run.leader = null;
  const n = social.players.size + 1, s = social.status.s;
  $('b-online').innerHTML = svg('people', 'mini-ico') + (s === 'sem' ? ' sem conexão' : s === 'ligando' ? ' ligando…' : ` ${n} online`);
  if (social_open && !$('modal').classList.contains('hidden')) refreshSocial();
}
function askInvite(clan, who){
  if (!canAct()) return;
  openModal('Convite de clã', b => {
    b.append(el('p', `${who} te chamou para o clã ${clan.name}.`));
    b.append(btn('Entrar no clã', () => { social.accept(clan); openSocial(); }, 'primary big'), btn('Recusar', closeModal));
  });
}
initPanel({ el, btn, chips, openModal, closeModal, toast, party, social:on => social_open = on,
  leaveParty, addRequest:id => { asked.add('a' + id); social.send(id, 'amizade'); }, invitePartner:id => { asked.add('g' + id); social.send(id, 'grupo'); },
  wave:() => { if (canAct() && !P.crouch) hero.act('Cheer', 1.4, 1); } });
setupChat();
$('b-online').addEventListener('click', () => { if (!isEditing() && canAct()) openSocial(); });

/* ---------- atualização ---------- */
// empurra para fora de tudo que é sólido; "pes" é a altura dos pés (acima do topo da pedra, passa)
function unstick(p, r, pes){
  for (const o of area.obstacles) empurra(o, p, r, pes);
  const d = Math.hypot(p.x,p.z); if (d > area.radius){ p.x *= area.radius/d; p.z *= area.radius/d; }
}
// passo do monstro: se travar numa árvore ou pedra, contorna por um lado em vez de ficar tremendo
function stride(e, dir, speed, dt){
  if (e.around > 0){ e.around -= dt; dir += 1.35*e.hand; }
  const x = e.x, z = e.z; walk(e, Math.sin(dir)*speed*dt, Math.cos(dir)*speed*dt, Math.min(1.2, e.r*.8));
  const went = Math.hypot(e.x-x, e.z-z); e.stuck = went < speed*dt*.45 ? (e.stuck || 0) + dt : 0;
  if (e.stuck > .25){ e.stuck = 0; e.hand = e.around > 0 ? -e.hand : e.hand || (Math.random() < .5 ? 1 : -1); e.around = .9; }
  e.face = dir;
}
// ---------- escalada e parkour ----------
const feetY = () => ground(P.pos.x, P.pos.z) + (P.sup || 0) + P.y;
function standOn(){
  if (P.climb) return;
  if (P.flying || P.riding){ if (P.sup){ P.y += P.sup; P.sup = 0; } return; }
  const chao = ground(P.pos.x, P.pos.z), sup = apoio(area.obstacles, P.pos.x, P.pos.z, feetY(), chao) - chao, d = sup - (P.sup || 0);
  if (d === 0) return;
  P.sup = sup;
  if (P.y > 0 || d < -.3){ if (d < 0 && P.y === 0){ P.vy = 0; hero.jump(); } P.y = Math.max(0, P.y - d); if (P.y === 0 && d > 0){ P.vy = 0; P.dj = false; hero.land(); } }
}
// só dá para subir em coisa até a altura do boneco (um pouco mais, esticando o braço)
const ALTURA_ESCALADA = 2.2;
function tryClimb(){
  const face = P.mx || P.mz ? Math.atan2(P.mx, P.mz) : P.face;
  const b = beirada(area.obstacles, P.pos.x, P.pos.z, face, feetY(), ground, ALTURA_ESCALADA);
  if (!b || b.top - ground(P.pos.x, P.pos.z) - (P.sup || 0) > ALTURA_ESCALADA) return false;
  setCrouch(false); endSlide(); P.face = face; P.vx = P.vz = P.kx = P.kz = P.vy = 0; P.y = feetY() - ground(P.pos.x, P.pos.z); P.sup = 0;
  P.climb = { ...b, t:0, from:{ x:P.pos.x, z:P.pos.z, y:feetY() } };
  hero.land(); hero.air = false; play('jump', .4);
  return true;
}
function dropClimb(){ const c = P.climb; if (!c) return; P.climb = null; hero.climb = null; P.vy = 0; P.y = Math.max(.01, P.y); hero.jump(); }
function climbing(dt){
  const c = P.climb;
  if (hero.dead) return dropClimb();
  // puxa com as mãos, põe o pé e passa por cima
  const dur = Math.max(.6, Math.min(.85, (c.top - c.from.y)*.42)); c.t += dt; const k = Math.min(1, c.t/dur);
  const up = Math.min(1, k/.7), fw = Math.max(0, (k - .45)/.55), e = up*up*(3 - 2*up);
  P.pos.x = c.from.x + (c.x - c.from.x)*fw; P.pos.z = c.from.z + (c.z - c.from.z)*fw;
  P.y = c.from.y + (c.top + .05 - c.from.y)*e - ground(P.pos.x, P.pos.z);
  hero.climb = { t:k };
  if (k >= 1){ P.pos.x = c.x; P.pos.z = c.z; P.sup = Math.max(0, c.top - ground(c.x, c.z)); P.y = 0; P.climb = null; hero.climb = null; P.dj = false; play('land', .3); dust.puff(c.x, c.z, 4, .3); }
}
// ---------- deslizada: agachar enquanto corre ----------
const SLIDE_TIME = .75;
function startSlide(){
  if (P.slide || !canAct() || P.y > 0 || P.riding || P.prone || P.climb || P.dodge > 0 || (P.speed || 0) < 4.6) return false;
  P.slide = { t:0, d:P.face, v:Math.max(11, P.speed*1.35) }; hero.sliding = true; play('dodge', .6); dust.puff(P.pos.x, P.pos.z, 8, .6);
  return true;
}
function endSlide(){ P.slide = null; if (hero) hero.sliding = false; }
function walk(p, dx, dz, r, pes){
  const n = Math.max(1, Math.ceil(Math.hypot(dx,dz)/.25));
  for (let i = 0; i < n; i++){
    const ax = p.x, az = p.z; p.x += dx/n; p.z += dz/n; unstick(p, r, pes);
    // paredes e balcões do castelo (voando por cima do telhado, passa)
    if (solido(p.x, p.z, r) && !(p === P.pos && P.y > 11)){ if (!solido(p.x, az, r)) p.z = az; else if (!solido(ax, p.z, r)) p.x = ax; else if (!solido(ax, az, r)){ p.x = ax; p.z = az; } }
    // muro da cidadela: não sobe nem cai de um degrau alto (pulando ou voando, desce)
    const ar = p === P.pos ? P.y + (P.sup || 0) : 0, f0 = floorH(ax, az), bloqueia = f => f - f0 > ar + .55 || f0 - f > .55 && ar <= 0;
    if (bloqueia(floorH(p.x, p.z))){ if (!bloqueia(floorH(p.x, az))) p.z = az; else if (!bloqueia(floorH(ax, p.z))) p.x = ax; else { p.x = ax; p.z = az; } }
    if (p === P.pos && P.y > 0) P.y = Math.max(.01, P.y + f0 - floorH(p.x, p.z));
  }
}
// longe demais, ou atrás da câmera: não precisa desenhar
const frustum = new THREE.Frustum(), viewM = new THREE.Matrix4(), ball = new THREE.Sphere();
function aimFrustum(){ camera.updateMatrixWorld(); frustum.setFromProjectionMatrix(viewM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); }
function inView(x, z, r){ ball.center.set(x, ground(x,z) + r*.5, z); ball.radius = r*1.4 + 1; return frustum.intersectsSphere(ball); }
// sombra de monstro só existe perto do jogador (é onde o mapa de sombra alcança)
function shade(e, on){ if (e.shade === on) return; e.shade = on; e.group.traverse(o => { if (o.isMesh) o.castShadow = on; }); }
function hidden(x, z, r){
  const dx = x-P.pos.x, dz = z-P.pos.z, d = Math.hypot(dx,dz);
  return d > 46 + r*6 || d > 11 + r*2 && (dx*Math.sin(yaw) + dz*Math.cos(yaw))/d < -.25;
}
const turn = (a, b, k) => a + Math.atan2(Math.sin(b-a), Math.cos(b-a))*Math.min(1,k);

let staEl = null;
function staminaBar(sprint){
  staEl ||= $('stamina'); const show = sprint || P.sta < 99.5 || P.tired;
  staEl.classList.toggle('show', show); staEl.classList.toggle('tired', !!P.tired); if (!show) return;
  const r = $('skillbar').getBoundingClientRect(), h = $('hud').getBoundingClientRect();
  staEl.style.left = (r.left + r.width/2 - h.left) + 'px'; staEl.style.top = (r.top - h.top - 14) + 'px';
  staEl.firstElementChild.style.width = P.sta + '%';
}
// chefe ataca quem fica longe: marca o chão, avisa por 1 segundo e só acerta quem continuar em cima
function bossShot(e, dt, chase){
  const R0 = B.BOSS_RANGED;
  if (e.rtele > 0){
    e.rtele -= dt;
    if (e.rtele <= .32 && !e.glint2 && Math.hypot(P.pos.x-e.mark.x, P.pos.z-e.mark.z) < R0.radius + .4){ e.glint2 = true; aviso(e); }
    if (e.rtele > 0) return;
    e.glint2 = false;
    const { x, z } = e.mark, y = ground(x, z); dome(x, y, z, R0.radius, 0xff4030); dust.puff(x, z, 14, 1.4, .25); play('boom', at(x, z, .8));
    if (Math.hypot(P.pos.x-x, P.pos.z-z) < R0.radius + .4) hurtPlayer(e.dmg*R0.mult*B.gapTake(lvl(), e.lv), e);
    return;
  }
  const far = Math.hypot(P.pos.x-e.x, P.pos.z-e.z);
  if (!chase || hero.dead || far < e.range + R0.min || far > R0.max + e.r){ e.rcd = Math.max(e.rcd || 0, 1.5); return; }
  if ((e.rcd = (e.rcd ?? 1.5) - dt) > 0) return;
  e.rcd = R0.cd; e.rtele = R0.tele; e.mark = { x:P.pos.x, z:P.pos.z };
  ring(e.mark.x, e.mark.z, 0xff3030, R0.radius, R0.tele); float(e.mark.x, 2.8, e.mark.z, '⚠️', '#ff5040'); play('roar', at(e.x, e.z, .8), 1.3);
}
function updatePlay(dt, t){
  statsMemo = null;
  const paused = isEditing() || !$('modal').classList.contains('hidden');
  social.update(dt, t, { x:P.pos.x, z:P.pos.z, y:P.y + (P.sup || 0), face:P.face, speed:paused || hero.dead ? 0 : Math.hypot(P.vx,P.vz), guard:!!P.blocking && !paused, dead:hero.dead, lv:lvl(), stage:petStage(), afk:paused, pose:P.prone ? 2 : P.crouch ? 1 : 0 });
  $('afk').classList.toggle('hidden', !paused || isEditing());
  if (paused){ P.vx = P.vz = 0; blockHold = false; hero.move(0); hero.update(hero.dead ? dt : dt*.4); npcActors.forEach(n => n.hero?.update(dt)); return; }
  for (const k in P.buff || {}) P.buff[k] -= dt;
  P.potCd -= dt; if (P.heal > 0 && !hero.dead){ const h = Math.min(P.heal, P.healRate*dt); P.heal -= h; P.hp = Math.min(P.maxHp, P.hp + h); }
  P.atkCd -= dt; P.dodgeCd -= dt; P.invul -= dt;
  let mx = joy.x, mz = joy.y;
  if (keys.has('left')) mx -= 1; if (keys.has('right')) mx += 1;
  if (keys.has('up')) mz -= 1; if (keys.has('down')) mz += 1;
  const len = Math.hypot(mx,mz); if (len > 1){ mx /= len; mz /= len; }
  // "frente" é para onde a câmera olha
  [mx, mz] = [-Math.cos(yaw)*mx - Math.sin(yaw)*mz, Math.sin(yaw)*mx - Math.cos(yaw)*mz];
  // um toque rápido já levanta o escudo pela janela inteira; apertar sem parar não abre janela nova
  P.parry -= dt; P.guardMin -= dt; P.parryLock -= dt;
  const podeGuardar = !hero.dead && P.y === 0 && P.dodge <= 0;
  parryFx ||= criarParry(scene);
  if (P.press){ P.press = false; if (podeGuardar){ P.guardMin = JANELA(); if (!(P.parryLock > 0)){ P.parry = JANELA(); P.parryLock = .55; parryFx.abrir(); } } }
  P.blocking = (blockHold || P.guardMin > 0) && podeGuardar; hero.guard(P.blocking);
  parryFx.update(dt, P.pos.x, ground(P.pos.x, P.pos.z) + (P.sup || 0) + P.y, P.pos.z, P.riding);
  const moving = !hero.dead && !cine && len > .12;
  P.mx = moving ? mx : 0; P.mz = moving ? mz : 0;
  // embalo: arranca e para aos poucos; analógico pela metade = andar
  const near = hero.dead || P.prone ? {} : sentir(area.obstacles, P.pos.x, P.pos.z, moving ? Math.atan2(mx,mz) : P.face, P.y, ground(P.pos.x,P.pos.z) + (P.sup || 0) + P.y);
  P.narrow = !!near.narrow; P.duck = !!near.duck; hero.narrow = P.narrow; hero.duck = P.duck; hero.touch = moving ? near.touch : null;
  const wantRun = !hero.dead && moving && (keys.has('sprint') || P.runOn) && !P.blocking && !P.crouch && !P.prone && !P.narrow && !P.duck && !P.riding;
  if (!moving) P.runOn = false;
  P.sta ??= 100; const sprint = wantRun && !P.tired && P.dodge <= 0;
  if (sprint){ P.sta = Math.max(0, P.sta - 17*dt); P.staWait = .9; if (!P.sta){ P.tired = true; play('click', .8, .5); } }
  else if ((P.staWait = (P.staWait || 0) - dt) <= 0){ P.sta = Math.min(100, P.sta + (P.tired ? 20 : 30)*dt); if (P.sta >= 35) P.tired = false; }
  hero.sprint = sprint; staminaBar(sprint);
  const busy = hero.busy > 0 && P.y === 0, max = P.riding ? (P.flying ? 14 : snake?.saddle ? 8.5 : 11.5) : sprint ? 9.6 : wantRun && P.tired ? 3.3 : P.narrow ? 2.4 : P.duck ? 3 : (P.prone ? 1.5 : busy || P.blocking || P.crouch ? 2.4 : 6.2)*(1 + (Math.min(45, gear('spd')) + (buff('speed') ? 30 : 0))/100 + (data.petKind === 'cavalo' && petAlive() ? B.PETS.cavalo.move : 0));
  const k = 1 - Math.exp(-dt*(moving ? 11 : 14));
  P.vx += ((moving ? mx*max : 0) - P.vx)*k; P.vz += ((moving ? mz*max : 0) - P.vz)*k;
  if (hero.dead) P.vx = P.vz = 0;
  const speed = Math.hypot(P.vx, P.vz), bx = P.pos.x, bz = P.pos.z;
  const feet = () => ground(P.pos.x,P.pos.z) + (P.sup || 0) + P.y;
  if (P.slide && (hero.dead || P.y > 0)) endSlide();
  if (P.climb) climbing(dt);
  else if (P.slide){ const q = P.slide; q.t += dt; const v = q.v*(1 - .7*Math.min(1, q.t/SLIDE_TIME)); P.face = q.d; P.vx = P.vz = 0;
    walk(P.pos, Math.sin(q.d)*v*dt, Math.cos(q.d)*v*dt, .45, feet()); if ((q.p = (q.p || 0) - dt) <= 0){ q.p = .06; dust.puff(P.pos.x, P.pos.z, 2, .3); } if (q.t >= SLIDE_TIME) endSlide(); }
  else if (P.flying && P.y > 3.5){ const f0 = floorH(P.pos.x, P.pos.z); P.pos.x += (P.vx + P.kx)*dt; P.pos.z += (P.vz + P.kz)*dt; const far = Math.hypot(P.pos.x, P.pos.z); if (far > area.radius){ P.pos.x *= area.radius/far; P.pos.z *= area.radius/far; } P.y = Math.max(.01, P.y + f0 - floorH(P.pos.x, P.pos.z)); }
  else walk(P.pos, (P.vx + P.kx)*dt, (P.vz + P.kz)*dt, P.narrow ? .27 : .45, feet());
  standOn();
  const fade = Math.exp(-dt*9); P.kx *= fade; P.kz *= fade;
  const real = dt ? Math.hypot(P.pos.x-bx, P.pos.z-bz)/dt : 0;
  soundscape(dt, hero.dead ? 0 : real);
  P.speed = P.slide ? 0 : real;
  if (P.blocking) P.face = yaw; else if (moving && !busy && !P.slide && P.dodge <= 0) P.face = Math.atan2(mx,mz);
  if (P.dodge > 0 && !hero.dead && !P.climb){ P.dodge -= dt; const d = P.dashDir ?? P.face, v = 9 + 16*Math.max(0, P.dodge/DASH_TIME); walk(P.pos, Math.sin(d)*v*dt, Math.cos(d)*v*dt, P.narrow ? .27 : .45, feet());
    // riscos saindo dos pés e dos ombros
    for (const [side, y] of [[-.28,.15],[.28,.15],[-.4,1.35],[.4,1.35]]) streak(P.pos.x + Math.cos(d)*side, feet() + y, P.pos.z - Math.sin(d)*side, d); }
  P.comboT -= dt;
  if (P.climb){}
  else if (P.flying){
    // o pulo inicial vai perdendo força; depois só sobe ou desce com o botão apertado
    const want = hero.dead || cine ? -8 : (lift.up ? 7.5 : 0) - (lift.down ? 9 : 0);
    P.vy += (want - P.vy)*Math.min(1, dt*(want ? 4 : 2.6)); P.y = Math.min(24, P.y + P.vy*dt);
    if (P.y <= 0) touchDown();
  } else if (P.y > 0){
    P.vy -= 25*dt; P.y += P.vy*dt;
    if (moving && P.vy < 3 && P.y > .25 && !P.slam && !hero.dead){ const b = beirada(area.obstacles, P.pos.x, P.pos.z, Math.atan2(mx,mz), feetY(), ground, 1.8); if (b) tryClimb(); }
    if (P.y <= 0){ P.y = 0; P.vy = 0; P.dj = false; hero.land(); play('land', .45); dust.puff(P.pos.x, P.pos.z, 6, .45);
      if (P.land){ const fn = P.land; P.land = null; if (!hero.dead) fn(); }
      if (P.slam){ P.slam = false; if (!hero.dead){ dust.puff(P.pos.x, P.pos.z, 14, 1.3, .22); play('boom', .7); P.hitQueue.push({ t:0, dmg:stats().atk*1.6, range:3, around:true }); } } }
  }
  if (real > 4 && P.y === 0 && (P.step -= dt) <= 0){ P.step = .17; dust.puff(P.pos.x - Math.sin(P.face)*.3, P.pos.z - Math.cos(P.face)*.3, 1, .15); }
  const before = hero.group.rotation.y, ang = turn(before, P.face, dt*12);
  const curve = dt ? Math.atan2(Math.sin(ang-before), Math.cos(ang-before))/dt : 0;
  P.sprint = hero.sprint; const low = P.crouch || P.duck && !P.prone && P.dodge <= 0; hero.crouching = low;
  hero.pace = P.prone || low ? real : 0; hero.move(P.prone || low || P.riding || P.slide ? 0 : real); const dashing = P.dodge > 0 ? P.dashKind : null;
  hero.lean(P.slide ? -.3 : P.prone ? 1.53 : low || P.narrow ? 0 : dashing === 'f' ? .75 : dashing === 'b' ? -.3 : P.riding ? (snake?.wings?.shield || 0)*.7 : dashing ? 0 : P.y > 0 ? .08 : (P.sprint ? .09 : speed/6.2*(hero.heavy ? .2 : .14)), dashing === 's' ? P.dashSide*.95 : THREE.MathUtils.clamp(-curve*speed*.005, -.2, .2), dt);
  const hop = dashing === 'b' ? Math.sin(Math.PI*(1 - P.dodge/DASH_TIME))*.9 : 0;
  hero.group.position.set(P.pos.x, ground(P.pos.x,P.pos.z) + (P.sup || 0) + P.y + hop + (P.riding ? seat() + Math.abs(Math.sin(t*(speed > 1 ? 9 : 2)))*(speed > 1 ? .12 : .03) - .55 : 0), P.pos.z); hero.group.rotation.y = dashing && dashing !== 'f' ? P.face : ang;
  rideSaddle(); hero.update(dt);
  for (const h of P.hitQueue) h.t -= dt;
  for (const h of P.hitQueue.filter(h => h.t <= 0)){
    if (hero.dead) break;
    if (h.spell) cast(h.spell);
    else if (h.target){ if (enemies.includes(h.target)){ damageEnemy(h.target, h.dmg, h.pet, false, h.pierce); if (h.pet) geloTenta(h.target); } }
    else enemies.slice().forEach(e => { if (h.big) e.bigHit = true; const dx = e.x-P.pos.x, dz = e.z-P.pos.z, d = Math.hypot(dx,dz);
      if (d < h.range + e.r && (h.around || d < 1.2 + e.r || Math.cos(Math.atan2(dx,dz) - P.face) > .2)){ damageEnemy(e, h.dmg);
        { const y = ground(e.x,e.z) + Math.min(1.4, e.h*.5); hitFlash(e.x, y, e.z, h.big ? 0xffb02e : 0xffe08a, h.heavy ? 1.3 : .9); sparks(e.x, y, e.z, h.big ? 16 : 8); if (h.heavy) impact(e.x, y, e.z); if (h.launch) dome(e.x, ground(e.x,e.z), e.z, 3.4); } if (h.launch && !e.boss){ e.kx = dx/(d || 1)*17; e.kz = dz/(d || 1)*17; e.stun = .5; } } });
  }
  P.hitQueue = P.hitQueue.filter(h => h.t > 0);
  updateShots(dt); updateSkills(dt); updateFx(dt);
  { trail ||= makeTrail(0x8fd0ff); const on = (hero.atk || hero.sw) && !hero.dead && weaponStyle() !== 'magic' && weaponStyle() !== 'bow';
    if (on && hero.blade(TB, TT)){ hero.group.updateMatrixWorld(true); hero.blade(TB, TT); trail.feed(TB, TT, equipped('weapon')?.base === 'martelo' ? 0xffb04a : 0x8fd0ff); } else trail.feed(null); }
  updatePet(dt, t); atualizaPele(dt, t); updateDungeon(dt); atualizaSalao(dt, t);
  aimFrustum();

  for (const e of enemies.slice()){
    const off = !e.gone && hidden(e.x, e.z, e.r);
    if (off && Math.hypot(e.x-P.pos.x, e.z-P.pos.z) > 45 && e.aggro <= 0){ e.group.visible = false; continue; }
    if (!e.gone) e.group.visible = !off;
    // corpo não atravessa corpo
    if (!e.gone && P.y < e.h*.45){ const dx = P.pos.x-e.x, dz = P.pos.z-e.z, m = e.r + .4, d = Math.hypot(dx,dz); if (d < m && d > .001){ walk(P.pos, dx/d*(m-d), dz/d*(m-d), .45, feet()); } }
    if (e.gone){ e.gone = e.dg ? e.gone - dt : Math.max(0, (e.until - Date.now())/1000) || -1; e.hero?.update(dt);
      if (e.dg && e.gone < 997){ removeEnemy(e); enemies = enemies.filter(x => x !== e); continue; }
      if (e.anim){ if (e.dying > 0){ e.dying -= dt; walk(e, e.kx*dt, e.kz*dt, .4); e.group.position.set(e.x, ground(e.x,e.z), e.z); } e.anim.update(clockT, false, 0); }
      if (e.dg ? e.gone < 998 - (e.boss ? 3 : 2.5) : e.dying <= 0 && (e.fade = (e.fade || 0) + dt) > (e.boss ? 3 : 2.5)) e.group.visible = false;
      if (e.gone <= 0){ e.gone = 0; e.fade = 0; e.owner = ''; e.net = null; e.dying = 0; e.hit = 0; e.kx = e.kz = 0; e.group.scale.setScalar(e.base); e.hp = e.max; e.aggro = 0; e.x = e.hx; e.z = e.hz; e.group.visible = true; e.roared = e.rage = false; e.next = null; e.hero?.revive(); e.anim?.revive(); e.label.style.display = ''; }
      continue; }
    let dx = P.pos.x-e.x, dz = P.pos.z-e.z, d = Math.hypot(dx,dz);
    // longe demais: não desenha nem anima (o mundo é enorme)
    e.group.visible = d < 85;
    if (d > 85 && !e.aggro) continue;
    const hid = covered(e), dp = Math.hypot(snake.pos.x-e.x, snake.pos.z-e.z), onPet = pet.fight && petAlive() && (hid || dp < d || e.taunted);
    if (onPet){ dx = snake.pos.x-e.x; dz = snake.pos.z-e.z; d = dp; }
    if (hid && !onPet && e.type !== 'rival' && !(e.dg && run?.members.size)) e.aggro = 0;
    const mate = e.dg && run && !run.leader && run.members.size ? closerMate(e, d) : null;
    if (mate){ dx = mate.x-e.x; dz = mate.z-e.z; d = Math.hypot(dx,dz); }
    e.aggro -= dt; const leash = Math.hypot(e.x-e.hx, e.z-e.hz);
    // longe de casa ele desiste e volta até o fim, sem ficar indo e voltando na borda
    if (leash > 32 || leash > 22 && e.aggro <= 0){ e.back = true; e.aggro = 0; } else if (leash < 8) e.back = false;
    const want = !hero.dead && biomeAt(P.pos.x, P.pos.z) !== 'cidade' && (onPet || !hid && d < (10 + e.r*3)*(P.prone ? .3 : P.crouch ? .45 : 1) && leash < 22 || e.aggro > 0 && leash < 34) || !hero.dead && e.type === 'rival' || !!mate;
    // só muda de ideia depois de um instante (atrás de árvore ficava piscando)
    if (want && !e.back){ e.keep = .6; } else e.keep = e.back || hero.dead ? 0 : (e.keep || 0) - dt;
    // no salão cada bando só luta quando você entra na sala dele
    if (e.hall && e.sala !== salaDe(P.pos.z)) e.keep = 0;
    if (e.cave){ const c = cave.camaraDe(P.pos.x, P.pos.z); if (c === e.sala && (c > 0 || Math.hypot(P.pos.x - e.x, P.pos.z - e.z) < 8 || e.hp < e.maxHp)){ e.keep = .6; e.back = false; } else if (c >= 0) e.keep = 0; }
    const chase = e.keep > 0;
    let moving = false;
    const led = e.net && e.owner !== data.id && performance.now() - e.net.at < 700;
    if (led){ const k = Math.min(1, dt*10); e.x += (e.net.x - e.x)*k; e.z += (e.net.z - e.z)*k; e.face = e.net.face; moving = e.net.moving; }
    e.cd -= dt*(pet.fight && petAlive() && data.petKind === 'husky' ? 1 - B.PETS.husky.slow : 1); e.stun -= dt; e.stunCd -= dt; e.open -= dt;
    if (e.kx || e.kz){ walk(e, e.kx*dt, e.kz*dt, Math.min(1.2, e.r*.8)); const f = Math.exp(-dt*10); e.kx *= f; e.kz *= f; if (Math.abs(e.kx) + Math.abs(e.kz) < .05) e.kx = e.kz = 0; }
    for (const o of enemies){ if (o === e || o.gone) continue; const ax = e.x-o.x, az = e.z-o.z, m = (e.r+o.r)*.8, q = ax*ax + az*az; if (q < m*m && q > 1e-6){ const d = Math.sqrt(q), k = (m-d)*(e.boss ? .1 : .5)/d; e.x += ax*k; e.z += az*k; } }
    if (e.wind > 0 && e.wind <= .32 && !e.glint && !onPet && !mate && !hid && d < (e.golpe?.aoe || e.range + 2)){ e.glint = true; aviso(e, e.rig === 'gigante'); }
    else if (!(e.wind > 0)) e.glint = false;
    if (e.wind > 0){ e.wind -= dt; if (e.rig && e.wind > .3) e.face = turn(e.face, Math.atan2(dx,dz), dt*4); if (e.wind <= 0){ e.wind = 0; if (e.rig){ rigStrike(e, d, dx, dz, onPet, hid); if (!enemies.includes(e)) continue; } else if (!mate && d < e.range + .7 + e.r*.3){ if (onPet) petHurt(e.dmg*B.gapTake(petLevel().lv, e.lv), e); else if (!hid) hurtPlayer(e.dmg*B.gapTake(lvl(), e.lv), e); else float(P.pos.x, 2.2, P.pos.z, 'Escondido!', '#9fe8ff'); } if (!enemies.includes(e)) continue; } }
    else if (e.rig && e.anim.busy){}
    else if (led && !(chase && d <= e.range + .45)){}
    else if (chase && d > e.range + (e.near ? .45 : 0) && e.stun <= 0){ e.near = false; const run = (e.aggro > 0 && d > 6 ? Math.max(e.sp*1.5, 4.6) : e.sp)*((e.slowT -= dt) > 0 ? 1 - B.VOLLEY.slow : 1); stride(e, Math.atan2(dx,dz), run, dt); moving = true; e.fast = run > e.sp + .5; }
    else if (chase && e.rig){ e.near = true; if (d > .35) e.face = Math.atan2(dx,dz); if (e.cd <= 0) rigThink(e); }
    else if (chase){ e.near = true; if (d > .35) e.face = Math.atan2(dx,dz); if (e.cd <= 0){ e.cd = 1.7; e.wind = .5; e.taunted = pet.fight && petAlive() && Math.random() < (B.PETS[data.petKind]?.taunt || 0); play(e.boss ? 'roar' : e.type.startsWith('lobo') || e.type.startsWith('golem') || e.type === 'brejo' ? 'growl' : e.type === 'aranha' || e.type === 'escorp' || e.type === 'verme' ? 'snake' : 'swing2', at(e.x, e.z, e.boss ? .8 : .3), e.boss ? .9 : 1.6);
        e.hero?.act(e.type === 'esq' ? 'Unarmed_Melee_Attack_Punch_A' : '2H_Melee_Attack_Chop', .9, 1.2); float(e.x, e.h, e.z, '❗', '#ffd23e'); } }
    else { const hx = e.hx-e.x, hz = e.hz-e.z, hd = Math.hypot(hx,hz); if (hd > .8){ stride(e, Math.atan2(hx,hz), 2, dt); moving = true; } else e.hp = Math.min(e.max, e.hp + dt*e.max*.2); }
    if (e.boss && !e.rig) bossShot(e, dt, chase);
    e.walking = moving;

    e.hit = Math.max(0, e.hit - dt*6); const q = Math.sin(e.hit*Math.PI)*.16; e.group.scale.set(e.base*(1+q), e.base*(1-q), e.base*(1+q));
    e.group.position.set(e.x, ground(e.x,e.z), e.z); e.group.rotation.y = turn(e.group.rotation.y, e.face, dt*10);
    if (off) continue;
    if (d > 10 && !inView(e.x, e.z, e.h)){ e.group.visible = false; continue; }
    shade(e, d < 26 + e.h);
    // longe: anima um quadro sim, um não
    if (d > farAnim && (e.odd = !e.odd)) continue;
    if (e.ice){} else if (e.hero){ e.hero.move(moving); e.hero.update(d > farAnim ? dt*2 : dt); } else e.anim.update(t, moving, e.wind, e.fast);
    if (e.rig === 'gigante') bossTrail(e);
  }

  for (const d of drops.slice()){
    d.t += dt; d.obj.rotation.y += dt*2; d.obj.position.y = ground(d.x,d.z) + .7 + Math.sin(d.t*3)*.15;
    const dist = Math.hypot(d.x-P.pos.x, d.z-P.pos.z);
    const auto = d.what.essence;
    if (auto && !hero.dead && d.t > .4 && dist < 3){ d.x += (P.pos.x-d.x)*dt*6; d.z += (P.pos.z-d.z)*dt*6; d.obj.position.x = d.x; d.obj.position.z = d.z; }
    if (auto && !hero.dead && d.t > .4 && dist < 1) take(d);
  }
  if (area.lavas.some(l => Math.hypot(l.x-P.pos.x, l.z-P.pos.z) < l.r - .2) && P.invul <= 0 && P.y < .2){ hurtPlayer(B.REF(lvl()).hp*.08); P.invul = .5; }
  stream(1); reveal(P.pos.x, P.pos.z);
  const here = biomeAt(P.pos.x, P.pos.z); if (here !== area.id) enterBiome(here);
  if (here === 'cidade' && !hero.dead) P.hp = Math.min(P.maxHp, P.hp + dt*Math.max(8, P.maxHp*.05));

  npcActors.forEach(n => { n.group.visible = !hidden(n.x, n.z, 1) && (!n.loja || P.pos.z < -4) && (n.id !== 'salao-bau' || !!salao?.bau && !salao.bau.aberto) && (n.id !== 'salao-out' || !!salao?.on) && (n.id !== 'cave-out' || !!cave?.on); if (n.group.visible) n.hero?.update(dt); });
  passeio?.update(clockT, P.pos);
  nearUse = null; let best = 3.2;
  for (const n of npcActors){ if ((n.id === 'salao-bau' || n.id === 'cave-out') && !n.group.visible) continue; const d = Math.hypot(n.x-P.pos.x, n.z-P.pos.z) - (n.id === 'dg' ? 1.6 : 0); if (d < best && !(n.id === 'rival' && duel)){ best = d; nearUse = n; } }
  let close = 2.4;
  for (const c of chests){ const k = Math.hypot(c.x-P.pos.x, c.z-P.pos.z); if (k < 2.6 && !((data.chests?.[c.i] || 0) > Date.now())) nearUse = { id:'chest', c, use:'Abrir baú' }; }
  for (const d of drops){ if (d.what.essence) continue; const k = Math.hypot(d.x-P.pos.x, d.z-P.pos.z); if (k < close){ close = k; nearUse = { id:'drop', d, use:'Coletar' }; } }
  for (const [id, p] of social.players){ const at = p.hero.group.position; if (p.hero.dead && Math.hypot(at.x-P.pos.x, at.z-P.pos.z) < 3)
    nearUse = { id:'reviver', who:id, nome:p.name, use:data.bandages ? `Reviver ${p.name}` : 'Sem bandagem (compre no mercado)' }; }
  const u = $('b-use'); u.classList.toggle('off', !nearUse || hero.dead);
  if (nearUse) u.textContent = (nearUse.label && typeof nearUse.label === 'string' ? nearUse.label : nearUse.use) + (touch ? '' : ` (${keyName(KEYS.use)})`);
}

const DAY = [ // hora, céu, sol, luz do sol, luz do ambiente
  [0,   0x141a3d, 0x8fa8ff, .55, .75], [.2, 0x2a2a5c, 0x9aa8ff, .5, .75], [.27, 0xffb184, 0xffc08a, 1.5, 1.1],
  [.36, 0x8fd3f4, 0xfff4dd, 2.3, 1.55], [.68, 0x87ceeb, 0xfff0d0, 2.3, 1.55], [.77, 0xff9a6a, 0xff9455, 1.5, 1.05],
  [.84, 0x2a2a5c, 0x9aa8ff, .55, .75], [1, 0x141a3d, 0x8fa8ff, .55, .75] ];
const ca = new THREE.Color(), cb = new THREE.Color();
const luzCastelo = [[-8,-28],[8,-28],[-8,-40],[8,-40]].map(([x, z]) => { const l = new THREE.PointLight(0xff9a48, 46, 22, 1.5); l.position.set(x, 10.2, z); l.visible = false; scene.add(l); return l; });
// o reflexo de estúdio é uma luz que atravessa parede: some no salão escuro e no PC fraco
let apagado = false, estudio = null;
function ambienteSalao(semCeu, escuro){
  salao?.escurece(escuro);
  if (salao?.on) for (const e of enemies) if (e.hall && e.anim?.salao && e.tingido !== escuro){ e.tingido = escuro; e.anim.salao(escuro); }
  salao?.foco(salao.on && enemies.find(e => e.type === 'gigante' && !e.gone));
  GFXU.rimCor.value.set(escuro ? 0xffb830 : 0x9fc4ff); GFXU.rim.value = escuro ? 2.4 : video().gRim ? 1 : 0;
  const sem = semCeu || !!video().weak;
  if (sem === apagado) return; apagado = sem;
  if (sem){ estudio = scene.environment; scene.environment = null; } else scene.environment = estudio;
}
function updateSky(dt){
  data.time = (Date.now()/480000) % 1;   // o mesmo relógio para todos os jogadores
  const h = data.time; let i = 0; while (h > DAY[i+1][0]) i++;
  const a = DAY[i], b = DAY[i+1], k = (h - a[0])/(b[0] - a[0]);
  scene.background.copy(ca.set(a[1])).lerp(cb.set(b[1]), k);
  const deep = mode === 'play' && area?.id === 'floresta' ? THREE.MathUtils.clamp((Math.hypot(camera.position.x, camera.position.z) - 55)/45, 0, 1) : 0;
  const tint = { floresta:[0x0c1f16,.8*deep], vulcao:[0x3a1418,.65], neve:[0xdfeaf5,.45], deserto:[0xffd9a0,.35], pantano:[0x3d5446,.55] }[mode === 'play' ? area?.id : ''];
  if (tint) scene.background.lerp(cb.set(tint[0]), tint[1]);
  scene.fog.color.copy(scene.background);
  const view = video().view/100; scene.fog.near = (38 - 24*deep)*view; scene.fog.far = (95 - 30*deep)*view;
  sky.material.uniforms.drift.value = (Date.now()%600000)*.00004; sky.material.uniforms.day.value = THREE.MathUtils.clamp(scene.background.b*1.5 - .15, .08, 1);
  sky.position.copy(camera.position); sky.material.uniforms.low.value.copy(scene.background); sky.material.uniforms.high.value.copy(scene.background).multiply(cb.set(0x6f8fe0));
  sun.color.copy(ca.set(a[2])).lerp(cb.set(b[2]), k); sun.intensity = a[3] + (b[3]-a[3])*k; hemi.intensity = a[4] + (b[4]-a[4])*k;
  sun.intensity *= 1 - .45*deep; hemi.intensity *= 1 - .25*deep;
  const night = THREE.MathUtils.clamp((1.6 - sun.intensity/(1 - .45*deep))/1.1, 0, 1);
  stars.material.opacity = night; Items.daylight(1 - night); area?.glows.forEach(g => g.material.opacity = .08 + night*.9);
  const cinema = video().gSombra;
  if (cinema){ sun.color.lerp(cb.set(0xffc9a0), .25); sun.intensity *= 1.12; hemi.intensity *= .72; }
  const v = video(), escuro = !!salao?.on && !v.weak, naCave = !!cave?.on;
  if (naCave && !cave.limpa && mode === 'play' && !enemies.some(e => e.cave && !e.gone)) cavernaLimpa();
  if (salao?.on){ scene.background.set(escuro ? 0x000000 : 0x050308); scene.fog.color.set(escuro ? 0x030200 : 0x07040b); scene.fog.near = escuro ? 16 : 20; scene.fog.far = escuro ? 68 : 75;
    sun.color.set(0x8a7ad8); sun.intensity = escuro ? 0 : 1.1; hemi.color.set(escuro ? 0x5a4420 : 0xdfefff); hemi.intensity = escuro ? .16 : 1.8; stars.material.opacity = 0; sky.visible = false; }
  else { sky.visible = true; hemi.color.set(0xdfefff); }
  if (naCave){ cave.escurece(!v.weak); scene.background.set(0x000000); scene.fog.color.set(0x020203); scene.fog.near = 18; scene.fog.far = 70;
    sun.color.set(0xffffff); sun.intensity = v.weak ? 1.1 : 0; hemi.color.set(0xbfc8d8); hemi.intensity = v.weak ? 1.8 : .32; stars.material.opacity = 0; sky.visible = false; }
  // PC fraco: céu preto e uma luz chapada, sem clima de dia e noite
  if (v.weak && !salao?.on && !naCave && mode !== 'start' && mode !== 'edit'){ scene.background.set(0x000000); scene.fog.color.set(0x000000); scene.fog.near = 80*v.view/100; scene.fog.far = 96*v.view/100;
    sun.color.set(0xffffff); sun.intensity = 1.1; hemi.intensity = 2.3; sky.visible = false; stars.material.opacity = 0; }
  // salão do castelo também tem teto: nada de sol nem luz do céu, só a luz quente das tochas
  const dentro = mode === 'play' && !salao?.on && !naCave && !v.weak && noSalao(P.pos.x, P.pos.z);
  if (dentro){ sun.intensity = 0; hemi.color.set(0xffc890); hemi.groundColor.set(0x2a1408); hemi.intensity = .34; } else hemi.groundColor.set(0x6a5a3a);
  for (const l of luzCastelo) l.visible = dentro;
  ambienteSalao(escuro || dentro || naCave && !v.weak, escuro);
  const c = mode === 'play' || mode === 'edit' ? hero.group.position : showroom.position, ang = (h - .5)*2.2;
  sun.position.set(c.x + Math.sin(ang)*22, c.y + 28, c.z + 12); sun.target.position.copy(c); stars.position.set(c.x, c.y, c.z);
}

// o dragão fica transparente quando passa perto da câmera ou na frente do boneco
const fadeC = new THREE.Vector3(), fadeB = new THREE.Vector3(), fadeAB = new THREE.Vector3();
function seeThrough(dt){
  if (!snake?.fade) return;
  const h = snake.h; fadeC.copy(snake.group.position); fadeC.y += h*.45;
  let want = 1;
  if (camera.position.distanceTo(fadeC) < h*.95) want = P.riding ? .45 : .25;
  else if (!P.riding){
    fadeB.set(P.pos.x, ground(P.pos.x,P.pos.z) + (P.sup || 0) + P.y + 1.1, P.pos.z); fadeAB.subVectors(fadeB, camera.position);
    const k = THREE.MathUtils.clamp(fadeC.clone().sub(camera.position).dot(fadeAB)/fadeAB.lengthSq(), 0, 1);
    if (k < .97 && fadeAB.multiplyScalar(k).add(camera.position).distanceTo(fadeC) < h*.6) want = .28;
  }
  snake.fade(want, dt);
}
// perto do Gigante a câmera se afasta e olha para cima, para ele caber na tela
let camRei = 0;
function updateCamera(dt){
  const temRei = salao?.on && salaDe(P.pos.z) === 3 && enemies.some(e => e.type === 'gigante' && !e.gone);
  camRei += ((temRei ? 1 : 0) - camRei)*(1 - Math.pow(.15, dt));
  const portrait = camera.aspect < 1;
  if (mode === 'start'){ const side = !portrait && (innerHeight < 520 || innerWidth >= 900);
    camera.position.set(0, 2.6, portrait ? 10.5 : 6.4); camera.lookAt(0, 1.2, 0); camera.setViewOffset(innerWidth, innerHeight, side ? innerWidth*.22 : 0, portrait ? innerHeight*.3 : side ? (innerHeight < 520 ? 0 : -innerHeight*.06) : innerHeight*.18, innerWidth, innerHeight); return; }
  if (mode === 'edit'){
    const h = hero.group.position, d = portrait ? 6.2 : 4;
    camera.position.set(h.x + Math.sin(0)*d, h.y + 1.45, h.z + d); camera.lookAt(h.x, h.y + 1.08, h.z);
    camera.setViewOffset(innerWidth, innerHeight, portrait ? 0 : $('editor').offsetWidth/2, portrait ? $('editor').offsetHeight/2 : 0, innerWidth, innerHeight); return; }
  camera.clearViewOffset();
  if (mode === 'play' && cine && cineCamera(dt)) return;
  if (mode === 'egg'){ camera.position.set(0, 3.4, portrait ? 10 : 7); camera.lookAt(0,.8,0); return; }
  const dist = 6.4*zoom*video().camDist/100*(portrait ? 1.35 : 1)*(P.riding && snake?.saddle ? Math.max(1.3, snake.h*.4) : P.riding && snake?.wings ? 1.45 : 1)*(1 + camRei*.75), k = 1 - Math.pow(.00002, dt);
  if (look_at.distanceTo(P.pos) > 8) look_at.copy(P.pos);
  look_at.lerp(P.pos, k);
  const base = ground(look_at.x, look_at.z), ty = base + 1.65 + (P.sup || 0)*.95 + P.y*(P.flying ? .95 : .5) + (P.riding && snake?.saddle ? snake.h*(P.flying ? .55 : .22) : 0) - (look_at.low = (look_at.low || 0) + ((P.duck ? .7 : 0) - (look_at.low || 0))*Math.min(1, dt*5)), fx = Math.sin(yaw)*Math.cos(pitch), fz = Math.cos(yaw)*Math.cos(pitch), fy = Math.sin(pitch);
  // não deixa a câmera entrar nas casas
  let d = P.duck || P.narrow ? Math.min(dist, 4) : dist;
  for (let r = 1.5; r <= dist; r += .4){ const x = look_at.x - fx*r, z = look_at.z - fz*r;
    if (ty - base + fy*r < 9 && area.obstacles.some(o => !o.ghost && !o.nocam && o.r > .55 && Math.hypot(o.x-x, o.z-z) < o.r + .25)){ d = Math.max(2.2, r - .4); break; } }
  const cx = look_at.x - fx*d, cz = look_at.z - fz*d;
  camera.position.set(cx, Math.max(ty + fy*d + (P.flying ? d*.22 : 0), ground(cx,cz) + .8), cz);
  // não atravessa as paredes nem o teto do castelo
  const livre = camLimite(look_at.x, ty, look_at.z, camera.position.x, camera.position.y, camera.position.z);
  if (livre < 1) camera.position.set(look_at.x + (camera.position.x - look_at.x)*livre, ty + (camera.position.y - ty)*livre, look_at.z + (camera.position.z - look_at.z)*livre);
  if (salao?.on) salao.camera(camera.position, P.pos.z);
  if (cave?.on) cave.camera(camera.position, P.pos);
  camera.lookAt(look_at.x + fx*(2 + camRei*3), ty - fy*2 + .2 + camRei*2.6, look_at.z + fz*(2 + camRei*3));
  seeThrough(dt);
  trauma = Math.max(0, trauma - dt*1.7); const q = trauma*trauma, t = clockT*38;
  if (q){ camera.position.x += Math.sin(t*1.7)*q*.45; camera.position.y += Math.sin(t*2.3)*q*.4; camera.rotateZ(Math.sin(t*1.1)*q*.04); }
}

const look_at = new THREE.Vector3();
const mini = $('mini').getContext('2d');
let hudT = 0;
function updateHud(dt){
  const v = new THREE.Vector3();
  const put = (node, x, y, z) => { v.set(x, y + ground(x,z), z).project(camera); const vis = Math.hypot(x-P.pos.x, z-P.pos.z) < 45 && v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1;
    node.style.visibility = vis ? '' : 'hidden'; if (vis){ node.style.left = (v.x+1)/2*innerWidth + 'px'; node.style.top = (1-v.y)/2*innerHeight + 'px'; } };
  for (const e of enemies) if (e.flash && (e.flash -= dt) <= 0) unwhiten(e);
  for (const e of enemies){ if (e.gone) continue; put(e.label, e.x, e.h, e.z); const gap = e.lv - lvl(); e.label.style.color = gap >= 6 ? '#ff5468' : gap >= 3 ? '#ffb02e' : ''; const hw = Math.max(0, e.hp/e.max*100) + '%'; for (const b of e.label.lastChild.children) if (b.style.width !== hw) b.style.width = hw; }
  for (const n of npcActors){ put(n.label, n.lx ?? n.x, n.top || 2.8, n.lz ?? n.z);
    if (n.loja && !noSalao(P.pos.x, P.pos.z)) n.label.style.visibility = 'hidden'; }
  for (const p of social.players.values()) put(p.label, p.x, 2.8 + p.y, p.z);
  for (const [id, cd, max] of [['b-atk',P.atkCd,P.atkMax||1],['b-pot',P.potCd,POT_CD],['b-skill',pet.down > 0 ? pet.down : pet.fight ? pet.spCd || 0 : 0, pet.down > 0 ? B.PET_DOWN : B.PETS[data.petKind]?.sp?.cd || 1],['b-dodge',P.dodgeCd,.75]]){
    const u = $(id).querySelector('u'), n = cd > .95 ? String(Math.ceil(cd)) : ''; u.style.setProperty('--cd', Math.max(0, Math.min(100, cd/max*100)) + '%'); if (u.textContent !== n) u.textContent = n; }
  skillHud();
  $('b-block').classList.toggle('on', !!P.blocking); $('b-crouch').classList.toggle('on', !!P.crouch); $('b-prone').classList.toggle('on', !!P.prone);
  const marks = [{ x:0, z:0, kind:'casa' }]; for (const p of social.players.values()) marks.push({ x:p.x, z:p.z, color:data.clan?.color,
    kind:party.has(p.id) ? 'grupo' : data.clan && p.clanId === data.clan.id ? 'clan' : data.friends?.[p.id] ? 'amigo' : 'outro' });
  if (data.way){ marks.push({ x:data.way.x, z:data.way.z, kind:'alvo' }); if (Math.hypot(data.way.x - P.pos.x, data.way.z - P.pos.z) < 7){ toast(`Você chegou: ${data.way.nome}`); data.way = null; save(); } }
  drawCompass($('ruler'), { x:P.pos.x, z:P.pos.z, yaw, marks }); $('where').textContent = whereText(P.pos.x, P.pos.z);
  if ((hudT -= dt) > 0) return; hudT = .1;
  const st = petStage(), L = levelOf(data.xp);
  const m = Quests.pinned(), track = $('b-track'); track.classList.toggle('hidden', !m && !isEditing());
  track.firstElementChild.textContent = m ? m.title : 'Missão'; track.lastElementChild.textContent = m ? (Quests.isReady(m) ? '✅ Toque para receber' : `${Math.min(m.have, m.need)}/${m.need}${questSpot(m) ? ' · ' + heading(P.pos.x, P.pos.z, questSpot(m).x, questSpot(m).z).split(',')[0] : ''}`) : 'aparece aqui';
  $('s-quest').classList.toggle('hidden', !(Quests.active().some(Quests.isReady) || !Quests.active().length));
  $('s-name').textContent = data.name; $('s-lv').textContent = L.lv < 100 ? `Nv ${L.lv}` : `Nv ${L.lv} · Lenda${L.lv >= 125 ? ' ' + (Math.floor((L.lv - 100)/25) + 1) : ''}`; $('s-coins').textContent = data.coins; $('s-points').textContent = data.points;
  $('s-hp').style.width = P.hp/P.maxHp*100 + '%'; $('s-hptx').textContent = `${B.short(Math.ceil(P.hp))} / ${B.short(P.maxHp)}`;
  $('s-pet').textContent = data.petKind === 'cobra' ? `${STAGES[st].nome} (fase ${st+1}/${STAGES.length})` : PETS[data.petKind]; $('s-php').style.width = pet.hp/pet.max*100 + '%';
  $('b-run').classList.toggle('on', !!P.runOn); $('b-mount').classList.toggle('hidden', !P.riding && !canRide()); $('b-mount').querySelector('small').textContent = P.riding ? 'Sair' : 'Montar'; $('b-mount').querySelector('b').textContent = keyName(KEYS.mount);
  const rider = !!(P.riding && snake?.saddle); $('b-up').classList.toggle('hidden', !rider); $('b-down').classList.toggle('hidden', !rider); document.body.classList.toggle('riding', rider);
  $('b-skill').classList.toggle('on', pet.fight); $('b-skill').querySelector('small').textContent = pet.fight ? 'Voltar' : 'Pet'; $('s-xp').style.width = L.need ? L.cur/L.need*100 + '%' : '100%';
  $('s-bag').textContent = data.bag.length; $('s-pot').textContent = potCount(POTS[data.potSel] ? data.potSel : 'heal'); $('b-pot').querySelector('img').style.filter = $('b-pot').querySelector('.ico') ? 'none' : (POTS[data.potSel] || POTS.heal).filter;
  const timers = Object.entries(P.buff || {}).filter(x => x[1] > 0).map(([k, t]) => `${POTS[k].nome.replace('Poção de ', '')} ${Math.ceil(t)}s`).join(' · '); $('buffs').textContent = timers;
  const mins = Math.floor(data.time*1440), night = data.time < .26 || data.time > .8;
  $('clock').textContent = `${night ? '🌙' : '☀️'} ${String(mins/60|0).padStart(2,'0')}:${String(mins%60).padStart(2,'0')}`;
  drawMini(mini, mapInfo());
}

let last = performance.now(), saveT = 0;
let fpsN = 0, fpsT = 0;
function frame(now){
  const cap = video().fps; if (cap && now - last < 1000/cap - 2) return requestAnimationFrame(frame);
  fpsN++; if (now - fpsT > 500){ $('fps').textContent = Math.round(fpsN*1000/(now - fpsT)) + ' FPS'; fpsN = 0; fpsT = now; }
  const ms = now - last;
  if (data.quality === 'auto' && !data.video?.weak && mode === 'play' && !document.hidden && autoFrame(ms, video().fps)){ setQuality(); toast(`Qualidade automática: ${({ baixa:'Baixa', media:'Média', alta:'Alta' })[auto.level]}`); }
  if (mode === 'play' && !document.hidden && video().autoRes) dynRes(ms, video().fps);
  if (!renderer.shadowMap.autoUpdate && (odd = !odd)) renderer.shadowMap.needsUpdate = true;
  const dt = Math.min(.05, Math.max(0, (now-last)/1000)); last = now; clockT += dt;
  FOGO.t.value = AGUA.t.value = clockT % 600;
  area?.update(clockT, dt); updateSky(dt); dust.update(dt);
  if (!reliefOn && (reliefT += dt) > 1){ reliefT = 0; applyRelief(); }
  if (mode === 'play'){ const sdt = freeze > 0 ? dt*.08 : dt; freeze -= dt; updatePlay(sdt, clockT); updateCamera(dt); updateHud(dt); if ((saveT += dt) > 5){ saveT = 0; save(); } }
  else { updateCamera(dt);
    if (mode === 'edit'){ hero.group.rotation.y = edit.spin; hero.move(0); hero.update(dt); }
    if (mode === 'start' && hero){ hero.group.rotation.y = Math.sin(clockT*.6)*.6; hero.update(dt); }
    if (mode === 'egg') updateEgg(dt); }
  if (!window.__norender && !gpuLost) drawVisible(dt);   // os testes desligam o desenho
  panelFrame(ms, now);
  requestAnimationFrame(frame);
}

/* ---------- começo ---------- */
function preview(){ newHero(); hero.group.position.set(0,0,0); }
let egg = null;
function chooseEgg(){
  // o sorteio é feito uma vez só e fica salvo: recarregar a página não troca o bicho
  if (!data.rolled){ data.petKind = drawPet(); data.petXp = { [data.petKind]:data.xp }; data.rolled = true; save(); }
  mode = 'egg'; $('start').classList.add('hidden'); $('eggs').classList.remove('hidden'); hero.group.visible = false;
  const mk = (c, s, x) => { const e = makeEgg(c,s); e.position.set(x,0,0); showroom.add(e); return e; };
  egg = { gold:mk(0xffd23e,0xfff2b0,-1.7), blue:mk(0x6ec6ff,0xffffff,1.7), ugly:mk(0x4a4456,0x23202b,0), time:0, hatch:false };
  egg.gold.visible = egg.blue.visible = true;
  setTimeout(() => { if (mode !== 'egg') return; egg.gold.visible = false; $('egg-tx').textContent = 'Caio levou o ovo dourado…'; play('click', .5); }, 1400);
  setTimeout(() => { if (mode !== 'egg') return; egg.blue.visible = false; $('egg-tx').textContent = 'Só sobrou o ovo feio. Ele é seu.'; $('b-egg').classList.remove('hidden'); play('lose', .4); }, 2800);
}
function updateEgg(dt){
  if (!egg) return;
  if (!egg.hatch){ egg.ugly.rotation.z = Math.sin(clockT*7)*.06*(Math.sin(clockT*1.7) > 0 ? 1 : 0); return; }
  egg.time += dt; egg.ugly.rotation.z = Math.sin(egg.time*25)*.2*Math.min(1,egg.time);
  if (egg.time > 1.6 && egg.ugly.visible){ egg.ugly.visible = false; egg.baby = makePet(data.petKind, 0); egg.baby.place(0,0); egg.baby.dir = 0; showroom.add(egg.baby.group); egg.baby.group.scale.setScalar(1.6); egg.baby.show = true;
    $('egg-tx').textContent = BORN[data.petKind]; play('evolve', .8); play('snake', .6, 1.4, .3); }
  if (egg.baby) egg.baby.update(dt, clockT, { x:.7*Math.sin(.7), z:1.8*Math.cos(.7) }, 0);
  if (egg.time > 3.8){ egg.baby.dispose(); showroom.clear(); egg = null; data.egg = true; save(); beginPlay(); }
}
// guia e tutorial (ver passeio.js)
let passeio = null;
const guia = () => passeio ||= criarPasseio({ scene, ground, touch, dados:() => data, salvar:save, noJogo:() => mode === 'play',
  parar:() => { keys.clear(); resetJoy(); blockHold = false; P.vx = P.vz = 0; }, tecla:() => KEYS.use, soltar:soltarMouse, menu:() => !$('modal').classList.contains('hidden') && $('m-title').textContent === 'Configurações' });
function tutorial(){ closeModal(); data.tut2 = false; guia().comecar(data.name); }
function beginPlay(){
  mode = 'play'; $('start').classList.add('hidden'); $('eggs').classList.add('hidden'); $('hud').classList.remove('hidden');
  hero.group.visible = true; newHero(); P.maxHp = maxHp(); P.hp = P.maxHp;
  area.group.position.set(0,0,0); npcActors.forEach(n => n.group.visible = true); newSnake(); petReset(); place(0, 0); applyHud(); requestAnimationFrame(applyHud); goOnline();
  if (GIGANTE) irAoGigante(); else if (PELE_TESTE) irNaPele();
  guia(); if (!GIGANTE && !PELE_TESTE && !data.tut2 && !window.__noTutorial) setTimeout(() => mode === 'play' && tutorial(), 900);
}
$('b-egg').onclick = () => { $('b-egg').classList.add('hidden'); egg.hatch = true; play('egg', .9); };
// Android: tela cheia e trava deitado. iPhone não permite, então ensina o atalho.
$('b-wide').onclick = async () => {
  try { await document.documentElement.requestFullscreen(); await screen.orientation.lock('landscape'); }
  catch (e) { toast('Vire o celular. No iPhone: Compartilhar → Adicionar à Tela de Início.'); }
};
if (!touch || matchMedia('(display-mode:fullscreen),(display-mode:standalone)').matches) $('b-wide').classList.add('hidden');
const readForm = () => { data.name = $('in-name').value.trim() || 'Davi'; data.adult = $('in-adult').checked; };
const showStart = () => { $('start').classList.remove('hidden'); startLabels(); };
function startLabels(){ $('b-start').textContent = data.started ? 'Continuar' : 'Criar meu boneco'; $('b-look').classList.toggle('hidden', !data.started); }
function enter(){ data.started = true; save(); if (data.egg) beginPlay(); else chooseEgg(); }
$('b-start').onclick = () => { readForm(); if (data.started) return enter(); openEditor(enter); };
$('b-look').onclick = () => { readForm(); openEditor(showStart); };

let loadedMs = 0;
function devInfo(){
  let visible = 0, bytes = 0; const seen = new Set();
  scene.traverseVisible(o => { if (o.isMesh || o.isSprite) visible++; });
  scene.traverse(o => { for (const m of [].concat(o.material || [])) for (const k of ['map','normalMap']){ const t = m[k]; if (t?.image?.width && !seen.has(t.source)){ seen.add(t.source); bytes += t.image.width*t.image.height*4*1.33; } } });
  const res = performance.getEntriesByType('resource'), mb = res.reduce((n, r) => n + (r.transferSize || 0), 0)/1048576, net = social.stats();
  return { calls:renderer.info.render.calls, triangles:renderer.info.render.triangles, textures:renderer.info.memory.textures, geometries:renderer.info.memory.geometries, texMB:(bytes/1048576).toFixed(0), visible,
    monsters:enemies.length, alive:enemies.filter(e => !e.gone && e.group.visible).length, players:social.players.size + 1, near:[...social.players.values()].filter(p => Math.hypot(p.x-P.pos.x, p.z-P.pos.z) < 70).length,
    net:`${net.role} · envia ${net.up} KB/s · recebe ${net.down} KB/s`, load:`${(loadedMs/1000).toFixed(1)} s · ${mb.toFixed(1)} MB baixados`,
    quality:(data.quality === 'auto' ? 'automática → ' : '') + level() + ` · partículas ${fxCount()}` };
}
panelSetup(devInfo);
setQuality(); initHud(toast);
requestAnimationFrame(frame);
const TIPS = ['Morreu fora da cidade? Perde a mochila. Guarde no baú!', 'Deite o celular pra ver mais do mapa.', 'Os monstros dropam essência: sua cobrinha come e evolui.', 'Em ⚙️ você muda os botões de lugar e de tamanho.', 'À noite os postes acendem.'];
let tipN = 0; const tipTimer = setInterval(() => $('tip').textContent = TIPS[++tipN % TIPS.length], 2400);
const bornAt = performance.now();
$('sp-video')?.play?.().catch(() => {});   // alguns celulares só tocam pedindo
Promise.all([loadAll(p => { $('load-bar').style.width = p*100 + '%'; $('load-pc').textContent = Math.round(p*100) + '%'; $('splash').style.setProperty('--p', p); }), Items.loadItems(), loadMonsters()]).then(async () => {
  data.bag = data.bag.map(Items.fromOld).filter(Items.info); data.bank = data.bank.map(Items.fromOld).filter(Items.info);
  $('splash').classList.add('ready'); loadedMs = performance.now() - bornAt;
  await new Promise(r => setTimeout(r, Math.max(700, 3600 - (performance.now() - bornAt))));
  syncCombos(); loadWorld(); for (const [id, n] of [['b-dodge','dodge'],['b-block','block'],['b-jump','jump'],['b-crouch','crouch'],['b-prone','prone'],['b-run','boots'],['b-mount','pet'],['b-quest','quest'],['b-bag','bag'],['b-cfg','cfg'],['b-full','full']]) $(id).insertAdjacentHTML('afterbegin', svg(n)); place(0, 0); $('pot-img').src = Items.icon('potion'); $('b-pot').classList.add('has-img'); $('banner').classList.remove('on'); area.group.position.set(0,0,-36);
  preview(); clearInterval(tipTimer); $('start').classList.remove('hidden'); $('create').classList.remove('hidden');
  $('splash').classList.add('out'); setTimeout(() => $('splash').remove(), 800);
  $('in-name').value = data.name; $('in-adult').checked = data.adult;
  startLabels();
  window.__game = { quality:setQuality, level, auto, dungeons:DUNGEONS, pet, petCommand, startDungeon, get run(){ return run; }, party, renderer, scene, camera, P, data, get area(){ return area; }, get enemies(){ return enemies; }, get hero(){ return hero; }, get mode(){ return mode; }, view(y, z){ yaw = y; if (z) zoom = z; }, social, travel, walk, hurtPlayer, damageEnemy, newSnake, tutorial, editor:openEditor, use, place, get passeio(){ return passeio; }, get near(){ return nearUse; }, get snake(){ return snake; } };
}).catch(err => { console.error(err); clearInterval(tipTimer); $('load-tx').textContent = 'Não consegui carregar os modelos. Recarregue a página.'; });
