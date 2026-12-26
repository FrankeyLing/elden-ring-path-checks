"""Run regression requests on one immutable snapshot. 依据同一份不可变快照复测行程。"""

import json
from pathlib import Path

from scripts.snapshot_reader import active_artifact_path_from_manifest, load_active_artifact_manifest
from routing.graph import RouteGraph
from routing.runtime import RuntimeContext
from routing.service import plan


def parse_records(lines):
    header = None
    records = []
    bad_lines = []
    for index, line in enumerate(lines):
        if not line.strip():
            continue
        try:
            payload = json.loads(line)
            if not isinstance(payload, dict):
                raise ValueError("expected an object")
            if "schema" in payload:
                if header or payload["schema"] != "elden-ring-package@1":
                    raise ValueError("unexpected package header")
                package = payload.get("package")
                if not isinstance(package, dict) or not package.get("id"):
                    raise ValueError("missing package identifier")
                header = payload
                continue
            if payload.get("type") not in ("node", "edge", "condition"):
                raise ValueError("invalid record type")
            record = payload.get("record")
            if not isinstance(record, dict) or not isinstance(record.get("id"), str) or not record["id"]:
                raise ValueError("missing record identifier")
        except ValueError as exc:
            bad_lines.append({"line": index + 1, "error": str(exc)})
            continue
        records.append(payload)
    return header, records, bad_lines


def verify_packages(graph, packages):
    """Verify all reachable nodes, edge ownership and referenced conditions.
    核对通行节点、路线归属和所需条件的完整性。
    """
    endpoints = {e[k] for e in graph["edges"] for k in ("from", "to")}
    source = {
        "node": {r["id"]: r for r in graph["nodes"] if r.get("region") is not None or r["id"] in endpoints},
        "edge": {e["id"]: e for e in graph["edges"]},
        "condition": {c["id"]: c for c in graph["conditions"]},
    }
    owners = {"node": {}, "edge": {}}
    for package, entries in packages.items():
        for row in entries:
            kind, record = row["type"], row["record"]
            key = record["id"]
            if source[kind].get(key) != record:
                raise ValueError(f"{package}: inconsistent {kind} {key}")
            if kind == "condition":
                continue
            if key in owners[kind]:
                raise ValueError(f"{package}: duplicate {kind} {key}")
            owners[kind][key] = package
    for kind, entries in owners.items():
        if source[kind].keys() != entries.keys():
            raise ValueError(f"Incomplete {kind} coverage")
    for key, edge in source["edge"].items():
        package = owners["edge"][key]
        for node in (edge["from"], edge["to"]):
            owner = owners["node"].get(node)
            if owner is None or package not in (owner, "bridge"):
                raise ValueError(f"{package}: invalid endpoint {node}")
        for condition in edge.get("requires", []):
            if condition != "map_fast_travel_available" and condition not in source["condition"]:
                raise ValueError(f"{package}: missing condition {condition}")
    return owners["edge"]


class RouteFixture:
    def artifact(self, relative):
        return active_artifact_path_from_manifest(self.root, self.manifest, relative)

    def __init__(self, root: Path):
        self.root = root.resolve()
        # Resolve graph, packages and rules against the same verified generation.
        # 路网、数据包和规则均从同一个已校验的版本读取。
        manifest = load_active_artifact_manifest(self.root)
        if not manifest:
            raise FileNotFoundError(f"No active snapshot in {self.root}. Set INSTALLED to the verified input directory.")

        self.manifest = manifest
        graph = json.loads(self.artifact("data/v1/graph-v1.json").read_bytes())
        profiles = json.loads(self.artifact("data/v1/route-profiles.json").read_bytes())
        self.groups = profiles["exclusiveConditionGroups"]
        self.context = RuntimeContext(
            graph=RouteGraph.from_mapping(graph),
            scenario=graph,
            conditions=graph["conditions"],
            snapshot_id=manifest["snapshotId"],
            rules_version=manifest["rulesVersion"],
            activation_sequence=manifest["activationSequence"],
        )
        self.version = {
            "expectedSnapshotId": manifest["snapshotId"],
            "expectedRulesVersion": manifest["rulesVersion"],
            "expectedActivationSequence": manifest["activationSequence"],
        }
        packages = json.loads(self.artifact("data/v1/packages/manifest.json").read_bytes())["packages"]
        if len({p["id"] for p in packages}) != 13 or len(packages) != 13:
            raise ValueError("Expected thirteen distinct packages")
        self.packages = {}
        for entry in packages:
            with self.artifact(entry["path"]).open(encoding="utf8") as stream:
                header, records, errors = parse_records(stream)
            if errors or not header or header["package"]["id"] != entry["id"]:
                raise ValueError((entry["id"], errors[:3]))
            self.packages[entry["id"]] = records
        self.owners = verify_packages(graph, self.packages)

    def request(self, start, target, conditions):
        request = {
            "schema": "formal-route-request@1",
            "requestId": "regression:published-route",
            **self.version,
            "originNodeId": start,
            "target": {"kind": "node", "nodeId": target},
            "worldState": {"facts": {}, "phases": {}, "knownEntityIds": [], "legacyBaseConditionIds": conditions},
            "travel": {"profileId": "physical_no_fast_travel", "activatedGraceIds": [], "simulateAllGraces": False},
            "preferenceId": "balanced",
        }
        return plan(request, self.context, exclusive_groups=self.groups)
