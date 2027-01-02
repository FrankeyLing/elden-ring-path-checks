"""Check staged files against verified receipts before offline assembly.
装配本机版前，按验收回执逐一核对成品文件。
"""
from __future__ import annotations

import argparse
import hashlib
import json
from collections import Counter
from pathlib import Path
import re
from zipfile import ZipFile

from check_packages import archive_bytes, browser_archive, insert, path_parts, require, tree_files

PLACE_ICONS = "player/map/places.webp"
DETAIL_TILES = {f"player/map/detail/{layer}-{x}-{y}.webp"
                for layer, columns, rows in (("m00", 10, 9), ("m01", 7, 7), ("m10", 5, 6))
                for x in range(columns) for y in range(rows)}

GRACE_SCHEMAS = {
    "1.0.0-alpha.19": "grace-notes@1",
    "1.0.0-alpha.20": "grace-notes@1",
    "1.0.0-alpha.21": "grace-notes@2",
    "1.0.0-alpha.22": "grace-notes@2",
    "1.0.0-alpha.23": "grace-notes@2",
    "1.0.0-alpha.24": "grace-notes@2",
    "1.0.0-alpha.25": "grace-notes@2",
    "1.0.0-alpha.26": "grace-notes@2",
    "1.0.0-alpha.27": "grace-notes@2",
    "1.0.0-alpha.28": "grace-notes@2",
    "1.0.0-alpha.29": "grace-notes@2",
    "1.0.0-alpha.30": "grace-notes@2",
    "1.0.0-alpha.31": "grace-notes@2",
    "1.0.0-alpha.32": "grace-notes@2",
    "1.0.0-alpha.33": "grace-notes@2",
    "1.0.0-alpha.34": "grace-notes@2",
    "1.0.0-alpha.35": "grace-notes@2",
    "1.0.0-alpha.36": "grace-notes@2",
    "1.0.0-alpha.37": "grace-notes@2",
    "1.0.0-alpha.38": "grace-notes@2",
    "1.0.0-alpha.39": "grace-notes@2",
    "1.0.0-alpha.40": "grace-notes@2",
    "1.0.0-alpha.41": "grace-notes@2",
    "1.0.0-alpha.42": "grace-notes@2",
    "1.0.0-alpha.43": "grace-notes@2",
    "1.0.0-alpha.44": "grace-notes@2",
}


def local(root: Path, name: str) -> Path:
    path = root.joinpath(*path_parts(name))
    require(path.resolve(strict=True) == path, f"Linked input: {name}")
    return path


def digest(raw: bytes) -> str:
    return hashlib.sha256(raw).hexdigest()


def content(path: Path) -> bytes:
    require(path.is_file() and not path.is_symlink(), path)
    return path.read_bytes()


def checked(path: Path, expected: str) -> bytes:
    data = content(path)
    require(digest(data) == expected, f"Digest mismatch: {path}")
    return data


def read(path: Path, expected: str):
    return json.loads(checked(path, expected))


def dump(doc) -> str:
    return json.dumps(doc, ensure_ascii=False, sort_keys=True)


def web_source(root, edition):
    files = {}
    source = local(root, edition["webSource"])
    with ZipFile(archive_bytes(source, edition["sourceSha256"])) as archive:
        require(archive.comment == edition["git"].encode("ascii"), "Web source revision mismatch")
        for entry in archive.infolist():
            if not entry.is_dir():
                insert(files, entry.filename, archive.read(entry))
    return files


def pinned_index(raw: bytes, version: str) -> bytes:
    # Rebuild from the pinned source. Older editions have no placeholder.
    # 从锁定的源码重建首页，旧版没有占位符，必须保留原字节。
    marker = b'data-program="@program@"'
    if b"@program@" not in raw:
        return raw
    require(raw.count(marker) == raw.count(b"@program@") == raw.count(b"data-program=") == 1,
            "index.html unique data-program slot")
    require(re.fullmatch(r"[0-9]+(?:[.][0-9]+){2}(?:-[0-9A-Za-z.-]+)?", version), "program version")
    return raw.replace(marker, b'data-program="' + version.encode("ascii") + b'"', 1)


