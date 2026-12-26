"""Replay the original search cases against the sealed relation and route records.
用封存的物品关系和路网复查旧版检索用例。
"""

from contextlib import closing
from hashlib import sha256
import json
import os
from pathlib import Path
import unittest

from history import query, replay
from player_entity_read_model import connect_read_only
from route_fixture import RouteFixture


class PickupHistory(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        raw = Path(os.environ["PICKUP_CASES"]).read_bytes()
        if sha256(raw).hexdigest() != "4694f31b54b7d347e135ce4fb5ef75277b8366c9583a9e8ad8685951a5aba8db":
            raise ValueError("Wrong historical pickup expectations")
        cls.cases = json.loads(raw)
        cls.fixture = RouteFixture(Path(os.environ["HISTORICAL_RELEASE"]))

    def test_locations_and_route_conditions(self):
        database = self.fixture.artifact(".local-work/read-model/player-entity-read-model.sqlite3")
        graph = self.fixture.graph
        with closing(connect_read_only(database)) as db:
            for case in self.cases:
                with self.subTest(item=case["entityId"]):
                    rows = db.execute("""
                        SELECT endpoint_json FROM relation_endpoints AS e
                        JOIN relation_items AS i USING (relation_id)
                        WHERE e.relation_id=? AND i.entity_id=?
                    """, (case["relationId"], case["entityId"]))
                    endpoints = [json.loads(raw) for raw, in rows]
                    matches = [e["map"] for e in endpoints if e["part"] == case["part"]
                               and e["position"] == case["position"] and e["map"] in case["maps"]]
                    self.assertCountEqual(matches, case["maps"])

                    # Several placements can share one route anchor within a relation.
                    # 同一领取关系的多个摆放点可以共用一个路网节点。
                    node = case["routeNodeId"]
                    self.assertIn(node, graph.nodes)
                    bindings = [e["topologyBinding"] for e in endpoints if node in e["topologyBinding"]["routeNodeIds"]]
                    self.assertEqual(len(bindings), 1)
                    self.assertEqual(bindings[0]["status"], "routeable_anchor")
                    gate = bindings[0].get("routeConditionIdsByNode", {}).get(node, [])
                    self.assertEqual(gate, [case["condition"]] if "condition" in case else [])
                    if gate:
                        for active, expected in (((), "unknown"), (gate, "satisfied")):
                            status = graph.condition_state(gate[0], active_condition_ids=frozenset(active),
                                                           facts={}, phases={}, exclusive_groups=())
                            self.assertEqual(status["state"], expected)

    def test_declared_origins(self):
        graph = self.fixture.graph
        requests = [query(graph, case["origin"], case["routeNodeId"], preference="balanced", budget=200000)
                    for case in self.cases if "origin" in case]
        self.assertEqual(len(requests), 7)
        results = replay(graph.nodes.values(), graph.edges, requests)
        for request, result in zip(requests, results, strict=True):
            self.assertEqual(result["state"], "reachable")
            self.assertEqual(result["nodes"][0], request["origin"])
            self.assertEqual(result["nodes"][-1], request["target"])
