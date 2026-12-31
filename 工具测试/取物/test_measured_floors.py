"""Check the transition from navigation faces to ground measured in the scene.
检验从导航面走到场景实测站位的方向和落点。
"""
import unittest
from copy import deepcopy
from types import SimpleNamespace

from scripts.connection_proofs import check_connection
from scripts.pickup_floors import restore
from scripts.surveyed_pickups import register_pickups
from scripts.walk_restrictions import _collect_conditions


class MeasuredPickup(unittest.TestCase):
    def setUp(self):
        a, b, c = [1, 3, 0], [1, 0, 0], [3, 0, 0]
        end = [4, 0, 0]
        leg = dict(label="低台", action="向下跳", cue="在低台落脚", recovery="返回高处确认方向")
        jump = {**leg, "from": a, "to": b, "kind": "jump", "via": []}
        walk = {**leg, "from": b, "to": c, "kind": "walk", "via": [[2, 0, 0]], "action": "向东走"}
        support = dict(kind="measuredFloors", radius=.30, floors=[jump, walk], survey="floor")
        target = dict(kind="measuredFloors", support=support, mapId="m60_10_10_00",
                      start=a, stand=c, end=end, distance=5, sites=["plant"])
        self.source = dict(
            id="test", parts=[dict(faces=[["n60_10_10_00", 0]], points=[[0, 3, 0], a])],
            receipt=dict(interaction=target, end=end, reverse=True), retrace=dict(steps=["原路"]),
            guide=dict(levels=["上层"], labels=["入口", "上层"],
                       steps=[[0, 0, 0, "起点"], [0, 1, 0, *leg.values()]],
                       floorPlan=dict(places=["上层", "低台", "站位"])))
        self.proof = dict(routeId="test", digest="source", parts=[dict(
            floor="m60", anchors=["a" * 24, "b" * 24], reverse=True)], links=[], canDepart=False)

    def test_conditions_require_the_original_measured_surface(self):
        restore(self.source, self.proof)
        review = SimpleNamespace(pickups={"test": {"measuredFloor": "approved"}}, seals={}, impact={}, encounters={})
        conditions = {"gates": {}}
        _collect_conditions(self.source, conditions, review, ["required"])
        self.assertEqual(conditions, {"gates": {"test": ["required"]}})
        part = self.source["parts"][-1]
        for edit in ({"surface": "wrong"}, {"faces": []}):
            changed = dict(self.source, parts=[self.source["parts"][0], part | edit])
            with self.assertRaisesRegex(ValueError, "Unbound measured surface"):
                _collect_conditions(changed, conditions, review)
        review.pickups.clear()
        with self.assertRaisesRegex(ValueError, "Unbound measured surface"):
            _collect_conditions(self.source, conditions, review)

    def test_arrival(self):
        proof = restore(self.source, self.proof)
        check_connection(proof, "source", self.source)
        self.assertEqual(self.source["parts"][1]["points"], [[1, 0, 0], [2, 0, 0], [3, 0, 0]])
        self.assertEqual(self.source["guide"]["length"], 3)
        self.assertNotIn("retrace", self.source)
        self.assertFalse(proof["links"][0]["reverse"])
        self.assertFalse(proof["canDepart"])
        self.assertEqual(proof["parts"][1]["anchors"], [None] * 3)
        for change in (
            lambda p: p.update(canDepart=True),
            lambda p: p["parts"][1].update(reverse=True),
            lambda p: p["parts"][1].update(floor="m60"),
            lambda p: p["parts"][1].update(anchors=[None, "a" * 24, None]),
            lambda p: p["links"][0].update(reverse=True),
        ):
            altered = deepcopy(proof)
            change(altered)
            with self.assertRaises(ValueError):
                check_connection(altered, "source", self.source)

    def test_no_unverified_extensions(self):
        for change in (
            lambda t: t.update(stand=t["end"]),
            lambda t: t["support"].update(access={"requiresMount": True}),
            lambda t: t["support"]["floors"][1].update({"from": t["start"]}),
            lambda t: t["support"]["floors"][0].update(kind="lift"),
            lambda t: t["support"]["floors"][0].update(via=[t["stand"]]),
        ):
            source = deepcopy(self.source)
            change(source["receipt"]["interaction"])
            with self.assertRaises(ValueError):
                restore(source, self.proof)
        with self.assertRaisesRegex(ValueError, "Changed measured pickup roster"):
            register_pickups({"test": {"measuredFloor": "unknown"}}, {}, {})
