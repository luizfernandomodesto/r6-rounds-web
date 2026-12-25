import type { PainelUltimoVivo, UltimoVivoDoJogador } from '../../../../shared/painel/src/analises/index.ts';
import { Trilho } from '../../componentes/Barras';
import { type Coluna, Tabela } from '../../componentes/Tabela';
import { numero, porCento } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
import { useVeAvisos } from '../../nucleo/sessao';
import { jogadores as T } from '../../textos/jogadores';
import { type LadoDaTela, parteDe } from './contas';
import { NomeDoJogador } from './NomeDoJogador';

/** Abaixo disto, "rounds ganhos como último vivo" aparece em contagem, não em porcentagem. */
const MINIMO_PARA_A_PARTE = 10;

type Linha = UltimoVivoDoJogador & { indice: number };

/**
 * Quem ficou por último, os cinco lado a lado e o time (em "All").
 * Sem o relógio, os rounds com cinco mortes não dizem quem foi o último, e quase todos são derrotas. Enquanto houver
 * algum assim (semSaber), o quadro só mostra o que é certo: quem sobreviveu sozinho e o resultado do time.
 */
export function UltimoVivo({ painel, lado }: { painel: PainelUltimoVivo; lado: LadoDaTela }) {
  const t = useT();
  const { lingua } = useLingua();
  const veAvisos = useVeAvisos();
  const completo = painel.semSaber === 0;
  const linhas: Linha[] = painel.jogadores.map((j, indice) => ({ ...j, indice }));
  const soma = (f: (l: Linha) => number) => linhas.reduce((s, l) => s + f(l), 0);
  const vezes = (l: Linha) => (completo ? l.vezes : l.sobreviveuSozinho);
  const maior = Math.max(1, ...linhas.map(vezes));
  const ganhos = (w: number, n: number) => (n === 0 ? '-' : n >= MINIMO_PARA_A_PARTE ? porCento(w / n, 0, lingua) : t(T.xDeY, { x: w, y: n }));
  // sem média: ou o jogador nunca ficou sozinho, ou faltam as horas; quantas vezes foram, só se outra coluna já não diz
  const sozinho = (media: number | null, n: number, jaDito: number) =>
    media === null ? (
      '-'
    ) : (
      <span className="uv-media">
        {numero(media, 2, lingua)}
        {(!completo || n !== jaDito) && <small>{n === 1 ? t(T.umaVez) : t(T.nVezes, { n })}</small>}
      </span>
    );
  const comHora = soma((l) => l.killsSozinho.quantos);
  const mediaDoTime = comHora ? soma((l) => (l.killsSozinho.media ?? 0) * l.killsSozinho.quantos) / comHora : null;

  const colunas: Coluna<Linha>[] = [
    { id: 'jogador', titulo: t(T.jogador), valor: (l) => l.jogador, celula: (l) => <NomeDoJogador nome={l.jogador} indice={l.indice} lado={lado} />, pe: t(T.time) },
    {
      id: 'vezes',
      titulo: t(completo ? T.vezes : T.sobreviveuSozinho),
      valor: vezes,
      celula: (l) => (
        <span className="uv-barra">
          <Trilho valor={vezes(l) / maior} />
          <b>{vezes(l)}</b>
        </span>
      ),
      pe: soma(vezes),
      classe: 'c-uv',
    },
    ...(completo
      ? [
          {
            id: 'ganhos',
            titulo: t(T.ganhosComoUltimo),
            valor: (l: Linha) => parteDe(l.ganhos, l.vezes),
            celula: (l: Linha) => ganhos(l.ganhos, l.vezes),
            pe: ganhos(
              soma((l) => l.ganhos),
              soma((l) => l.vezes),
            ),
          },
          { id: 'semKill', titulo: t(T.semKill), valor: (l: Linha) => l.semKill, celula: (l: Linha) => l.semKill, pe: soma((l) => l.semKill) },
        ]
      : []),
    { id: 'perdeu', titulo: t(T.sobreviveuEPerdeu), valor: (l) => l.sobreviveuEPerdeu, celula: (l) => l.sobreviveuEPerdeu, pe: soma((l) => l.sobreviveuEPerdeu) },
    {
      id: 'kills',
      titulo: t(T.killsSozinho),
      valor: (l) => l.killsSozinho.media ?? -1,
      celula: (l) => sozinho(l.killsSozinho.media, l.killsSozinho.quantos, l.vezes),
      pe: sozinho(mediaDoTime, comHora, soma((l) => l.vezes)),
    },
  ];
  return (
    <section className="cartao g-ultimo">
      <div className="cab">
        <h2>{t(T.ultimoVivo)}</h2>
        {/* com todas as horas, a linha do time já diz isto */}
        {!completo && painel.comUmOuNenhum > 0 && (
          <p className="nota">{t(T.doTime, { w: painel.ganhos, n: painel.comUmOuNenhum, p: porCento(painel.ganhos / painel.comUmOuNenhum, 0, lingua) })}</p>
        )}
      </div>
      {painel.comUmOuNenhum === 0 ? (
        <p className="sem-grafico">{t(painel.rounds > 0 ? T.semUltimoVivo : T.semRounds)}</p>
      ) : (
        // as colunas mudam com `completo`: a ordem volta ao começo, para não ficar presa numa coluna que sumiu
        <Tabela key={String(completo)} colunas={colunas} linhas={linhas} chave={(l) => l.jogador} rotulo={t(T.ultimoVivo)} inicial={{ id: 'vezes', sentido: 'descending' }} />
      )}
      {veAvisos && painel.semSaber > 0 && <p className="nota uv-semsaber">{t(T.semSaber, { n: painel.semSaber })}</p>}
    </section>
  );
}
