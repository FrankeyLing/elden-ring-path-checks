"""Check literal selection without calling the historical program.
验证提取器只读取明确写出的编号，不调用旧程序。
"""

from hashlib import sha256
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from select_walk_cases import resolve, select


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

    def test_bind_reviewed_routes_to_the_exact_input_and_slot(self):
        self.register("test_walk_gate", "raise RuntimeError")
        name = "scripts/test_walk_gate.py"
        key = "walk-0123456789abcd"
        record = dict(slot=0, test=name, selected=[key], direct=[], matched=1, excluded=[], visible=1)

        def replay(rows, checksum=None, source=self.inventory[name]["sha256"]):
            data = json.dumps({"files": {"source/" + name: source}, "records": rows}).encode()
            cases = list(select(self.root, self.inventory))
            result = resolve(cases, data, checksum or sha256(data).hexdigest())
            return cases[0]["routes"], result["withheld"]

        self.assertEqual(replay([record]), ([key], []))
        hidden = dict(record, excluded=[key], visible=0)
        self.assertEqual(replay([hidden]), ([key], [key]))
        for rows in ([], [record, record], [dict(record, test="wrong")], [dict(record, slot=1)],
                     [dict(record, matched=0)], [dict(hidden, excluded=["other"])], [dict(hidden, visible=1)]):
            with self.subTest(rows=rows), self.assertRaises(ValueError):
                replay(rows)
        with self.assertRaisesRegex(ValueError, "input"):
            replay([record], source="changed")
        with self.assertRaisesRegex(ValueError, "digest"):
            replay([record], checksum="changed")

    def test_changed_helper(self):
        self.register("test_walk_gate", "import walk_gate")
        self.register("walk_gate", "raise RuntimeError")
        (self.root / "scripts/walk_gate.py").write_bytes(b"")
        with self.assertRaisesRegex(ValueError, "Changed historical input"):
            list(select(self.root, self.inventory))
