// O boneco é montado peça por peça: cabeça, roupa, braços, pernas, chapéu, capa, arma e escudo.
export const SKINS = ['#f7c3a0','#e8b088','#c98a62','#a5684a','#7c4a33','#573223'];
export const HAIRS = ['#2a2224','#5a3a28','#8a5a34','#ddb484','#f0d878','#c0432a','#cfd3d8','#4f74d8','#8b52d9','#3fae5c'];
const list = o => Object.entries(o).map(([id, v]) => Object.assign({ id }, v));
export const PARTS = {
  body: list({ m:{ nome:'Homem' }, f:{ nome:'Mulher' } }),
  head: list({ rogue:{ nome:'Sem capuz', src:'rogue', mesh:'Rogue_Head' }, knight:{ nome:'Curto', src:'knight', mesh:'Knight_Head' },
    barbarian:{ nome:'Com barba', src:'barbarian', mesh:'Barbarian_Head' }, mage:{ nome:'Repartido', src:'mage', mesh:'Mage_Head' },
    hooded:{ nome:'Capuz', src:'rogue_hooded', mesh:'Rogue_Head_Hooded' } }),
  torso: list({ camiseta:{ nome:'Camiseta' }, regata:{ nome:'Regata' }, moletom:{ nome:'Moletom com capuz' }, camponesa:{ nome:'Camponês' }, patrulheiro:{ nome:'Patrulheiro' } }),
  arms: list({ rogue:{ nome:'Padrão' } }),
  legs: list({ short:{ nome:'Short' }, bermuda:{ nome:'Bermuda' }, jeans:{ nome:'Calça jeans' }, camponesa:{ nome:'Camponês' }, patrulheiro:{ nome:'Patrulheiro' } }),
  style: list({ none:{ nome:'Padrão' }, curto:{ nome:'Raspado' }, topete:{ nome:'Topete' }, moicano:{ nome:'Moicano' }, espetado:{ nome:'Espetado' }, lado:{ nome:'De lado' },
    black:{ nome:'Black power' }, cachos:{ nome:'Cacheado' }, chanel:{ nome:'Chanel' }, longo:{ nome:'Longo liso' }, ondulado:{ nome:'Longo ondulado' }, rabo:{ nome:'Rabo de cavalo' },
    marias:{ nome:'Maria-chiquinha' }, coque:{ nome:'Coque' }, coques:{ nome:'Dois coques' }, trancas:{ nome:'Tranças' }, dreads:{ nome:'Dreads' }, samurai:{ nome:'Samurai' } }),
  hat: list({ none:{ nome:'Sem nada' }, helmet:{ nome:'Elmo', src:'knight', mesh:'Knight_Helmet' }, fur:{ nome:'Gorro de pele', src:'barbarian', mesh:'Barbarian_Hat' },
    pointy:{ nome:'Chapéu pontudo', src:'mage', mesh:'Mage_Hat' }, crown:{ nome:'Coroa' }, horns:{ nome:'Chifres' }, halo:{ nome:'Auréola' }, tophat:{ nome:'Cartola' }, ears:{ nome:'Orelhas' } }),
  boots: list({ tenis:{ nome:'Tênis' }, botinha:{ nome:'Botinha' }, coturno:{ nome:'Coturno' }, camponesa:{ nome:'Sapato de couro' }, patrulheiro:{ nome:'Bota de patrulheiro' } }),
  face: list({ none:{ nome:'Sem nada' }, glasses:{ nome:'Óculos' }, shades:{ nome:'Óculos escuros' }, patch:{ nome:'Tapa-olho' }, mask:{ nome:'Máscara' }, beard:{ nome:'Barba' } }),
  back: list({ none:{ nome:'Sem nada' }, pack:{ nome:'Mochila' }, quiver:{ nome:'Aljava' }, wings:{ nome:'Asas' }, batwings:{ nome:'Asas de morcego' } }),
  shoulder: list({ none:{ nome:'Sem nada' }, ferro:{ nome:'Ferro' }, ouro:{ nome:'Ouro' }, sombra:{ nome:'Sombra' } }),
  hood: list({ none:{ nome:'Sem capuz' }, on:{ nome:'Com capuz' } }),
  mask: list({ none:{ nome:'Sem máscara' }, on:{ nome:'Com máscara' } }),
  glasses: list({ none:{ nome:'Sem óculos' }, on:{ nome:'Com óculos' } }),
  beard: list({ none:{ nome:'Sem barba' }, on:{ nome:'Com barba' } }),
  cape: list({ none:{ nome:'Sem capa' }, knight:{ nome:'Reta', src:'knight', mesh:'Knight_Cape' }, rogue:{ nome:'Curta', src:'rogue', mesh:'Rogue_Cape' },
    barbarian:{ nome:'De pele', src:'barbarian', mesh:'Barbarian_Cape' }, mage:{ nome:'Longa', src:'mage', mesh:'Mage_Cape' } }),
  weapon: list({ sword:{ nome:'Espada', src:'knight', right:'1H_Sword', style:'sword' }, great:{ nome:'Espadão', src:'knight', right:'2H_Sword', style:'heavy' },
    axe:{ nome:'Machado', src:'barbarian', right:'1H_Axe', style:'heavy' }, knife:{ nome:'Faca', src:'rogue', right:'Knife', style:'sword' },
    twin:{ nome:'Duas facas', src:'rogue', right:'Knife', left:'Knife_Offhand', style:'sword' },
    staff:{ nome:'Cajado (feitiço)', src:'mage', right:'2H_Staff', style:'magic' }, wand:{ nome:'Varinha (feitiço)', src:'mage', right:'1H_Wand', style:'magic' } }),
  shield: list({ none:{ nome:'Sem escudo' }, round:{ nome:'Redondo', src:'knight', mesh:'Round_Shield' }, badge:{ nome:'Brasão', src:'knight', mesh:'Badge_Shield' },
    spike:{ nome:'Com espinhos', src:'knight', mesh:'Spike_Shield' }, wood:{ nome:'Madeira', src:'barbarian', mesh:'Barbarian_Round_Shield' } }),
};
export const part = (slot, id) => PARTS[slot].find(p => p.id === id) || PARTS[slot][0];
export const DEFAULT = { hood:'none', mask:'none', glasses:'none', beard:'none', body:'m', skin:0, hair:1, head:'rogue', style:'none', torso:'camiseta', arms:'rogue', legs:'jeans', hat:'none', boots:'tenis', face:'none', back:'none', shoulder:'none', cape:'none', weapon:'sword', shield:'none', colors:{} };
export const copy = l => Object.assign({}, DEFAULT, l, { colors:Object.assign({}, l?.colors) });
// quem já jogava continua parecido com o que era
export function fromOld(skin, color){
  const set = { rogue_hooded:{ head:'hooded', weapon:'knife' }, rogue:{ weapon:'twin', cape:'rogue' },
    knight:{ head:'knight', torso:'knight', arms:'knight', legs:'knight', hat:'helmet', cape:'knight', weapon:'sword', shield:'round' },
    barbarian:{ head:'barbarian', torso:'barbarian', arms:'barbarian', legs:'barbarian', hat:'fur', cape:'barbarian', weapon:'axe', shield:'wood' },
    mage:{ head:'mage', torso:'mage', arms:'mage', legs:'mage', hat:'pointy', cape:'mage', weapon:'staff' } }[skin] || {};
  return copy(Object.assign(set, { colors:color ? { torso:color, arms:color, legs:color, head:color, hat:color, cape:color } : {} }));
}
export function random(){
  const l = copy({ skin:Math.random()*4|0, hair:Math.random()*4|0, body:Math.random() < .5 ? 'm' : 'f' });
  for (const s of ['hood','mask','glasses','beard']) l[s] = Math.random() < .3 ? 'on' : 'none';
  l.weapon = PARTS.weapon[Math.random()*PARTS.weapon.length|0].id;
  for (const s of ['torso','legs','boots']) l.colors[s] = Math.random()*12|0;
  return l;
}
