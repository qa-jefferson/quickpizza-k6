import type { Options } from 'k6/options';
import { cenarios, soMedir, tabela, type Fase, type Resumo } from '../src/fases.ts';
import { limites, USO_NORMAL } from '../src/metas.ts';
import { visita } from '../src/visita.ts';

export { setup } from '../src/pronto.ts';

/** O sistema piora com o tempo? Compara o começo com o fim, sempre no uso normal. */
const MINUTOS = Number(__ENV.MINUTOS || 15);
const COMPARAR = 120;

const FASES: Fase[] = [
  { nome: 'comeco', visitasPorSegundo: USO_NORMAL, segundos: COMPARAR },
  { nome: 'meio', visitasPorSegundo: USO_NORMAL, segundos: MINUTOS * 60 - 2 * COMPARAR },
  { nome: 'fim', visitasPorSegundo: USO_NORMAL, segundos: COMPARAR },
];

export const options: Options = {
  scenarios: cenarios(FASES),
  summaryTrendStats: ['med', 'p(95)', 'p(99)', 'max'],
  thresholds: { ...soMedir(FASES), ...limites('comeco'), ...limites('meio'), ...limites('fim') },
};

export default visita;

export const handleSummary = (resumo: Resumo): Record<string, string> => ({
  stdout: `\n${tabela(resumo, FASES)}\n`,
});
