import { useEffect, useState } from 'react';
import type { Papel } from '../../../shared/contrato';
import { comoErro, type ErroDaApi, textoDoErro } from '../nucleo/api';
import { useLingua, useT } from '../nucleo/lingua';
import { useEu, useSessao } from '../nucleo/sessao';
import { comum } from '../textos/comum';
import { papeis } from '../textos/papeis';
import { classes } from './classes';
import { IconeCerto, IconeOlho } from './Icones';
import { useMenuAberto } from './useMenuAberto';

const VISOES: readonly Papel[] = ['admin', 'staff', 'player'];

/** A troca de visão recomeça a página, com um botão novo no lugar do que foi tocado: o foco do teclado passa para ele. */
let trocou = false;
const marcarTroca = (sim: boolean): void => {
  trocou = sim;
};
const acabouDeTrocar = (): boolean => {
  const sim = trocou;
  trocou = false;
  return sim;
};

/**
 * Só para o administrador: ver o site como ele aparece para Staff ou para Player. Fica ao lado do claro / escuro e continua lá
 * durante a visita, colorido, porque é por ele que se volta. Uma conta Staff ou Player nunca o vê.
 */
export function VerComo() {
  const t = useT();
  const { lingua } = useLingua();
  const { pessoa, vendo } = useEu();
  const { verComo } = useSessao();
  const { aberto, setAberto, caixa, botao } = useMenuAberto();
  const [trocando, setTrocando] = useState(false);
  const [erro, setErro] = useState<ErroDaApi | null>(null);

  useEffect(() => {
    if (acabouDeTrocar()) botao.current?.focus({ preventScroll: true });
  }, [botao]);

  if (pessoa.papel !== 'admin' && !vendo) return null;

  const escolher = async (papel: Papel) => {
    if (papel === pessoa.papel) {
      setAberto(false);
      botao.current?.focus();
      return;
    }
    setTrocando(true);
    setErro(null);
    try {
      marcarTroca(true);
      await verComo(papel === 'admin' ? null : papel);
    } catch (e) {
      marcarTroca(false);
      setErro(comoErro(e));
    }
    setTrocando(false);
  };
  const atual = t(papeis[pessoa.papel]);

  return (
    <div className="vc-caixa" ref={caixa}>
      <button
        type="button"
        ref={botao}
        className={classes('tema vc', vendo && 'vc-ligado')}
        title={t(comum.verComo)}
        aria-label={t(comum.vendoComo, { papel: atual })}
        aria-expanded={aberto}
        onClick={() => {
          setErro(null);
          setAberto(!aberto);
        }}
      >
        <IconeOlho />
        {vendo && <span className="vc-nome">{atual}</span>}
      </button>
      {aberto && (
        <div className="conta-menu vc-menu" role="group" aria-label={t(comum.verComo)}>
          <p>
            <strong>{t(comum.verComo)}</strong>
          </p>
          {VISOES.map((papel) => (
            <button key={papel} type="button" aria-current={papel === pessoa.papel ? 'true' : undefined} disabled={trocando} onClick={() => void escolher(papel)}>
              {t(papeis[papel])}
              {papel === pessoa.papel && <IconeCerto />}
            </button>
          ))}
          {erro && (
            <span className="erro-do-campo" role="alert">
              {textoDoErro(erro, lingua)}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
