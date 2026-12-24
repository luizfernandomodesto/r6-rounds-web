/** O período da coluna Date: os prontos dos filtros das outras telas e as datas escolhidas à mão. */
import { useState } from 'react';
import { Datas } from '../../componentes/Datas';
import { PERIODOS } from '../../componentes/periodos';
import { useT } from '../../nucleo/lingua';
import { filtros as F } from '../../textos/filtros';
import { chaveDoPeriodo, type PeriodoDaColuna, periodoMarcado, SEM_PERIODO } from './vods';

interface Props {
  /** O que está marcado na coluna: um período, ou meses e dias (aí nenhum período está ligado). */
  marcadas: readonly string[];
  aoMudar: (chaves: readonly string[]) => void;
  /** No computador, escolher um período pronto fecha o balão. */
  aoFechar?: () => void;
}

export function EscolhaDoPeriodo({ marcadas, aoMudar, aoFechar }: Props) {
  const t = useT();
  const [querDatas, setQuerDatas] = useState(false);
  const p = periodoMarcado(marcadas) ?? SEM_PERIODO;
  const comDatas = !p.periodo && (p.inicio !== '' || p.fim !== '' || (querDatas && marcadas.length === 0));
  const ligado = comDatas ? 'datas' : p.periodo || (marcadas.length ? null : '');
  const guardar = (novo: PeriodoDaColuna) => {
    const chave = chaveDoPeriodo(novo);
    aoMudar(chave ? [chave] : []);
  };
  return (
    <div className="col-periodo">
      <div role="group" aria-label={t(F.periodo)}>
        {PERIODOS.map(({ valor, nome }) => (
          <button
            key={valor}
            type="button"
            aria-pressed={ligado === valor}
            onClick={() => {
              if (valor === 'datas') {
                setQuerDatas(true);
                if (!comDatas) guardar(SEM_PERIODO);
                return;
              }
              setQuerDatas(false);
              guardar({ ...SEM_PERIODO, periodo: valor });
              aoFechar?.();
            }}
          >
            {t(nome)}
          </button>
        ))}
      </div>
      {comDatas && (
        <Datas
          inicio={p.inicio}
          fim={p.fim}
          aoMudar={(parte) => {
            // apagar a única data escolhida deixa os campos no lugar
            setQuerDatas(true);
            guardar({ ...p, ...parte });
          }}
        />
      )}
    </div>
  );
}
