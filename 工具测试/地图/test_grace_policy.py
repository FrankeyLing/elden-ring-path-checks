import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from scripts.grace_policy import bind_grace_policies, travel_policy
from scripts.snapshot_reader import content_digest
from scripts.waypoints import check_waypoint_conflicts, reviewed_waypoints


class GracePolicies(unittest.TestCase):
    def setUp(self):
        folder = TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        self.pointer = {"snapshotId": "sample", "rulesVersion": "rules",
                        "files": {"data/v1/graph-v1.json": {"sha256": "digest"}}}
        self.review = {"schema": "waypoint-review@2", "directions": [], "landmarks": {}, "traces": [],
                       "snapshotId": "sample", "rulesVersion": "rules",
                       "graph": "digest", "nodes": {"mouth": "洞口"}, "edges": ["approach", "enter"]}
        self.profiles = {
            "version": "trial", "profiles": [{"dynamicFastTravel": True, "requires": ["map_fast_travel_available"]}],
            "fastTravelRule": {"id": "map_fast_travel_available", "sourceEvidence": ["map"]},
        }
        evidence = {"verificationState": "online_cross_checked", "sourceEvidence": ["map", "guide"]}
        self.nodes = {key: {**evidence, "id": key, "kind": "grace", "layer": layer}
                      for key, layer in (("bank", "surface"), ("cave", "legacy"), ("well", "underground"))}
        self.nodes["mouth"] = {**evidence, "id": "mouth", "kind": "entrance",
                               "layer": "surface", "worldEpoch": "base_surface"}
        links = [("approach", "bank", "mouth"), ("enter", "mouth", "cave")]
        self.graph = {
            "nodes": list(self.nodes.values()), "sourceEvidence": [{"id": "map"}, {"id": "guide"}],
            "edges": [{**evidence, "id": key, "from": a, "to": b, "direction": "forward", "requires": [],
                       "tags": ["walk", "cross_checked"], "note": "private"} for key, a, b in links],
        }
        self.guide = {"graces": {key: [key, "", "", [layer, 2, 3]]
                                 for key, layer in (("bank", "M00"), ("cave", "M00"), ("well", "M01"))}}
        self.registries = {"player-guide": self.guide, "grace-walks": {},
                           "player-search": {"edges": [[a, b, []] for _, a, b in links], "labels": {"mouth": "洞口"}}}

    def write(self, key, obj):
        (self.root / key).write_text(json.dumps(obj), encoding="utf8")

    def test_one_graph_for_references_and_travel(self):
        self.write("waypoint-review.json", self.review)
        self.write("graph-v1.json", self.graph)
        self.write("route-profiles.json", self.profiles)
        with patch("scripts.waypoints.REVIEW_DIGEST", content_digest(self.review)), patch(
                "scripts.grace_policy.active_artifact_path_from_manifest",
                side_effect=lambda root, pointer, key: root / Path(key).name) as checked:
            bind_grace_policies(self.root, self.pointer, self.registries, self.root)
        self.assertEqual([call.args[2] for call in checked.call_args_list],
                         ["data/v1/graph-v1.json", "data/v1/route-profiles.json"])
        self.assertEqual(self.registries["grace-walks"]["waypoints"],
                         {"directions": [], "nodes": {"mouth": "洞口"}, "edges": [("bank", "mouth"), ("mouth", "cave")]})
        self.assertEqual(self.guide["travelPolicy"]["scope"], "mapped-graces")
        self.assertEqual(self.guide["travelPolicy"]["noDeparture"], [])
        self.assertEqual(self.guide["travelPolicy"]["noArrival"], [])

    def test_travel_preserves_direction_and_unknowns(self):
        self.profiles["forbiddenSourceIds"] = ["cave"]
        self.profiles["forbiddenTargetIds"] = ["well"]
        self.nodes["bank"]["verificationState"] = "online_single"
        policy = travel_policy(self.pointer, self.guide, self.graph, self.profiles)
        self.assertEqual(policy["noDeparture"], ["bank", "cave"])
        self.assertEqual(policy["noArrival"], ["bank", "well"])
        self.profiles["forbiddenTargetIds"] = ["unknown"]
        with self.assertRaisesRegex(ValueError, "restriction"):
            travel_policy(self.pointer, self.guide, self.graph, self.profiles)

    def project(self):
        self.write("waypoint-review.json", self.review)
        return reviewed_waypoints(self.root, self.pointer, self.graph, self.registries)

    def test_review_identity(self):
        self.write("waypoint-review.json", self.review)
        with self.assertRaisesRegex(ValueError, "approved"):
            self.project()
        with patch("scripts.waypoints.REVIEW_DIGEST", content_digest(self.review)):
            self.pointer["files"]["data/v1/graph-v1.json"]["sha256"] = "changed"
            with self.assertRaisesRegex(ValueError, "approved"):
                self.project()

    def test_placements_are_signed_and_private(self):
        self.review["placements"] = {"aliases": {"before": "bank"}}
        with patch("scripts.waypoints.REVIEW_DIGEST", content_digest(self.review)):
            book, paths = self.project()
            self.assertEqual(paths.placements, self.review["placements"])
            self.assertNotIn("placements", book)
            self.assertEqual(paths.approaches, [])
            self.review["placements"]["aliases"]["before"] = "cave"
            with self.assertRaisesRegex(ValueError, "approved"):
                self.project()

    def test_switch_uses_one_condition_per_direction(self):
        self.review["directions"] = [
            {"from": a, "to": b, "sources": ["map", "guide"], "directions": "Cross the bridge.",
             "requires": [status]} for a, b, status in (("bank", "well", "Down"), ("well", "bank", "Up"))]
        rule = {"flag": "flag:12", "claim": "reward", "before": [["bank", "well"]], "after": [["well", "bank"]]}
        self.review["switches"] = [{**rule, "pickup": {"previous": "Room"}, "evidence": ["survey"]}]
        with patch("scripts.waypoints.REVIEW_DIGEST", content_digest(self.review)):
            book, paths = self.project()
        self.assertEqual(book["switches"], [rule])
        self.assertEqual(paths.pickups, {"reward": {"previous": "Room"}})
        for override in ({"flag": "flag:bad"}, {"before": rule["after"]}, {"after": [["bank", "cave"]]}):
            with patch.dict(self.review["switches"][0], override), patch(
                    "scripts.waypoints.REVIEW_DIGEST", content_digest(self.review)):
                with self.assertRaisesRegex(ValueError, "switch"):
                    self.project()
        self.review["directions"][0]["requires"].append("Open gate")
        with patch("scripts.waypoints.REVIEW_DIGEST", content_digest(self.review)):
            with self.assertRaisesRegex(ValueError, "switch"):
                self.project()

    def test_rejects_unsupported_reference(self):
        edge = self.graph["edges"][0]
        graces = self.guide["graces"]
        with patch("scripts.waypoints.REVIEW_DIGEST", content_digest(self.review)):
            for target, change in (
                (edge, {"requires": ["seal"]}), (edge, {"verificationState": "local_data_declared"}),
                (edge, {"tags": ["walk", "cross_checked", "teleport"]}), (edge, {"from": "cave"}),
                (edge, {"sourceEvidence": ["map", "missing"]}), (self.nodes["mouth"], {"kind": "state"}),
                (graces, {"bank": ["bank", "", "", None]}), (graces, {"bank": ["bank", "", "", ["M10", 2, 3]]}),
            ):
                with self.subTest(change=change), patch.dict(target, change), self.assertRaises(ValueError):
                    self.project()

    def test_directions_retain_requirements_without_exposing_sources(self):
        row = {"from": "bank", "to": "well", "sources": ["map", "guide"],
               "directions": "Take the lift.", "requires": ["Unlock the shaft"]}
        self.review["directions"].append(row)
        with patch("scripts.waypoints.REVIEW_DIGEST", content_digest(self.review)):
            book, paths = self.project()
        self.assertIsNone(paths.placements)
        self.assertEqual(paths.approaches, [])
        self.assertEqual(book["directions"], [["bank", "well", row["directions"], row["requires"]]])
        self.assertEqual(paths.crossings, [])
        for invalid in ({"sources": ["map"]}, {"to": "bank"}, {"requires": [None]}):
            with patch.dict(row, invalid), patch("scripts.waypoints.REVIEW_DIGEST", content_digest(self.review)):
                with self.assertRaisesRegex(ValueError, "Invalid directions"):
                    self.project()

    def test_cannot_bypass_registered_walk(self):
        book = {"waypoints": {"directions": [], "edges": [("bank", "cave")]}, "crater": {},
                "restrictions": {"gates": {}, "returns": {}}, "routes": {"p": ["bank", "cave", 10, 0]}}
        with self.assertRaisesRegex(ValueError, "overlaps"):
            check_waypoint_conflicts(book)
        book["routes"]["p"] = ["cave", "bank", 12, 0]
        check_waypoint_conflicts(book)
        for field in book["crater"], book["restrictions"]["gates"], book["restrictions"]["returns"]:
            with patch.dict(field, {"p": True}), self.assertRaisesRegex(ValueError, "overlaps"):
                check_waypoint_conflicts(book)

    def test_mounted_return_never_bypasses_the_solo_barrier(self):
        from copy import deepcopy
        key = "grace-8995290d8aae1c"
        ride = ['grace_gravesite_plain_charo_s_hidden_grave_charo_s_hidden_grave',
         'grace_gravesite_plain_foot_of_the_jagged_peak_grand_altar_of_dragon_communion',
         '沿实线到红花地东缘的河岸，向北跨过约 1.5 米的缺口。绕过岸边的弯道，沿巨龙翼面下方向东走约 50 米。找到高约 1 '
         '米的窄台后朝东跳上去。站稳后骑灵马向东二段跳，登上高约 2 米的翼面。转向南上坡，在翼面西侧接上实线。',
         ['请先结束多人联机，等河岸的雾墙消失再走。', '返程须骑灵马托雷特二段跳，不计入步行路线。翼面的落脚处按地形推算，尚未实走。'],
         {'after': {'anchor': '888d61f1dd437e7f6e4bc58c',
                    'join': True,
                    'landmark': '巨龙翼面西侧的斜坡',
                    'part': 0,
                    'point': 26,
                    'routeId': 'walk-4c424a3f7b0976'},
          'before': {'anchor': '1173fdbd0afcc2b7948270a7',
                     'landmark': '红花地东缘的河岸',
                     'part': 0,
                     'point': 76,
                     'routeId': 'walk-2d7a4da22f02f0'}}]
        end, start = ride[:2]
        book = {"routes": {key: [start, end, 778, 26]}, "pairs": {start: {end: key}}, "crater": {},
                "restrictions": {"gates": {key: ["session:solo-play"]}, "returns": {}},
                "waypoints": {"edges": [], "directions": [ride]}}
        check_waypoint_conflicts(book)
        for change in (
            lambda b: b["waypoints"]["edges"].append([end, start]),
            lambda b: b["waypoints"]["edges"].append([start, end]),
            lambda b: b["waypoints"]["directions"].append([start, end, "步行", []]),
            lambda b: b["waypoints"]["directions"].append(ride),
            lambda b: b["waypoints"]["directions"][0][3].pop(0),
            lambda b: b["waypoints"]["directions"][0][3].pop(),
            lambda b: b["waypoints"]["directions"][0][4]["before"].update(point=75),
            lambda b: b["waypoints"]["directions"][0][4]["after"].update(part=1),
            lambda b: b["restrictions"]["gates"].clear(),
            lambda b: b["restrictions"]["gates"][key].append("flag:1"),
            lambda b: b["restrictions"]["returns"].update({key: 778}),
            lambda b: b["crater"].update({key: True}),
        ):
            copy = deepcopy(book)
            change(copy)
            with self.assertRaisesRegex(ValueError, "Invalid mounted return"):
                check_waypoint_conflicts(copy)
