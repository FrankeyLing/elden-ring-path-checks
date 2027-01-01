from copy import deepcopy
import unittest

from scripts.connection_proofs import check_connection, transfer
from scripts.pickup_branches import bind_passages, index_outlets, platform_approach, rebuild_branch
from scripts.player_projection import player_trace
from scripts.snapshot_reader import content_digest
from scripts.surveyed_pickups import apply_pickup, bind_descents, project_departure, project_stops, register_pickups


KEY = "walk-fern"


def example():
    lines = [[[0, 0, 0], [1, 0, 0]], [[1.05, 0, 0], [3, 0, 0]]]
    pieces = [{"faces": [["m60_00_00_00", 1]], "points": line, "trace": deepcopy(line)} for line in lines]
    gap = {"reason": "map_edge", "end": lines[0][-1], "start": lines[1][0], "boundary": "cliff"}
    route = {"id": KEY, "origin": "pasture", "parts": pieces, "receipt": {"gaps": [gap]}}
    stamp = content_digest(route)
    proof = {"routeId": KEY, "digest": stamp, "canDepart": True,
             "parts": [{"floor": "m60", "anchors": [None, None], "reverse": True} for _ in pieces],
             "links": [transfer(gap, gap["end"], gap["start"], reversible_seam=True)]}
    row = {"sites": {"fern": "field", "flower": "meadow"}, "original": stamp, "origin": "pasture",
           "guide": {"steps": [[0, "衔接"]], "labels": ["cross"], "length": 3}}
    return route, {KEY: proof}, row


def departure(landing=(.20, 0, 0), end=3):
    tile, face = "m31_15_00_00", ["n31_15_00_00_000100.hkx", 157]
    points = [[0, 0, 0], [1, 0, 0], [end, 0, 0]]
    grace = [.10, 0, 0]
    ground = {"points": points, "trace": deepcopy(points), "faces": [face, [face[0], 158]]}
    route = {"id": KEY, "origin": "pasture", "parts": [ground],
             "receipt": {"map": tile, "start": grace, "end": points[-1]},
             "guide": {"length": 3, "steps": [[0, 0], [0, 2]], "labels": ["start", "end"]}}
    track = [[-2, 0, 0], list(landing)]
    arrival = {"destination": "pasture", "trace": {
        "receipt": {"endMap": tile, "end": deepcopy(grace)},
        "parts": [{"points": track, "trace": deepcopy(track), "faces": [deepcopy(face)]}]}}
    proof = {"routeId": KEY, "digest": content_digest(route), "canDepart": True, "links": [],
             "parts": [{"floor": tile, "anchors": [None, "a" * 24, None], "reverse": True}]}
    return route, arrival, proof


