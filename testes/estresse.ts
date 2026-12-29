import type { Options } from 'k6/options';
import { cenarios, cumpreMeta, soMedir, tabela, type Fase, type Resumo } from '../src/fases.ts';
import { limites, USO_NORMAL } from '../src/metas.ts';
import { visita } from '../src/visita.ts';

export { setup } from '../src/pronto.ts';

/** Até onde o sistema aguenta? A carga sobe em degraus, até passar do limite. */
const DEGRAUS: Fase[] = [20, 30, 40, 50, 60, 80, 100, 120].map((visitasPorSegundo) => ({
  nome: `degrau_${visitasPorSegundo}`,
  visitasPorSegundo,
  segundos: 20,
}));

export const options: Options = {
  scenarios: cenarios(DEGRAUS),
  summaryTrendStats: ['med', 'p(95)', 'p(99)', 'max'],
  // Só o degrau do uso normal reprova o teste. Os outros existem para achar o limite.
  thresholds: { ...soMedir(DEGRAUS), ...limites(`degrau_${USO_NORMAL}`) },
};

export default visita;

export function handleSummary(resumo: Resumo): Record<string, string> {
  const primeiroFora = DEGRAUS.findIndex((degrau) => !cumpreMeta(resumo, degrau));
  const dentro = primeiroFora === -1 ? DEGRAUS : DEGRAUS.slice(0, primeiroFora);
  const limite = dentro.at(-1)?.visitasPorSegundo ?? 0;
  const conclusao = `Maior degrau dentro da meta: ${limite} visitas por segundo`;
  return { stdout: `\n${tabela(resumo, DEGRAUS)}\n\n${conclusao}\n` };
}
