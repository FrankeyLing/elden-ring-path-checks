"""Verify that incomplete, stale or ambiguous module trees are rejected.
验证安装目录中存在缺件、旧文件或归属冲突时检查会失败。
"""

from hashlib import sha256
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from check_packages import archive_bytes, compare_tree, insert, verify_record


class PackageTests(unittest.TestCase):
    def setUp(self):
        temporary = TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.path = Path(temporary.name).resolve()
        self.files = {"scripts/route.py": b"revision = 1\n"}
        self.module = self.path / "scripts/route.py"
        self.module.parent.mkdir()
        self.module.write_bytes(self.files["scripts/route.py"])

    def test_matching_install(self):
        compare_tree(self.path, self.files)
        expected = sha256(self.module.read_bytes()).hexdigest()
        self.assertEqual(archive_bytes(self.module, expected).read(), self.module.read_bytes())

    def test_old_same_size_module(self):
        self.module.write_bytes(b"revision = 0\n")
        with self.assertRaisesRegex(ValueError, "Changed file"):
            compare_tree(self.path, self.files)

    def test_missing(self):
        with self.assertRaisesRegex(ValueError, "Missing files"):
            compare_tree(self.path, {**self.files, "stable.py": b""})

    def test_extra_script(self):
        (self.module.parent / "unused.py").write_bytes(b"")
        with self.assertRaisesRegex(ValueError, "Unexpected file"):
            compare_tree(self.path, self.files)

    def test_duplicate_and_spelling_aliases(self):
        for key in ("scripts/route.py", "SCRIPTS/route.py"):
            with self.subTest(key=key), self.assertRaisesRegex(ValueError, "Duplicate file"):
                insert(self.files, key, b"revision = 1\n")

    def test_alias_and_traversal(self):
        for key in ("scripts./route.py", "scripts//route.py", "../route.py", "scripts\\route.py"):
            with self.subTest(key=key), self.assertRaisesRegex(ValueError, "Invalid path"):
                insert(self.files, key, b"")

    def test_receipt_cannot_hide_a_file(self):
        with self.assertRaisesRegex(ValueError, "Wrong inventory"):
            verify_record({**self.files, "RECORD": b"RECORD,,\n"}, "RECORD")

    def test_same_version_different_archive(self):
        with self.assertRaisesRegex(ValueError, "Package digest"):
            archive_bytes(self.module, "0" * 64)