class SurveyedPickups(unittest.TestCase):
    def test_crypt_exit_requires_the_whole_survey_before_separating_the_lift(self):
        owner = "walk-2699b031999088"
        approach = {"platformSequence": "unreviewed"}
        self.assertIs(platform_approach(owner, approach), approach)
        for key in (owner, "walk-1c5386b659dd99", "walk-100756fe659b39"):
            with self.subTest(key=key), self.assertRaises(ValueError):
                platform_approach(key, dict(approach, outlet={"via": {owner: [key]}}))

    def test_mine_exit_rejects_an_unmeasured_shortcut(self):
        owner, neighbor = "walk-1c5386b659dd99", "walk-075f26e65d3a51"
        mine = "grace_altus_plateau_main_old_altus_tunnel"
        sites = [{"access": {"level": "walk", "origin": mine, "routeId": key}} for key in (owner, neighbor)]
        catalog = {"sources": [{"sites": sites}]}
        rules = {"oneWay": [owner, neighbor], "returnVia": {}}
        forged = {owner: {"outlet": {"via": {neighbor: [owner]}}}}
        with self.assertRaises(ValueError):
            index_outlets(forged, catalog, rules)
        self.assertEqual(rules["returnVia"], {})

    def test_departure_only_moves_the_displayed_first_point(self):
        # The ordinary projection shares the source point list until a point needs to move.
        # 玩家投影会复用原始点列，原地改写首点会破坏归档轨迹。
        for landing in ([.30, 0, 0], [.20, .10, 0]):
            with self.subTest(landing=landing):
                route, arrival, proof = departure(landing)
                before = deepcopy((route, arrival, proof))
                projected = player_trace(route)
                expected = deepcopy(projected)
                expected["parts"][0]["points"][0] = landing
                project_departure(projected, route, arrival, proof)
                self.assertEqual(projected, expected)
                self.assertEqual((route, arrival, proof), before)
                check_connection(proof, content_digest(route), route)

    def test_departure_rejects_an_unverified_shift(self):
        def reject(route, arrival, proof):
            proof["digest"] = content_digest(route)
            projected = player_trace(route)
            before = deepcopy((projected, route, arrival, proof))
            with self.assertRaises(ValueError):
                project_departure(projected, route, arrival, proof)
            self.assertEqual((projected, route, arrival, proof), before)

        for landing in ((0, 0, 0), (.31, 0, 0), (.20, .11, 0)):
            with self.subTest(landing=landing):
                reject(*departure(landing))
        # Moving the start by 20 cm would change the rounded distance from 3 m to 2 m.
        # 首点前移 20 厘米后路长会从 2.6 米变为 2.4 米，取整后少 1 米。
        reject(*departure(end=2.6))
        for path, value in [
            (("arrival", "destination"), "orchard"),
            (("arrival", "trace", "receipt", "endMap"), "m31_16_00_00"),
            (("arrival", "trace", "receipt", "end"), [.11, 0, 0]),
            (("arrival", "trace", "parts", -1, "faces", -1, 1), 158),
            (("arrival", "trace", "parts", -1, "trace", -1), [.21, 0, 0]),
            (("route", "parts", 0, "trace", 0), [.01, 0, 0]),
            (("route", "parts", 0, "trace", 1), [1, 0, .1]),
            (("proof", "parts", 0, "anchors", 0), "b" * 24),
        ]:
            with self.subTest(path=path):
                route, arrival, proof = departure()
                target = {"route": route, "arrival": arrival, "proof": proof}
                for name in path[:-1]:
                    target = target[name]
                target[path[-1]] = value
                reject(route, arrival, proof)

    def test_shared_stop(self):
        _, _, row = example()
        access = {"routeId": KEY, "origin": "pasture", "level": "recorded"}
        catalog = {"sources": [{"sourceId": source, "sites": [{"siteId": site, "access": access.copy()}]}
                               for site, source in row["sites"].items()]}
        register_pickups({KEY: row}, catalog, {"guides": {}})
        for source in catalog["sources"]:
            self.assertEqual(source["sites"][0]["access"], {**access, "level": "walk", "meters": 3})

    def test_corridor_preserves_reward_and_reverse(self):
        start, mid, end = [0, 0, 0], [1, 0, 1], [2, 0, 0]
        floor = "n60_00_00_00"
        old = {"points": [start, end], "faces": [[floor, 3], [floor, 4]], "joins": []}
        trigger = {"kind": "ambushArea", "actor": 17}
        route = {"id": KEY, "origin": "pasture", "parts": [old], "trace": [start, [1, 0, 0], end],
                 "receipt": {"count": 2, "trigger": trigger}, "guide": {"length": 2}, "retrace": {"length": 2}}
        stamp = content_digest(route)
        proofs = {KEY: {"routeId": KEY, "digest": stamp, "canDepart": True, "links": [],
                        "parts": [{"floor": "m60", "anchors": [None, None], "reverse": True}]}}
        guide = {"steps": [[0, 0], [0, 2]], "labels": ["start", "end"], "length": 3}
        back = dict(guide, labels=["end", "start"])
        trace = [start, mid, [1.5, 0, .5], end]
        part = dict(old, points=[start, mid, end], faces=[[floor, 3], [floor, 7], [floor, 4]])
        anchors = [None, "a" * 24, None]
        receipt = dict(route["receipt"], count=3, reverse=2, joins=0, locks=[], walls=[])
        corridor = {"part": part, "trace": trace, "retrace": back, "anchors": anchors, "locks": [], "walls": [],
                    "verified": content_digest([part, trace, receipt, guide, back, anchors])}
        row = {"origin": "pasture", "priorMeters": 2, "original": stamp, "corridor": corridor, "guide": guide}
        for patch in ({"landing": {}}, {"priorMeters": 3},
                      {"corridor": dict(corridor, anchors=["b" * 24, None, None])},
                      {"corridor": dict(corridor, trace=[start, end, mid, [2, 0, 1]])},
                      {"corridor": dict(corridor, retrace=dict(back, length=2))},
                      {"corridor": dict(corridor, walls=[{"pin": 0}])}):
            with self.subTest(patch=patch), self.assertRaises(ValueError):
                apply_pickup(deepcopy(route), stamp, deepcopy(proofs), dict(row, **patch))
        apply_pickup(route, stamp, proofs, row)
        self.assertEqual(route["parts"], [part])
        self.assertEqual(route["receipt"], receipt)
        self.assertEqual(route["retrace"], back)
        self.assertTrue(proofs[KEY]["canDepart"])
        self.assertTrue(proofs[KEY]["parts"][0]["reverse"])
        self.assertEqual(proofs[KEY]["parts"][0]["anchors"], anchors)
        check_connection(proofs[KEY], content_digest(route), route)

    def test_corridor_preserves_bookmarks(self):
        access = {"routeId": KEY, "origin": "pasture", "level": "walk", "meters": 2}
        catalog = {"sources": [{"sourceId": "field", "sites": [{"siteId": "fern", "access": access}]}]}
        entry = {"origin": "pasture", "sourceId": "field", "siteId": "fern", "routeId": KEY}
        featured = {"guides": {"first": entry}}
        row = {"sites": {"fern": "field"}, "origin": "pasture", "priorMeters": 2, "guide": {"length": 3},
               "corridor": {"bookmarks": content_digest(featured["guides"])}}
        with self.assertRaisesRegex(ValueError, "binding"):
            register_pickups({KEY: row}, catalog, {"guides": {}})
        with self.assertRaisesRegex(ValueError, "distance"):
            register_pickups({KEY: dict(row, priorMeters=4)}, catalog, featured)
        register_pickups({KEY: row}, catalog, featured)
        self.assertEqual((access["level"], access["meters"]), ("walk", 3))

    def test_incomplete_or_featured_binding(self):
        row = example()[2]
        access = {"routeId": KEY, "origin": "pasture", "level": "recorded"}
        catalog = {"sources": [{"sourceId": "field", "sites": [{"siteId": "fern", "access": access}]}]}
        with self.assertRaisesRegex(ValueError, "binding"):
            register_pickups({KEY: row}, catalog, {"guides": {}})
        del row["sites"]["flower"]
        with self.assertRaisesRegex(ValueError, "binding"):
            register_pickups({KEY: row}, catalog, {"guides": {"flower": {"routeId": KEY}}})
        self.assertEqual(access["level"], "recorded")

    def test_registered_stops_keep_their_level(self):
        row = {"sites": {"fern": "field"}, "origin": "pasture", "meters": 2, "stops": {"1": None}}
        access = {"routeId": KEY, "origin": "pasture", "level": "recorded", "meters": 3}
        catalog = {"sources": [{"sourceId": "field", "sites": [{"siteId": "fern", "access": access}]}]}
        with self.assertRaisesRegex(ValueError, "Conflicting"):
            register_pickups({KEY: row}, catalog, {"guides": {}}, stationary={KEY: row})
        register_pickups({}, catalog, {"guides": {}}, stationary={KEY: row})
        self.assertEqual((access["level"], access["meters"]), ("recorded", 2))
        with self.assertRaisesRegex(ValueError, "distance"):
            register_pickups({}, catalog, {"guides": {}}, stationary={KEY: row})

    def test_only_a_coincident_landing_can_change(self):
        steps = [[0, 0, 0, "Wait", "Face south", "Drop", "Return"], [0, 1, 0, "Drop"]]
        route = {"id": KEY, "origin": "pasture", "parts": [
            {"points": [[0, 0, 0], [0, 0, 0]]}, {"points": [[0, 0, 0], [0, 0, .2]]},
            {"points": [[0, 0, 0], [0, 0, 1.5]]}], "guide": {"length": 3, "steps": steps}}
        cue = ["Stand", "Turn", "Look", "Resume"]
        row = {"sites": {"fern": "field"}, "origin": "pasture", "original": "old",
               "meters": 2, "stops": {"0": cue}}
        for change in ({"stops": {"1": cue}}, {"meters": 3}, {"original": "stale"},
                       {"stops": {"0": cue[:3]}}, {"landing": {}}):
            with self.subTest(change=change), self.assertRaises(ValueError):
                project_stops(route, "old", row | change)
        malformed = deepcopy(route)
        malformed["guide"]["steps"][1][1] = 0
        with self.assertRaisesRegex(ValueError, "anchors"):
            project_stops(malformed, "old", row)
        project_stops(route, "old", row)
        self.assertEqual(route["guide"], {"length": 2, "steps": [[0, 0, 0, *cue], steps[1]]})
        self.assertEqual(steps[0][3], "Wait")

    def test_ground_seam(self):
        route, proofs, row = example()
        apply_pickup(route, row["original"], proofs, row)
        check_connection(proofs[KEY], content_digest(route), route)
        self.assertTrue(proofs[KEY]["links"][0]["reverse"])

    def test_surveyed_seam_keeps_approaches_and_signed_anchors(self):
        route, proofs, row = example()
        route["guide"] = dict(row["guide"], relief=0)
        row["guide"] = deepcopy(route["guide"])
        route["sources"] = {}
        gap, = route["receipt"]["gaps"]
        gap["boundary"] = {}
        proof = proofs[KEY]
        faces = []
        signed = []
        # The two tiles have distinct faces. Each anchor must use its original tile digest.
        # 两块地形各有自己的支撑面。每个站位必须沿用本块地形的原始摘要。
        for i, side in enumerate(("left", "right")):
            tile = f"60_00_0{i}_00"
            file = f"n{tile}.hkx"
            stamp = content_digest(file)
            route["sources"]["m" + tile + ".json.gz"] = stamp
            edge = 1.02 if not i else 1.03
            lo, hi = (0, edge) if not i else (edge, 3)
            faces.append([[lo, 0, -1], [hi, 0, -1], [hi, 0, 1], [lo, 0, 1]])
            gap["boundary"][side] = {"file": file, "face": i, "digest": stamp,
                                     "interval": [[edge, 0, -1], [edge, 0, 1]]}
            part = route["parts"][i]
            part["faces"] = [[file, i]]
            support = [[stamp, file, i]]
            signed.append(support)
            anchor = content_digest([part["points"][i-1], support])[:24]
            proof["parts"][i]["anchors"][i-1] = anchor
        row["original"] = proof["digest"] = content_digest(route)
        parts, evidence = deepcopy((route["parts"], proof["parts"]))
        a, b = [1.01, 0., 0.], [1.04, 0., 0.]
        for i, point in enumerate((a, b)):
            parts[i]["points"][i-1] = parts[i]["trace"][i-1] = point
            evidence[i]["anchors"][i-1] = content_digest([point, signed[i]])[:24]
        revised = dict(gap, end=a, start=b, distance=.03, height=0., horizontal=.03)
        link = transfer(revised, a, b, reversible_seam=True)
        survey = {"fraction": .5, "inset": .5, "faces": faces,
                  "verified": content_digest([parts, revised, evidence, link])}
        row["alignedSeam"] = survey

        for patch in ({"fraction": 1}, {"inset": .25}, {"faces": faces[::-1]}, {"verified": "wrong"}):
            with self.subTest(patch=patch), self.assertRaises(ValueError):
                apply_pickup(deepcopy(route), row["original"], deepcopy(proofs),
                             dict(row, alignedSeam={**survey, **patch}))
        changed = deepcopy(proofs)
        changed[KEY]["parts"][0]["anchors"][-1] = "c" * 24
        with self.assertRaisesRegex(ValueError, "anchor"):
            apply_pickup(deepcopy(route), row["original"], changed, row)
        apply_pickup(route, row["original"], proofs, row)
        self.assertEqual(route["parts"], parts)
        self.assertEqual(proofs[KEY]["parts"], evidence)
        self.assertEqual(proofs[KEY]["links"], [link])

    def test_landing_must_use_the_same_directed_edge(self):
        route, proofs, row = example()
        gap, = route["receipt"]["gaps"]
        gap["boundary"] = {"record": {"row": 4}, "left": {"edge": 5}, "right": {"edge": 6}}
        row["original"] = proofs[KEY]["digest"] = content_digest(route)
        fresh = deepcopy(gap)
        fresh["boundary"]["left"]["interval"] = [1, 2]
        lines = [p["points"] for p in route["parts"]]
        row["landing"] = {"points": lines, "gaps": [fresh], "proof": proofs[KEY]}
        apply_pickup(deepcopy(route), row["original"], deepcopy(proofs), row)
        for path, value in [
            (("boundary", "record", "row"), 3),
            (("boundary", "left", "edge"), 6),
            (("boundary", "right", "edge"), 7),
            (("end",), fresh["start"]),
            (("start",), fresh["end"]),
        ]:
            changed = deepcopy(row)
            target = changed["landing"]["gaps"][0]
            for name in path[:-1]:
                target = target[name]
            target[path[-1]] = value
            with self.subTest(path=path), self.assertRaisesRegex(ValueError, "boundary"):
                apply_pickup(deepcopy(route), row["original"], deepcopy(proofs), changed)

    def test_reject_changed_evidence(self):
        route, proofs, row = example()
        with self.assertRaisesRegex(ValueError, "wrong walk"):
            apply_pickup(route, "changed", proofs, row)
        with self.assertRaisesRegex(ValueError, "source changed"):
            apply_pickup(route, row["original"], proofs, {**row, "original": "stale"})
        row["guide"]["steps"] = []
        with self.assertRaisesRegex(ValueError, "guidance"):
            apply_pickup(route, row["original"], proofs, row)

    def test_moved_pickup(self):
        route, proofs, row = example()
        lines = deepcopy([piece["points"] for piece in route["parts"]])
        lines[-1][-1][0] += 1
        row["landing"] = {"points": lines, "gaps": route["receipt"]["gaps"]}
        with self.assertRaisesRegex(ValueError, "endpoints"):
            apply_pickup(route, row["original"], proofs, row)

    def test_registered_ladder_preserves_original_route(self):
        route, proofs, row = example()
        for field in ("trace", "points"):
            route["parts"][1][field] = [[1, 5, 0], [3, 5, 0]]
        a, b = [1, 0, 0], [1, 5, 0]
        event = {"scene": "m60", "registration": [8, 0, 2, 3], "entity": 12, "up": True}
        gap = {"reason": "ladder", "end": a, "start": b,
               "ladder": dict(event, model="steps", part="m60_39_54_00-steps_01")}
        route["receipt"]["gaps"] = [gap]
        route["guide"] = deepcopy(row["guide"])
        row.update(ladderEvents=[event], original=content_digest(route))
        proofs[KEY].update(digest=row["original"], links=[transfer(gap, a, b)])
        for wrong in ([], [dict(event, up=False)], [dict(event, entity=13)], [event, event]):
            with self.subTest(wrong=wrong), self.assertRaisesRegex(ValueError, "survey"):
                apply_pickup(route, row["original"], proofs, dict(row, ladderEvents=wrong))
        original = deepcopy(proofs)
        apply_pickup(route, row["original"], proofs, row)
        self.assertEqual(proofs, original)
        self.assertEqual(content_digest(route), row["original"])

    def test_ladder_keeps_the_ground_and_ambush(self):
        route, proofs, row = example()
        upper, lower = route["parts"]
        upper["joins"] = []
        lower["joins"] = [1]
        lower["faces"].append(["m60_00_00_00", 2])
        lower["trace"].insert(1, [2, 0, 0])
        upper["points"][-1] = upper["trace"][-1] = [1, 3, 0]
        a, b = upper["points"][-1], lower["points"][0]
        native = {"reason": "native_transfer", "end": a, "start": b,
                  "transition": {"map": "m60", "flags": [20, 52]}}
        route["receipt"].update(gaps=[native], count=3, trigger={"actor": 7, "wakeEdge": 1})
        row["original"] = content_digest(route)
        proofs[KEY].update(digest=row["original"], links=[transfer(native, a, b)])
        parts = deepcopy(route["parts"])
        foot = [1, 0, 0]
        parts[1]["faces"].insert(0, ["m60_00_00_00", 0])
        parts[1]["trace"].insert(0, foot)
        parts[1]["points"][0] = foot
        parts[1]["joins"] = [2]
        ladder = {"scene": "m60", "registration": [1, 2, 3, 4], "model": "steps",
                  "part": "steps_01", "entity": 8, "up": False}
        gap = {"reason": "ladder", "end": a, "start": foot, "ladder": ladder}
        receipt = dict(route["receipt"], gaps=[gap], count=4, trigger={"actor": 7, "wakeEdge": 2})
        proof = dict(proofs[KEY], links=[transfer(gap, a, foot)])
        row["ladder"] = {"retained": [1, 2], "receipt": receipt, "parts": parts, "proof": proof}
        row["guide"]["length"] = 5
        changes = [
            (["receipt", "trigger", "wakeEdge"], 1),
            (["receipt", "trigger", "actor"], 8),
            (["receipt", "gaps", 0, "ladder", "up"], True),
            (["receipt", "gaps", 0, "ladder", "scene"], "m61"),
            (["parts", 1, "faces", 1, 1], 23),
            (["retained", 0], 0),
            (["parts", 1, "points", 0], [2, 0, 0]),
            (["proof", "links", 0, "reverse"], True),
        ]
        for path, value in changes:
            changed = deepcopy(row)
            obj = changed["ladder"]
            for name in path[:-1]:
                obj = obj[name]
            obj[path[-1]] = value
            with self.subTest(path=path), self.assertRaises(ValueError):
                apply_pickup(deepcopy(route), row["original"], deepcopy(proofs), changed)
        apply_pickup(route, row["original"], proofs, row)
        self.assertEqual(route["receipt"]["trigger"], {"actor": 7, "wakeEdge": 2})
        self.assertFalse(proofs[KEY]["links"][0]["reverse"])

    def test_drop_can_only_narrow_permission(self):
        left, right = [1, 3, 0], [3, 0, 0]
        gap = {"reason": "native_transfer", "end": left, "start": right,
               "transition": {"flags": [20, 20], "depart": left, "arrival": right}}
        self.assertTrue(transfer(gap, left, right)["reverse"])
        link = transfer({**gap, "forwardOnly": True}, left, right)
        self.assertTrue(link["forward"])
        self.assertFalse(link["reverse"])
        gap["transition"]["flags"] = [20, 52]
        self.assertFalse(transfer({**gap, "forwardOnly": False}, left, right)["reverse"])
        with self.assertRaisesRegex(ValueError, "direction"):
            transfer({**gap, "forwardOnly": "no"}, left, right)

    def test_shared_descent_retains_the_pickup_and_forbids_return(self):
        route, proofs, row = example()
        high, next_high = [0, 3, 0], [2, 3, 0]
        low, turn, target = [3, 0, 0], [4, 0, 0], [5, 0, 0]
        old, tail = route["parts"]
        old.update(trace=[high, [1, 3, 0]], joins=[])
        old["points"] = old["trace"]
        common = ["n60_00_00_00", 3]
        tail.update(faces=[["n60_00_00_00", 2], common], trace=[[2, 0, 0], turn, target],
                    points=[[2, 0, 0], target], joins=[])
        upper = dict(old, trace=[high, next_high], points=[high, next_high])
        lower = dict(tail, trace=[low, turn, target], points=[low, turn, target])
        previous = {"reason": "native_transfer", "end": old["points"][-1], "start": tail["points"][0],
                    "transition": {"flags": [20, 20], "depart": old["points"][-1], "arrival": tail["points"][0]}}
        gap = dict(previous, end=next_high, start=low, forwardOnly=True,
                   transition={"flags": [20, 52], "depart": next_high, "arrival": low})
        route["receipt"].update(gaps=[previous], interaction={"target": target})
        row["original"] = proofs[KEY]["digest"] = content_digest(route)
        proofs[KEY]["links"] = [transfer(previous, previous["end"], previous["start"])]
        prefix = {"steps": [[0, 1, "衔接"]], "labels": ["ledge"]}
        row["guide"] = {"steps": [[1, 2, "arrive"]], "labels": ["fern"], "length": 4}
        fork = {"offset": 1, "face": common, "faces": tail["faces"][:1], "trace": [low, turn]}
        sources = {"ledge": {"origin": route["origin"], "forks": {"fern": fork}, "gap": gap,
                             "upper": upper, "guide": prefix, "anchors": [None, None],
                             "replaced": content_digest([old, previous])}}
        anchors = [None] * 3
        expected = dict(proofs[KEY]["parts"][1], anchors=anchors)
        guide = {"steps": prefix["steps"] + row["guide"]["steps"], "labels": ["ledge", "fern"], "length": 4}
        verified = content_digest([[upper, lower], gap, guide, [proofs[KEY]["parts"][0], expected],
                                   [transfer(gap, next_high, low)]])
        row["descent"] = {"reference": "ledge", "fork": "fern", "points": [0, 1, 2],
                          "anchors": anchors, "verified": verified}
        with self.assertRaises(ValueError):
            bind_descents({KEY: row}, {})
        with self.assertRaises(ValueError):
            bind_descents({}, sources)
        bound = bind_descents({KEY: row}, sources)[KEY]
        for path, change in [
            (("reference", "gap", "forwardOnly"), False),
            (("reference", "forks", "fern", "face"), ["n60_00_00_00", 9]),
            (("points",), [0, 2, 1]), (("anchors",), ["1" * 24] * 3),
        ]:
            bad = deepcopy(bound)
            at = bad["descent"]
            for field in path[:-1]:
                at = at[field]
            at[path[-1]] = change
            with self.subTest(path=path), self.assertRaises(ValueError):
                apply_pickup(deepcopy(route), row["original"], deepcopy(proofs), bad)
        apply_pickup(route, row["original"], proofs, bound)
        self.assertEqual(route["parts"], [upper, lower])
        self.assertEqual(route["receipt"]["interaction"]["target"], target)
        self.assertFalse(proofs[KEY]["links"][0]["reverse"])
        self.assertTrue(proofs[KEY]["links"][0]["forward"])
        self.assertEqual(route["guide"], guide)

    def test_chamber_exit_requires_victory_only_after_collecting(self):
        passage = "grace-a05bf539342577"
        flag = "flag:16000860"
        rows = {KEY: {"branch": {"passage": passage}}}
        rules = {"gates": {passage: [flag]}, "oneWay": [KEY], "returnVia": {KEY: [passage]}}
        index_outlets(rows, {}, rules)
        for field, change in [
            ("gates", {}), ("gates", {passage: ["flag:16000861"]}),
            ("gates", {passage: [flag], KEY: [flag]}), ("oneWay", []),
            ("returnVia", {KEY: ["grace-73ac17329dcb8c"]}),
            ("thresholds", {KEY: ["lock"]}), ("returns", {passage: [KEY]}),
        ]:
            with self.subTest(field=field, change=change), self.assertRaisesRegex(ValueError, "pickup passage exit"):
                index_outlets(rows, {}, {**rules, field: change})

    def test_viaduct_requires_the_full_signed_roster_and_its_original_scene(self):
        key = "walk-021c89c7dfb116"
        route = {"id": key, "origin": "grace_rauh_viaduct_minor_tower", "receipt": {}}
        row = {"branch": {"passage": "grace-6849066c297629"}, "origin": route["origin"]}
        ordinary = {KEY: {"branch": {"kind": "landing"}}}
        self.assertEqual(bind_passages(deepcopy(ordinary)), ordinary)
        for owner in (key, "walk-9aa645c83dfe65"):
            with self.subTest(owner=owner), self.assertRaises(ValueError):
                bind_passages({owner: deepcopy(row)})
        for fake in ([], [content_digest([key, row])]):
            with self.subTest(roster=fake), self.assertRaises(ValueError):
                rebuild_branch(route, dict(row, branchRoster=fake), {})

    def test_viaduct_drops_cannot_be_reversed_or_redirected(self):
        passage = "grace-6849066c297629"
        key = "walk-021c89c7dfb116"
        rows = {key: {"branch": {"passage": passage}}}
        rules = {"oneWay": [key], "returnVia": {key: [passage]}}
        index_outlets(rows, {}, rules)
        for field, change in [
            ("oneWay", []), ("returnVia", {key: ["grace-73ac17329dcb8c"]}),
            ("returnVia", {key: [passage, passage]}), ("returns", {key: [passage]}),
            ("thresholds", {passage: ["lock"]}), ("terrain", {key: ["mount"]}),
            ("gates", {key: ["flag:16000860"]}), ("gates", {passage: ["flag:16000860"]}),
        ]:
            with self.subTest(field=field, change=change), self.assertRaises(ValueError):
                index_outlets(rows, {}, {**rules, field: change})

    def test_bower_keeps_both_approaches_on_the_signed_stone_shelf(self):
        key = "walk-04d3f1c4ee15a6"
        passage = "grace-606ceafffe5b70"
        rows = {key: {"branch": {"passage": passage}}}
        rules = {"oneWay": [key], "returnVia": {key: [passage]}}
        index_outlets(rows, {}, rules)
        with self.assertRaises(ValueError):
            bind_passages(rows)
        for name in ("gates", "thresholds", "terrain", "returns"):
            for owner in (key, passage):
                with self.subTest(field=name, owner=owner), self.assertRaises(ValueError):
                    index_outlets(rows, {}, {**rules, name: {owner: ["flag:16000860"]}})
        for refs in ([], ["grace-033a2e38d80bc9"], [passage, passage]):
            with self.subTest(refs=refs), self.assertRaises(ValueError):
                index_outlets(rows, {}, {**rules, "returnVia": {key: refs}})

    def test_ensis_roof_is_an_exit_only_on_the_surveyed_route(self):
        route = "grace-52dde6705aef97"
        locked = "grace-f96d9b042136a3"
        keys = ("walk-8a66a3f85cc243", "walk-73275cb6dc9947")
        rows = {k: {"branch": {"passage": route}} for k in keys}
        rules = {"oneWay": list(keys), "returnVia": {k: [route] for k in keys},
                 "gates": {locked: ["flag:2047448500"]}}
        index_outlets(rows, {}, rules)
        with self.assertRaises(ValueError):
            bind_passages(rows)
        for key in keys:
            wrong = {**rules["returnVia"], key: [locked]}
            with self.subTest(key=key), self.assertRaises(ValueError):
                index_outlets(rows, {}, {**rules, "returnVia": wrong})
            with self.subTest(missing=key), self.assertRaises(ValueError):
                index_outlets(rows, {}, {**rules, "oneWay": [k for k in keys if k != key]})
        for owner in (*keys, route):
            with self.subTest(gate=owner), self.assertRaises(ValueError):
                index_outlets(rows, {}, {**rules, "gates": {owner: ["flag:2047448500"]}})
