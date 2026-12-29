import type { Options } from 'k6/options';
import { sleep } from 'k6';
import { visitar } from '../src/visita.ts';

export { setup } from '../src/pronto.ts';

/**
 * O roteiro funciona? Uma pessoa, poucas visitas e nenhuma meta de tempo.
 *
 * É o único teste que pode rodar no site público.
 */
export const options: Options = {
  vus: 1,
  iterations: 5,
  thresholds: { checks: ['rate==1'] },
};

export default function (): void {
  // O site público não tem as contas de carga, só a de demonstração.
  visitar('default');
  sleep(1);
}
