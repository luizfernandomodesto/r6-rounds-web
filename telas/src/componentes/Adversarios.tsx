import { useState } from 'react';
import { useT } from '../nucleo/lingua';
import { nomesParaEscolher } from '../../../shared/times';
import { useTeamDisplayName } from '../nucleo/logos';
import { filtros as F } from '../textos/filtros';
import { Caixinha } from './Caixinha';
import { classes } from './classes';
import { IconeBusca } from './Icones';

/** Quantos adversários mais recentes aparecem no alto da lista. */
export const RECENTES = 5;

const mesmo = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase();

interface Props {
  /** Do mais novo para o mais antigo. */
  todos: readonly string[];
  /** Os marcados; vazio = todos os adversários. */
  escolhidos: readonly string[];
  aoMudar: (nomes: readonly string[]) => void;
  /** Depois de "All opponents". */
  aoFechar: () => void;
}

/** Busca, "Recentes" (os últimos com quem o time jogou) e "A a Z", com caixinhas: dá para marcar quantos quiser. */
export function Adversarios({ todos, escolhidos, aoMudar, aoFechar }: Props) {
  const t = useT();
  const exibido = useTeamDisplayName();
  const [busca, setBusca] = useState('');
  const procurado = busca.trim().toLowerCase();
  // um marcado que saiu da lista (por causa da data ou do mapa) continua nela, para poder ser desmarcado
  const foraDaLista = escolhidos.filter((e) => !todos.some((n) => mesmo(n, e)));
  const nomes = nomesParaEscolher([...todos, ...foraDaLista], exibido);
  const nomeDe = (nome: string): string => nomes.get(nome.toLowerCase()) ?? nome;
  const emOrdem = [...todos, ...foraDaLista].sort((a, b) => nomeDe(a).localeCompare(nomeDe(b)));
  const item = (nome: string) => {
    const marcado = escolhidos.some((e) => mesmo(e, nome));
    return (
      <li key={nome}>
        <Caixinha marcada={marcado} texto={nomeDe(nome)} aoMudar={() => aoMudar(marcado ? escolhidos.filter((e) => !mesmo(e, nome)) : [...escolhidos, nome])} />
      </li>
    );
  };
  // pelo nome que aparece ou pelo da planilha
  const achados = procurado ? emOrdem.filter((n) => [n, nomeDe(n)].some((x) => x.toLowerCase().includes(procurado))) : [];
  return (
    <div className="adv">
      <span className="entrada adv-busca">
        <IconeBusca />
        <input type="search" placeholder={t(F.buscar)} aria-label={t(F.buscar)} value={busca} onChange={(e) => setBusca(e.target.value)} />
      </span>
      <div className="adv-listas">
        {procurado ? (
          achados.length ? (
            <ul>{achados.map(item)}</ul>
          ) : (
            <p className="nota">{t(F.nenhumAchado)}</p>
          )
        ) : (
          <>
            <button
              type="button"
              className={classes('adv-item', !escolhidos.length && 'ligado')}
              aria-pressed={!escolhidos.length}
              onClick={() => {
                aoMudar([]);
                aoFechar();
              }}
            >
              {t(F.todos)}
            </button>
            {todos.length > RECENTES && (
              <>
                <h3>{t(F.recentes)}</h3>
                <ul>{todos.slice(0, RECENTES).map(item)}</ul>
              </>
            )}
            <h3>{t(F.aZ)}</h3>
            <ul>{emOrdem.map(item)}</ul>
          </>
        )}
      </div>
    </div>
  );
}
