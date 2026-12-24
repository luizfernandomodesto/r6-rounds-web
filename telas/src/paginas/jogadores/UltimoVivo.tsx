import { Trilho } from '../../componentes/Barras';
import { classes } from '../../componentes/classes';
import { Dobra } from '../../componentes/Dobra';
import { IconePessoa } from '../../componentes/Icones';
import { numero, porCento } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
import { useVeAvisos } from '../../nucleo/sessao';
import { jogadores as T } from '../../textos/jogadores';
import type { ContasDoJogador } from './contas';

/** Abaixo disto, "rounds ganhos como último vivo" aparece em contagem, não em porcentagem. */
const MINIMO_PARA_A_PARTE = 10;

/**
 * Sem o relógio, os rounds com cinco mortes não dizem quem foi o último, e quase todos são derrotas. Enquanto houver
 * algum assim (semSaber), o cartão só mostra o que é certo: quem sobreviveu sozinho e o resultado do time.
 */
export function UltimoVivo({ contas }: { contas: ContasDoJogador }) {
  const t = useT();
  const { lingua } = useLingua();
  const veAvisos = useVeAvisos();
  const { meu, painel } = contas.ultimo;
  const completo = painel.semSaber === 0;
  const sozinho = meu.killsSozinho;
  const vezes = completo ? meu.vezes : meu.sobreviveuSozinho;
  // sem média: ou o jogador nunca ficou sozinho, ou faltam as horas
  const killsSozinho: [string, string, string?] =
    sozinho.media === null
      ? [t(T.killsSozinho), t(vezes === 0 ? T.nenhum : T.semRelogio)]
      : [t(T.killsSozinho), numero(sozinho.media, 2, lingua), t(T.nVezes, { n: sozinho.quantos })];
  const itens: [string, string, string?][] = completo
    ? [
        [t(T.vezes), String(meu.vezes)],
        [t(T.ganhosComoUltimo), meu.vezes >= MINIMO_PARA_A_PARTE ? porCento(meu.ganhos / meu.vezes, 0, lingua) : t(T.xDeY, { x: meu.ganhos, y: meu.vezes })],
        killsSozinho,
        [t(T.semKill), String(meu.semKill)],
        [t(T.sobreviveuEPerdeu), String(meu.sobreviveuEPerdeu)],
        [t(T.umContraX), String(meu.umContraX)],
      ]
    : [
        [t(T.sobreviveuSozinho), String(meu.sobreviveuSozinho)],
        [t(T.sobreviveuEPerdeu), String(meu.sobreviveuEPerdeu)],
        killsSozinho,
        [t(T.umContraX), String(meu.umContraX)],
      ];
  // os cinco lado a lado, pela mesma contagem do primeiro número
  const porJogador = painel.jogadores.map((j) => ({ nome: j.jogador, n: completo ? j.vezes : j.sobreviveuSozinho }));
  const maior = Math.max(1, ...porJogador.map((j) => j.n));
  return (
    <Dobra classe="g-ultimo" titulo={t(T.ultimoVivo)} icone={<IconePessoa />} resumo={completo ? t(T.nVezes, { n: vezes }) : `${t(T.sobreviveuSozinho)}: ${vezes}`}>
      {painel.comUmOuNenhum === 0 && meu.umContraX === 0 ? (
        <p className="sem-grafico">{t(T.semRounds)}</p>
      ) : (
        <>
          <ul className={classes('minis', completo && 'tres')}>
            {itens.map(([titulo, valor, pe]) => (
              <li key={titulo}>
                <span>{titulo}</span>
                <b>{valor}</b>
                {pe && <small>{pe}</small>}
              </li>
            ))}
          </ul>
          <h3 className="uv-titulo">{completo ? t(T.vezes) : t(T.sobreviveuSozinho)}</h3>
          <ul className="uv-barras">
            {porJogador.map((j) => (
              <li key={j.nome} className={classes(j.nome === meu.jogador && 'este')}>
                <span>{j.nome}</span>
                <Trilho valor={j.n / maior} />
                <b>{j.n}</b>
              </li>
            ))}
          </ul>
        </>
      )}
      {painel.comUmOuNenhum > 0 && (
        <p className="nota uv-time">
          {t(T.doTime, { w: painel.ganhos, n: painel.comUmOuNenhum, p: porCento(painel.ganhos / painel.comUmOuNenhum, 0, lingua) })}
        </p>
      )}
      {veAvisos && painel.semSaber > 0 && <p className="nota">{t(T.semSaber, { n: painel.semSaber })}</p>}
    </Dobra>
  );
}
