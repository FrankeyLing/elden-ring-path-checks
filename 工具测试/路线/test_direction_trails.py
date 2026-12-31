import unittest
from copy import deepcopy
from unittest.mock import patch

from scripts.snapshot_reader import content_digest
from scripts.waypoints import bind_trails, register_approaches


class DirectionTrails(unittest.TestCase):
    def setUp(self):
        self.trail = dict(routeId="walk-low", part=1, point=1, anchor="bend", landmark="石桥", source="stamp")
        self.proof = dict(routeId="walk-low", digest="stamp", canDepart=True,
                          parts=[dict(anchors=["top", "drop"], reverse=True),
                                 dict(anchors=["land", "bend", "end"], reverse=True)],
                          links=[dict(forward=True, reverse=False)])

    def bind(self, side, origin, restrictions=None):
        trails = {side: self.trail}
        book = {"waypoints": {"directions": [["a", "b", "cross", [], trails]]},
                "restrictions": restrictions or {}}
        graces = {k: [k, None, None, ["M00", 1, 2]] for k in ("a", "b")}
        bind_trails(book, {"walk-low": origin}, {"walk-low": self.proof}, graces)
        return trails[side]

    def test_pickup_join_stays_on_one_reversible_floor(self):
        self.trail.update(join=True, part=0, anchor="drop")
        with self.assertRaisesRegex(ValueError, "Invalid pickup join"):
            self.bind("before", "a")
        self.proof.update(parts=self.proof["parts"][:1], links=[])
        self.assertIs(self.bind("before", "a")["join"], True)
        with self.assertRaisesRegex(ValueError, "Invalid pickup join"):
            self.bind("before", "a", {"oneWay": ["walk-low"]})
        self.proof["parts"][0]["reverse"] = False
        with self.assertRaisesRegex(ValueError, "Invalid pickup join"):
            self.bind("before", "a")
        self.proof["parts"][0]["reverse"] = True
        self.trail["throughText"] = "Continue north."
        with self.assertRaisesRegex(ValueError, "Invalid pickup join"):
            self.bind("before", "a")
        del self.trail["throughText"]
        for value in [1, False, "yes", None]:
            self.trail["join"] = value
            with self.assertRaisesRegex(ValueError, "Invalid pickup join"):
                self.bind("before", "a")

    def test_signed_descent_binds_only_before_the_first_jump(self):
        floor = dict(floor="street", anchors=["start", "fork", "other"], reverse=True)
        head = dict(routeId="walk-head", part=0, point=1, anchor="fork", source="first", landmark="矮墙")
        trail = dict(self.trail, join=True, anchor="rim", prefix=head)
        proofs = {
            "walk-head": dict(routeId="walk-head", digest="first", canDepart=True, parts=[floor], links=[]),
            "walk-low": dict(self.proof, canDepart=False,
                             parts=[dict(floor, anchors=["start", "fork", "jump"]),
                                    dict(floor, anchors=["rim", "rim"])],
                             links=[dict(kind="stone_steps", forward=True, reverse=False, rise=-5, meters=0)]),
        }

        def run(source=proofs, side="before", rules=None):
            stops = {side: deepcopy(trail)}
            book = dict(waypoints=dict(directions=[["a", "b", "cross", [], stops]]), restrictions=rules or {})
            origin = "a" if side == "before" else "b"
            bind_trails(book, dict.fromkeys(source, origin), source, dict.fromkeys(("a", "b"), [0, 0, 0, ["M00"]]))
            return stops[side]

        with self.assertRaises(ValueError):
            run()
        with patch("scripts.waypoints._DESCENTS", {"walk-low": "signed"}):
            self.assertNotIn("source", run()["prefix"])
            with self.assertRaises(ValueError):
                run(side="after")
            for key in proofs:
                with self.assertRaises(ValueError):
                    run(rules={"gates": {key: ["seal"]}})
            for change in [
                    lambda p: p.update(canDepart=True),
                    lambda p: p["parts"][0].update(anchors=["other", "fork", "jump"]),
                    lambda p: p["parts"][1].update(floor="underground"),
                    lambda p: p["links"][0].update(reverse=True),
                    lambda p: p["links"][0].update(forward=False),
                    lambda p: p["links"][0].update(rise=1),
                    lambda p: p["links"][0].update(kind="native_transfer")]:
                candidate = deepcopy(proofs)
                change(candidate["walk-low"])
                with self.assertRaises(ValueError):
                    run(source=candidate)

    def test_mine_join_retains_the_entire_approved_prefix(self):
        head = dict(routeId="walk-head", part=0, point=1, anchor="drop", source="first", landmark="上层")
        full = dict(self.trail, join=True, prefix=head)
        original = dict(routeId="walk-head", digest="first", canDepart=True,
                        parts=[dict(floor="mine", anchors=["top", "drop"], reverse=True)], links=[])
        shaft = dict(kind="paired_lift", forward=True, reverse=True, rise=-10, meters=0)
        proofs = {"walk-low": dict(self.proof, parts=[deepcopy(original["parts"][0]),
                                                     dict(self.proof["parts"][1], floor="mine")], links=[shaft]),
                  "walk-head": original}

        def run(stop=full, source=proofs, side="after", rules=None):
            trails = {side: deepcopy(stop)}
            book = dict(waypoints=dict(directions=[["a", "b", "cross", [], trails]]), restrictions=rules or {})
            origin = "b" if side == "after" else "a"
            bind_trails(book, dict.fromkeys(source, origin), source, dict.fromkeys(("a", "b"), [0, 0, 0, ["M00"]]))
            return trails[side]

        result = run()
        self.assertNotIn("source", result)
        self.assertNotIn("source", result["prefix"])
        for stop in [self.trail | {"join": True}, full | {"join": False}, full | {"throughText": "turn"},
                     full | {"prefix": None}, full | {"prefix": head | {"source": "other"}}]:
            with self.assertRaises(ValueError):
                run(stop)
        with self.assertRaises(ValueError):
            run(side="before")
        for key in proofs:
            for restriction in ("oneWay", "gates", "thresholds", "terrain", "returns", "returnVia"):
                with self.assertRaises(ValueError):
                    run(rules={restriction: {key: ["seal"]}})
        for change in [
                lambda p: p["walk-head"].update(canDepart=False),
                lambda p: p["walk-head"]["parts"][0].update(anchors=["other", "drop"]),
                lambda p: p["walk-low"]["parts"][1].update(floor="outside"),
                lambda p: p["walk-low"]["parts"][1].update(reverse=False),
                lambda p: p["walk-low"]["links"][0].update(kind="native_transfer"),
                lambda p: p["walk-low"]["links"][0].update(forward=False),
                lambda p: p["walk-low"]["links"][0].update(reverse=False),
                lambda p: p["walk-low"]["links"][0].update(rise=1),
                lambda p: p["walk-low"]["links"][0].update(meters=10),
                lambda p: p["walk-low"]["links"][0].update(offsetY=1)]:
            candidate = deepcopy(proofs)
            change(candidate)
            with self.assertRaises(ValueError):
                run(source=candidate)

    def test_arena_trails_require_the_same_victory_in_both_directions(self):
        stairs, arena = "grace_enir_ilim_divine_gate_front_staircase", "grace_enir_ilim_gate_of_divinity"
        battle, route = "flag:20010800", "walk-dee24d2f0a8b3e"
        requires = ["已击败「约定之王」拉塔恩，战场入口的雾墙已消失。"]
        trail = dict(self.trail, routeId=route, part=0, anchor="a1", join=True)
        proof = dict(self.proof, routeId=route, links=[], parts=[dict(
            anchors=[f"a{i}" for i in range(6)], reverse=True)])
        steps = [[battle, n, n+d] for i in range(5) for n, d in ((i, 1), (i+1, -1))]
        rules = dict(gates={route: [battle]}, thresholds={route: steps})
        graces = {k: [k, None, None, ["M10", 1, 2]] for k in (stairs, arena)}

        def check(side, conditions, restrictions):
            a, b = (stairs, arena) if side == "after" else (arena, stairs)
            row = [a, b, "从神之门穿过战场。", conditions, {side: trail.copy()}]
            book = dict(waypoints=dict(directions=[row]), restrictions=restrictions)
            bind_trails(book, {route: arena}, {route: proof}, graces)
            self.assertNotIn("source", row[-1][side])

        for side in ("before", "after"):
            check(side, requires, rules)
            for conditions, invalid in [
                    ([], rules), (["允许入场"], rules),
                    (requires, dict(rules, gates={route: ["other"]})),
                    (requires, dict(rules, thresholds={route: steps[:-1]})),
                    (requires, dict(rules, terrain={route: "crater"}))]:
                with self.assertRaisesRegex(ValueError, "Restricted trail"):
                    check(side, conditions, invalid)

    def test_through_text_follows_the_verified_spur(self):
        self.trail["throughText"] = "Continue north."
        self.assertEqual(self.bind("before", "a")["throughText"], "Continue north.")
        for value in (True, None, " ", "x" * 2049, "bad\nstep"):
            self.trail["throughText"] = value
            with self.assertRaisesRegex(ValueError, "Invalid through directions"):
                self.bind("before", "a")

    def test_turn_before_drop(self):
        self.assertNotIn("source", self.bind("before", "a"))
        with self.assertRaisesRegex(ValueError, "One-way transfer"):
            self.bind("after", "b")
        self.trail.update(part=0, anchor="drop")
        self.assertEqual(self.bind("after", "b")["anchor"], "drop")
        self.proof["parts"][0]["reverse"] = False
        with self.assertRaisesRegex(ValueError, "One-way trail"):
            self.bind("after", "b")

    def test_source_and_direction(self):
        with self.assertRaisesRegex(ValueError, "Restricted trail"):
            self.bind("before", "a", {"gates": {"walk-low": ["flag:1"]}})
        with self.assertRaisesRegex(ValueError, "Unverified trail"):
            self.bind("before", "b")
        for field, invalid in [("source", "another"), ("point", True), ("anchor", "land"), ("part", -1)]:
            saved = self.trail[field]
            self.trail[field] = invalid
            with self.assertRaisesRegex(ValueError, "Unverified trail"):
                self.bind("before", "a")
            self.trail[field] = saved

    def test_continuous_outdoor_approach(self):
        key, start, end = "walk-stairs", "m60_39_51_00", "m60_40_51_00"
        points = [[10239, 4, 13125], [10240, 4, 13125], [10242, 4, 13125]]
        part = dict(points=points, trace=points, joins=[0],
                    faces=[["n60_39_51_00_395100.hkx", 2], ["n60_40_51_00_405100.hkx", 3]])
        receipt = dict(map=start, endMap=end, count=2, joins=1, end=points[-1], gaps=[])
        trace = dict(id=key, origin="a", version="v", guide=dict(length=3), parts=[part], receipt=receipt)
        proof = dict(routeId=key, canDepart=True, links=[],
                     parts=[dict(floor="m60", anchors=["a" * 24, None, "b" * 24], reverse=True)])
        sources = {tile + ".json.gz": "measured" for tile in (start, end)}
        record = dict(trace=trace, sources=sources, proof=proof)
        directions = [["a", "b", "road", [], {"before": dict(routeId=key)}]]
        book = dict(routes={}, snapshotId="v", waypoints=dict(directions=directions))
        graces = {"a": ["a", "", "", ["M00", 3071, 3515]]}
        registries = {"grace-walks": book, "player-guide": {"graces": graces}}

        def register(candidate, frames=None):
            candidate["proof"]["digest"] = content_digest(candidate["trace"])
            return register_approaches([candidate], registries, {}, frames or {})

        self.assertEqual(register(record), {key: trace})

        # Replacing a crossing must preserve the preview from the other bank.
        # 去程改成连续轨迹后，返程仍可预览通往对岸下方的实线。
        preview = deepcopy(record)
        stop = dict(routeId=key, point=2, part=0, landmark="岸边", anchor="b" * 24, source=proof["digest"])
        preview["preview"] = dict(to="b", trail=stop)
        with self.assertRaisesRegex(ValueError, "Preview cannot supply"):
            register(preview)
        book["waypoints"] = dict(directions=[], edges=[("a", "b")])
        book["routes"]["drop"] = ["b", "a", 3, 0]
        book["pairs"] = {"b": {"a": "drop"}}
        self.assertEqual(register(preview), {key: trace})
        for field, wrong in (("anchor", "c" * 24), ("point", 1), ("source", "stale")):
            changed = deepcopy(preview)
            changed["preview"]["trail"][field] = wrong
            with self.assertRaisesRegex(ValueError, "Unverified trail"):
                register(changed)
        book["pairs"]["a"] = {"b": "climb"}
        with self.assertRaisesRegex(ValueError, "Invalid gap preview"):
            register(preview)
        book["waypoints"] = dict(directions=directions)
        book["routes"].clear()
        book.pop("pairs")
        with self.assertRaisesRegex(ValueError, "Incompatible outdoor tiles"):
            register(record, {end: dict(layer="M00", point=[-7169, 16640])})
        for wrong in ("m60_41_51_00", "m60_40_50_00", "m61_44_51_00", "m11_00_00_00", "m60_40_51_01"):
            other = deepcopy(record)
            other["trace"]["receipt"]["endMap"] = wrong
            other["sources"][wrong + ".json.gz"] = other["sources"].pop(end + ".json.gz")
            with self.assertRaisesRegex(ValueError, "Incompatible outdoor tiles"):
                register(other)
        for field, value in (("joins", []), ("joins", [True]), ("joins", [1]), ("faces", part["faces"][::-1]),
                             ("trace", points[:-1]), ("trace", [points[0], [10240, 14, 13125], points[-1]])):
            other = deepcopy(record)
            other["trace"]["parts"][0][field] = value
            with self.subTest(field=field), self.assertRaises(ValueError):
                register(other)
        for section, field, value in (("receipt", "crossMap", True), ("receipt", "gaps", [{}]),
                                      ("proof", "canDepart", False), ("proof", "links", [{}])):
            other = deepcopy(record)
            (other["proof"] if section == "proof" else other["trace"]["receipt"])[field] = value
            with self.subTest(field=field), self.assertRaises(ValueError):
                register(other)

        # The path crosses three seams, even though its endpoints are on adjacent tiles.
        # 起终点所在的地块相邻，但实际路线连续跨过三处接缝。
        chain = deepcopy(record)
        extra = ["m60_39_50_00", "m60_40_50_00"]
        chain["sources"].update({tile + ".json.gz": "measured" for tile in extra})
        chain["trace"]["receipt"].update(count=4, joins=3)
        route = chain["trace"]["parts"][0]
        route["faces"][1:1] = [["n60_39_50_00_395000.hkx", 1], ["n60_40_50_00_405000.hkx", 2]]
        route["trace"] = [points[0], [10239, 4, 13056], [10240, 4, 13055], [10242, 4, 13056], points[-1]]
        route["points"] = route["trace"]
        chain["trace"]["guide"]["length"] = 142
        route["joins"] = [0, 1, 2]
        chain["proof"]["parts"][0]["anchors"] = ["a" * 24, None, None, None, "b" * 24]
        self.assertEqual(register(chain), {key: chain["trace"]})
        for bad in ([1, 0, 2], [0, 0, 2], [0, 1, 4]):
            other = deepcopy(chain)
            other["trace"]["parts"][0]["joins"] = bad
            with self.assertRaisesRegex(ValueError, "Incomplete outdoor seam"):
                register(other)
        other = deepcopy(chain)
        other["trace"]["receipt"]["endMap"] = start
        with self.assertRaisesRegex(ValueError, "Incompatible outdoor tiles"):
            register(other)
        other = deepcopy(chain)
        del other["sources"][extra[0] + ".json.gz"]
        with self.assertRaisesRegex(ValueError, "Incompatible outdoor tiles"):
            register(other)
        with self.assertRaisesRegex(ValueError, "Incompatible outdoor tiles"):
            register(chain, {extra[1]: dict(layer="M00", point=[-7169, 16640])})

    def test_waygate_stops_at_interaction(self):
        key = "walk-gate"
        end = [3, 0, 0]
        trace = dict(id=key, origin="a", version="v", guide=dict(length=3),
                     parts=[dict(points=[[0, 0, 0], end])],
                     receipt=dict(map="hall", endMap="hall", end=end, gaps=[]))
        proof = dict(routeId=key, digest=content_digest(trace), parts=[dict(anchors=["a", "pad"])])
        entry = dict(start="a", condition="接通升降机",
                     trail=dict(routeId=key, part=0, point=1, anchor="pad", landmark="传送门", source=proof["digest"]),
                     stance=dict(actor=17, foot=end, button=9140),
                     gate=dict(kind="waygate", scope="mapOnly", direction="sourceToTarget",
                               source=dict(actor=17, grace="a", map="hall"), target=dict(actor=21, grace="b"),
                               proof=dict(map="hall", args=[0, 90005605, 17, 3874, 21])))
        record = dict(trace=trace, sources={"hall": "measured"}, proof=proof, entrance=entry)
        book = dict(routes={}, snapshotId="v", waypoints=dict(directions=[]))
        graces = {"a": ["a", "", "", ["M00", 4, 5]], "b": ["b", "", "", ["M00", 8, 9]]}
        registries = {"grace-walks": book, "player-guide": {"graces": graces}}
        frames = {"hall": dict(layer="M00", point=[4, 5])}
        self.assertEqual(register_approaches([record], registries, {}, frames), {key: trace})
        self.assertEqual(book["routes"], {})
        for name, field, value in (("stance", "foot", [2, 0, 0]), ("stance", "button", 0),
                                   ("trail", "anchor", "elsewhere"), ("trail", "join", True),
                                   ("gate", "direction", "targetToSource"), ("gate", "target", dict(actor=42, grace="b"))):
            changed = deepcopy(record)
            changed["entrance"][name][field] = value
            with self.subTest(field=field), self.assertRaises(ValueError):
                register_approaches([changed], registries, {}, frames)
        book["waypoints"]["directions"].append(["a", "b", "walk", [], {"before": entry["trail"]}])
        with self.assertRaisesRegex(ValueError, "Waygate cannot supply"):
            register_approaches([record], registries, {}, frames)

    def test_standalone_approach(self):
        key = "walk-low"
        trace = dict(id=key, origin="a", version="v", guide=dict(length=3),
                     parts=[dict(points=[[0, 0, 0], [3, 0, 0]])],
                     receipt=dict(map="hall", endMap="hall", end=[3, 0, 0], gaps=[]))
        record = dict(trace=trace, sources={"hall": "measured"}, proof=dict(routeId=key, digest=content_digest(trace)))
        directions = [["a", "b", "cross", [], {"before": self.trail}]]
        book = dict(routes={}, snapshotId="v", waypoints=dict(directions=directions))
        frames = {"hall": dict(layer="M00", point=[4, 5])}
        registries = {"grace-walks": book, "player-guide": {"graces": {"a": ["a", "", "", ["M00", 4, 5]]}}}
        proofs = {}
        self.assertEqual(register_approaches([record], registries, proofs, frames), {key: trace})
        self.assertEqual(book["routes"], {})
        self.assertEqual(proofs[key], record["proof"])
        with self.assertRaisesRegex(ValueError, "Invalid or unused"):
            register_approaches([record], registries, proofs, frames)
        frames["hall"]["point"][0] += 1
        with self.assertRaisesRegex(ValueError, "Incorrect landing"):
            register_approaches([record], registries, {}, frames)
        directions.clear()
        with self.assertRaisesRegex(ValueError, "Invalid or unused"):
            register_approaches([record], registries, {}, frames)
