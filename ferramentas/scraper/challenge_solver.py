"""
Módulo responsável por resolver o Managed Challenge da Cloudflare
via ProofOfBot API e manter a sessão ativa.
"""

import time
import httpx
from config import (
    PROOFOFBOT_API_URL,
    PROOFOFBOT_TOKEN,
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

        payload = {"url": TARGET_BASE_URL}

        with httpx.Client(timeout=60) as client:
            resp = client.post(
                PROOFOFBOT_API_URL,
                json=payload,
                headers=self._build_api_headers(),
            )

        # ── Erros da API do ProofOfBot (HTTP da própria API) ─────────
        if resp.status_code == 401:
            raise ProofOfBotError(
                "Token inválido ou ausente. Verifique PROOFOFBOT_TOKEN em config.py."
            )
        if resp.status_code == 429:
            raise ProofOfBotError(
                "Rate limit da API ProofOfBot atingido. Aguarde um pouco ou "
                "verifique seu plano em https://proofofbot.de."
            )
        if resp.status_code >= 500:
            raise ProofOfBotError(
                f"Erro interno do ProofOfBot (HTTP {resp.status_code}). "
                "Tente novamente mais tarde."
            )
        if resp.status_code != 200:
            raise ProofOfBotError(
                f"Resposta inesperada da API (HTTP {resp.status_code}): "
                f"{resp.text[:300]}"
            )

        data = resp.json()

        # ── Checar target_status (HTTP da página alvo) ───────────────
        target_status = data.get("target_status")
        if target_status and target_status >= 400:
            raise ProofOfBotError(
                f"A página alvo retornou HTTP {target_status}. "
                "O desafio pode ter sido resolvido, mas o servidor respondeu "
                "com erro. Verifique se TARGET_BASE_URL está correto."
            )

        # ── Extrair cookies e headers ────────────────────────────────
        solution = data.get("solution", data)

        cookies = solution.get("cookies", {})
        if not cookies:
            raise ProofOfBotError(
                "A API não retornou cookies. Resposta: " + str(data)[:300]
            )

        self._cookies = cookies
        self._user_agent = solution.get("user_agent", solution.get("userAgent", ""))
        self._headers = {"User-Agent": self._user_agent} if self._user_agent else {}

        # Alguns responses trazem headers extras necessários
        extra_headers = solution.get("headers", {})
        self._headers.update(extra_headers)

        self._solved_at = time.time()
        print(f"[OK] Desafio resolvido! Cookies obtidos: {list(self._cookies.keys())}")

    def ensure_valid_session(self) -> None:
        """Resolve o desafio se a sessão expirou ou nunca foi criada."""
        if self.is_expired:
            print("[*] Sessão expirada ou inexistente, renovando...")
            self.solve()
