"""
Configurações do scraper.
Edite este arquivo com seu domínio e rotas.
O token vem da variável de ambiente PROOFOFBOT_TOKEN (ou do arquivo .env).
"""

import os
from pathlib import Path

# ─── Carrega .env automaticamente (se existir) ──────────────────────
# Funciona sem instalar nenhuma lib extra.
# Crie o arquivo .env nesta mesma pasta (veja .env.example).
_env_file = Path(__file__).parent / ".env"
if _env_file.is_file():
    for _line in _env_file.read_text().splitlines():
        _line = _line.strip()
        if not _line or _line.startswith("#") or "=" not in _line:
            continue
        _key, _, _val = _line.partition("=")
        os.environ.setdefault(_key.strip(), _val.strip())

# ─── ProofOfBot API ──────────────────────────────────────────────────
PROOFOFBOT_API_URL = "https://api.proofofbot.de/v1/solve"
PROOFOFBOT_USAGE_URL = "https://api.proofofbot.de/v1/usage"

# O token é lido da variável de ambiente PROOFOFBOT_TOKEN.
# Para configurar, crie um arquivo .env nesta pasta com:
#   PROOFOFBOT_TOKEN=pb_abc123...
# Ou exporte no terminal:
#   export PROOFOFBOT_TOKEN=pb_abc123...
# Sem token a API funciona com limites menores.
PROOFOFBOT_TOKEN = os.getenv("PROOFOFBOT_TOKEN")

# ─── Proxy de saída (OBRIGATÓRIO) ───────────────────────────────────
# A API do ProofOfBot exige que VOCÊ forneça um proxy residencial/datacenter
# para resolver o desafio. Eles não têm proxies embutidos.
# Configure via variáveis de ambiente ou .env:
#   PROXY_TYPE=http            (http ou socks5)
#   PROXY_HOST=proxy.exemplo.com
#   PROXY_PORT=8080
#   PROXY_USERNAME=user        (opcional, se o proxy pedir auth)
#   PROXY_PASSWORD=pass        (opcional)
PROXY_CONFIG = None
_proxy_host = os.getenv("PROXY_HOST")
_proxy_port = os.getenv("PROXY_PORT")
if _proxy_host and _proxy_port:
    PROXY_CONFIG = {
        "type": os.getenv("PROXY_TYPE", "http"),
        "host": _proxy_host,
        "port": int(_proxy_port),
    }
    _proxy_user = os.getenv("PROXY_USERNAME")
    _proxy_pass = os.getenv("PROXY_PASSWORD")
    if _proxy_user:
        PROXY_CONFIG["username"] = _proxy_user
    if _proxy_pass:
        PROXY_CONFIG["password"] = _proxy_pass

# ─── Modo direto (bypass via header secreto na WAF) ─────────────────
# Se o site é SEU, crie uma regra "Skip" na Cloudflare que libera
# requisições com um header secreto. Formato: "NomeHeader: valor"
# Ex.: SCRAPER_BYPASS_HEADER=X-My-Scraper: chave-secreta-123
# Quando definido, o scraper pula o ProofOfBot e envia o header direto.
SCRAPER_BYPASS_HEADER = os.getenv("SCRAPER_BYPASS_HEADER")

# ─── Seu site ────────────────────────────────────────────────────────
# Troque pelo seu domínio real protegido pela Cloudflare.
TARGET_BASE_URL = os.getenv("TARGET_BASE_URL", "https://exemplo.com")

# Lista de rotas que você quer raspar. Apenas o path (sem o domínio).
TARGET_ROUTES = [
    "/",
    "/sobre",
    "/blog",
]

# Rotas para teste rápido (use --test no main.py para rodar só estas).
TEST_ROUTES = ["/"]

# ─── Controle de ritmo (rate limit gentil) ───────────────────────────
# Máximo de requisições simultâneas ao SEU servidor.
MAX_CONCURRENT_REQUESTS = 3

# Pausa em segundos ENTRE cada requisição (respeita seu servidor).
DELAY_BETWEEN_REQUESTS = 1.5

# Tempo máximo de espera por uma resposta (segundos).
REQUEST_TIMEOUT = 30

# ─── Sessão / renovação ─────────────────────────────────────────────
# Tempo em segundos antes de considerar a sessão expirada e resolver
# o desafio novamente. O cf_clearance dura ~30 min em geral.
SESSION_MAX_AGE_SECONDS = 25 * 60  # 25 minutos (margem de segurança)

# Máximo de tentativas ao resolver o desafio.
MAX_SOLVE_RETRIES = 3

# Pausa entre tentativas de resolver o desafio (segundos).
SOLVE_RETRY_DELAY = 5
