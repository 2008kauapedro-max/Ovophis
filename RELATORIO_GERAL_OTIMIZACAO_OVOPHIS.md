# Ovophis: relatório geral de otimização

26/12/2026. Jogo: https://ovophis-pedrokauaps2815-1742s-projects.vercel.app

Legenda: **[CT]** concluída e testada · **[NT]** implementada, mas não testada · **[PARCIAL]** parcialmente implementada · **[NÃO]** não implementada.

Os testes rodaram num navegador de teste sem placa de vídeo e sem celular físico. Por isso este relatório mede triângulos, chamadas de desenho, memória, bytes e tamanho de arquivo, e **não traz FPS como prova de ganho**.

## 1. Resumo executivo

- Na floresta, qualidade Alta, os triângulos caíram de 835 mil para 545 mil (celular simulado).
- Os modelos 3D caíram de 13,42 MB para 9,79 MB.
- Com 14 jogadores simulados, o envio do dono da sala caiu de 529 para 80 KB/s.
- Monstros do mundo agora são os mesmos para todos na sala: vida, morte e volta em 20 minutos.
- Não existe servidor próprio. Quem segura a sala é um jogador. Isso não protege contra trapaça de verdade.

## 2. Diagnóstico inicial

- Jogo estático (HTML, CSS, JavaScript, three.js 0.160), sem etapa de montagem e sem banco de dados.
- Multiplayer direto entre aparelhos (PeerJS), em estrela, até 16 jogadores.
- Salvamento local no navegador.
- Sem níveis de detalhe: árvore distante tinha o mesmo peso da árvore ao lado.
- Cerca de 13 MB de modelos sem compactação.
- Cada jogador mandava a ficha completa (cerca de 600 bytes) 10 vezes por segundo, para todos.
- Monstros não eram compartilhados: cada aparelho tinha os seus.
- Não existe troca direta de itens entre jogadores (há compra, venda, venda em lote e baú).

## 3. Problemas encontrados

- Flechas, magias e itens no chão criavam peças novas e não as descartavam.
- Sem tratamento para quando o celular derruba os gráficos (tela preta sem aviso).
- Qualidade automática antiga só descia, e ignorava quadros de modo simples.
- A conexão não era revista ao voltar do segundo plano.
- O respawn era guardado só no aparelho de cada jogador.

Sobre memória: o vazamento grande (texturas indo de 222 para 1187) foi corrigido na etapa anterior e continua corrigido.

## 4. Correções

- **[CT]** Flechas, magias e gemas usam peças reaproveitadas; o brilho é descartado.
- **[CT]** Perda dos gráficos: aviso, recuperação automática e botão de recarregar (simulada pelo recurso de teste do navegador).
- **[CT]** Volta do segundo plano: solta teclas e joystick (simulada).
- **[NT]** Religação da conexão ao voltar do segundo plano.
- **[CT]** Qualidade automática mede o tempo de quadro e desce em degraus (teste: Alta, Média aos 16 s, Baixa aos 41 s). A escolha manual permanece.
- **[NT]** Qualidade automática subindo de volta quando sobra desempenho.

## 5. Otimizações

- **[CT]** Árvores, flores e pedras com versão simplificada à distância (LOD), sem tirar a versão detalhada de perto.
- **[CT]** Grama e sombra da vegetação limitadas por distância.
- **[CT]** Monstros e jogadores fora da câmera não são desenhados.
- **[CT]** Sombra de monstro só perto. **[NT]** Ganho isolado disso não foi medido, nem o da animação em metade dos quadros para monstros distantes.
- **[CT]** Menos partículas na Baixa e na Média (visual conferido por amostragem).
- **[CT]** Modelos compactados (meshopt), posições sem arredondamento; rotações de animação em 16 bits.
- **[CT]** Rede: ficha completa só quando muda ou a cada 2 s; parado manda menos; quem está a mais de 90 m recebe 1 atualização por segundo; canal entupido descarta posição velha.
- **[NT]** Cache de 1 dia para os arquivos em assets (depende do site publicado).
- **[CT]** Painel de desenvolvedor: Configurações > Vídeo > Painel de desenvolvedor, ou `?dev=1` no fim do link. Vem desligado.
- **[PARCIAL]** Tempo de carregamento: arquivos menores, mas todos os modelos ainda são baixados na entrada.
- **[NÃO]** Carregamento de modelos sob demanda, compressão de texturas (KTX2) e occlusion culling.

### Níveis gráficos [CT]

| Nível | Resolução | Sombras | Grama | Visão | Detalhe cheio até |
|---|---|---|---|---|---|
| Baixa | 1x | não | 25% | 80 m | 12 m |
| Média | até 1,25x | simplificada | 60% | 100 m | 24 m |
| Alta | até 2x | completa | 100% | 120 m | 48 m |
| Ultra (já existia) | até 2x | 4096 | 100% | 140 m | 70 m |

## 6. Arquivos criados

- js/perf.js: qualidade automática e painel.
- js/mobs.js: regras dos monstros compartilhados.
- vercel.json: cache dos arquivos.
- .vercelignore: não publica o relatório no site.
- Este relatório (.md e .pdf).

## 7. Arquivos modificados

- js: main, world, flora, assets, fx, net, social, items, models.
- css/style.css.
- Modelos .glb em assets/m e assets/i.

## 8. Sistemas preservados

Combate, animações, inventário, loja, venda em lote, baú, masmorras, duelo, pets, clã, conversa, controles e HUD. O salvamento usa a mesma chave e o mesmo formato. Modelos e identidade visual não mudaram: telas antes e depois comparadas em 4 cenas.

