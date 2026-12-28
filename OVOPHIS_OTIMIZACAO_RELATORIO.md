# Ovophis — otimização (branch `balanceamento-v3`)

## Como medi
Chromium automático **sem placa de vídeo**, comparando a versão atual (6464afe) com a nova, mesmas cenas, qualidade média, nível 50. Isso mede quantidade de desenhos e memória; **não mede FPS de celular ou PC**.

## Antes e depois
| Cena (PC 1280×720) | Desenhos antes → depois | Memória JS (MB) antes → depois |
|---|---|---|
| Vila | 263 → 263 | 91,6 → 91,8 |
| Floresta com monstros | 430 → 425 | 95,0 → 95,3 |
| Chefe | 228 → 229 | 99,5 → 99,7 |
| Vila depois de explorar | 263 → 263 | 93,5 → 93,9 |

Carregamento: cerca de 4 s nas duas. No tamanho de celular o resultado é parecido.

**Conclusão: não houve melhora mensurável de desempenho.** A versão nova pesa praticamente o mesmo que a atual.

## O que foi feito
- Cada flecha virou uma malha só (antes 3), para o leque de 5 não triplicar os desenhos.
- A força do personagem passou a ser calculada uma vez por quadro.

Mesmo assim, no auge do tiro com arco há **mais objetos na tela** que antes (cerca de 60–70 contra 26–29), por causa do leque e dos efeitos. É o ponto a observar em celular fraco.

## Memória em sessão longa
20 minutos andando e lutando (18 voltas pelos biomas): memória JS 96,7 → 98,5 MB, geometrias 141 e texturas 96 sem mudança, nenhum erro. Não apareceu vazamento.

Numa exploração que passou por chefes, as geometrias em memória subiram de 139 para cerca de 300 e não voltaram. Isso acontece igual na versão atual.

## Configurações gráficas
Qualidade (Auto, Baixa, Média, Alta, Ultra), sombras, distância de visão e limite de quadros já existiam e não foram alterados. Não testei uma a uma nesta rodada.

## Não medido
FPS médio e 1% mais baixo, tempo de quadro, memória de vídeo real, aquecimento, tráfego de rede e tempo de entrada em masmorra.
