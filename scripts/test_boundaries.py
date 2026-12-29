"""Regression cases for package boundaries. 用最小目录检验跨仓引用规则。"""

from hashlib import sha256
import json
import unittest

from check_repositories import RECIPE, classify, duplicate_bodies, local_test, package_issues, walk_coverage
from dependency_scan import Project


class Boundaries(unittest.TestCase):
    def classify_source(self, role, name, source, index, files=()):
        project = Project([name, *files])
        project.inspect(name, source)
        return {classify(role, edge, index) for edge in project.edges}

    def test_program_cannot_import_a_tool(self):
        result = self.classify_source("program", "server.py", "import data_maintenance.activation",
                                      {"data_maintenance.activation": {"tools"}})
        self.assertIn(("block", "reversed-dependency", "tools"), result)

    def test_standalone_cases_are_reserved_for_checks(self):
        for path in ("tests/session/browser.mjs", "core/test/release.mjs", "player/views/graces.test.mjs",
                     "catalog/test_binding.py", "src/entry.spec.js", "src/index.cases.mjs", "src/TESTS/demo.txt"):
            with self.subTest(path=path):
                self.assertTrue(local_test(path))
        for path in ("player/views/graces.js", "core/journey/index.ts", "authoring/latest.py"):
            self.assertFalse(local_test(path))

    def test_tests_use_public_modules(self):
        result = self.classify_source("checks", "journey.mjs",
                                      "import {acceptJourney} from '@elden-ring-path/program/journey';",
                                      {"@elden-ring-path/program/journey": {"program"}})
        self.assertIn(("package", "installed-relationship", "program"), result)

    def test_no_sibling_source_loading(self):
        crossing = "from pathlib import Path\nimport sys\nsys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'tools'))"
        for name, source in [("test/check.py", crossing),
                             ("check.mjs", "import '../tools/compile.mjs';"),
                             ("server.py", "import importlib\nimportlib.import_module('checks.cases')")]:
            with self.subTest(name=name):
                result = self.classify_source("program", name, source, {"checks.cases": {"checks"}})
                self.assertTrue(any(action == "block" for action, _, _ in result))

    def test_tool_cannot_run_test_code_by_import(self):
        result = self.classify_source("tools", "scripts/make.py", "import test_walk", {},
                                      ["scripts/test_walk.py"])
        self.assertIn(("block", "production-uses-test", "tools"), result)

    def test_tool_cannot_execute_a_test_by_path(self):
        command = "import subprocess\nsubprocess.run(['python', 'scripts/test_walk.py'])"
        result = self.classify_source("tools", "scripts/make.py", command, {}, ["scripts/test_walk.py"])
        self.assertIn(("block", "production-uses-test", "tools"), result)

    def test_module_and_wheel_pins_are_exact(self):
        packages = {"program": {"core/package.json": {"name": "example", "version": "2"},
                                "pyproject.toml": {"name": "elden-ring-path-runtime", "version": "2"}},
                    "tools": {"requirements.txt": ["elden-ring-path-runtime>=1"]},
                    "checks": {"package.json": {"peerDependencies": {"example": "1"}}}}
        self.assertCountEqual([issue[2] for issue in package_issues(packages)],
                              ["package-not-pinned", "program-version-not-listed"])

    def test_compatible_packages_require_identical_installations(self):
        lock = "elden-ring-path-runtime==1.0.0a3 --hash=sha256:" + "a" * 64
        packages = {
            "program": {
                "core/package.json": {"name": "example", "version": "2"},
                "pyproject.toml": {"name": "elden-ring-path-runtime", "version": "1.0.0a3"},
            },
            "tools": {
                "pyproject.toml": {"name": "elden-ring-path-tools", "version": "1.0.0a5",
                                   "dependencies": ["elden-ring-path-runtime>=1.0.0a2,<1.0.0b0"]},
                "requirements.txt": [lock],
                RECIPE: {"programVersion": "1.0.0-alpha.3", "toolVersion": "1.0.0-alpha.5"},
            },
            "checks": {"package.json": {"peerDependencies": {"example": "2"}}, "requirements.txt": [lock]},
        }
        self.assertEqual(list(package_issues(packages)), [])
        packages["tools"][RECIPE]["toolVersion"] = "1.0.0-alpha.4"
        packages["checks"]["requirements.txt"] = [lock[:-1] + "b"]
        packages["tools"]["pyproject.toml"]["dependencies"] = ["elden-ring-path-runtime==1.0.0a2"]
        self.assertCountEqual([issue[2] for issue in package_issues(packages)],
                              ["example-version-mismatch", "package-digest-mismatch", "package-version-mismatch"])

    def test_walk_replay_keeps_unselected_cases_pending(self):
        selectors = json.dumps({"schema": "walk-selectors@1", "inventory": "frozen", "cases": [
            {"path": "steps", "routes": ["walk-1"]}, {"path": "native", "routes": []},
        ]}).encode()
        report = {"schema": "walk-replay@1", "inventory": "frozen", "selectors": sha256(selectors).hexdigest(),
                  "tests": 2, "checked": 1, "covered": ["steps"], "absent": [], "verified": 1, "steps": 3}
        self.assertEqual(walk_coverage("frozen", selectors, report), ["steps"])
        for change in ({"covered": ["native"]}, {"inventory": "old"}, {"selectors": "stale"}, {"steps": 0},
                       {"verified": 2}, {"absent": ["walk-1"]}, {"absent": ["unknown"]}):
            with self.subTest(change=change), self.assertRaisesRegex(ValueError, "Mismatched"):
                walk_coverage("frozen", selectors, {**report, **change})

    def test_projection_cannot_withdraw_a_retired_walk_twice(self):
        selectors = json.dumps({"schema": "walk-selectors@1", "inventory": "frozen", "cases": [
            {"path": "steps", "routes": ["archived", "partial", "full"]}]}).encode()
        current = {"manifest": "new", "snapshotId": "same", "rulesVersion": "rules"}
        report = {"schema": "walk-replay@1", "inventory": "frozen", "selectors": sha256(selectors).hexdigest(),
                  "version": current, "tests": 1, "checked": 1, "covered": ["steps"],
                  "verified": 2, "steps": 5, "absent": ["archived"]}
        player = {"reference": {**current, "manifest": "old"}, "walks": 1, "steps": 3,
                  "locations": 2, "withheld": ["partial"]}
        self.assertEqual(walk_coverage("frozen", selectors, {**report, "projection": player}), ["steps"])
        for change in ({"withheld": ["archived"]}, {"withheld": ["partial"] * 2}, {"locations": 0},
                       {"walks": 2}, {"steps": 6}, {"reference": current},
                       {"reference": {**player["reference"], "snapshotId": "different"}}):
            with self.subTest(change=change), self.assertRaisesRegex(ValueError, "Mismatched"):
                walk_coverage("frozen", selectors, {**report, "projection": {**player, **change}})

        # A substitution with the same count must not pass the migration check.
        # 替换撤回的路线后，即使总数不变，迁移检查也必须拒绝回执。
        review = {"sha256": "a" * 64, "withheld": ["partial"]}
        extended = json.dumps({**json.loads(selectors), "review": review}).encode()
        signed = {**report, "projection": player, "review": review["sha256"],
                  "selectors": sha256(extended).hexdigest()}
        self.assertEqual(walk_coverage("frozen", extended, signed), ["steps"])
        for change in ({"review": "b" * 64}, {"projection": {**player, "withheld": ["full"]}}):
            with self.subTest(change=change), self.assertRaisesRegex(ValueError, "Mismatched"):
                walk_coverage("frozen", extended, {**signed, **change})

    def test_cloned_body_with_a_new_name_and_docstring(self):
        first = Project(["first.py"])
        second = Project(["second.py"])
        first.inspect("first.py", "def lookup(x):\n    return x['name']")
        second.inspect("second.py", "def copy(x):\n    'Description'\n    return x['name']")
        copies = list(duplicate_bodies({"tools": first, "checks": second}))
        self.assertEqual(len(copies), 1)
        self.assertTrue(copies[0]["crossRole"])


if __name__ == "__main__":
    unittest.main()
