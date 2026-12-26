"""Read archived route envelopes without invoking a retired service.
使用兼容读取器核对存档中的路线请求与返回状态。
"""

import json
import unittest

import condition_contract as cc
from routing import contract as rc
from routing.contract import RouteRequestError

DELETE = object()


def base_request(**overrides: object) -> dict:
    request: dict = {
        "schema": rc.REQUEST_SCHEMA,
        "requestId": "test:request-t00-contract",
        "expectedSnapshotId": "test:snapshot",
        "expectedRulesVersion": "test:rules",
        "expectedActivationSequence": 1,
        "originNodeId": "t-node-a",
        "target": {"kind": "node", "nodeId": "t-node-b"},
        "worldState": {
            "facts": {"t-fact-open": True},
            "phases": {"t-group": "pre"},
            "knownEntityIds": [],
            "legacyBaseConditionIds": [],
        },
        "travel": {
            "profileId": "normal_fast_travel",
            "activatedGraceIds": [],
            "simulateAllGraces": False,
        },
        "preferenceId": "balanced",
    }
    for key, value in overrides.items():
        if value is DELETE:
            request.pop(key, None)
        else:
            request[key] = value
    return request


def encode(payload: object) -> bytes:
    return json.dumps(payload, ensure_ascii=False).encode("utf-8")