def audit_page(root: Path, edition, pin: dict) -> list:
    require(edition["root"] == "../data/", "Unexpected resource root in atlas/launch.json")
    page = local(root, edition["web"])
    source = web_source(root, edition)
    runtime, metadata = browser_archive(local(root, edition["package"]), edition["packageSha256"])
    require(metadata["version"] == pin["programVersion"], "package")
    artwork = {PLACE_ICONS}
    if "player/map/detail.js" in source:
        require(DETAIL_TILES <= source.keys(), "Missing native map tiles")
        artwork.update(DETAIL_TILES)
    expected = {p: b for p, b in source.items()
                if p in artwork or p in ("index.html", "LICENSE") or p.endswith((".js", ".css"))}
    if "player/retired.html" in source:
        for alias in ("workbench.html", "research.html"):
            expected[alias] = source["player/retired.html"]
    compiled = {"core/" + p: b for p, b in runtime.items()
                if p.startswith("dist/") and not p.startswith("dist/history/")
                and p.endswith((".js", ".css"))}
    require(not expected.keys() & compiled.keys(), "Runtime source shadowed by web assets")
    expected.update(compiled)
    expected["index.html"] = pinned_index(source["index.html"], pin["programVersion"])
    config = {"root": edition["root"], "pin": pin}
    if pin["audience"] == "public":
        website = edition.get("publicUrl")
        require(isinstance(website, str) and re.fullmatch(r"https://[a-zA-Z0-9.-]+/(?:[a-zA-Z0-9._-]+/)*", website),
                "Missing or invalid public website")
        config["publicUrl"] = website
    names = set()
    rows = []
    for path in sorted(tree_files(page)):
        key = path.relative_to(page).as_posix()
        names.add(key)
        data = content(path)
        origin = "launch-pin" if key == "launch.json" else "runtime-package" if key in compiled else "git"
        if key == "index.html" and expected[key] != source[key]:
            origin = "git-program-version"
        match = json.loads(data) == config if key == "launch.json" else expected.get(key) == data
        # Git may check out the notice in native line endings. Track that difference explicitly.
        # 版本库检出许可文本时可能使用本机换行。单独记录该差异。
        if not match and key == "LICENSE" and data.replace(b"\r\n", b"\n") == expected[key]:
            origin, match = "git-license-crlf", True
        require(match, f"Web content changed: {key}")
        rows.append(dict(path=key, group="web", bytes=len(data), sha256=digest(data), origin=origin,
                         matched=match, scope="game-asset" if key in artwork else "program-license"))
    require(names == {*expected, "launch.json"}, names ^ {*expected, "launch.json"})
    return rows


def audit_data(root: Path, edition, manifest: dict, receipt: dict, inventory: dict, records) -> list:
    folder = local(root, edition["pack"])
    kinds = {"featured": "featured", "player-guide": "guide-and-travel", "catalog": "catalog", "player-search": "search",
             "walk-index": "walk-index", "grace-walks": "grace-index",
             "player-sources": "sources", "player-trails": "trails"}
    groups = {"maps": "map", "routes": "route-index", "connections": "connections", "terrain": "terrain"}
    refs = {}
    distribution = manifest["audience"] + "-data"
    for name, ref in manifest["resources"].items():
        path = "objects/" + ref["sha256"] + ".bin"
        require(path not in refs, path)
        prefix, sep, _ = name.partition("/")
        group = groups[prefix] if sep else kinds[name]
        scope = distribution
        if group == "map":
            labels = {m["redistributionStatus"] for m in records if m.get("image") == "/assets/" + name}
            require(inventory[".local-assets/" + name]["sha256"] == ref["sha256"], name)
            require(len(labels) == 1 and all(labels), f"Unknown or conflicting map rights: {name}")
            scope = labels.pop()
        refs[path] = (name, ref["size"], group, scope)

    rows = []
    for path in sorted(tree_files(folder)):
        key = path.relative_to(folder).as_posix()
        raw = content(path)
        sha = digest(raw)
        if key == "manifest.json":
            require(sha == edition["manifestSha256"], key)
            origin, group, scope = "release-manifest", "manifest", distribution
        else:
            require(key == f"objects/{sha}.bin", key)
            origin, size, group, scope = refs.pop(key, ("verified-route-pack", None, "route-packs", distribution))
            require(size is None or size == len(raw), key)
        rows.append(dict(path=key, group=group, bytes=len(raw), sha256=sha, origin=origin, scope=scope, matched=True))
    names = sorted(row["path"].removeprefix("objects/") for row in rows if row["path"] != "manifest.json")
    require(digest("\n".join(names).encode("ascii")) == receipt["objectsHash"], "Object set changed")
    require(not refs and len(rows) == receipt["files"], "wrong contents")
    require(sum(row["bytes"] for row in rows) == receipt["totalBytes"], "wrong total")
    require(sum(row["group"] == "route-packs" for row in rows) == receipt["packs"], "wrong packs")
    return rows


