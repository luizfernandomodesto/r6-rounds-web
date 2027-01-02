"""Testes do parser dos stats, sem rede e sem instalar nada:  python3 -I ferramentas/scraper/testes.py"""
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from parser import parse  # noqa: E402

SI, KICKOFF, STAGE_1, STAGE_2 = "standalone/six-invitational-2026", "liga/kickoff", "liga/stage-1", "liga/stage-2"
MAPAS = [f"mapa{i}" for i in range(9)]


def numeros(rounds=10, kills=5):
    return [kills, 4, 1, 1, 2, 0, 0, rounds, 1000, rounds, rounds * 0.7, rounds, 1, 0, 0]


def coleta(jogador=None):
    """9 mapas, 10 times e 50 jogadores parados. `jogador`: por mapa, o que a fonte diz de mais um (id 999)."""
    mapas = {}
    for i, mapa in enumerate(MAPAS):
        pessoas = {
            f"id:{t * 5 + j}": {"id": t * 5 + j, "n": f"P{t * 5 + j}", "t": f"Time {t}", "l": f"/logos/{t}.png", "pic": "", "c": {STAGE_1: numeros()}}
            for t in range(10) for j in range(5)
        }
        if jogador and mapa in jogador:
            nome, time, eventos = jogador[mapa]
            pessoas["id:999"] = {"id": 999, "n": nome, "t": f"Time {time}", "l": f"/logos/{time}.png", "pic": "", "c": {e: numeros() for e in eventos}}
        mapas[mapa] = {
            "ok": True,
            "tlData": {"t": {f"Time {t}": {"s": f"time-{t}", "c": {STAGE_1: [[3, 6, 4, 6, 1, 0, 0, 0]]}} for t in range(10)}},
            "plData": {"p": pessoas},
            "opsData": {"ops": {"Ash|Attack": {STAGE_1: [10, 6]}}},
            "banData": {"op": {"Ash": {"a": True, "c": {STAGE_1: 2}}}},
            "siteData": {"sites": {"2F": {STAGE_1: [12, 5]}}, "teams": {"2F": {"Time 1|Attack": {STAGE_1: [6, 3]}}}},
        }
    return {"base_url": "https://fonte.exemplo", "mapas": mapas}


class TimeDoJogador(unittest.TestCase):
    def jogador(self, **vistos):
        return parse(coleta(vistos))["jogadores"]["999"]

    def test_vale_o_evento_mais_recente_e_nao_o_ultimo_mapa(self):
        j = self.jogador(mapa0=("Uva", 2, [KICKOFF, STAGE_2]), mapa1=("Uva", 1, [KICKOFF]))
        self.assertEqual((j["time"], j["logo"]), ("Time 2", "https://fonte.exemplo/logos/2.png"))

    def test_o_six_invitational_e_o_mais_antigo_mesmo_vindo_por_ultimo(self):
        # no mapa0 a fonte mostra o time do SI, embora ele tenha jogado o stage-2 ali
        j = self.jogador(mapa0=("Uva", 1, [STAGE_2, SI]), mapa1=("Uva", 2, [KICKOFF, STAGE_1]), mapa2=("Uva", 1, [SI]))
        self.assertEqual(j["time"], "Time 2")

    def test_evento_desconhecido_conta_como_o_mais_recente_e_avisa(self):
        resultado = parse(coleta({"mapa0": ("Uva", 3, [STAGE_2, "standalone/novo-major"]), "mapa1": ("Uva", 1, [STAGE_2])}))
        self.assertEqual(resultado["jogadores"]["999"]["time"], "Time 3")
        self.assertTrue(any("novo-major" in a for a in resultado["avisos"]))

    def test_o_six_invitational_de_qualquer_ano_abre_a_temporada(self):
        si_27 = "standalone/six-invitational-2027"
        resultado = parse(coleta({"mapa0": ("Uva", 1, [KICKOFF, si_27]), "mapa1": ("Uva", 2, [KICKOFF, STAGE_1])}))
        self.assertEqual(resultado["jogadores"]["999"]["time"], "Time 2")
        self.assertFalse(any("ORDEM_DOS_EVENTOS" in a for a in resultado["avisos"]))
        # com o de dois anos na fonte, o segundo acabou de acontecer
        j = self.jogador(mapa0=("Uva", 1, [STAGE_2, SI]), mapa1=("Uva", 3, [STAGE_2, si_27]), mapa2=("Uva", 2, [STAGE_2]))
        self.assertEqual(j["time"], "Time 3")

    def test_jogador_sem_time_nao_vira_null(self):
        raw = coleta({"mapa0": ("Uva", 1, [STAGE_1])})
        raw["mapas"]["mapa0"]["plData"]["p"]["id:999"].update(t=None, n=None)
        j = parse(raw)["jogadores"]["999"]
        self.assertEqual((j["nome"], j["time"], j["logo"]), ("", "", ""))

    def test_no_empate_vale_o_time_de_mais_mapas(self):
        j = self.jogador(mapa0=("Uva", 1, [STAGE_1]), mapa1=("Uva", 1, [STAGE_1]), mapa2=("Uva", 2, [STAGE_1]))
        self.assertEqual(j["time"], "Time 1")

    def test_quem_mudou_de_nome_e_um_jogador_so_com_o_nome_novo(self):
        resultado = parse(coleta({"mapa0": ("Novo", 1, [STAGE_2]), "mapa1": ("Velho", 1, [KICKOFF])}))
        self.assertEqual(resultado["meta"]["total_jogadores"], 51)
        j = resultado["jogadores"]["999"]
        self.assertEqual((j["nome"], sorted(j["mapas"])), ("Novo", ["mapa0", "mapa1"]))

    def test_a_logo_e_sempre_a_do_time_mostrado(self):
        resultado = parse(coleta({"mapa0": ("Uva", 1, [KICKOFF]), "mapa1": ("Uva", 2, [STAGE_1])}))
        for j in resultado["jogadores"].values():
            self.assertEqual(j["logo"], resultado["times"][j["time"]]["logo"])


class Sanidade(unittest.TestCase):
    def test_para_se_faltar_um_mapa_ou_um_bloco(self):
        sem_mapa, sem_bomb = coleta(), coleta()
        sem_mapa["mapas"]["mapa0"] = {"ok": False, "error": "HTTP 500"}
        sem_bomb["mapas"]["mapa0"]["siteData"] = {"sites": {}}
        for raw in (sem_mapa, sem_bomb):
            with self.assertRaises(SystemExit):
                parse(raw)
        self.assertEqual(len(parse(sem_mapa, aceitar_queda=True)["meta"]["mapas"]), 8)

    def test_com_um_mapa_a_mais_na_lista_os_nove_de_antes_nao_bastam(self):
        raw = coleta()
        raw["mapas"]["mapa9"] = {"ok": False, "error": "HTTP 500"}
        with self.assertRaises(SystemExit):
            parse(raw)

    def test_as_contas_de_times_e_bombs(self):
        r = parse(coleta())
        self.assertEqual(r["times"]["Time 1"]["mapas"]["mapa0"][STAGE_1]["total_rounds"], 12)
        bomb = r["bombsites"]["mapa0"]["2F"]
        self.assertEqual((bomb["global"][STAGE_1]["atk_wins"], bomb["global"][STAGE_1]["def_wins"]), (7, 5))
        self.assertEqual(bomb["por_time"]["Time 1"][STAGE_1]["Attack"]["wins"], 3)


if __name__ == "__main__":
    unittest.main()
