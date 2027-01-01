/** O nome de um time da lista: o que o site mostra, com o lápis para trocar e, quando foi trocado, o da planilha embaixo. */
import { type FormEvent, type KeyboardEvent, useEffect, useId, useRef, useState } from 'react';
import { chaveDoTime, MAXIMO_DO_NOME_DO_TIME, type TimeNaLista } from '../../../../../shared/times';
import { IconeAlerta, IconeCerto, IconeFechar, IconeLapis } from '../../../componentes/Icones';
import { LogoDoTime } from '../../../componentes/LogoDoTime';
import { useT } from '../../../nucleo/lingua';
import { useLogos, useTeamDisplayName } from '../../../nucleo/logos';
import { logos as T } from '../../../textos/logos';

interface Props {
  time: TimeNaLista;
  /** A planilha passou a ter outro time com o nome dado a este. */
  repetido: boolean;
  ocupado: boolean;
  /** null = voltar ao da planilha. Devolve o motivo, se não deu. */
  aoMudar: (time: TimeNaLista, nome: string | null) => Promise<string | null>;
}

export function NomeDoTime({ time, repetido, ocupado, aoMudar }: Props) {
  const t = useT();
  const id = useId();
  const nome = useTeamDisplayName()(time.nome);
  const trocado = useLogos().nomes.has(time.chave);
  /** O que está sendo escrito; null = ninguém está editando. */
  const [escrito, setEscrito] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const lapis = useRef<HTMLButtonElement>(null);
  const campo = useRef<HTMLInputElement>(null);
  /** O nome de quando o lápis foi tocado: salvar sem mexer não desfaz o que outra pessoa trocou enquanto isso. */
  const inicial = useRef('');
  /** Os botões ficam desligados enquanto salva e perdem o foco: ele volta ao campo ou, sem edição, ao lápis. */
  const devolverFoco = useRef(false);
  const editando = escrito !== null;

  useEffect(() => {
    if (editando) campo.current?.select();
  }, [editando]);
  useEffect(() => {
    if (ocupado || salvando || !devolverFoco.current) return;
    devolverFoco.current = false;
    // quem já foi para outro lugar da tela não é puxado de volta
    if (document.activeElement !== document.body) return;
    (editando ? campo : lapis).current?.focus({ preventScroll: true });
  }, [ocupado, salvando, editando]);

  const fechar = () => {
    devolverFoco.current = true;
    setEscrito(null);
    setErro(null);
  };
  const mudar = async (para: string | null) => {
    setSalvando(true);
    setErro(null);
    const motivo = await aoMudar(time, para);
    devolverFoco.current = true;
    setSalvando(false);
    if (motivo === null) fechar();
    else setErro(motivo);
  };
  const salvar = (e: FormEvent) => {
    e.preventDefault();
    if (escrito === null || ocupado) return;
    const novo = escrito.trim();
    if (novo === nome || novo === inicial.current) return fechar();
    if (chaveDoTime(novo) === '' || novo.length > MAXIMO_DO_NOME_DO_TIME) return setErro(t(T.nomeErrado, { n: MAXIMO_DO_NOME_DO_TIME }));
    void mudar(novo);
  };
  const aoTeclar = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || salvando) return;
    e.preventDefault();
    fechar();
  };

  return (
    <div className="lg-topo">
      <div className="lg-nome">
        <LogoDoTime time={time.nome} />
        {editando ? (
          <form className="lg-editar" onSubmit={salvar} onKeyDown={aoTeclar}>
            <span className="entrada">
              <input
                ref={campo}
                autoFocus
                autoComplete="off"
                maxLength={MAXIMO_DO_NOME_DO_TIME}
                aria-label={t(T.nomeExibido, { nome: time.nome })}
                aria-invalid={erro ? true : undefined}
                aria-describedby={erro ? id : undefined}
                value={escrito}
                readOnly={salvando}
                onChange={(e) => {
                  setEscrito(e.target.value);
                  setErro(null);
                }}
              />
              <button type="submit" disabled={ocupado} aria-label={t(T.salvarNome)} title={t(T.salvarNome)}>
                <IconeCerto />
              </button>
              <button type="button" disabled={salvando} aria-label={t(T.cancelar)} title={t(T.cancelar)} onClick={fechar}>
                <IconeFechar />
              </button>
            </span>
          </form>
        ) : (
          <>
            <strong>{nome}</strong>
            <button type="button" ref={lapis} className="lg-lapis" disabled={ocupado} aria-label={t(T.mudarNome, { nome })} title={t(T.mudarNome, { nome })} onClick={() => {
                inicial.current = nome;
                setEscrito(nome);
              }}>
              <IconeLapis />
            </button>
          </>
        )}
      </div>
      {trocado && (
        <p className="lg-original">
          <span>{t(T.naPlanilha, { nome: time.nome })}</span>
          <button type="button" className="link" disabled={ocupado} aria-label={t(T.restaurarDe, { nome: time.nome })} onClick={() => void mudar(null)}>
            {t(T.restaurar)}
          </button>
        </p>
      )}
      {trocado && repetido && (
        <p className="lg-recado">
          <IconeAlerta />
          <span>{t(T.nomeRepetido)}</span>
        </p>
      )}
      {erro && (
        <p className="lg-recado erro" id={id} role="alert">
          <IconeAlerta />
          <span>{erro}</span>
        </p>
      )}
    </div>
  );
}