def audit_ledger(root, pin, inventory):
    handoff = local(root, pin["handoff"])
    evidence = local(root, pin["ledger"])
    summary = read(evidence / "summary.json", pin["ledgerSha256"])
    reports = summary["reports"]
    require(set(reports) == {"items.json", "structural.json", "allowed.json", "sources.jsonl"}, "missing receipts")
    checked(evidence / "sources.jsonl", reports["sources.jsonl"])
    keys = read(local(root, pin["items"]), pin["itemsSha256"])
    launch = read(handoff / "launch-items.json", summary["inputs"]["launch"])
    phase = read(local(root, pin["phase"]), summary["inputs"]["phase"])
    require(summary["inputs"]["phase"] == inventory["data/project-phase.json"]["sha256"], "phase mismatch")
    for name in ("player-sources", "walk-index", "player-guide"):
        require(summary["inputs"][name] == inventory[f"data/{name}.json"]["sha256"], name)
    for name in ("releaseAllowed", "resourceClearanceAllowed", "dataComplete"):
        require(summary["gates"][name] is phase[name], name)
    items = read(evidence / "items.json", reports["items.json"])
    require(set(keys) == set(items) == set(launch["items"]) and len(keys) == summary["items"] == 2638, "keys")
    require(launch["keysDigest"] == summary["keysDigest"], "key checksum")
    for audience, filename in (("structural", "structural.json"), ("public", "allowed.json")):
        header = read(evidence / filename, reports[filename])
        for key in ("snapshotId", "keysDigest", "catalogSha256", "rulesVersion"):
            require(header[key] == summary[key], key)
        # Reconcile per-source and per-item records without re-running the acquisition rules.
        # 交叉核对逐来源与逐物品记录，不另算取法规则。
        links = Counter((key, source) for source, places in header["sources"].items()
                        for place in places for key in place["items"])
        counts = Counter()
        for key, record in items.items():
            num = 0
            for choice in record["methods"]:
                n = choice[f"{audience}Choices"]
                require(n == links.pop((key, choice["sourceId"]), 0), (key, choice["sourceId"]))
                num += n
            counts[("missing", "single", "multiple")[min(num, 2)]] += 1
        require(not links and counts == Counter(summary[audience]), audience)
    return {"phase": phase, "gates": summary["gates"], "releaseAllowed": summary["releaseAllowed"],
            "geometry": summary["inputs"]["geometry"], "selection": reports["structural.json"],
            **{key: summary[key] for key in ("snapshotId", "catalogSha256", "rulesVersion", "public",
                                             "structural", "gapsByMethod", "routeIssues")}}


def trial_catalog(root, edition, ledger, receipt, evidence):
    expected = receipt["catalog"]["sha256"]
    catalog = read(local(root, edition["filteredCatalog"]), expected)
    selection = read(evidence / "structural.json", ledger["selection"])["sources"]
    require(catalog["evidence"] == {"catalogSha256": ledger["catalogSha256"],
                                    "selection": ledger["selection"], "audit": edition["ledgerSha256"],
                                    "geometry": ledger["geometry"], "releaseAllowed": ledger["releaseAllowed"]},
            "catalog evidence")
    require(len(catalog["sources"]) == len(selection), "missing sources")
    # Preserve the evidence order as well as the source, route and exact set of items at each site.
    # 逐地点对照原证据的来源、路线及物品集合，也核对候选顺序。
    sites = tasks = 0
    for source in catalog["sources"]:
        key = source["sourceId"]
        rows = [{"siteId": site["siteId"], "routeId": site["access"].get("routeId"),
                 "items": site.get("eligibleItems", site.get("items", source["items"]))} for site in source["sites"]]
        sites += len(rows)
        if source.get("taskClaimId"):
            rows.append({"siteId": None, "routeId": None, "items": source["items"]})
            tasks += 1
        require(rows == selection.pop(key), f"Changed reward or destination: {key}")
    require(not selection, "unassigned proof")
    return {"sites": sites, "tasks": tasks, "sources": len(catalog["sources"]), "sha256": expected}


