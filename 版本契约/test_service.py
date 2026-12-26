"""Exercise the installed route service on small independent graphs.
用独立小路网核验已安装的路线规划服务。
"""

import json
from pathlib import Path
import unittest

import condition_contract as cc
from routing import contract, service
from routing.contract import RouteRequestError
from routing.graph import RouteGraph
from routing.runtime import RuntimeContext

from test_contract import base_request
from test_graph import make_edge, make_node


def context(nodes, edges, conditions=None, relations=None, **options):
    version = {"snapshot_id": "test:snapshot", "rules_version": "test:rules", "activation_sequence": 1}
    return RuntimeContext(
        graph=RouteGraph(nodes, edges, conditions or {}),
        conditions=conditions or {}, acquisition_relations=relations or [], **{**version, **options},
    )


def route(state, origin, target, **request):
    if isinstance(target, str):
        target = {"kind": "node", "nodeId": target}
    return service.plan(base_request(originNodeId=origin, target=target, **request), state)


def crossing(source=(), landing=()):
    gate = {"id": "permit", "mode": "fact", "fact": "map.unlocked"}
    return context([make_node("east", grace=True), make_node("west", grace=True)], [], {"permit": gate},
                    fast_travel_rule_id="permit", forbidden_source_ids=source, forbidden_target_ids=landing)


def travel(*, state=None, lit=("east", "west"), simulated=False, unlocked=True, source=(), landing=()):
    if state is None:
        state = crossing(source, landing)
    return route(state, "east", "west", worldState={"facts": {"map.unlocked": unlocked}}, travel={
        "profileId": "normal_fast_travel", "activatedGraceIds": list(lit), "simulateAllGraces": simulated,
    })


