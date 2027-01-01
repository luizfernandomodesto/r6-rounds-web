/** Antes de salvar: a imagem escolhida nos dois modos, grande e do tamanho em que ela aparece no site. */
import { useState } from 'react';
import { type ModoDaLogo, MODOS_DA_LOGO, type TimeNaLista } from '../../../../../shared/times';
import { Caixinha } from '../../../componentes/Caixinha';
import { IconeAviso } from '../../../componentes/Icones';
import { Janela } from '../../../componentes/Janela';
import { logoCompleta } from '../../../componentes/times';
import { useT } from '../../../nucleo/lingua';
import { useLogos, useTeamDisplayName } from '../../../nucleo/logos';
import { logos as T } from '../../../textos/logos';
import type { ImagemPronta } from './imagem';
import { NOME_DO_MODO } from './Quadros';

export interface Escolhida {
  time: TimeNaLista;
  modo: ModoDaLogo;
  pronta: ImagemPronta;
}

export function Previa({ escolhida, salvando, aoSalvar, aoFechar }: { escolhida: Escolhida | null; salvando: boolean; aoSalvar: (e: Escolhida, imagem: string) => void; aoFechar: () => void }) {
  const t = useT();
  const nomeDe = useTeamDisplayName();
  const { enviadas } = useLogos();
  /** A imagem de que o fundo foi tirado: outra escolha começa de novo, com o fundo como veio. */
  const [semFundoDe, setSemFundoDe] = useState<Escolhida | null>(null);
  if (!escolhida) return <Janela aberta={false} titulo="" confirmar="" aoConfirmar={aoFechar} aoFechar={aoFechar} />;
  const { time, modo, pronta } = escolhida;
  const semFundo = semFundoDe === escolhida && pronta.semFundo !== null;
  const imagem = semFundo ? pronta.semFundo! : pronta.comFundo;
  // como vai ficar, pela mesma regra que o site inteiro usa
  const depois = { ...enviadas.get(time.chave), [modo]: imagem };
  const logo = logoCompleta(time.nome, new Map(enviadas).set(time.chave, depois));
  const outro = modo === 'claro' ? 'escuro' : 'claro';
  return (
    <Janela aberta titulo={t(T.previa, { modo: t(NOME_DO_MODO[modo]), nome: nomeDe(time.nome) })} confirmar={t(T.salvar)} parada={salvando} aoConfirmar={() => aoSalvar(escolhida, imagem)} aoFechar={aoFechar}>
      <div className="lg-previa">
        {MODOS_DA_LOGO.map((m) => (
          <figure key={m} className={`lg-fundo ${m}`}>
            <figcaption>{t(NOME_DO_MODO[m])}</figcaption>
            <img className="lg-grande" src={logo[m]} alt="" width={144} height={108} />
            <small>{t(T.noSite)}</small>
            <span className="lg-no-site">
              <img className="time-logo" src={logo[m]} alt="" width={44} height={33} />
              <b>{nomeDe(time.nome)}</b>
            </span>
          </figure>
        ))}
      </div>
      {!depois[outro] && <p className="nota">{logo[outro] === imagem ? t(T.nosDois) : t(T.outroDoSite, { modo: t(NOME_DO_MODO[outro]) })}</p>}
      {pronta.semFundo !== null && (
        <div className="lg-aviso">
          <p>
            <IconeAviso />
            {t(T.temFundo)}
          </p>
          <Caixinha marcada={semFundo} texto={t(T.tirarFundo)} aoMudar={() => setSemFundoDe(semFundo ? null : escolhida)} />
        </div>
      )}
      {pronta.pequena && (
        <p className="lg-pequena">
          <IconeAviso />
          {t(T.pequena)}
        </p>
      )}
    </Janela>
  );
}
