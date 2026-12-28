/** O que a leitura estranhou na planilha (linha sem mapa, coluna repetida): fechado, e só na conta do dono do site (pedido do analista). */
import { useDados } from '../../nucleo/dados';
import { useLingua, useT } from '../../nucleo/lingua';
import { useEu } from '../../nucleo/sessao';
import { comum } from '../../textos/comum';
import { pessoas as T } from '../../textos/pessoas';

const ABAS = { rounds: comum.abaRounds, mapas: comum.abaMapas, eventos: comum.abaEventos } as const;

export function AvisosDaPlanilha() {
  const t = useT();
  const { lingua } = useLingua();
  const { pessoa } = useEu();
  const { estado } = useDados();
  const avisos = estado.fase === 'pronto' ? estado.dados.avisos : [];
  if (!pessoa.dono || !avisos.length) return null;
  return (
    <details className="pe-estranhos">
      <summary>{t(T.estranhos, { n: avisos.length })}</summary>
      <ul>
        {avisos.map((a, i) => (
          <li key={`${a.codigo}-${i}`}>
            {a.aba && <strong>{t(ABAS[a.aba])}: </strong>}
            {a.texto[lingua]}
            {a.linhas && a.linhas.length > 0 && <span className="nota"> {t(T.linhasDoEstranho, { linhas: a.linhas.join(', ') })}</span>}
          </li>
        ))}
      </ul>
    </details>
  );
}
