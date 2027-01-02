"""
Módulo de scraping que usa a sessão resolvida pelo ChallengeSolver
para fazer requisições ao site protegido pela Cloudflare.
"""

from __future__ import annotations

import asyncio
import httpx
from challenge_solver import ChallengeSolver, ProofOfBotError
from config import (
    TARGET_BASE_URL,
    TARGET_ROUTES,
    SCRAPER_BYPASS_HEADER,
    MAX_CONCURRENT_REQUESTS,
    DELAY_BETWEEN_REQUESTS,
    REQUEST_TIMEOUT,
)

# Fragmentos que indicam que a resposta é uma página de desafio/bloqueio
# da Cloudflare, e não o conteúdo real do seu site.
_CHALLENGE_SIGNATURES = [
    "cf-challenge-running",
    "cf-turnstile",
    "managed_checking_msg",
    "jschl_answer",
    "Just a moment...",
    "/cdn-cgi/challenge-platform/",
    "Checking if the site connection is secure",
    "Verificando se a conexão do site é segura",
]


def looks_like_challenge(html: str) -> bool:
    """Retorna True se o HTML contém sinais de página de desafio Cloudflare."""
    html_lower = html[:5000].lower()
    return any(sig.lower() in html_lower for sig in _CHALLENGE_SIGNATURES)


class TargetHttpError(Exception):
    """Erro HTTP retornado pelo site alvo durante o scraping."""

    def __init__(self, status_code: int, url: str, body: str = ""):
        self.status_code = status_code
        self.url = url
        self.body = body
        super().__init__(f"HTTP {status_code} em {url}")


def _parse_bypass_header() -> dict[str, str] | None:
    """Converte 'NomeHeader: valor' em dict para o httpx."""
    if not SCRAPER_BYPASS_HEADER or ":" not in SCRAPER_BYPASS_HEADER:
        return None
    name, _, value = SCRAPER_BYPASS_HEADER.partition(":")
    return {name.strip(): value.strip()}


