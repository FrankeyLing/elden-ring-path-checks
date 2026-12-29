"""Inventory the four checkouts without executing their source code.
只读清点四个工作副本，核对跨仓引用和原测试的迁移范围。
"""

import argparse
from collections import Counter, defaultdict
import csv
from hashlib import sha256
import json
import os
from pathlib import Path
import posixpath
import re
import subprocess
import tomllib

from packaging.requirements import Requirement

from dependency_scan import CODE, Project, markers

VERSION = "repository-checks@1"
ROLES = ("program", "tools", "checks", "data")
ALLOWED = {"program": set(), "tools": {"program"}, "checks": {"program", "tools"}, "data": set()}
IMPORTS = {"import", "dynamic-import", "external-module", "command-module"}
AUDIT = {"load-path", "command-script", "process", "dynamic-code", "dynamic-module", "module-path"}
EXECUTABLE = IMPORTS | {"command-script", "load-path"}
ISSUES = {"credential-marker", "host-path-or-lan"}
HERE = Path(__file__).resolve().parent
RECIPE = "examples/forsaken-ruins/recipe.json"


def git(root, *args):
    return subprocess.check_output(["git", "--no-optional-locks", *args], cwd=root,
                                   env=dict(os.environ, GIT_NO_LAZY_FETCH="1")).decode("utf8")


def files(root):
    listing = git(root, "ls-files", "-z", "--cached", "--others", "--exclude-standard")
    return sorted(set(listing.split("\0")) - {""})


def read(root, name):
    path = root / name
    if not path.is_relative_to(root) or path.resolve(strict=True) != path or not path.is_file():
        raise ValueError(f"Expected a regular file inside this repository: {name}")
    return path.read_bytes()


def inspect(root, role):
    head = git(root, "rev-parse", "HEAD").strip()
    names = files(root)
    graph = Project(names)
    flags, packages, hashes = [], {}, {}
    # Only source and dependency declarations are opened. The data repository can contain private material.
    # 只打开源码和依赖声明，数据仓中的私有资料只计文件数。
    for name in names:
        if role in {"program", "tools"} and local_test(name):
            flags.append((name, 1, "test-outside-checks"))
        path = Path(name)
        config = name == RECIPE or path.name in {"pyproject.toml", "requirements.txt", "package.json"}
        if not config and path.suffix not in CODE:
            continue
        raw = read(root, name)
        hashes[name] = sha256(raw).hexdigest()
        text = raw.decode("utf-8-sig")
        if name == RECIPE:
            packages[name] = json.loads(text)
        elif path.name == "pyproject.toml":
            metadata = tomllib.loads(text)
            settings = metadata.get("tool", {}).get("setuptools", {})
            packages[name] = {**metadata["project"], "modules": settings.get("packages", [])}
        elif path.name == "requirements.txt":
            packages[name] = [line.strip() for line in text.splitlines() if line.strip() and not line.lstrip().startswith("#")]
        else:
            graph.inspect(name, text)
            if path.name == "package.json":
                packages[name] = json.loads(text)
        flags.extend((name, line, kind) for kind, line in markers(text) if kind in ISSUES)
    if head != git(root, "rev-parse", "HEAD").strip() or names != files(root) or any(
            sha256(read(root, name)).hexdigest() != expected for name, expected in hashes.items()):
        raise RuntimeError(f"Source files changed during inspection: {root.name}")
    version = sha256(json.dumps(hashes, sort_keys=True).encode()).hexdigest()
    return {"head": head, "sourceDigest": version, "files": len(names), "inspected": len(hashes)}, graph, packages, flags


def owners(graphs, packages):
    index = defaultdict(set)
    for role, graph in graphs.items():
        for module, name in graph.module.items():
            index[module].add(role)
            # Nested wheels expose modules relative to their own package root.
            # 嵌套发行包按各自的包根目录公开模块。
            for config in packages[role]:
                base = posixpath.dirname(config)
                if base and config.endswith("pyproject.toml") and name.startswith(base + "/"):
                    index[module[len(base)+1:]].add(role)
        for name, package in packages[role].items():
            if name.endswith("pyproject.toml"):
                for module in package["modules"]:
                    index[module].add(role)
            if name.endswith("package.json"):
                key = package["name"]
                index[key].add(role)
                for alias in package.get("exports", {}):
                    index[key + alias.removeprefix(".")].add(role)
    return index


def crosses_root(path, ref):
    ref = ref.replace("\\", "/")
    if not ref.startswith(("./", "../")):
        return False
    base = posixpath.dirname(path)
    resolved = posixpath.normpath(posixpath.join(base, ref))
    return resolved == ".." or resolved.startswith("../")


def local_test(path):
    *parents, name = path.lower().split("/")
    return (any(part in {"test", "tests", "__tests__", "spec", "specs"} for part in parents)
            or name.startswith(("test_", "test-"))
            or name.endswith("_test.py")
            or any(marker in name for marker in (".test.", ".spec.", ".cases.")))


