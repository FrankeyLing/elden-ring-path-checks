"""Send historical graph queries to the installed player planner.
将历史路网请求交给已安装的玩家规划器。
"""

import json
import os
from pathlib import Path
import subprocess

from condition_contract import SATISFIED


ENTRY = """
import {readFileSync} from 'node:fs';
import {replay} from '@elden-ring-path/program/history';
console.log(JSON.stringify(replay(JSON.parse(readFileSync(0, 'utf8')))));
"""


def program_package() -> Path:
    directory = Path(os.environ["PROGRAM_HOME"]).resolve(strict=True)
    package = directory / "node_modules/@elden-ring-path/program"
    if package.resolve(strict=True) != package:
        raise ValueError("PROGRAM_HOME must contain an installed copy of the program")
    spec = json.loads((package / "package.json").read_bytes())
    if spec["name"] != "@elden-ring-path/program" or "./history" not in spec["exports"]:
        raise ValueError("The installed player program has no history entry")
    return package


def replay(nodes, edges, queries):
    package = program_package()
    body = {"nodes": list(nodes), "edges": list(edges), "queries": queries}
    run = subprocess.run(
        ["node", "--input-type=module", "--eval", ENTRY],
        input=json.dumps(body, separators=(",", ":"), allow_nan=False),
        cwd=package.parents[2], env={k: v for k, v in os.environ.items() if k not in {"NODE_OPTIONS", "NODE_PATH"}},
        timeout=45, capture_output=True, encoding="utf-8",
    )
    if run.returncode:
        raise RuntimeError(run.stderr[:2000] or f"Node exited with {run.returncode}")
    rows = json.loads(run.stdout)
    if not isinstance(rows, list) or len(rows) != len(queries):
        raise ValueError("History result count differs from input")
    return rows


def query(graph, origin, target, conditions=(), *, groups=(), world=None, **options):
    # Evaluate legacy facts only. The player owns traversal, ranking and failure explanations.
    # 这里只判定旧版事实，通行、排序和未抵达原因均由玩家程序计算。
    world = world or {}
    active = frozenset(conditions)
    required = {name for edge in graph.edges for name in edge.get("requires", [])}
    if "travel" in options:
        required.add(options["travel"]["rule"])
    satisfied = []
    for name in sorted(required):
        result = graph.condition_state(
            name, active_condition_ids=active, facts=world.get("facts", {}),
            phases=world.get("phases", {}), exclusive_groups=groups,
        )
        if result["state"] == SATISFIED:
            satisfied.append(name)
    return {"origin": origin, "target": target, "conditions": satisfied, **options}


def route(graph, origin, target, conditions=(), **options):
    request = query(graph, origin, target, conditions, **options)
    return replay(graph.nodes.values(), graph.edges, [request])[0]
