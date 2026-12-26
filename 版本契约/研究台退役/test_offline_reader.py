"""Keep offline evidence read-only even after the original console has been removed.
研究台退出后，离线查证也必须保持只读。
"""
from contextlib import closing
import os
from pathlib import Path
import sqlite3
from tempfile import TemporaryDirectory
import unittest

from player_entity_read_model import connect_read_only
from scripts.snapshot_reader import active_artifact_path_from_manifest
from scripts.stage_candidate import stage


class OfflineEvidence(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.directory = Path(temp.name).resolve()

    def test_installed_reader_cannot_mutate_a_frozen_table(self):
        db = self.directory / "荒废废墟 站位.sqlite3"
        with closing(sqlite3.connect(db)) as connection:
            connection.execute("CREATE TABLE locations (name TEXT)")
            connection.execute("INSERT INTO locations VALUES ('地窖')")
            connection.commit()
        before = db.read_bytes()
        with closing(connect_read_only(db)) as reader:
            self.assertEqual(reader.execute("SELECT name FROM locations").fetchone()[0], "地窖")
            with self.assertRaises(sqlite3.OperationalError) as error:
                reader.execute("DELETE FROM locations")
            self.assertEqual(error.exception.sqlite_errorcode, sqlite3.SQLITE_READONLY)
        self.assertEqual(db.read_bytes(), before)
        self.assertEqual(list(self.directory.iterdir()), [db])

    def test_missing_database_must_not_be_created(self):
        db = self.directory / "absent.sqlite3"
        with self.assertRaises(sqlite3.OperationalError):
            connect_read_only(db)
        self.assertFalse(db.exists())

    def test_unregistered_file_in_a_valid_generation(self):
        recipe = Path(os.environ["RUINS"]) / "recipe.json"
        manifest = stage(self.directory, recipe)
        accepted = next(iter(manifest["files"]))
        original = active_artifact_path_from_manifest(self.directory, manifest, accepted)
        # Even a byte-for-byte copy must have its own entry in this generation.
        # 内容完全相同的副本也要单独登记，才能从当前版本读取。
        duplicate = accepted + ".copy"
        (self.directory / manifest["generationPath"] / duplicate).write_bytes(original.read_bytes())
        with self.assertRaises(FileNotFoundError):
            active_artifact_path_from_manifest(self.directory, manifest, duplicate)


if __name__ == "__main__":
    unittest.main()
