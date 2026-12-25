import { AvatarDoJogador } from '../../componentes/Avatar';
import { CAMINHOS } from '../../nucleo/destinos';
import { enderecoCom } from '../../nucleo/filtros';
import { Link, useEndereco } from '../../nucleo/rota';
import { usePool } from '../../nucleo/usePool';
import type { LadoDaTela } from './contas';

/** O nome nas tabelas de "All": a foto e o link para a tela dele, com o lado e os mapas escolhidos. */
export function NomeDoJogador({ nome, indice, lado }: { nome: string; indice: number; lado: LadoDaTela }) {
  const { busca } = useEndereco();
  const { escolhidos } = usePool();
  return (
    <Link className="nome-do-mapa" para={enderecoCom(CAMINHOS.jogadores, busca, { jogador: nome, lado, mapa: escolhidos.join(',') })}>
      <AvatarDoJogador nome={nome} indice={indice} tamanho="mini" />
      <span>{nome}</span>
    </Link>
  );
}
