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

# config.py carrega o .env automaticamente ao ser importado.
from config import TARGET_ROUTES, TEST_ROUTES, PROOFOFBOT_TOKEN, TARGET_BASE_URL, SCRAPER_BYPASS_HEADER
from challenge_solver import ChallengeSolver, ProofOfBotError
from scraper import Scraper


OUTPUT_DIR = os.path.join(os.path.dirname(__file__), "resultados")


def save_results(results: list[dict]) -> None:
    """Salva o HTML de cada página bem-sucedida em um arquivo."""
    os.makedirs(OUTPUT_DIR, exist_ok=True)

    saved = 0
    for r in results:
        if r["status"] != 200 or not r.get("html") or r.get("is_challenge"):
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

    bypass_mode = bool(SCRAPER_BYPASS_HEADER)

    print("=" * 60)
    if bypass_mode:
        print("  SCRAPER - Modo direto (bypass via header secreto)")
    else:
        print("  SCRAPER - Modo ProofOfBot (Cloudflare Managed Challenge)")
    if test_mode:
        print("  >>> MODO TESTE (só rotas de teste rápido) <<<")
    print("=" * 60)

    # Diagnóstico rápido antes de começar
    print(f"\n  Alvo:  {TARGET_BASE_URL}")
    if bypass_mode:
        header_name = SCRAPER_BYPASS_HEADER.partition(":")[0].strip()
        print(f"  Modo:  BYPASS (header {header_name})")
    else:
        print(f"  Modo:  ProofOfBot")
        print(f"  Token: {'configurado' if PROOFOFBOT_TOKEN else 'NÃO configurado (limites menores)'}")

    routes = TEST_ROUTES if test_mode else TARGET_ROUTES
    print(f"  Rotas: {routes}\n")

    solver = None if bypass_mode else ChallengeSolver()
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