def check_browser(qa, expected, pin, page):
    cases = expected["cases"]
    require(cases and len(set(cases)) == len(cases) and Counter(qa["cases"]) == Counter(cases), "Scenarios")
    screens = [[row["width"], row["height"], row["zoom"]] for row in qa["layout"]]
    require(screens and sorted(screens) == sorted(expected["screens"]), "Screen coverage")
    require(qa["mode"] == "dual" and qa["failures"] == [], "Browser scenarios failed")
    require(qa.get("parity", {}).get("pin") == pin, "Different browser trial")
    # Only the verified package can opt into the pre-alpha.21 receipt format.
    # 仅按核准的程序版本接纳旧格式，回执本身不能降低核验要求。
    historical = re.fullmatch(r"1\.0\.0-alpha\.(?:[1-9]|1[0-9]|20)", pin["programVersion"])
    lines = sorted(f"{row['sha256']} atlas/{row['path']}\n" for row in page)
    web_digest = digest("".join(lines).encode("utf8"))
    if not historical or "webDigest" in qa:
        require(qa.get("webDigest") == web_digest, "Different or missing browser web files")
    if GRACE_SCHEMAS.get(pin["programVersion"]) == "grace-notes@2":
        labels = qa["parity"].get("graceLabels")
        require(isinstance(labels, str) and re.fullmatch("[0-9a-f]{64}", labels), "Missing grace labels")
    return web_digest


def check_consequences(root, edition, projection):
    if "consequenceTable" not in edition and "consequenceHash" not in edition:
        require(not projection.get("consequenceHash"), "Missing quest review")
        return
    expected = edition["consequenceHash"]
    require(projection.get("consequenceHash") == expected, "Different quest review")
    review = read(local(root, edition["consequenceTable"]), expected)
    entries = review["entries"]
    require(review["schema"] == "quest-consequences@1" and projection["consequences"] == len(entries)
            and projection["relatedItems"] == sum(len(row["related"]) for row in entries.values()),
            "Incomplete quest review")


def check_shared_grants(root, edition, projection, version, inputs):
    if version != "1.0.0-alpha.18" and version not in GRACE_SCHEMAS:
        require(not {"sharedTable", "sharedHash"}.intersection(edition)
                and not {"sharedHash", "sharedGrants"}.intersection(projection), "Unexpected shared grants")
        return
    expected = edition.get("sharedHash")
    require(edition.get("sharedTable") and expected and projection.get("sharedHash") == expected,
            "Missing or different shared grant review")
    require(projection.get("consequenceHash"), "Missing quest review")
    table = read(local(root, edition["sharedTable"]), expected)
    require(table["schema"] == "shared-grants@1" and table["sourceSha256"] == inputs["player-sources"]
            and table["evidenceSha256"] == inputs["raw"], "Different grant evidence")
    # Count distinct old records, not how many times the same alias appears across sources.
    # 同一个旧编号可能出现在多条来源里，统计旧存档时只计一次。
    actions = [action for row in table["entries"].values() for action in row["actions"]]
    aliases = {alias for action in actions for alias in action["aliases"]}
    counts = {"sources": len(table["entries"]), "claims": len({action["claimId"] for action in actions}),
              "aliases": len(aliases), "split": len(table["split"]),
              "previousClaims": len(aliases.union(table["split"])), "sequences": 6}
    require(projection.get("sharedGrants") == counts, "Incomplete shared grant review")


