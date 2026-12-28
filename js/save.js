// Tudo que fica guardado no aparelho passa por aqui.
// ?teste no endereço abre o modo de teste, com um save separado: o progresso de verdade não muda
export const TEST = new URLSearchParams(location.search).has('teste');
const KEY = TEST ? 'ovopreto.teste.v1' : 'ovopreto.save.v1', HUDKEY = 'ovopreto.hud.v1';
const BASE = { name:'Davi', skin:'rogue_hooded', color:0, adult:true, started:false, egg:false,
  xp:0, coins:30, bar:null, petBag:[], petEquip:{}, petAttr:{}, potions:3, points:0, bag:[], bank:[], quality:'auto', sound:true, vols:null, sensX:null, sensY:null, time:0.32, kills:0, seen:'', shake:true, look:null, id:'', clan:null, equip:{}, quests:null, petKind:'cobra', joyMode:'fixo', tutorial:false, keysV:2, friends:null, dungeons:null, chests:null, blocked:null, room:'', pots:null, potSel:'heal', video:null, vol:1, invertY:false, showNames:true, showRuler:true, showChat:true, way:null, bandages:0, down:null, combos:null, slain:null, pets:null, petXp:null, hunted:null, attr:null };
let memory = {};
function read(k){ try { const v = localStorage.getItem(k); if (v) return JSON.parse(v); } catch (e) {} return memory[k] || null; }
function write(k, v){ memory[k] = JSON.parse(JSON.stringify(v));
  try { localStorage.setItem(k, JSON.stringify(v)); return localStorage.getItem(k) !== null; } catch (e) { return false; } }
// no primeiro acesso o teste começa de uma cópia do seu boneco (com outra identidade online)
if (TEST && !read(KEY)){ const real = read('ovopreto.save.v1'); if (real) write(KEY, { ...real, id:'', clan:null }); }
export const data = Object.assign({}, BASE, read(KEY) || {});
if (!data.quests) data.quests = null;
data.potions = Math.min(5, data.potions);
export const save = () => write(KEY, data);
export function wipe(){ Object.assign(data, JSON.parse(JSON.stringify(BASE))); save(); }
export const loadHud = () => read(HUDKEY) || {};
export const saveHud = all => write(HUDKEY, all);
