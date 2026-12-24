import { useState } from 'react';
import { useT } from '../nucleo/lingua';
import { filtros as F } from '../textos/filtros';
import { classes } from './classes';
import { IconeBusca } from './Icones';

/** Quantos adversários mais recentes aparecem no alto da lista. */
export const RECENTES = 5;

/** Busca, "Recentes" (os últimos com quem o time jogou) e "A a Z". `todos` vem do mais novo para o mais antigo. */
export function Adversarios({ todos, atual, aoEscolher }: { todos: readonly string[]; atual: string; aoEscolher: (nome: string) => void }) {
  const t = useT();
  const [busca, setBusca] = useState('');
  const procurado = busca.trim().toLowerCase();
  const emOrdem = [...todos].sort((a, b) => a.localeCompare(b));
  const item = (nome: string, rotulo = nome) => (
    <li key={rotulo}>
      <button type="button" className={classes('adv-item', nome === atual && 'ligado')} aria-pressed={nome === atual} onClick={() => aoEscolher(nome)}>
        {rotulo}
      </button>
    </li>
  );
  const achados = procurado ? emOrdem.filter((n) => n.toLowerCase().includes(procurado)) : [];
  return (
    <div className="adv">
      <span className="entrada adv-busca">
        <IconeBusca />
        <input type="search" placeholder={t(F.buscar)} aria-label={t(F.buscar)} value={busca} onChange={(e) => setBusca(e.target.value)} />
      </span>
      <div className="adv-listas">
        {procurado ? (
          achados.length ? (
            <ul>{achados.map((n) => item(n))}</ul>
          ) : (
            <p className="nota">{t(F.nenhumAchado)}</p>
          )
        ) : (
          <>
            <ul>{item('', t(F.todos))}</ul>
            {todos.length > RECENTES && (
              <>
                <h3>{t(F.recentes)}</h3>
                <ul>{todos.slice(0, RECENTES).map((n) => item(n))}</ul>
              </>
            )}
            <h3>{t(F.aZ)}</h3>
            <ul>{emOrdem.map((n) => item(n))}</ul>
          </>
        )}
      </div>
    </div>
  );
}
