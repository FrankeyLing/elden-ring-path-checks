"""Check literal selection without calling the historical program.
验证提取器只读取明确写出的编号，不调用旧程序。
"""

from hashlib import sha256
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from select_walk_cases import select


class WalkSelectors(unittest.TestCase):
    def setUp(self):
        temporary = TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name)
        (self.root / "scripts").mkdir()
        self.inventory = {}

    def register(self, name, body):
        path = f"scripts/{name}.py"
        raw = body.encode()
        (self.root / path).write_bytes(raw)
        self.inventory[path] = {"owner": "tests" if name.startswith("test_") else "tools",
                                "sha256": sha256(raw).hexdigest()}

    def test_unimported_helper_is_ignored(self):
        self.register("test_walk_gate", "raise RuntimeError")
        self.register("walk_gate", 'KEY = "walk-0123456789abcd"')
        case, = select(self.root, self.inventory)
        self.assertEqual(case["routes"], [])

    def test_static_binding_only(self):
        self.register("test_walk_gate", "from walk_gate import KEY")
        self.register("walk_gate", 'KEY = "walk-0123456789abcd"\nSITE = "site-gate"\n'
                      'SITES = {KEY: (SITE, "src-drop"), dynamic(): ("site-1", "src-2")}')
        case, = select(self.root, self.inventory)
        self.assertEqual(case["targets"], [("walk-0123456789abcd", "site-gate", "src-drop")])

    def test_changed_helper(self):
        self.register("test_walk_gate", "import walk_gate")
        self.register("walk_gate", "raise RuntimeError")
        (self.root / "scripts/walk_gate.py").write_bytes(b"")
        with self.assertRaisesRegex(ValueError, "Changed historical input"):
            list(select(self.root, self.inventory))
