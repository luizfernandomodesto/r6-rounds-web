/** As imagens dos stats: as logos e as fotos são do servidor da fonte (se uma falhar, fica o nome); as dos operadores, do site. */
import { useState } from 'react';
import { Avatar } from '../../componentes/Avatar';
import { classes } from '../../componentes/classes';
import { logoDoOperadorPorNome } from '../../componentes/operadores';
import { imagemDaFonte } from './nomes';

/** A logo de um time num quadrinho branco, nos dois temas: quase todas têm tinta preta, que sumiria no escuro. */
export function LogoDaFonte({ src, nome, tamanho }: { src: string; nome: string; tamanho?: 'mini' | 'grande' }) {
  const [falhou, setFalhou] = useState('');
  return (
    <span className={classes('st-logo', tamanho)} aria-hidden="true">
      {src && falhou !== src ? <img src={imagemDaFonte(src, tamanho === 'grande' ? 256 : 96)} alt="" loading="lazy" decoding="async" onError={() => setFalhou(src)} /> : <b>{nome.slice(0, 2).toUpperCase()}</b>}
    </span>
  );
}

export function FotoDaFonte({ src, nome, tamanho }: { src: string; nome: string; tamanho?: 'mini' }) {
  const [falhou, setFalhou] = useState('');
  if (!src || falhou === src) return <Avatar nome={nome} {...(tamanho && { tamanho })} />;
  return (
    <span className={classes('avatar st-foto', tamanho)} aria-hidden="true">
      <img src={imagemDaFonte(src, 160)} alt="" loading="lazy" decoding="async" onError={() => setFalhou(src)} />
    </span>
  );
}

/** A logo do operador com o nome inteiro do lado. */
export function OperadorDaFonte({ nome }: { nome: string }) {
  const src = logoDoOperadorPorNome(nome);
  return (
    <span className="operador">
      {src ? <img className="op-logo" src={src} alt="" width={30} height={30} loading="lazy" decoding="async" /> : null}
      {nome}
    </span>
  );
}
