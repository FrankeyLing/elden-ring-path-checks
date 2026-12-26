"""Replay historical graphs through the same planner as the player.
历史路网与玩家页面使用同一个规划器。
"""

from pathlib import Path
from runpy import run_path
from types import SimpleNamespace
import unittest

import condition_contract as cc
from routing.graph import RouteGraph
from test_graph import make_edge, make_node


history = SimpleNamespace(**run_path(str(Path(__file__).resolve().parents[1] / "scripts/history.py")))
route = history.route


class PlayerPlanner(unittest.TestCase):
    def test_already_there(self):
        graph = RouteGraph([make_node("start")], [], {})
        answer = route(graph, "start", "start")
        self.assertEqual(answer["state"], "reachable")
        self.assertEqual(answer["nodes"], ["start"])
        self.assertEqual(answer["edges"], [])
        self.assertEqual(answer["cost"], 0)

    def test_one_way_drop(self):
        graph = RouteGraph([make_node("top"), make_node("base")], [make_edge("drop", "top", "base", 3)], {})
        forward = route(graph, "top", "base")
        self.assertEqual(forward["state"], "reachable")
        self.assertEqual(forward["nodes"], ["top", "base"])
        self.assertEqual(forward["cost"], 3)
        backward = route(graph, "base", "top")
        self.assertEqual(backward["state"], "unreachable")
        self.assertEqual(backward["missingConditions"], [])
        self.assertEqual(backward["edges"], [])
        self.assertEqual(route(graph, "top", "base"), forward)

    def test_parallel_paths(self):
        nodes = [make_node(key) for key in ("start", "left", "right", "end")]

        def walk(edges):
            return route(RouteGraph(nodes, edges, {}), "start", "end")

        def arm(side, cost):
            return [make_edge("to-" + side, "start", side, cost),
                    make_edge("from-" + side, side, "end", cost)]

        ties = arm("left", 2) + arm("right", 2)
        chosen = walk(ties)
        self.assertEqual(chosen, walk(ties[::-1]))
        self.assertIn(chosen["nodes"], (["start", "left", "end"], ["start", "right", "end"]))
        self.assertEqual(len(chosen["edges"]), 2)
        cheaper = walk(arm("left", 1) + arm("right", 2))
        self.assertEqual(cheaper["nodes"], ["start", "left", "end"])
        self.assertLess(cheaper["score"], chosen["score"])
        direct = walk(ties + [make_edge("direct", "start", "end", 4)])
        self.assertEqual(direct["nodes"], ["start", "end"])
        self.assertEqual(len(direct["edges"]), 1)
        self.assertEqual(direct["score"], chosen["score"])

    def test_exclusive_conditions(self):
        gate = {"id": "stage", "mode": "fact", "fact": "open"}
        self.assertEqual(cc.evaluate_condition(gate, facts={})["state"], cc.UNKNOWN)
        self.assertEqual(cc.evaluate_condition(gate, facts={"open": False})["state"], cc.UNSATISFIED)
        conflict = {"id": "forbidden", "mode": "mutually_exclusive",
                    "phaseGroup": "world", "phases": ["before", "after"]}
        self.assertEqual(cc.evaluate_condition(conflict, phases={"world": ["before", "after"]})["state"],
                         cc.MUTUALLY_EXCLUSIVE)
        for ids, expected in [(["stage", "other"], cc.MUTUALLY_EXCLUSIVE), (["stage"], cc.SATISFIED)]:
            result = cc.evaluate_condition(gate, facts={"open": True}, active_condition_ids=set(ids),
                                                exclusive_groups=[{"id": "phases", "ids": ["stage", "other"]}])
            self.assertEqual(result["state"], expected)

    def test_invalid_condition_is_local(self):
        for item in [{"mode": "none"}, {"expression": {}}]:
            result = cc.evaluate_condition({"id": "no-gate", **item})
            self.assertEqual((result["state"], result["reason"]), (cc.SATISFIED, "no_prerequisite"))
        broken = {"id": "invalid", "expression": "missing"}
        gate = {"id": "gate", "mode": "fact", "fact": "open"}
        pair = {"id": "pair", "mode": "any_of", "conditions": [broken, gate]}
        self.assertEqual(cc.evaluate_condition(pair, facts={"open": True}, definitions={})["state"], cc.SATISFIED)

    def test_travel_gates(self):
        graph = RouteGraph([make_node("east", grace=True), make_node("west", grace=True)], [],
                           {"permit": {"id": "permit", "mode": "fact", "fact": "map.unlocked"}})

        def request(lit=("east", "west"), allow=True, source=(), landing=()):
            return history.query(graph, "east", "west", mode="travel",
                                 world={"facts": {"map.unlocked": allow}},
                                 travel={"rule": "permit", "lit": list(lit),
                                         "noDeparture": list(source), "noArrival": list(landing)})

        inputs = [request(), request([]), request(["east"]), request(["west"]),
                  request(source=["east"]), request(landing=["west"]), request(allow=False), request()]
        answers = history.replay(graph.nodes.values(), graph.edges, inputs)
        self.assertEqual(answers[0], answers[-1])
        self.assertEqual(answers[0]["state"], "reachable")
        self.assertEqual(answers[0]["edges"], ["dynamic-fast-travel:east:west"])
        for item in answers[1:-1]:
            self.assertEqual(item["state"], "unreachable")
            self.assertEqual(item["edges"], [])

    def test_search_budget_is_not_a_closed_road(self):
        graph = RouteGraph([make_node(i) for i in "abc"],
                           [make_edge("ab", "a", "b", 1), make_edge("bc", "b", "c", 1)], {})
        limited = route(graph, "a", "c", budget=1)
        self.assertEqual(limited["state"], "budget_exceeded")
        self.assertEqual(limited["edges"], [])
        self.assertLessEqual(limited["expandedEdges"] + limited["explanationEdges"], 1)
        self.assertEqual(route(graph, "a", "c")["edges"], ["ab", "bc"])

    def test_shared_condition_explained_once(self):
        gate = {"id": "closed", "mode": "fact", "fact": "door.open"}
        graph = RouteGraph([make_node("a"), make_node("b")],
                           [make_edge(key, "a", "b", 1, requires=["closed"]) for key in ("first", "second")],
                           {"closed": gate})
        blocked = route(graph, "a", "b")
        self.assertEqual(blocked["state"], "unreachable")
        self.assertEqual(blocked["missingConditions"], ["closed"])
        self.assertCountEqual(blocked["blockedEdges"], ["first", "second"])
        allowed = route(graph, "a", "b", world={"facts": {"door.open": True}})
        self.assertEqual(allowed["state"], "reachable")
        self.assertEqual(allowed["missingConditions"], [])

    def test_key_consumption_is_scoped_to_one_request(self):
        edges = [make_edge(key, source, target, 1) | {"keyCost": 1}
                 for key, source, target in [("ab", "a", "b"), ("bc", "b", "c")]]
        graph = RouteGraph([make_node(i) for i in "abc"], edges, {})
        requests = [history.query(graph, "a", "c", keys=count) for count in (1, 2, 1)]
        rejected, accepted, retry = history.replay(graph.nodes.values(), graph.edges, requests)
        self.assertEqual(rejected, retry)
        self.assertEqual(rejected["state"], "unreachable")
        self.assertEqual(accepted["edges"], ["ab", "bc"])
