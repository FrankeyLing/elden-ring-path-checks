"""Check the activated trial with the installed player planner.
使用已安装的玩家规划器核对当前启用的试装版本。
"""

import argparse
import json
from pathlib import Path
import runpy

from data_maintenance.activation import POINTER
from data_maintenance.release_records import PROFILES, baseline, require
from routing.runtime import RuntimeManager
from scripts.snapshot_reader import active_artifact_path_from_manifest, load_active_artifact_manifest


def run(root, scenarios):
    pointer = load_active_artifact_manifest(root)
    require(pointer and pointer.get("scope") == "trial" and pointer["releaseAllowed"] is False,
            "A private trial installation is required")
    before = (root / POINTER).read_bytes()
    manager = RuntimeManager(root=root)
    manager.load_active()
    status = manager.state()
    require(status["ready"] and baseline(status) == baseline(pointer), "Wrong version loaded")
    context = manager.current()
    require(context.graphVersionIdentity["matchesDeclaredVersion"], "Graph not verified")
    require(context.acquisitionContextIdentity["matchesActiveVersion"], "Read model not verified")
    require(context.mapAnchorContextIdentity["matchesActiveVersion"], "Map anchors not verified")
    require(context.routeDisplayIdentity["matchesActiveVersion"], "Road display data not verified")
    profile = json.loads(active_artifact_path_from_manifest(root, pointer, PROFILES).read_bytes())
    history = runpy.run_path(str(Path(__file__).with_name("history.py")))
    cases = json.loads(scenarios.read_bytes())["cases"]
    require(len(cases) == 2, "Expected both capital states")
    graph = context.graph
    queries = [history["query"](graph, row["origin"], row["target"], row["conditions"],
                                groups=profile["exclusiveConditionGroups"]) for row in cases]
    routes = history["replay"](graph.nodes.values(), graph.edges, queries)
    for case, route in zip(cases, routes, strict=True):
        expected = case["edges"]
        require(route["state"] == ("reachable" if expected else "unreachable")
                and route["edges"] == expected and route["nodes"][0] == case["origin"]
                and (not expected or route["nodes"][-1] == case["target"]), case["name"])
        if "blocked" in case:
            require(case["blocked"] in route["blockedEdges"], "Missing obstruction")
    require((root / POINTER).read_bytes() == before, "Trial changed the current version")
    return {**baseline(pointer), "cases": [case["name"] for case in cases],
            "routes": [route["edges"] for route in routes], "relations": len(context.acquisition_relations),
            "nodes": len(graph.nodes), "excluded": context.mapAnchorContextIdentity["excludedExactRouteNodeIds"]}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, required=True)
    parser.add_argument("--scenarios", type=Path, required=True)
    args = parser.parse_args()
    print(json.dumps(run(args.root.resolve(strict=True), args.scenarios), ensure_ascii=False))
