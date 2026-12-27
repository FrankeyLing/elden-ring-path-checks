"""Reject stale releases even when the files or versions look valid on their own.
即使单个文件和版本都有效，也要拒绝混装的发行物。
"""
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
from zipfile import ZipFile

import check_release_sync as sync


class ReleaseSync(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name).resolve()

    def test_public_data_repository_must_block_a_release(self):
        with patch.object(sync, "git", return_value="origin"), patch.object(
                sync.subprocess, "check_output", return_value="PUBLIC"):
            with self.assertRaisesRegex(ValueError, "data visibility"):
                sync.check_visibility({"data": self.root})

    def test_remote_tag_must_resolve_to_the_local_commit(self):
        ref, expected, tag = "refs/tags/1.0", "b" * 40, "a" * 40
        for target in (expected, "c" * 40):
            response = f"{tag}\t{ref}\n{target}\t{ref}^{{}}\n"
            with self.subTest(target=target), patch.object(sync, "git", side_effect=["", expected, response]):
                if target == expected:
                    sync.check_ref(self.root, ref, expected, True)
                else:
                    with self.assertRaisesRegex(ValueError, "Remote mismatch"):
                        sync.check_ref(self.root, ref, expected, True)

    def test_private_source_precedes_the_record(self):
        record = self.root / "sync.json"
        record.write_bytes(b"{}")
        src, tip = "a" * 40, "b" * 40
        pins = {"repositories": {"data": {"commit": src, "ref": "refs/heads/main"}}}
        with patch.object(sync, "git", side_effect=["commit", "", "{}", tip, tip, tip + "\trefs/heads/main"]):
            sync.check_revisions({"data": self.root}, {"data": tip}, pins, record, True)
        record.write_bytes(b'{"changed":true}')
        with patch.object(sync, "git", side_effect=["commit", "", "{}"]), self.assertRaisesRegex(
                ValueError, "Uncommitted private record"):
            sync.check_revisions({"data": self.root}, {"data": tip}, pins, record, True)

    def test_approved_source_must_include_the_walk_review(self):
        approval = self.root / "publication.json"
        review = self.root / "walk-review.json"
        raw = json.dumps({"snapshotId": "world"})
        approval.write_text(raw, encoding="utf8")
        review.write_text(raw, encoding="utf8")
        record = {"repositories": {"data": {"commit": "a" * 40}}, "snapshotId": "world"}
        with patch.object(sync, "git", side_effect=[raw, raw, "{}"]), self.assertRaisesRegex(
                ValueError, "walk-review"):
            sync.check_inputs(self.root, self.root, record, {"publication": approval.name})

    def test_missing_or_stale_waypoint_review_blocks_new_editions(self):
        raw = json.dumps({"snapshotId": "world"})
        for name in ("publication.json", "walk-review.json", "waypoint-review.json"):
            (self.root / name).write_text(raw, encoding="utf8")
        record = {"repositories": {"data": {"commit": "a" * 40}}, "snapshotId": "world",
                  "programVersion": "1.0.0-alpha.25"}
        plan = {"publication": "publication.json"}
        with patch.object(sync, "git", return_value=raw):
            for version in ("1.0.0-alpha.25", "1.0.0-alpha.26", "1.0.0-alpha.27", "1.0.0"):
                with self.subTest(version=version), self.assertRaisesRegex(ValueError, "Waypoint review mismatch"):
                    sync.check_inputs(self.root, self.root, dict(record, programVersion=version), plan)
            for value in (None, "a" * 64):
                record["waypointReviewSha256"] = value
                with self.assertRaisesRegex(ValueError, "Waypoint review mismatch"):
                    sync.check_inputs(self.root, self.root, record, plan)
            record["waypointReviewSha256"] = sync.digest(raw.encode())
            self.assertEqual(sync.check_inputs(self.root, self.root, record, plan), sync.digest(raw.encode()))

    def test_archive_must_contain_the_reviewed_bytes_only(self):
        edition = self.root / "edition"
        edition.mkdir()
        (edition / "launch.json").write_bytes(b"current")
        archive = self.root / "edition.zip"
        for name, raw, error in (("launch.json", b"old", "Archive mismatch"), ("hidden", b"extra", "inventory")):
            with self.subTest(name=name), ZipFile(archive, "w") as package:
                package.writestr("edition/" + name, raw)
            record = {"zipSha256": sync.digest(archive.read_bytes())}
            with self.assertRaisesRegex(ValueError, error):
                sync.check_bundle(edition, edition, record)


if __name__ == "__main__":
    unittest.main()
