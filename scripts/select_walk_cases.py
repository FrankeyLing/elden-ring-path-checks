"""Read historical test selectors without importing the old route generator.
只读提取旧测试中写明的路线和地点，不导入旧的路线生成器。
"""

import argparse
import ast
import csv
from hashlib import sha256
import io
import json
from pathlib import Path
import re

TEST = re.compile(r"scripts/test_walk_[a-z0-9_]+\.py")
WALK = re.compile(r"walk-[a-f0-9]{14}")


def literal(node, names):
    if isinstance(node, ast.Constant) and isinstance(node.value, str):
        return node.value
    if isinstance(node, ast.Name):
        return names.get(node.id)
    return None


def targets(tree):
    """Keep only explicit route, site and source triples.
    只采纳原文明确关联的路线、地点和来源。
    """
    names = {}
    for line in tree.body:
        if not isinstance(line, ast.Assign) or len(line.targets) != 1 or not isinstance(line.targets[0], ast.Name):
            continue
        name = line.targets[0].id
        names[name] = literal(line.value, names)
        if name != "SITES" or not isinstance(line.value, ast.Dict):
            continue
        for key, node in zip(line.value.keys, line.value.values, strict=True):
            route = literal(key, names)
            if not route or not WALK.fullmatch(route) or not isinstance(node, (ast.Tuple, ast.List)):
                continue
            if len(node.elts) < 2:
                continue
            site, source = (literal(x, names) for x in node.elts[:2])
            if site and source and site.startswith("site-") and source.startswith("src-"):
                yield route, site, source


def checked_tree(root, path, inventory):
    file = root / path
    data = file.read_bytes()
    if sha256(data).hexdigest() != inventory[path]["sha256"]:
        raise ValueError(f"Changed historical input: {path}")
    return ast.parse(data, filename=path)


def select(root, inventory):
    for path, meta in sorted(inventory.items()):
        if not TEST.fullmatch(path) or meta["owner"] != "tests":
            continue
        tree = checked_tree(root, path, inventory)
        imports = {a.name for node in ast.walk(tree) if isinstance(node, ast.Import) for a in node.names}
        imports.update(n.module for n in ast.walk(tree) if isinstance(n, ast.ImportFrom))
        sources = {path: tree}
        helper = path.replace("/test_", "/")
        if helper in inventory and Path(helper).stem in imports:
            sources[helper] = checked_tree(root, helper, inventory)
        routes = {node.value for module in sources.values() for node in ast.walk(module)
                  if isinstance(node, ast.Constant) and isinstance(node.value, str) and WALK.fullmatch(node.value)}
        pairs = {entry for module in sources.values() for entry in targets(module)}
        yield {"path": path, "inputs": {k: inventory[k]["sha256"] for k in sources},
               "routes": sorted(routes), "targets": sorted(pairs)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--inventory", type=Path, required=True)
    parser.add_argument("--source", type=Path, required=True)
    parser.add_argument("--sha256", required=True)
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    data = args.inventory.read_bytes()
    if sha256(data).hexdigest() != args.sha256:
        raise ValueError("Inventory digest mismatch")
    entries = list(csv.DictReader(io.StringIO(data.decode("utf-8-sig"))))
    inventory = {row["path"]: row for row in entries}
    cases = list(select(args.source, inventory))
    if not cases or len(inventory) != len(entries):
        raise ValueError("Missing walk tests or duplicate inventory rows")
    report = {"schema": "walk-selectors@1", "inventory": args.sha256, "cases": cases}
    raw = json.dumps(report, ensure_ascii=False, sort_keys=True).encode()
    with args.out.open("xb") as f:
        f.write(raw)
    print(sha256(raw).hexdigest())


if __name__ == "__main__":
    main()
