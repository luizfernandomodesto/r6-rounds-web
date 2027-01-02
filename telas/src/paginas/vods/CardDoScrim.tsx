/**
 * O card de um scrim, por cima da busca de VODs (só para o administrador): a imagem pronta, e o botão que a copia. Fecha com Esc, com o
 * X e com um toque fora.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { type Dados, diaISO, formatarDia, type MapaJogado } from '../../../../shared/painel/src/index.ts';
import { Botao } from '../../componentes/Botao';
import { IconeCerto, IconeFechar } from '../../componentes/Icones';
import { useNomeDoBan } from '../../componentes/Operador';
import { useLingua, useT } from '../../nucleo/lingua';
import { useLogos, useTeamDisplayName } from '../../nucleo/logos';
import { useNoCelular } from '../../nucleo/useTelaEstreita';
import { comum } from '../../textos/comum';
import { inicio as I } from '../../textos/inicio';
import { vods as V } from '../../textos/vods';
import { diaPorExtenso, ladoDoComeco, montarCard, type TimeDoCard } from './card';
import { estiloDe, gerarCard, type PalavrasDoCard } from './desenho';

const NOME = { W: I.vitoria, L: I.derrota, T: I.empate } as const;
const COMECO = { atk: V.comecouNoAtaque, def: V.comecouNaDefesa } as const;
const LADO = { atk: V.ataque, def: V.defesa } as const;
/** Quanto o "Copied!" fica no botão. */
const AVISO = 2000;

function baixar(png: Blob, nome: string): void {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(png);
  link.download = nome;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}

const emData = (png: Blob): Promise<string> =>
  new Promise((pronto, falhou) => {
    const leitor = new FileReader();
    leitor.onload = () => pronto(leitor.result as string);
    leitor.onerror = () => falhou(new Error('sem imagem'));
    leitor.readAsDataURL(png);
  });

/** O que está na imagem, escrito para o leitor de tela. */
function Escrito({ time }: { time: TimeDoCard }) {
  const t = useT();
  const nomeDo = useNomeDoBan();
  return (
    <ul aria-label={time.nome}>
      <li>
        {time.nome}: {time.total ?? '-'}
        {time.resultado && ` (${t(NOME[time.resultado])})`}
        {time.comecou && `. ${t(COMECO[time.comecou])}`}
      </li>
      {time.bans.map(({ lado, bans }) => (
        <li key={lado}>
          {t(LADO[lado])}: {time[lado] ?? '-'}. {t(V.bans)}: {bans.map(nomeDo).join(', ') || '-'}
        </li>
      ))}
    </ul>
  );
}

export function CardDoScrim({ dados, jogo, aoFechar }: { dados: Dados; jogo: MapaJogado; aoFechar: () => void }) {
  const t = useT();
  const { lingua } = useLingua();
  const nomeDe = useTeamDisplayName();
  const { enviadas } = useLogos();
  const nome = nomeDe(jogo.adversario) || t(I.semAdversario);
  const card = useMemo(() => montarCard(jogo, ladoDoComeco(dados, jogo), nome, enviadas), [dados, jogo, nome, enviadas]);
  // no celular, os bans de um time embaixo dos do outro; a imagem copiada é sempre a que está na tela
  const empilhado = useNoCelular();
  const palavras = useMemo<PalavrasDoCard>(
    () => ({
      data: jogo.dia === null ? t(V.semData) : diaPorExtenso(jogo.dia, lingua),
      mapa: jogo.mapa || t(V.semMapa),
      bans: t(V.bans),
      comecou: { atk: t(V.comecouNoAtaque), def: t(V.comecouNaDefesa) },
      letras: { W: t(I.letraW), L: t(I.letraL), T: t(I.letraT) },
    }),
    [jogo, t, lingua],
  );

  const janela = useRef<HTMLDialogElement>(null);
  const figura = useRef<HTMLElement>(null);
  const imagem = useRef<Promise<Blob> | null>(null);
  const [endereco, setEndereco] = useState('');
  const [copia, setCopia] = useState<'parada' | 'copiando' | 'copiada' | 'baixada' | 'falhou'>('parada');

  useEffect(() => {
    if (!janela.current?.open) janela.current?.showModal();
  }, []);
  useEffect(() => {
    let vale = true;
    const png = gerarCard(card, palavras, estiloDe(figura.current!), empilhado);
    imagem.current = png;
    png.then(emData).then(
      (x) => vale && setEndereco(x),
      () => vale && setCopia('falhou'),
    );
    return () => {
      vale = false;
    };
  }, [card, palavras, empilhado]);
  useEffect(() => {
    if (copia !== 'copiada') return;
    const volta = setTimeout(() => setCopia('parada'), AVISO);
    return () => clearTimeout(volta);
  }, [copia]);

  const copiar = async () => {
    const png = imagem.current!;
    setCopia('copiando');
    try {
      // a promessa vai inteira: se o site esperasse a imagem antes, o Safari já não veria o toque no botão
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
      setCopia('copiada');
    } catch {
      // o navegador não copia imagem ou não deixou: ela é baixada
      try {
        baixar(await png, `scrim-${jogo.dia === null ? jogo.linha : diaISO(jogo.dia)}.png`);
        setCopia('baixada');
      } catch {
        setCopia('falhou');
      }
    }
  };

  return (
    <dialog
      ref={janela}
      className="janela card-janela"
      aria-label={t(V.cardDe, { mapa: palavras.mapa, dia: jogo.dia === null ? t(V.semData) : formatarDia(jogo.dia) })}
      onClose={aoFechar}
      onClick={(e) => {
        if (e.target === janela.current) janela.current.close(); // toque no fundo escuro
      }}
    >
      <div className="card-dentro">
        <div className="card-alto">
          <Botao variante="primario" disabled={copia === 'copiando'} onClick={() => void copiar()}>
            {copia === 'copiada' && <IconeCerto />}
            {copia === 'copiada' ? t(V.copiado) : t(V.copiarImagem)}
          </Botao>
          <p role="status">
            {copia === 'copiada' && <span className="so-leitor">{t(V.copiado)}</span>}
            {copia === 'baixada' && t(V.baixada)}
            {copia === 'falhou' && t(V.semImagem)}
          </p>
          <button type="button" className="card-fecha" aria-label={t(comum.fechar)} onClick={() => janela.current?.close()}>
            <IconeFechar />
          </button>
        </div>
        <figure ref={figura} className="card-figura sempre-escuro" aria-busy={!endereco}>
          {endereco && <img src={endereco} alt="" />}
          <figcaption className="so-leitor">
            <p>{palavras.data}</p>
            <p>{palavras.mapa}</p>
            <Escrito time={card.nos} />
            <Escrito time={card.eles} />
          </figcaption>
        </figure>
      </div>
    </dialog>
  );
}
