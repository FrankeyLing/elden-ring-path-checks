"""Verify the recorded withdrawals for the historical acquisition examples.
为历史获取用例核验已记录的撤回依据。
"""

import argparse
from hashlib import sha256
import json
from pathlib import Path
from runpy import run_path
from types import SimpleNamespace

from routing.graph import RouteGraph
from scripts.diagnose_evidence import Evidence
from scripts.snapshot_reader import active_artifact_path_from_manifest

EXPECTED_SCENARIOS = "becfe48c3a88cd538409245dd61f8a3713cf2945c512577d11702d4d9fca7b0a"
PERFUMER = "physical-v5-perfume-bottle-altus-highway"
PATCHES = "physical-v4-patches-margit-shackle-murkwater"
ROUTES = {
    "perfumer-traveler-garb-street-sages-repair": PERFUMER,
    "patches-margit-shackle-murkwater-c04": PATCHES,
    "patches-margit-shackle-murkwater-condition-c04": PATCHES,
}


def _require(value, message):
    if not value:
        raise AssertionError(message)


def _record(records, route):
    rows = [row for row in records if row["routeId"] == route]
    _require(len(rows) == 1, f"{route}: expected one review record")
    return rows[0]


def _isolation(data, scenario):
    row = _record(data["candidateRoutes"], PERFUMER)
    record = _record(data["isolationRecords"], PERFUMER)
    reason = record["isolationRecordId"]
    _require(
        row["status"] == record["status"] == "quarantined_candidate"
        and reason in row["isolationRecordIds"]
        and scenario["relationId"] in record["dependencies"]
        and f"endpointIndex:{scenario['endpointIndex']}" in record["dependencies"]
        and "origin_identity" in record["error"] and "Inner Aeonia" in record["error"],
        "Missing evidence for withdrawal of the Inner Aeonia approach",
    )
    return reason


def _review(scenario, reviews):
    row = _record(reviews, PATCHES)
    _require(
        row["reviewStatus"] == "demoted_map_discontinuity"
        and row["recordState"] == "active_candidate"
        and row["originNodeId"] == scenario["origin"]["nodeId"]
        and row["originMapId"] == scenario["origin"]["mapId"]
        and row["endpointMapId"] == scenario["expected"]["mapId"]
        and row["endpointPosition"] == scenario["expected"]["position"]
        and scenario["relationId"] in row["dispositionReason"],
        "Missing evidence for withdrawal of the Murkwater shop approach",
    )
    return row["reviewId"]


def assert_equal(actual, expected, label: str) -> None:
    if actual != expected:
        raise AssertionError(f"{label}: expected {expected!r}, got {actual!r}")


def same_endpoint(candidate, expected):
    return (
        str(candidate.get("map", "")).split(".")[0] == expected["mapId"]
        and candidate.get("part") == expected["part"]
        and candidate.get("position") == expected["position"]
    )


def inspect_one(evidence, scenario):
    expected = scenario["expected"]
    key = scenario["scenarioId"]
    # The bridge names a merchant by shop endpoint, the player catalog by purchase.
    # 商店证据以店铺端点登记，玩家目录里的购买记录另有编号。
    if expected["method"] == "purchase":
        result = evidence.query("acquisition-topology-bridge/map", map_id=expected["mapId"], method="purchase")
    else:
        result = evidence.query("acquisition-topology-bridge/relation", relation_id=scenario["relationId"])
    if result["totalMatches"] > len(result["records"]):
        raise AssertionError(f"{key}: endpoint query truncated")
    matches = [
        record for record in result["records"]
        if scenario["entityId"] in record["itemIds"] and same_endpoint(record["endpoint"], expected)
    ]
    assert_equal(len(matches), 1, f"{key}: exact source endpoint count")
    record = matches[0]
    for anchor in (record, record["abstractAnchor"], record["formalRouteAnchor"]):
        assert_equal(anchor["routeable"], False, f"{key}: evidence promoted to a player route")
    trace = evidence.query(
        "abstract-topology-route", from_map_id=scenario["origin"]["mapId"], to_map_id=expected["mapId"]
    )
    if trace.get("budgetExhausted") or trace.get("reason") == "map_not_in_abstract_route_graph":
        raise AssertionError(f"{key}: incomplete trace {trace}")
    for field in ("routeable", "playerRouteable"):
        assert_equal(trace[field], expected["reversePlayerRouteable"], f"{key}: {field}")
    return {
        "scenarioId": key, "entityId": scenario["entityId"], "relationId": scenario["relationId"],
        "sourceRelationId": record["relationId"], "evidenceIds": record["evidenceIds"],
        "mapTrace": trace.get("mapIds", []), "reason": trace.get("reason"),
    }