def grace_counts(notes, version, guide_hash):
    schema = GRACE_SCHEMAS[version]
    require(notes["schema"] == schema and notes["guideSha256"] == guide_hash, "Different grace guide")
    rows = notes["rows"]
    require(len({row["id"] for row in rows}) == len(rows), "Repeated grace")
    unplaced = [row for row in rows if row["kind"] in {"catalog", "postBattle", "declared"}]
    mapped = [row for row in rows if row["kind"] == "mapped"]
    require(len(unplaced) == 200 and len(rows) == len(unplaced) + len(mapped), "Incomplete grace notes")
    require(bool(mapped) == (schema == "grace-notes@2"), "Unexpected mapped graces")
    for row in mapped:
        text = row.get("landmark")
        require(isinstance(text, str) and text.strip() and "seeAlso" not in row and row["layer"],
                "Invalid mapped landmark")
    # Keep the four original fields comparable across editions.
    # 原有四项始终只统计未定位的赐福，便于跨版核对。
    counts = {"unplaced": len(unplaced), "layers": sum(row["layer"] is not None for row in unplaced),
              "seeAlso": sum("seeAlso" in row for row in unplaced),
              "landmarks": sum("landmark" in row for row in unplaced)}
    if mapped:
        counts["mapped"] = len(mapped)
    return counts


def check_annotations(root, edition, projection, version, inputs):
    tables = ("graceNotes", "rewardNames")
    if version not in GRACE_SCHEMAS:
        for key in tables:
            require(not {key + "Table", key + "Hash"}.intersection(edition)
                    and not {key, key + "Hash"}.intersection(projection), "Unexpected " + key)
        return {}

    recorded = {}

    def table(key):
        name, pin = edition.get(key + "Table"), edition.get(key + "Hash")
        require(name and pin and projection.get(key + "Hash") == pin, "Missing or different " + key)
        recorded[key + "Hash"] = pin
        return read(local(root, name), pin)

    recorded["graceNotes"] = grace_counts(table("graceNotes"), version, inputs["player-guide"])
    names = table("rewardNames")
    require(names["schema"] == "reward-names@1" and names["sourceSha256"] == inputs["player-sources"]
            and len(names["corrections"]) == 1,
            "Different reward sources")
    # The full reader counts the starting slots and translated variants against the unfiltered sources.
    # 完整回读时按未筛选的来源表统计起始栏位和异名奖励。
    recorded["rewardNames"] = {"menus": 90, "alternateNames": 62, "corrections": len(names["corrections"])}
    for key in tables:
        require(dump(projection.get(key)) == dump(recorded[key]), "Incomplete " + key)
    return recorded


def read_edition(root, edition):
    raw = checked(local(root, edition["pack"]) / "manifest.json", edition["manifestSha256"])
    manifest = json.loads(raw)
    pin = {"manifest": {"size": len(raw), "sha256": edition["manifestSha256"]},
           "programVersion": manifest["programVersion"], "audience": manifest["audience"]}
    receipt = read(local(root, edition["paths"]), edition["pathsSha256"])
    require(manifest["projection"] == "player", "Player projection required")
    return manifest, pin, receipt


