import { FaixaDeMapas } from '../../componentes/FaixaDeMapas';
import { CAMINHOS } from '../../nucleo/destinos';
import { enderecoCom } from '../../nucleo/filtros';
import { useEndereco } from '../../nucleo/rota';
import { useVisao } from '../../nucleo/visao';

/** A faixa de Maps: "Overview" abre a tela com todos os mapas juntos. */
export function SeletorDeMapa({ mapa }: { mapa: string | null | undefined }) {
  const { busca } = useEndereco();
  const { ve } = useVisao();
  // sem as telas de um mapa, não há o que escolher
  if (!ve('mapas')) return null;
  return <FaixaDeMapas mapa={mapa} todos={enderecoCom(CAMINHOS.todosOsMapas, busca)} doMapa={(m) => enderecoCom(CAMINHOS.mapas, busca, { mapa: m })} />;
}