class ServiceChecks(unittest.TestCase):
    def test_already_there(self):
        state = context([make_node("start")], [])
        navigation = route(state, "start", "start")["navigation"]
        self.assertEqual(navigation["state"], "reachable")
        self.assertEqual(navigation["nodes"], ["start"])
        self.assertEqual(navigation["edges"], [])
        self.assertEqual((navigation["cost"], navigation["steps"]), (0, 0))
        with self.assertRaises(RouteRequestError) as caught:
            route(state, "start", {"kind": "acquisition", "entityId": "sword",
                                  "relationId": "none", "endpointId": "start"})
        self.assertEqual((caught.exception.status_code, caught.exception.error_code), (404, "object_not_found"))

    def test_one_way_drop(self):
        state = context([make_node("top"), make_node("base")], [make_edge("drop", "top", "base", 3)])
        forward = route(state, "top", "base")["navigation"]
        self.assertEqual(forward["state"], "reachable")
        self.assertEqual(forward["nodes"], ["top", "base"])
        self.assertEqual(forward["cost"], 3)
        backward = route(state, "base", "top")
        self.assertEqual(backward["status"], "unreachable")
        self.assertEqual(backward["navigation"]["state"], "unreachable")
        self.assertEqual(backward["explanation"]["category"], "no_directed_path")
        self.assertEqual(route(state, "top", "base")["navigation"], forward)

    def test_parallel_paths(self):
        nodes = [make_node(key) for key in ("start", "left", "right", "end")]

        def walk(edges):
            return route(context(nodes, edges), "start", "end")["navigation"]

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
            result = service.evaluate_condition(gate, facts={"open": True}, active_condition_ids=set(ids),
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
        self.assertEqual(travel()["navigation"]["state"], "reachable")
        self.assertFalse(travel()["simulated"])
        for changes in ({"lit": []}, {"lit": ["east"]}, {"lit": ["west"]}, {"source": ["east"]},
                        {"landing": ["west"]}, {"unlocked": False}, {"simulated": True, "landing": ["west"]}):
            with self.subTest(options=changes):
                blocked = travel(**changes)
                self.assertEqual(blocked["navigation"]["state"], "unreachable")
                if len(changes.get("lit", [])) == 1:
                    missing = "target" if changes["lit"] == ["east"] else "source"
                    reasons = [item["reason"] for item in blocked["explanation"]["items"]]
                    self.assertIn(f"fast_travel_{missing}_not_activated", reasons)

    def test_simulation_is_scoped_to_request(self):
        state = crossing()
        for simulated in (True, False, True, False):
            result = travel(state=state, lit=(), simulated=simulated)
            self.assertIs(result["simulated"], simulated)
            self.assertEqual(result["navigation"]["state"], "reachable" if simulated else "unreachable")
        self.assertEqual(travel(lit=(), simulated=True, unlocked=False)["navigation"]["state"], "unreachable")

    def test_shared_condition_explained_once(self):
        gate = {"id": "closed", "mode": "fact", "fact": "door.open"}
        state = context([make_node("a"), make_node("b")], [
            make_edge(key, "a", "b", 1, requires=["closed"]) for key in ("first", "second")
        ], {"closed": gate})
        blocked = route(state, "a", "b")
        self.assertEqual(blocked["navigation"]["state"], "unreachable")
        explanation = blocked["explanation"]
        items = [item for item in explanation["items"] if item.get("id") == "closed"]
        self.assertEqual(len(items), 1, explanation)
        self.assertCountEqual(items[0]["edgeIds"], ["first", "second"])
        rule = travel(unlocked=False)["explanation"]
        self.assertNotEqual(rule["category"], "none")
        self.assertIn("permit", json.dumps(rule))
        for report in [rule, explanation]:
            self.assertFalse(any("minimal" in key.casefold() for key in report))

    def test_exact_acquisition(self):
        fixture = json.loads(Path(__file__).with_name("fixtures").joinpath("t10-basic.json").read_bytes())
        self.assertIs(fixture["__testOnly"], True)
        state = context(fixture["nodes"], fixture["edges"], fixture["conditions"], fixture["acquisitionRelations"])
        for place, item, relation, bindings in [
            ("a", "shard", "multi-place", ["shard-at-a"]), ("b", "shard", "multi-place", ["shard-at-b"]),
            ("c", "relic", "multi-item", ["relic-at-c-1", "relic-at-c-2"]),
        ]:
            with self.subTest(location=place):
                target = {"kind": "acquisition", "entityId": "t-item-" + item,
                          "relationId": "t-rel-" + relation, "endpointId": f"t-endpoint-{item}-at-{place}"}
                result = route(state, "t-node-origin", target)
                resolved = result["resolvedTarget"]
                self.assertEqual(result["navigation"]["state"], "reachable")
                self.assertEqual(resolved["resolution"], "exact")
                self.assertEqual(resolved["nodeId"], "t-node-spot-" + place)
                for key in ("kind", "relationId", "endpointId"):
                    self.assertEqual(resolved[key], target[key])
                self.assertCountEqual(resolved["bindingIds"], ["t-binding-" + key for key in bindings])

    def test_stale_bookmark_never_picks_the_sibling(self):
        fixture = json.loads(Path(__file__).with_name("fixtures").joinpath("t10-basic.json").read_bytes())
        relation = fixture["acquisitionRelations"][0]
        first, second = relation["endpoints"]
        target = {"kind": "acquisition", "entityId": relation["entityId"],
                  "relationId": relation["id"], "endpointId": first["endpointId"]}

        def current(points):
            return context(fixture["nodes"], fixture["edges"], relations=[{**relation, "endpoints": points}],
                           activation_sequence=2)

        with self.assertRaises(RouteRequestError) as stale:
            route(current([second, first]), "t-node-origin", target)
        self.assertEqual((stale.exception.status_code, stale.exception.error_code), (409, "version_conflict"))
        refreshed = route(current([second, first]), "t-node-origin", target, expectedActivationSequence=2)
        self.assertEqual(refreshed["resolvedTarget"]["endpointId"], first["endpointId"])
        with self.assertRaises(RouteRequestError) as removed:
            route(current([second]), "t-node-origin", target, expectedActivationSequence=2)
        self.assertEqual((removed.exception.status_code, removed.exception.error_code), (404, "object_not_found"))

    def test_version_conflict_is_not_a_blocked_path(self):
        for changes, request in [({"activation_sequence": 3}, {"expectedActivationSequence": 3}),
                                 ({"rules_version": "new"}, {"expectedRulesVersion": "new"}),
                                 ({"snapshot_id": "other"}, {"expectedSnapshotId": "other"})]:
            with self.subTest(component=next(iter(changes))):
                state = context([make_node("base")], [], **changes)
                with self.assertRaises(RouteRequestError) as stale:
                    route(state, "base", "base")
                self.assertEqual((stale.exception.status_code, stale.exception.error_code), (409, "version_conflict"))
                self.assertNotIn("unreachable", stale.exception.message.lower())
                result = route(state, "base", "base", **request)
                self.assertEqual(result["navigation"]["state"], "reachable")
                self.assertEqual(result["activationSequence"], changes.get("activation_sequence", 1))

    def test_route_and_acquisition_have_separate_states(self):
        self.assertLessEqual({"reachable", "unreachable", "unknown", "not_evaluated"}, set(contract.NAVIGATION_STATES))
        self.assertLessEqual({"satisfied", "unsatisfied", "unknown", "conflict", "consumed", "not_applicable"},
                             set(contract.ACQUISITION_STATES))
        for state, outcome in [("satisfied", "ok"), ("unsatisfied", "acquisition_blocked"),
                               ("unknown", "acquisition_unknown"), ("consumed", "acquisition_consumed")]:
            self.assertEqual(contract.STATUS_MAPPING["reachable", state], outcome)
        self.assertEqual(contract.STATUS_MAPPING["unreachable", None], "unreachable")
        target = {"kind": "acquisition", "relationId": "offer", "entityId": "shard", "endpointId": "crate"}
        endpoint = {"endpointId": "crate", "nodeId": "place", "kind": "fixed_pickup", "bindingIds": ["crate-a"],
                    "map": "test", "consumedFactId": "crate.empty"}
        for method in ("purchase", "drop", "pickup"):
            one_shot = method == "pickup"
            relation = {"id": "offer", "entityId": "shard", "method": method, "endpoints": [endpoint],
                        "consumable": one_shot, "oneShot": one_shot}
            nodes = [make_node("base"), make_node("place")]
            state = context(nodes, [make_edge("way", "base", "place", 1)], relations=[relation])
            result = route(state, "base", target, worldState={"knownEntityIds": ["shard"]})
            self.assertEqual(result["navigation"]["state"], "reachable")
            self.assertEqual(result["acquisition"]["state"], "satisfied")
            self.assertEqual(result["status"], "ok")
            taken = route(state, "base", target, worldState={"facts": {"crate.empty": True}})
            self.assertEqual(taken["acquisition"]["state"], "consumed" if one_shot else "satisfied")
            blocked = route(context(nodes, [], relations=[relation]), "base", target)
            self.assertEqual(blocked["status"], "unreachable")
            self.assertEqual(blocked["navigation"]["state"], "unreachable")
            self.assertEqual(contract.validate_response_envelope(blocked), [])
            self.assertTrue(contract.validate_response_envelope({**blocked, "status": "ok"}))
