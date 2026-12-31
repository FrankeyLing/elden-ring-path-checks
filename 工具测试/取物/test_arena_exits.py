"""Keep victory checks on the exact arena crossing.
核对战斗条件是否只绑定到实际穿门的一步。
"""
from copy import deepcopy
from types import SimpleNamespace
import unittest

from evidence.arenas import COMMON, exit_record
from scripts.surveyed_pickups import _rebuild
from scripts.walk_restrictions import _collect_conditions


class ArenaExitTests(unittest.TestCase):
    def setUp(self):
        a, b = [0, 0, -1], [0, 0, 1]
        self.gap = {
            "reason": "encounter_gate", "end": a, "start": b, "detail": "战场出口", "cue": "封印解除后再走",
            "mechanism": {
                "map": "court", "kind": "gate", "commonDigest": COMMON, "floorFrom": a, "floorTo": b,
                "gate": {"entity": 21, "point": [0, 0, 0], "yaw": 0},
                "localPoints": deepcopy([a, b]),
                "control": {"call": 9005811, "args": [44, 21, 4, 0], "event": 60, "index": 3},
                "activation": {"call": 9005800, "args": [44, 20], "event": 60, "index": 0},
            },
        }
        self.proof = {"canDepart": True, "parts": [{"reverse": True}, {"reverse": True}],
                      "links": [{"kind": "encounter_gate", "reverse": False}]}
        self.route = {
            "id": "walk-example", "receipt": {"map": "court", "gaps": [self.gap]},
            "guide": {"steps": [[0, 1, 0, "出口", "战场出口", "封印解除后再走", "返回", "衔接"]], "length": 2},
            "parts": [{"points": [[0, 0, -2], a], "faces": [["hall", 1]]},
                      {"points": [b, [0, 0, 2]], "faces": [["hall", 2]]}],
        }
        self.row = {"arenaExit": exit_record(self.gap), "guide": deepcopy(self.route["guide"])}

    def test_crossing_is_the_only_threshold(self):
        self.assertIs(_rebuild(self.route, self.row, self.proof), self.proof)
        review = SimpleNamespace(pickups={"walk-example": self.row}, seals={}, encounters={},
                                 impact={}, impact_prefix="crater")
        out = {"gates": {}}
        _collect_conditions(self.route, out, review)
        self.assertEqual(out["gates"]["walk-example"], ["flag:44"])
        self.assertEqual(out["thresholds"]["walk-example"], [["flag:44", 1, 2], ["flag:44", 2, 1]])

    def test_same_side_rejected_even_when_floor_points_match(self):
        m = self.gap["mechanism"]
        m["localPoints"][1][2] = -2
        m["floorTo"][2] = -2
        with self.assertRaisesRegex(ValueError, "same side"):
            exit_record(self.gap)

    def test_unrelated_victory_cannot_clear_this_gate(self):
        self.gap["mechanism"]["activation"]["args"][0] += 1
        with self.assertRaisesRegex(ValueError, "encounter"):
            exit_record(self.gap)

    def test_claimed_reverse_is_rejected(self):
        self.proof["links"][0]["reverse"] = True
        with self.assertRaisesRegex(ValueError, "Changed arena"):
            _rebuild(self.route, self.row, self.proof)
