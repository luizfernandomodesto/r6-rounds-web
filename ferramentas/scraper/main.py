#!/usr/bin/env python3
"""
Scraper de site protegido por Cloudflare usando ProofOfBot.

Como usar:
  python main.py --test       Teste rápido (1 rota via ProofOfBot)
  python main.py              Todas as rotas via ProofOfBot
  python main.py --coletar    Coleta dados JSON de todos os mapas (sem ProofOfBot) e manda para o site
      --sem-enviar            ... sem mandar: só salva em resultados/
      --aceitar-queda         ... mesmo se vier bem menos que antes (virada de temporada)
"""

import asyncio
import os
import re
import sys

# Com python3 -I o diretório do script não entra em sys.path.
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

# config.py carrega o .env automaticamente ao ser importado.
from config import TARGET_ROUTES, TEST_ROUTES, PROOFOFBOT_TOKEN, TARGET_BASE_URL, SCRAPER_BYPASS_HEADER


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


async def run_coletar() -> None:
    enviar_para_o_site = "--sem-enviar" not in sys.argv
    endereco = os.environ.get("STATS_SITE", "").strip()
    chave = os.environ.get("STATS_CHAVE", "").strip()
    # antes de coletar: sem eles a rodada ficaria verde sem ter mandado nada
    if enviar_para_o_site and not (endereco and chave):
        raise SystemExit("[ERRO] STATS_SITE ou STATS_CHAVE não definidos (para só coletar, use --sem-enviar)")

    from coletor import coletar, save, print_summary
    from parser import parse

    print("=" * 60)
    print("  COLETOR DE DADOS — Mapas / Times / Jogadores / Operadores")
    print("=" * 60)
    print(f"\n  Alvo: {TARGET_BASE_URL}")
    print(f"  Fonte: endpoints JSON públicos (/maps/*, /api/maps/*/data)")
    print(f"  ProofOfBot: não necessário\n")

    results = await coletar()
    print_summary(results)
    raw = save(results)

    print("\n--- Parser ---")
    aceitar_queda = "--aceitar-queda" in sys.argv
    processado = parse(raw, aceitar_queda)
    meta = processado["meta"]
    print(f"  {len(meta['mapas'])} mapas, {meta['total_times']} times, "
          f"{meta['total_jogadores']} jogadores, "
          f"{meta['total_operadores']} operadores, "
          f"{len(meta['eventos'])} eventos")

    if aceitar_queda:
        processado["aceitar_queda"] = True

    import json
    from pathlib import Path
    saida_dir = Path(__file__).resolve().parent / "resultados" / "processados"
    saida_dir.mkdir(parents=True, exist_ok=True)
    nome = f"stats_{meta['processado_em']}.json"
    saida = saida_dir / nome
    with open(saida, "w") as f:
        json.dump(processado, f, ensure_ascii=False, separators=(",", ":"))
    print(f"  Salvo: {saida} ({saida.stat().st_size / 1024 / 1024:.1f} MB)")

    for aviso in processado["avisos"]:
        print(f"  [!] {aviso}")

    print("\n--- Envio para o site ---")
    if enviar_para_o_site:
        from enviar import enviar
        enviar(endereco, chave, saida)
    else:
        print("  --sem-enviar: nada foi mandado")


async def run_scraper() -> None:
    from challenge_solver import ChallengeSolver, ProofOfBotError
    from scraper import Scraper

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


async def main() -> None:
    if "--coletar" in sys.argv:
        await run_coletar()
    else:
        await run_scraper()


if __name__ == "__main__":
    asyncio.run(main())
