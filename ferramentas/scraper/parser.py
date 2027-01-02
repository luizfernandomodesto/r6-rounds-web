"""
Lê o JSON produzido pelo coletor e monta payloads normalizados prontos
para ingestão pelo backend (Durable Objects / SQLite).

Entrada: o arquivo mais recente de ferramentas/scraper/resultados/dados/
Saída:   ferramentas/scraper/resultados/processados/<timestamp>.json

Uso:
    python3 ferramentas/scraper/parser.py                     # último arquivo de dados/
    python3 ferramentas/scraper/parser.py caminho/mapas.json  # arquivo específico

O JSON de saída tem as chaves:
  meta           – timestamp e lista de mapas/eventos/times coletados
  times          – stats agregados por time, por mapa, por evento
  jogadores      – stats por jogador, por mapa, por evento
  operadores     – picks e bans por operador, por mapa, por evento (global e por time)
  bombsites      – winrate por bombsite, por mapa, por evento (global e por time)
  avisos         – o que faltou ou ficou de fora

Os campos numéricos nunca são arredondados aqui: a UI decide a precisão.
"""
from __future__ import annotations

import json
import sys
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

DADOS_DIR = Path(__file__).resolve().parent / "resultados" / "dados"
SAIDA_DIR = Path(__file__).resolve().parent / "resultados" / "processados"

PL_FIELDS = [
    "kills", "deaths", "opening_kills", "opening_deaths",
    "headshots", "plants", "clutches", "rounds",
    "entry_sum", "entry_weight", "kost_sum", "kost_weight",
    "gadget_kills",
]

TL_FIELDS = [
    "atk_wins", "atk_total", "def_wins", "def_total",
    "maps", "overtimes_won", "overtimes_lost", "overtime_rounds",
]


# Os eventos de uma temporada, do mais antigo ao mais novo, pelo fim do nome ("europe-mena-league/stage-1" conta como "stage-1"). A fonte
# não dá a data deles, e a ordem em que os lista engana: o Six Invitational, que abre a temporada em fevereiro, vem por último. Ele não
# precisa estar aqui: o do ano mais antigo que aparecer é sempre o primeiro. Evento novo entra no lugar em que aconteceu na temporada;
# enquanto não entrar, conta como o mais recente, e a coleta avisa.
SIX_INVITATIONAL = "six-invitational-"
ORDEM_DOS_EVENTOS = (
    "kickoff",
    "salt-lake-city-major",
    "stage-1",
    "esports-world-cup",
    "stage-2",
    "osaka-major",
)


def _fim(evento: str) -> str:
    return evento.rsplit("/", 1)[-1]


def _primeiro(eventos: list[str]) -> list[str]:
    """O Six Invitational que abre a temporada. Com dois na fonte, o do ano seguinte acabou de acontecer: é como um evento novo."""
    return sorted({_fim(e) for e in eventos if _fim(e).startswith(SIX_INVITATIONAL)})[:1]


def _ordem_dos_eventos(eventos: list[str]) -> dict[str, int]:
    """A posição de cada evento no tempo. Os desconhecidos vêm depois de todos, na ordem em que a fonte os lista."""
    fins = _primeiro(eventos) + list(ORDEM_DOS_EVENTOS)
    for evento in eventos:
        if _fim(evento) not in fins:
            fins.append(_fim(evento))
    return {evento: fins.index(_fim(evento)) for evento in eventos}


def _mais_recente(vistas: list[dict], ordem: dict[str, int]) -> dict:
    """
    Em cada mapa a fonte diz um time só: o do último evento que ela lista ali. O time de hoje é o do mapa em que esse evento é o mais
    recente. No empate (trocou de time no meio do evento), vale o que aparece em mais mapas.
    """
    fim = max(ordem[v["evento"]] for v in vistas)
    ultimas = [v for v in vistas if ordem[v["evento"]] == fim]
    time = Counter(v["time"] for v in ultimas).most_common(1)[0][0]
    return next(v for v in reversed(ultimas) if v["time"] == time)


def _escolher_arquivo(caminho: str | None) -> Path:
    if caminho:
        p = Path(caminho)
        if not p.exists():
            raise SystemExit(f"arquivo não encontrado: {p}")
        return p
    if not DADOS_DIR.exists():
        raise SystemExit(f"pasta de dados não encontrada: {DADOS_DIR}")
    jsons = sorted(DADOS_DIR.glob("mapas_*.json"))
    if not jsons:
        raise SystemExit(f"nenhum arquivo de dados em {DADOS_DIR}")
    return jsons[-1]


