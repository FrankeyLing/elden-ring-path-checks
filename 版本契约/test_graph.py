"""Check one-way edges and immutable graph views. 核对单行边和只读路网视图。"""

import math
import unittest

from routing.graph import RouteGraph, RouteGraphError


def make_node(node_id: str, kind: str = "landmark", grace: bool = False,
              anchor: bool = False) -> dict:
    node = {
        "id": node_id,
        "label": node_id,
        "kind": "grace" if grace else kind,
        "layer": "surface",
        "region": "t-region",
        "worldEpoch": "t-epoch",
        "x": 0,
        "y": 0,
    }
    if anchor:
        node["isGraceAnchor"] = True
    return node


def make_edge(edge_id: str, src: str, dst: str, cost: float, risk: float = 0.0,
              requires: list | None = None, direction: str = "forward") -> dict:
    return {
        "id": edge_id,
        "from": src,
        "to": dst,
        "mode": "t-mode",
        "cost": cost,
        "risk": risk,
        "requires": list(requires or []),
        "direction": direction,
    }


class GraphChecks(unittest.TestCase):
    def expect_reject(self, payload, field_fragment, message):
        with self.assertRaises(RouteGraphError, msg=message) as exc:
            RouteGraph.from_mapping(payload)
        self.assertIn(field_fragment, exc.exception.field, message)
        return exc.exception

    def test_immutable_views(self):
        graph = RouteGraph.from_mapping({
            "nodes": [make_node("t-node-a", grace=True), make_node("t-node-b")],
            "edges": [make_edge("t-edge-1", "t-node-a", "t-node-b", 2)],
            "conditions": {"t-cond-1": {"id": "t-cond-1", "mode": "fact",
                                        "fact": "t-fact-open"}},
        })
        self.assertTrue(graph.has_node("t-node-a") and graph.has_node("t-node-b"),
                "both nodes must be present")
        self.assertTrue(len(graph.nodes) == 2 and len(graph.edges) == 1, "counts must match")
        self.assertEqual(dict(graph.node("t-node-a"))["kind"], "grace")
        self.assertEqual(graph.get_edge("t-edge-1")["cost"], 2)
        self.assertIn("t-cond-1", graph.conditions)
        self.assertEqual(graph.grace_ids, frozenset({"t-node-a"}))
        with self.assertRaises(TypeError):
            graph.nodes["t-node-c"] = {}
        with self.assertRaises(TypeError):
            graph.outgoing["t-node-a"] = ()
        with self.assertRaises(TypeError):
            graph.conditions["t-cond-x"] = {}
        with self.assertRaises(AttributeError):
            graph.edges.append({})

    def test_invalid_weights(self):
        nodes = [make_node("t-node-a", grace=True), make_node("t-node-b")]
        missing_cost = make_edge("t-edge-m", "t-node-a", "t-node-b", 1)
        del missing_cost["cost"]
        missing_risk = make_edge("t-edge-r", "t-node-a", "t-node-b", 1)
        del missing_risk["risk"]
        cases = {
            "negative cost": make_edge("t-edge-n", "t-node-a", "t-node-b", -1),
            "negative risk": make_edge("t-edge-nr", "t-node-a", "t-node-b", 1, risk=-0.5),
            "infinite cost": {**make_edge("t-edge-ic", "t-node-a", "t-node-b", 1),
                              "cost": math.inf},
            "NaN risk": {**make_edge("t-edge-nan", "t-node-a", "t-node-b", 1),
                         "risk": float("nan")},
            "missing cost": missing_cost,
            "missing risk": missing_risk,
            "string cost": {**make_edge("t-edge-sc", "t-node-a", "t-node-b", "3")},
            "bool cost": {**make_edge("t-edge-bc", "t-node-a", "t-node-b", True)},
        }
        for label, edge in cases.items():
            self.expect_reject({"nodes": nodes, "edges": [edge]}, "edges",
                          f"{label} must be rejected")

    def test_invalid_endpoints(self):
        nodes = [make_node("t-node-a"), make_node("t-node-b")]
        self.expect_reject({"nodes": nodes,
                       "edges": [make_edge("t-edge-d", "t-node-a", "t-node-ghost", 1)]},
                      "edges", "edge to unknown node must be refused")
        self.expect_reject({"nodes": nodes,
                       "edges": [make_edge("t-edge-d", "t-node-ghost", "t-node-b", 1)]},
                      "edges", "edge from unknown node must be refused")
        self.expect_reject({"nodes": [make_node("t-node-a"), make_node("t-node-a")],
                       "edges": []}, "nodes", "duplicate node id must be refused")
        self.expect_reject({"nodes": nodes,
                       "edges": [make_edge("t-edge-x", "t-node-a", "t-node-b", 1),
                                 make_edge("t-edge-x", "t-node-b", "t-node-a", 1)]},
                      "edges", "duplicate edge id must be refused")

    def test_directed_order(self):
        graph = RouteGraph.from_mapping({
            "nodes": [make_node("t-node-top", grace=True), make_node("t-node-bottom")],
            "edges": [
                make_edge("t-edge-down", "t-node-top", "t-node-bottom", 1,
                          direction="jump_down"),
                {**make_edge("t-edge-up", "t-node-bottom", "t-node-top", 1),
                 "routeable": False},
                make_edge("t-edge-b1", "t-node-top", "t-node-bottom", 5),
            ],
        })
        self.assertEqual(len(graph.edges), 2)
        self.assertEqual(graph.excluded_unrouteable, 1)
        self.assertEqual([e["id"] for e in graph.outgoing_edges("t-node-top")], ["t-edge-down", "t-edge-b1"])
        self.assertEqual(graph.outgoing_edges("t-node-bottom"), ())
        self.assertEqual(graph.outgoing_edges("t-node-ghost"), ())

    def test_conditions(self):
        graph = RouteGraph.from_mapping({
            "nodes": [make_node("t-node-a")],
            "edges": [],
            "conditions": {
                "t-cond-base": {"id": "t-cond-base"},
                "t-cond-derived": {"id": "t-cond-derived", "mode": "fact",
                                   "fact": "t-fact-d"},
            },
        })
        result = graph.condition_state(
            "t-cond-base", active_condition_ids=frozenset({"t-cond-base"}),
            facts={}, phases={})
        self.assertTrue(result["state"] == "satisfied"
                and result["reason"] == "explicit_active_condition",
                f"legacy base fact must be assertable, got {result!r}")
        result = graph.condition_state(
            "t-cond-derived", active_condition_ids=frozenset({"t-cond-derived"}),
            facts={}, phases={})
        self.assertTrue(result["state"] == "unknown"
                and result["reason"] == "fact_not_provided",
                f"derived condition must be evaluated, not asserted: {result!r}")
        result = graph.condition_state(
            "t-cond-nothing", active_condition_ids=frozenset(), facts={}, phases={})
        self.assertEqual(result["state"], "unknown")

    def test_edge_availability(self):
        graph = RouteGraph.from_mapping({
            "nodes": [make_node("t-node-a"), make_node("t-node-b")],
            "edges": [],
            "conditions": {"t-cond-gate": {"id": "t-cond-gate", "mode": "fact",
                                           "fact": "t-fact-gate"}},
        })
        good = make_edge("t-edge-g", "t-node-a", "t-node-b", 2, 1,
                         requires=["t-cond-gate"])

        def available(edge: dict, facts: dict, active: frozenset = frozenset()) -> bool:
            return graph.edge_is_available(
                edge, active_condition_ids=active, facts=facts, phases={})

        self.assertIs(available(good, {"t-fact-gate": True}), True)
        self.assertIs(available(good, {"t-fact-gate": False}), False)
        self.assertIs(available(good, {}), False)
        self.assertIs(available(good, {}, frozenset({"t-cond-gate"})), False)
        bad_routeable = {**good, "routeable": False}
        self.assertIs(available(bad_routeable, {"t-fact-gate": True}), False)
        bad_weight = {**good, "cost": math.inf}
        self.assertIs(available(bad_weight, {"t-fact-gate": True}), False)
        unknown_condition = {**good, "conditionUnknown": ["t-cond-gate"]}
        self.assertIs(available(unknown_condition, {"t-fact-gate": True}), False)
