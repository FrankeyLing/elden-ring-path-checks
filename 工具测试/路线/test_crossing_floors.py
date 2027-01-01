import unittest

from scripts.connection_proofs import check_connection, walk_relief
from scripts.snapshot_reader import content_digest
from scripts.waypoints import direction_endpoint, register_crossings, terminal_grace


INTERIOR = "m11_01_00_00"
OUTDOORS = "m60_01_02_00"


def crossing():
    parts = [
        {"faces": [["n11_01_00_00_001001.hkx", 0]], "points": [[0, 4, 0], [1, 4, 0]]},
        {"faces": [["l60_01_02_00_010203.hkx", 1]], "points": [[1, 0, 0], [2, 0, 0]]},
    ]
    gap = {"reason": "event_lift", "end": [1, 4, 0], "start": [1, 0, 0]}
    receipt = {"map": INTERIOR, "endMap": OUTDOORS, "partMaps": [INTERIOR, OUTDOORS], "gaps": [gap]}
    guide = {"labels": ["start", "lift", "end"], "length": 2, "relief": 4,
             "steps": [[0, 0, "start"], [0, 1, "衔接"], [1, 1, "end"]]}
    return {"id": "grace-stairs", "origin": "tower", "parts": parts, "version": "test",
            "receipt": receipt, "guide": guide}


def publish(trace, notices=None, *, existing=None, **extras):
    book = {"snapshotId": "test", "routes": {}, "pairs": {}, "notices": {} if notices is None else notices}
    if existing is not None:
        book = existing
    graces = {"tower": [None] * 3 + [["M00", 0, 0]], "field": [None] * 3 + [["M00", 2, 0]]}
    frames = {tile: {"layer": "M00", "point": [0, 0]} for tile in (INTERIOR, OUTDOORS)}
    proofs = {}
    register_crossings([{"trace": trace, "sources": ["survey"], "destination": "field", **extras}],
                       {"grace-walks": book, "player-guide": {"graces": graces}}, proofs, frames)
    return proofs[trace["id"]]


