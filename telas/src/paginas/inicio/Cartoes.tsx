import type { ReactNode } from 'react';
import { CartaoNumero } from '../../componentes/CartaoNumero';
import { IconeAlvo, IconeAtaque, IconeDefesa, IconeTrofeu } from '../../componentes/Icones';
import { TituloExplicado } from '../../componentes/TituloExplicado';
import { useT } from '../../nucleo/lingua';
import { useVisao } from '../../nucleo/visao';
import { conversao as C } from '../../textos/conversao';
import { inicio as I } from '../../textos/inicio';
import type { ContasDoInicio } from './contas';
import { Grande } from './Grande';

/** Os números do time no filtro: mapas, primeiros duelos, ataque e defesa, cada um com a tendência no tempo. */
export function Cartoes({ contas }: { contas: ContasDoInicio }) {
  const t = useT();
  const { ve } = useVisao();
  const { totais, atk, def, duelos, noTempo, winrateNoTempo, porDia } = contas;
  const rotulo = t(porDia ? I.tendenciaPorDia : I.tendenciaPorSemana);
  const tendencia = (qual: 'atk' | 'def' | 'duelos') => noTempo.filter((s) => s[qual].n > 0).map((s) => s[qual].valor);
  const cartoes: ReactNode[] = [];
  if (ve('inicio.mapas')) {
    const { vitorias, empates, derrotas, total, winrate } = totais;
    cartoes.push(
      <CartaoNumero
        key="mapas"
        cor="mapas"
        icone={<IconeTrofeu />}
        titulo={t(I.winrateDeMapas)}
        valor={<Grande valor={winrate} />}
        tendencia={winrateNoTempo.map((s) => s.valor)}
        rotuloDaTendencia={rotulo}
        rodape={
          <>
            <span className="so-pc">{total === 1 ? t(I.umScrim) : t(I.scrims, { n: total })}</span>
            <span className="hm-ved">
              <span className="w">
                {vitorias} {t(I.letraW)}
              </span>
              <span className="d">
                {empates} {t(I.letraT)}
              </span>
              <span className="l">
                {derrotas} {t(I.letraL)}
              </span>
            </span>
          </>
        }
      />,
    );
  }
  if (ve('inicio.opens')) {
    const { w, n } = duelos;
    cartoes.push(
      <CartaoNumero
        key="duelo"
        cor="duelo"
        icone={<IconeAlvo />}
        titulo={<TituloExplicado qual="opk" />}
        valor={<Grande valor={duelos.valor} />}
        tendencia={tendencia('duelos')}
        rotuloDaTendencia={rotulo}
        rodape={
          <>
            <span className="so-pc">{t(C.deDuelos, { w, n })}</span>
            <span className="so-cel">{t(C.deDuelosCurto, { w, n })}</span>
          </>
        }
      />,
    );
  }
  if (ve('inicio.lados')) {
    cartoes.push(
      <CartaoNumero key="atk" cor="atk" icone={<IconeAtaque />} titulo={t(I.winrateAtaque)} valor={<Grande valor={atk.valor} />} tendencia={tendencia('atk')} rotuloDaTendencia={rotulo} rodape={t(I.deRounds, { w: atk.w, n: atk.n })} />,
      <CartaoNumero key="def" cor="def" icone={<IconeDefesa />} titulo={t(I.winrateDefesa)} valor={<Grande valor={def.valor} />} tendencia={tendencia('def')} rotuloDaTendencia={rotulo} rodape={t(I.deRounds, { w: def.w, n: def.n })} />,
    );
  }
  return cartoes.length > 0 ? <div className={`hm-cartoes hm-n${cartoes.length}`}>{cartoes}</div> : null;
}
