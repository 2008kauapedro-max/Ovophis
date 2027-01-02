// Tudo que fica guardado no aparelho passa por aqui.
import { migrate } from './migrate.js';
// ?teste no endereço abre o modo de teste, com um save separado: o progresso de verdade não muda
const url = new URLSearchParams(location.search);
// ?gigante: atalho de teste que já começa a partida de frente para o Gigante (usa o save de teste)
export const GIGANTE = url.has('gigante');
// ?pele: atalho de teste com a cobra pronta pra quinta cabeça, ao lado da pele
export const PELE_TESTE = url.has('pele');
export const TEST = GIGANTE || PELE_TESTE || url.has('teste');
const KEY = TEST ? 'ovopreto.teste.v1' : 'ovopreto.save.v1', HUDKEY = 'ovopreto.hud.v1';
const BASE = { v:3, name:'Davi', skin:'rogue_hooded', color:0, adult:true, started:false, egg:false,
  xp:0, coins:30, bar:null, petBag:[], petEquip:{}, petAttr:{}, potions:3, points:0, bag:[], bank:[], quality:'auto', sound:true, vols:null, sensX:null, sensY:null, time:0.32, kills:0, seen:'', shake:true, look:null, id:'', clan:null, equip:{}, quests:null, petKind:'cobra', joyMode:'fixo', tutorial:false, tour:false, tut2:false, guia:null, keysV:2, friends:null, dungeons:null, chests:null, blocked:null, room:'', pots:null, potSel:'heal', video:null, vol:1, invertY:false, showNames:true, showRuler:true, showChat:true, way:null, bandages:0, down:null, combos:null, slain:null, pets:null, petXp:null, hunted:null, attr:null };
let memory = {};
function read(k){ try { const v = localStorage.getItem(k); if (v) return JSON.parse(v); } catch (e) {} return memory[k] || null; }
function write(k, v){ memory[k] = JSON.parse(JSON.stringify(v));
  try { localStorage.setItem(k, JSON.stringify(v)); return localStorage.getItem(k) !== null; } catch (e) { return false; } }
// no primeiro acesso o teste começa de uma cópia do seu boneco (com outra identidade online)
if (TEST && !read(KEY)){ const real = read('ovopreto.save.v1'); if (real) write(KEY, { ...real, id:'', clan:null }); }
// save antigo: guarda uma cópia intacta antes de converter; se a cópia não puder ser gravada, o original fica como está
const stored = read(KEY), old = stored && stored.v !== 3;
export const backedUp = !old || (read(KEY + '.antes-v3') ? true : write(KEY + '.antes-v3', stored));
export const data = Object.assign({}, BASE, old ? migrate(stored) : stored || {});
if (!data.quests) data.quests = null;
data.potions = Math.min(5, data.potions);
export const save = () => backedUp && write(KEY, data);
if (old) save();
export function wipe(){ Object.assign(data, JSON.parse(JSON.stringify(BASE))); save(); }
export const loadHud = () => read(HUDKEY) || {};
export const saveHud = all => write(HUDKEY, all);