Uma mudança que você vai notar: o online passou para uma sala nova (v2). Quem estiver com a versão antiga aberta precisa recarregar para aparecer.

## 9 e 10. Antes e depois (medidos)

Celular simulado, 844x390. Triângulos em milhares; desenhos = chamadas de desenho.

| Mapa | Baixa tri antes | depois | Média antes | depois | Alta antes | depois | Alta desenhos |
|---|---|---|---|---|---|---|---|
| Cidade | 142 | 94 | 231 | 171 | 326 | 238 | 282 > 287 |
| Floresta | 309 | 195 | 457 | 271 | 835 | 545 | 446 > 418 |
| Deserto | 137 | 98 | 260 | 158 | 387 | 244 | 236 > 206 |
| Neve | 154 | 100 | 221 | 145 | 392 | 250 | 203 > 180 |
| Pântano | 182 | 117 | 328 | 217 | 581 | 398 | 406 > 360 |
| Vulcão | 144 | 103 | 263 | 178 | 383 | 260 | 321 > 284 |

No computador simulado (1920x1080) o resultado é parecido: floresta Alta de 833 para 537 mil.

| Item | Antes | Depois |
|---|---|---|
| Modelos 3D (.glb) | 13,42 MB | 9,79 MB |
| Pasta assets no disco | 16 MB | 12 MB |
| Geometria na placa, floresta Alta | 9,3 MB | 6,6 MB |
| Textura na placa, floresta Alta | 98 MB | 97,5 MB (igual) |
| Envio do dono da sala, 14 jogadores simulados | 529 KB/s | 80 KB/s |

A cidade na Média e na Alta ficou com quase o mesmo número de desenhos (um pouco maior): o ganho é em triângulos, não em desenhos.

**Esperado, não medido:** mais FPS e menos aquecimento em celular.

## 11. Testes executados

- Memória: 4 voltas nos 6 mapas, 6 masmorras, 18 trocas de visual e 15 de pet. Texturas estáveis (38, 45, 46); geometrias só sobem quando aparece conteúdo novo e depois param.
- Combate com espada, martelo, arco e cajado; andar, pular, agachar, pet, duelo, masmorra.
- Morte e volta em 20 min: sair do mapa, recarregar o jogo, fim do prazo, chefe gigante.
- Venda em lote: marcar, cancelar, confirmar, limpar.
- Dois jogadores: entrar, sair e voltar 4 vezes; memória estável.
- Monstros compartilhados (16 verificações): mesma vida nos dois, golpe do convidado, recompensa só para quem bateu, "morte" inventada pelo convidado ignorada, golpe inválido ignorado, apagar o registro local e reentrar, mesma posição, troca do dono da sala.
- Carga: 14 jogadores **simulados** (robôs, metade longe). Não são jogadores reais.
- Perda e volta dos gráficos, girar a tela, segundo plano, painel.

## 12. Testes não realizados

- Nenhum celular físico (Android ou iPhone) e nenhum Safari.
- FPS, temperatura e bateria.
- Multiplayer pela internet de verdade (o serviço PeerJS é bloqueado no ambiente de teste; usei um servidor local).
- Redes móveis que bloqueiam conexão direta.
- Sessões de horas.
- O site publicado aberto num navegador, incluindo o cache.

## 13. Computadores

Testado só em navegador Chromium simulado. Esperado funcionar em navegadores atuais com WebGL2. Firefox e Safari não testados.

## 14. Celulares

Testado com tela, toque e densidade simulados. **Isso não prova compatibilidade com aparelho real.** Precisa testar em Android e iPhone, com o painel ligado (`?dev=1`).

## 15. Situação do multiplayer

**[PARCIAL]** Funciona como "sala com um jogador no comando", não como servidor.

O que o dono da sala decide: vida dos monstros do mundo, morte, prazo de 20 minutos e quem conduz cada monstro. Ele calcula a vida máxima sozinho e confere distância, teto de dano e quantidade de golpes de cada convidado.

Limites que continuam:

- Se o dono da sala trapacear, todos acreditam nele. O relógio dele é o que vale.
- Um convidado ainda pode mentir a própria posição, nível e dano (até o teto).
- Moedas, XP, itens e inventário ficam no aparelho e podem ser editados.
- O duelo continua individual.
- Ao trocar o dono da sala, as mortes ficam, mas a vida parcial dos monstros volta ao cheio.
- Ao entrar numa sala vale o mundo dela: um monstro que você matou sozinho pode aparecer vivo.

Acrescentado no mesmo dia **[CT]** (3 jogadores num servidor local): missão aceita aparece para o grupo; grupo de 3 ligado entre todos; progresso de caça dividido; masmorra com os mesmos monstros e prêmio para os três; sala só com código. **[NT]** Progresso dividido em missão de chegar num lugar; quem abriu a masmorra sair no meio. Missão de nível do pet continua individual.
- Sem conexão, o jogo funciona como antes.

Para autoridade de verdade é preciso um servidor sempre ligado com banco de dados e login. Isso pode ter custo e não foi contratado.

## 16. Problemas existentes

- Primeira entrada ainda baixa todos os modelos.
- Textura na placa continua perto de 97 MB na Alta.
- Pedras detalhadas ainda são pesadas de perto (cerca de 960 triângulos cada).

## 17. Pendentes

- Vila elevada, voz por proximidade, servidores com spawn aleatório e PvP.
- Modelo externo do lobo (falta o arquivo).

## 18. Próximas prioridades

1. Testar num Android e num iPhone de verdade e anotar o que o painel mostra.
2. Testar o online com duas pessoas em redes diferentes.
3. Carregar modelos de monstros só quando o mapa pedir.
4. Decidir se vale um servidor com login e banco (é o que resolve a trapaça).