def check_graph(payload):
    graph = RouteGraph.from_mapping(payload)
    sizes = (len(graph.nodes), len(graph.edges), len(graph.grace_ids))
    assert_equal(sizes, (7071, 1981, 610), "historical graph dimensions")
    for edge in graph.edges:
        _require(graph.has_node(edge["from"]) and graph.has_node(edge["to"]), f"Dangling edge {edge['id']}")
    outgoing = [edge["id"] for node in graph.nodes for edge in graph.outgoing_edges(node)]
    assert_equal(sorted(outgoing), sorted(edge["id"] for edge in graph.edges), "outgoing edge index")
    return graph


def verify(root: Path, scenarios_path: Path, reviews_path: Path):
    scenarios_raw = scenarios_path.read_bytes()
    assert_equal(sha256(scenarios_raw).hexdigest(), EXPECTED_SCENARIOS, "original scenarios")
    scenarios = json.loads(scenarios_raw)["scenarios"]
    reviews_raw = reviews_path.read_bytes()
    reviews = json.loads(reviews_raw)["reviews"]
    evidence = Evidence(root)

    def read(name):
        path = active_artifact_path_from_manifest(evidence.root, evidence.manifest, "data/v1/" + name)
        return json.loads(path.read_bytes())

    graph = check_graph(read("graph-v1.json"))
    history = SimpleNamespace(**run_path(str(Path(__file__).with_name("history.py"))))
    connected = {edge[field] for edge in graph.edges for field in ("from", "to")}
    routes = read("entities/formal-composable-acquisition-routes-v5.json")
    withdrawn = {}
    isolated = {}
    for scenario in scenarios:
        key = scenario["scenarioId"]
        if key not in ROUTES:
            continue
        old = scenario["expected"]["bindingRouteNodeIds"]
        _require(len(old) == 1 and old[0] not in connected, f"{key}: withdrawal conflicts with active edges")
        if ROUTES[key] == PERFUMER:
            _require(not graph.has_node(old[0]), f"{key}: unexpected endpoint")
            proof = _isolation(routes, scenario)
        else:
            _require(graph.has_node(old[0]), f"{key}: isolated endpoint missing")
            proof = _review(scenario, reviews)
            state = scenario["state"]
            isolated[key] = history.query(graph, scenario["origin"]["nodeId"], old[0],
                                          state["activeConditionIds"], world={"facts": state["knownFacts"]})
        withdrawn[key] = {"original": old[0], "evidence": proof}
    assert_equal(set(withdrawn), set(ROUTES), "withdrawal cases")
    assert_equal(len(isolated), 2, "Patches before and after opening his shop")
    answers = history.replay(graph.nodes.values(), graph.edges, list(isolated.values()))
    for key, answer in zip(isolated, answers, strict=True):
        assert_equal(answer["state"], "unreachable", key)
        assert_equal(answer["edges"], [], key)
        withdrawn[key]["replay"] = answer["state"]
    return {
        "schema": "historical-routes@1",
        "snapshotId": evidence.manifest["snapshotId"],
        "scenarioDigest": EXPECTED_SCENARIOS,
        "reviewDigest": sha256(reviews_raw).hexdigest(),
        "graph": {"nodes": len(graph.nodes), "edges": len(graph.edges), "graces": len(graph.grace_ids)},
        "withdrawals": withdrawn,
        "records": [inspect_one(evidence, case) for case in scenarios],
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, required=True)
    parser.add_argument("--scenarios", type=Path, required=True)
    parser.add_argument("--reviews", type=Path, required=True)
    options = parser.parse_args()
    print(json.dumps(verify(options.root, options.scenarios, options.reviews), ensure_ascii=False, indent=2))
