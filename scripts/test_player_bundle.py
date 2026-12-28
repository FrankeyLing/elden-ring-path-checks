"""Exercise receipt substitution and post-validation edits.
复验替换回执和回读后改动成品的情形。
"""
from copy import deepcopy
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

import check_player_bundle as audit


class PlayerBundle(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name).resolve()
        self.manifest = {"programVersion": "1.0.0-alpha.16", "audience": "internal", "resources": {}}
        self.pack = self.root / "pack"
        self.objects = self.pack / "objects"
        self.objects.mkdir(parents=True)
        raw = json.dumps(self.manifest).encode()
        (self.pack / "manifest.json").write_bytes(raw)
        self.pin = {"size": len(raw), "sha256": audit.digest(raw)}
        self.edition = {"manifestSha256": self.pin["sha256"], "web": "web", "pack": "pack",
                        "root": "../data/", "package": "package", "packageSha256": "1" * 64}

    def test_quest_review_must_match_the_reader_and_delivery_plan(self):
        raw = json.dumps({"schema": "quest-consequences@1", "entries": {"sign": {"related": ["ring"]}}}).encode()
        path = self.root / "review.json"
        path.write_bytes(raw)
        plan = {"consequenceTable": path.name, "consequenceHash": audit.digest(raw)}
        report = {"consequences": 1, "relatedItems": 1, "consequenceHash": audit.digest(raw)}
        audit.check_consequences(self.root, plan, report)
        for key, value in (("consequenceHash", "0" * 64), ("relatedItems", 0), ("consequences", 2)):
            with self.assertRaises(ValueError):
                audit.check_consequences(self.root, plan, {**report, key: value})
        with self.assertRaises(ValueError):
            audit.check_consequences(self.root, {}, report)
        path.write_bytes(raw + b" ")
        with self.assertRaises(ValueError):
            audit.check_consequences(self.root, plan, report)

    def test_shared_grants_require_the_original_ledger_review_and_readback(self):
        inputs = {"player-sources": "a" * 64, "raw": "b" * 64}
        action = {"claimId": "road", "aliases": ["camp"]}
        table = {"schema": "shared-grants@1", "sourceSha256": inputs["player-sources"],
                 "evidenceSha256": inputs["raw"], "split": {"hill": ["road", "hill/flower"]},
                 "entries": {"shop": {"actions": [action]}, "other": {"actions": [
                     action, {"claimId": "hill/flower", "aliases": []}]}}}
        path = self.root / "grants.json"
        data = json.dumps(table).encode()
        path.write_bytes(data)
        plan = {"sharedTable": path.name, "sharedHash": audit.digest(data)}
        counts = {"sources": 2, "claims": 2, "aliases": 1, "split": 1, "previousClaims": 2, "sequences": 6}
        report = {"sharedHash": plan["sharedHash"], "sharedGrants": counts, "consequenceHash": "1" * 64}
        current, old = "1.0.0-alpha.18", "1.0.0-alpha.17"
        for version in (current, "1.0.0-alpha.19", "1.0.0-alpha.20", "1.0.0-alpha.21",
                        "1.0.0-alpha.22", "1.0.0-alpha.23", "1.0.0-alpha.24", "1.0.0-alpha.25", "1.0.0-alpha.26",
                        "1.0.0-alpha.27", "1.0.0-alpha.28", "1.0.0-alpha.29", "1.0.0-alpha.30",
                        "1.0.0-alpha.31", "1.0.0-alpha.32", "1.0.0-alpha.33", "1.0.0-alpha.34", "1.0.0-alpha.35",
                        "1.0.0-alpha.36", "1.0.0-alpha.37", "1.0.0-alpha.38", "1.0.0-alpha.39", "1.0.0-alpha.40", "1.0.0-alpha.41", "1.0.0-alpha.42", "1.0.0-alpha.43", "1.0.0-alpha.44"):
            audit.check_shared_grants(self.root, plan, report, version, inputs)
        audit.check_shared_grants(self.root, {}, {}, old, inputs)
        for args in ((plan, report, old, inputs), ({}, {}, current, inputs),
                     (plan, {**report, "sharedHash": "0" * 64}, current, inputs),
                     (plan, {**report, "consequenceHash": None}, current, inputs),
                     (plan, report, current, {**inputs, "raw": "0" * 64}),
                     (plan, report, current, {**inputs, "player-sources": "0" * 64})):
            with self.assertRaises(ValueError):
                audit.check_shared_grants(self.root, *args)
        for key in counts:
            changed = {**report, "sharedGrants": {**counts, key: 0}}
            with self.subTest(key=key), self.assertRaises(ValueError):
                audit.check_shared_grants(self.root, plan, changed, current, inputs)
        path.write_bytes(data + b" ")
        with self.assertRaisesRegex(ValueError, "Digest mismatch"):
            audit.check_shared_grants(self.root, plan, report, current, inputs)

    def test_notes_match_their_edition_and_frozen_inputs(self):
        current, old = "1.0.0-alpha.21", "1.0.0-alpha.18"
        inputs = {"player-guide": "a" * 64, "player-sources": "b" * 64}
        rows = [{"id": str(i), "kind": "catalog", "layer": "M10" if i < 197 else None} for i in range(200)]
        rows[0]["seeAlso"] = "gate"
        rows[1]["landmark"] = "城门"
        rows.append({"id": "gate", "kind": "mapped", "layer": "M10", "landmark": "城门东侧石桥"})
        tables = {
            "graceNotes": {"schema": "grace-notes@2", "guideSha256": inputs["player-guide"], "rows": rows},
            "rewardNames": {"schema": "reward-names@1", "sourceSha256": inputs["player-sources"],
                            "corrections": [{"param": 721100}]},
        }
        plan = {}
        report = {"graceNotes": {"unplaced": 200, "layers": 197, "seeAlso": 1, "landmarks": 1, "mapped": 1},
                  "rewardNames": {"menus": 90, "alternateNames": 62, "corrections": 1}}
        for key, table in tables.items():
            raw = json.dumps(table).encode()
            path = self.root / (key + ".json")
            path.write_bytes(raw)
            plan[key + "Table"] = path.name
            plan[key + "Hash"] = report[key + "Hash"] = audit.digest(raw)
        self.assertEqual(audit.check_annotations(self.root, plan, report, current, inputs), report)
        self.assertEqual(audit.check_annotations(self.root, {}, {}, old, inputs), {})
        guide = inputs["player-guide"]
        notes = tables["graceNotes"]
        previous = {**notes, "schema": "grace-notes@1", "rows": rows[:-1]}
        for version in ("1.0.0-alpha.19", "1.0.0-alpha.20"):
            self.assertEqual(audit.grace_counts(previous, version, guide),
                             {k: v for k, v in report["graceNotes"].items() if k != "mapped"})
            with self.assertRaises(ValueError):
                audit.check_annotations(self.root, plan, report, version, inputs)
            with self.assertRaises(ValueError):
                audit.grace_counts({**previous, "rows": rows}, version, guide)
        with self.assertRaises(ValueError):
            audit.grace_counts(previous, current, guide)
        invalid = [rows[:-1], rows[1:], rows + [rows[-1]]]
        for change in ({"landmark": " "}, {"seeAlso": "gate"}, {"layer": None}, {"kind": "other"}):
            invalid.append([*rows[:-1], {**rows[-1], **change}])
        for bad in invalid:
            with self.assertRaises(ValueError):
                audit.grace_counts({**notes, "rows": bad}, current, guide)
        for args in ((plan, report, old, inputs), ({}, {}, current, inputs),
                     (plan, report, current, {**inputs, "player-guide": "0" * 64}),
                     (plan, report, current, {**inputs, "player-sources": "0" * 64})):
            with self.assertRaises(ValueError):
                audit.check_annotations(self.root, *args)
        for key in tables:
            changed = {**report, key + "Hash": "0" * 64}
            with self.assertRaises(ValueError):
                audit.check_annotations(self.root, plan, changed, current, inputs)
            for field in report[key]:
                changed = {**report, key: {**report[key], field: 0}}
                with self.subTest(key=key, field=field), self.assertRaises(ValueError):
                    audit.check_annotations(self.root, plan, changed, current, inputs)
            path = self.root / plan[key + "Table"]
            raw = path.read_bytes()
            path.write_bytes(raw + b" ")
            with self.assertRaisesRegex(ValueError, "Digest mismatch"):
                audit.check_annotations(self.root, plan, report, current, inputs)
            path.write_bytes(raw)

    def test_object_set_includes_unlisted_route_packs(self):
        def write(raw):
            name = audit.digest(raw) + ".bin"
            (self.objects / name).write_bytes(raw)
            return name

        name = write(b"original")
        receipt = {"files": 2, "totalBytes": self.pin["size"] + 8, "packs": 1,
                   "objectsHash": audit.digest(name.encode())}
        args = self.root, self.edition, self.manifest, receipt, {}, []
        self.assertEqual(len(audit.audit_data(*args)), 2)
        (self.objects / name).unlink()
        write(b"switched")
        with self.assertRaisesRegex(ValueError, "Object set"):
            audit.audit_data(*args)

    def test_terrain_is_verified_separately_from_map_images_and_route_packs(self):
        names = []
        for name in ("terrain/index", "terrain/sheet"):
            body = name.encode()
            sha = audit.digest(body)
            self.manifest["resources"][name] = {"sha256": sha, "size": len(body)}
            names.append(sha + ".bin")
            (self.objects / names[-1]).write_bytes(body)
        raw = json.dumps(self.manifest).encode()
        (self.pack / "manifest.json").write_bytes(raw)
        self.edition["manifestSha256"] = audit.digest(raw)
        receipt = {"files": 3, "packs": 0, "totalBytes": len(raw) + sum(map(len, self.manifest["resources"])),
                   "objectsHash": audit.digest("\n".join(sorted(names)).encode())}
        rows = audit.audit_data(self.root, self.edition, self.manifest, receipt, {}, [])
        self.assertEqual(sorted(row["group"] for row in rows), ["manifest", "terrain", "terrain"])

    def test_rights_must_have_one_source(self):
        name = "maps/field.webp"
        sha = audit.digest(b"field")
        self.manifest["resources"][name] = {"sha256": sha, "size": 5}
        inventory = {".local-assets/" + name: {"sha256": sha}}
        for labels in ([], ["local-only", "public"]):
            records = [{"image": "/assets/" + name, "redistributionStatus": label} for label in labels]
            with self.assertRaisesRegex(ValueError, "map rights"):
                audit.audit_data(self.root, self.edition, self.manifest, {}, inventory, records)

    def test_public_bundle_requires_approved_maps_coverage_and_website(self):
        def store(name, value):
            data = json.dumps(value).encode()
            (self.root / name).write_bytes(data)
            return audit.digest(data)

        field = "maps/field.webp"
        sha = audit.digest(b"field")
        (self.objects / (sha + ".bin")).write_bytes(b"field")
        manifest = {**self.manifest, "projection": "player", "audience": "public", "snapshotId": "a" * 64,
                    "statistics": {"routes": 0, "packs": 0}, "resources": {field: {"sha256": sha, "size": 5}}}
        key = store("pack/manifest.json", manifest)
        size = (self.pack / "manifest.json").stat().st_size
        receipt = {"manifest": key, "audience": "public", "catalogAudience": "public",
                   "items": 1, "itemsHash": audit.digest(b"sword"), "minimum": 1, "missing": 0,
                   "pendingActive": 0, "pendingRoutesIncluded": 0,
                   "pendingReferences": {}, "rawMatches": [], "privateMarkers": {}, "packs": 0, "routes": 0,
                   "maps": {field: {"digest": sha, "size": 5, "localOnly": False}}, "files": 2, "size": size + 5,
                   "objectsHash": audit.digest((sha + ".bin").encode())}
        publication = {"schema": "player-publication@1", "audience": "public", "snapshotId": manifest["snapshotId"],
                       "items": ["sword"], "maps": {"M00": {"file": "M00.webp", "origin": "original", "sha256": sha}}}
        website = "https://example.org/atlas/"
        plan = {**self.edition, "schema": "public-player-bundle@1", "manifestSha256": key, "publicUrl": website,
                "publication": "approval.json", "publicationSha256": store("approval.json", publication),
                "paths": "receipt.json", "pathsSha256": store("receipt.json", receipt)}
        pin = {"programVersion": manifest["programVersion"], "audience": "public",
               "manifest": {"size": size, "sha256": key}}
        (self.root / "web").mkdir()
        (self.root / "package").touch()
        source = {"index.html": b"page", "LICENSE": b"notice"}
        for name, content in source.items():
            (self.root / "web" / name).write_bytes(content)
        store("web/launch.json", {"publicUrl": website, "root": "../data/", "pin": pin})
        out = self.root / "review"
        with patch.object(audit, "web_source", return_value=source), patch.object(
                audit, "browser_archive", return_value=({}, {"version": pin["programVersion"]})):
            report = audit.review(self.root, plan, out)
            self.assertEqual(report["mapRights"], {field: "original"})
            self.assertEqual(report["inventory"], audit.digest((out / (key + ".jsonl")).read_bytes()))
            with self.assertRaisesRegex(ValueError, "Web content"):
                audit.review(self.root, {**plan, "publicUrl": "https://other.example/"}, out)
            for change in ({"itemsHash": audit.digest(b"shield")}, {"routes": 1},
                           {"missing": 1}, {"pendingActive": 1}, {"rawMatches": [sha]}, {"manifest": "0" * 64},
                           {"maps": {field: {"digest": "0" * 64, "localOnly": False}}}, {"audience": "internal"}):
                altered = {**plan, "pathsSha256": store("receipt.json", {**receipt, **change})}
                with self.subTest(change=change), self.assertRaises(ValueError):
                    audit.review(self.root, altered, out)

    def test_game_map_exception_is_bound_to_layer_file_origin_and_digest(self):
        path = "maps/surface/tiles/map.webp"
        sha = audit.digest(b"surface")
        resources = {path: {"sha256": sha, "size": 7}}
        source = {"file": "surface/tiles/map.webp", "origin": "game-map", "sha256": sha}
        entry = {"layer": "M00", "origin": "game-map", "digest": sha, "size": 7, "localOnly": True}

        def verify(approval=source, observed=entry, matches=(sha,)):
            receipt = {"maps": {path: observed}, "approvedMapMatches": list(matches)}
            return audit.approved_maps(resources, {"M00": approval}, receipt)

        inventory, records = verify()
        self.assertEqual(inventory[".local-assets/" + path]["sha256"], sha)
        self.assertEqual(records[0]["redistributionStatus"], "game-map")
        for change in ({"file": "other/tiles/map.webp"}, {"origin": "original", "file": "M00.webp"},
                       {"origin": "other"}, {"sha256": "0" * 64}):
            with self.subTest(change=change), self.assertRaises(ValueError):
                verify(approval={**source, **change})
        for change in ({"layer": "M10"}, {"origin": "original"}, {"localOnly": False}, {"size": 8}):
            with self.subTest(change=change), self.assertRaises(ValueError):
                verify(observed={**entry, **change})
        for key in ("layer", "origin"):
            with self.subTest(missing=key), self.assertRaises(ValueError):
                verify(observed={k: v for k, v in entry.items() if k != key})
        for matches in ([], [sha, sha], [sha, "f" * 64]):
            with self.subTest(matches=matches), self.assertRaises(ValueError):
                verify(matches=matches)

    def test_browser_contract_survives_joint_omissions(self):
        expected = {"cases": ["lookup", "compare"], "screens": [[390, 844, 100]]}
        pin = {"manifest": self.pin, "programVersion": self.manifest["programVersion"], "audience": "internal"}
        original = {"mode": "dual", "cases": expected["cases"], "failures": [], "parity": {"pin": pin},
                    "layout": [{"width": 390, "height": 844, "zoom": 100}]}
        args = expected, pin, [{"path": "index.html", "sha256": "f" * 64}]
        audit.check_browser(original, *args)
        for change in ({"cases": ["lookup"]}, {"cases": ["compare"] * 2}, {"layout": []},
                       {"mode": "local"}, {"failures": ["compare"]}):
            with self.subTest(change=change), self.assertRaises(ValueError):
                audit.check_browser({**original, **change}, *args)
        for key, value in (("programVersion", "old"), ("audience", "public"), ("manifest", {"sha256": "bad"})):
            bad = deepcopy(original)
            bad["parity"]["pin"][key] = value
            with self.subTest(key=key), self.assertRaises(ValueError):
                audit.check_browser(bad, *args)

    def test_same_manifest_with_a_different_page(self):
        expected = {"cases": ["lookup"], "screens": [[390, 844, 100]]}
        pin = {"programVersion": "1.0.0-alpha.21", "audience": "internal", "manifest": self.pin}
        page = [{"path": "index.html", "sha256": "f" * 64}, {"path": "launch.json", "sha256": "a" * 64}]
        listing = "a" * 64 + " atlas/launch.json\n" + "f" * 64 + " atlas/index.html\n"
        qa = {"mode": "dual", "cases": ["lookup"], "failures": [], "parity": {"pin": pin, "graceLabels": "d" * 64},
              "layout": [{"width": 390, "height": 844, "zoom": 100}]}
        receipt = {**qa, "webDigest": audit.digest(listing.encode())}
        self.assertEqual(audit.check_browser(receipt, expected, pin, page), receipt["webDigest"])
        with self.assertRaisesRegex(ValueError, "web files"):
            audit.check_browser(receipt, expected, pin, page[:1])
        with self.assertRaisesRegex(ValueError, "web files"):
            audit.check_browser(qa, expected, pin, page)
        with self.assertRaisesRegex(ValueError, "grace labels"):
            audit.check_browser({**receipt, "parity": {"pin": pin}}, expected, pin, page)
        legacy = {**pin, "programVersion": "1.0.0-alpha.20"}
        old = {**qa, "parity": {"pin": legacy}}
        audit.check_browser(old, expected, legacy, page)
        with self.assertRaisesRegex(ValueError, "browser trial"):
            audit.check_browser(old, expected, pin, page)
        with self.assertRaisesRegex(ValueError, "browser trial"):
            audit.check_browser({**old, "parity": {}}, expected, legacy, page)
        with self.assertRaisesRegex(ValueError, "web files"):
            audit.check_browser({**old, "webDigest": "0" * 64}, expected, legacy, page)

    def test_staged_page_matches_sources_and_launch_pin(self):
        page = self.root / "web"
        page.mkdir()
        (self.root / "package").touch()
        source = {"index.html": b'<html data-program="@program@">', "app.js": b"start()"}
        index = page / "index.html"
        index.write_bytes(b'<html data-program="1.0.0-alpha.16">')
        (page / "app.js").write_bytes(source["app.js"])
        config = {"root": "../data/", "pin": {"programVersion": self.manifest["programVersion"],
                                              "audience": "internal", "manifest": self.pin}}
        (page / "launch.json").write_text(json.dumps(config), encoding="utf8")
        with patch.object(audit, "web_source", return_value=source), patch.object(
                audit, "browser_archive", return_value=({}, {"version": self.manifest["programVersion"]})):
            args = self.root, self.edition, config["pin"]
            self.assertEqual(len(audit.audit_page(*args)), 3)
            for name, replacement in (("index.html", source["index.html"]), ("injected.js", b"x"),
                                      ("app.js", b"other()"), ("launch.json", b"{}")):
                path = page / name
                raw = path.read_bytes() if path.exists() else None
                path.write_bytes(replacement)
                with self.subTest(name=name), self.assertRaisesRegex(ValueError, "Web content"):
                    audit.audit_page(*args)
                if raw is None:
                    path.unlink()
                else:
                    path.write_bytes(raw)
            config["root"] = self.edition["root"] = "./data/"
            (page / "launch.json").write_text(json.dumps(config), encoding="utf8")
            with self.assertRaisesRegex(ValueError, "resource root"):
                audit.audit_page(*args)

    def test_reject_ambiguous_version_slots(self):
        marker = b'data-program="@program@"'
        for raw in (b"@program@", marker * 2, marker + b' data-program="other"'):
            with self.assertRaisesRegex(ValueError, "unique"):
                audit.pinned_index(raw, "1.0.0")

    def test_require_an_external_digest(self):
        for expected in (None, "", "0" * 64):
            with self.assertRaisesRegex(ValueError, "Digest mismatch"):
                audit.read(self.pack / "manifest.json", expected)

    def test_rollback_requires_a_different_edition(self):
        for editions in ([self.edition], [self.edition, self.edition]):
            with self.assertRaisesRegex(ValueError, "distinct rollback"):
                audit.review(self.root, {"editions": editions}, self.root / "out")

    def test_reject_escaping_paths(self):
        for relative in ("../pack", "/pack", "pack/.", "pack/manifest.json:more", r"pack\manifest.json"):
            with self.assertRaises(ValueError):
                audit.local(self.root, relative)
