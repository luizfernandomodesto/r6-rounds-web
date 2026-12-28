/** A guia de um vídeo: o player do YouTube na tela toda, no segundo pedido. Outro round do mesmo vídeo chega aqui, e o player pula até ele. */
import { useEffect, useRef, useState } from 'react';
import { IconeSemSom } from '../componentes/Icones';
import { useLingua, useT } from '../nucleo/lingua';
import { comum } from '../textos/comum';
import { conduzir, DO_PLAYER, enderecoDoPlayer, soComecaMudo, type CasaDoPlayer, type PedidoDeVideo, videoDaPagina } from './youtube';

export function TelaDoVideo({ primeiro }: { primeiro: PedidoDeVideo }) {
  const t = useT();
  const { lingua } = useLingua();
  const [pedido, setPedido] = useState(primeiro);
  // o que o player recebeu ao abrir: só muda se o YouTube recusar, porque mudar abre o player de novo
  const [aberto, setAberto] = useState<{ casa: CasaDoPlayer; segundo: number }>({ casa: DO_PLAYER[0], segundo: primeiro.segundo });
  const [comecaMudo] = useState(soComecaMudo);
  const [semSom, setSemSom] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);
  const quadro = useRef<HTMLIFrameElement>(null);
  const condutor = useRef<ReturnType<typeof conduzir>>(null);
  const titulo = pedido.titulo || t(comum.video);
  useEffect(() => {
    document.title = titulo;
  }, [titulo]);
  useEffect(() => {
    if (!quadro.current) return undefined;
    let { segundo } = aberto;
    const player = conduzir(quadro.current, aberto.casa, segundo, {
      aoRecusar: () => {
        if (aberto.casa === DO_PLAYER[0]) setAberto({ casa: DO_PLAYER[1], segundo });
      },
      aoMudarSom: setSemSom,
    });
    condutor.current = player;
    const outroPedido = () => {
      const novo = videoDaPagina(window.location);
      if (!novo) return;
      ({ segundo } = novo);
      setPedido(novo);
      player.levar(segundo);
      anotar(novo);
    };
    window.addEventListener('hashchange', outroPedido);
    return () => {
      window.removeEventListener('hashchange', outroPedido);
      player.parar();
    };
  }, [aberto]);
  useEffect(() => anotar(primeiro), [primeiro]);
  // com o foco dentro do player, o Firefox não traz esta guia para a frente quando outro round é aberto nela: enquanto a pessoa está em outra
  // guia, o foco fica na página, e volta para o player com ela
  useEffect(() => {
    const saiu = () => {
      if (document.hidden) caixa.current?.focus();
    };
    const voltou = () => {
      if (document.activeElement === caixa.current) quadro.current?.focus();
    };
    document.addEventListener('visibilitychange', saiu);
    window.addEventListener('focus', voltou);
    return () => {
      document.removeEventListener('visibilitychange', saiu);
      window.removeEventListener('focus', voltou);
    };
  }, []);
  const ligarSom = () => {
    condutor.current?.ligarSom();
    quadro.current?.focus();
  };
  return (
    <div className="tela-do-video" ref={caixa} tabIndex={-1}>
      {/* fora do player: por cima dele o YouTube não deixa pôr nada */}
      {semSom && (
        <button type="button" onClick={ligarSom}>
          <IconeSemSom />
          {t(comum.ligarSom)}
        </button>
      )}
      <iframe
        // outro player, outra moldura: assim o "voltar" do navegador não passa pelo que recusou
        key={aberto.casa}
        ref={quadro}
        src={enderecoDoPlayer({ id: primeiro.id, segundo: aberto.segundo }, aberto.casa, window.location.origin, lingua, comecaMudo)}
        title={titulo}
        allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
        // o site não diz de onde vem em nenhum pedido, e o player não toca sem saber
        referrerPolicy="strict-origin-when-cross-origin"
        // os atalhos do player (espaço, setas) valem sem precisar clicar nele antes
        onLoad={(e) => e.currentTarget.focus()}
      />
    </div>
  );
}

/** Marca no endereço o pedido já atendido. Sem isso, clicar de novo no mesmo round não mudaria o endereço, e a guia não saberia do clique. */
function anotar({ id, segundo, titulo }: PedidoDeVideo) {
  window.history.replaceState(null, '', `?v=${id}#${new URLSearchParams({ ...(titulo && { n: titulo }), t: String(segundo), ok: '1' })}`);
}
