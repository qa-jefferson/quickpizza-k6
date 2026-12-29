# O que limita o QuickPizza

## Conclusão

O QuickPizza cumpre as metas até 60 a 80 visitas por segundo e sai delas em 100. O que mais pesa é uma limpeza que ele faz no banco a cada pizza e a cada avaliação criada.

- Sem a limpeza, o limite passa de 60 a 80 para 100 a 120 visitas por segundo.
- Dobrar a CPU da aplicação não aumenta o limite.

**Recomendação:** tirar a limpeza de dentro do pedido e fazer isso de tempos em tempos, em uma tarefa separada.

## O sintoma

No teste de estresse, o tempo do pedido de pizza fica estável e, de repente, dispara. Rodada 3, com a configuração normal:

| Visitas por segundo | Mediana  | p95      | p99      | Erros |
| ------------------- | -------- | -------- | -------- | ----- |
| 20                  | 76 ms    | 120 ms   | 125 ms   | 0%    |
| 60                  | 77 ms    | 121 ms   | 127 ms   | 0%    |
| 80                  | 79 ms    | 123 ms   | 130 ms   | 0%    |
| 100                 | 914 ms   | 1.867 ms | 2.234 ms | 0%    |
| 120                 | 1.762 ms | 2.838 ms | 3.238 ms | 0,8%  |

É o comportamento de uma fila: enquanto o sistema dá conta, o tempo quase não muda. Quando chega mais do que ele consegue atender, cada pedido espera pelos anteriores.

Os erros são consequência da lentidão. Para montar uma pizza, a aplicação faz chamadas HTTP a si mesma, que desistem depois de 1 segundo.

## A pista

O `pg_stat_statements`, que mede cada comando do Postgres, mostrou dois comandos no topo. Com 100 visitas por segundo, eles ficam com cerca de 80% do tempo do banco:

```sql
DELETE FROM pizzas  WHERE id NOT IN (SELECT id FROM pizzas  ORDER BY id DESC LIMIT 5000)  AND id > ...
DELETE FROM ratings WHERE id NOT IN (SELECT id FROM ratings ORDER BY id DESC LIMIT 10000) AND id > ...
```

O QuickPizza guarda só as últimas 5.000 pizzas e 10.000 avaliações. Para isso, a cada registro novo ele percorre a tabela inteira para apagar, em geral, um registro.

## O experimento

Quatro configurações, três rodadas, com a ordem alternada. O QuickPizza permite desligar a limpeza por configuração, então o código dele não mudou.

**Maior carga dentro da meta, em visitas por segundo:**

| Configuração          | Rodada 1 | Rodada 2 | Rodada 3 |
| --------------------- | -------- | -------- | -------- |
| Normal                | 60       | 80       | 80       |
| Mais CPU na aplicação | 60       | 60       | 80       |
| Sem limpeza           | 120      | 120      | 100      |
| As duas mudanças      | 120      | 120      | 120      |

O teste vai até 120, então o limite de quem chegou lá pode ser maior.

**Pedido de pizza com 100 visitas por segundo, do menor ao maior resultado das três rodadas:**

| Configuração          | p95              | Erros       |
| --------------------- | ---------------- | ----------- |
| Normal                | 1.784 a 3.481 ms | 0% a 4,0%   |
| Mais CPU na aplicação | 3.576 a 3.709 ms | 3,8% a 5,9% |
| Sem limpeza           | 123 a 133 ms     | 0%          |
| As duas mudanças      | 121 a 125 ms     | 0%          |

## Por que mais CPU na aplicação não resolve

Medi o consumo com 100 visitas por segundo, em outras duas rodadas. Cada 100% é um núcleo.

| Configuração          | CPU da aplicação    | CPU do banco        | Tempo médio de cada limpeza |
| --------------------- | ------------------- | ------------------- | --------------------------- |
| Normal                | 159% a 189% de 200% | 115% a 199% de 200% | 6 a 8 ms                    |
| Mais CPU na aplicação | 171% a 252% de 400% | 199% a 210% de 200% | 16 a 33 ms                  |

Com mais CPU, sobra processador na aplicação e o banco fica no limite o tempo todo. Além disso, a aplicação abre mais conexões com o banco quando tem mais núcleos. São mais limpezas ao mesmo tempo, disputando os mesmos 2 núcleos, e cada uma demora mais.

Sem a limpeza, o tempo total gasto no banco caiu de 39 a 55 segundos para 8 a 9 segundos na mesma carga.

## O que esta análise não prova

- **O limite exato.** Os números são de um notebook que gera a carga e roda o sistema ao mesmo tempo. Uma rodada foi diferente da outra em até um degrau.
- **Que mais CPU no banco resolve.** Com 4 núcleos no banco e a limpeza ligada, o tempo melhorou nas duas rodadas, mas só cumpriu a meta em uma.
- **O consumo exato de CPU.** As duas rodadas dessa medição não tiveram o controle de velocidade da máquina. Na segunda, até a configuração sem limpeza saiu da meta, o que não aconteceu em nenhuma das três rodadas do experimento com 100 visitas por segundo.
- **A recomendação.** Desligar a limpeza mostrou a causa, mas não é a solução: as tabelas cresceriam sem parar. A tarefa separada precisa ser implementada e medida.

## Uma medição descartada

A primeira comparação apontou que mais CPU deixava o sistema pior, e a repetição mostrou o contrário. O notebook tinha passado uma parte do teste na bateria e outra com um programa pesado aberto, e a mesma configuração chegou a dar resultados três vezes diferentes.

Por isso o `npm run comparar` alterna a ordem das configurações, mede a velocidade da máquina antes e depois de cada teste e descarta o resultado se ela mudou mais de 25%. Na comparação final, os 12 resultados foram válidos.

## Como repetir

```bash
npm run comparar
```

Leva cerca de 40 minutos, com o computador na tomada e sem outros programas pesados. Para ver uma configuração de cada vez no Grafana, suba o ambiente com um destes comandos e rode `npm run estresse`:

| Comando                           | Configuração          |
| --------------------------------- | --------------------- |
| `npm run ambiente`                | Normal                |
| `npm run ambiente:mais-cpu`       | Mais CPU na aplicação |
| `npm run ambiente:mais-cpu-banco` | Mais CPU no banco     |
| `npm run ambiente:sem-limpeza`    | Sem limpeza           |
