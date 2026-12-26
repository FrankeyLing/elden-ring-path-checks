"""Regression cases for package boundaries. 用最小目录检验跨仓引用规则。"""

import unittest

from check_repositories import classify, package_issues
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
                              ["package-version-mismatch", "program-version-not-listed"])


if __name__ == "__main__":
    unittest.main()
