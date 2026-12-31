"""Reject changes to the certified approach and its direction.
拒绝改变已核对的开门侧或通行方向。
"""
from copy import deepcopy
from unittest import TestCase, main
from unittest.mock import patch

from scripts import surveyed_pickups as pickups
from scripts.snapshot_reader import content_digest


class OpeningSide(TestCase):
    def setUp(self):
        self.left, self.right = [0, 0, 1], [0, 0, -1]
        self.gap = dict(reason="switch_door", end=self.left, start=self.right,
                        detail="推门", cue="进门", mechanism=dict(
                            kind="opening_side", map="room", gate={"entity": 21}, flag=61))
        self.route = dict(id="walk-test", origin="entry", sources={"room": "m"},
                          parts=[dict(points=[[0, 0, 2], self.left], faces=[["room", 1]]),
                                 dict(points=[self.right, [0, 0, -2]], faces=[["room", 2]])],
                          receipt=dict(map="room", endMap="room", gaps=[self.gap]),
                          guide=dict(length=2, steps=[[0, 1, 0, "门", "推门", "进门", "返回", "衔接"]]))
        self.proof = dict(canDepart=True, parts=[dict(reverse=True, anchors=[0, 1]),
                                               dict(reverse=True, anchors=[2, 3])],
                          links=[dict(kind="switch_door", forward=True, reverse=False)])
        stamp = content_digest(["entry", {"room": "m"}, [["room", 1], ["room", 2]], [1, 2],
                                self.gap, self.proof["links"]])
        self.row = dict(origin="entry", original="raw", sites={"item": "spot"},
                        guide=deepcopy(self.route["guide"]), openingSide=dict(door=21, flag=61, evidence=stamp))
        self.enterContext(patch.object(pickups, "_OPENING_SIDE", stamp))

    def test_enter_only(self):
        expected = deepcopy(self.proof)
        self.assertEqual(pickups._rebuild(self.route, self.row, self.proof), expected)
        self.proof["links"][0]["reverse"] = True
        with self.assertRaises(ValueError):
            pickups._rebuild(self.route, self.row, self.proof)

    def test_both_landings_and_order_are_bound(self):
        for slot in (0, 1):
            proof = deepcopy(self.proof)
            proof["parts"][slot]["anchors"][slot - 1] += 1
            with self.assertRaises(ValueError):
                pickups._rebuild(self.route, self.row, proof)
        self.gap["end"], self.gap["start"] = self.right, self.left
        with self.assertRaises(ValueError):
            pickups._rebuild(self.route, self.row, self.proof)

    def test_flag_is_not_an_exit_permit(self):
        for change in (dict(returnArena=True), dict(openingSide=dict(self.row["openingSide"], flag=60))):
            with self.assertRaises(ValueError):
                pickups._rebuild(self.route, self.row | change, self.proof)
        self.route["receipt"]["variant"] = True
        with self.assertRaises(ValueError):
            pickups._rebuild(self.route, self.row, self.proof)


if __name__ == "__main__":
    main()
