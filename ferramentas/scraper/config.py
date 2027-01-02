"""
Configurações do scraper.
Edite este arquivo com seu domínio e rotas.
O token vem da variável de ambiente PROOFOFBOT_TOKEN (ou do arquivo .env).
"""

import os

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
