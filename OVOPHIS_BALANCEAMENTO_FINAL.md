# Ovophis — balanceamento v3 (branch `balanceamento-v3`)

A versão oficial (ovophis.vercel.app, commit 6464afe) **não foi alterada**.

## Onde ficam as regras
Todas as fórmulas novas estão em `js/balance.js`. As tabelas abaixo são geradas por ele (`node tools/tables.mjs`).

## O que muda para quem joga
- **Nível sem limite** (antes parava no 100). Depois do 100 ataque, vida e defesa sobem um pouco a cada nível.
- **Nível 100 (uma vez só):** +10% de força, habilidade *Fúria Ovophis* (precisa colocar na barra), título “Lenda” e aura. A cada 25 níveis o número da Lenda sobe.
- **Pet no 100:** aura dourada. Sem bônus extra de força.
- **Pet:** o botão chama e recolhe; golpes e habilidade saem sozinhos. Cada espécie tem papel (dano, área, defesa, suporte) e, com o preparo completo (peças e pontos), vale de 18% a 35% do seu dano por segundo; sem preparo, menos. Habilidade em área divide o dano entre os alvos.
- **Armas:** golpe e dano por segundo aparecem separados. Arma rápida ou lenta não muda o DPS.
- **Arco:** leque de 5 flechas (um monstro só leva uma), atravessa até 4 e deixa o alvo lento por 1,2 s. Coeficiente do arco: 1,20.
- **Magia:** estoura em área.
- **Defesa:** defesa, bônus corpo a corpo (25%), bloqueio e poção somam numa regra só, com teto de 70%.
- **Chefes:** atacam quem fica longe, marcando o chão 1 s antes (recarga de 4 s).
- **Monstros:** o nível depende do **lugar** (mais longe = mais forte), não de quem olha. Personagem alto verá monstros fracos perto da vila e ganhará pouca essência neles. A masmorra acompanha o seu nível.
- **Atributos:** 1 ponto por nível até o 100 (99 pontos), teto 50 (Sorte 30). Primeira redistribuição grátis; depois 100 × nível (máx. 10.000) em moedas.
- **Forja:** +1 a +10, custa moedas e materiais de monstro, nunca falha nem destrói. Relíquia pode subir de material até o do seu nível.
- **Itens:** todos os números foram recalculados. Armaduras dão **menos** defesa e vida que antes; armas dão um pouco mais de ataque. Materiais novos: Mithril, Rúnico, Dracônico e Primordial.
- **Essência:** missões, masmorras, duelo e monstros agora dão uma fatia proporcional à barra do seu nível.
- **PvP:** não existe combate entre jogadores no jogo. O módulo `pvpStats` está pronto e testado só em fórmula; **provisório e não ligado**.

## Simulações (não são teste dentro do jogo)
Modelo 2D simplificado (`tools/sim.mjs`), com jogador automático. Servem para comparar armas e pets, não para afirmar que está equilibrado.

### Personagem de referência (espada, itens raros do nível)

| Nível | Ataque | Golpe médio | DPS | Vida | Defesa | Redução | XP do nível |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 26 | 32 | 62 | 113 | 9 | 14% | 111 |
| 10 | 51 | 61 | 122 | 201 | 27 | 21% | 750 |
| 50 | 166 | 199 | 406 | 617 | 96 | 24% | 10,5 mil |
| 99 | 320 | 384 | 815 | 1185 | 169 | 24% | 37,6 mil |
| 100 | 380 | 456 | 965 | 1354 | 225 | 29% | 37,8 mil |
| 101 | 384 | 460 | 974 | 1366 | 227 | 29% | 37,8 mil |
| 150 | 501 | 601 | 1272 | 1774 | 295 | 29% | 37,8 mil |
| 200 | 577 | 692 | 1464 | 2038 | 340 | 29% | 37,8 mil |
| 500 | 847 | 1017 | 2151 | 2979 | 498 | 29% | 37,8 mil |
| 1000 | 1158 | 1390 | 2939 | 4061 | 680 | 29% | 37,8 mil |
| 5000 | 3105 | 3726 | 7880 | 10,8 mil | 1819 | 29% | 37,8 mil |

### Monstros (vida / dano por golpe / defesa)

| Nível | Comum | Elite | Chefe |
| --- | --- | --- | --- |
| 1 | 162 / 8 / 0 | 562 / 9 / 6 | 3496 / 9 / 14 |
| 10 | 316 / 15 / 0 | 1096 / 18 / 11 | 6813 / 17 / 25 |
| 50 | 1091 / 51 / 0 | 3781 / 59 / 33 | 23,5 mil / 55 / 75 |
| 99 | 2261 / 100 / 0 | 7833 / 116 / 60 | 48,7 mil / 108 / 136 |
| 100 | 2281 / 101 / 0 | 7903 / 118 / 61 | 49,1 mil / 110 / 138 |
| 101 | 2302 / 102 / 0 | 7975 / 119 / 61 | 49,6 mil / 111 / 139 |
| 150 | 3005 / 133 / 0 | 10,4 mil / 155 / 80 | 64,7 mil / 144 / 181 |
| 200 | 3460 / 152 / 0 | 12 mil / 178 / 91 | 74,5 mil / 165 / 208 |
| 500 | 5083 / 223 / 0 | 17,6 mil / 260 / 134 | 109 mil / 241 / 305 |
| 1000 | 6947 / 304 / 0 | 24,1 mil / 354 / 183 | 150 mil / 329 / 416 |
| 5000 | 18,6 mil / 810 / 0 | 64,5 mil / 945 / 490 | 401 mil / 878 / 1114 |

