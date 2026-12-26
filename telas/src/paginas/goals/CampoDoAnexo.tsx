/** O anexo no formulário: por botão, arrastando ou colando. Mostra o envio andando e o arquivo que ficou. */
import { useEffect, useRef } from 'react';
import { MAXIMO_DO_ANEXO, type TipoDeAnexo } from '../../../../shared/goals';
import { Botao } from '../../componentes/Botao';
import { classes } from '../../componentes/classes';
import { IconeAlerta, IconeCerto, IconeEnviar, IconeFechar, IconeFolha, IconePlay } from '../../componentes/Icones';
import { textoDoErro } from '../../nucleo/api';
import { useLingua, useT } from '../../nucleo/lingua';
import { goals as T } from '../../textos/goals';
import { ACEITOS, tamanhoEmPalavras } from './contas';
import { type ArquivoRecusado, enderecoDoAnexo } from './envio';
import type { AnexoDaJanela } from './useAnexo';

const GRANDE_DEMAIS = { imagem: T.imagemGrande, video: T.videoGrande, pdf: T.pdfGrande } as const;

const limite = (tipo: TipoDeAnexo): string => tamanhoEmPalavras(MAXIMO_DO_ANEXO[tipo]);

/** O arquivo em pequeno: a imagem, ou o ícone do que ele é. */
function Miniatura({ tipo, previa }: { tipo: TipoDeAnexo | null; previa: string | null }) {
  return <span className="gl-mini">{previa ? <img src={previa} alt="" /> : tipo === 'video' ? <IconePlay /> : <IconeFolha />}</span>;
}

export function CampoDoAnexo({ anexo, recusado, tirar, tentarDeNovo, arrastando, sobrou, aoEscolher }: Pick<AnexoDaJanela, 'anexo' | 'recusado' | 'tirar' | 'tentarDeNovo'> & { arrastando: boolean; sobrou: boolean; aoEscolher: (arquivos: FileList | null) => void }) {
  const t = useT();
  const { lingua } = useLingua();
  const entrada = useRef<HTMLInputElement>(null);
  const motivo = (r: ArquivoRecusado): string => (r.motivo === 'tamanho' && r.tipo ? t(GRANDE_DEMAIS[r.tipo], { n: limite(r.tipo) }) : t(T.arquivoDeOutroTipo));

  const dados =
    anexo.fase === 'nenhum'
      ? null
      : anexo.fase === 'guardado'
        ? { ...anexo.anexo, previa: anexo.anexo.tipo === 'imagem' ? enderecoDoAnexo(anexo.anexo.id) : null }
        : anexo.fase === 'preparando'
          ? { nome: anexo.nome, tipo: null, tamanho: 0, previa: null }
          : anexo;
  const porcento = anexo.fase === 'enviando' ? Math.floor(anexo.parte * 100) : 0;
  const estado =
    anexo.fase === 'preparando' ? t(T.preparando) : anexo.fase === 'enviando' ? t(T.enviando, { n: porcento }) : anexo.fase === 'falhou' ? textoDoErro(anexo.erro, lingua) : dados ? tamanhoEmPalavras(dados.tamanho) : '';

  // o botão tocado deu lugar ao outro (escolher, tirar): o foco vai para o que ficou no lugar dele
  const tem = dados !== null;
  const tinha = useRef(tem);
  const campo = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (tinha.current === tem) return;
    tinha.current = tem;
    if (document.activeElement === document.body) campo.current?.querySelector<HTMLElement>(tem ? '.gl-tirar' : '.gl-soltar-aqui')?.focus();
  }, [tem]);

  return (
    <div className="campo" ref={campo}>
      <span className="rot">{t(T.anexo)}</span>
      <input
        type="file"
        ref={entrada}
        hidden
        aria-label={t(T.anexo)}
        accept={Object.values(ACEITOS).join(',')}
        onChange={(e) => {
          aoEscolher(e.target.files);
          // escolher o mesmo arquivo de novo também conta
          e.target.value = '';
        }}
      />
      {dados ? (
        <div className={classes('gl-arquivo', `gl-${anexo.fase}`, arrastando && 'gl-soltar')}>
          <Miniatura tipo={dados.tipo} previa={dados.previa} />
          <span className="gl-arquivo-nome">
            <b>{dados.nome}</b>
            <small role="status">
              {anexo.fase === 'pronto' && <IconeCerto />}
              {anexo.fase === 'falhou' && <IconeAlerta />}
              {estado}
            </small>
          </span>
          {anexo.fase === 'falhou' && <Botao onClick={tentarDeNovo}>{t(T.tentarEnvio)}</Botao>}
          <button type="button" className="gl-tirar" title={t(T.tirar)} aria-label={t(T.tirar)} onClick={tirar}>
            <IconeFechar />
          </button>
          {(anexo.fase === 'enviando' || anexo.fase === 'preparando') && (
            <span className="gl-envio" role="progressbar" aria-label={t(T.anexo)} aria-valuemin={0} aria-valuemax={100} aria-valuenow={porcento}>
              <i style={{ width: `${porcento}%` }} />
            </span>
          )}
        </div>
      ) : (
        <button type="button" className={classes('gl-soltar-aqui', arrastando && 'gl-soltar')} onClick={() => entrada.current?.click()}>
          <IconeEnviar />
          <span>
            <b>{t(T.escolherArquivo)}</b>
            <span className="gl-so-pc">{t(T.arrastar)}</span>
            <small>{t(T.limites, { imagem: limite('imagem'), video: limite('video'), pdf: limite('pdf') })}</small>
          </span>
        </button>
      )}
      {recusado && (
        <span className="erro-do-campo" role="alert">
          <IconeAlerta />
          {motivo(recusado)}
        </span>
      )}
      {sobrou && !recusado && <span className="ajuda">{t(T.umPorGoal)}</span>}
    </div>
  );
}
