"""A measured slope binds the original ground on both sides to a one-way action.
实测坡道必须与两侧的原始地形及接续方向一致。
"""
import unittest
from copy import deepcopy

from scripts import surveyed_pickups as pickups


class SceneWalk(unittest.TestCase):
    def setUp(self):
        a, b = [0, 2, 0], [1, 1, 0]
        gap = dict(end=a, start=b, reason="stone_steps", detail="跳到石台上。",
                   stones=dict(departure=a, legs=[dict(point=b)]))
        self.route = dict(id="test", receipt=dict(gaps=[gap]),
                          guide=dict(length=0, relief=1, steps=[[0, 0, 0, "石台", gap["detail"], "低处", "回到崖边", "衔接"]]),
                          parts=[dict(points=[a], faces=[["tile", 8]]), dict(points=[b], faces=[["tile", 12]])])
        self.proof = dict(canDepart=True, parts=[dict(reverse=True), dict(reverse=True)],
                          links=[dict(forward=True, reverse=False, kind="stone_steps")])
        self.events = pickups._scene_walk(self.route, self.proof)
        self.row = dict(guide=self.route["guide"], groundEvents=self.events)

    def test_binding(self):
        self.assertIs(pickups._rebuild(self.route, self.row, self.proof), self.proof)
        self.assertFalse(self.events[0]["reverse"])
        for change in (
            lambda r, p: r["parts"][0]["faces"][0].append(1),
            lambda r, p: r["guide"]["steps"][0].pop(),
            lambda r, p: p["parts"][1].update(anchors=["changed"]),
        ):
            route, proof = deepcopy((self.route, self.proof))
            change(route, proof)
            with self.assertRaisesRegex(ValueError, "Changed ground evidence"):
                pickups._rebuild(route, self.row, proof)
        with self.assertRaisesRegex(ValueError, "Changed measured stone walks"):
            pickups.register_pickups({"test": self.row}, {}, {})

    def test_stair_requires_the_verified_approach(self):
        # A matching event does not authorize an unrelated step at the same grace.
        # 同一赐福附近的其他台阶即使引用相同事件，也不得借用这条下行路线。
        route = deepcopy(self.route)
        route["origin"] = "grace_shadow_realm_belurat_gaol"
        route["receipt"].update(map="m41_00_00_00", endMap="m41_00_00_00")
        route["receipt"]["gaps"][0]["stones"].update(
            cave="stairs", kind="drop", part="AEG449_015_0500", event=41000500, trigger=41002500)
        self.assertFalse(pickups.belurat_stair(route))
        with self.assertRaisesRegex(ValueError, "Invalid scene action"):
            pickups._ground_events(route, self.proof, self.events)
        substituted = deepcopy(self.row)
        substituted["groundEvents"][0]["action"] = pickups._FIRST_STAIR
        with self.assertRaisesRegex(ValueError, "Changed Belurat stair descent"):
            pickups.register_pickups({"test": substituted}, {}, {})

    def test_disallowed_actions(self):
        for change in (
            lambda r, p: p["links"][0].update(reverse=True),
            lambda r, p: r["receipt"]["gaps"][0]["stones"].update(trigger="collapse"),
            lambda r, p: r["receipt"]["gaps"][0].update(requiresMount=True),
            lambda r, p: r["guide"]["steps"][0].__setitem__(4, "直接走过去。"),
        ):
            route, proof = deepcopy((self.route, self.proof))
            change(route, proof)
            with self.assertRaisesRegex(ValueError, "Invalid scene action"):
                pickups._ground_events(route, proof, self.events)