### Pets no nível 100 (preparo completo), contra o DPS do dono

| Pet | Papel | Parte do DPS | Golpe | Especial | Vida |
| --- | --- | --- | --- | --- | --- |
| lobo | Ofensivo | 34% | 246 | 526 / 10s | 738 |
| leao | Ofensivo | 34% | 365 | 842 / 12s | 861 |
| aguia | Ofensivo | 32% | 232 | 702 / 10s | 677 |
| dragao | Ofensivo em área | 35% | 404 | 1053 / 10s | 923 |
| cobra | Equilibrado | 30% | 246 | — | 800 |
| raposa | Equilibrado | 28% | 295 | — | 800 |
| touro | Defensivo | 22% | 284 | 421 / 12s | 1354 |
| husky | Defensivo | 22% | 251 | — | 1231 |
| cervo | Suporte | 18% | 253 | — | 861 |
| cavalo | Suporte | 18% | 237 | — | 984 |

### Simulação: taxa de vitória / segundos (200 lutas, nível 50)

| Arma | 1 chefe | 2 elites | 6 comuns | 1 comum | 10 comuns |
| --- | --- | --- | --- | --- | --- |
| espada | 100% / 75s | 100% / 18s | 100% / 6s | 100% / 4s | 100% / 7s |
| pesada | 100% / 78s | 100% / 17s | 100% / 6s | 100% / 4s | 100% / 7s |
| martelo | 100% / 88s | 100% / 15s | 100% / 5s | 100% / 5s | 100% / 6s |
| arco | 100% / 82s | 100% / 13s | 90% / 8s | 100% / 3s | 49% / 9s |
| cajado | 100% / 101s | 100% / 18s | 100% / 7s | 100% / 4s | 99% / 8s |
| varinha | 100% / 84s | 100% / 16s | 100% / 9s | 100% / 3s | 65% / 11s |

### Simulação: chefe e 6 comuns por nível (espada / arco / cajado)

| Nível | Chefe | 6 comuns |
| --- | --- | --- |
| 1 | 100% / 100% / 100% | 100% / 100% / 100% |
| 10 | 100% / 100% / 100% | 100% / 100% / 100% |
| 50 | 100% / 100% / 100% | 100% / 88% / 100% |
| 99 | 100% / 100% / 100% | 100% / 94% / 100% |
| 100 | 100% / 100% / 100% | 100% / 100% / 100% |
| 101 | 100% / 100% / 100% | 100% / 100% / 100% |
| 150 | 100% / 100% / 100% | 100% / 100% / 100% |
| 200 | 100% / 100% / 100% | 100% / 100% / 100% |
| 500 | 100% / 100% / 100% | 100% / 100% / 100% |
| 1000 | 100% / 100% / 100% | 100% / 100% / 100% |
| 5000 | 100% / 100% / 100% | 100% / 100% / 100% |

### Simulação: cada pet com espada, nível 50 (tempo em segundos)

| Pet | 1 chefe | 2 elites | 6 comuns | 1 comum | 10 comuns |
| --- | --- | --- | --- | --- | --- |
| sem pet | 100% / 75s | 100% / 18s | 100% / 6s | 100% / 4s | 100% / 7s |
| lobo | 100% / 55s | 100% / 14s | 100% / 6s | 100% / 3s | 100% / 6s |
| leao | 100% / 55s | 100% / 14s | 100% / 6s | 100% / 3s | 100% / 6s |
| aguia | 100% / 55s | 100% / 14s | 100% / 6s | 100% / 3s | 100% / 6s |
| dragao | 100% / 54s | 100% / 13s | 100% / 5s | 100% / 3s | 100% / 5s |
| cobra | 100% / 57s | 100% / 15s | 100% / 6s | 100% / 3s | 100% / 6s |
| raposa | 100% / 58s | 100% / 14s | 100% / 6s | 100% / 3s | 100% / 6s |
| touro | 100% / 61s | 100% / 15s | 100% / 6s | 100% / 3s | 100% / 6s |
| husky | 100% / 61s | 100% / 15s | 100% / 6s | 100% / 3s | 100% / 7s |
| cervo | 100% / 63s | 100% / 16s | 100% / 6s | 100% / 3s | 100% / 7s |
| cavalo | 100% / 63s | 100% / 15s | 100% / 6s | 100% / 3s | 100% / 7s |

## Pontos fracos conhecidos
- Arco ainda é a arma mais fraca contra 10 monstros juntos: 49% de vitória na simulação (antes do ajuste, 20%). Varinha: 65%.
- Arco precisou de coeficiente 1,20 (DPS num alvo só maior que o da espada); o tempo contra chefe na simulação é 82 s, contra 75 s da espada.
- Chefe tem 100% de vitória em todas as armas na simulação: pode estar fácil. Só jogando dá para saber.
- Cajado é o mais lento contra chefe (101 s).
