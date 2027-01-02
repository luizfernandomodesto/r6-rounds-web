"""
Consulta o uso/limites da sua conta no ProofOfBot.
Execute diretamente:  python usage.py
"""

import os
from pathlib import Path

# Carrega .env antes de importar config (mesmo mecanismo do main.py).
_env_file = Path(__file__).parent / ".env"
if _env_file.is_file():
    for line in _env_file.read_text().splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, value = line.partition("=")
        os.environ.setdefault(key.strip(), value.strip())

import httpx
from config import PROOFOFBOT_USAGE_URL, PROOFOFBOT_TOKEN


def check_usage() -> None:
    """
    Consulta GET /v1/usage para ver quantas resoluções restam
    no seu plano gratuito (ou pago).
    """
    headers = {}
    if PROOFOFBOT_TOKEN:
        headers["Authorization"] = f"Bearer {PROOFOFBOT_TOKEN}"
    else:
        print("[!] PROOFOFBOT_TOKEN não configurado.")
        print("    Crie um arquivo .env com: PROOFOFBOT_TOKEN=pb_seu_token")
        print("    Sem token, a API pode não retornar dados de uso.\n")

    print("[*] Consultando uso da API ProofOfBot...")

    try:
        with httpx.Client(timeout=15) as client:
            resp = client.get(PROOFOFBOT_USAGE_URL, headers=headers)
    except httpx.RequestError as e:
        print(f"[ERRO] Falha na conexão: {e}")
        return

    if resp.status_code == 401:
        print("[ERRO] Token inválido. Verifique PROOFOFBOT_TOKEN em config.py.")
        return

    if resp.status_code != 200:
        print(f"[ERRO] HTTP {resp.status_code}: {resp.text[:300]}")
        return

    data = resp.json()
    print("\n--- Uso da API ProofOfBot ---")
    for key, value in data.items():
        print(f"  {key}: {value}")
    print("----------------------------\n")


if __name__ == "__main__":
    check_usage()
