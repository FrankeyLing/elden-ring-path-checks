"""Exercise the installed maintenance commands against two isolated releases.
在隔离目录内用已安装的维护命令演练两代候选版本。
"""

import argparse
import json
from pathlib import Path
import subprocess
import sys

from data_maintenance.activation import AREA
from data_maintenance.release_records import GRAPH, POLICY, read, require, write
from scripts.snapshot_reader import load_active_artifact_manifest, sha256_file, within

CHECKER = Path(__file__).with_name("check_release_candidate.py").resolve()
INTERRUPT = CHECKER.with_name("interrupt_switch.py")


def invoke(*args, rejected=False, interrupt=None, usage_error=False):
    if interrupt:
        require(args[:2] == ("-m", "scripts.data_change"), "Expected a maintenance command")
        args = (INTERRUPT, interrupt, *args[2:])
    result = subprocess.run([sys.executable, "-I", "-B", "-X", "utf8", *args],
                            capture_output=True, encoding="utf-8", timeout=60)
    if interrupt:
        require(result.returncode == 73, result.stderr or "No interruption at the requested boundary")
        return None
    if usage_error:
        require(result.returncode == 2, result.stderr or "Expected argument validation failure")
        return result.stderr
    if rejected:
        require(result.returncode == 1, f"Unexpected exit code: {result.returncode}")
        return json.loads(result.stderr)
    if result.returncode:
        raise RuntimeError(result.stderr or result.stdout)
    return result.stdout.strip()


def variant_recipe(recipe, directory, marker):
    # Every graph must satisfy the same independent gameplay expectations.
    # 每份样例只换标记节点，并且必须满足同一套独立玩法预期。
    spec = read(recipe)
    directory.mkdir()
    for name in [POLICY, *spec["files"]]:
        source = within(recipe.parent, name)
        target = within(directory, name)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(source.read_bytes())
    graph_file = directory / GRAPH
    graph = read(graph_file)
    markers = [node for node in graph["nodes"] if node["id"] == "marker-1"]
    require(len(markers) == 1, "Expected the public ruins fixture")
    markers[0]["id"] = "marker-" + marker
    write(graph_file, graph)
    spec["files"][GRAPH] = sha256_file(graph_file)
    write(directory / "recipe.json", spec)
    return directory / "recipe.json"


def exercise(out, recipe, config):
    # Never run a destructive test against an existing installation.
    # 中断与撤回仅在本次新建的临时安装目录中执行。
    out.mkdir(parents=True, exist_ok=False)
    root = out / "install"
    root.mkdir()

    def command(action, *args, **kwargs):
        response = invoke("-m", "scripts.data_change", action, "--root", root, "--config", config, *args, **kwargs)
        return json.loads(response) if isinstance(response, str) else response

    def prepare(source, batch):
        candidate = root / invoke("-m", "scripts.stage_candidate", "--root", root, "--recipe", source)
        stage = root / batch
        plan, report = stage / "plan.json", stage / "acceptance.json"
        command("plan-install", "--candidate", candidate, "--batch-id", batch, "--out", plan)
        invoke(CHECKER, "--scope", "fixture", "--root", root, "--config", config,
               "--candidate", candidate, "--plan", plan, "--out", report)
        acceptance = read(report)
        require(acceptance["releaseAllowed"] is False and len(acceptance["checks"]) == 8,
                "Expected eight non-publishing checks")
        bad_report = stage / "failed-case.json"
        forged = read(report)
        forged["checks"][-1]["passed"] = False
        write(bad_report, forged)
        arguments = ("prepare", "--plan", plan, "--staging", stage, "--acceptance")
        refused = command(*arguments, bad_report, rejected=True)
        require(refused["error"] == "Failed or missing acceptance checks", "Unexpected rejection")
        require(not (stage / "prepared-receipt.json").exists(), "Failed case produced a receipt")
        prepared = command(*arguments, report)
        require(prepared["verificationOk"] and not prepared["affectedTheLiveVersion"], "Premature switch")
        require(prepared["candidateDigest"] == read(candidate)["candidateDigest"], "Prepared another candidate")
        return prepared, plan

    timeline = []

    def observed(step, accepted, sequence):
        active = load_active_artifact_manifest(root)
        require(active["candidateDigest"] == accepted["candidateDigest"]
                and active["acceptanceDigest"] == accepted["acceptanceDigest"]
                and active["activationSequence"] == sequence
                and active["releaseAllowed"] is False, f"Unexpected release after {step}")
        timeline.append({"step": step, "sequence": sequence, "candidate": active["candidateDigest"]})
        return active

    first, _ = prepare(recipe, "ruins-first")
    require(load_active_artifact_manifest(root) is None, "Initial plan changed the active pointer")
    initialize = ("initialize", "--prepared", first["prepared"])
    require(command(*initialize)["affectedTheLiveVersion"], "Initial installation did not switch")
    old = observed("initialize", first, 1)
    second, baseline = prepare(variant_recipe(recipe, out / "upgrade", "2"), "ruins-second")
    require(first["candidateDigest"] != second["candidateDigest"], "Identical test releases")
    upgrade = ("activate", "--prepared", second["prepared"], "--expected-active", baseline)
    command(*upgrade, interrupt="before")
    recovered = command("recover")
    require(recovered["outcome"] == "not_switched" and recovered["sequenceHighWater"] == 2,
            "An interrupted reservation must consume its sequence")
    observed("recover-before", first, 1)
    command(*upgrade)
    new = observed("upgrade", second, 3)
    for action, original in [(initialize, 1), (upgrade, 3)]:
        repeated = command(*action)
        require(repeated["idempotent"] and repeated["activationSequence"] == original
                and repeated["current"]["activationSequence"] == 3
                and not repeated["affectedTheLiveVersion"], "A historical retry switched releases")
    observed("retry-history", second, 3)

    def rollback(active, target):
        saved = root / f"baseline-{active['activationSequence']}.json"
        write(saved, active)
        return ("rollback", "--target-snapshot", target["snapshotId"], "--expected-active", saved)

    command(*rollback(new, old))
    previous = observed("rollback", first, 4)
    back = rollback(previous, new)
    command(*back, interrupt="after")
    recovered = command("recover")
    require(recovered["outcome"] == "confirmed" and recovered["sequenceHighWater"] == 5,
            "Recovery must finish the interrupted switch exactly once")
    active = observed("recover-after", second, 5)
    require(command(*back)["idempotent"], "Rollback retry created a fresh transaction")
    floor = read(config).get("revocationFloorPath", AREA / "revocation-floor.json")
    write(within(root, floor), {"schema": "revocation-floor@1", "revoked": [{"recordId": "marker-1"}]})
    refused = command(*rollback(active, old), rejected=True)
    require(refused["error"] == "Refusing to restore revoked objects: ['marker-1']", "Unexpected revocation error")
    observed("revoked", second, 5)
    require(command("recover")["sequenceHighWater"] == 5, "Rejected rollback reserved a sequence")
    return {"timeline": timeline, "accepted": [first["acceptanceDigest"], second["acceptanceDigest"]],
            "refused": refused["error"], "releaseAllowed": False}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for key in ("out", "recipe", "config"):
        parser.add_argument("--" + key, required=True, type=Path)
    args = parser.parse_args()
    result = exercise(args.out.resolve(), args.recipe.resolve(strict=True), args.config.resolve(strict=True))
    print(json.dumps(result, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
