/** O bloco do time e a coluna de cada jogador: o cabeçalho na cor de quem é, os goals abertos e, dobrados no fim, os feitos. */
import type { ReactNode } from 'react';
import type { Goal } from '../../../../shared/goals';
import { AvatarDoJogador } from '../../componentes/Avatar';
import { classes } from '../../componentes/classes';
import { IconeChevron, IconeMais } from '../../componentes/Icones';
import { LogoDa100T } from '../../componentes/Marca';
import { useT } from '../../nucleo/lingua';
import { useEmpilhar } from '../../nucleo/useEmpilhar';
import { goals as T } from '../../textos/goals';
import { Cartao, type DoQuadro } from './Cartao';
import { abertos, cartoesPorLinha, feitos } from './contas';

/** O nome, quantos já foram e a barra; "+" cria um goal já com o dono escolhido. */
function Cabecalho({ nome, imagem, classe, goals, aoCriar }: { nome: string; imagem: ReactNode; classe?: string; goals: readonly Goal[]; aoCriar: (() => void) | null }) {
  const t = useT();
  const prontos = feitos(goals).length;
  return (
    <div className={classes('gl-cab', classe)}>
      {imagem}
      <div className="gl-quem">
        <h2>{nome}</h2>
        <p>{goals.length === 0 ? t(T.nenhum) : t(T.feitosDe, { feitos: prontos, total: goals.length })}</p>
      </div>
      {aoCriar && (
        <button type="button" className="gl-mais" title={t(T.novo)} aria-label={t(T.novoPara, { nome })} onClick={aoCriar}>
          <IconeMais />
        </button>
      )}
      <span className="gl-barra" aria-hidden="true">
        <i style={{ width: `${goals.length ? (100 * prontos) / goals.length : 0}%` }} />
      </span>
    </div>
  );
}

/** Só textos: as linhas enchem a largura toda. Com imagem ou vídeo as alturas são outras, e os cartões vão empilhados. */
function Cartoes({ goals, quadro }: { goals: readonly Goal[]; quadro: DoQuadro }) {
  const pilhas = useEmpilhar<HTMLUListElement>();
  const comMidia = goals.some(({ anexo }) => anexo && anexo.tipo !== 'pdf');
  return (
    <ul ref={pilhas} className={classes(`gl-cartoes gl-em-${cartoesPorLinha(goals.length)}`, comMidia && 'gl-pilhas')}>
      {goals.map((goal) => (
        <Cartao key={goal.id} goal={goal} quadro={quadro} />
      ))}
    </ul>
  );
}

function Lista({ goals, quadro }: { goals: readonly Goal[]; quadro: DoQuadro }) {
  const t = useT();
  const porFazer = abertos(goals);
  const prontos = feitos(goals);
  return (
    <div className="gl-lista">
      {porFazer.length > 0 && <Cartoes goals={porFazer} quadro={quadro} />}
      {prontos.length > 0 && (
        <details className="gl-feitos">
          <summary>
            {t(T.feitos, { n: prontos.length })}
            <IconeChevron />
          </summary>
          <Cartoes goals={prontos} quadro={quadro} />
        </details>
      )}
    </div>
  );
}

interface DoBloco {
  goals: readonly Goal[];
  quadro: DoQuadro;
  aoCriar: (() => void) | null;
}

/** Como a coluna de um jogador, na largura toda: o cabeçalho em cima e os cartões embaixo, lado a lado. */
export function BlocoDoTime({ goals, quadro, aoCriar }: DoBloco) {
  const t = useT();
  return (
    <section className="gl-time" aria-label={t(T.quadroDoTime)}>
      <Cabecalho nome={t(T.time)} classe="principal" imagem={<LogoDa100T noBloco />} goals={goals} aoCriar={aoCriar} />
      {goals.length > 0 && <Lista goals={goals} quadro={quadro} />}
    </section>
  );
}

/** As colunas dos jogadores, lado a lado; onde não cabem todas, a seguinte entra embaixo da mais curta. */
export function Colunas({ children }: { children: ReactNode }) {
  return (
    <div className="gl-colunas gl-pilhas" ref={useEmpilhar<HTMLDivElement>()}>
      {children}
    </div>
  );
}

export function ColunaDoJogador({ nome, indice, cor, goals, quadro, aoCriar }: DoBloco & { nome: string; indice: number; cor: string }) {
  return (
    <section className="gl-coluna" aria-label={nome}>
      <Cabecalho nome={nome} classe={`principal ${cor}`} imagem={<AvatarDoJogador nome={nome} indice={indice} />} goals={goals} aoCriar={aoCriar} />
      {goals.length > 0 && <Lista goals={goals} quadro={quadro} />}
    </section>
  );
}
