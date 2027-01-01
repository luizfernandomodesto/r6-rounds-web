import type { MouseEvent, PointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { formatarDia, type Round } from '../../../shared/painel/src/index.ts';
import { useT } from '../nucleo/lingua';
import { useTeamDisplayName } from '../nucleo/logos';
import { useVisao } from '../nucleo/visao';
import { inicio as I } from '../textos/inicio';
import { mapas as T } from '../textos/mapas';
import { rounds as R } from '../textos/rounds';
import { vods as V } from '../textos/vods';
import { classes } from './classes';
import { Dica, useDica } from './Dica';

/** O resultado e o número do round, contra quem e quando, e a strat (só para quem vê em outro lugar a de cada round). */
function DoRound({ round: r }: { round: Round }) {
  const t = useT();
  const nomeDe = useTeamDisplayName();
  const { stratPorRound } = useVisao();
  const resultado = t(r.resultado === 'W' ? I.vitoria : r.resultado === 'L' ? I.derrota : R.semResultado);
  return (
    <>
      <b>{r.numero === null ? resultado : t(T.resultadoDoRound, { resultado, n: r.numero })}</b>
      <span>{r.adversario ? `vs ${nomeDe(r.adversario)}` : t(I.semAdversario)}</span>
      <span>{r.dia === null ? t(V.semData) : formatarDia(r.dia)}</span>
      {stratPorRound && r.strat && r.strat !== '?' && <span>{t(T.stratDoRound, { strat: r.strat })}</span>}
    </>
  );
}

/** Um quadradinho por round, do mais antigo para o mais novo: ganho, perdido ou sem marca. O mouse (ou o dedo) num deles diz qual round é. */
export function Quadrados({ rounds }: { rounds: readonly Round[] }) {
  const t = useT();
  const { dica, abrir, fechar } = useDica();
  // o balão guarda só a posição: o round é o de agora, e ele some se a lista encurtar
  const ativo = dica ? rounds[Number(dica.texto)] : undefined;
  const w = rounds.filter((r) => r.resultado === 'W').length;
  const l = rounds.filter((r) => r.resultado === 'L').length;
  const mostrar = (e: MouseEvent<HTMLElement>) => {
    const quadrado = (e.target as HTMLElement).closest<HTMLElement>('i');
    if (!quadrado) return fechar();
    const i = [...e.currentTarget.children].indexOf(quadrado);
    if (!ativo || rounds[i] !== ativo) abrir(quadrado, String(i));
  };
  const passar = (e: PointerEvent<HTMLElement>) => {
    if (e.pointerType !== 'touch') mostrar(e);
  };
  return (
    <span className="quadrados" role="img" aria-label={t(T.porRound, { n: rounds.length, w, l })} onPointerMove={passar} onPointerLeave={fechar} onClick={mostrar}>
      {rounds.map((r) => (
        <i key={r.linha} className={classes(r.resultado === 'W' ? 'w' : r.resultado === 'L' && 'l', r === ativo && 'ativo')} />
      ))}
      {createPortal(<Dica dica={dica && ativo ? { alvo: dica.alvo, texto: <DoRound round={ativo} /> } : null} />, document.body)}
    </span>
  );
}
