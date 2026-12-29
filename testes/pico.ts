import type { Options } from 'k6/options';
import { cenarios, soMedir, tabela, type Fase, type Resumo } from '../src/fases.ts';
import { limites } from '../src/metas.ts';
import { visita } from '../src/visita.ts';

export { setup } from '../src/pronto.ts';

/** O sistema aguenta uma subida repentina e volta ao normal depois dela? */
const FASES: Fase[] = [
  { nome: 'antes', visitasPorSegundo: 10, segundos: 30 },
  { nome: 'pico', visitasPorSegundo: 120, segundos: 20 },
  { nome: 'recuperando', visitasPorSegundo: 10, segundos: 10 },
  { nome: 'depois', visitasPorSegundo: 10, segundos: 30 },
];

export const options: Options = {
  scenarios: cenarios(FASES),
  summaryTrendStats: ['med', 'p(95)', 'p(99)', 'max'],
  // No pico, o sistema pode sair da meta. Depois de 10 s, precisa ter voltado.
  thresholds: { ...soMedir(FASES), ...limites('antes'), ...limites('depois') },
};

export default visita;

export const handleSummary = (resumo: Resumo): Record<string, string> => ({
  stdout: `\n${tabela(resumo, FASES)}\n`,
});
