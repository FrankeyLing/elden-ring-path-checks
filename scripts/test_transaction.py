"""Exercise the maintenance transaction against isolated, verified generations.
在隔离目录中用通过检验的候选版本复现切换与恢复。
"""

from concurrent.futures import ThreadPoolExecutor
import errno
import json
import os
from pathlib import Path
from tempfile import TemporaryDirectory
import threading
import unittest
from unittest.mock import patch

from check_release_candidate import check
from test_install import CHECKER, invoke, variant_recipe
from data_maintenance import activation, preparation
from data_maintenance.release_records import GRAPH, POLICY, REFERENCES, baseline, read, verify_report, write
from scripts.stage_candidate import stage
from routing.runtime import RuntimeManager, VersionConflict
from routing.watcher import watch_generation
from scripts.snapshot_reader import load_active_artifact_manifest


RUINS = Path(os.environ["RUINS"]).resolve(strict=True)
CONFIG = read(RUINS / "config.json")


def ruin_files(root, variant):
    directory = root.with_name("ruins-" + variant)
    recipe = directory / "recipe.json"
    if not recipe.exists():
        variant_recipe(RUINS / "recipe.json", directory, variant)
    return stage(root, recipe)


def prepare(root, batch_id, variant=None):
    candidate = ruin_files(root, variant or batch_id)
    plan = preparation.plan_install(root, candidate, batch_id)
    directory = root / activation.AREA / "staging" / batch_id
    write(directory / "plan.json", plan)
    write(directory / "acceptance.json", check(root, candidate, CONFIG, plan, "fixture"))
    return preparation.prepare_batch(root=root, config=CONFIG, plan=plan, staging_dir=directory)


def install(root, receipt, manager=None, config=CONFIG):
    current = receipt["plan"]["baseline"]
    return activation.activate_prepared(root=root, config=config, receipt=receipt, expected_active=current,
                                        initialize=current is None, runtime_manager=manager)


class Installation(unittest.TestCase):
    def setUp(self):
        temporary = TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name) / "installation"
        self.root.mkdir()
        self.manager = RuntimeManager(root=self.root)
        self.manager.require_active_pointer_match(True)
        self.area = self.root / activation.AREA
        self.path = self.root / activation.POINTER

    def current(self):
        return baseline(load_active_artifact_manifest(self.root))

    def activate(self, batch_id):
        return install(self.root, prepare(self.root, batch_id), self.manager)

    def recover(self):
        return activation.recover_after_crash(root=self.root, config=CONFIG, runtime_manager=self.manager)


