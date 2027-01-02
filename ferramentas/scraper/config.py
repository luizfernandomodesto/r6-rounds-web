"""
Configurações do scraper.
Edite este arquivo com seu domínio, rotas e token da API.
"""

# ─── ProofOfBot API ──────────────────────────────────────────────────
PROOFOFBOT_API_URL = "https://api.proofofbot.de/v1/solve"
PROOFOFBOT_USAGE_URL = "https://api.proofofbot.de/v1/usage"

# Coloque aqui seu token pessoal gratuito do ProofOfBot.
# Crie uma conta em https://proofofbot.de e copie o token.
# Deixe None para usar sem autenticação (limites menores).
PROOFOFBOT_TOKEN = None  # Ex.: "pb_abc123..."

# ─── Seu site ────────────────────────────────────────────────────────
# Troque pelo seu domínio real protegido pela Cloudflare.
TARGET_BASE_URL = "https://exemplo.com"

# Lista de rotas que você quer raspar. Apenas o path (sem o domínio).
TARGET_ROUTES = [
    "/",
    "/sobre",
    "/blog",
]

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
