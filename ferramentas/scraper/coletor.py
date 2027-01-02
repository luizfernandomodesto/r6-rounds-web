"""
Coletor de dados de mapas do r6tv.online.

Busca estatísticas de TODOS os times/jogadores/operadores/bombsites
via endpoints JSON públicos — sem necessidade de ProofOfBot ou proxy.

Fontes por mapa:
  - GET /maps/{slug}           → wrData, tlData (inline no HTML)
  - GET /api/maps/{slug}/data  → plData, banData, opsData, siteData
"""

import asyncio
import json
import os
import re
import time
import httpx


MAP_SLUGS = [
    "bank",
    "border",
    "chalet",
    "clubhouse",
    "fortress",
    "kafe-dostoyevsky",
    "lair",
    "nighthaven-labs",
    "villa",
]

# O que cada mapa tem que trazer: (bloco, chave com o conteúdo dentro dele)
PARTES = [("tlData", "t"), ("plData", "p"), ("opsData", "ops"), ("banData", "op"), ("siteData", "sites")]

OUTPUT_DIR = os.path.join(os.path.dirname(__file__), "resultados", "dados")

BASE_URL = os.getenv("TARGET_BASE_URL", "https://r6tv.online").rstrip("/")

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/159.0.0.0 Safari/537.36"
    ),
}


def _extract_inline_json(html: str, element_id: str) -> dict | None:
    pattern = rf'<script[^>]+id="{element_id}"[^>]*>(.*?)</script>'
    m = re.search(pattern, html, re.DOTALL)
    if m and m.group(1).strip():
        try:
            return json.loads(m.group(1))
        except json.JSONDecodeError:
            return None
    return None


async def fetch_map(client: httpx.AsyncClient, slug: str) -> dict:
    result: dict = {"slug": slug, "ok": False}

    page_resp = await client.get(f"{BASE_URL}/maps/{slug}")
    if page_resp.status_code != 200:
        result["error"] = f"HTML HTTP {page_resp.status_code}"
        print(f"  [!] /maps/{slug}: HTTP {page_resp.status_code}")
        return result

    html = page_resp.text
    result["wrData"] = _extract_inline_json(html, "wrData")
    result["tlData"] = _extract_inline_json(html, "tlData")

    await asyncio.sleep(0.5)

    api_resp = await client.get(f"{BASE_URL}/api/maps/{slug}/data")
    if api_resp.status_code != 200:
        result["error"] = f"API HTTP {api_resp.status_code}"
        print(f"  [!] /api/maps/{slug}/data: HTTP {api_resp.status_code}")
        return result

    api_data = api_resp.json()
    result["plData"] = api_data.get("plData")
    result["banData"] = api_data.get("banData")
    result["opsData"] = api_data.get("opsData")
    result["siteData"] = api_data.get("siteData")

    for parte, dentro in PARTES:
        if not (result.get(parte) or {}).get(dentro):
            result["error"] = f"{parte}.{dentro} ausente ou vazio"
            print(f"  [!] {slug}: {parte}.{dentro} ausente — estrutura mudou?")
            return result

    result["ok"] = True
    return result


async def coletar(slugs: list[str] | None = None) -> list[dict]:
    slugs = slugs or MAP_SLUGS
    results = []

    async with httpx.AsyncClient(headers=HEADERS, timeout=30, follow_redirects=True) as client:
        for slug in slugs:
            print(f"[*] Coletando {slug}...")
            data = await fetch_map(client, slug)
            results.append(data)
            if data["ok"]:
                teams = len(data.get("tlData", {}).get("t", {}))
                players_raw = data.get("plData", {}).get("p", {})
                players = len(players_raw) if isinstance(players_raw, dict) else 0
                sites = len(data.get("siteData", {}).get("sites", {}))
                print(f"    OK — {teams} times, {players} jogadores, {sites} bombsites")
            await asyncio.sleep(1)

    return results


def save(results: list[dict]) -> dict:
    os.makedirs(OUTPUT_DIR, exist_ok=True)

    ts = time.strftime("%Y%m%d_%H%M%S")
    out_file = os.path.join(OUTPUT_DIR, f"mapas_{ts}.json")

    payload = {
        "coletado_em": ts,
        "base_url": BASE_URL,
        "mapas": {r["slug"]: r for r in results},
    }

    with open(out_file, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, separators=(",", ":"))

    size_mb = os.path.getsize(out_file) / (1024 * 1024)
    print(f"\n[OK] Salvo em {out_file} ({size_mb:.1f} MB)")
    return payload


def print_summary(results: list[dict]) -> None:
    ok = [r for r in results if r["ok"]]
    fail = [r for r in results if not r["ok"]]
    print(f"\n{'='*50}")
    print(f"  Mapas coletados: {len(ok)}/{len(results)}")
    if ok:
        all_teams: set[str] = set()
        all_events: set[str] = set()
        for r in ok:
            tl = r.get("tlData", {}).get("t", {})
            all_teams.update(tl.keys())
            wr = r.get("wrData", {})
            all_events.update(wr.keys())
        print(f"  Times encontrados: {len(all_teams)}")
        print(f"  Eventos/stages: {len(all_events)}")
    if fail:
        print(f"  Falhas: {', '.join(r['slug'] for r in fail)}")
    print(f"{'='*50}")
