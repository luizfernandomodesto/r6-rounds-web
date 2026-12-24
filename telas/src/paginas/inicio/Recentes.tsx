import { type Dados, formatarDia, type MapaJogado } from '../../../../shared/painel/src/index.ts';
import { classes } from '../../componentes/classes';
import { IconeSeta } from '../../componentes/Icones';
import { Miniatura } from '../../componentes/Miniatura';
import { Placar } from '../../componentes/Placar';
import { CAMINHOS } from '../../nucleo/destinos';
import { soComuns } from '../../nucleo/filtros';
import { useT } from '../../nucleo/lingua';
import { Link, useEndereco } from '../../nucleo/rota';
import { enderecoDoScrim } from '../../nucleo/scrim';
import { inicio as I } from '../../textos/inicio';

/** Os últimos scrims; cada um abre os rounds dele. A lista inteira fica em outra tela. */
export function Recentes({ dados, jogos }: { dados: Dados; jogos: readonly MapaJogado[] }) {
  const t = useT();
  const { busca } = useEndereco();
  return (
    <section className="cartao g-ult ultimos">
      <div className="cab">
        <h2>{t(I.scrimsRecentes)}</h2>
        <Link className="link" para={CAMINHOS.scrims + soComuns(busca)}>
          {t(I.todosOsScrims)}
          <IconeSeta />
        </Link>
      </div>
      <ol>
        {jogos.map((j, i) => {
          const rounds = enderecoDoScrim(dados, busca, j);
          const linha = (
            <>
              <Miniatura mapa={j.mapa} />
              <span className="u-nome">
                <strong>{j.mapa}</strong>
                <span>{j.adversario ? t(I.contra, { nome: j.adversario, dia: formatarDia(j.dia) }) : formatarDia(j.dia)}</span>
              </span>
              <Placar jogo={j} />
            </>
          );
          return (
            <li key={j.linha} className={classes(i >= 3 && 'extra-cel')}>
              {rounds ? (
                <Link className="linha-item" para={rounds}>
                  {linha}
                </Link>
              ) : (
                <div className="linha-item">{linha}</div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
