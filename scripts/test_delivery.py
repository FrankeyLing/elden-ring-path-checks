"""Check delivery without using the installed map. 用小型独立目录复核地图文件准入。"""

import gzip
import json
import tempfile
import unittest
from pathlib import Path

from player_delivery import MAP_PREFIX, PLAYER_ASSETS, map_urls, player_files, verify_stage
from scripts.build_route_packs import Walk, assemble, groups
from scripts.snapshot_reader import SCHEMA, sha256_file, snapshot_content_id


class DirectoryTests(unittest.TestCase):
    def write(self, name, data):
        path = self.root / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(data), encoding="utf-8")
        return path

    def setUp(self):
        self.root = Path(self.enterContext(tempfile.TemporaryDirectory()))
        files = {"graph": {"sha256": sha256_file(self.write("graph", [1]))}}
        version = snapshot_content_id(files)
        generation = ".local-work/artifact-snapshots/generations/" + version[:16] + "-test"
        self.graph = self.write(generation + "/graph", [1])
        self.version = dict(snapshotId=version, activationSequence=7, rulesVersion="rules")
        self.write(".local-work/artifact-snapshots/active.json",
                   dict(self.version, schema=SCHEMA, files=files, generationPath=generation))
        for name in PLAYER_ASSETS | {"index.html"}:
            self.write(name, name)
        assets = {}
        for plane in ("M00", "M01", "M10"):
            image = f"{MAP_PREFIX}{plane}.webp"
            assets[plane] = [image, 2048, 2048, 0, 0]
            self.write(image[1:], "raster")
        self.write("assets/maps/raw.webp", "private")
        self.write("data/player-guide.json", dict(self.version, guides={"guide": {"origin": "gate"}}, assets=assets))
        self.write("data/player-trails.json", dict(self.version, items={"walk-0000000001": {"origin": "gate"}}))
        self.write("data/player-search.json", dict(self.version, labels={"key": "value"}))
        self.write("data/player-sources.json", dict(
            self.version, items={"a": 1}, sites=dict.fromkeys(("first", "second", "gap", "here")),
            sources={"c": 3}, sourceCount=1,
        ))
        self.write("data/walk-index.json", dict(snapshotId=version, routes={"walk-00000000000001": ["gate", 7, 1]},
                                               sites={"first": "walk-00000000000001"},
                                               partialSites={"second": "walk-00000000000002"},
                                               partialRoutes={"walk-00000000000002": ["gate", 5, 1]},
                                               transfer={"walk-00000000000002": "recorded"},
                                               blocked={"gap": "off_mesh"}, onSite={"here": "grace"}))
        self.write("data/grace-walks.json", dict(self.version, routes={"grace-00000000000001": ["gate", "hill", 2, 1]},
                                                pairs={"gate": {"hill": "grace-00000000000001"}},
                                                crater={"grace-00000000000001": ["grace-00000000000002", 2, 1]}))
        for key in ("guide", "walk-0000000001", "walk-00000000000001", "walk-00000000000002",
                    "grace-00000000000001", "grace-00000000000002"):
            self.write(f"data/route-{key}.json", dict(id=key, version=version, origin='gate', parts=[{}]))

    def test_reproducible_static_pack(self):
        base = Path(self.enterContext(tempfile.TemporaryDirectory()))
        results = [assemble(self.root, base / name, 50, "example") for name in ("first", "second")]
        self.assertEqual(*results)
        self.assertEqual(results[0]["routes"], 6)
        self.assertEqual(results[0]["oversizedWalks"], 6)
        for path in (base / "first").rglob("*"):
            if path.is_file():
                other = base / "second" / path.relative_to(base / "first")
                self.assertEqual(path.read_bytes(), other.read_bytes())
        with self.assertRaises(FileExistsError):
            assemble(self.root, base / "first", 50, "example")
        with self.assertRaises(ValueError):
            assemble(self.root, self.root / "data", 50, "example")

    def catalog(self, **changes):
        inputs = {name: sha256_file(self.root / f"data/{name}.json")
                  for name in ("player-guide", "player-sources", "walk-index")}
        values = dict(self.version, format=1, audience="internal", inputs=inputs)
        return self.write("catalog.json", values | changes)

    def test_catalog_matches_original_bytes(self):
        catalog = self.catalog()
        out = Path(self.enterContext(tempfile.TemporaryDirectory()))
        assemble(self.root, out, 50, "example", catalog=catalog)
        header = json.loads((out / "manifest.json").read_bytes())
        entry = header["resources"]["catalog"]
        self.assertEqual(entry["contentSha256"], sha256_file(catalog))
        payload = out / "objects" / (entry["sha256"] + ".bin")
        self.assertEqual(gzip.decompress(payload.read_bytes()), catalog.read_bytes())

    def test_wrong_catalog_refuses_publication(self):
        for change in ({"audience": "public"}, {"snapshotId": "other"}, {"rulesVersion": "other"}, {"inputs": {}}):
            with self.subTest(change=change), tempfile.TemporaryDirectory() as folder:
                with self.assertRaisesRegex(ValueError, "Incompatible search catalog|Catalog input changed"):
                    assemble(self.root, Path(folder), 50, "example", catalog=self.catalog(**change))
                self.assertFalse((Path(folder) / "manifest.json").exists())

    def test_incomplete_audit_inputs(self):
        with tempfile.TemporaryDirectory() as folder:
            output = Path(folder)
            with self.assertRaisesRegex(ValueError, "need a map audit"):
                assemble(self.root, output, 50, "example", itineraries=self.root)
            with self.assertRaisesRegex(ValueError, "needs a catalog"):
                assemble(self.root, output, 50, "example", audit=self.root)
            self.assertFalse((output / "manifest.json").exists())

    def test_origin_and_size_boundaries(self):
        walks = [Walk(origin, str(i), b"x" * size)
                 for i, (origin, size) in enumerate([("a", 1), ("a", 2), ("a", 4), ("a", 2), ("b", 1)])]
        self.assertEqual(list(groups(walks, 3)), [walks[:2], walks[2:3], walks[3:4], walks[4:]])

    def test_reject_swapped_origin_and_unregistered_files(self):
        out = Path(self.enterContext(tempfile.TemporaryDirectory()))
        self.write("data/route-unregistered.json", {})
        with self.assertRaisesRegex(ValueError, "Unmatched"):
            assemble(self.root, out, 1000, "example")
        (self.root / "data/route-unregistered.json").unlink()
        self.write("data/route-guide.json", dict(id="guide", version=self.version["snapshotId"],
                                                   origin="hill", parts=[{}]))
        with self.assertRaisesRegex(ValueError, "origin"):
            verify_stage(self.root)
        with self.assertRaisesRegex(ValueError, "origin"):
            assemble(self.root, out, 1000, "example")
        self.assertFalse((out / "manifest.json").exists())

    def test_only_registered_files(self):
        self.write("data/route-stray.json", {})
        self.assertNotIn("data/route-stray.json", player_files(self.root))
        self.assertNotIn(MAP_PREFIX + "raw.webp", map_urls(self.root))
        verify_stage(self.root)

    def test_variants_and_partial_routes(self):
        for prefix in ("grace", "walk"):
            with self.subTest(prefix=prefix):
                name = f"data/route-{prefix}-00000000000002.json"
                path = self.root / name
                original = path.read_bytes()
                path.unlink()
                with self.assertRaisesRegex(FileNotFoundError, prefix + "-00000000000002"):
                    verify_stage(self.root)
                path.write_bytes(original)

    def test_mismatched_snapshot(self):
        self.write("data/player-search.json", dict(self.version, activationSequence=6))
        with self.assertRaisesRegex(ValueError, "activationSequence"):
            verify_stage(self.root)

    def test_unreadable_registry(self):
        self.write("data/walk-index.json", [])
        with self.assertRaisesRegex(ValueError, "walk-index"):
            verify_stage(self.root)

    def test_broken_site_reference(self):
        path = "data/walk-index.json"
        registry = json.loads((self.root / path).read_bytes())
        registry["partialSites"]["second"] = "walk-00000000000001"
        self.write(path, registry)
        with self.assertRaisesRegex(ValueError, "partialSites"):
            verify_stage(self.root)

    def test_mixed_surveys_on_the_same_map(self):
        path = "data/player-sources.json"
        catalog = json.loads((self.root / path).read_bytes())
        catalog["sites"]["new"] = catalog["sites"].pop("gap")
        self.write(path, catalog)
        with self.assertRaisesRegex(ValueError, "site mismatch.*gap"):
            player_files(self.root, snapshot=self.version)
        with self.assertRaisesRegex(ValueError, "site mismatch"):
            verify_stage(self.root)

    def test_incomplete_source_catalog(self):
        path = "data/player-sources.json"
        catalog = json.loads((self.root / path).read_bytes())
        self.write(path, dict(catalog, sourceCount=2))
        with self.assertRaisesRegex(ValueError, "sourceCount"):
            verify_stage(self.root)

    def test_duplicate_status_and_missing_transfer(self):
        path = "data/walk-index.json"
        registry = json.loads((self.root / path).read_bytes())
        self.write(path, dict(registry, onSite={"here": "grace", "first": "grace"}))
        with self.assertRaisesRegex(ValueError, "duplicate site"):
            verify_stage(self.root)
        self.write(path, dict(registry, transfer={}))
        with self.assertRaisesRegex(ValueError, "transfer"):
            verify_stage(self.root)

    def test_wrong_route(self):
        self.write("data/route-guide.json", dict(id="other", version=self.version["snapshotId"], parts=[{}]))
        with self.assertRaisesRegex(ValueError, "route-guide"):
            verify_stage(self.root)

    def test_damaged_snapshot(self):
        self.graph.write_bytes(b"changed")
        with self.assertRaises(ValueError):
            verify_stage(self.root)


if __name__ == "__main__":
    unittest.main()