def classify(role, edge, index):
    path, _, kind, ref, target, _ = edge
    python_path = path.endswith(".py") and kind in {"load-path", "module-path", "read", "write", "command-script"}
    if kind == "escape" or crosses_root(path, ref) or (python_path and ref.startswith("../")):
        return "block", "escaped-root", ""
    if kind == "module-path" and ref == "..":
        return "block", "external-source-root", ""
    if kind == "module-path" and "{" in ref:
        return "review", "dynamic-source-root", ""
    if target and role in {"program", "tools"} and not local_test(path) and local_test(target) and kind in EXECUTABLE:
        return "block", "production-uses-test", role
    if kind in IMPORTS and not target:
        destinations = index.get(ref, set())
        if role in destinations:
            return "local", "packaged-module", role
        if len(destinations) == 1:
            other = next(iter(destinations))
            if other in ALLOWED[role]:
                return "package", "installed-relationship", other
            return "block", "reversed-dependency", other
        if ref.startswith(("@elden-ring-path/", "routing.", "data_maintenance.", "scripts.", "cartography.")):
            return "block", "undeclared-project-target", ""
        if kind != "external-module":
            return "review", "dynamic-or-served-module", ""
        return "external", "library", ""
    if kind in AUDIT:
        return "review", "command-or-dynamic-path", ""
    return "local", "source-or-input", role


def package_issues(packages):
    versions = {}
    for declarations in packages.values():
        for name, item in declarations.items():
            if name.endswith("pyproject.toml"):
                versions[item["name"]] = item["version"]
    pins = {}
    for role, declarations in packages.items():
        for name, item in declarations.items():
            if name == RECIPE:
                for field, package in (("programVersion", "runtime"), ("toolVersion", "tools")):
                    if item[field].replace("-alpha.", "a") != versions.get("elden-ring-path-" + package):
                        yield role, name, "example-version-mismatch", field
                continue
            if name.endswith("pyproject.toml"):
                requirements = item.get("dependencies", [])
            elif name.endswith("requirements.txt"):
                requirements = item
            else:
                continue
            for dependency in requirements:
                if not dependency.startswith("elden-ring-path-"):
                    continue
                spec, _, digest = dependency.partition(" --hash=sha256:")
                requirement = Requirement(spec)
                module = requirement.name
                installed = versions.get(module)
                # Distribution metadata declares compatibility. Installations must also agree on the bytes.
                # 发行元数据声明兼容范围，每个独立安装目录都要锁定同一份文件。
                if not installed or not requirement.specifier or installed not in requirement.specifier:
                    yield role, name, "package-version-mismatch", module
                elif name.endswith("requirements.txt"):
                    if str(requirement.specifier) != "==" + installed:
                        yield role, name, "package-not-pinned", module
                    elif not re.fullmatch("[0-9a-f]{64}", digest) or pins.setdefault(module, digest) != digest:
                        yield role, name, "package-digest-mismatch", module
    program = packages["program"]["core/package.json"]
    peers = packages["checks"]["package.json"].get("peerDependencies", {})
    versions = peers.get(program["name"], "").split(" || ")
    if program["version"] not in versions:
        yield "checks", "package.json", "program-version-not-listed", program["version"]


def duplicate_bodies(graphs):
    groups = defaultdict(list)
    for role, graph in graphs.items():
        for digest, matches in graph.bodies.items():
            for path, line, name, size in matches:
                groups[digest].append(dict(role=role, path=path, line=line, name=name, lines=size))
    for digest, matches in sorted(groups.items()):
        if len({(hit["role"], hit["path"]) for hit in matches}) > 1:
            yield dict(body=digest, crossRole=len({hit["role"] for hit in matches}) > 1, matches=matches)


def lines(path):
    with path.open(encoding="utf-8-sig", newline="") as stream:
        yield from csv.DictReader(stream)


def walk_coverage(inventory_digest, selectors, receipt):
    cases = json.loads(selectors)
    covered = sorted(row["path"] for row in cases["cases"] if row["routes"])
    complete = {row["path"] for row in cases["cases"]}
    routes = {key for row in cases["cases"] for key in row["routes"]}
    retired = set(receipt["absent"])
    if not (
        cases["schema"] == "walk-selectors@1" and receipt["schema"] == "walk-replay@1"
        and inventory_digest == cases["inventory"] == receipt["inventory"]
        and sha256(selectors).hexdigest() == receipt["selectors"]
        and len(complete) == len(cases["cases"]) == receipt["tests"]
        and len(covered) == receipt["checked"] and covered == sorted(receipt["covered"])
        and len(retired) == len(receipt["absent"]) and retired < routes
        and receipt["verified"] == len(routes - retired) <= receipt["steps"]
    ):
        raise ValueError("Mismatched walk test reports")
    review = cases.get("review")
    if receipt.get("review") != (review["sha256"] if review else None):
        raise ValueError("Mismatched historical review")
    if "projection" in receipt:
        player = receipt["projection"]
        withheld = set(player["withheld"])
        if not (
            withheld < routes - retired and len(withheld) == len(player["withheld"])
            and (not review or sorted(withheld) == review["withheld"])
            and player["walks"] == len(routes - retired - withheld) <= player["locations"]
            and player["walks"] <= player["steps"] <= receipt["steps"]
            and player["reference"]["manifest"] != receipt["version"]["manifest"]
            and all(player["reference"][key] == receipt["version"][key] for key in ("snapshotId", "rulesVersion"))
        ):
            raise ValueError("Mismatched player walk reports")
    return covered


