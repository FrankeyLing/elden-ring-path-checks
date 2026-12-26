"""Observe route, evidence and identity changes through installed modules.
用已安装的程序与工具检查道路、依据和端点身份在变更后的行为。
"""

from copy import deepcopy
import json
from pathlib import Path
from runpy import run_path
import unittest

from data_maintenance import changes, contract, dependencies, identity
from routing.graph import RouteGraph

route = run_path(str(Path(__file__).resolve().parents[1] / "scripts/history.py"))["route"]


def batch(key, *operations):
    return {
        "schema": "data-change-batch@1", "batchId": "test:" + key,
        "baseSourceRevision": "test:source-1", "expectedActiveSnapshotId": "test:snapshot",
        "owner": "test:checks", "reason": "Synthetic route exercise", "operations": list(operations),
    }


def change(records, key, kind, action="retire", **overrides):
    before = records[key]
    return {
        "operationId": "test:op-" + key, "action": action, "recordType": kind, "recordId": key,
        "expectedBeforeDigest": contract.canonical(before.get("fields", before)), "evidenceRefs": [key],
        "declaredDependentActions": [], **overrides,
    }


class Changes(unittest.TestCase):
    def setUp(self):
        self.cases = json.loads(Path(__file__).with_name("fixtures").joinpath("t11-t15-changes.json").read_bytes())
        self.assertIs(self.cases["__testOnly"], True)

    def test_retire_one_product_from_shared_merchant(self):
        case = self.cases["t11"]
        items, target = case["records"], case["retireRelationId"]
        merchant, kept = case["sharedMerchantId"], case["untouchedRelationId"]
        original = deepcopy(items)
        request = batch("merchant", change(items, target, "acquisition_relation", evidenceRefs=["t-evidence-price-list"]))
        conflicts = changes.detect_conflicts(request, items)
        self.assertTrue(any(e["sharedObjectId"] == merchant and kept in e["inboundDependencies"] for e in conflicts))
        updated = changes.apply_operations(request, items)["records"]
        self.assertEqual(updated[target]["state"], "retired")
        for key in (merchant, kept):
            self.assertEqual(updated[key], original[key])

    def test_take_the_detour_after_closing_a_road(self):
        case = self.cases["t12"]
        edges = {edge["id"]: edge for edge in case["edges"]}

        def taken(available):
            state = RouteGraph(case["nodes"], available, {})
            result = route(state, case["originNodeId"], case["targetNodeId"])
            self.assertEqual(result["state"], "reachable")
            return result["edges"]

        primary = [key for key, edge in edges.items() if edge["roadId"] == case["removedRoadId"]]
        alternate = [key for key, edge in edges.items() if edge["roadId"] == case["alternateRoadId"]]
        self.assertEqual(taken(list(edges.values())), primary)
        request = batch("detour", *(change(edges, key, "route_edge") for key in primary))
        updated = changes.apply_operations(request, edges)["records"]
        for key in primary:
            self.assertEqual(updated[key]["state"], "retired")
        for key in alternate:
            self.assertEqual(updated[key], edges[key])
        self.assertEqual(taken([e for e in updated.values() if e.get("state") != "retired"]), alternate)

    def test_only_evidence_revoked(self):
        case = self.cases["t13"]
        source, claim = case["soleEvidenceId"], case["dependentClaimId"]
        records = case["records"]
        original = deepcopy(records[source])
        request = batch("single", change(records, source, "source_block", "revoke_evidence"))
        result = changes.apply_operations(request, records)
        self.assertEqual(result["records"][claim]["state"], "revoked_evidence")
        for field in ("material", "contentDigest"):
            self.assertEqual(result["records"][source][field], original[field])
        evidence = result["applied"][0]["affected"]
        self.assertTrue(any(row["objectId"] == claim and row["reason"] for row in evidence))

    def test_independent_evidence(self):
        case = self.cases["t14"]
        records = case["records"]
        ops = [change(records, key, "source_block", "revoke_evidence") for key in case["evidenceIds"]]
        one = changes.apply_operations(batch("one", ops[0]), records)
        self.assertEqual(one["records"][case["claimId"]]["state"], "active")
        self.assertEqual(one["applied"][0]["affected"][0]["remainingEvidence"], case["evidenceIds"][1:])
        both = changes.apply_operations(batch("both", *ops), records)
        self.assertEqual(both["records"][case["claimId"]]["state"], "revoked_evidence")
        for result in (one, both):
            for field in ("independentClaimId", "independentEvidenceId"):
                self.assertEqual(result["records"][case[field]], records[case[field]])

    def test_new_shortcut_invalidates_negative_and_positive_results(self):
        case = self.cases["t15"]
        fields = dict(snapshot_id=case["newSnapshotId"], rules_version=case["rulesVersion"],
                      activation_sequence=case["newActivationSequence"], origin=case["originNodeId"],
                      resolved_target={"kind": "node", "nodeId": case["targetNodeId"]}, facts={}, phases={},
                      known_entity_ids=[], activated_grace_ids=[], preference_id="balanced", simulated=False)
        old = dict(snapshot_id=case["oldSnapshotId"], activation_sequence=case["oldActivationSequence"])
        missing = dict(resolved_target={"kind": "node", "nodeId": "t-node-cut-off"})
        variants = [{}, old, missing, {**old, **missing}, {"snapshot_id": case["otherSnapshotId"]},
                    {"rules_version": case["otherRulesVersion"]}, {"activation_sequence": case["otherActivationSequence"]}]
        self.assertEqual(len({dependencies.route_cache_key(**{**fields, **v}) for v in variants}), len(variants))
        rules = {"rules": [{"ruleId": "test:bridge", "scope": "record", "changeKind": "change_route_traversal",
                            "recordTypes": ["route_edge"], "changedFields": ["cost"], "recheckRecordTypes": ["binding"],
                            "notRedoRecordTypes": ["search_index_entry"]}]}
        impact = dependencies.impacted_objects(case["impactChanges"], case["dependencyBundle"], impact_rules=rules)
        self.assertCountEqual(impact["impacted"], case["expectedImpacted"])
        self.assertIn(case["unrelatedItemNameIndexId"], impact["unaffected"])
        self.assertIn("test:bridge", str(impact["matchedRules"]))

    def test_endpoint_identity(self):
        points = [{"nativeId": key, "map": "t-map", "nodeId": "t-node-" + key,
                   "kind": "fixed_pickup", "bindingIds": ["bind-" + key]} for key in ("a", "b", "c")]
        points[-1]["bindingIds"].append("second")
        offer = {"id": "t-rel-shard", "entityId": "t-item-shard", "method": "pickup",
                 "map": "t-map", "sourceNamespace": "t-ns", "endpoints": points}

        def adopt(endpoints, **updates):
            relation = {**offer, "endpoints": endpoints, **updates}
            rows = identity.adopt_legacy_endpoints(relation, source_revision="test:v1")["endpoints"]
            return {row["nodeId"]: row for row in rows}

        original = adopt(points)
        for group in (points[::-1], points[1:]):
            for node, item in adopt(group).items():
                self.assertEqual(item["endpointId"], original[node]["endpointId"])
        self.assertCountEqual(original["t-node-c"]["bindingIds"], ["bind-c", "second"])
        table = identity.build_migration_table(offer, source_revision="test:v1")
        self.assertEqual(len(table), 3)
        digest = identity.endpoint_digest(points[0])
        wanted = original["t-node-a"]["endpointId"]
        for revision, index, value, expected in [
            ("test:v1", 0, digest, wanted), ("test:v1", 2, digest, None),
            ("test:bad", 0, digest, None), ("test:v1", 0, "other", None),
        ]:
            result = identity.resolve_legacy_reference(offer["id"], index, value, migration_table=table,
                                                       source_revision=revision)
            self.assertEqual(result, expected)
        before, after = [adopt([{**points[0], "stage": phase}])["t-node-a"] for phase in ("before", "after")]
        self.assertNotEqual(before["endpointId"], after["endpointId"])
        extra = adopt([{**points[0], "bindingIds": ["other"]}], id="t-rel-other", entityId="t-item-other")
        point = original["t-node-a"]
        self.assertEqual(extra["t-node-a"]["physicalInstanceId"], point["physicalInstanceId"])
        self.assertEqual(point["bindingIds"], ["bind-a"])
        self.assertEqual(extra["t-node-a"]["bindingIds"], ["other"])
        with self.assertRaises(ValueError):
            identity.assert_not_recycled(wanted, [wanted])

    def test_same_batch_retry(self):
        records = {key: {"recordId": key} for key in ("t-rel-sword", "t-rel-extra")}
        first, other = [change(records, key, "acquisition_relation") for key in records]
        store = changes.MemoryStore()
        request = batch("retry", first)
        received = changes.receive_batch(request, store=store)
        repeated = changes.receive_batch(request, store=store)
        self.assertTrue(repeated["idempotent"])
        self.assertEqual(received["activationSequence"], repeated["activationSequence"])
        with self.assertRaises(changes.ChangeConflict) as caught:
            changes.receive_batch(batch("retry", other), store=store)
        self.assertEqual(caught.exception.status_code, 409)
        digest = contract.canonical_batch_digest
        self.assertNotEqual(digest(batch("two", first, other)), digest(batch("two", other, first)))
        self.assertEqual(digest(request), digest({**request, "batchDigest": "forged"}))

    def test_conflicting_batch(self):
        records = {
            "t-rel-shared": {"recordType": "acquisition_relation",
                             "fields": {"item": "t-item-x", "endpointNodeId": "t-node-a"}},
            "t-edge": {"recordType": "route_edge", "fields": {"from": "t-node-a", "to": "t-node-b", "cost": 1}},
            "t-node-a": {"recordType": "route_node", "fields": {"name": "A"}},
        }
        updated = {"item": "t-item-x", "endpointNodeId": "t-node-b"}
        first = batch("replace", change(records, "t-rel-shared", "acquisition_relation", "replace",
                                        payload={"fields": updated}))
        effective = changes.apply_operations(first, records)["records"]
        original = deepcopy(effective)
        store = changes.MemoryStore(active_records=effective)
        record = changes.receive_batch(first, store=store)
        store.save_batch_record({**record, "state": "active", "activationSequence": 1})
        retire = batch("retire", change(effective, "t-rel-shared", "acquisition_relation"))
        errors = changes.detect_conflicts(retire, store=store, active_records=effective)
        self.assertTrue(any(e.get("recordId") == "t-rel-shared" and e["errorCode"] for e in errors), errors)
        close = batch("remove", change(effective, "t-node-a", "route_node"))
        errors = changes.detect_conflicts(close, store=changes.MemoryStore(), active_records=effective)
        self.assertIn("dangling_edge_reference", {e["errorCode"] for e in errors})
        self.assertEqual(effective, original)
        self.assertEqual(effective["t-edge"]["fields"]["to"], "t-node-b")