class Admission(Installation):
    def test_empty_directory_and_repeated_build(self):
        self.assertFalse(self.manager.load_active()["ready"])
        self.assertEqual([], list(self.root.iterdir()))
        a = ruin_files(self.root, "A")
        self.assertEqual(a, ruin_files(self.root, "A"))
        self.assertFalse(self.path.exists())
        receipt = prepare(self.root, "A")
        self.assertFalse(self.path.exists())
        with self.assertRaises(ValueError):
            activation.activate_prepared(root=self.root, config=CONFIG, receipt=receipt, expected_active=None)
        self.assertFalse(self.path.exists())
        first = install(self.root, receipt)
        self.assertEqual(first["activationSequence"], 1)
        self.assertFalse(first["releaseAllowed"])
        before = {p: p.stat().st_mtime_ns for p in self.root.rglob("*")}
        self.assertEqual(baseline(first), baseline(self.manager.load_active()))
        self.assertEqual(before, {p: p.stat().st_mtime_ns for p in self.root.rglob("*")})

    def test_bound_inputs(self):
        first = self.activate("A")
        for name in (GRAPH, REFERENCES, POLICY):
            with self.subTest(name=name):
                receipt = prepare(self.root, name.split("/")[-1])
                candidate = receipt["acceptance"]["candidateManifest"]
                path = (self.root if name == POLICY else self.root / candidate["generationPath"]) / name
                if name != POLICY:
                    # Even a matching loose copy must not mask a missing file in a sealed generation.
                    # 即使安装根目录有相同的散件，也不能用它绕过封存版本中的缺件。
                    write(self.root / name, read(path))
                if name == GRAPH:
                    path.unlink()
                else:
                    write(path, {**read(path), "changed": True})
                with self.assertRaises((FileNotFoundError, ValueError)):
                    install(self.root, receipt, self.manager)
                self.assertEqual(self.current(), baseline(first))

    def test_failed_checks_and_modified_reports(self):
        receipt = prepare(self.root, "A")
        report = receipt["acceptance"]
        for table, name, bad_value in (
            (report, "releaseAllowed", True), (report, "scope", "public"),
            (report["checks"][0], "passed", False), (report["repositories"], "tools", "edited"),
            (report, "toolArguments", {}), (report["identity"]["versions"], "programVersion", "changed"),
            (receipt["plan"], "conflicts", ["missing"]), (receipt, "candidateDigest", "invalid"),
        ):
            with self.subTest(field=name), patch.dict(table, {name: bad_value}):
                with self.assertRaises(ValueError):
                    install(self.root, receipt, self.manager)
        with self.assertRaises(ValueError):
            install(self.root, receipt, self.manager, config={"maxCandidateEdges": 3})
        self.assertFalse(self.path.exists())

    def test_no_acceptance_for_empty_or_incomplete_runs(self):
        report = prepare(self.root, "A")["acceptance"]
        candidate = report["candidateManifest"]
        specs = Path(__file__).resolve().parents[1] / "版本契约/fixtures/t28-missing.json"
        fixtures = json.loads(specs.read_bytes())["emptyTestSets"]
        for key, test in fixtures.items():
            checks = report["checks"][:4]
            for case, check in zip(test["results"], report["checks"][4:], strict=False):
                if case["status"] != "SKIP":
                    checks.append({**check, "passed": case["status"] == "PASS"})
            with self.subTest(key=key), self.assertRaisesRegex(ValueError, "Failed or missing acceptance"):
                verify_report(self.root, CONFIG, candidate, {**report, "checks": checks})
        with self.assertRaisesRegex(ValueError, "Incomplete acceptance"):
            verify_report(self.root, CONFIG, candidate, {**report, "cases": []})

    def test_joint_changes_to_expectations_and_results(self):
        report = prepare(self.root, "A")["acceptance"]
        candidate = report["candidateManifest"]
        cases = report["cases"]
        fixed, results = report["checks"][:4], report["checks"][4:]
        changed = {**cases[0], "name": "renamed"}
        for cause, expected, observed in (
            ("omit", cases[1:], results[1:]),
            ("duplicate", cases + cases[:1], results + results[:1]),
            ("rename", [changed, *cases[1:]], [{**results[0], "name": "renamed"}, *results[1:]]),
            ("origin", [{**cases[0], "origin": "elsewhere"}, *cases[1:]], results),
            ("swap", cases[::-1], results[::-1]),
        ):
            with self.subTest(cause=cause), self.assertRaisesRegex(ValueError, "Unexpected acceptance cases"):
                verify_report(self.root, CONFIG, candidate, {**report, "cases": expected, "checks": fixed + observed})
        self.assertFalse(self.path.exists())

    def test_receipt_must_match_approved_installation_and_files(self):
        report = prepare(self.root, "A")["acceptance"]
        candidate = report["candidateManifest"]
        fixed = {row["name"]: row["detail"] for row in report["checks"][:4]}
        for name in ("program", "tools", "tests"):
            with self.subTest(name=name), patch.dict(report["repositories"], {name: "1" * 64}):
                with self.assertRaisesRegex(ValueError, "approved configuration"):
                    verify_report(self.root, CONFIG, candidate, report)
        with self.assertRaisesRegex(ValueError, "environment"):
            verify_report(self.root, CONFIG, candidate, {**report, "environment": {"python": "3.12"}})
        for group, name, value in (
            ("graph", "nodes", 0), ("profiles", "default", "unknown"), ("references", "anchors", 0),
        ):
            with self.subTest(group=group), patch.dict(fixed[group], {name: value}):
                with self.assertRaisesRegex(ValueError, f"disagree: {group}"):
                    verify_report(self.root, CONFIG, candidate, report)
        extra = {"edges": fixed["graph"]["edges"] + 1}
        with patch.dict(fixed["graph"], extra), patch.dict(fixed["resources"], extra):
            with self.assertRaisesRegex(ValueError, "disagree: graph"):
                verify_report(self.root, CONFIG, candidate, report)
        self.assertFalse(self.path.exists())

    def test_observed_edges_keys_and_status_are_exact(self):
        report = prepare(self.root, "A")["acceptance"]
        candidate = report["candidateManifest"]
        reachable, denied = report["checks"][4], report["checks"][-1]
        for row, name, values in (
            (reachable["detail"], "keysUsed", (True, 1.0, 0)),
            (denied["detail"], "keysUsed", (0, 1)),
            (reachable["detail"], "blockedEdges", ("enter", [], ["unknown"], ["enter", "enter"], ["unlock"])),
            (reachable, "status", ("failed",)),
        ):
            for value in values:
                with self.subTest(field=name, value=value), patch.dict(row, {name: value}):
                    with self.assertRaises(ValueError):
                        verify_report(self.root, CONFIG, candidate, report)
        del reachable["detail"]["blockedEdges"]
        with self.assertRaises(ValueError):
            verify_report(self.root, CONFIG, candidate, report)

    def test_missing_acceptance_and_wrong_plan(self):
        first = self.activate("A")
        receipt = prepare(self.root, "B")
        stage = self.area / "staging" / "unverified"
        inputs = {"root": self.root, "config": CONFIG, "staging_dir": stage, "plan": receipt["plan"]}
        with self.assertRaisesRegex(FileNotFoundError, "acceptance.json"):
            preparation.prepare_batch(**inputs)
        with patch.dict(receipt["plan"], batchId="C"), self.assertRaisesRegex(ValueError, "another batch"):
            preparation.prepare_batch(**inputs, acceptance=receipt["acceptance"])
        self.assertFalse((stage / "prepared-receipt.json").exists())
        self.assertEqual(self.current(), baseline(first))

    def test_runtime_rejects_previously_unbound_input(self):
        self.activate("A")
        candidate = prepare(self.root, "B")
        before = self.path.read_bytes()

        def mismatch(*_):
            return {"graph": {}, "mapAnchorContextIdentity": {"matchesActiveVersion": False}}

        from routing.runtime import RuntimeActivationError
        rejected = RuntimeManager(root=self.root, config={"contextLoader": mismatch})
        with self.assertRaisesRegex(RuntimeActivationError, "does not match"):
            install(self.root, candidate, rejected)
        self.assertEqual(self.path.read_bytes(), before)

    def test_disk_full_before_receipt(self):
        first = self.activate("A")
        with patch.object(preparation, "write", side_effect=OSError(errno.ENOSPC, "disk full")):
            with self.assertRaises(OSError) as error:
                prepare(self.root, "B")
        self.assertEqual(error.exception.errno, errno.ENOSPC)
        self.assertFalse((self.area / "staging/B/prepared-receipt.json").exists())
        self.assertEqual(self.current(), baseline(first))


