"""Exercise the installed reader with two valid copies of the Forsaken Ruins.
用荒废废墟的两份有效候选版本检验已安装的读取器。
"""

from concurrent.futures import ThreadPoolExecutor
import hashlib
import json
import os
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from data_maintenance.activation import POINTER
from data_maintenance.release_records import GRAPH, PROFILES, REFERENCES, write
from scripts import snapshot_reader as reader
from test_install import invoke
from test_transaction import ruin_files


class SnapshotIdentity(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name).resolve() / "install"
        self.root.mkdir()
        self.pointer = self.root / POINTER
        self.first, self.second = (ruin_files(self.root, label) for label in ("A", "B"))
        self.graph = self.root / self.first["generationPath"] / GRAPH
        self.original = self.graph.read_bytes()
        self.other = (self.root / self.second["generationPath"] / GRAPH).read_bytes()
        self.assertNotEqual(self.original, self.other)
        self.artifacts = reader.GenerationArtifactCache(capacity=2)
        self.manifests = reader.ActiveManifestCache(capacity=1)

    def rewrite(self, path, data):
        before = path.stat()
        self.assertEqual(before.st_size, len(data))
        path.write_bytes(data)
        os.utime(path, ns=(before.st_atime_ns, before.st_mtime_ns))
        after = path.stat()
        self.assertEqual((before.st_ino, before.st_mtime_ns), (after.st_ino, after.st_mtime_ns))

    def verified(self, name=GRAPH, *, version=None):
        return reader.active_artifact_path_from_manifest(
            self.root, version or self.first, name, generation_cache=self.artifacts,
        )

    def test_no_workspace_fallback(self):
        workspace = self.root / GRAPH
        workspace.parent.mkdir(parents=True, exist_ok=True)
        workspace.write_bytes(self.other)
        write(self.pointer, self.first)
        self.assertEqual(reader.active_artifact_path(self.root, GRAPH), self.graph)
        self.assertEqual(self.verified().read_bytes(), self.original)
        self.graph.unlink()
        with self.assertRaises(FileNotFoundError):
            reader.active_artifact_path(self.root, GRAPH)
        unknown = "data/extra.json"
        (self.root / unknown).write_bytes(b"{}")
        with self.assertRaisesRegex(FileNotFoundError, "not in active snapshot"):
            self.verified(unknown)

    def test_read_during_concurrent_staging(self):
        recipe = self.root.with_name("ruins-A") / "recipe.json"
        write(self.pointer, self.first)
        with ThreadPoolExecutor(max_workers=2) as pool:
            writers = [pool.submit(invoke, "-m", "scripts.stage_candidate", "--root", self.root,
                                   "--recipe", recipe) for _ in range(2)]
            for _ in range(16):
                self.assertEqual(self.verified().read_bytes(), self.original)
                self.assertEqual(self.manifests.load(self.root), self.first)
            for writer in writers:
                candidate = reader.read_manifest(self.root / writer.result())
                self.assertEqual(reader.validate_manifest(self.root, candidate), self.first)
        self.assertEqual(self.manifests.load(self.root), self.first)

    def test_concurrent_reads_and_eviction(self):
        with patch.object(reader, "sha256_file", wraps=reader.sha256_file) as scans:
            with ThreadPoolExecutor(max_workers=8) as pool:
                self.assertEqual(list(pool.map(self.verified, [GRAPH] * 8)), [self.graph] * 8)
            self.assertEqual(scans.call_count, 1)
            for name in (PROFILES, GRAPH, REFERENCES, GRAPH, PROFILES):
                self.verified(name)
            self.assertEqual(scans.call_count, 4)
            self.assertEqual(self.verified(version=self.second).read_bytes(), self.other)
            self.assertEqual(scans.call_count, 5)

    def test_same_size_and_time_then_retry(self):
        self.verified()
        self.rewrite(self.graph, self.other)
        with self.assertRaisesRegex(ValueError, "hash mismatch"):
            self.verified()
        self.rewrite(self.graph, self.original)
        self.assertEqual(self.verified().read_bytes(), self.original)
        for data in (self.original + b"x", b""):
            self.graph.write_bytes(data)
            with self.assertRaisesRegex(ValueError, "length mismatch"):
                self.verified()
        self.graph.unlink()
        with self.assertRaises(FileNotFoundError):
            self.verified()

    def test_rewrite_during_hash(self):
        digest = reader.sha256_file

        def change_after_read(path):
            result = digest(path)
            self.rewrite(path, self.other)
            return result

        with patch.object(reader, "sha256_file", change_after_read):
            with self.assertRaisesRegex(ValueError, "changed while verifying"):
                self.verified()
        with self.assertRaisesRegex(ValueError, "hash mismatch"):
            self.verified()

    def test_pointer_replacement_and_rewrite(self):
        self.assertIsNone(self.manifests.load(self.root))
        self.pointer.write_bytes(reader.canonical_bytes(self.first))
        self.manifests.load(self.root)["files"].clear()
        self.assertEqual(self.manifests.load(self.root), self.first)
        self.rewrite(self.pointer, reader.canonical_bytes(self.second))
        self.assertEqual(self.manifests.load(self.root), self.second)
        write(self.pointer, self.first)
        self.assertEqual(self.manifests.load(self.root), self.first)
        self.assertEqual(len(self.manifests._entries), 1)

    def test_replacement_during_capture(self):
        write(self.pointer, self.first)
        read = reader.read_manifest

        def switch_after_read(path):
            result = read(path)
            write(path, self.second)
            return result

        with patch.object(reader, "read_manifest", switch_after_read):
            with self.assertRaisesRegex(OSError, "changed during capture"):
                self.manifests.load(self.root)
        self.assertEqual(self.manifests.load(self.root), self.second)

    def test_missing_change_token_forces_fresh_reads(self):
        write(self.pointer, self.first)
        self.manifests.load(self.root)
        self.verified()
        if os.name == "nt":
            # A concurrent writer prevents a stable sequence read even on a journaled volume.
            # 即使磁盘记录了变更，写入句柄未关闭时也要逐次复验。
            with self.graph.open("r+b"), patch.object(reader, "sha256_file", wraps=reader.sha256_file) as scans:
                self.verified()
                self.verified()
                self.assertEqual(scans.call_count, 2)
        with (patch.object(reader, "_change_token", return_value=None),
              patch.object(reader, "sha256_file", wraps=reader.sha256_file) as scans,
              patch.object(reader, "read_manifest", wraps=reader.read_manifest) as reads):
            for _ in range(2):
                self.assertEqual(self.manifests.load(self.root), self.first)
                self.verified()
            self.assertEqual((reads.call_count, scans.call_count), (2, 2))
            self.rewrite(self.graph, self.other)
            with self.assertRaisesRegex(ValueError, "hash mismatch"):
                self.verified()

    def test_swapped_fields_from_two_valid_candidates(self):
        for version, data in ((self.first, self.original), (self.second, self.other)):
            write(self.pointer, version)
            self.assertEqual(reader.active_artifact_path(self.root, GRAPH).read_bytes(), data)
        for field in ("files", "snapshotId", "generationPath", "candidateDigest"):
            mixed = {**self.first, field: self.second[field]}
            write(self.pointer, mixed)
            with self.subTest(field=field), self.assertRaises(ValueError):
                reader.load_active_artifact_manifest(self.root)
        for path in (self.second["generationPath"], "../outside"):
            with self.subTest(path=path), self.assertRaises(ValueError):
                self.verified(version=dict(self.first, generationPath=path))
        write(self.pointer, self.second)
        self.assertEqual(reader.active_artifact_path(self.root, GRAPH).read_bytes(), self.other)

    def test_renamed_directory_cannot_claim_another_identity(self):
        # Recompute the public content identifier independently of the reader.
        # 按公开约定独立复算内容编号，避免读取器与测试共用同一判断。
        digests = {name: entry["sha256"] for name, entry in self.first["files"].items()}
        encoded = json.dumps(digests, sort_keys=True, separators=(",", ":")).encode()
        self.assertEqual(hashlib.sha256(encoded).hexdigest(), self.first["snapshotId"])
        false_id = self.second["snapshotId"]
        folder = self.root / self.first["generationPath"]
        renamed = folder.rename(folder.with_name(false_id[:16] + "-renamed"))
        payload = dict(self.first, snapshotId=false_id, generationPath=renamed.relative_to(self.root).as_posix())
        payload["candidateDigest"] = reader.candidate_digest(payload)
        (renamed / reader.CANDIDATE_NAME).write_bytes(reader.canonical_bytes(payload) + b"\n")
        write(self.pointer, payload)
        with self.assertRaisesRegex(ValueError, "does not describe its own files"):
            reader.load_active_artifact_manifest(self.root)
        write(self.pointer, self.second)
        self.assertEqual(reader.load_active_artifact_manifest(self.root), self.second)