def review_edition(root, edition, ledger, inventory, out, maps):
    evidence = local(root, edition["ledger"])
    manifest, pin, receipt = read_edition(root, edition)
    catalog = read(local(root, edition["index"]), edition["indexSha256"])
    require(receipt["version"]["manifest"] == catalog["expectedHash"] == edition["manifestSha256"], "manifest")
    selected = trial_catalog(root, edition, ledger, receipt, evidence)
    require(receipt["builds"] == 2, "Two independent builds required")
    require(manifest["audience"] == catalog["audience"] == "internal", "Expected internal trial")
    require(catalog["mode"] == "pack" and catalog["bookmarks"] > 0, "Expected installed catalog")
    projection = receipt["projection"]
    require(projection["reference"]["manifest"] == edition["fullManifestSha256"], "full manifest")
    require(projection["categoryHash"] == edition["categoryHash"], "category table")
    checked(local(root, edition["categoryTable"]), edition["categoryHash"])
    selected["categories"] = projection["categories"]
    check_consequences(root, edition, projection)
    inputs = read(evidence / "summary.json", edition["ledgerSha256"])["inputs"]
    check_shared_grants(root, edition, projection, manifest["programVersion"], inputs)
    selected.update(check_annotations(root, edition, projection, manifest["programVersion"], inputs))
    if "sharedGrants" in projection:
        selected.update(sharedHash=projection["sharedHash"], sharedGrants=projection["sharedGrants"])
    require(projection["selected"] == projection["connections"] + projection["variants"] == receipt["verified"],
            "routes with or without junction proofs")
    require(projection["sources"] == selected["sources"] and projection["sites"] == selected["sites"], "sources")
    qa = read(local(root, edition["qa"]), edition["qaSha256"])
    for field in ("programVersion", "toolVersion"):
        require(receipt["version"][field] == manifest[field], field)
    for field in ("programVersion", "snapshotId"):
        require(catalog[field] == manifest[field], f"Catalog differs: {field}")
    for field in ("sites", "sources"):
        require(catalog[field] == selected[field], f"Catalog differs: {field}")
    require(catalog["taskSources"] == selected["tasks"], "Task count")
    require(receipt["inventoryHash"] == edition["inventorySha256"], "handoff")
    for key in ("rulesVersion", "snapshotId"):
        require(receipt["version"][key] == manifest[key] == ledger[key], key)
    require(receipt["verified"] == receipt["routes"] == manifest["statistics"]["routes"], "paths")
    require(catalog["searched"] == catalog["items"] == catalog["launchKeys"] == receipt["launchItems"] == 2638
            and catalog["missing"] == catalog["missingSources"] == catalog["overdue"] == [], "item lookups")
    page = audit_page(root, edition, pin)
    web_digest = check_browser(qa, edition["browser"], pin, page)
    data = audit_data(root, edition, manifest, receipt, inventory, maps)
    return {**write_inventory(out, edition, page, data), "selected": selected, "qa": qa,
            "webDigest": web_digest, "ledgerSha256": edition["ledgerSha256"], "audience": manifest["audience"],
            "version": receipt["version"], "builds": receipt["builds"], "routesVerified": receipt["verified"],
            "itemsQueried": catalog["searched"], "bookmarks": catalog["bookmarks"]}


def write_inventory(out, edition, page, data):
    rows = page + data
    details = out / (edition["manifestSha256"] + ".jsonl")
    details.write_text("".join(dump(row) + "\n" for row in rows), encoding="utf8", newline="\n")
    groups = {}
    for group in sorted({row["group"] for row in rows}):
        members = [r for r in rows if r["group"] == group]
        groups[group] = {"files": len(members), "bytes": sum(r["bytes"] for r in members)}
    return {"manifest": edition["manifestSha256"], "groups": groups,
            "unmatchedWeb": [r["path"] for r in page if not r["matched"]],
            "mapRights": {r["origin"]: r["scope"] for r in data if r["group"] == "map"},
            "dataFiles": len(data), "dataBytes": sum(r["bytes"] for r in data),
            "webFiles": len(page), "webBytes": groups["web"]["bytes"],
            "largestAsset": max(data, key=lambda r: r["bytes"]), "inventory": digest(details.read_bytes())}


def approved_maps(resources, registered, receipt):
    maps = receipt["maps"]
    require(maps and maps.keys() == {k for k in resources if k.startswith("maps/")}, "Unexpected map files")
    by_hash = {entry["sha256"]: layer for layer, entry in registered.items()}
    require(len(by_hash) == len(registered) == len(maps)
            and set(by_hash) == {m["digest"] for m in maps.values()}, "Unapproved map")
    inventory, records, originals = {}, [], []
    for name, entry in maps.items():
        layer = by_hash[entry["digest"]]
        source = registered[layer]
        kind = source["origin"]
        game_map = kind == "game-map"
        filename = name.removeprefix("maps/") if game_map else layer + ".webp"
        # Earlier drawings had no origin or layer in the receipt. Game maps require both.
        # 早期自绘图回执未记录来源和图层。游戏原图须逐张核对这两个字段。
        require(kind in ("original", "game-map") and source["file"] == filename
                and entry["size"] == resources[name]["size"] and entry["localOnly"] is game_map
                and entry.get("origin", "original") == kind
                and entry.get("layer", None if game_map else layer) == layer, f"Wrong map source: {name}")
        if game_map:
            originals.append(entry["digest"])
        inventory[".local-assets/" + name] = {"sha256": entry["digest"]}
        records.append({"image": "/assets/" + name, "redistributionStatus": kind})
    require(sorted(originals) == receipt.get("approvedMapMatches", []), "Unexpected original map digests")
    return inventory, records