class Switching(Installation):
    def test_retry_older_batch_and_pin(self):
        receipt = prepare(self.root, "A")
        first = install(self.root, receipt, self.manager)
        held = self.manager.acquire(*self.current().values())
        self.addCleanup(self.manager.release, held)
        previous_graph = held.graph
        second = self.activate("B")
        before = self.path.read_bytes()
        retry = install(self.root, receipt, self.manager)
        self.assertTrue(retry["idempotent"])
        self.assertEqual(baseline(first), baseline(retry))
        self.assertEqual(baseline(second), retry["current"])
        self.assertEqual(before, self.path.read_bytes())
        self.assertEqual(held.version_triple(), baseline(first))
        self.assertIs(held.graph, previous_graph)
        self.assertEqual(self.manager.reference_count(held), 1)
        self.assertEqual(self.manager.current().version_triple(), baseline(second))
        with self.assertRaises(VersionConflict):
            self.manager.acquire(*baseline(first).values())

    def test_conflict_identifies_the_changed_component(self):
        self.activate("A")
        for key in self.current():
            version = self.current()
            version[key] = 99 if key == "activationSequence" else "unrelated"
            with self.subTest(field=key), self.assertRaises(VersionConflict) as raised:
                self.manager.acquire(*version.values())
            self.assertEqual(raised.exception.status_code, 409)
            self.assertEqual(raised.exception.error_code, "version_conflict")
            self.assertEqual(raised.exception.field, key)

    def test_concurrent_identical_contents(self):
        self.activate("A")
        candidates = [prepare(self.root, name, "same") for name in ("B", "C")]
        self.assertEqual(*[r["candidateDigest"] for r in candidates])
        barrier = threading.Barrier(2, timeout=5)
        original = self.manager.prepare_activation_record

        def rendezvous(*args):
            result = original(*args)
            barrier.wait()
            return result

        with patch.object(self.manager, "prepare_activation_record", rendezvous), ThreadPoolExecutor(2) as pool:
            results = [pool.submit(install, self.root, r, self.manager) for r in candidates]
            errors = [f.exception(timeout=10) for f in results if f.exception(timeout=10)]
        self.assertEqual(len(errors), 1)
        self.assertIn("Baseline changed", str(errors[0]))
        self.assertEqual(self.current()["activationSequence"], 2)
        self.assertEqual(self.current(), self.manager.current().version_triple())

    def test_readers_wait_for_memory_swap(self):
        self.activate("A")
        receipt = prepare(self.root, "B")
        reached = threading.Event()
        allow = threading.Event()
        original = self.manager.apply_activation_record

        def paused(*args):
            reached.set()
            self.assertTrue(allow.wait(5))
            return original(*args)

        with patch.object(self.manager, "apply_activation_record", paused), ThreadPoolExecutor(2) as pool:
            writer = pool.submit(install, self.root, receipt, self.manager)
            self.assertTrue(reached.wait(5))
            reader = pool.submit(self.manager.current)
            try:
                with self.assertRaises(TimeoutError):
                    reader.result(timeout=0.1)
            finally:
                allow.set()
            self.assertEqual(reader.result().version_triple(), baseline(writer.result()))

    def test_unsynchronized_process_refuses_plans(self):
        self.activate("A")
        second = install(self.root, prepare(self.root, "B"))
        self.assertIsNone(self.manager.current())
        self.assertFalse(self.manager.state()["ready"])
        self.assertEqual(baseline(second), baseline(self.manager.load_active()))


