import { sleep } from 'k6';
import exec from 'k6/execution';
import http from 'k6/http';
import { BASE_URL } from './api.ts';

const TENTATIVAS = 30;

/** Espera o sistema responder antes de medir: fora do ar é problema de ambiente, não de desempenho. */
export function setup(): void {
  for (let tentativa = 1; tentativa <= TENTATIVAS; tentativa++) {
    if (http.get(`${BASE_URL}/ready`).status === 200) return;
    sleep(1);
  }
  exec.test.abort(`O QuickPizza não respondeu em ${BASE_URL}. Rode antes: npm run ambiente`);
}
