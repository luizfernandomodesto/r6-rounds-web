import { type ReactNode, useEffect, useRef, useState } from 'react';
import { useIconeDoTime } from '../nucleo/aba';
import { CAMINHOS, type Destino, semBarraNoFim } from '../nucleo/destinos';
import { soComuns } from '../nucleo/filtros';
import { useT } from '../nucleo/lingua';
import { Link, useEndereco } from '../nucleo/rota';
import { useEu, useSessao } from '../nucleo/sessao';
import { useVisao } from '../nucleo/visao';
import { comum } from '../textos/comum';
import { Avatar } from './Avatar';
import { classes } from './classes';
import { IconeInicio, IconeJogadores, IconeMapas, IconeRounds, IconeSair, IconeStrats, IconeVods } from './Icones';
import { Marca } from './Marca';
import { Idioma } from './Idioma';
import { Tema } from './Tema';

const ICONES = { inicio: IconeInicio, vods: IconeVods, mapas: IconeMapas, strats: IconeStrats, jogadores: IconeJogadores, rounds: IconeRounds } as const;

/** O menu da conta: pessoas (só administrador), dados da conta e sair. Fecha ao tocar fora, com Esc e ao trocar de tela. */
function Conta() {
  const t = useT();
  const { caminho } = useEndereco();
  const { pessoa, admin } = useEu();
  const { sair } = useSessao();
  const [aberto, setAberto] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);
  const botao = useRef<HTMLButtonElement>(null);
  const ehAdmin = pessoa.papel === 'admin';
  const esperando = admin?.esperando ?? 0;
  const primeiroNome = pessoa.nome.trim().split(/\s+/)[0] || pessoa.login;

  // trocou de tela: o menu fecha
  const [onde, setOnde] = useState(caminho);
  if (onde !== caminho) {
    setOnde(caminho);
    setAberto(false);
  }
  useEffect(() => {
    if (!aberto) return;
    const aoTocar = (e: PointerEvent) => {
      if (e.target instanceof Node && !caixa.current?.contains(e.target)) setAberto(false);
    };
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setAberto(false);
      botao.current?.focus();
    };
    document.addEventListener('pointerdown', aoTocar);
    document.addEventListener('keydown', aoTeclar);
    return () => {
      document.removeEventListener('pointerdown', aoTocar);
      document.removeEventListener('keydown', aoTeclar);
    };
  }, [aberto]);

  return (
    <div className="conta-caixa" ref={caixa}>
      <button type="button" ref={botao} className="conta" aria-expanded={aberto} aria-label={t(comum.contaDe, { nome: pessoa.nome })} onClick={() => setAberto((a) => !a)}>
        <Avatar nome={pessoa.nome} />
        <span className="conta-nome">{primeiroNome}</span>
        {ehAdmin && esperando > 0 && <span className="conta-ponto" aria-hidden="true" />}
      </button>
      {aberto && (
        <div className="conta-menu">
          <p>
            <strong>{pessoa.nome}</strong>
            <span>{ehAdmin ? t(comum.administrador) : pessoa.login}</span>
          </p>
          {ehAdmin && (
            <Link para={CAMINHOS.pessoas}>
              {t(comum.pessoas)}
              {esperando > 0 && <span className="conta-nota">{t(comum.esperandoNoMenu, { n: esperando })}</span>}
            </Link>
          )}
          {ehAdmin && <Link para={CAMINHOS.visao}>{t(comum.visao)}</Link>}
          <Link para={CAMINHOS.conta}>{t(comum.dadosDaConta)}</Link>
          <button type="button" onClick={() => void sair()}>
            <IconeSair />
            {t(comum.sair)}
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * A moldura de toda tela de dentro: o topo (marca, menu no computador, EN | BR, claro / escuro e conta), o conteúdo e o menu
 * embaixo no celular. Os filtros comuns acompanham a pessoa de tela em tela.
 */
export function Moldura({ ativo, classe, children }: { ativo: Destino | null; classe?: string | undefined; children: ReactNode }) {
  useIconeDoTime();
  const t = useT();
  const { caminho, busca } = useEndereco();
  const filtros = soComuns(busca);
  const atual = semBarraNoFim(caminho);
  // só as telas que esta conta vê; a marca leva à primeira delas
  const { menu } = useVisao();
  const links = menu.map(({ id, caminho: para }) => {
    const Icone = ICONES[id];
    return (
      <Link key={id} para={para + filtros} aria-current={id === ativo ? (atual === para ? 'page' : 'true') : undefined}>
        <span className="ic-caixa">
          <Icone />
        </span>
        <span className={id === 'vods' ? 'nome-longo' : undefined}>{t(comum[id])}</span>
        {/* onde o nome inteiro não cabe (celular e tela média) */}
        {id === 'vods' && <span className="nome-curto">{t(comum.vodsCurto)}</span>}
      </Link>
    );
  });
  return (
    <>
      <a className="pular" href="#conteudo">
        {t(comum.pular)}
      </a>
      <header className="topo">
        <div className="topo-dentro">
          <Link className="logo" para={(menu[0]?.caminho ?? CAMINHOS.conta) + filtros}>
            <Marca />
          </Link>
          {links.length > 0 && (
            <nav className="menu" aria-label={t(comum.menu)}>
              {links}
            </nav>
          )}
          <div className="direita">
            <Idioma />
            <Tema />
            <Conta />
          </div>
        </div>
      </header>
      <main id="conteudo" className={classes(classe)} tabIndex={-1}>
        {children}
      </main>
      {links.length > 0 && (
        <nav className="barra" aria-label={t(comum.menu)}>
          {links}
        </nav>
      )}
    </>
  );
}
