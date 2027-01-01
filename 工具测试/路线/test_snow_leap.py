from copy import deepcopy
import unittest

from scripts.connection_proofs import transfer
from scripts.surveyed_pickups import _stone_survey, register_pickups


def snowbank():
    """Use the exact terrain signatures and just the two ends of the measured jump.
    取复测短跳的两个站位和对应的原始地形摘要。
    """
    left, right = [13057.0879, 1602.0207, 14562.7485], [13054.9083, 1602.009, 14562.6507]
    profiles = "9312521c8849e416adcd62c4e168877aacbfe23c2a86b8bdc14ed03ab6f411c6"
    survey = {"landingMap": "m60_50_56_00", "offsets": [0, 0], "profiles": profiles}
    directions = [
        "沿谷底向西短跳", "沿谷底的雪地走到亮线尽头，面向西方，向前短跳约 2.2 米。对面的雪地与脚下几乎齐平。",
        "落稳后再沿亮线走。返程请在同一处向东跳回。走法按地形推算，尚未实走。",
        "如果身旁是陡坎，请先退回谷底的跳跃标记。",
    ]
    stones = {"departure": left, "digest": profiles, "distance": 2.18, "faces": [21503, 14402],
              "kind": "leap", "map": "m60_51_56_00", "part": "515602",
              "legs": [{"direction": "西", "distance": 2.18, "point": right, "rise": -.01, "run": 2.18}]}
    gap = {"reason": "stone_steps", "stones": stones, "end": left, "start": right, "cue": directions[2],
           "detail": directions[1], "directions": directions, "distance": 2.18, "height": -.01,
           "horizontal": 2.18, "landmarks": [],
           "returnLeap": "75de14c6d70fd4f6c656e4460fe9ed453e6182794b625f8f90694cbbdd7b6114"}
    route = {
        "id": "walk-02ac9e1870a213",
        "sources": {
            "m60_51_56_00.json.gz": "76d7df1e05dee10241b3d3e58bc0566cc14204c04cc27d811c8d7b197dcf005c",
            "m60_50_56_00.json.gz": "c5a840af2a02535cddf9733cef01f23ccbbbd73b2dde75c9237e73a29ee751f4",
        },
        "parts": [
            {"faces": [["n60_51_56_00_515600.hkx", 21503]], "points": [left]},
            {"faces": [["n60_50_56_00_505600.hkx", 14402]], "points": [right]},
        ],
        "guide": {"steps": [[0, 0, 0, *directions, "衔接"]]},
        "receipt": {},
    }
    return route, gap, survey


class SnowLeapTests(unittest.TestCase):
    def test_both_tiles_are_required(self):
        route, gap, survey = snowbank()
        self.assertEqual(_stone_survey(route, 0, gap, survey), survey)
        for path, value in [
            (("sources", "m60_51_56_00.json.gz"), "0" * 64),
            (("sources", "m60_50_56_00.json.gz"), "0" * 64),
            (("parts", 0, "faces", 0, 1), 21504),
            (("parts", 1, "faces", 0, 0), "n60_51_56_00_515600.hkx"),
            (("guide", "steps", 0, 5), "向西跳回"),
        ]:
            with self.subTest(path=path), self.assertRaises(ValueError):
                copy = target = deepcopy(route)
                for key in path[:-1]:
                    target = target[key]
                target[path[-1]] = value
                _stone_survey(copy, 0, gap, survey)
        for tile in (None, "m60_51_56_00", "m60_51_55_00"):
            with self.subTest(tile=tile), self.assertRaises(ValueError):
                _stone_survey(route, 0, gap, dict(survey, landingMap=tile))
        del survey["landingMap"]
        with self.assertRaises(ValueError):
            _stone_survey(route, 0, gap, survey)

    def test_return_and_roster_are_bound_separately(self):
        route, gap, survey = snowbank()
        self.assertTrue(transfer(gap, gap["end"], gap["start"])["reverse"])
        with self.assertRaises(ValueError):
            transfer(dict(gap, returnLeap="0" * 64), gap["end"], gap["start"])
        del gap["returnLeap"]
        self.assertFalse(transfer(gap, gap["end"], gap["start"])["reverse"])
        with self.assertRaises(ValueError):
            _stone_survey(route, 0, gap, survey)
        with self.assertRaisesRegex(ValueError, "snowfield detour roster"):
            register_pickups({route["id"]: {"stepDetour": {"snowLeap": True}}}, {"sources": []}, {})


if __name__ == "__main__":
    unittest.main()
