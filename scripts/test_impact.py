"""Check rebuild scope against an explicit copy of the installed policy.
按指定的安装规则核验重建范围和重建结果。
"""

from copy import deepcopy
import json
import os
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from data_maintenance import changes, dependencies, preparation
from data_maintenance.release_records import read, write

FIXTURES = Path(__file__).resolve().parents[1] / "版本契约/fixtures"


def fixture(name):
    case = json.loads((FIXTURES / name).read_bytes())
    if case["__testOnly"] is not True:
        raise ValueError(f"Expected synthetic inputs for {name}")
    return case


class ImpactTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.policy = dependencies.load_impact_rules(Path(os.environ["IMPACT_RULES"]))

    def test_global_rule_change(self):
        case = fixture("t26-rules.json")
        hints = case["globalRowHints"]
        rule, = [r for r in self.policy["rules"] if r["ruleId"] == hints["ruleId"]]
        self.assertEqual(rule["scope"], hints["scopeValue"])
        self.assertIn("all_data", rule["mustRecheck"])
        for key, value in rule.items():
            if key.casefold() in hints["forbiddenTruthyKeys"]:
                self.assertIsNot(value, True)

        keys = []
        inputs = case["objects"]
        delta = [case["globalChange"]]
        for version in (case["rulesVersionV1"], case["rulesVersionV2"]):
            entry = dependencies.route_cache_key(**case["cacheKeyFields"], rules_version=version)
            self.assertEqual(entry, dependencies.route_cache_key(**case["cacheKeyFields"], rules_version=version))
            keys.append(entry)
            index = dependencies.build_record_dependencies(inputs, rule_version=version)
            self.assertEqual(dependencies.file_digest_vs_object_digest(index)["counts"],
                             {"files": case["expectedFileDigestCount"], "objects": case["expectedObjectDigestCount"]})
            report = dependencies.impacted_objects(delta, index, impact_rules=self.policy)
            self.assertEqual(report["ruleVersion"], version)
            self.assertTrue(report["globalScope"])
            self.assertEqual(report["checksSkipped"], 0)
            self.assertEqual(report["impactedCount"], len(inputs))
            self.assertCountEqual(report["impacted"], [row["objectId"] for row in inputs])
        self.assertNotEqual(*keys)

        incomplete = deepcopy(inputs)
        incomplete[0]["directDeps"].append("t-missing")
        index = dependencies.build_record_dependencies(incomplete, rule_version=case["rulesVersionV2"])
        self.assertIn("t-missing", index["missingDependencyIds"])
        del index["records"][inputs[-1]["objectId"]]["ruleVersion"]
        report = dependencies.impacted_objects(delta, index, impact_rules=self.policy)
        self.assertIn(inputs[-1]["objectId"], report["impacted"])
        with self.assertRaises(dependencies.DependencyInputError):
            dependencies.impacted_objects(delta, {"records": {}}, impact_rules=self.policy)

    def test_changes_match_the_complete_records(self):
        case = fixture("t27-changes.json")
        for name, edit in case["changeClasses"].items():
            with self.subTest(action=name):
                source = deepcopy(case["baseRecords"])
                expected = {**case["baseRecords"], edit["recordId"]: edit["operations"][0]["payload"]}
                actual = changes.apply_operations(edit, source)
                self.assertFalse(actual["skipped"])
                comparison = dependencies.compare_incremental_vs_full(actual["records"], expected)
                self.assertTrue(comparison["equivalent"], comparison["differences"])
                index = dependencies.build_record_dependencies(
                    [{"objectId": key, "fields": value, "recordType": value["recordType"]}
                     for key, value in expected.items()], rule_version=case["rulesVersion"])
                report = dependencies.impacted_objects([case["impactChanges"][name]], index, impact_rules=self.policy)
                self.assertLessEqual(set(edit["mustBeImpacted"]), set(report["impacted"]))

    def test_equal_counts_do_not_hide_differences(self):
        case = fixture("t27-changes.json")
        for control in case["controls"]:
            with self.subTest(case=control["controlId"]):
                comparison = dependencies.compare_incremental_vs_full(control["left"], control["right"])
                self.assertIs(comparison["equivalent"], control["expectedEquivalent"])
                self.assertFalse(comparison["countsOnly"])
        for pair in case["fileObjectDigestCases"]:
            report = dependencies.file_digest_vs_object_digest(
                {"records": pair["objects"], "fileDigests": pair["files"]})
            self.assertEqual(report["counts"], {"files": pair["expectedFileCount"], "objects": pair["expectedObjectCount"]})

    def test_missing_artifacts(self):
        for case in fixture("t28-missing.json")["missingArtifactCases"]:
            with self.subTest(case=case["caseId"]), TemporaryDirectory() as folder:
                root = Path(folder)
                for name, content in case["present"].items():
                    write(root / name, content)
                report = preparation.validate_artifacts({"root": root, "requiredArtifacts": case["required"]})
                self.assertFalse(report["ok"])
                self.assertCountEqual(report["missing"], set(case["required"]) - case["present"].keys())
                empty = preparation.validate_artifacts({"root": root, "requiredArtifacts": []})
                self.assertFalse(empty["ok"])
                self.assertEqual(empty["verdict"], "no_declared_artifacts")

    def test_rebuild_from_tracked_files(self):
        case = fixture("t29-rebuild.json")
        inputs = [item["name"] for item in case["sourceFiles"]]

        def rebuild(root):
            revision = preparation.build_source_revision(root=root, tracked_inputs=inputs)
            self.assertCountEqual(revision["trackedInputs"], inputs)
            documents = {name: read(root / name) for name in revision["trackedInputs"]}
            # The fixture declares exactly which field feeds each synthetic record.
            # 样例逐条指明派生记录所用的原始字段。
            rows = [{"objectId": spec["recordId"], "recordType": spec["recordType"],
                     "fields": {ref["field"]: documents[ref["file"]][ref["field"]] for ref in spec["sources"]}}
                    for spec in case["derivedRecords"]]
            index = dependencies.build_record_dependencies(rows, rule_version=self.policy["ruleVersion"])
            return revision["sourceRevision"], {key: row["contentDigest"] for key, row in index["records"].items()}

        with TemporaryDirectory() as left, TemporaryDirectory() as right:
            first, second = Path(left), Path(right)
            for root in (first, second):
                for item in case["sourceFiles"]:
                    write(root / item["name"], item["content"])
            revision, digests = rebuild(first)
            self.assertEqual(len(digests), len(case["derivedRecords"]))
            self.assertEqual((revision, digests), rebuild(second))
            write(second / case["cachedOnlyInputName"], case["cachedOnlyInputContent"])
            write(second / case["untrackedExtraFileName"], case["untrackedExtraFileContent"])
            self.assertEqual((revision, digests), rebuild(second))
            probe = case["reverseProof"]
            path = second / probe["file"]
            payload = read(path)
            payload[probe["field"]][probe["mutateFieldPath"]] += probe["mutateSuffix"]
            write(path, payload)
            changed, observed = rebuild(second)
            self.assertNotEqual(changed, revision)
            self.assertEqual(digests.keys(), observed.keys())
            self.assertCountEqual([key for key in observed if observed[key] != digests[key]], probe["mustChangeRecordIds"])
