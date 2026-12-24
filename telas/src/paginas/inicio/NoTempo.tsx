import { formatarDia } from '../../../../shared/painel/src/index.ts';
import { Dobra } from '../../componentes/Dobra';
import { Grafico } from '../../componentes/Grafico';
import { IconeGrafico } from '../../componentes/Icones';
import { porCento } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
import { inicio as I } from '../../textos/inicio';
import { tabelas as T } from '../../textos/tabelas';
import type { ContasDoInicio } from './contas';

/** "Winrate Over Time" da planilha: mapas ganhos sobre mapas jogados em cada semana; num período curto, em cada dia. */
export function NoTempo({ contas, abrirCom }: { contas: ContasDoInicio; abrirCom?: unknown }) {
  const t = useT();
  const { lingua } = useLingua();
  const { porDia, winrateNoTempo: pontos } = contas;
  const dicas = pontos.map((s) => t(porDia ? T.dicaDoDia : T.dicaDaSemana, { dia: formatarDia(s.dia), pct: porCento(s.valor, 0, lingua), w: s.w, n: s.n }));
  const ultima = dicas[dicas.length - 1];
  return (
    <Dobra titulo={t(T.noTempo)} classe="g-tempo-home" id="over-time" abrirCom={abrirCom} icone={<IconeGrafico />} {...(ultima && { resumo: ultima })}>
      {pontos.length > 1 ? (
        <Grafico
          series={[{ cor: 'acao', nome: t(I.winrate), valores: pontos.map((s) => s.valor), dicas }]}
          xs={pontos.map((s) => formatarDia(s.dia))}
          rotulo={t(T.noTempo)}
          formatarY={(v) => porCento(v, 0, lingua)}
          datas={5}
          classe="semanas"
        />
      ) : (
        <p className="sem-grafico">{t(porDia ? I.semDias : I.semSemanas)}</p>
      )}
    </Dobra>
  );
}
