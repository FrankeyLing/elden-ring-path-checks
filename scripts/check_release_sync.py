"""Verify one private release record across four checkouts, both editions and the live site.
按私库中的发行清单核对四仓、本机版、托管版与线上实物。
"""
from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess
from tempfile import TemporaryDirectory
import tomllib
from zipfile import ZipFile

from check_packages import browser_package, compare_tree, path_parts, require, tree_files
from check_player_bundle import content, digest, dump, local, read, read_edition, review_public, web_source
from check_repositories import ROLES, audit, git, write

PAGES = "refs/heads/gh-pages"


def node(script, *arguments):
    return subprocess.check_output(["node", script, *arguments], timeout=1800)


def commit(value):
    require(re.fullmatch("[a-f0-9]{40}", value), f"Expected full commit: {value}")
    return value


def check_visibility(repos):
    # Verify the push destination before publishing evidence to a private remote.
    # 发布前先核对推送地址，防止私有证据进入公开仓库。
    visibility = {}
    for name, folder in repos.items():
        origin = git(folder, "remote", "get-url", "origin").strip()
        destinations = git(folder, "remote", "get-url", "--push", "--all", "origin").splitlines()
        require(destinations == [origin], f"Unexpected push destination for {name}")
        value = subprocess.check_output(["gh", "repo", "view", origin, "--json", "visibility", "--jq", ".visibility"],
                                        text=True, timeout=60).strip()
        require(value == ("PRIVATE" if name == "data" else "PUBLIC"), f"Check {name} visibility: {value}")
        visibility[name] = value
    return visibility


def check_ref(folder, ref, expected, remote):
    require(ref.startswith(("refs/heads/", "refs/tags/")), ref)
    git(folder, "check-ref-format", ref)
    actual = git(folder, "rev-parse", "--verify", ref + "^{commit}").strip()
    require(actual == expected, f"{folder.name} {ref}: expected {expected}, found {actual}")
    if remote:
        lines = git(folder, "ls-remote", "--exit-code", "origin", ref, ref + "^{}").splitlines()
        refs = {key: value for value, key in (line.split("\t") for line in lines)}
        require(refs.get(ref + "^{}", refs.get(ref)) == expected, f"Remote mismatch: {folder.name} {ref}")


def check_revisions(repos, heads, record, path, after):
    pins = record["repositories"]
    require(pins.keys() == repos.keys(), "Expected program, tools, checks and data")
    for name, repo in repos.items():
        source = commit(pins[name]["commit"])
        head = heads[name]
        if name == "data":
            # Pin the source commit. The commit containing the record is observed separately.
            # 清单锁定数据来源的提交，另行记录保存清单的提交。
            require(git(repo, "cat-file", "-t", source).strip() == "commit", "Expected data commit")
            git(repo, "merge-base", "--is-ancestor", source, head)
            if after:
                key = path.relative_to(repo).as_posix()
                require(git(repo, "show", f"HEAD:{key}").encode() == content(path), "Uncommitted private record")
            require("ref" in pins[name], "Missing private remote ref")
        else:
            require(source == head, f"Unexpected {name} checkout: {head}")
            require(not git(repo, "status", "--porcelain"), f"Uncommitted changes in {name}")
        check_ref(repo, pins[name]["ref"], head, after)


def check_versions(repos, record, plan, manifest):
    for key in ("programVersion", "toolVersion", "snapshotId"):
        require(record[key] == manifest[key], key)
    require(plan["git"] == record["repositories"]["program"]["commit"], "Program source mismatch")
    app = json.loads(content(repos["program"] / "core/package.json"))
    tests = json.loads(content(repos["checks"] / "package.json"))
    accepted = tests["peerDependencies"][app["name"]].split(" || ")
    require(app["version"] == manifest["programVersion"] in accepted, "Manifest program version")

    def project(name):
        return tomllib.loads(content(repos[name] / "pyproject.toml").decode())["project"]

    runtime, tools = project("program"), project("tools")
    locks = (repos["checks"] / "requirements.txt").read_text(encoding="utf8").splitlines()
    require(any(dep.startswith(runtime["name"] + "==") for dep in tools["dependencies"]), "Tool runtime pin")
    for package in (runtime, tools):
        prefix = package["name"] + "=="
        require(sum(line.startswith(prefix) for line in locks) == 1, f"Missing or duplicate lock: {prefix}")
    tool_version = manifest["toolVersion"]
    require(tools["version"] == tool_version.replace("-alpha.", "a"), "Tool package version")
    source = (repos["tools"] / "scripts/editions.py").read_text(encoding="utf8")
    require(re.findall(r"""^TOOL_VERSION\s*=\s*['"]([^'"]+)['"]\s*$""", source, re.M) == [tool_version],
            "Producer version")
    return {"runtime": runtime["version"], "checks": tests["version"]}