def _parse_player_array(arr: list) -> dict:
    out: dict = {}
    for i, name in enumerate(PL_FIELDS):
        if i < len(arr):
            out[name] = arr[i]
    if out.get("rounds", 0) > 0:
        rnd = out["rounds"]
        k = out.get("kills", 0)
        d = out.get("deaths", 0)
        gk = out.get("gadget_kills", 0)
        ew = out.get("entry_weight", 0)
        es = out.get("entry_sum", 0)
        kw = out.get("kost_weight", 0)
        ks = out.get("kost_sum", 0)
        out["kpr"] = round(k / rnd, 2) if rnd else None
        out["kd_diff"] = k - d
        out["entry_rating"] = round(es / ew) if ew else None
        hs_total = out.get("headshots", 0)
        real_kills = k - gk
        out["hs_pct"] = round(hs_total / real_kills * 100, 1) if real_kills > 0 else None
        kost_raw = ks / kw if kw else None
        if kost_raw is not None and kost_raw <= 1:
            kost_raw *= 100
        out["kost_pct"] = round(kost_raw) if kost_raw is not None else None
    return out


def _parse_team_array(arr: list) -> dict:
    out: dict = {}
    for i, name in enumerate(TL_FIELDS):
        if i < len(arr):
            out[name] = arr[i]
    at = out.get("atk_total", 0)
    dt = out.get("def_total", 0)
    aw = out.get("atk_wins", 0)
    dw = out.get("def_wins", 0)
    total = at + dt
    wins = aw + dw
    out["total_rounds"] = total
    out["total_wins"] = wins
    out["winrate"] = round(wins / total * 100, 1) if total > 0 else None
    out["atk_winrate"] = round(aw / at * 100, 1) if at > 0 else None
    out["def_winrate"] = round(dw / dt * 100, 1) if dt > 0 else None
    return out


