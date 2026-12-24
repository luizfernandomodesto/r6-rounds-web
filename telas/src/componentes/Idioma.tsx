import { useLingua, useT } from '../nucleo/lingua';
import { comum } from '../textos/comum';
import { Bandeira } from './Bandeira';

/** A sigla que aparece e o nome da língua nela mesma. */
const LINGUAS = [
  { lingua: 'en', sigla: 'EN', nome: 'English', lang: 'en' },
  { lingua: 'pt', sigla: 'BR', nome: 'Português', lang: 'pt-BR' },
] as const;

/** O botão EN | BR, com as bandeiras, à vista em todas as telas. */
export function Idioma() {
  const t = useT();
  const { lingua: atual, trocar } = useLingua();
  return (
    <div className="idioma" role="group" aria-label={t(comum.idioma)}>
      {LINGUAS.map(({ lingua, sigla, nome, lang }) => (
        <button key={lingua} type="button" lang={lang} title={nome} aria-current={atual === lingua ? 'true' : undefined} onClick={() => trocar(lingua)}>
          <Bandeira de={lingua} />
          {sigla}
        </button>
      ))}
    </div>
  );
}
