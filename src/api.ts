import http, { type RefinedResponse, type ResponseType } from 'k6/http';

type Resposta = RefinedResponse<ResponseType | undefined>;

export const BASE_URL = __ENV.BASE_URL || 'http://localhost:3333';

/** A tag `name` agrupa as métricas por operação, e não por endereço. */
function parametros(operacao: string, token?: string) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `token ${token}`;
  return { headers, tags: { name: operacao } };
}

export function entrar(username: string): Resposta {
  const corpo = JSON.stringify({ username, password: 'quickpizza' });
  return http.post(`${BASE_URL}/api/users/token/login`, corpo, parametros('entrar'));
}

export function pedirPizza(token: string): Resposta {
  const corpo = JSON.stringify({ maxCaloriesPerSlice: 1000, maxNumberOfToppings: 5 });
  return http.post(`${BASE_URL}/api/pizza`, corpo, parametros('pedir pizza', token));
}

export function avaliar(token: string, pizzaId: number, estrelas: number): Resposta {
  const corpo = JSON.stringify({ pizza_id: pizzaId, stars: estrelas });
  return http.post(`${BASE_URL}/api/ratings`, corpo, parametros('avaliar', token));
}

export function listarAvaliacoes(token: string): Resposta {
  return http.get(`${BASE_URL}/api/ratings`, parametros('listar avaliações', token));
}
