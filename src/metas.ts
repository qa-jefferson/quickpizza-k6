/**
 * O que é aceitável para quem usa o sistema.
 *
 * Com pouca carga, 95% dos pedidos de pizza respondem em cerca de 0,2 s. A meta dá folga para o uso
 * normal, mas fica abaixo de 1 s, o limite em que as chamadas internas do QuickPizza desistem.
 */
export const META_PIZZA_P95 = 500;
export const META_PIZZA_P99 = 1000;
export const META_OUTRAS_P95 = 300;
export const META_ERROS = 0.01;

/** Uso normal considerado nos testes, em visitas por segundo. Cada visita faz 4 requisições. */
export const USO_NORMAL = 20;

const OUTRAS = ['entrar', 'avaliar', 'listar avaliações'];

/** Metas de uma fase, no formato de limites do k6. */
export function limites(fase: string): Record<string, string[]> {
  const tempo = (nome: string) => `http_req_duration{scenario:${fase},name:${nome}}`;
  const metas: Record<string, string[]> = {
    [tempo('pedir pizza')]: [`p(95)<${META_PIZZA_P95}`, `p(99)<${META_PIZZA_P99}`],
    [`http_req_failed{scenario:${fase}}`]: [`rate<${META_ERROS}`],
    [`checks{scenario:${fase}}`]: [`rate>${1 - META_ERROS}`],
  };
  for (const nome of OUTRAS) {
    metas[tempo(nome)] = [`p(95)<${META_OUTRAS_P95}`];
  }
  return metas;
}
