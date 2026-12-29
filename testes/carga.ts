import type { Options } from 'k6/options';
import { limites, USO_NORMAL } from '../src/metas.ts';
import { visita } from '../src/visita.ts';

export { setup } from '../src/pronto.ts';

/** No uso normal, o sistema cumpre as metas? */
export const options: Options = {
  scenarios: {
    uso_normal: {
      executor: 'ramping-arrival-rate',
      startRate: 1,
      timeUnit: '1s',
      stages: [
        { target: USO_NORMAL, duration: '30s' },
        { target: USO_NORMAL, duration: '2m' },
        { target: 1, duration: '15s' },
      ],
      preAllocatedVUs: USO_NORMAL * 2,
      maxVUs: USO_NORMAL * 12,
    },
  },
  thresholds: limites('uso_normal'),
};

export default visita;