def review_public(root, edition, out):
    manifest, pin, receipt = read_edition(root, edition)
    approval = read(local(root, edition["publication"]), edition["publicationSha256"])
    require(approval["schema"] == "player-publication@1" and approval["snapshotId"] == manifest["snapshotId"]
            and receipt["manifest"] == edition["manifestSha256"], "Unrelated publication")
    require(approval["audience"] == manifest["audience"] == receipt["audience"] == receipt["catalogAudience"]
            == "public", "Expected public player data")
    items = approval["items"]
    require(len(set(items)) == len(items) == receipt["items"] > 0
            and digest("\n".join(sorted(items)).encode("utf8")) == receipt["itemsHash"]
            and receipt["minimum"] > 0 and receipt["missing"] == 0, "Incomplete item coverage")
    require(receipt["routes"] == manifest["statistics"]["routes"]
            and receipt["packs"] == manifest["statistics"]["packs"], "Incomplete routes")
    require(not any(receipt[k] for k in ("pendingActive", "pendingRoutesIncluded", "pendingReferences",
                                         "rawMatches", "privateMarkers")), "Excluded records or private data")

    inventory, records = approved_maps(manifest["resources"], approval["maps"], receipt)
    page = audit_page(root, edition, pin)
    data = audit_data(root, edition, manifest, {**receipt, "totalBytes": receipt["size"]}, inventory, records)
    out.mkdir(exist_ok=False)
    return {**write_inventory(out, edition, page, data), "schema": "public-player-inventory@1",
            "audience": pin["audience"], "publicationSha256": edition["publicationSha256"],
            "items": receipt["items"], "routes": receipt["routes"]}


def review(root, config, out):
    if config.get("schema") == "public-player-bundle@1":
        return review_public(root, config, out)
    editions = config["editions"]
    require(len(editions) == len({row["manifestSha256"] for row in editions}) == 2,
            "Expected a candidate and a distinct rollback edition")
    handoff = local(root, config["handoff"])
    raw = checked(handoff / "runtime-files.jsonl", config["inventorySha256"])
    inventory = {entry["path"]: entry for entry in map(json.loads, raw.splitlines())}
    require(len(inventory) == len(raw.splitlines()), "Duplicate handoff path")
    maps = read(local(root, config["maps"]), inventory[".local-assets/maps/catalog.json"]["sha256"])["maps"]
    out.mkdir(exist_ok=False)
    results = []
    for row in editions:
        ledger = audit_ledger(root, {**config, "ledger": row["ledger"], "ledgerSha256": row["ledgerSha256"]}, inventory)
        release = {**row, "inventorySha256": config["inventorySha256"], "browser": config["browser"]}
        result = review_edition(root, release, ledger, inventory, out, maps)
        results.append({**result, "ledger": ledger})
    return {
        "schema": "player-bundle-audit@1", "releaseAllowed": False, "editions": results,
        "capacity": {k: sum(row[k] for row in results) for k in ("dataFiles", "dataBytes", "webFiles", "webBytes")},
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", required=True, type=Path)
    parser.add_argument("--plan", required=True, type=Path)
    parser.add_argument("--sha256", required=True)
    parser.add_argument("--out", required=True, type=Path)
    args = parser.parse_args()
    config = read(args.plan, args.sha256)
    result = review(args.root.resolve(strict=True), config, args.out)
    result["planSha256"] = args.sha256
    with (args.out / "review.json").open("x", encoding="utf8", newline="\n") as stream:
        stream.write(dump(result) + "\n")
    print(dump(result.get("capacity", result)))


if __name__ == "__main__":
    main()
