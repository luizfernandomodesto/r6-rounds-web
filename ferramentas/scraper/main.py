#!/usr/bin/env python3
"""
Scraper de site protegido por Cloudflare usando ProofOfBot.

Como usar:
  1. Crie um arquivo .env nesta pasta com seu token e domínio.
  2. Execute:  python main.py          (todas as rotas)
         ou:   python main.py --test   (só 1 rota, para testar)

O script vai:
  - Resolver o Managed Challenge via ProofOfBot
  - Buscar cada rota usando os cookies obtidos
  - Renovar automaticamente se a sessão expirar
  - Salvar os HTMLs em arquivos na pasta "resultados/"
"""

import asyncio
import os
import re
import sys
from pathlib import Path

# Carrega variáveis do arquivo .env (se existir) antes de importar config.
_env_file = Path(__file__).parent / ".env"
if _env_file.is_file():
    for line in _env_file.read_text().splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, value = line.partition("=")
        os.environ.setdefault(key.strip(), value.strip())

from challenge_solver import ChallengeSolver, ProofOfBotError
from scraper import Scraper
from config import TARGET_ROUTES, TEST_ROUTES, PROOFOFBOT_TOKEN, TARGET_BASE_URL


OUTPUT_DIR = os.path.join(os.path.dirname(__file__), "resultados")


def save_results(results: list[dict]) -> None:
    """Salva o HTML de cada página bem-sucedida em um arquivo."""
    os.makedirs(OUTPUT_DIR, exist_ok=True)

    saved = 0
    for r in results:
        if r["status"] != 200 or not r.get("html"):
            continue

        # Gerar nome de arquivo a partir da URL
        path = r["url"].split("//", 1)[-1]  # remove scheme
        path = path.split("/", 1)[-1] if "/" in path else "index"
        path = path.strip("/") or "index"
        filename = re.sub(r"[^\w\-.]", "_", path) + ".html"

        filepath = os.path.join(OUTPUT_DIR, filename)
        with open(filepath, "w", encoding="utf-8") as f:
            f.write(r["html"])
        print(f"  Salvo: {filepath}")
        saved += 1

    if saved:
        print(f"\n[OK] {saved} arquivo(s) salvo(s) em {OUTPUT_DIR}/")
    else:
        print("\n[!] Nenhum HTML foi salvo (todas as rotas falharam).")


async def main() -> None:
    test_mode = "--test" in sys.argv

    print("=" * 60)
    print("  SCRAPER COM PROOFOFBOT - Cloudflare Managed Challenge")
    if test_mode:
        print("  >>> MODO TESTE (só rotas de teste rápido) <<<")
    print("=" * 60)

    # Diagnóstico rápido antes de começar
    print(f"\n  Alvo:  {TARGET_BASE_URL}")
    print(f"  Token: {'configurado' if PROOFOFBOT_TOKEN else 'NÃO configurado (limites menores)'}")

    routes = TEST_ROUTES if test_mode else TARGET_ROUTES
    print(f"  Rotas: {routes}\n")

    solver = ChallengeSolver()
    scraper = Scraper(solver)

    try:
        results = await scraper.scrape_all(routes)
    except ProofOfBotError as e:
        print(f"\n[ERRO FATAL] Não foi possível resolver o desafio: {e}")
        print("Verifique:")
        print("  - Se TARGET_BASE_URL está correto (config.py ou .env)")
        print("  - Se PROOFOFBOT_TOKEN está configurado (variável de ambiente ou .env)")
        print("  - Se o site está online e protegido por Cloudflare")
        return

    scraper.print_summary()
    save_results(results)


if __name__ == "__main__":
    asyncio.run(main())
