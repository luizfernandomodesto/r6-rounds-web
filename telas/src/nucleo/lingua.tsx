import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { type Lingua, preencher, type Texto, type Valores } from '../textos/tipos';
import { guardar, lerGuardado } from './guardado';

const CHAVE = 'lingua';

/** A língua guardada, se a pessoa já escolheu; senão a do navegador: português para quem usa português, inglês para os outros. */
export function qualLingua(guardada: string | null, doNavegador: readonly string[]): Lingua {
  if (guardada === 'pt' || guardada === 'en') return guardada;
  return (doNavegador[0] ?? '').toLowerCase().startsWith('pt') ? 'pt' : 'en';
}

interface Valor {
  lingua: Lingua;
  trocar: (lingua: Lingua) => void;
}

const Contexto = createContext<Valor>({ lingua: 'pt', trocar: () => undefined });

export function ComLingua({ children }: { children: ReactNode }) {
  const [lingua, setLingua] = useState<Lingua>(() => qualLingua(lerGuardado(CHAVE), navigator.languages?.length ? navigator.languages : [navigator.language]));
  useEffect(() => {
    document.documentElement.lang = lingua === 'pt' ? 'pt-BR' : 'en';
  }, [lingua]);
  const trocar = useCallback((nova: Lingua) => {
    guardar(CHAVE, nova);
    setLingua(nova);
  }, []);
  const valor = useMemo(() => ({ lingua, trocar }), [lingua, trocar]);
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export const useLingua = (): Valor => useContext(Contexto);

/** `t(textos.entrar)` devolve o texto na língua da pessoa; `t(texto, { nome })` troca "{nome}". */
export function useT(): (texto: Texto, valores?: Valores) => string {
  const { lingua } = useLingua();
  return useCallback((texto: Texto, valores?: Valores) => preencher(texto[lingua], valores), [lingua]);
}

/**
 * Um texto com um pedaço em destaque: "Você pediu acesso como {login}." vira ["Você pediu acesso como ", <strong>, "."].
 * `pedaco` é o que entra no lugar da lacuna.
 */
export function comPedaco(texto: string, lacuna: string, pedaco: ReactNode): ReactNode[] {
  const marca = `{${lacuna}}`;
  const onde = texto.indexOf(marca);
  return onde < 0 ? [texto] : [texto.slice(0, onde), pedaco, texto.slice(onde + marca.length)];
}