class Scraper:
    def __init__(self, solver: ChallengeSolver | None):
        self._solver = solver
        self._bypass_headers = _parse_bypass_header()
        self._semaphore = asyncio.Semaphore(MAX_CONCURRENT_REQUESTS)
        self._results: list[dict] = []

    async def fetch_page(self, client: httpx.AsyncClient, route: str) -> dict:
        """
        Faz GET em uma rota, tratando erros HTTP do site alvo.
        Retorna dict com url, status, html (ou erro).
        """
        url = TARGET_BASE_URL.rstrip("/") + route

        async with self._semaphore:
            print(f"  -> Buscando {url}")
            try:
                resp = await client.get(url, timeout=REQUEST_TIMEOUT)
            except httpx.TimeoutException:
                return {"url": url, "status": 0, "error": "Timeout", "html": ""}
            except httpx.RequestError as e:
                return {"url": url, "status": 0, "error": str(e), "html": ""}

        status = resp.status_code
        html = resp.text

        # ── Tratamento de erros HTTP do site alvo ────────────────────
        if status == 403:
            return {
                "url": url,
                "status": 403,
                "error": "Bloqueado (403). Sessão pode ter expirado.",
                "html": "",
                "needs_renewal": True,
            }

        if status == 404:
            return {"url": url, "status": 404, "error": "Página não encontrada.", "html": ""}

        if status == 429:
            return {
                "url": url,
                "status": 429,
                "error": "Rate limit do servidor (429). Reduza a velocidade.",
                "html": "",
            }

        if status >= 500:
            return {
                "url": url,
                "status": status,
                "error": f"Erro do servidor ({status}). Tente mais tarde.",
                "html": "",
            }

        # ── Verificar se o HTML é uma página de desafio disfarçada ───
        if status == 200 and looks_like_challenge(html):
            return {
                "url": url,
                "status": 200,
                "error": "BLOQUEADO: HTML é página de desafio/bloqueio da "
                         "Cloudflare, não o conteúdo real.",
                "html": html,
                "needs_renewal": True,
                "is_challenge": True,
            }

        return {"url": url, "status": status, "error": None, "html": html}

    @property
    def is_bypass_mode(self) -> bool:
        return self._bypass_headers is not None

    async def scrape_all(self, routes: list[str] | None = None) -> list[dict]:
        """
        Raspa todas as rotas com controle de concorrência e rate limit.
        Modo bypass: envia header secreto direto, sem ProofOfBot.
        Modo ProofOfBot: resolve o desafio e retenta em caso de 403.
        """
        routes = routes or TARGET_ROUTES

        if not self.is_bypass_mode:
            assert self._solver is not None, "Sem bypass e sem solver"
            self._solver.ensure_valid_session()

        results = await self._fetch_batch(routes)

        # Retentativa só faz sentido no modo ProofOfBot
        if not self.is_bypass_mode and self._solver:
            failed_routes = [r for r, res in zip(routes, results) if res.get("needs_renewal")]
            if failed_routes:
                print(f"\n[!] {len(failed_routes)} rota(s) bloqueadas. Renovando sessão...")
                try:
                    self._solver.solve()
                    retry_results = await self._fetch_batch(failed_routes)
                    route_to_idx = {r: i for i, r in enumerate(routes)}
                    for route, new_res in zip(failed_routes, retry_results):
                        results[route_to_idx[route]] = new_res
                except ProofOfBotError as e:
                    print(f"[!] Não foi possível renovar a sessão: {e}")

        self._results = results
        return results

    async def _fetch_batch(self, routes: list[str]) -> list[dict]:
        """Busca um lote de rotas com pausa entre requisições."""
        if self.is_bypass_mode:
            headers = dict(self._bypass_headers)
            cookies: dict[str, str] = {}
            proxy = None
        else:
            headers = self._solver.headers
            cookies = self._solver.cookies
            proxy = self._solver.proxy

        async with httpx.AsyncClient(
            cookies=cookies, headers=headers, proxy=proxy
        ) as client:
            results = []
            for i, route in enumerate(routes):
                result = await self.fetch_page(client, route)
                results.append(result)
                if i < len(routes) - 1:
                    await asyncio.sleep(DELAY_BETWEEN_REQUESTS)
            return results

    def print_summary(self) -> None:
        """Imprime um resumo separando páginas limpas, bloqueadas e com erro."""
        print("\n" + "=" * 60)
        print("RESUMO DO SCRAPING")
        print("=" * 60)

        clean = [r for r in self._results if r["status"] == 200 and not r.get("error")]
        blocked = [r for r in self._results if r.get("is_challenge") or r.get("needs_renewal")]
        http_errors = [r for r in self._results if r.get("error") and not r.get("needs_renewal")]

        print(f"  Total de rotas:    {len(self._results)}")
        print(f"  Limpas (sucesso):  {len(clean)}")
        print(f"  Bloqueadas (CF):   {len(blocked)}")
        print(f"  Outros erros:      {len(http_errors)}")
        print()

        for r in self._results:
            if r.get("is_challenge"):
                icon = "CF"
            elif r.get("needs_renewal"):
                icon = "!!"
            elif r.get("error"):
                icon = "!!"
            else:
                icon = "OK"

            size = f"{len(r.get('html', '')):,} chars" if r.get("html") else "-"
            err = f" | {r['error']}" if r.get("error") else ""
            print(f"  [{icon}] {r['url']}  HTTP {r['status']}  ({size}){err}")

        if blocked:
            print(f"\n  >>> {len(blocked)} página(s) vieram com desafio/bloqueio da")
            print("      Cloudflare em vez do conteúdo real. Possíveis causas:")
            print("      - Sessão expirada (cf_clearance venceu)")
            print("      - User-Agent diferente do usado pelo ProofOfBot")
            print("      - IP/exit address diferente do ProofOfBot")

        print("=" * 60)
