"""
Módulo responsável por resolver o Managed Challenge da Cloudflare
via ProofOfBot API e manter a sessão ativa.
"""

import time
import httpx
from config import (
    PROOFOFBOT_API_URL,
    PROOFOFBOT_TOKEN,
    PROXY_CONFIG,
    TARGET_BASE_URL,
    MAX_SOLVE_RETRIES,
    SOLVE_RETRY_DELAY,
    SESSION_MAX_AGE_SECONDS,
)


class ProofOfBotError(Exception):
    """Erro na comunicação com a API do ProofOfBot."""


class ChallengeSolver:
    def __init__(self):
        self._cookies: dict[str, str] = {}
        self._headers: dict[str, str] = {}
        self._user_agent: str = ""
        self._proxy: str | None = None
        self._solved_at: float = 0

    @property
    def is_expired(self) -> bool:
        if self._solved_at == 0:
            return True
        return (time.time() - self._solved_at) > SESSION_MAX_AGE_SECONDS

    @property
    def cookies(self) -> dict[str, str]:
        return dict(self._cookies)

    @property
    def headers(self) -> dict[str, str]:
        return dict(self._headers)

    @property
    def proxy(self) -> str | None:
        return self._proxy

    def _build_api_headers(self) -> dict[str, str]:
        h = {"Content-Type": "application/json"}
        if PROOFOFBOT_TOKEN:
            h["Authorization"] = f"Bearer {PROOFOFBOT_TOKEN}"
        return h

    def solve(self) -> None:
        """
        Resolve o Managed Challenge e armazena cookies/headers.
        Tenta até MAX_SOLVE_RETRIES vezes.
        """
        last_error = None

        for attempt in range(1, MAX_SOLVE_RETRIES + 1):
            try:
                self._do_solve(attempt)
                return
            except ProofOfBotError as e:
                last_error = e
                print(f"  [!] Tentativa {attempt}/{MAX_SOLVE_RETRIES} falhou: {e}")
                if attempt < MAX_SOLVE_RETRIES:
                    print(f"  ... aguardando {SOLVE_RETRY_DELAY}s antes de tentar novamente")
                    time.sleep(SOLVE_RETRY_DELAY)

        raise ProofOfBotError(
            f"Falha ao resolver desafio após {MAX_SOLVE_RETRIES} tentativas. "
            f"Último erro: {last_error}"
        )

    def _do_solve(self, attempt: int) -> None:
        print(f"\n[*] Resolvendo Managed Challenge (tentativa {attempt})...")
        print(f"    URL alvo: {TARGET_BASE_URL}")

        payload: dict = {"url": TARGET_BASE_URL}

        if PROXY_CONFIG:
            payload["proxy"] = PROXY_CONFIG
            print(f"    Proxy enviado à API: {PROXY_CONFIG['type']}://{PROXY_CONFIG['host']}:{PROXY_CONFIG['port']}")
        else:
            print("    [!] Nenhum proxy configurado (PROXY_HOST/PROXY_PORT).")
            print("        A API pode rejeitar a requisição sem proxy.")

        with httpx.Client(timeout=60) as client:
            resp = client.post(
                PROOFOFBOT_API_URL,
                json=payload,
                headers=self._build_api_headers(),
            )

        # ── Erros da API do ProofOfBot (HTTP da própria API) ─────────
        # IMPORTANTE: este é o status da API, NÃO do seu site.
        api_status = resp.status_code
        print(f"    [API ProofOfBot] HTTP {api_status}")

        if api_status == 401:
            raise ProofOfBotError(
                "Token inválido ou ausente. Configure PROOFOFBOT_TOKEN "
                "na variável de ambiente ou no arquivo .env."
            )
        if api_status == 429:
            raise ProofOfBotError(
                "Rate limit da API ProofOfBot atingido. Aguarde um pouco ou "
                "verifique seu plano em https://proofofbot.de."
            )
        if api_status >= 500:
            raise ProofOfBotError(
                f"Erro interno do ProofOfBot (HTTP {api_status}). "
                "Tente novamente mais tarde."
            )
        if api_status != 200:
            raise ProofOfBotError(
                f"Resposta inesperada da API (HTTP {api_status}): "
                f"{resp.text[:300]}"
            )

        data = resp.json()

        # ── Checar target_status (HTTP da página alvo) ───────────────
        # IMPORTANTE: este é o status do SEU site, retornado dentro do
        # JSON do ProofOfBot. É diferente do api_status acima.
        target_status = data.get("target_status")
        if target_status is not None:
            print(f"    [Página alvo] HTTP {target_status}")
        if target_status and target_status >= 400:
            raise ProofOfBotError(
                f"A API resolveu o desafio, mas seu site retornou HTTP "
                f"{target_status}. Verifique se TARGET_BASE_URL está correto."
            )

        # ── Extrair cookies e headers ────────────────────────────────
        solution = data.get("solution", data)

        raw_cookies = solution.get("cookies", {})
        if isinstance(raw_cookies, list):
            cookies = {}
            for c in raw_cookies:
                if isinstance(c, dict) and "name" in c:
                    cookies[c["name"]] = c.get("value", "")
        else:
            cookies = raw_cookies

        cleared = solution.get("cleared", data.get("cleared", False))

        if not cookies and not cleared:
            raise ProofOfBotError(
                "A API não retornou cookies nem 'cleared'. Resposta: "
                + str(data)[:300]
            )

        if not cookies and cleared:
            print("    [Sessão] Site não exigiu Managed Challenge (cleared=True, sem cookies)")

        self._cookies = cookies

        # O User-Agent DEVE ser o mesmo que o ProofOfBot usou para
        # resolver o desafio. O cf_clearance está vinculado a ele.
        self._user_agent = solution.get("user_agent", solution.get("userAgent", ""))
        self._headers = {}
        if self._user_agent:
            self._headers["User-Agent"] = self._user_agent
            print(f"    [Sessão] User-Agent vinculado: {self._user_agent[:80]}...")
        else:
            print("    [Sessão] Nenhum User-Agent retornado (usando padrão do httpx)")

        # Headers extras (ex.: proxy/exit address, se aplicável)
        raw_headers = solution.get("headers", {})
        if isinstance(raw_headers, list):
            extra_headers = {}
            for item in raw_headers:
                if isinstance(item, (list, tuple)) and len(item) >= 2:
                    extra_headers[item[0]] = item[1]
                elif isinstance(item, dict) and "name" in item:
                    extra_headers[item["name"]] = item.get("value", "")
        else:
            extra_headers = raw_headers
        if extra_headers:
            self._headers.update(extra_headers)
            print(f"    [Sessão] Headers extras aplicados: {list(extra_headers.keys())}")

        # Proxy para scraping — o tráfego deve sair pelo mesmo IP que o
        # ProofOfBot usou. Prioridade:
        #   1. URL de proxy retornada pela API (solution.proxy / proxy_url)
        #   2. PROXY_CONFIG que você configurou no .env
        #   3. None → httpx usa IP local (pode dar 403)
        api_proxy = (
            solution.get("proxy")
            or solution.get("proxy_url")
            or solution.get("proxyUrl")
        )
        if isinstance(api_proxy, str) and api_proxy.startswith(("http", "socks")):
            self._proxy = api_proxy
            print(f"    [Sessão] Proxy (da API): {self._proxy}")
        elif PROXY_CONFIG:
            pc = PROXY_CONFIG
            auth = ""
            if pc.get("username"):
                auth = pc["username"]
                if pc.get("password"):
                    auth += f":{pc['password']}"
                auth += "@"
            self._proxy = f"{pc['type']}://{auth}{pc['host']}:{pc['port']}"
            print(f"    [Sessão] Proxy (do .env): {self._proxy}")
        else:
            self._proxy = None
            print("    [Sessão] Sem proxy (usando IP local — pode dar 403)")

        self._solved_at = time.time()
        print(f"[OK] Desafio resolvido! Cookies: {list(self._cookies.keys())}")

    def ensure_valid_session(self) -> None:
        """Resolve o desafio se a sessão expirou ou nunca foi criada."""
        if self.is_expired:
            print("[*] Sessão expirada ou inexistente, renovando...")
            self.solve()
