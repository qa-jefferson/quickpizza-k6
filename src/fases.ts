import type { Scenario } from 'k6/options';
import { META_ERROS, META_PIZZA_P95, META_PIZZA_P99 } from './metas.ts';

export type Fase = {
  nome: string;
  visitasPorSegundo: number;
  segundos: number;
};

type Metrica = { values: Record<string, number> };
export type Resumo = { metrics: Record<string, Metrica | undefined> };

const INTERVALO = 3;

const tempo = (fase: Fase) => `http_req_duration{scenario:${fase.nome},name:pedir pizza}`;
const erros = (fase: Fase) => `http_req_failed{scenario:${fase.nome}}`;
const visitas = (fase: Fase) => `iterations{scenario:${fase.nome}}`;

/**
 * Uma fase depois da outra, cada uma com um ritmo fixo de chegada.
 *
 * O ritmo não depende da resposta: se o sistema fica lento, as pessoas continuam chegando. Com um
 * número fixo de usuários, a lentidão reduziria a carga e esconderia o problema.
 */
export function cenarios(fases: Fase[]): Record<string, Scenario> {
  let inicio = 0;
  const lista: Record<string, Scenario> = {};
  for (const { nome, visitasPorSegundo, segundos } of fases) {
    lista[nome] = {
      executor: 'constant-arrival-rate',
      rate: visitasPorSegundo,
      timeUnit: '1s',
      duration: `${segundos}s`,
      startTime: `${inicio}s`,
      gracefulStop: `${INTERVALO}s`,
      preAllocatedVUs: visitasPorSegundo * 2,
      maxVUs: visitasPorSegundo * 12,
    };
    inicio += segundos + INTERVALO;
  }
  return lista;
}

/** O k6 só calcula a métrica de uma fase se houver um limite para ela. Estes nunca reprovam. */
export function soMedir(fases: Fase[]): Record<string, string[]> {
  return Object.fromEntries(
    fases.flatMap((fase) => [
      [tempo(fase), ['max>=0']],
      [erros(fase), ['rate>=0']],
      [visitas(fase), ['count>=0']],
    ]),
  );
}

export function cumpreMeta(resumo: Resumo, fase: Fase): boolean {
  const duracao = resumo.metrics[tempo(fase)]?.values;
  const taxa = resumo.metrics[erros(fase)]?.values.rate ?? 1;
  return (
    duracao !== undefined &&
    duracao['p(95)']! < META_PIZZA_P95 &&
    duracao['p(99)']! < META_PIZZA_P99 &&
    taxa < META_ERROS
  );
}

/** Tabela com uma linha por fase, para comparar no terminal. */
export function tabela(resumo: Resumo, fases: Fase[]): string {
  const linhas = fases.map((fase) => {
    const duracao = resumo.metrics[tempo(fase)]?.values ?? {};
    const ms = (valor?: number) => (valor === undefined ? '-' : `${Math.round(valor)} ms`);
    const taxa = resumo.metrics[erros(fase)]?.values.rate ?? 0;
    const feitas = (resumo.metrics[visitas(fase)]?.values.count ?? 0) / fase.segundos;
    return [
      fase.nome,
      String(fase.visitasPorSegundo),
      feitas.toFixed(1),
      ms(duracao.med),
      ms(duracao['p(95)']),
      ms(duracao['p(99)']),
      `${(taxa * 100).toFixed(1)}%`,
      cumpreMeta(resumo, fase) ? 'sim' : 'NÃO',
    ];
  });
  const cabecalho = ['fase', 'pedidas/s', 'feitas/s', 'mediana', 'p95', 'p99', 'erros', 'na meta'];
  const colunas = [14, 10, 10, 10, 10, 10, 8, 8];
  return [cabecalho, ...linhas]
    .map((linha) =>
      linha
        .map((celula, i) => celula.padEnd(colunas[i]!))
        .join(' ')
        .trimEnd(),
    )
    .join('\n');
}
