import { formatarDia, type MapaJogado } from '../../../../shared/painel/src/index.ts';
import { Anel } from '../../componentes/Anel';
import { type ItemDaTira, Tira } from '../../componentes/Tira';
import { porCento } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
import { inicio as I } from '../../textos/inicio';
import type { ContasDoInicio } from '../inicio/contas';

const LETRA = { W: I.letraW, L: I.letraL, T: I.letraT } as const;
const NOME = { W: I.vitoria, L: I.derrota, T: I.empate } as const;

export function useItensDaTira(jogos: readonly MapaJogado[]): ItemDaTira[] {
  const t = useT();
  return jogos.map((j) => ({
    chave: j.linha,
    resultado: j.resultado!,
    letra: t(LETRA[j.resultado!]),
    descricao: [j.mapa, j.adversario && `vs ${j.adversario}`, formatarDia(j.dia), t(NOME[j.resultado!])].filter(Boolean).join(', '),
  }));
}

/** A resposta principal da tela: o winrate de mapas, V/E/D e os últimos 10. */
export function Heroi({ contas }: { contas: ContasDoInicio }) {
  const t = useT();
  const { lingua } = useLingua();
  const { totais, tira } = contas;
  const itens = useItensDaTira(tira);
  const rotulo = `${porCento(totais.winrate, 0, lingua)} ${t(I.winrate)}: ${t(I.ved, { w: totais.vitorias, d: totais.empates, l: totais.derrotas })}`;
  return (
    <section className="principal g-hero" aria-label={t(I.winrate)}>
      <header>
        <h2>{t(I.winrate)}</h2>
        <span>{totais.total === 1 ? t(I.umScrim) : t(I.scrims, { n: totais.total })}</span>
      </header>
      <Anel
        partes={[
          { v: totais.vitorias, cor: 'w' },
          { v: totais.empates, cor: 'd' },
          { v: totais.derrotas, cor: 'l' },
        ]}
        rotulo={rotulo}
      >
        <b>
          {porCento(totais.winrate, 0, lingua).slice(0, -1)}
          <small>%</small>
        </b>
      </Anel>
      <ul className="wdl">
        <li className="w">
          <b>{totais.vitorias}</b>
          <span>{t(I.vitorias)}</span>
        </li>
        <li className="d">
          <b>{totais.empates}</b>
          <span>{t(I.empates)}</span>
        </li>
        <li className="l">
          <b>{totais.derrotas}</b>
          <span>{t(I.derrotas)}</span>
        </li>
      </ul>
      {itens.length > 0 && (
        <div className="ult10">
          <h3>{itens.length === 1 ? t(I.ultimo) : t(I.ultimos, { n: itens.length })}</h3>
          <Tira itens={itens} />
          <p className="eixo" aria-hidden="true">
            <span>{t(I.antigo)}</span>
            <span>{t(I.recente)}</span>
          </p>
        </div>
      )}
    </section>
  );
}
