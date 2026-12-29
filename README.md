# QuickPizza: testes de performance com k6

[![Testes de performance](https://github.com/qa-jefferson/quickpizza-k6/actions/workflows/testes.yml/badge.svg)](https://github.com/qa-jefferson/quickpizza-k6/actions/workflows/testes.yml)

Testes de performance do [QuickPizza](https://github.com/grafana/quickpizza), uma loja de pizzas fictícia criada pela Grafana para a prática de testes, com k6 e TypeScript.

O projeto responde a três perguntas:

- **O sistema aguenta o uso normal?** Sim. Com 20 visitas por segundo, 95% dos pedidos de pizza respondem em até 121 ms, para uma meta de 500 ms.
- **Até onde ele vai?** De 60 a 80 visitas por segundo. Em 100, ele sai da meta.
- **O que segura o sistema?** Uma limpeza que ele faz no banco a cada pizza e a cada avaliação criada. Sem ela, o limite sobe para 100 a 120. Mais CPU na aplicação não aumenta o limite.

O caminho até a causa está em [ANALISE.md](ANALISE.md).

![Painel do Grafana durante o teste de pico, com o tempo de resposta passando da meta e voltando](docs/painel.png)

_Teste de pico: a carga vai de 10 para 120 visitas por segundo, o tempo de resposta passa da meta (linha vermelha) e volta ao normal._

## Os cinco testes

| Teste       | Pergunta                                  | Carga                     | Duração |
| ----------- | ----------------------------------------- | ------------------------- | ------- |
| Fumaça      | O roteiro funciona?                       | 1 pessoa, 5 visitas       | 10 s    |
| Carga       | No uso normal, o sistema cumpre as metas? | 20 visitas/s              | 3 min   |
| Estresse    | Até onde ele aguenta?                     | 20 a 120 visitas/s        | 3 min   |
| Pico        | Ele volta ao normal depois de uma subida? | 10, depois 120, depois 10 | 2 min   |
| Resistência | Ele piora com o tempo?                    | 20 visitas/s              | 15 min  |

Em cada visita, a pessoa entra, pede uma pizza, avalia e olha as próprias avaliações. São 4 requisições.

## Metas

| Medida                   | Meta                         |
| ------------------------ | ---------------------------- |
| Pedir pizza              | p95 até 500 ms e p99 até 1 s |
| Entrar, avaliar e listar | p95 até 300 ms               |
| Requisições com erro     | menos de 1%                  |

O p95 é o tempo em que 95% das requisições respondem. A média esconderia as pessoas que esperaram mais.

As metas valem no teste de carga, no degrau de uso normal do estresse, antes e depois do pico e na resistência inteira. Se alguma falhar, o teste reprova.

## Como rodar

### Fumaça, no site público

Requisitos: [k6](https://grafana.com/docs/k6/latest/set-up/install-k6/) e Node.js 22.13 ou mais novo.

```bash
npm run fumaca
```

É o único teste que roda contra o site público. Carga de verdade, só no ambiente local.

### Todos os testes, no ambiente local

Requisito: Docker. O k6 roda em um contêiner, então não precisa ser instalado.

```bash
npm run ambiente
```

```bash
npm run carga
```

```bash
npm run ambiente:desligar
```

| Comando                                | O que faz                                                        |
| -------------------------------------- | ---------------------------------------------------------------- |
| `npm run ambiente`                     | Sobe o QuickPizza, o banco, o Prometheus e o Grafana             |
| `npm run fumaca:local`                 | Roda a fumaça no ambiente local                                  |
| `npm run carga`                        | Roda o teste de carga                                            |
| `npm run estresse`                     | Roda o teste de estresse                                         |
| `npm run pico`                         | Roda o teste de pico                                             |
| `npm run resistencia`                  | Roda o teste de resistência                                      |
| `npm run resistencia -- -e MINUTOS=60` | Roda a resistência por mais tempo                                |
| `npm run comparar`                     | Compara quatro configurações em três rodadas, em cerca de 40 min |
| `npm run ambiente:desligar`            | Desliga tudo                                                     |

O painel fica em [localhost:3000/d/quickpizza](http://localhost:3000/d/quickpizza) e mostra o teste ao vivo. O p95 dele é aproximado; o valor exato é o que o k6 mostra no fim.

## Resultados

Números de um notebook com Ryzen 7 5700U, na tomada, com 2 núcleos para a aplicação e 2 para o banco. **Eles valem só para essa máquina**, que gera a carga e roda o sistema ao mesmo tempo. O que se aproveita em outro lugar é a comparação entre as configurações.

| Teste            | p95 do pedido de pizza          | Erros | Resultado                   |
| ---------------- | ------------------------------- | ----- | --------------------------- |
| Carga            | 121 ms                          | 0%    | Dentro da meta              |
| Pico: antes      | 123 ms                          | 0%    | Dentro da meta              |
| Pico: durante    | 2.540 ms                        | 0,5%  | Fora da meta, como esperado |
| Pico: depois     | 124 ms                          | 0%    | Voltou ao normal            |
| Resistência, 1 h | 121 ms no começo, 120 ms no fim | 0%    | Não piorou com o tempo      |

O pico rodou três vezes e o sistema voltou à meta em todas. A tabela mostra a última.

## Arquitetura

```
src/
  api.ts       uma função por operação do QuickPizza
  visita.ts    o que uma pessoa faz em uma visita
  metas.ts     o que é aceitável
  fases.ts     divide um teste em fases e compara uma com a outra
  pronto.ts    espera o sistema responder antes de medir
testes/        fumaça, carga, estresse, pico e resistência
ambiente/      dados iniciais, Prometheus, Grafana e as configurações comparadas
comparar.mjs   compara as configurações e descarta medidas instáveis
```

## Decisões técnicas

| Decisão                                             | Motivo                                                                                |
| --------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Carga em visitas por segundo, não em usuários fixos | Com usuários fixos, um sistema lento recebe menos carga, e o teste esconde o problema |
| Metas por operação                                  | Pedir pizza é bem mais lento que o resto; uma média de tudo esconderia isso           |
| Metas em um arquivo só                              | Todos os testes cobram a mesma coisa                                                  |
| No estresse, só o uso normal pode reprovar          | Os outros degraus existem para passar do limite                                       |
| Banco com os mesmos dados antes de cada teste       | O tamanho das tabelas muda o tempo de resposta                                        |
| Limite de CPU e memória nos contêineres             | O resultado depende menos da máquina, e sobra processador para gerar a carga          |
| Espera pelo sistema antes de medir                  | Ambiente fora do ar não é problema de desempenho                                      |
| `comparar` descarta medidas instáveis               | A primeira comparação foi perdida porque a velocidade da máquina mudou no meio        |

## Integração contínua

O GitHub Actions roda a cada push e pull request: tipos, lint, fumaça no ambiente local e uma conferência de que o k6 aceita os outros testes.

As metas de tempo não rodam lá. As máquinas do GitHub são compartilhadas e variam muito, então o teste reprovaria sem o sistema ter mudado.