class CrossingFloors(unittest.TestCase):
    def test_parallel_walk_keeps_the_original_direction_and_notice(self):
        book = {"snapshotId": "test", "routes": {"first": ["tower", "field", 40, 5]},
                "pairs": {"tower": {"field": "first"}}, "notices": {"first": "Gate"}}
        for extra in ({}, {"alternativeOf": "other"}, {"alternativeOf": None}):
            with self.assertRaisesRegex(ValueError, "duplicate crossing"):
                publish(crossing(), existing=book, **extra)
        with self.assertRaisesRegex(ValueError, "duplicate crossing"):
            publish(crossing(), alternativeOf="first")
        publish(crossing(), existing=book, alternativeOf="first", notice="Lift")
        self.assertEqual(book["alternatives"], {"grace-stairs": "first"})
        self.assertEqual(book["pairs"], {"tower": {"field": "first"}})
        self.assertEqual(book["routes"]["first"], ["tower", "field", 40, 5])
        self.assertEqual(book["notices"], {"first": "Gate", "grace-stairs": "Lift"})

    def test_crossing_rejects_a_range_limited_to_one_floor(self):
        trace = crossing()
        for wrong in (0, 3, 5, True, 4.0):
            trace["guide"]["relief"] = wrong
            with self.subTest(relief=wrong), self.assertRaisesRegex(ValueError, "Crossing relief"):
                publish(trace)

    def test_second_lift_preserves_the_first_change_of_origin(self):
        parts = [{"points": [[0, y, 0] for y in heights]} for heights in
                 ((15, 10), (130, 140, 120), (93, 87))]
        # After subtracting the accumulated offsets the spans are 10–15, 20–40 and 7–13.
        # 扣除累计原点差后，三段的高度范围分别为 10 至 15、20 至 40 和 7 至 13 米。
        self.assertEqual(walk_relief(parts, [{"offsetY": 100}, {"offsetY": -20}]), 33)
        with self.assertRaises(ValueError):
            walk_relief(parts, [{"offsetY": 100}])

    def test_lift_direction_accounts_for_the_map_offset(self):
        for kind in ("royalLift", "towerLift"):
            trace = crossing()
            gap = trace["receipt"]["gaps"][0]
            gap["frameOffset"] = [0, -100, 0]
            gap["mechanism"] = {"kind": kind, "ascend": True}
            with self.assertRaisesRegex(ValueError, "Crossing relief"):
                publish(trace)
            trace["guide"]["relief"] = 96
            self.assertEqual(publish(trace)["links"][0]["rise"], 96)
            for wrong in (False, None, 1, "true"):
                gap["mechanism"]["ascend"] = wrong
                with self.assertRaisesRegex(ValueError, "wrong lift direction"):
                    publish(trace)
            gap["mechanism"]["ascend"] = False
            gap["frameOffset"][1] = -4
            with self.assertRaisesRegex(ValueError, "wrong lift direction"):
                publish(trace)

    def test_stationary_landing_keeps_both_anchors_without_adding_a_meter(self):
        trace = crossing()
        trace["parts"][0]["points"][1] = [0, 4, 0]
        trace["receipt"]["gaps"][0]["end"] = [0, 4, 0]
        with self.assertRaisesRegex(ValueError, "Crossing distance"):
            publish(trace)
        trace["guide"]["length"] = 1
        self.assertEqual(publish(trace)["parts"][0]["anchors"], [None, None])

    def test_local_lift_requires_both_fixed_floors_and_the_direction_of_travel(self):
        trace = crossing()
        gap = trace["receipt"]["gaps"][0]
        lift = {"kind": "lift", "ascend": False, "floorFrom": [1, 4, 0], "floorTo": [1, 0, 0]}
        gap["mechanism"] = lift
        self.assertEqual(publish(trace)["links"][0]["rise"], -4)
        for field, value in (("floorFrom", [1, 4, 1]), ("floorTo", [1, 1, 0]), ("ascend", True)):
            gap["mechanism"] = lift | {field: value}
            with self.subTest(field=field), self.assertRaisesRegex(ValueError, "walk endpoints|lift direction"):
                publish(trace)

    def test_cross_map_lift_uses_the_mechanism_frame_at_either_end(self):
        trace = crossing()
        gap = trace["receipt"]["gaps"][0]
        gap.update(fromMap=INTERIOR, toMap=OUTDOORS, frameOffset=[10, 100, -5])
        trace["guide"]["relief"] = 104
        for tile, start, end in ((OUTDOORS, [11, 104, -5], [1, 0, 0]),
                                 (INTERIOR, [1, 4, 0], [-9, -100, 5])):
            with self.subTest(tile=tile):
                gap["mechanism"] = {"kind": "lift", "map": tile, "ascend": False,
                                    "floorFrom": start, "floorTo": end}
                self.assertEqual(publish(trace)["links"][0]["rise"], -104)
                gap["mechanism"]["floorTo"] = start
                with self.assertRaisesRegex(ValueError, "walk endpoints"):
                    publish(trace)

    def test_jump_must_land_on_the_next_walk_after_its_last_leg(self):
        trace = crossing()
        gap = trace["receipt"]["gaps"][0]
        # A jump can include a ledge before the final landing on the next map.
        # 跨图跳跃可以先借中间的台阶落脚，再跳到下一段步道。
        gap.update(reason="stone_steps", frameOffset=[4, 0, 0])
        jumps = {"kind": "leap", "departure": [1, 4, 0], "legs": [{"point": [0, 2, 0]}, {"point": [-3, 0, 0]}]}
        gap["stones"] = jumps
        link, = publish(trace)["links"]
        self.assertFalse(link["reverse"])
        self.assertEqual(link["meters"], 0)
        for change in ({"departure": [1, 3, 0]}, {"legs": []}, {"legs": [{"point": [1, 0, 0]}]}):
            gap["stones"] = jumps | change
            with self.subTest(change=change), self.assertRaisesRegex(ValueError, "walk endpoints|jump landing"):
                publish(trace)

    def test_notice_stays_with_the_reviewed_direction(self):
        notices = {}
        trace = crossing()
        publish(trace, notices, notice="Enter alone.")
        self.assertEqual(notices, {"grace-stairs": "Enter alone."})
        with self.assertRaisesRegex(ValueError, "crossing notice"):
            publish(crossing(), notices, notice="Exit alone.")
        for invalid in (None, "", " ", " enter", ["enter"]):
            with self.subTest(invalid=invalid), self.assertRaisesRegex(ValueError, "crossing notice"):
                publish(crossing(), notice=invalid)

    def test_outdoor_stairs_preserve_the_collision_tile(self):
        trace = crossing()
        proof = publish(trace)
        self.assertEqual(proof["parts"][1], {"floor": OUTDOORS, "reverse": False, "anchors": [None, None]})
        check_connection(proof, content_digest(trace), trace)
        proof["parts"][1]["floor"] = "m60_01_03_00"
        with self.assertRaisesRegex(ValueError, "wrong object floor"):
            check_connection(proof, content_digest(trace), trace)

    def test_directions_cannot_introduce_a_pin_or_bypass_its_conditions(self):
        graces = {"wall": ["Wall", "", "", None]}
        place = {"point": ["M00", 1, 2], "epoch": "royal_capital_pre_maliketh"}

        def allowed(measured, requirements, **changes):
            return direction_endpoint("wall", graces, {"wall": place | changes}, measured, requirements)

        self.assertTrue(allowed({"wall"}, ["Royal capital"]))
        self.assertFalse(allowed(set(), ["Royal capital"]))
        self.assertFalse(allowed({"wall"}, []))
        self.assertFalse(allowed({"wall"}, ["Royal capital"], epoch="ashen_capital_post_maliketh"))
        self.assertFalse(allowed({"wall"}, ["Royal capital"], requiresFlag=42))

    def test_isolated_terminal_matches_an_unconditional_grace_on_the_same_tile(self):
        place = {"point": ["M00", 3458.64, 8210.14], "epoch": None, "entity": 1041321950, "requiresFlag": None}
        end = {"position": [10626.64, .72, 8429.86], "map": "m60_41_32_00", "entity": 1041321950}
        row = {"from": "church", "to": "shack", "trails": {"before": {}}, "terminal": end}
        self.assertEqual(terminal_grace(row, {"shack": place}), "shack")
        back = {**row, "from": "shack", "to": "church", "trails": {"after": {}}}
        self.assertEqual(terminal_grace(back, {"shack": place}), "shack")
        for change in ({"requiresFlag": 1}, {"epoch": "royal_capital_pre_maliketh"}, {"entity": 1041321951},
                       {"point": ["M10", 3458.64, 8210.14]}, {"point": ["M00", 3459, 8210.14]}):
            with self.subTest(change=change), self.assertRaises(ValueError):
                terminal_grace(row, {"shack": place | change})
        for change in ({"trails": {}}, {"terminal": end | {"map": "m60_41_33_00"}}):
            with self.subTest(change=change), self.assertRaises(ValueError):
                terminal_grace(row | change, {"shack": place})

    def test_post_battle_terminal_requires_the_matching_event_and_warning(self):
        place = {"point": ["M00", 6443.603, 3173.897], "epoch": None, "entity": 1053521950, "requiresFlag": 1252520800}
        event = [0, 9005810, 1252520800, 1053520000, 1053520950, 1053521950, 1084227584]
        end = {"position": [13611.603, 1878.65, 13466.103], "map": "m60_53_52_00",
               "entity": place["entity"], "activation": event}
        row = {"from": "chain", "to": "arena", "trails": {"before": {}}, "terminal": end,
               "requires": ["已击败火焰巨人，战场入口的雾墙已解除。"]}
        back = row | {"from": "arena", "to": "chain", "trails": {"after": {}}}

        def verify(direction, target=place):
            return terminal_grace(direction, {"arena": target}, graces={"arena": ["火焰巨人"]})

        for direction in (row, back):
            self.assertEqual(verify(direction), "arena")
            for i, value in enumerate(event):
                changed = event[:i] + [value + 1] + event[i + 1:]
                with self.subTest(index=i), self.assertRaises(ValueError):
                    verify(direction | {"terminal": end | {"activation": changed}})
            for warning in ([], ["已击败首领。"], ["已击败葛瑞克，战场入口的雾墙已解除。"]):
                with self.subTest(warning=warning), self.assertRaises(ValueError):
                    verify(direction | {"requires": warning})
            for flag in (1252520801, None):
                with self.subTest(flag=flag), self.assertRaises(ValueError):
                    verify(direction, place | {"requiresFlag": flag})
            with self.assertRaises(ValueError):
                verify(direction | {"terminal": {key: v for key, v in end.items() if key != "activation"}})
            with self.assertRaises(ValueError):
                terminal_grace(direction, {"arena": place})

    def test_reject_mismatched_or_incomplete_tiles(self):
        for tiles in (None, [INTERIOR], [INTERIOR, "m60_01_03_00"]):
            trace = crossing()
            trace["receipt"]["partMaps"] = tiles
            with self.subTest(tiles=tiles), self.assertRaisesRegex(ValueError, "crossing tile"):
                publish(trace)
        trace = crossing()
        trace["parts"][1]["faces"][0][0] = "h60_01_03_00_010303.hkx"
        with self.assertRaisesRegex(ValueError, "another tile"):
            publish(trace)

    def test_meshes_share_world_space_but_props_have_no_turn(self):
        trace = crossing()
        trace["parts"][1]["faces"][0][0] = "n60_01_02_00_010200.hkx"
        self.assertEqual(publish(trace)["parts"][1]["floor"], "m60")
        trace["parts"][1]["faces"][0][0] = "aeg000_100_h.hkx"
        proof = publish(trace)
        self.assertEqual(proof["parts"][1]["floor"], OUTDOORS)
        proof["parts"][1]["reverse"] = True
        with self.assertRaisesRegex(ValueError, "unexpected object floor"):
            check_connection(proof, content_digest(trace), trace)

