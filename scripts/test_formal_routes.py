"""Replay eight published journeys through the formal service.
使用正式规划服务复验八组已发布行程。
"""

import os
from contextlib import closing
import json
import unittest
from pathlib import Path
from unittest.mock import patch

from route_fixture import RouteFixture, parse_records, verify_packages
from player_entity_read_model import connect_read_only, load_entity, search_entities
from routing.graph import RouteGraph
from routing.planner import plan_route


class PublishedRoutes(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.fixture = RouteFixture(Path(os.environ['INSTALLED']))

    def journey(self, start, target, conditions, packages, transitions, *, layer="legacy"):
        result = self.fixture.request(start, target, conditions)
        self.assertEqual(result["status"], "ok")
        self.assertFalse(result["simulated"])
        nav = result["navigation"]
        self.assertEqual((nav["nodes"][0], nav["nodes"][-1]), (start, target))
        self.assertEqual(len(nav["nodes"]), len(nav["edges"]) + 1)
        self.assertEqual({self.fixture.context.graph.node(n)["layer"] for n in nav["nodes"]}, {layer})
        edges = []
        for i, step in enumerate(nav["edges"]):
            edge = self.fixture.context.graph.get_edge(step["edgeId"])
            self.assertEqual([edge["from"], edge["to"]], nav["nodes"][i:i + 2])
            self.assertEqual([step["fromNodeId"], step["toNodeId"]], nav["nodes"][i:i + 2])
            edges.append(edge)
        self.assertEqual([e["transitionType"] for e in edges], transitions.split())
        self.assertEqual({self.fixture.owners[e["id"]] for e in edges}, set(packages.split()))
        return edges

    def blocked(self, start, target, active, missing):
        result = self.fixture.request(start, target, active)
        self.assertEqual(result["status"], "unreachable")
        self.assertEqual(result["navigation"]["edges"], [])
        self.assertEqual(result["navigation"]["nodes"], [start])
        self.assertEqual(result["mapDisplay"]["segments"], [])
        report = result["explanation"]
        self.assertTrue(report["complete"])
        self.assertEqual(report["category"], "condition_unknown")
        self.assertCountEqual([item["id"] for item in report["items"]], missing)

    def test_recipe_and_names_exclude_authors_file_paths(self):
        path = self.fixture.artifact(".local-work/read-model/player-entity-read-model.sqlite3")
        with closing(connect_read_only(path)) as db:
            hits, total, _ = search_entities(db, "Ainsel River Main", limit=80)
            self.assertTrue(total and hits)
            self.assertNotIn("repo://", str(hits))
            for entity_id in ("grace_ainsel_river_main", "item_redmane_fire_pot"):
                entity, key, _ = load_entity(db, entity_id)
                self.assertEqual(key, entity_id)
                self.assertNotIn("repo://", str(entity))
                if entity_id == "item_redmane_fire_pot":
                    recipe = next(r["craftRecipe"] for r in entity["acquisitions"] if r.get("craftRecipe"))
                    self.assertEqual(recipe["productItemId"], entity_id)
                    self.assertEqual(len(recipe["ingredients"]), 4)
                    self.assertNotIn("sourceFile", str(recipe))

    def test_anchor_provenance_uses_ids_instead_of_file_paths(self):
        records = json.loads(self.fixture.artifact("data/v1/entities/route-map-anchor-bindings.json").read_bytes())
        with patch.object(self.fixture.context, "mapAnchors", records["records"], create=True):
            route = self.fixture.request("hallowhorn_grounds_nokron", "regal_ancestor_spirit_gate",
                                         ["nokron_ancestor_braziers_lit"])
        self.assertEqual(route["status"], "ok")
        self.assertTrue(route["mapDisplay"]["anchors"])
        self.assertNotIn("sourceEvidence", str(route["mapDisplay"]))
        self.assertTrue(route["provenanceRefs"])
        self.assertFalse(any("/" in item for item in route["provenanceRefs"]))

    def test_gransax(self):
        self.journey(
            "grace_erdtree_sanctuary", "item_bolt_of_gransax",
            ["royal_capital_pre_maliketh", "erdtree_sanctuary_activated"], "royal-capital",
            "door_exit elevator walkway one_way_drop item_pickup_approach",
        )

    def test_godrick(self):
        self.journey(
            "grace_stormveil_main_gate", "godrick_gate", [], "stormveil",
            "legacy_dungeon_walk vertical_legacy_route legacy_dungeon_walk legacy_dungeon_walk boss_approach",
        )

    def test_rykard(self):
        pair = ("grace_volcano_manor_entrance", "rykard_lord_of_blasphemy_gate")
        gates = ["volcano_manor_access", "godskin_noble_defeated"]
        edges = self.journey(
            *pair, gates, "volcano-manor bridge legacy-other",
            "legacy_hidden_route vertical_legacy_route boss_completion sending_gate_legacy_route legacy_boss_approach",
        )
        self.assertIn("volcano_manor_access", edges[0]["requires"])
        self.blocked(*pair, [], gates)
        self.blocked(*pair, gates[:1], gates[1:])

    def test_maliketh(self):
        pair = ("grace_farum_tempest_facing_balcony", "maliketh_gate")
        gates = ["godskin_duo_defeated"]
        edges = self.journey(
            *pair, gates, "farum-azula",
            "floating_rock_legacy_route legacy_entrance legacy_internal_route legacy_boss_approach "
            "boss_completion legacy_mainline_route lightning_rooftop_route legacy_boss_approach",
        )
        self.assertEqual(edges[4]["to"], "grace_dragon_temple_altar")
        self.blocked(*pair, [], gates)

    def test_malenia(self):
        pair = ("grace_haligtree_canopy", "malenia_haligtree_gate")
        gates = ["loretta_haligtree_defeated"]
        self.journey(
            *pair, gates, "haligtree",
            "vertical_legacy_route rooftop_legacy_route legacy_boss_approach boss_completion "
            "legacy_elevator elphael_internal_route scarlet_rot_root_route legacy_elevator legacy_boss_approach",
        )
        self.blocked(*pair, [], gates)

    def test_dragonkin(self):
        self.journey(
            "grace_siofra_well_depths", "dragonkin_soldier_siofra_gate", [], "underground",
            "underground_walkway elevator underground_walk fallen_pillar_approach sending_gate", layer="underground",
        )

    def test_capital_states(self):
        self.blocked(
            "grace_erdtree_sanctuary", "item_bolt_of_gransax",
            ["ashen_capital_post_maliketh", "erdtree_sanctuary_activated"], ["royal_capital_pre_maliketh"],
        )
        pair = ("grace_leyndell_capital_of_ash", "radagon_elden_beast_gate")
        gates = ["maliketh_defeated", "morgott_defeated", "gideon_defeated", "godfrey_ashen_defeated"]
        self.journey(
            *pair, gates, "ashen-capital",
            "ashen_capital_boss_approach boss_completion vertical_legacy_route boss_approach "
            "boss_completion final_boss_entrance",
        )
        self.blocked(*pair, ["royal_capital_pre_maliketh"], gates)

    def test_shadow_keep(self):
        pair = ("grace_shadow_keep_main_gate_plaza", "grace_shadow_keep_storehouse_seventh_floor")
        gates = ["golden_hippopotamus_defeated"]
        self.journey(
            *pair, gates, "shadow-realm",
            "legacy_vertical_route storehouse_vertical_route storehouse_vertical_route",
        )
        self.blocked(*pair, [], gates)

    def test_bad_line_and_unreadable_package(self):
        path = self.fixture.artifact("data/v1/packages/surface-main-world.jsonl")
        lines = path.read_text(encoding="utf-8").splitlines()
        lines.insert(10, "{broken")
        header, rows, errors = parse_records(lines)
        self.assertEqual(header["package"]["id"], "surface-main-world")
        self.assertEqual([e["line"] for e in errors], [11])
        self.assertEqual(rows, self.fixture.packages["surface-main-world"])
        header, rows, errors = parse_records(["{broken", "null", "{}"])
        self.assertIsNone(header)
        self.assertEqual(rows, [])
        self.assertEqual(len(errors), 3)

    def test_partial_packages(self):
        # Only these test graphs omit packages. The pinned generation stays intact.
        # 只从测试用路网中移除数据包，固定版本的原始文件保持完整。
        def subset(names):
            parts = {"nodes": [], "edges": [], "conditions": []}
            for name in names:
                for row in self.fixture.packages[name]:
                    parts[row["type"] + "s"].append(row["record"])
            return RouteGraph.from_mapping(parts)

        royal = subset(["royal-capital"])
        cut = subset(self.fixture.packages.keys() - {"bridge"})
        for graph in (royal, cut):
            route = plan_route(graph, origin="grace_erdtree_sanctuary", target_node="item_bolt_of_gransax",
                               active_condition_ids=["royal_capital_pre_maliketh", "erdtree_sanctuary_activated"])
            self.assertEqual(len(route["edges"]), 5)
        self.assertFalse(royal.has_node("grace_gatefront"))
        across = plan_route(cut, origin="grace_volcano_manor_entrance", target_node="rykard_lord_of_blasphemy_gate",
                            active_condition_ids=["volcano_manor_access", "godskin_noble_defeated"])
        self.assertEqual(across["state"], "unreachable")


    def test_packaged_nodes_and_edges_are_unique(self):
        for kind in ("node", "edge"):
            with self.subTest(kind=kind):
                values = self.fixture.packages["surface-main-world"]
                repeated = next(row for row in values if row["type"] == kind)
                packages = self.fixture.packages | {"surface-main-world": [*values, repeated]}
                with self.assertRaisesRegex(ValueError, f"duplicate {kind}"):
                    verify_packages(self.fixture.context.scenario, packages)