def check_inputs(root, repo, record, plan):
    source = record["repositories"]["data"]["commit"]
    approval = local(root, plan["publication"])
    inputs = [approval, approval.with_name("walk-review.json")]
    legacy = re.fullmatch(r"1\.0\.0-alpha\.(\d+)", record.get("programVersion", ""))
    if not legacy or int(legacy[1]) >= 25 or "waypointReviewSha256" in record:
        inputs.append(approval.with_name("waypoint-review.json"))
    hashes = {}
    for path in inputs:
        key = path.relative_to(repo).as_posix()
        raw = content(path)
        require(git(repo, "show", f"{source}:{key}").encode() == raw == git(repo, "show", f"HEAD:{key}").encode(), key)
        require(json.loads(raw)["snapshotId"] == record["snapshotId"], key)
        hashes[path.name] = digest(raw)
    if "waypoint-review.json" in hashes:
        require(hashes["waypoint-review.json"] == record.get("waypointReviewSha256"), "Waypoint review mismatch")
    return hashes["walk-review.json"]


def compare_git(repo, revision, files, *paths):
    # Compare raw blobs so checkout filters cannot mask a difference on the hosting branch.
    # 直接比较版本库中的文件内容，避免检出时的换行转换掩盖托管分支的差异。
    listing = git(repo, "ls-tree", "-rz", revision, "--", *paths)
    remaining = set(files)
    for line in listing.split("\0")[:-1]:
        entry, name = line.split("\t", 1)
        mode, kind, oid = entry.split()
        require(mode in ("100644", "100755") and kind == "blob" and name in remaining, name)
        raw = files[name]
        blob = b"blob %d\0" % len(raw) + raw
        require(hashlib.sha1(blob, usedforsecurity=False).hexdigest() == oid, f"{repo.name}: {name}")
        remaining.remove(name)
    require(not remaining, f"Missing in {repo.name}: {sorted(remaining)}")


def check_site(site, pages, program, web, record, after):
    revision = commit(record["pagesCommit"])
    require(git(pages, "rev-parse", "HEAD").strip() == revision, "Pages checkout")
    require(git(pages, "remote", "get-url", "origin") == git(program, "remote", "get-url", "origin"),
            "Pages must use the program repository")
    check_ref(pages, PAGES, revision, after)
    files = {p.relative_to(web).as_posix(): content(p) for p in tree_files(web)}
    launch = json.loads(files["launch.json"])
    require(re.fullmatch(r"https://[a-zA-Z0-9.-]+/(?:[a-zA-Z0-9._-]+/)*", record["root"])
            and record["root"].endswith("/v/" + record["manifest"][:16] + "/"), "Data address")
    raw = content(site / "launch.json")
    require(json.loads(raw) == {**launch, "root": record["root"]}, "Online launch mismatch")
    files.update({"launch.json": raw, ".nojekyll": b""})
    compare_tree(site, files)
    compare_git(pages, revision, files)
    return {"base": record["publicUrl"], "count": len(files) - 1, "bytes": sum(map(len, files.values()))}


def check_bundle(bundle, assembled, record):
    files = {p.relative_to(assembled).as_posix(): content(p) for p in tree_files(assembled)}
    compare_tree(bundle, files)
    archive = bundle.with_name(bundle.name + ".zip")
    with archive.open("rb") as stream:
        checksum = hashlib.file_digest(stream, "sha256").hexdigest()
    require(checksum == record["zipSha256"], "Offline archive digest")
    with ZipFile(archive) as package:
        prefix = bundle.name + "/"
        expected = {prefix + key for key in files}
        require(len(package.namelist()) == len(expected) and set(package.namelist()) == expected,
                "Unexpected archive inventory")
        for name, raw in files.items():
            require(package.read(prefix + name) == raw, f"Archive mismatch: {name}")
    return {"name": archive.name, "sha256": checksum, "files": len(files), "bytes": archive.stat().st_size}