class SignedPickupOutlets(unittest.TestCase):
    def test_bind_existing_crossing_without_changing_direction_or_gates(self):
        from unittest.mock import patch
        from scripts.waypoints import _bind_outlet, _PICKUP_OUTLETS

        key = "grace-crossing"
        record = {"trace": {"id": key}, "destination": "below", "requires": ["flag:1"],
                  "outlet": [{"part": 1, "anchors": ["a" * 24, None]}, {"part": 2, "anchors": [None, "b" * 24]}]}
        approval = content_digest([record[k] for k in ("trace", "destination", "outlet", "requires")])
        proof = {"routeId": key, "canDepart": False,
                 "parts": [{"anchors": [None, None], "reverse": False} for _ in range(3)]}
        with patch.dict(_PICKUP_OUTLETS, {key: approval}):
            _bind_outlet(record, proof)
            self.assertFalse(proof["canDepart"])
            self.assertFalse(any(p["reverse"] for p in proof["parts"]))
            self.assertEqual([p["anchors"] for p in proof["parts"]],
                             [[None, None], ["a" * 24, None], [None, "b" * 24]])
            for change in ({"requires": []}, {"outlet": record["outlet"][:1]},
                           {"destination": "above"}, {"trace": {"id": "other"}}):
                with self.assertRaisesRegex(ValueError, "Unverified pickup outlet"):
                    _bind_outlet(record | change, proof)

    def test_shared_return_stops_at_the_last_irreversible_step(self):
        from scripts.walk_restrictions import _return_via

        def path(*spans):
            return {"canDepart": True, "links": [{"reverse": False}] * (len(spans) - 1),
                    "parts": [{"anchors": line, "floor": "slope", "reverse": True} for line in spans]}

        proofs = {"helper": path(["start", "up"], ["low", "fork", "exit", "end"]),
                  "pickup": path(["start", "up"], ["low", "fork", "reward"]),
                  "earlier": path(["start", "up"], ["second", "reward2"]),
                  "chain": path(["start", "top"], ["reward", "reward3"])}
        sites = [{"access": {"origin": "village", "routeId": k, "level": "walk"},
                  "position": {"layer": "M00"}} for k in proofs]
        outlets = {"village": {("slope", "exit"): {"downhill"}}}
        conditions = {"gates": {}, "terrain": {}, "thresholds": {}}

        def index():
            return _return_via({"sources": [{"sites": sites}]}, proofs, set(proofs), conditions, outlets=outlets)

        expected = {"helper": ["downhill"]}
        self.assertEqual(index(), expected | {"pickup": ["helper"]})
        for group in conditions.values():
            for key in ("helper", "pickup", "downhill"):
                group[key] = ["restricted"]
                self.assertEqual(index(), expected)
                del group[key]
        proofs["pickup"]["parts"][1]["floor"] = "cave"
        self.assertEqual(index(), expected)
        proofs["pickup"]["parts"][1]["floor"] = "slope"
        proofs["helper"]["parts"][1]["anchors"] = ["exit", "end"]
        self.assertEqual(index(), expected)