class Rollback(Installation):
    def revert(self, target, expected):
        return activation.rollback(root=self.root, config=CONFIG, target_snapshot=target,
                                   expected_active=expected, runtime_manager=self.manager)

    def test_revoked_by_identity_and_path(self):
        a = self.activate("A")
        directory = read(self.path)["generationPath"]
        b = self.activate("B")
        floor = self.area / "revocation-floor.json"
        write(floor, {"revoked": [{"recordId": "marker-A"}]})
        before = floor.read_bytes()
        for target in (a["snapshotId"], a["candidateDigest"], directory, str(self.root / directory)):
            with self.subTest(target=target), self.assertRaisesRegex(ValueError, "marker-A"):
                self.revert(target, baseline(b))
        self.assertEqual(before, floor.read_bytes())
        self.assertEqual(self.current(), baseline(b))

    def test_rollback_gets_new_sequence(self):
        a = self.activate("A")
        b = self.activate("B")
        restored = self.revert(a["snapshotId"], baseline(b))
        self.assertEqual(restored["snapshotId"], a["snapshotId"])
        self.assertEqual(restored["activationSequence"], 3)
        self.assertEqual(self.current(), baseline(restored))
        self.assertTrue(self.revert(a["snapshotId"], baseline(b))["idempotent"])
        with self.assertRaisesRegex(ValueError, "baseline"):
            self.revert(b["snapshotId"], baseline(a))


