// O boneco é montado peça por peça: cabeça, roupa, braços, pernas, chapéu, capa, arma e escudo.
export const SKINS = ['#f7c3a0','#e8b088','#c98a62','#a5684a','#7c4a33','#573223'];
export const HAIRS = ['#2a2224','#5a3a28','#8a5a34','#ddb484','#f0d878','#c0432a','#cfd3d8','#4f74d8','#8b52d9','#3fae5c'];
const list = o => Object.entries(o).map(([id, v]) => Object.assign({ id }, v));
export const PARTS = {
  head: list({ rogue:{ nome:'Franja', src:'rogue', mesh:'Rogue_Head' }, knight:{ nome:'Curto', src:'knight', mesh:'Knight_Head' },
    barbarian:{ nome:'Barbudo', src:'barbarian', mesh:'Barbarian_Head' }, mage:{ nome:'Repartido', src:'mage', mesh:'Mage_Head' },
    hooded:{ nome:'Capuz', src:'rogue_hooded', mesh:'Rogue_Head_Hooded' } }),
  torso: list({ rogue:{ nome:'Couro', src:'rogue', mesh:'Rogue_Body' }, knight:{ nome:'Armadura', src:'knight', mesh:'Knight_Body' },
    barbarian:{ nome:'Peles', src:'barbarian', mesh:'Barbarian_Body' }, mage:{ nome:'Túnica', src:'mage', mesh:'Mage_Body' } }),
  arms: list({ rogue:{ nome:'Braçadeiras', src:'rogue', mesh:'Rogue_Arm' }, knight:{ nome:'Metal', src:'knight', mesh:'Knight_Arm' },
    barbarian:{ nome:'Braço à mostra', src:'barbarian', mesh:'Barbarian_Arm' }, mage:{ nome:'Manga longa', src:'mage', mesh:'Mage_Arm' } }),
  legs: list({ rogue:{ nome:'Botas de couro', src:'rogue', mesh:'Rogue_Leg' }, knight:{ nome:'Grevas', src:'knight', mesh:'Knight_Leg' },
    barbarian:{ nome:'Calça rústica', src:'barbarian', mesh:'Barbarian_Leg' }, mage:{ nome:'Calça leve', src:'mage', mesh:'Mage_Leg' } }),
  style: list({ none:{ nome:'Do rosto' }, curto:{ nome:'Curtinho' }, topete:{ nome:'Topete' }, moicano:{ nome:'Moicano' }, espetado:{ nome:'Espetado' }, lado:{ nome:'De lado' },
    black:{ nome:'Black power' }, cachos:{ nome:'Cacheado' }, chanel:{ nome:'Chanel' }, longo:{ nome:'Longo liso' }, ondulado:{ nome:'Longo ondulado' }, rabo:{ nome:'Rabo de cavalo' },
    marias:{ nome:'Maria-chiquinha' }, coque:{ nome:'Coque' }, coques:{ nome:'Dois coques' }, trancas:{ nome:'Tranças' }, dreads:{ nome:'Dreads' }, samurai:{ nome:'Samurai' } }),
  hat: list({ none:{ nome:'Sem nada' }, helmet:{ nome:'Elmo', src:'knight', mesh:'Knight_Helmet' }, fur:{ nome:'Gorro de pele', src:'barbarian', mesh:'Barbarian_Hat' },
    pointy:{ nome:'Chapéu pontudo', src:'mage', mesh:'Mage_Hat' }, crown:{ nome:'Coroa' }, horns:{ nome:'Chifres' }, halo:{ nome:'Auréola' }, tophat:{ nome:'Cartola' }, ears:{ nome:'Orelhas' } }),
  boots: list({ none:{ nome:'Do conjunto' }, couro:{ nome:'Couro' }, preta:{ nome:'Pretas' }, vermelha:{ nome:'Vermelhas' }, branca:{ nome:'Tênis' }, ferro:{ nome:'Ferro' }, ouro:{ nome:'Ouro' } }),
  face: list({ none:{ nome:'Sem nada' }, glasses:{ nome:'Óculos' }, shades:{ nome:'Óculos escuros' }, patch:{ nome:'Tapa-olho' }, mask:{ nome:'Máscara' }, beard:{ nome:'Barba' } }),
  back: list({ none:{ nome:'Sem nada' }, pack:{ nome:'Mochila' }, quiver:{ nome:'Aljava' }, wings:{ nome:'Asas' }, batwings:{ nome:'Asas de morcego' } }),
  shoulder: list({ none:{ nome:'Sem nada' }, ferro:{ nome:'Ferro' }, ouro:{ nome:'Ouro' }, sombra:{ nome:'Sombra' } }),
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
export const DEFAULT = { skin:0, hair:1, head:'rogue', style:'none', torso:'rogue', arms:'rogue', legs:'rogue', hat:'none', boots:'none', face:'none', back:'none', shoulder:'none', cape:'none', weapon:'sword', shield:'none', colors:{} };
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
  const any = a => a[Math.random()*a.length|0], l = copy({ skin:Math.random()*SKINS.length|0, hair:Math.random()*HAIRS.length|0 });
  for (const s in PARTS) l[s] = any(PARTS[s]).id;
  if (l.head === 'hooded') l.hat = 'none';
  const c = Math.random()*12|0; for (const s of ['head','torso','arms','legs','hat','cape']) l.colors[s] = c;
  return l;
}
