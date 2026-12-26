"""Check historical journeys, distinct grace anchors and multi-site identities.
复核历史行程、独立赐福样本与多地点取法的身份。
"""

from collections import Counter
from contextlib import closing
from hashlib import sha256
from itertools import permutations
import json
import os
from pathlib import Path
from random import Random
import unittest

from data_maintenance import identity
from history import query, replay
from player_entity_read_model import connect_read_only
from route_fixture import RouteFixture


class HistoricalGoals(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = RouteFixture(Path(os.environ["HISTORICAL_RELEASE"]))
        cls.database = cls.data.artifact(".local-work/read-model/player-entity-read-model.sqlite3")
        cls.guide = cls.load("player-guide.json", "70452d14cf72f27e67c7db6f512059985e5445154fac78068da0a099e67b39c6")
        cls.trails = cls.load("player-trails.json", "998c80e4e1bb93b65c513ac99ec3e23094fb645425bfe61cbe3ed3df89b5c48b")

    @classmethod
    def load(cls, name, expected):
        raw = (cls.data.root / "data" / name).read_bytes()
        if sha256(raw).hexdigest() != expected:
            raise ValueError(f"Wrong historical file: {name}")
        record = json.loads(raw)
        for field in ("snapshotId", "rulesVersion", "activationSequence"):
            if record[field] != cls.data.manifest[field]:
                raise ValueError(f"Different {field}: {name}")
        return record

    def test_receipts(self):
        items = self.trails["items"]
        self.assertEqual(len(items), 96)
        groups = self.guide["guides"] | items
        self.assertEqual(len(groups), 100)
        members = {(row["relation"], item) for row in groups.values() for item in row["members"]}
        self.assertEqual(len(members), 106)
        with closing(connect_read_only(self.database)) as db:
            for relation, item in sorted(members):
                found = db.execute("SELECT 1 FROM relation_items WHERE relation_id=? AND entity_id=?",
                                   (relation, item)).fetchone()
                self.assertIsNotNone(found, (relation, item))
            for key, row in items.items():
                values = db.execute("SELECT endpoint_json FROM relation_endpoints WHERE relation_id=?",
                                    (row["relation"],))
                matches = [value for value in (json.loads(raw) for raw, in values)
                           if value["endpointId"] == row["endpoint"]]
                self.assertEqual(len(matches), 1, key)
                self.assertEqual(matches[0]["part"], row["receipt"]["part"], key)
                self.assertEqual(len(matches[0]["position"]), 3, key)
                self.assertGreater(row["guide"]["steps"][-1][1], 0, key)
                if row["guide"]["method"] == "purchase":
                    self.assertGreater(row["receipt"]["price"], 0, key)

    def test_directed_pairs(self):
        sites = [row["origin"] for row in (self.guide["guides"] | self.trails["items"]).values()]
        self.assertEqual((len(sites), len(set(sites))), (100, 74))
        self.check_directed_pairs(sites)

    def test_distinct_graces(self):
        # Preserve the original four starts and the seeded draw from test-player-graces.py.
        # 沿用旧测试的四个固定起点和随机种子，按赐福名称去重。
        graces = self.guide["graces"]
        sites = [self.guide["guides"][k]["origin"] for k in ("twinblade", "nokstella", "gelmir", "exile")]
        names = {graces[k][0] for k in sites}
        pool = sorted(k for k, row in graces.items() if row[3])
        Random(20261212).shuffle(pool)
        for key in pool:
            name = graces[key][0]
            if name not in names:
                names.add(name)
                sites.append(key)
            if len(sites) == 100:
                break
        self.assertEqual((len(sites), len(names)), (100, 100))
        self.assertEqual(sha256("\n".join(sites).encode()).hexdigest(),
                         "670b47a4ffb1c3f2f587e599114d68de973fe2f092bd51c3dc4390df8cb146d8")
        self.check_directed_pairs(sites)

    def check_directed_pairs(self, sites):
        graph = self.data.graph
        self.assertTrue(set(sites) <= graph.grace_ids)
        allowed = {edge["id"]: edge for edge in graph.edges if graph.edge_is_available(
            edge, active_condition_ids=frozenset(), facts={}, phases={})}

        # This oracle tests connectivity only. It assigns no weights and cannot select a path.
        # 独立预期只检查有向连通性，不给边赋权，也不选路线。
        def reachable(origin):
            visited, work = {origin}, [origin]
            while work:
                for edge in graph.outgoing_edges(work.pop()):
                    target = edge["to"]
                    if edge["id"] in allowed and target != self.guide["denied"] and target not in visited:
                        visited.add(target)
                        work.append(target)
            return visited

        expected = {key: reachable(key) for key in set(sites)}
        template = query(graph, sites[0], sites[0], preference="balanced", budget=200000)
        requests = [{**template, "origin": a, "target": b} for a, b in permutations(sites, 2)]
        answers = replay(graph.nodes.values(), graph.edges, requests)
        self.assertEqual(len(answers), 9900)
        totals = Counter()
        for request, answer in zip(requests, answers, strict=True):
            a, b = request["origin"], request["target"]
            state = "reachable" if b in expected[a] else "unreachable"
            self.assertEqual(answer["state"], state, (a, b))
            totals[state] += 1
            if state == "unreachable":
                self.assertEqual(answer["edges"], [])
                continue
            nodes = answer["nodes"]
            self.assertEqual((nodes[0], nodes[-1]), (a, b))
            self.assertNotIn(self.guide["denied"], nodes)
            for start, end, edge in zip(nodes[:-1], nodes[1:], answer["edges"], strict=True):
                self.assertEqual((allowed[edge]["from"], allowed[edge]["to"]), (start, end))
        print(json.dumps({"pairs": totals, "starts": len(expected)}))

    def test_identity_contract(self):
        for name in ("endpoint_identity", "physical_instance_identity", "endpoint_digest",
                     "legacy_endpoint_identity", "adopt_legacy_endpoints", "build_migration_table",
                     "resolve_legacy_reference", "classify_migration", "assert_not_recycled", "endpoint_bindings"):
            self.assertTrue(callable(getattr(identity, name, None)), name)

    def test_multiple_pickup_sites(self):
        statement = """
            SELECT r.relation_id, r.relation_json
            FROM relations r JOIN (
                SELECT relation_id FROM relation_endpoints GROUP BY relation_id HAVING COUNT(*) > 1
            ) AS places USING(relation_id)
            ORDER BY r.relation_id
        """
        totals = Counter()
        with closing(connect_read_only(self.database)) as db:
            for relation, raw in db.execute(statement):
                rows = db.execute("SELECT endpoint_json FROM relation_endpoints WHERE relation_id=? "
                                  "ORDER BY endpoint_index", (relation,))
                endpoints = [json.loads(text) for text, in rows]
                original = json.loads(raw)

                def identifiers(values, revision):
                    entry = {**original, "endpointInstances": values}
                    return [identity.legacy_endpoint_identity(x, entry, source_revision=revision) for x in values]

                forward = identifiers(endpoints, "revision-1")
                self.assertTrue(all(key and basis in {"native", "assigned"} for key, basis in forward), relation)
                self.assertEqual(identifiers(endpoints[::-1], "revision-1")[::-1], forward, relation)
                self.assertEqual(identifiers(endpoints, "revision-2"), forward, relation)
                self.assertEqual(identifiers(endpoints, "revision-1"), forward, relation)
                totals["relations"] += 1
                totals["endpoints"] += len(endpoints)
        self.assertEqual(totals, {"relations": 2691, "endpoints": 54029})
        print(json.dumps(totals))
