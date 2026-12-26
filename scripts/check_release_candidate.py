"""Exercise a sealed candidate without consulting the current runtime.
独立检验已封存的候选版本，避免读取当前运行版本。
"""

import argparse
from pathlib import Path
import platform
from importlib.metadata import distribution
from runpy import run_path
from types import SimpleNamespace

from data_maintenance.release_records import (
    GRAPH, PROFILES, checked_candidate, digest, identity, read, report_path, require, verify_report, write,
)
from routing.graph import RouteGraph
from scripts.snapshot_reader import sha256_file, within

REFERENCES = "data/v1/entities/route-map-anchor-bindings.json"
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
    sources = {str(path): sha256_file(path.locate()) for path in package.files or () if path.suffix == ".py"}
    require(sources, f"Missing installed sources for {name}")
    return digest({"version": package.version, "files": sources})


def revisions(candidate, case_file):
    package = history.program_package()
    sources = [package / "package.json", *sorted((package / "dist").rglob("*.js"))]
    require(len(sources) > 1, "No installed program modules")
    return {
        "program": digest({
            "runtime": installed_digest("elden-ring-path-runtime", candidate["programVersion"]),
            "planner": {p.relative_to(package).as_posix(): sha256_file(p) for p in sources},
        }),
        "tools": installed_digest("elden-ring-path-tools", candidate["toolVersion"]),
        "tests": digest({"script": sha256_file(Path(__file__)), "cases": sha256_file(case_file),
                         "adapter": sha256_file(ADAPTER)}),
        "data": candidate["snapshotId"],
    }


def check(root, candidate, config, plan, scope):
    directory = checked_candidate(root, candidate)
    payload = read(within(directory, GRAPH))
    profiles = read(within(directory, PROFILES))
    graph = RouteGraph.from_mapping(payload)
    require(REFERENCES in candidate["files"], "Missing route anchor index")
    anchor_document = read(within(directory, REFERENCES))
    require(anchor_document["schema"] == "elden-ring-route-map-anchor-bindings@1", "Unknown route anchor index")
    anchors = anchor_document["records"]
    nodes = {node["id"] for node in payload["nodes"]}
    edges = {edge["id"]: edge for edge in payload["edges"]}
    profile_ids = [item["id"] for item in profiles["profiles"]]
    checks = []

    def record(name, ok, detail):
        checks.append({"name": name, "passed": bool(ok), "detail": detail})

    record("graph", nodes and edges, {"nodes": len(nodes), "edges": len(edges)})
    record("profiles", len(set(profile_ids)) == len(profile_ids) and profiles["defaultProfile"] in profile_ids,
           {"profiles": profile_ids, "default": profiles["defaultProfile"]})
    record("resources", len(edges) <= config["maxCandidateEdges"],
           {"edges": len(edges), "limit": config["maxCandidateEdges"], "files": len(candidate["files"])})
    anchor_ids = {row["routeNodeId"] for row in anchors}
    require(len(anchor_ids) == len(anchors), "Duplicate route anchor references")
    missing = sorted(anchor_ids - nodes)
    record("references", anchors and not missing, {"anchors": len(anchors), "missing": missing})

    case_file = CHECKS / CASES[scope]
    scenarios = read(case_file)["cases"]
    require(len(scenarios) == (4 if scope == "fixture" else 2), "Incomplete expectation set")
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
        record(case["name"], ok, actual)

    return {
        "schema": "candidate-acceptance@1", "scope": scope, "releaseAllowed": False,
        "candidateManifest": candidate, "identity": identity(root, config, candidate),
        "repositoryLayout": "local-content-digests", "repositories": revisions(candidate, case_file),
        "environment": {"python": platform.python_version(), "system": platform.system(),
                        "machine": platform.machine()},
        "planDigest": digest(plan), "cases": scenarios, "checks": checks,
        "toolArguments": {"scope": scope, "candidate": candidate["generationPath"] + "/candidate.json",
                          "configDigest": digest(config), "planDigest": digest(plan)},
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for key in ("root", "candidate", "config", "plan", "out"):
        parser.add_argument("--" + key, required=True, type=Path)
    parser.add_argument("--scope", required=True, choices=CASES)
    args = parser.parse_args()
    root = args.root.resolve(strict=True)
    candidate, config, plan = read(args.candidate), read(args.config), read(args.plan)
    report = check(root, candidate, config, plan, args.scope)
    verify_report(root, config, candidate, report)
    write(report_path(root, args.out), report)
    print(f"{args.scope}: {len(report['checks'])} checks passed, acceptance={digest(report)}")


if __name__ == "__main__":
    main()