def pending(old, current, partial_walks=()):
    callers = defaultdict(set)
    for row in lines(old / "cross.csv"):
        if row["fromOwner"] == "tests" and row["confidence"] == "direct":
            callers[row["path"]].add(row["toOwner"])
    migrated = json.loads((HERE / "migration.json").read_bytes())
    for path in partial_walks:
        migrated.setdefault(path, {"entry": "数据检查/利耶尼亚/东门桥的桥柱/旧路线.mjs", "coverage": "partial"})
    for record in migrated.values():
        if record["entry"] not in current:
            raise ValueError(f"Missing migration destination: {record['entry']}")
    for row in lines(old / "inventory.csv"):
        if row["owner"] != "tests":
            continue
        path = row["path"]
        flags = set(row["flags"].split("|"))
        if path in migrated:
            status = migrated[path]["coverage"]
        elif flags & {"credential-marker", "host-automation", "host-path-or-lan", "raw-evidence"}:
            status = "review-private-inputs"
        elif "tools" in callers[path]:
            status = "replace-tool-import"
        elif callers[path]:
            status = "adopt-public-contract"
        else:
            status = "review-standalone"
        yield dict(path=path, group=row["suggestedGroup"], status=status, original=row["sha256"],
                   inputs=sorted(callers[path]), destination=migrated.get(path, {}).get("entry"))


def write(path, data):
    with path.open("x", encoding="utf-8", newline="\n") as stream:
        json.dump(data, stream, ensure_ascii=False, indent=2, sort_keys=True)
        stream.write("\n")


def audit(roots, out, old=None, walk_checks=None):
    if any(a.is_relative_to(b) for x, a in roots.items() for y, b in roots.items() if x != y):
        raise ValueError("Use four disjoint checkouts")
    if any(not (root / ".git").is_dir() for root in roots.values()):
        raise ValueError("Expected four local Git checkouts")
    out.mkdir(parents=True, exist_ok=False)
    versions, graphs, packages, issues = {}, {}, {}, []
    for role, root in roots.items():
        versions[role], graphs[role], packages[role], flags = inspect(root, role)
        issues.extend((role, name, kind, line) for name, line, kind in flags)
    index = owners(graphs, packages)
    issues.extend(package_issues(packages))
    records, direct, review, attempts = [], Counter(), Counter(), Counter()
    for role, graph in graphs.items():
        for edge in sorted(graph.edges):
            path, line, kind, ref, target, note = edge
            disposition, reason, other = classify(role, edge, index)
            records.append(dict(role=role, path=path, line=line, kind=kind, reference=ref,
                                target=target, note=note, owner=other, result=disposition, reason=reason))
            attempts[kind] += 1
            if disposition == "block":
                issues.append((role, path, reason, line))
            if disposition == "package":
                direct[f"{role}->{other}"] += 1
            if disposition == "review":
                review[kind] += 1
    summary = {"schema": VERSION, "checkouts": versions, "calls": attempts,
               "packageReferences": direct, "manualReview": review, "violations": issues}
    duplicates = list(duplicate_bodies(graphs))
    summary["sharedPythonBodies"] = len(duplicates)
    summary["crossRolePythonBodies"] = sum(hit["crossRole"] for hit in duplicates)
    write(out / "duplicates.json", duplicates)
    write(out / "references.json", records)
    if old:
        covered = []
        if walk_checks:
            selectors, report = walk_checks
            receipt = json.loads(report.read_bytes())
            digest = sha256((old / "inventory.csv").read_bytes()).hexdigest()
            covered = walk_coverage(digest, selectors.read_bytes(), receipt)
            summary["walkChecks"] = {k: v for k, v in receipt.items() if k != "covered"}
        backlog = list(pending(old, graphs["checks"].names, covered))
        if set(covered) - {row["path"] for row in backlog}:
            raise ValueError("Unregistered test in walk coverage")
        summary["migration"] = Counter(row["status"] for row in backlog)
        summary["historicalTests"] = len(backlog)
        write(out / "migration.json", backlog)
    write(out / "summary.json", summary)
    return summary


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--version", action="version", version=VERSION)
    for role in ROLES:
        parser.add_argument("--" + role, type=Path, required=True)
    parser.add_argument("--legacy", type=Path)
    parser.add_argument("--walk-checks", type=Path, nargs=2, metavar=("CASES", "RECEIPT"))
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    roots = {role: getattr(args, role).resolve(strict=True) for role in ROLES}
    if args.walk_checks and not args.legacy:
        parser.error("--walk-checks requires --legacy")
    result = audit(roots, args.out.resolve(), args.legacy, args.walk_checks)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    if result["violations"]:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