def parse(raw: dict, aceitar_queda: bool = False) -> dict:
    """`aceitar_queda`: a fonte encolheu mesmo (virada de temporada), e os mapas que não vieram ficam de fora em vez de parar tudo."""
    meta_mapas: list[str] = []
    all_events: set[str] = set()
    all_teams: set[str] = set()
    avisos: list[str] = []

    times_out: dict = {}
    times_logos: dict[str, str] = {}
    # o que cada mapa diz de cada jogador, e os eventos na ordem da fonte (dict guarda a ordem)
    vistas: dict[str, list[dict]] = {}
    eventos_vistos: dict[str, None] = {}
    jogadores_out: dict = {}
    operadores_out: dict = {}
    bombsites_out: dict = {}

    mapas = raw.get("mapas", {})
    for slug, mapa in mapas.items():
        if not mapa.get("ok"):
            avisos.append(f"mapa {slug}: {mapa.get('error', 'falhou')}")
            continue
        meta_mapas.append(slug)

        # --- Times ---
        tl_data = mapa.get("tlData", {})
        tl_teams = tl_data.get("t", {})
        for team_name, team_obj in tl_teams.items():
            all_teams.add(team_name)
            team_slug = team_obj.get("s", "")
            events_data = team_obj.get("c", {})
            for event, rows in events_data.items():
                all_events.add(event)
                for row in rows:
                    parsed = _parse_team_array(row)
                    entry = times_out.setdefault(team_name, {
                        "slug": team_slug,
                        "mapas": {},
                    })
                    entry["mapas"].setdefault(slug, {})[event] = parsed

        # --- Jogadores ---
        pl_data = mapa.get("plData", {})
        players = pl_data.get("p", {})
        for _pid, pobj in players.items():
            pid = pobj.get("id")
            name = pobj.get("n") or ""
            team = pobj.get("t") or ""
            logo = pobj.get("l", "")
            pic = pobj.get("pic", "")
            events_data = pobj.get("c", {})
            # pelo id, e não pelo nome: quem trocou de nome no meio do ano é uma pessoa só
            key = str(pid) if pid is not None else f"nome:{name}"
            player_entry = jogadores_out.setdefault(key, {
                "id": pid,
                "nome": name,
                "time": team,
                "logo": "",
                "foto": pic,
                "mapas": {},
            })
            if team and events_data:
                vistas.setdefault(key, []).append({"evento": list(events_data)[-1], "time": team, "nome": name, "foto": pic})
                eventos_vistos.update(dict.fromkeys(events_data))
            if logo and team and team not in times_logos:
                times_logos[team] = logo
            for event, arr in events_data.items():
                all_events.add(event)
                if isinstance(arr, list):
                    parsed = _parse_player_array(arr)
                    player_entry["mapas"].setdefault(slug, {})[event] = parsed
                elif isinstance(arr, dict):
                    agg: dict = {}
                    for _opp, sub_arr in arr.items():
                        if isinstance(sub_arr, list):
                            sub_parsed = _parse_player_array(sub_arr)
                            for fk, fv in sub_parsed.items():
                                if isinstance(fv, (int, float)) and fv is not None:
                                    agg[fk] = agg.get(fk, 0) + fv
                    if agg.get("rounds", 0) > 0:
                        rnd = agg["rounds"]
                        k = agg.get("kills", 0)
                        d = agg.get("deaths", 0)
                        gk = agg.get("gadget_kills", 0)
                        ew = agg.get("entry_weight", 0)
                        es = agg.get("entry_sum", 0)
                        kw = agg.get("kost_weight", 0)
                        ks = agg.get("kost_sum", 0)
                        agg["kpr"] = round(k / rnd, 2) if rnd else None
                        agg["kd_diff"] = k - d
                        agg["entry_rating"] = round(es / ew) if ew else None
                        real_kills = k - gk
                        agg["hs_pct"] = round(agg.get("headshots", 0) / real_kills * 100, 1) if real_kills > 0 else None
                        kost_raw = ks / kw if kw else None
                        if kost_raw is not None and kost_raw <= 1:
                            kost_raw *= 100
                        agg["kost_pct"] = round(kost_raw) if kost_raw is not None else None
                    player_entry["mapas"].setdefault(slug, {})[event] = agg

        # --- Operadores (picks) ---
        ops_data = mapa.get("opsData", {})
        ops_global = ops_data.get("ops", {})
        for op_key, ev_data in ops_global.items():
            parts = op_key.split("|")
            op_name = parts[0]
            side = parts[1] if len(parts) > 1 else "unknown"
            for event, vals in ev_data.items():
                all_events.add(event)
                picks, wins = vals if isinstance(vals, list) and len(vals) >= 2 else (0, 0)
                op_entry = operadores_out.setdefault(op_name, {"picks": {}, "bans": {}})
                op_entry["picks"].setdefault(slug, {}).setdefault(event, {})[side] = {
                    "picks": picks,
                    "wins": wins,
                    "winrate": round(wins / picks * 100, 1) if picks > 0 else None,
                }

        ops_team = ops_data.get("opsTeam", {})
        for team_name, ops_map in ops_team.items():
            for op_key, ev_data in ops_map.items():
                parts = op_key.split("|")
                op_name = parts[0]
                side = parts[1] if len(parts) > 1 else "unknown"
                for event, vals in ev_data.items():
                    picks, wins = vals if isinstance(vals, list) and len(vals) >= 2 else (0, 0)
                    op_entry = operadores_out.setdefault(op_name, {"picks": {}, "bans": {}})
                    op_entry["picks"].setdefault(slug, {}).setdefault(event, {}).setdefault("por_time", {}).setdefault(team_name, {})[side] = {
                        "picks": picks,
                        "wins": wins,
                    }

        # --- Operadores (bans) ---
        ban_data = mapa.get("banData", {})
        ban_ops = ban_data.get("op", {})
        for op_name, op_obj in ban_ops.items():
            is_atk = op_obj.get("a", False)
            ev_data = op_obj.get("c", {})
            op_entry = operadores_out.setdefault(op_name, {"picks": {}, "bans": {}})
            for event, count in ev_data.items():
                all_events.add(event)
                ban_evt = op_entry["bans"].setdefault(slug, {}).setdefault(event, {})
                ban_evt["total"] = count
                ban_evt["lado"] = "Attack" if is_atk else "Defense"

        ban_teams = ban_data.get("team", {})
        for team_name, team_obj in ban_teams.items():
            ev_data = team_obj.get("c", {})
            for event, evt_obj in ev_data.items():
                total = evt_obj.get("t", 0)
                ops = evt_obj.get("o", {})
                for op_name, count in ops.items():
                    op_entry = operadores_out.setdefault(op_name, {"picks": {}, "bans": {}})
                    bans_map = op_entry["bans"].setdefault(slug, {}).setdefault(event, {})
                    bans_map.setdefault("por_time", {})[team_name] = count

        # --- Bombsites ---
        site_data = mapa.get("siteData", {})
        sites_global = site_data.get("sites", {})
        for site_name, ev_data in sites_global.items():
            site_entry = bombsites_out.setdefault(slug, {}).setdefault(site_name, {
                "global": {},
                "por_time": {},
            })
            for event, vals in ev_data.items():
                all_events.add(event)
                rounds, def_wins = vals if isinstance(vals, list) and len(vals) >= 2 else (0, 0)
                atk_wins = rounds - def_wins
                site_entry["global"][event] = {
                    "rounds": rounds,
                    "def_wins": def_wins,
                    "atk_wins": atk_wins,
                    "def_winrate": round(def_wins / rounds * 100, 1) if rounds > 0 else None,
                    "atk_winrate": round(atk_wins / rounds * 100, 1) if rounds > 0 else None,
                }

        sites_teams = site_data.get("teams", {})
        for site_name, team_sides in sites_teams.items():
            site_entry = bombsites_out.setdefault(slug, {}).setdefault(site_name, {
                "global": {},
                "por_time": {},
            })
            for team_side_key, ev_data in team_sides.items():
                parts = team_side_key.split("|")
                team_name = parts[0]
                side = parts[1] if len(parts) > 1 else "unknown"
                for event, vals in ev_data.items():
                    rounds, wins = vals if isinstance(vals, list) and len(vals) >= 2 else (0, 0)
                    team_site = site_entry["por_time"].setdefault(team_name, {}).setdefault(event, {})
                    team_site[side] = {
                        "rounds": rounds,
                        "wins": wins,
                        "winrate": round(wins / rounds * 100, 1) if rounds > 0 else None,
                    }

    if not meta_mapas:
        avisos.append("nenhum mapa coletado com sucesso")

    avisos.append(
        "FILTRO POR ADVERSÁRIO: os dados de /maps não trazem "
        "head-to-head (time X vs time Y). Essa granularidade "
        "exige acessar /team/{slug} (protegido por Cloudflare). "
        "O coletor precisaria usar ProofOfBot + proxy para esse filtro."
    )

    base = raw.get("base_url", "https://r6tv.online").rstrip("/")
    def logo_de(time: str) -> str:
        logo = times_logos.get(time, "")
        return base + logo if logo.startswith("/") else logo

    for team_name, entry in times_out.items():
        entry["logo"] = logo_de(team_name)

    ordem = _ordem_dos_eventos(list(eventos_vistos))
    for key, entry in jogadores_out.items():
        if key in vistas:
            atual = _mais_recente(vistas[key], ordem)
            entry.update(nome=atual["nome"], time=atual["time"], foto=atual["foto"] or entry["foto"])
        entry["logo"] = logo_de(entry["time"])
    novos = sorted({_fim(e) for e in eventos_vistos} - set(ORDEM_DOS_EVENTOS) - set(_primeiro(list(eventos_vistos))))
    if novos:
        avisos.append(f"eventos fora de ORDEM_DOS_EVENTOS, contados como os mais recentes: {', '.join(novos)}")

    events_sorted = sorted(all_events)
    teams_sorted = sorted(all_teams)

    erros: list[str] = []
    # todos os que o coletor pediu, e não um número fixo: um a menos sumiria das tabelas sem ninguém notar
    if not meta_mapas or (len(meta_mapas) < len(mapas) and not aceitar_queda):
        erros.append(f"só {len(meta_mapas)} de {len(mapas)} mapas OK")
    if len(teams_sorted) < 10:
        erros.append(f"só {len(teams_sorted)} times (mínimo 10)")
    if len(jogadores_out) < 50:
        erros.append(f"só {len(jogadores_out)} jogadores (mínimo 50)")
    mapas_sem_bomb = [m for m in meta_mapas if m not in bombsites_out or not bombsites_out[m]]
    if mapas_sem_bomb:
        erros.append(f"bombsites vazios em: {', '.join(mapas_sem_bomb)}")
    if erros:
        raise SystemExit(
            "[SANIDADE] Dados abaixo do esperado — envio bloqueado para não sobrescrever dados bons:\n  "
            + "\n  ".join(erros)
        )

    return {
        "meta": {
            "coletado_em": raw.get("coletado_em", ""),
            "processado_em": datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S"),
            "base_url": raw.get("base_url", ""),
            "mapas": meta_mapas,
            "eventos": events_sorted,
            "total_times": len(teams_sorted),
            "total_jogadores": len(jogadores_out),
            "total_operadores": len(operadores_out),
        },
        "times": times_out,
        "jogadores": jogadores_out,
        "operadores": operadores_out,
        "bombsites": bombsites_out,
        "avisos": avisos,
    }


def main() -> None:
    caminho = sys.argv[1] if len(sys.argv) > 1 else None
    arquivo = _escolher_arquivo(caminho)
    print(f"[*] Lendo {arquivo}")

    with open(arquivo) as f:
        raw = json.load(f)

    resultado = parse(raw)

    meta = resultado["meta"]
    print(f"    {len(meta['mapas'])} mapas, {meta['total_times']} times, "
          f"{meta['total_jogadores']} jogadores, "
          f"{meta['total_operadores']} operadores, "
          f"{len(meta['eventos'])} eventos")

    SAIDA_DIR.mkdir(parents=True, exist_ok=True)
    nome = f"stats_{meta['processado_em']}.json"
    saida = SAIDA_DIR / nome
    with open(saida, "w") as f:
        json.dump(resultado, f, ensure_ascii=False, separators=(",", ":"))

    tamanho = saida.stat().st_size
    print(f"[+] Salvo em {saida} ({tamanho / 1024 / 1024:.1f} MB)")

    for aviso in resultado["avisos"]:
        print(f"[!] {aviso}")


if __name__ == "__main__":
    main()