class Recovery(Installation):
    def test_faults(self):
        first = self.activate("A")
        original = activation.write
        for index, (stage, expected, sequence) in enumerate((
            ("intent", "confirmed", 1), ("pointer", "not_switched", 1),
            ("ready", "confirmed", 3), ("receipt", "confirmed", 4),
        )):
            with self.subTest(stage=stage):
                receipt = prepare(self.root, stage)

                def interrupt(path, row):
                    if (stage == "intent" and row.get("status") == "switching"
                            or stage == "pointer" and path == self.path
                            or stage == "receipt" and row.get("status") == "active"):
                        raise OSError(stage)
                    original(path, row)

                with patch.object(activation, "write", interrupt), self.assertRaisesRegex(OSError, stage):
                    if stage == "ready":
                        with patch.object(self.manager, "apply_activation_record", side_effect=OSError(stage)):
                            install(self.root, receipt, self.manager)
                    else:
                        install(self.root, receipt, self.manager)
                if stage == "ready":
                    self.assertFalse(self.manager.state()["ready"])
                recovered = self.recover()
                self.assertEqual(recovered["outcome"], expected)
                self.assertEqual(recovered["sequenceHighWater"], index + 1)
                self.assertEqual(recovered["activationSequence"], sequence)
                self.assertEqual(self.current(), baseline(self.recover()))
                intended = first["snapshotId"] if index < 2 else receipt["candidateSnapshotId"]
                self.assertEqual(self.manager.current().snapshot_id, intended)

    def test_bad_switched_generation(self):
        first = self.activate("A")
        self.activate("B")
        (self.root / read(self.path)["generationPath"] / REFERENCES).write_bytes(b"{}")
        result = self.recover()
        self.assertEqual(result["outcome"], "restored")
        self.assertEqual(result["snapshotId"], first["snapshotId"])
        self.assertEqual(result["activationSequence"], 3)
        self.assertEqual(self.current(), baseline(self.recover()))
        failed = activation.batch_status(root=self.root, batch_id="B")
        self.assertEqual(failed["state"], "failed")
        self.assertTrue(failed["reason"])

    def test_torn_recovery_log(self):
        self.area.mkdir(parents=True)
        path = self.area / "recovery-log.jsonl"
        for tail in (b'{"activationSequence":7', b'  ', b'{"activationSequence":"7"}\n'):
            with self.subTest(tail=tail):
                path.write_bytes(tail)
                with self.assertRaises(ValueError):
                    self.recover()
                with self.assertRaises(ValueError):
                    self.activate("A")
                self.assertFalse(self.path.exists())
                self.assertEqual(path.read_bytes(), tail)

    def test_legacy_high_water(self):
        self.area.mkdir(parents=True)
        log = self.area / "recovery-log.jsonl"
        log.write_bytes(b'{"activationSequence":7,"stage":"active"}\n')
        before = log.read_bytes()
        self.assertEqual(self.recover()["sequenceHighWater"], 7)
        self.assertFalse(self.path.exists())
        self.assertEqual(self.activate("A")["activationSequence"], 8)
        self.assertEqual(log.read_bytes(), before)


class LiveCommands(Installation):
    def setUp(self):
        super().setUp()
        self.manager, port = self.enterContext(watch_generation(self.root, port=0))
        self.config = {**CONFIG, "listenHost": "127.0.0.1", "listenPort": port}
        write(self.root / "config.json", self.config)

    def command(self, *arguments):
        return invoke(*arguments, "--root", self.root, "--config", self.root / "config.json")

    def run_change(self, *args):
        result = json.loads(self.command("-m", "scripts.data_change", *args))
        self.assertTrue(result["ok"])
        return result

    def prepare_receipt(self, batch):
        candidate = ruin_files(self.root, batch)
        directory = self.root / candidate["generationPath"]
        stage = self.area / "staging" / batch
        plan = stage / "plan.json"
        self.run_change("plan-install", "--batch-id", batch, "--candidate", directory / "candidate.json", "--out", plan)
        self.command(CHECKER, "--candidate", directory / "candidate.json", "--scope", "fixture",
                     "--plan", plan, "--out", stage / "acceptance.json")
        report = self.run_change("prepare", "--plan", plan, "--staging", stage)
        self.assertTrue(report["verificationOk"])
        self.assertFalse(report["affectedTheLiveVersion"])
        return report["prepared"], plan

    def test_live_maintenance(self):
        a, _ = self.prepare_receipt("A")
        first = self.run_change("initialize", "--prepared", a)
        self.assertTrue(first["onlineRuntimeSynchronized"])
        self.assertEqual(baseline(first), baseline(self.manager.state()))
        b, prior = self.prepare_receipt("B")
        second = self.run_change("activate", "--prepared", b, "--expected-active", prior)
        self.assertTrue(second["onlineRuntimeSynchronized"])
        self.assertEqual(baseline(second), baseline(self.manager.state()))
        self.assertFalse(self.run_change("inspect", "--batch-id", "A")["active"])
        retry = self.run_change("initialize", "--prepared", a)
        self.assertEqual(retry["current"], baseline(second))
        self.assertFalse(retry["affectedTheLiveVersion"])
        self.assertEqual(self.current(), baseline(self.manager.state()))
        saved = self.root / "before-rollback.json"
        write(saved, self.current())
        result = self.run_change("rollback", "--target-snapshot", first["snapshotId"], "--expected-active", saved)
        self.assertTrue(result["onlineRuntimeSynchronized"])
        self.assertEqual(result["activationSequence"], 3)
        self.assertEqual(result["snapshotId"], first["snapshotId"])
        recovery = self.run_change("recover")
        self.assertEqual(baseline(result), baseline(recovery))
        self.assertEqual(self.current(), baseline(self.manager.state()))


