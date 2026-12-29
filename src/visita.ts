import { check } from 'k6';
import exec from 'k6/execution';
import type { RefinedResponse, ResponseType } from 'k6/http';
import { avaliar, entrar, listarAvaliacoes, pedirPizza } from './api.ts';

/** O QuickPizza já vem com 100 contas para teste de carga, de user1 a user100. */
const CONTAS = 100;
const contaDaVez = () => `user${(exec.scenario.iterationInTest % CONTAS) + 1}`;

function deuCerto(
  operacao: string,
  resposta: RefinedResponse<ResponseType | undefined>,
  status: number,
): boolean {
  return check(resposta, { [`${operacao}: ${status}`]: ({ status: obtido }) => obtido === status });
}

/** Uma visita: a pessoa entra, pede uma pizza, avalia e olha as próprias avaliações. */
export function visitar(conta: string): void {
  const login = entrar(conta);
  if (!deuCerto('entrar', login, 200)) return;
  const token = login.json('token') as string;

  const pedido = pedirPizza(token);
  if (!deuCerto('pedir pizza', pedido, 200)) return;

  const pizzaId = pedido.json('pizza.id') as number;
  deuCerto('avaliar', avaliar(token, pizzaId, 5), 201);
  deuCerto('listar avaliações', listarAvaliacoes(token), 200);
}

/** Cada visita usa a próxima conta, para a carga não cair toda em cima de uma só. */
export const visita = () => visitar(contaDaVez());
