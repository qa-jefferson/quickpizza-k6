/**
 * Compara as configurações do ambiente com o teste de estresse.
 *
 * O resultado depende da velocidade da máquina, que muda com bateria, temperatura e outros
 * programas. Por isso as configurações se alternam a cada rodada, e um cálculo fixo mede a
 * velocidade antes e depois de cada teste. Se ela mudou, o resultado é descartado.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';

const RODADAS = Number(process.argv[2] ?? 3);
// Com a máquina livre, a medida varia até 20%. Na bateria ou com outro programa pesado, passa de 50%.
const TOLERANCIA = 0.25;
const CPU = ['--env-file', 'ambiente/mais-cpu.env'];
const LIMPEZA = ['--env-file', 'ambiente/sem-limpeza.env'];
const CONFIGURACOES = [
  { nome: 'normal', arquivos: [] },
  { nome: 'mais CPU', arquivos: CPU },
  { nome: 'sem limpeza', arquivos: LIMPEZA },
  { nome: 'as duas', arquivos: [...CPU, ...LIMPEZA] },
];

function calculo() {
  const inicio = performance.now();
  let resumo = 'quickpizza';
  for (let i = 0; i < 25_000; i++) resumo = createHash('sha256').update(resumo).digest('hex');
  return performance.now() - inicio;
}

/** Tempo, em ms, para um cálculo que é sempre o mesmo. Vale o menor de 60, que tem menos ruído. */
const velocidade = () => Math.min(...Array.from({ length: 60 }, calculo));

const mudou = (medida, referencia) => Math.abs(medida / referencia - 1) > TOLERANCIA;

function rodar({ arquivos }) {
  execFileSync('docker', ['compose', ...arquivos, 'up', '-d', '--wait'], { stdio: 'ignore' });
  // O comando é um texto fixo. No Windows, o npm só abre por um shell.
  spawnSync('npm run -s preparar', { shell: true, stdio: 'ignore' });
  const { stdout } = spawnSync(
    'docker',
    ['compose', 'run', '--rm', 'k6', 'run', '--quiet', 'testes/estresse.ts'],
    { encoding: 'utf8' },
  );
  return stdout.match(/degrau_.*|Maior degrau.*/g)?.join('\n') ?? 'O teste não terminou';
}

velocidade(); // A primeira medida só aquece o Node.
const referencia = velocidade();
console.log(`Velocidade de referência: ${referencia.toFixed(1)} ms`);

for (let rodada = 0; rodada < RODADAS; rodada++) {
  // Cada rodada começa por uma configuração diferente.
  const ordem = CONFIGURACOES.map((_, i) => CONFIGURACOES[(i + rodada) % CONFIGURACOES.length]);
  for (const configuracao of ordem) {
    const antes = velocidade();
    const resultado = rodar(configuracao);
    const depois = velocidade();
    const estavel = !mudou(antes, referencia) && !mudou(depois, referencia);
    const medida = `${antes.toFixed(1)} e ${depois.toFixed(1)} ms`;
    console.log(`\nRodada ${rodada + 1}, ${configuracao.nome} (velocidade: ${medida})`);
    console.log(estavel ? resultado : `DESCARTADO: a velocidade da máquina mudou\n${resultado}`);
  }
}
