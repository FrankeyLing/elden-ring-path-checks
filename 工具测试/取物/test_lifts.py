"""Rebuild a two-stop lift without any private scene data.
用一部虚构的两层升降机验证停靠和召回条件。
"""

from copy import deepcopy
from hashlib import sha256
import json
from pathlib import Path
from struct import pack
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from evidence.lifts import LiftSurvey, validate_ride
from scripts.surveyed_pickups import _check_lifts


def call(index, kind, *words):
    return dict(index=index, bank=2000, id=kind, args_hex=pack("<" + "i" * len(words), *words).hex())


def part(entity, height):
    return dict(entity_id=entity, name=str(entity), position=dict(x=0, y=height, z=0))


class LiftTests(unittest.TestCase):
    def setUp(self):
        folder = TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        path = Path(folder.name)
        self.tile = "m30_00_00_00"
        self.maps, self.events = path / "maps", path / "events"
        for directory in (self.maps, self.events):
            directory.mkdir()
        common = b"{}"
        (self.events / "common_func.json").write_bytes(common)
        self.enterContext(patch("evidence.lifts.COMMON", sha256(common).hexdigest()))
        shape = dict(shape="Box", extra=dict(shape_data=dict(Height=1, Width=2, Depth=2)))
        self.scene = dict(parts=[part(10, 0), part(11, 8), part(12, 0)],
                          regions=[dict(part(i, y), **shape) for i, y in ((15, 8), (16, 0))],
                          events=[dict(type="ObjAct", extra=dict(ObjActEntityID=i, ObjActPartName=str(i-2),
                                                                 ObjActID=22)) for i in (13, 14)])
        self.drive = [0, 90005500, 31, 32, 0, 10, 11, 13, 12, 14, 15, 16, 33, 34, 0]
        self.start = [call(0, 6, 0, 90005501, 31, 32, 0, 10, 11, 12, 33), call(1, 0, 0, 51, 0)]

    def fixture(self):
        scene = json.dumps(self.scene).encode()
        (self.maps / (self.tile + ".json")).write_bytes(scene)
        script = dict(events=[dict(id=0, instructions=self.start), dict(id=51, instructions=[call(0, 6, *self.drive)])])
        (self.events / (self.tile + ".json")).write_text(json.dumps(script), encoding="utf8")
        markers = [dict(kind="lift", map=self.tile, entity=i, point=[0, y, 0], index=i-15,
                        name=str(i), digest=sha256(scene).hexdigest()) for i, y in ((15, 8), (16, 0))]
        gap = dict(reason="paired_lift", end=[0, 8, 0], start=[0, 0, 0], height=-8,
                   distance=8, horizontal=0, landmarks=markers)
        return gap, LiftSurvey(self.maps, self.events, self.tile)

    def test_unlocked(self):
        gap, survey = self.fixture()
        record = survey.review(gap)
        validate_ride(self.tile, gap, record)
        ascent = dict(gap, end=gap["start"], start=gap["end"], height=8, landmarks=gap["landmarks"][::-1])
        self.assertEqual(survey.review(ascent), record)
        with self.assertRaises(ValueError):
            validate_ride(self.tile, dict(gap, height=8), record)
        with self.assertRaises(ValueError):
            validate_ride(self.tile, dict(gap, landmarks=ascent["landmarks"]), record)

    def test_activation(self):
        self.drive[-1] = 71
        gap, survey = self.fixture()
        with self.assertRaises(ValueError):
            survey.review(gap)

    def test_missing_or_ambiguous_driver(self):
        self.start.pop()
        gap, survey = self.fixture()
        with self.assertRaises(ValueError):
            survey.review(gap)
        self.start.extend([call(1, 0, 0, 51, 0), call(2, 0, 0, 51, 0)])
        gap, survey = self.fixture()
        with self.assertRaises(ValueError):
            survey.review(gap)

    def test_extra_condition(self):
        self.start.append(call(2, 6, 0, 90005502, 11))
        gap, survey = self.fixture()
        with self.assertRaises(ValueError):
            survey.review(gap)

    def test_lever_and_floor(self):
        self.scene["events"][0]["extra"]["ObjActPartName"] = "12"
        gap, survey = self.fixture()
        with self.assertRaises(ValueError):
            survey.review(gap)
        self.scene["events"][0]["extra"]["ObjActPartName"] = "11"
        self.scene["regions"][0]["position"]["y"] += 5
        gap, survey = self.fixture()
        with self.assertRaises(ValueError):
            survey.review(gap)

    def test_original_direction_only(self):
        gap, survey = self.fixture()
        guide = dict(length=2, steps=[[0, 1, 0, "乘升降机下行", "衔接"]])
        route = dict(id="example", receipt=dict(map=self.tile, gaps=[gap]), guide=guide,
                     parts=[dict(points=[[1, h, 0], [0, h, 0]]) for h in (8, 0)])
        row = dict(guide=deepcopy(guide), liftEvents=[survey.review(gap)])
        link = dict(kind="paired_lift", forward=True, reverse=False)
        proof = dict(canDepart=True, parts=[dict(reverse=True)] * 2, links=[link])
        _check_lifts(route, proof, row)
        for change in (dict(reverse=True), dict(forward=False), dict(kind="portal")):
            with self.assertRaises(ValueError):
                _check_lifts(route, dict(proof, links=[dict(link, **change)]), row)
        row["guide"]["steps"][0][3] = "乘升降机上行"
        with self.assertRaises(ValueError):
            _check_lifts(route, proof, row)
