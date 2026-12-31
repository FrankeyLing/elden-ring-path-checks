from hashlib import sha256
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest

import stage_history
from stage_history import stage


class SiteHistory(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.output = self.root / "output"

    def edition(self, version, audience="public"):
        folder = self.root / version
        objects = folder / "objects"
        objects.mkdir(parents=True)
        name = sha256(b"shared").hexdigest() + ".bin"
        (objects / name).write_bytes(b"shared")
        data = json.dumps(dict(projection="player", audience=audience, version=version)).encode()
        (folder / "manifest.json").write_bytes(data)
        audit = self.root / (version + ".json")
        audit.write_text(json.dumps(dict(manifest=sha256(data).hexdigest(), files=2,
                                         objectsHash=sha256(name.encode()).hexdigest())), encoding="utf8")
        return folder, audit

    def test_immutable_manifests_keep_one_copy_of_a_shared_file(self):
        editions = [self.edition(v) for v in ("a", "b")]
        stage(editions, self.output)
        files = list(self.output.rglob("*.bin"))
        self.assertEqual([p.read_bytes() for p in files], [b"shared"])
        for folder, receipt in editions:
            key = json.loads(receipt.read_bytes())["manifest"][:16]
            expected = (folder / "manifest.json").read_bytes()
            self.assertEqual((self.output / "v" / key / "manifest.json").read_bytes(), expected)
            self.assertIn(f"/v/{key}/objects/* /v/history/objects/:splat 200",
                          (self.output / "_redirects").read_text("ascii").splitlines())

    def test_corrupt_second_copy_stops_publication(self):
        editions = [self.edition(v) for v in ("a", "b")]
        next(editions[1][0].rglob("*.bin")).write_bytes(b"changed")
        before = set(self.root.iterdir())
        with self.assertRaisesRegex(ValueError, "Corrupt"):
            stage(editions, self.output)
        self.assertEqual(set(self.root.iterdir()), before)

    def test_archive_limit_counts_both_manifests_but_only_one_shared_object(self):
        editions = [self.edition(v) for v in ("a", "b")]
        with self.assertRaisesRegex(ValueError, r"3 content files \(4 files in total\).*No older direct"):
            stage(editions, self.output, max_files=2)
        self.assertFalse(self.output.exists())
        stage(editions, self.output, max_files=3)
        self.assertEqual(sum(p.is_file() for p in self.output.rglob("*")), 4)
        with self.assertRaises(FileExistsError):
            stage(editions, self.output, max_files=3)

    def test_limits_must_be_positive_integers(self):
        edition = self.edition("a")
        for limit in (0, -1, 2.5, True):
            with self.subTest(limit=limit), self.assertRaisesRegex(ValueError, "positive integer"):
                stage([edition], self.output, max_files=limit)
        self.assertFalse(self.output.exists())

    def test_private_or_unlisted_files_do_not_enter_the_pool(self):
        with self.assertRaisesRegex(ValueError, "public manifest"):
            stage([self.edition("secret", "internal")], self.output)
        folder, receipt = self.edition("a")
        (folder / "objects" / "extra.bin").write_bytes(b"unlisted")
        with self.assertRaisesRegex(ValueError, "inventory"):
            stage([(folder, receipt)], self.output)
        self.assertFalse(self.output.exists())

    def pack(self, label):
        folder = self.root / label
        objects = folder / "objects"
        objects.mkdir(parents=True)

        def store(raw):
            key = sha256(raw).hexdigest()
            (objects / (key + ".bin")).write_bytes(raw)
            return {"sha256": key, "size": len(raw)}

        pack = store(label.encode())
        index = store(json.dumps({"walk": {"pack": pack}}).encode())
        manifest = {"audience": "public", "projection": "player",
                    "resources": {"routes/00": index, "map": store(b"shared")},
                    "statistics": {"packs": 1, "routes": 1}}
        raw = json.dumps(manifest).encode()
        (folder / "manifest.json").write_bytes(raw)
        stamp = sha256(raw).hexdigest()
        names = "\n".join(sorted(path.name for path in objects.iterdir()))
        receipt = self.root / (label + ".json")
        receipt.write_text(json.dumps({"version": {"manifest": stamp}, "files": 4,
                                       "objectsHash": sha256(names.encode()).hexdigest()}), encoding="utf8")
        return stamp[:16], (folder, receipt)

    def hosting(self):
        old, edition = self.pack("old")
        previous = self.root / "site"
        stage([edition], previous)
        (previous / "_headers").write_bytes(b"/v/*\r\n  Cache-Control: public\r\n")
        current, (folder, _) = self.pack("current")
        folder.rename(previous / "v" / current)
        return previous, old, current

    def test_cli_requires_explicit_archiving_to_fit_the_content_budget(self):
        previous, old, current = self.hosting()
        new, (folder, receipt) = self.pack("new")
        command = [sys.executable, "-IB", stage_history.__file__, "--previous", previous,
                   "--edition", folder, receipt, "--max-files", "11", "--out", self.output]
        # Three versions have three files each and a manifest each. Sharing one map saves one slot.
        # 三个版本各有三个文件和一份清单。两版共用同一份地图后，内容文件数恰好减少一个。
        before = set(self.root.iterdir())
        failed = subprocess.run(command, capture_output=True, text=True)
        self.assertNotEqual(failed.returncode, 0)
        self.assertIn("12 content files (14 files in total)", failed.stderr)
        self.assertIn("--max-files 11 by 1", failed.stderr)
        self.assertIn("--archive KEY", failed.stderr)
        self.assertIn(current, failed.stderr)
        self.assertNotIn(old, failed.stderr)
        self.assertNotIn(new, failed.stderr)
        self.assertEqual(set(self.root.iterdir()), before)
        subprocess.run([*command, "--archive", current], check=True)
        self.assertTrue((previous / "v" / current / "objects").is_dir())
        self.assertFalse((self.output / "v" / current / "objects").exists())
        self.assertTrue((self.output / "v" / new / "objects").is_dir())
        self.assertEqual(sum(p.is_file() for p in self.output.rglob("*")), 13)

    def test_cli_shares_every_edition_then_accepts_an_all_shared_previous_site(self):
        previous, old, current = self.hosting()
        new, (folder, receipt) = self.pack("new")
        subprocess.run([sys.executable, "-IB", stage_history.__file__, "--previous", previous,
                        "--archive", current, "--edition", folder, receipt, "--share-new",
                        "--max-files", "10", "--out", self.output], check=True)
        self.assertTrue((previous / "v" / current / "objects").is_dir())
        latest, edition = self.pack("latest")
        next_site = self.root / "next"
        with self.assertRaisesRegex(ValueError, "Only direct"):
            stage([edition], next_site, previous=self.output, archive=[new], share_new=True)
        stage([edition], next_site, previous=self.output, share_new=True, max_files=13)
        sources = {old: previous / "v" / old, current: previous / "v" / current, new: folder}
        for site in (self.output, next_site):
            if site == next_site:
                sources[latest] = edition[0]
            self.assertEqual((site / "_headers").read_bytes(), (previous / "_headers").read_bytes())
            self.assertEqual((site / "_redirects").read_text("ascii").splitlines(),
                             [f"/v/{k}/objects/* /v/history/objects/:splat 200" for k in sorted(sources)])
            self.assertEqual(len(list((site / "v/history/objects").iterdir())), 2 * len(sources) + 1)
            for key, source in sources.items():
                hosted = site / "v" / key
                self.assertFalse((hosted / "objects").exists())
                self.assertEqual((hosted / "manifest.json").read_bytes(), (source / "manifest.json").read_bytes())
        default_site = self.root / "default"
        stage([edition], default_site, previous=self.output)
        self.assertTrue((default_site / "v" / latest / "objects").is_dir())
        self.assertEqual((default_site / "_redirects").read_bytes(), (self.output / "_redirects").read_bytes())

    def test_sharing_new_editions_preserves_old_direct_files_and_enforces_the_exact_limit(self):
        previous, old, current = self.hosting()
        first, a = self.pack("one")
        second, b = self.pack("two")
        with self.assertRaisesRegex(ValueError, "14 content files"):
            stage([a, b], self.output, previous=previous, share_new=True, max_files=13)
        self.assertFalse(self.output.exists())
        stage([a, b], self.output, previous=previous, share_new=True, max_files=14)
        self.assertEqual(len(list((self.output / "v" / current / "objects").iterdir())), 3)
        self.assertEqual((self.output / "_redirects").read_text("ascii").splitlines(),
                         [f"/v/{k}/objects/* /v/history/objects/:splat 200" for k in sorted([old, first, second])])

    def test_pool_cannot_cover_a_corrupt_or_missing_new_object(self):
        previous, _, _ = self.hosting()
        _, (folder, receipt) = self.pack("new")
        shared = folder / "objects" / (sha256(b"shared").hexdigest() + ".bin")
        shared.write_bytes(b"broken")
        with self.assertRaisesRegex(ValueError, "Corrupt"):
            stage([(folder, receipt)], self.output, previous=previous, share_new=True)
        shared.unlink()
        audit = json.loads(receipt.read_bytes())
        names = "\n".join(sorted(path.name for path in (folder / "objects").iterdir()))
        audit.update(files=3, objectsHash=sha256(names.encode()).hexdigest())
        receipt.write_text(json.dumps(audit), encoding="utf8")
        with self.assertRaisesRegex(ValueError, "Missing"):
            stage([(folder, receipt)], self.output, previous=previous, share_new=True)
        self.assertFalse(self.output.exists())

    def test_incremental_preserves_direct_exceptions_and_shares_only_selected_editions(self):
        previous, old, current = self.hosting()
        kept, (folder, _) = self.pack("kept")
        folder.rename(previous / "v" / kept)
        new, edition = self.pack("new")
        stage([edition], self.output, previous=previous, archive=[current])
        self.assertEqual((self.output / "_headers").read_bytes(), (previous / "_headers").read_bytes())
        rules = (self.output / "_redirects").read_text("ascii").splitlines()
        self.assertEqual(rules, [f"/v/{key}/objects/* /v/history/objects/:splat 200"
                                 for key in sorted([current, old])])
        versions = self.output / "v"
        for key, label in [(old, "old"), (current, "current"), (kept, "kept"), (new, "new")]:
            direct = key in (kept, new)
            self.assertEqual((versions / key / "objects").exists(), direct)
            content = versions / (key if direct else "history") / "objects"
            self.assertEqual((content / (sha256(label.encode()).hexdigest() + ".bin")).read_bytes(), label.encode())
            source = edition[0] if key == new else previous / "v" / key
            self.assertEqual((versions / key / "manifest.json").read_bytes(), (source / "manifest.json").read_bytes())
        self.assertEqual(len(list((versions / "history/objects").iterdir())), 5)
        self.assertTrue((previous / "v" / current / "objects").is_dir())

    def test_missing_indirect_pack_and_corrupt_old_bytes_stop_publication(self):
        previous, _, _ = self.hosting()
        _, edition = self.pack("new")
        path = previous / "v/history/objects" / (sha256(b"old").hexdigest() + ".bin")
        path.unlink()
        with self.assertRaisesRegex(ValueError, "Missing"):
            stage([edition], self.output, previous=previous)
        path.write_bytes(b"bad")
        with self.assertRaisesRegex(ValueError, "Corrupt"):
            stage([edition], self.output, previous=previous)
        self.assertFalse(self.output.exists())

    def test_incremental_keeps_previous_edition_direct_by_default(self):
        previous, _, current = self.hosting()
        new, edition = self.pack("new")
        stage([edition], self.output, previous=previous)
        self.assertEqual((self.output / "_redirects").read_bytes(), (previous / "_redirects").read_bytes())
        for key in (current, new):
            self.assertEqual(len(list((self.output / "v" / key / "objects").iterdir())), 3)

    def test_new_pack_must_serve_its_own_indirect_references_even_with_matching_receipt(self):
        previous, _, _ = self.hosting()
        _, (folder, receipt) = self.pack("new")
        (folder / "objects" / (sha256(b"new").hexdigest() + ".bin")).unlink()
        audit = json.loads(receipt.read_bytes())
        names = "\n".join(sorted(path.name for path in (folder / "objects").iterdir()))
        audit.update(files=3, objectsHash=sha256(names.encode()).hexdigest())
        receipt.write_text(json.dumps(audit), encoding="utf8")
        with self.assertRaisesRegex(ValueError, "Missing"):
            stage([(folder, receipt)], self.output, previous=previous)
        self.assertFalse(self.output.exists())

    def test_missing_duplicate_or_direct_rewrite_is_rejected(self):
        previous, old, direct = self.hosting()
        _, edition = self.pack("new")
        rules = previous / "_redirects"
        valid = rules.read_text("ascii")
        for bad in ["", valid * 2, valid.replace("200", "301"), valid + valid.replace(old, direct)]:
            rules.write_text(bad, encoding="ascii")
            with self.assertRaisesRegex(ValueError, "Routing"):
                stage([edition], self.output, previous=previous)
        rules.write_text(valid, encoding="ascii")
        with self.assertRaisesRegex(ValueError, "direct"):
            stage([edition], self.output, previous=previous, archive=[old])
        with self.assertRaisesRegex(ValueError, "already"):
            stage([(self.root / "old", self.root / "old.json")], self.output, previous=previous)
        self.assertFalse(self.output.exists())
