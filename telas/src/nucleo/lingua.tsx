import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { type Lingua, preencher, type Texto, type Valores } from '../textos/tipos';
import { guardar, lerGuardado } from './guardado';

const CHAVE = 'lingua';

/**
 * Inglês é o padrão de todo mundo; português só para quem escolheu no botão EN | BR (a escolha fica no aparelho).
 * A língua do navegador não conta.
 */
export const qualLingua = (guardada: string | null): Lingua => (guardada === 'pt' ? 'pt' : 'en');

interface Valor {
  lingua: Lingua;
  trocar: (lingua: Lingua) => void;
}

const Contexto = createContext<Valor>({ lingua: 'en', trocar: () => undefined });

export function ComLingua({ children }: { children: ReactNode }) {
  const [lingua, setLingua] = useState<Lingua>(() => qualLingua(lerGuardado(CHAVE)));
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