def check_editions(root, repos, record, plan, bundle):
    with TemporaryDirectory() as temporary:
        directory = Path(temporary).resolve()
        out, assembled = directory / "inventory", directory / "edition"
        review = review_public(root, plan, out)
        require(review["inventory"] == record["inventory"], "Player inventory")
        inventory = out / (record["manifest"] + ".jsonl")
        result = json.loads(node(repos["program"] / "launcher/stage.mjs", local(root, plan["web"]),
                                 local(root, plan["pack"]), inventory, review["inventory"], assembled))
        require(result["list"] == record["list"], "Offline file list")
        archive = check_bundle(bundle, assembled, record)
    assets = {"base": record["root"], "count": review["dataFiles"], "bytes": review["dataBytes"],
              "manifest": review["manifest"]}
    return archive, assets


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, required=True)
    parser.add_argument("--phase", choices=("before", "after"), required=True)
    for name in ("record", "plan", "site", "pages", "bundle", "out"):
        parser.add_argument("--" + name, required=True)
    args = parser.parse_args()
    root = args.root.resolve(strict=True)
    after = args.phase == "after"
    out = root.joinpath(*path_parts(args.out))
    require(not out.exists() and out.resolve() == out, f"Use a new output directory: {out}")
    repos = {name: local(root, "repositories/" + name) for name in ROLES}
    path = local(repos["data"], args.record)
    raw = content(path)
    record = json.loads(raw)
    require(record["schema"] == "player-sync@1" and record["release"].strip(), "Release record")
    plan = read(local(root, args.plan), record["planSha256"])
    require(plan["schema"] == "public-player-bundle@1" and plan["publicUrl"] == record["publicUrl"]
            and plan["manifestSha256"] == record["manifest"]
            and plan["publicationSha256"] == record["publicationSha256"], "Player plan mismatch")

    # Verify the installed reader before any network access or full data scan.
    # 联网和全量读取之前，先检查实际安装的读取程序。
    reader = browser_package(repos["checks"], local(root, plan["package"]), plan["packageSha256"])
    report = audit(repos, out / "repositories")
    require(not report["violations"], report["violations"])
    heads = {name: checkout["head"] for name, checkout in report["checkouts"].items()}
    visibility = check_visibility(repos)
    check_revisions(repos, heads, record, path, after)
    manifest, _, _ = read_edition(root, plan)
    versions = check_versions(repos, record, plan, manifest)
    walk_review = check_inputs(root, repos["data"], record, plan)
    compare_git(repos["program"], plan["git"], web_source(root, plan), "LICENSE", "index.html", "player")
    site = local(root, args.site)
    web = check_site(site, local(root, args.pages), repos["program"], local(root, plan["web"]), record, after)
    archive, assets = check_editions(root, repos, record, plan, local(root, args.bundle))
    received = []
    if after:
        live = node(repos["checks"] / "试装/静态包/线上回读.mjs", site, local(root, plan["pack"]))
        received = list(map(json.loads, live.splitlines()))
        require(received == [web, assets], "Unexpected read-back receipt")
    result = {"schema": "player-sync-result@1", "phase": args.phase, "recordSha256": digest(raw),
              "visibility": visibility, "release": record["release"], "heads": {**heads, "pages": record["pagesCommit"]},
              "versions": {**versions, "tool": manifest["toolVersion"], "reader": reader},
              "walkReviewSha256": walk_review, "archive": archive, "web": web, "assets": assets,
              "received": received}
    if "waypointReviewSha256" in record:
        result["waypointReviewSha256"] = record["waypointReviewSha256"]
    if after:
        (out / "live.jsonl").write_bytes(live)
    write(out / "result.json", result)
    print(dump(result))


if __name__ == "__main__":
    main()
