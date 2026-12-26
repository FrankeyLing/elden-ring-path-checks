"""Plan a route on a real trial installation over an isolated loopback service.
通过隔离的本机服务核验试装版本中的真实路线。
"""

import argparse
import json
from pathlib import Path
from http.client import HTTPConnection
import threading

import server
from data_maintenance.activation import POINTER
from data_maintenance.release_records import baseline, require
from scripts.snapshot_reader import load_active_artifact_manifest


def run(root, scenarios):
    pointer = load_active_artifact_manifest(root)
    require(pointer and pointer.get("scope") == "trial" and pointer["releaseAllowed"] is False,
            "A private trial installation is required")
    before = (root / POINTER).read_bytes()
    server.ROOT = root
    service = server.ThreadingHTTPServer(("127.0.0.1", 0), server.AppHandler)
    thread = threading.Thread(target=service.serve_forever, daemon=True)
    thread.start()

    def request(route, body=None):
        data = json.dumps(body).encode() if body else None
        connection = HTTPConnection("127.0.0.1", service.server_port, timeout=45)
        try:
            connection.request("POST" if body else "GET", "/api/" + route, body=data,
                               headers={"Content-Type": "application/json"})
            with connection.getresponse() as response:
                require(response.status == 200, f"{route} returned {response.status}")
                return json.load(response)
        finally:
            connection.close()

    try:
        status = request("runtime/state")
        require(status["ready"] and baseline(status) == baseline(pointer), "Wrong version loaded")
        context = server.routing_runtime_manager().current()
        require(context.graphVersionIdentity["matchesDeclaredVersion"], "Graph not verified")
        require(context.acquisitionContextIdentity["matchesActiveVersion"], "Read model not verified")
        require(context.mapAnchorContextIdentity["matchesActiveVersion"], "Map anchors not verified")
        require(context.routeDisplayIdentity["matchesActiveVersion"], "Road display data not verified")
        require(request("routes/options")["preferences"], "Route preferences missing")
        nodes = request("routes/nodes?query=grace&limit=3")
        require(nodes["total"] > 0, "Node search returned no matches")
        case = json.loads(scenarios.read_bytes())["cases"][0]
        result = request("routes/plan", {
            "schema": "formal-route-request@1", "requestId": "trial-route",
            "expectedSnapshotId": pointer["snapshotId"], "expectedRulesVersion": pointer["rulesVersion"],
            "expectedActivationSequence": pointer["activationSequence"],
            "originNodeId": case["origin"], "target": {"kind": "node", "nodeId": case["target"]},
            "worldState": {"facts": {}, "phases": {}, "knownEntityIds": [],
                           "legacyBaseConditionIds": case["conditions"]},
            "travel": {"profileId": "physical_no_fast_travel", "activatedGraceIds": [], "simulateAllGraces": False},
            "preferenceId": "balanced",
        })
        require(result["status"] == "ok" and baseline(result) == baseline(pointer), "Version mismatch")
        path = result["navigation"]
        edge_ids = [edge["edgeId"] for edge in path["edges"]]
        require(path["state"] == "reachable" and edge_ids == case["edges"]
                and path["steps"] == len(case["edges"]) and path["nodes"][0] == case["origin"]
                and path["nodes"][-1] == case["target"], "Route does not match the expected journey")
        return {**baseline(pointer), "case": case["name"], "edges": edge_ids, "matches": nodes["total"],
                "relations": len(context.acquisition_relations), "nodes": len(context.graph.nodes)}
    finally:
        service.shutdown()
        thread.join(timeout=5)
        service.server_close()
        server.stop_local_runtime_control()
        require((root / POINTER).read_bytes() == before, "Trial changed the current version")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, required=True)
    parser.add_argument("--scenarios", type=Path, required=True)
    args = parser.parse_args()
    print(json.dumps(run(args.root.resolve(strict=True), args.scenarios), ensure_ascii=False))