class PlanningCommands(Installation):
    def test_commands(self):
        module = ("-m", "scripts.data_change")
        help_text = invoke(*module, "--help")
        actions = ["validate", "plan", "plan-install", "prepare", "inspect", "initialize", "activate", "rollback", "recover"]
        for action in actions:
            self.assertIn(action, help_text)
            self.assertIn(action, invoke(*module, action, "--help"))
        invoke(*module, "missing-command", usage_error=True)
        for action, option in [("activate", "--prepared"), ("rollback", "--target-snapshot")]:
            error = invoke(*module, action, "--root", self.root, "--config", RUINS / "config.json",
                           option, "missing", usage_error=True)
            self.assertIn("--expected-active", error)

    def test_validate_plan_and_conflict(self):
        def command(*args, rejected=False):
            response = invoke("-m", "scripts.data_change", *args, "--root", self.root, "--config",
                              RUINS / "config.json", rejected=rejected)
            return response if rejected else json.loads(response)

        write(self.root / POLICY, read(Path(os.environ["IMPACT_RULES"])))
        source, plan = self.root / "batch.json", self.root / "plan.json"
        metadata = {"recordType": "acquisition_relation", "recordId": "t-rel-ember"}
        operation = {"operationId": "test:op-1", "action": "add", **metadata,
                     "payload": {**metadata, "displayName": "Ember", "state": "active"}}
        batch = {"schema": "data-change-batch@1", "batchId": "test:batch", "baseSourceRevision": "test:source",
                 "expectedActiveSnapshotId": "test:snapshot", "owner": "test:owner",
                 "reason": "Check isolated changes", "operations": [operation]}
        write(source, batch)
        validated = command("validate", "--batch", source)
        self.assertTrue(validated["ok"])
        self.assertFalse(validated["generated"])
        self.assertFalse(validated["affectedTheLiveVersion"])
        self.assertTrue(validated["batchDigest"])
        for repeated in (False, True):
            proposed = command("plan", "--batch", source, "--out", plan)
            self.assertTrue(plan.is_file())
            self.assertFalse(proposed["affectedTheLiveVersion"])
            self.assertIs(proposed["idempotent"], repeated)
            self.assertTrue(proposed["recordState"])
        report = command("inspect", "--batch-id", batch["batchId"])
        self.assertFalse(report["active"])
        self.assertEqual(report["batchId"], batch["batchId"])
        self.assertEqual(report["batchDigest"], validated["batchDigest"])
        self.assertTrue(report["operations"])
        operation["payload"]["displayName"] = "Other"
        write(source, batch)
        rejected = command("plan", "--batch", source, "--out", self.root / "new.json", rejected=True)
        self.assertFalse(rejected["ok"])
        self.assertEqual(rejected["statusCode"], 409)
        staging = self.root / "unverified"
        missing = command("prepare", "--plan", plan, "--staging", staging, rejected=True)
        self.assertIn("acceptance.json", missing["error"])
        self.assertFalse((staging / "prepared-receipt.json").exists())
        self.assertFalse(self.path.exists())
