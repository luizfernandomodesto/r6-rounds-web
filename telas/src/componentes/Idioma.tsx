import { useLingua, useT } from '../nucleo/lingua';
import { comum } from '../textos/comum';

/** O botão EN | PT, à vista em todas as telas. */
export function Idioma() {
  const t = useT();
  const { lingua, trocar } = useLingua();
  return (
    <div className="idioma" role="group" aria-label={t(comum.idioma)}>
      {(['en', 'pt'] as const).map((l) => (
        <button key={l} type="button" lang={l === 'pt' ? 'pt-BR' : 'en'} aria-current={lingua === l ? 'true' : undefined} onClick={() => trocar(l)}>
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
