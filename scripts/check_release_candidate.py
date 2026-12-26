"""Exercise a sealed candidate without consulting the current runtime.
独立检验已封存的候选版本，避免读取当前运行版本。
"""

import argparse
import json
from pathlib import Path
import platform
from importlib.metadata import distribution
from runpy import run_path
from types import SimpleNamespace

from data_maintenance.release_records import (
    digest, identity, inspect_candidate, read, report_path, require, verify_cases, verify_report, write,
)
from routing.graph import RouteGraph
from scripts.editions import PROGRAM_VERSION, TOOL_VERSION
from scripts.snapshot_reader import sha256_file

ADAPTER = Path(__file__).with_name("history.py")
history = SimpleNamespace(**run_path(str(ADAPTER)))


CASES = {
    "fixture": "数据检查/盖利德/荒废废墟/托莉娜剑/封印与石门.json",
    "trial": "数据检查/王城/黄金树大教堂/古兰桑克斯的雷电/灰城互斥.json",
}
CHECKS = Path(__file__).resolve().parents[1]


def installed_digest(name, version):
    # Hash the installed sources as well as the distribution version.
    # 同一版号的试装包可能含有不同源码，验收须按实际文件计算摘要。
    package = distribution(name)
    require(package.version == version.replace("-alpha.", "a"), f"Wrong {name} version")
    sources = {path.as_posix(): sha256_file(path.locate()) for path in package.files or () if path.suffix == ".py"}
    require(sources, f"Missing installed sources for {name}")
    return digest({"version": package.version, "files": sources})


def revisions(case_file):
    package = history.program_package()
    sources = [package / "package.json", *sorted((package / "dist").rglob("*.js"))]
    require(len(sources) > 1, "No installed program modules")
    return {
        "program": digest({
            "runtime": installed_digest("elden-ring-path-runtime", PROGRAM_VERSION),
            "planner": {p.relative_to(package).as_posix(): sha256_file(p) for p in sources},
        }),
        "tools": installed_digest("elden-ring-path-tools", TOOL_VERSION),
        "tests": digest({"script": sha256_file(Path(__file__)), "cases": sha256_file(case_file),
                         "adapter": sha256_file(ADAPTER)}),
    }


def check(root, candidate, config, plan, scope):
    require(candidate["toolVersion"] == TOOL_VERSION and candidate["programVersion"] == PROGRAM_VERSION,
            "Incompatible candidate producer")
    payload, profiles, edges, inventory = inspect_candidate(root, config, candidate)
    graph = RouteGraph.from_mapping(payload)
    checks = [{"name": name, "passed": True, "detail": detail} for name, detail in inventory.items()]

    case_file = CHECKS / CASES[scope]
    scenarios = read(case_file)["cases"]
    verify_cases(candidate, scope, scenarios)
    current = revisions(case_file)
    require(config.get("acceptanceRevisions") == current, "Unexpected acceptance installation")
    inputs = [history.query(graph, case["origin"], case["target"], case["conditions"],
                            groups=profiles["exclusiveConditionGroups"], keys=int("key" in case["conditions"]))
              for case in scenarios]
    replies = history.replay(graph.nodes.values(), graph.edges, inputs)
    for case, result in zip(scenarios, replies, strict=True):
        state = "reachable" if case["edges"] else "unreachable"
        actual = {key: result[key] for key in ("state", "edges", "blockedEdges")}
        ok = actual["state"] == state and actual["edges"] == case["edges"]
        if "blocked" in case:
            ok = ok and case["blocked"] in actual["blockedEdges"]
        if "keysUsed" in case:
            actual["keysUsed"] = sum(edges[key]["keyCost"] for key in actual["edges"])
            ok = ok and actual["keysUsed"] == case["keysUsed"]
        checks.append({"name": case["name"], "passed": bool(ok), "detail": actual})

    return {
        "schema": "candidate-acceptance@1", "scope": scope, "releaseAllowed": False,
        "candidateManifest": candidate, "identity": identity(root, config, candidate),
        "repositoryLayout": "local-content-digests", "repositories": {**current, "data": candidate["snapshotId"]},
        "environment": {"python": platform.python_version(), "system": platform.system(),
                        "machine": platform.machine()},
        "planDigest": digest(plan), "cases": scenarios, "checks": checks,
        "toolArguments": {"scope": scope, "candidate": candidate["generationPath"] + "/candidate.json",
                          "configDigest": digest(config), "planDigest": digest(plan)},
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--scope", required=True, choices=CASES)
    parser.add_argument("--print-revisions", action="store_true")
    paths = ("root", "candidate", "config", "plan", "out")
    for key in paths:
        parser.add_argument("--" + key, type=Path)
    args = parser.parse_args()
    provided = [key for key in paths if getattr(args, key) is not None]
    if args.print_revisions:
        if provided:
            parser.error("Use --print-revisions with --scope only")
        print(json.dumps(revisions(CHECKS / CASES[args.scope]), indent=2))
        return
    if len(provided) != len(paths):
        parser.error("Expected --root, --candidate, --config, --plan and --out")
    root = args.root.resolve(strict=True)
    candidate, config, plan = read(args.candidate), read(args.config), read(args.plan)
    report = check(root, candidate, config, plan, args.scope)
    verify_report(root, config, candidate, report)
    write(report_path(root, args.out), report)
    print(f"{args.scope}: {len(report['checks'])} checks passed, acceptance={digest(report)}")


if __name__ == "__main__":
    main()
