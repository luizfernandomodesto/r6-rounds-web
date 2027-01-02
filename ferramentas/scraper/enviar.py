"""Envia os stats processados (stats_*.json) para o site, assinado com a chave do coletor.

Variáveis de ambiente:
  STATS_SITE   — endereço do site (ex.: https://r6tv.online)
  STATS_CHAVE  — chave gerada pelo administrador em POST /api/admin/stats/chave

Uso:
  python3 -I ferramentas/scraper/enviar.py                        # acha o mais recente em processados/
  python3 -I ferramentas/scraper/enviar.py processados/stats.json # arquivo específico
"""

import gzip
import hashlib
import hmac
import json
import os
import sys
import time
import uuid
from glob import glob
from pathlib import Path

import httpx

ROTA = "/api/envio/stats"
TENTATIVAS = 3


def assinar(chave: str, caminho: str, corpo: bytes) -> dict[str, str]:
    hora = str(int(time.time() * 1000))
    numero = str(uuid.uuid4())
    sha = hashlib.sha256(corpo).hexdigest()
    texto = f"site-v1\n{caminho}\n{hora}\n{numero}\n{sha}"
    assinatura = hmac.new(chave.encode(), texto.encode(), hashlib.sha256).hexdigest()
    return {
        "Content-Type": "application/octet-stream",
        "X-Site-Hora": hora,
        "X-Site-Numero": numero,
        "X-Site-Assinatura": assinatura,
    }


def achar_arquivo(caminho: str | None) -> Path:
    if caminho:
        p = Path(caminho)
        if not p.exists():
            raise SystemExit(f"arquivo não encontrado: {p}")
        return p
    aqui = Path(__file__).resolve().parent
    for diretorio in [aqui / "resultados" / "processados", Path("processados")]:
        candidatos = sorted(diretorio.glob("stats_*.json"), reverse=True)
        if candidatos:
            return candidatos[0]
    raise SystemExit("nenhum arquivo stats_*.json encontrado em processados/ ou resultados/processados/")


def enviar(endereco: str, chave: str, arquivo: Path) -> None:
    conteudo = arquivo.read_text("utf-8")
    json.loads(conteudo)  # valida antes de enviar
    corpo = gzip.compress(conteudo.encode("utf-8"))
    destino = endereco.rstrip("/") + ROTA
    print(f"  destino: {ROTA}")
    print(f"  enviando {arquivo.name} ({len(corpo)} bytes comprimidos, {len(conteudo)} aberto)")
    sys.stdout.flush()

    for vez in range(1, TENTATIVAS + 1):
        cabecalhos = assinar(chave, ROTA, corpo)
        try:
            r = httpx.post(
                destino,
                content=corpo,
                headers=cabecalhos,
                timeout=60,
                follow_redirects=False,
            )
            if r.status_code < 300:
                dados = r.json()
                print(f"  ok: {dados}")
                return
            if r.status_code < 500:
                try:
                    erro = r.json()
                except Exception:
                    erro = r.text[:200]
                print(f"  [ERRO] site recusou ({r.status_code}): {erro}")
                sys.stdout.flush()
                raise SystemExit(1)
        except httpx.HTTPError as e:
            print(f"  tentativa {vez}/{TENTATIVAS} falhou: {e}")
            sys.stdout.flush()
        if vez < TENTATIVAS:
            time.sleep(2**vez)

    print(f"  [ERRO] site não respondeu depois de {TENTATIVAS} tentativas")
    sys.stdout.flush()
    raise SystemExit(1)


def main() -> None:
    endereco = os.environ.get("STATS_SITE", "").strip()
    chave = os.environ.get("STATS_CHAVE", "").strip()
    if not endereco or not chave:
        print("STATS_SITE ou STATS_CHAVE não definidos — pulando envio")
        return
    arquivo = achar_arquivo(sys.argv[1] if len(sys.argv) > 1 else None)
    enviar(endereco, chave, arquivo)


if __name__ == "__main__":
    main()