class RouteRequests(unittest.TestCase):
    def expect_reject(self, raw, field, error_code=None, status_code=None):
        with self.assertRaises(RouteRequestError) as exc:
            rc.parse_request(raw)
        if field is not None:
            self.assertEqual(exc.exception.field, field)
        if error_code is not None:
            self.assertEqual(exc.exception.error_code, error_code)
        if status_code is not None:
            self.assertEqual(exc.exception.status_code, status_code)
        return exc.exception

    def test_valid_requests(self):
        node_request = base_request()
        parsed = rc.parse_request(encode(node_request))
        self.assertEqual(parsed["schema"], rc.REQUEST_SCHEMA)
        self.assertEqual(parsed["worldState"]["knownEntityIds"], [])

        acquisition = base_request(
            target={"kind": "acquisition",
                    "entityId": "t-item-x", "relationId": "t-rel-x",
                    "endpointId": "t-endpoint-x"})
        parsed = rc.parse_request(encode(acquisition))
        self.assertEqual(parsed["target"]["endpointId"], "t-endpoint-x")

        minimal = base_request(worldState={"legacyBaseConditionIds": []})
        del minimal["travel"]["simulateAllGraces"]
        parsed = rc.parse_request(encode(minimal))
        self.assertTrue(parsed["worldState"]["facts"] == {} and parsed["worldState"]["phases"] == {},
                "missing facts/phases must default to empty objects")
        self.assertNotIn("knownEntityIds", parsed["worldState"])
        self.assertIs(parsed["travel"]["simulateAllGraces"], False)

    def test_duplicate_keys(self):
        raw = b'{"schema": "formal-route-request@1", "schema": "formal-route-request@1"}'
        self.expect_reject(raw, None, rc.ERROR_DUPLICATE_FIELD, 400)
        raw = ('{"schema": "formal-route-request@1", "requestId": "x", "worldState": '
               '{"facts": {}, "facts": {}}}').encode("utf-8")
        self.expect_reject(raw, None, rc.ERROR_DUPLICATE_FIELD, 400)

    def test_unknown_fields(self):
        self.expect_reject(encode(base_request(surpriseField=1)), "surpriseField",
                      rc.ERROR_INVALID_FIELD, 400)
        self.expect_reject(encode(base_request(schema="formal-route-request@2")), "schema",
                      rc.ERROR_INVALID_SCHEMA, 400)

    def test_target_shape(self):
        for name in ("entityId", "relationId", "endpointId"):
            target = {"kind": "node", "nodeId": "t-node-b", name: "t-x"}
            self.expect_reject(encode(base_request(target=target)), f"target.{name}",
                          rc.ERROR_INVALID_FIELD, 400)
        for missing in ("entityId", "relationId", "endpointId"):
            target = {"kind": "acquisition", "entityId": "e", "relationId": "r",
                      "endpointId": "p"}
            del target[missing]
            self.expect_reject(encode(base_request(target=target)),
                          f"target.{missing}", rc.ERROR_INVALID_VALUE, 400)
        self.expect_reject(encode(base_request(target={"kind": "banana"})), "target.kind",
                      rc.ERROR_INVALID_VALUE, 400)

    def test_world_state_types(self):
        self.expect_reject(encode(base_request(worldState={"facts": {"t-fact": 1}})),
                      "worldState.facts", rc.ERROR_INVALID_VALUE, 400)
        self.expect_reject(encode(base_request(worldState={"phases": {"t-group": 3}})),
                      "worldState.phases", rc.ERROR_INVALID_VALUE, 400)
        self.expect_reject(encode(base_request(worldState={"facts": {"t-fact": "true"}})),
                      "worldState.facts", rc.ERROR_INVALID_VALUE, 400)
        self.expect_reject(encode(base_request(
            worldState={"knownEntityIds": ["a", 5]})),
            "worldState.knownEntityIds[1]", rc.ERROR_INVALID_VALUE, 400)

    def test_request_limits(self):
        big = base_request(requestId="x" * (rc.DEFAULT_MAX_BYTES + 1))
        self.expect_reject(encode(big), None, rc.ERROR_OVERSIZED_REQUEST, 413)
        long_facts = {f"f{i}": True for i in range(rc.DEFAULT_MAX_LIST_ITEMS + 1)}
        self.expect_reject(encode(base_request(worldState={"facts": long_facts})),
                      "worldState.facts", rc.ERROR_OVERSIZED_REQUEST, 413)
        long_list = [f"e{i}" for i in range(rc.DEFAULT_MAX_LIST_ITEMS + 1)]
        self.expect_reject(encode(base_request(travel={
            "profileId": "normal_fast_travel",
            "activatedGraceIds": long_list,
            "simulateAllGraces": False})),
            "travel.activatedGraceIds", rc.ERROR_OVERSIZED_REQUEST, 413)

    def test_required_fields(self):
        self.expect_reject(b"{not json", None, rc.ERROR_MALFORMED_JSON, 400)
        self.expect_reject(b"", None, rc.ERROR_MALFORMED_JSON, 400)
        for name in ("requestId", "expectedSnapshotId", "expectedRulesVersion",
                     "expectedActivationSequence", "originNodeId", "target",
                     "worldState", "travel", "preferenceId"):
            payload = base_request(**{name: DELETE})
            self.expect_reject(encode(payload), name, rc.ERROR_INVALID_FIELD, 400)
        self.expect_reject(encode(base_request(expectedActivationSequence=0)),
                      "expectedActivationSequence", rc.ERROR_INVALID_VALUE, 400)
        self.expect_reject(encode(base_request(preferenceId="fastest")),
                      "preferenceId", rc.ERROR_INVALID_VALUE, 400)
        self.expect_reject(encode(base_request(travel={
            "profileId": "hoverboard", "activatedGraceIds": [],
            "simulateAllGraces": False})),
            "travel.profileId", rc.ERROR_INVALID_VALUE, 400)

    def test_exclusive_conditions(self):
        condition = {"id": "t-cond-stage", "mode": "fact", "fact": "t-fact-stage"}
        groups = [{"id": "t-group-exclusive", "ids": ["t-cond-stage", "t-cond-other"]}]
        conflict = cc.evaluate_condition(
            condition, facts={"t-fact-stage": True},
            active_condition_ids={"t-cond-stage", "t-cond-other"},
            exclusive_groups=groups)
        self.assertEqual(conflict.get("state"), cc.MUTUALLY_EXCLUSIVE)
        self.assertEqual(conflict.get("reason"), "multiple_exclusive_conditions_active")
        solo = cc.evaluate_condition(
            condition, facts={"t-fact-stage": True},
            active_condition_ids={"t-cond-stage"}, exclusive_groups=groups)
        self.assertEqual(solo.get("state"), cc.SATISFIED)
        unrelated = cc.evaluate_condition(
            {"id": "t-cond-outsider", "mode": "fact", "fact": "t-fact-x"},
            facts={"t-fact-x": True},
            active_condition_ids={"t-cond-stage", "t-cond-other"},
            exclusive_groups=groups)
        self.assertEqual(unrelated.get("state"), cc.SATISFIED)
        plain = cc.evaluate_condition(condition, facts={"t-fact-stage": True},
                                      active_condition_ids={"t-cond-stage", "t-cond-other"})
        self.assertEqual(plain.get("state"), cc.SATISFIED)

    def test_derived_conditions(self):
        for derived in (
            {"id": "t-cond-d1", "mode": "fact", "fact": "t-fact-d"},
            {"id": "t-cond-d2", "expression": {"op": "fact", "id": "t-fact-d"}},
            {"id": "t-cond-d3", "conditionType": "derived", "mode": "none"},
            {"id": "t-cond-d4", "derived": True, "mode": "none"},
        ):
            result = cc.evaluate_condition(derived, active_condition_ids={derived["id"]})
            self.assertTrue(result.get("state") != cc.SATISFIED
                    or result.get("reason") != "explicit_active_condition",
                    f"derived condition must not be activatable: {derived} -> {result!r}")
        base = cc.evaluate_condition({"id": "t-cond-base"},
                                     active_condition_ids={"t-cond-base"})
        self.assertTrue(base.get("state") == cc.SATISFIED
                and base.get("reason") == "explicit_active_condition",
                f"a legacy base fact stays activatable, got {base!r}")

    def test_cycle_and_missing_condition(self):
        cycle = cc.evaluate_condition(
            {"id": "t-cond-cyc-a", "expression": "t-cond-cyc-b"},
            definitions={
                "t-cond-cyc-a": {"id": "t-cond-cyc-a", "expression": "t-cond-cyc-b"},
                "t-cond-cyc-b": {"id": "t-cond-cyc-b", "expression": "t-cond-cyc-a"},
            })
        self.assertEqual(cycle.get("state"), cc.UNKNOWN)
        self.assertEqual(cycle.get("reason"), "condition_cycle")
        self_cycle = cc.evaluate_condition(
            {"id": "t-cond-self", "expression": "t-cond-self"},
            definitions={"t-cond-self": {"id": "t-cond-self", "expression": "t-cond-self"}})
        self.assertEqual(self_cycle.get("reason"), "condition_cycle")
        missing = cc.evaluate_condition(
            {"id": "t-cond-badref", "expression": "t-cond-undefined"}, definitions={})
        self.assertEqual(missing.get("state"), cc.UNKNOWN)
        self.assertEqual(missing.get("reason"), "condition_bad_reference")

    def test_archived_acquisition_and_navigation_states(self):
        self.assertEqual(rc.STATUS_MAPPING["unreachable", None], "unreachable")
        for state, status in (("satisfied", "ok"), ("unsatisfied", "acquisition_blocked"),
                              ("unknown", "acquisition_unknown"), ("consumed", "acquisition_consumed")):
            self.assertEqual(rc.STATUS_MAPPING["reachable", state], status)

    def test_response_states(self):
        ok_envelope = {
            "requestId": "r", "snapshotId": "s", "activationSequence": 1,
            "rulesVersion": "v", "status": "ok",
            "navigation": {"state": "reachable"},
            "acquisition": {"state": "satisfied"},
            "explanation": {"category": "none", "items": []},
        }
        self.assertEqual(rc.validate_response_envelope(ok_envelope), [])
        problems = rc.validate_response_envelope({
            "status": "ok",
            "navigation": {"state": "reachable"},
            "acquisition": {"state": "unsatisfied"},
            "explanation": {"category": "none", "items": []},
        })
        self.assertTrue(any("status mapping" in p for p in problems),
                f"reachable+unsatisfied must not map to ok: {problems!r}")
        problems = rc.validate_response_envelope({
            "status": "totally-new",
            "navigation": {"state": "warp"},
            "acquisition": {"state": "satisfied"},
            "explanation": {"category": "nonesense", "items": []},
        })
        self.assertTrue(len(problems) >= 3, f"unknown enums must each be flagged: {problems!r}")
        self.assertTrue(not rc.validate_response_envelope({
            "status": "revoked",
            "navigation": {"state": "not_evaluated"},
            "acquisition": {"state": "not_applicable"},
            "explanation": {"category": "none", "items": []},
        }), "revoked is an explicit terminal status and skips the mapping check")
