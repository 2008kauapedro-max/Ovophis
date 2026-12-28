# Ovophis — migração do save e testes (branch `balanceamento-v3`)

## Backup antes de mexer
Cópia do projeto e do repositório feita antes da primeira alteração. A versão oficial continua no commit 6464afe.

## Migração (`js/migrate.js`)
- No primeiro acesso, o save original é copiado para `ovopreto.save.v1.antes-v3` antes de qualquer gravação.
- Mantém nível e fração da barra (herói e pets), moedas, mochila, baú, itens vestidos, pets, peças e missões.
- Pontos de atributo e de pet são redistribuídos na mesma proporção dentro do novo total; os valores antigos ficam em `data.antes`.
- Essência acumulada acima do 100 antigo vira no máximo 99% de uma barra (o valor original fica em `data.antes.xp`).
- Rodar duas vezes não muda nada.

## Itens (relatório de migração)
Comparei **39.000 combinações** de item entre a versão atual e a nova: nenhuma sumiu, nenhuma mudou de nome ou de parte do corpo, nenhuma passou a exigir nível maior, nenhuma tem vida ou defesa negativa. Os números de todas mudaram. “Chave antiga” e “Presa” continuam sem bônus, como antes.

| Item | Antes (ataque / defesa / vida) | Depois |
|---|---|---|
| Espada de Ferro rara | 11 / 0 / 0 | 16 / 0 / 0 |
| Espada de Obsidiana lendária | 53 / 0 / 0 | 65 / 0 / 0 |
| Peitoral de Placas de Ferro raro | 0 / 17 / 30 | 0 / 9 / 9 |
| Peitoral de Placas de Obsidiana lendário | 0 / 86 / 150 | 0 / 52 / 39 |
| Anel Liso de Ouro épico | 0 / 0 / 28 | 0 / 0 / 10 |

## Testes feitos
**Fórmulas** — `node tools/balance.test.mjs`: 82 passaram, 0 falharam. Níveis 1, 10, 50, 99, 100, 101, 150, 200, 500, 1000 e 5000; teto de defesa; orçamento dos pets; bônus do 100 uma vez só; migração nos níveis 1, 2, 10, 50, 99 e 100; save vazio ou estragado.

**Dentro do jogo** (Chromium automático, sem placa de vídeo, sem desenhar a tela na maior parte):
- save antigo de nível 50: migrou, backup idêntico ao original;
- redistribuir pontos, colocar pontos, forjar;
- níveis 1, 50, 99, 100, 101, 500, 1000 e 5000;
- masmorra de 3 ondas nos níveis 1, 100, 500, 1000 e 5000;
- chefe: aviso aparece e o golpe à distância tira vida;
- arco, varinha, cajado e espada causando dano;
- os 10 pets causando dano;
- Fúria Ovophis funciona no 100 e fica trancada no 99;
- quadro de missões, morte do personagem;
- `?teste` em celular deitado e em pé: a lista rola até o fim.

## Erros encontrados nos testes e corrigidos
1. Relíquias passariam a pedir nível maior que hoje.
2. Tela de atributos quebrava depois de redistribuir.
3. Forja quebrava com espaço de equipamento vazio.
4. O jogo quebrava ao soltar item de monstro nível 999 ou mais.
5. A bola de magia não aparecia (**esse já existe na versão oficial**).

## Não testado
- Celular e computador de verdade; controles de toque usados por uma pessoa.
- Multiplayer (o servidor de conexão é bloqueado no meu ambiente).
- Duelo, entrega de recompensa de missão concluída e dano da lava.
- PvP (não existe no jogo).
- Se está divertido e equilibrado: só jogando.
