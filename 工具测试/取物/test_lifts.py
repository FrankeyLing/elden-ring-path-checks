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

from evidence.lifts import LiftSurvey, return_ride, validate_ride
from scripts.connection_proofs import check_connection, transfer
from scripts.snapshot_reader import content_digest
from scripts.surveyed_pickups import apply_pickup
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

    def test_a_cabin_signature_alone_cannot_authorize_an_ordinary_landing(self):
        gap, _ = self.fixture()
        for record in (
            {"compositeStop": content_digest(gap)},
            {"platformStep": "ea6d2cbd142981963467c467b97cf73b5255427e7c5becffb1793b6eb0eeb768"},
        ):
            for tile in (self.tile, "m30_18_00_00"):
                with self.assertRaisesRegex(ValueError, "Unverified cabin stop"):
                    return_ride(tile, gap, record)

    def test_landing_requires_the_exact_edge_and_all_original_seams(self):
        from scripts.surveyed_pickups import _lift_stop
        gap, _ = self.fixture()
        edge = [2, 0, 0]
        trace = [gap["start"], [1, 0, 0], edge, [3, 0, 0], [4, 0, 0]]
        parts = [dict(faces=[1], points=[[1, 8, 0], gap["end"]]),
                 dict(faces=[2, 3, 4, 5], trace=trace, joins=[3])]
        route = dict(id="test", receipt=dict(gaps=[gap], count=5), parts=parts, guide=dict(length=5))
        plan = dict(side=1, trim=2, display=[0, 2], anchors=["a", "b"])
        row = dict(priorMeters=5, guide=dict(relief=8), liftLanding=plan)
        proof = dict(parts=[{}, {}], links=[{}], canDepart=True)
        with patch.dict("scripts.surveyed_pickups._LIFT_STOPS", {16: (1, 2, edge)}):
            revised = deepcopy(route)
            _lift_stop(revised, row, proof)
            self.assertEqual(revised["parts"][1]["trace"], trace[2:])
            self.assertEqual(revised["parts"][1]["joins"], [1])
            self.assertEqual(revised["receipt"]["gaps"][0]["start"], edge)
            for change in (dict(trim=1), dict(display=[0, 1, 1, 2]), dict(display=[0, 1])):
                with self.assertRaises(ValueError):
                    _lift_stop(deepcopy(route), dict(row, liftLanding=dict(plan, **change)), proof)
            parts[1]["joins"] = [1]
            with self.assertRaises(ValueError):
                _lift_stop(deepcopy(route), row, proof)


    def test_moving_exit_must_keep_its_landing_and_direction(self):
        from scripts.surveyed_pickups import _moving_exit
        gap = dict(reason="event_lift", mechanism={"kind": "cryptRide"},
                   detail="wait", cue="jump", directions=["ride", "wait", "jump", "return"])
        record = {"movingExit": content_digest(gap)}
        route = dict(id="test", receipt=dict(map=self.tile, gaps=[gap]))
        proof = dict(links=[{"reverse": False}], parts=[{"anchors": ["edge"]}])
        row = dict(original="source", origin="stairs", sites={}, guide={}, liftEvents=[record])
        cue = [0, 1, 0, *gap["directions"], "衔接"]
        approval = {content_digest(gap): (self.tile, "cryptRide", "edge")}
        with patch.dict("scripts.surveyed_pickups._MOVING_EXITS", approval):
            _moving_exit(route, proof, row, gap, cue, record)
            for change in (dict(links=[{"reverse": True}]), dict(parts=[{"anchors": ["wrong"]}])):
                with self.assertRaises(ValueError):
                    _moving_exit(route, dict(proof, **change), row, gap, cue, record)
            with self.assertRaises(ValueError):
                _moving_exit(route, proof, dict(row, returnRides=[]), gap, cue, record)
            with self.assertRaises(ValueError):
                _moving_exit(route, proof, row, gap, cue, dict(movingExit="other"))


    def test_platform_sequence_binds_its_landing_order_and_full_route(self):
        from scripts.surveyed_pickups import _platform_sequence
        parts = [dict(floor=self.tile, anchors=[a, b]) for a, b in (("start", "a"), ("b", "c"), ("d", "end"))]
        gaps = [{"reason": "event_lift"}, {"reason": "stone_steps"}]
        links = [dict(kind=g["reason"], reverse=False) for g in gaps]
        route = dict(id="test", origin="grace", receipt=dict(map=self.tile, gaps=gaps))
        proof = dict(parts=parts, links=links)
        signature = content_digest([self.tile, "grace", gaps, links, [["a", "b"], ["c", "d"]]])
        row = dict(original="source", origin="grace", sites={}, guide={}, liftEvents=[], platformSequence=signature)
        with self.assertRaises(ValueError):
            _platform_sequence(route, proof, row)
        with patch("scripts.surveyed_pickups._PLATFORM_SEQUENCES", {signature}):
            _platform_sequence(route, proof, row)
            for change in (dict(origin="elsewhere"), dict(receipt=dict(map=self.tile, gaps=gaps[::-1]))):
                with self.assertRaises(ValueError):
                    _platform_sequence(dict(route, **change), proof, row)
            for change in (dict(platformSequence="other"), dict(returnClimbs=[])):
                with self.assertRaises(ValueError):
                    _platform_sequence(route, proof, dict(row, **change))
            for change in (dict(parts=parts[::-1]), dict(links=[links[0], dict(links[1], reverse=True)])):
                with self.assertRaises(ValueError):
                    _platform_sequence(route, dict(proof, **change), row)

    def test_shared_cabin_cannot_reuse_a_different_floor_or_a_partial_roster(self):
        from scripts.surveyed_pickups import _platform_sequence, register_pickups
        signature = "37a1a6c7c73e1ae38ef956aa0d96fe8bfaabb20cdf8d7a8f398af5b3a0923519"
        record = {"compositeStop": "d6f33911174586e552752a05d60f5423d42fa20a5d90644c1e7fd61ebc532f33"}
        row = dict(original="source", origin="grace", sites={}, guide={}, liftEvents=[record], platformSequence=signature)
        for count in (1, 26, 85, 111):
            with self.assertRaisesRegex(ValueError, "Changed platform sequence roster"):
                register_pickups({str(i): row for i in range(count)}, {}, {})
        receipt = dict(map="m30_18_00_00", gaps=[dict(reason="paired_lift", height=-79.98)])
        route = dict(id="test", origin="grace", receipt=receipt)
        proof = dict(parts=[{"anchors": ["upper"]}, {"anchors": ["bottom"]}], links=[{"reverse": False}])
        with self.assertRaisesRegex(ValueError, "Changed platform sequence"):
            _platform_sequence(route, proof, row)

    def test_timed_drop_binds_the_departure_trigger_and_lower_landing(self):
        gap, survey = self.fixture()
        directions = ["等地板升起", "离开石沿", "沿水道走", "退回石沿"]
        drop = dict(reason="native_transfer", end=[1, 0, 0], start=[2, -10, 0],
                    directions=directions, transition={"flags": [20, 52]}, surfaceCheck=True)
        parts = [dict(points=[[i, h, 0], [i+1, h, 0]]) for i, h in ((-1, 8), (0, 0), (2, -10))]
        steps = [[0, 1, 0, "乘升降机下行", "衔接"], [1, 1, 0, *directions, "衔接"]]
        guide = dict(length=3, steps=steps)
        route = dict(id="tower", origin="grace", receipt=dict(map=self.tile, gaps=[gap, drop]), guide=guide, parts=parts)
        links = [dict(kind=kind, forward=True, reverse=False, rise=y) for kind, y in (("paired_lift", -8), ("native_transfer", -10))]
        proof = dict(canDepart=True, parts=[dict(reverse=True, floor=self.tile, anchors=["a", "b"])] * 3, links=links)
        signature = content_digest([self.tile, "grace", [gap, drop], links, [["b", "a"], ["b", "a"]]])
        record = {"timedDrop": content_digest(drop)}
        row = dict(guide=guide, original="source", origin="grace", sites={},
                   liftEvents=[survey.review(gap), record], platformSequence=signature)
        with patch("scripts.surveyed_pickups._PLATFORM_SEQUENCES", {signature}):
            with self.assertRaisesRegex(ValueError, "Changed timed descent"):
                _check_lifts(route, proof, row)
            with patch("scripts.surveyed_pickups._TIMED_DROPS", {self.tile: (1, -10, content_digest(drop))}):
                _check_lifts(route, proof, row)
                for target, update in ((record, dict(timedDrop="bad")), (drop, dict(surfaceCheck=False)),
                                       (links[1], dict(reverse=True)), (links[1], dict(rise=10)),
                                       (parts[2], dict(points=[[2, -9, 0], [3, -9, 0]]))):
                    with patch.dict(target, update), self.assertRaises(ValueError):
                        _check_lifts(route, proof, row)
                steps[1][3] = "立即下落"
                with self.assertRaisesRegex(ValueError, "Changed timed descent"):
                    _check_lifts(route, proof, row)

    def test_fog_rift_keeps_the_stairs_and_only_moves_the_lower_hall_landing(self):
        from scripts.surveyed_pickups import _stair_descent

        tile = "m40_00_00_00"
        origin = "grace_shadow_realm_fog_rift_catacombs"

        def floor(faces, points):
            return dict(faces=faces, points=points, trace=points, joins=[])

        high = floor([1], [[0, 10, 0], [1, 10, 0]])
        low = floor([3], [[3, 0, 0], [5, 0, 0]])
        parts = [{}, high, low, {}]
        gaps = [{}, dict(reason="native_transfer"), {}]
        receipt = dict(map=tile, endMap=tile, count=2, gaps=gaps)
        route = dict(id="stairs", origin=origin, parts=parts, guide=dict(length=3), receipt=receipt)
        proof = dict(parts=[{}, {}, {}, {}], links=[{}, dict(kind="native_transfer"), dict(kind="paired_lift")])
        upper = floor([1, 2], [*high["trace"], [2, 10, 0]])
        gap = dict(reason="stone_steps", end=upper["trace"][-1], start=[4, 0, 0])
        plan = dict(walk=upper, display=[gap["start"], low["trace"][-1]], gap=gap, proof=[{}, {}])
        row = dict(stairDescent=plan, priorMeters=3, guide=dict(length=4))
        with self.assertRaisesRegex(ValueError, "Changed staircase survey"):
            _stair_descent(deepcopy(route), proof, row)

        stamps = (content_digest(plan), content_digest([parts[1:3], proof["parts"][1:3], gaps[1], proof["links"][1]]))
        with patch("scripts.surveyed_pickups._FOG_STAIRS", stamps):
            updated = deepcopy(route)
            result = _stair_descent(updated, proof, row)
            self.assertFalse(result["links"][1]["reverse"])
            self.assertEqual(result["links"][2], proof["links"][2])
            self.assertEqual(updated["receipt"]["count"], 3)
            self.assertEqual(updated["parts"][2]["trace"], plan["display"])
            for target, update in ((gap, dict(start=[4, 2, 0])), (high, dict(faces=[9])),
                                   (route, dict(origin="other")), (proof["links"][1], dict(reverse=True)),
                                   (receipt, dict(endMap="other")), (row, dict(priorMeters=4))):
                with patch.dict(target, update), self.assertRaisesRegex(ValueError, "Changed staircase survey"):
                    _stair_descent(deepcopy(route), proof, row)

    def test_hero_lever_action_disables_only_the_repeated_junction(self):
        from scripts.surveyed_pickups import _lever_action

        def mechanism(entity):
            return {"mechanism": {"entity": entity, "flag": 30080542}}

        lever = "3d6edd717806a674d731d081"
        pull = dict(mechanism(30081543), start=[1, 0, 0], end=[1, 0, 0])
        door = mechanism(30081542)
        blade = mechanism(30081500)
        receipt = dict(map="m30_08_00_00", gaps=[{}, pull, door, blade, {}])
        route = dict(id="hero", receipt=receipt)
        approach = {"anchors": ["hall", lever]}
        exit_path = {"anchors": [lever, "gate"]}
        proof = dict(parts=[{}, approach, exit_path, {}, {}, {}])
        result = _lever_action(route, proof)
        self.assertEqual(result["parts"][1], approach)
        self.assertEqual(result["parts"][2]["anchors"], [None, "gate"])
        self.assertEqual(exit_path["anchors"][0], lever)
        for target, update in ((pull, dict(start=[2, 0, 0])), (exit_path, dict(anchors=["other", "gate"])),
                               (door["mechanism"], dict(entity=30081565)), (blade["mechanism"], dict(entity=30081501)),
                               (pull["mechanism"], dict(flag=30080565)), (receipt, dict(map="m30_05_00_00"))):
            with patch.dict(target, update), self.assertRaisesRegex(ValueError, "Changed blade platform controls"):
                _lever_action(route, proof)

    def test_hero_gate_rejects_unlisted_paths_and_forged_branches(self):
        from scripts.surveyed_pickups import _lever_action, register_pickups

        row = dict(original="a" * 64, origin="grave", guide={}, sites={}, heroGate="b" * 64)
        with self.assertRaisesRegex(ValueError, "Changed hero gate pickup roster"):
            register_pickups({"gate": row}, {}, {})
        floor = "m30_08_00_00"
        proof = dict(canDepart=True, parts=[dict(reverse=True, floor=floor) for _ in range(4)], links=[{}] * 3)
        route = dict(id="gate", guide={}, parts=[{}] * 4, receipt=dict(map=floor, endMap=floor, gaps=[{}] * 3))
        for target, change in ((row, dict(returnLeap=True)), (proof, dict(canDepart=False)),
                               (proof["parts"][3], dict(floor="elsewhere")), (route["receipt"], dict(locks=[1]))):
            with patch.dict(target, change), self.assertRaisesRegex(ValueError, "Changed gate approach"):
                _lever_action(route, proof, gate_record=row)

    def test_parking_requires_an_unconditional_once_only_initializer(self):
        gap, _ = self.fixture()
        file = self.events / (self.tile + ".json")
        script = json.loads(file.read_bytes())
        # Only the preconstructor calls the two-command event. Its guard reads its own completion flag.
        # 预加载事件直接调用两条指令，第一条只检查这组指令此前是否执行过。
        guard = dict(index=0, bank=1003, id=2, args_hex=pack("<4Bi", 0, 1, 0, 0, 40).hex())
        stop = dict(index=1, bank=2003, id=66, args_hex=pack("<3i", 0, 31, 1).hex())
        init = dict(id=40, rest_behavior="Default", parameters=[], instructions=[guard, stop])
        boot = dict(id=50, rest_behavior="Default", parameters=[], instructions=[call(0, 0, 0, 40, 0)])
        script["events"].extend([boot, init])

        def inspect():
            file.write_text(json.dumps(script), encoding="utf8")
            return LiftSurvey(self.maps, self.events, self.tile).review(gap)

        self.assertEqual(inspect()["drive"], self.drive)
        for item, changes in [
            (guard, dict(args_hex=pack("<4Bi", 0, 1, 0, 0, 41).hex())),
            (stop, dict(args_hex=pack("<3i", 0, 31, 2).hex())),
            (boot, dict(instructions=[call(0, 0, 0, 40, 1)])),
            (init, dict(instructions=[guard, stop, stop])),
            (init, dict(rest_behavior="Restart")),
            (init, dict(parameters=[{"instruction_index": 1}])),
        ]:
            with patch.dict(item, changes), self.assertRaises(ValueError):
                inspect()
        script["events"][0]["instructions"].append(call(2, 0, 0, 40, 0))
        with self.assertRaises(ValueError):
            inspect()

    def test_default_levers_require_the_original_model_action_and_button(self):
        from scripts.snapshot_reader import content_digest

        model = "AEG099_026"
        for i, event in enumerate(self.scene["events"]):
            lever = self.scene["parts"][i + 1]
            lever.update(name=f"{model}_{i}", model_name=model)
            event["extra"].update(ObjActPartName=lever["name"], ObjActID=-1, StateType=0, EventFlagID=0)
        gap, survey = self.fixture()
        with self.assertRaises(ValueError):
            survey.review(gap)
        operation = dict(id=99026, cells=dict(actionButtonParamId=8301, spQualifiedPassEventFlag=0))
        button = dict(id=8301, cells=dict(invalidFlag=0, grayoutFlag=0))
        for name, row in (("ObjActParam", operation), ("ActionButtonParam", button)):
            (self.maps / (name + ".json")).write_text(json.dumps(dict(rows=[row])), encoding="utf8")
        actions = {model: (operation["id"], content_digest(operation))}
        self.enterContext(patch("evidence.lifts._RECALL_ACTIONS", actions))
        self.enterContext(patch("evidence.lifts._RECALL_BUTTON", content_digest(button)))
        survey = LiftSurvey(self.maps, self.events, self.tile, params=self.maps)
        record = survey.review(gap)
        self.assertEqual(set(record["recalls"]), {"0", "1"})
        changed = deepcopy(record)
        changed["recalls"]["0"]["action"] = 1
        with self.assertRaises(ValueError):
            validate_ride(self.tile, gap, changed)
        for field, value in (("ObjActID", -2), ("StateType", 1), ("EventFlagID", 8)):
            with self.subTest(field=field), patch.dict(survey.scene["events"][0]["extra"], {field: value}):
                with self.assertRaises(ValueError):
                    survey.review(gap)
        button["cells"]["invalidFlag"] = 1
        (self.maps / "ActionButtonParam.json").write_text(json.dumps(dict(rows=[button])), encoding="utf8")
        with self.assertRaises(ValueError):
            survey.review(gap)

    def test_lift_followed_by_a_ladder_checks_each_permitted_direction(self):
        gap, survey = self.fixture()
        event = dict(scene=self.tile, registration=[25, 1, 4, 6], entity=12, up=True)
        ladder = dict(reason="ladder", end=[1, 0, 0], start=[2, 4, 0], detail="攀爬提示",
                      ladder=dict(event, model="steps", part="steps_01"))
        parts = [dict(points=[[i, h, 0], [i+1, h, 0]]) for i, h in ((-1, 8), (0, 0), (2, 4))]
        steps = [[0, 1, 0, "乘升降机下行", "衔接"], [1, 1, 0, "沿梯子上行", "攀爬提示", "衔接"]]
        guide = dict(length=3, steps=steps)
        route = dict(id="tower", receipt=dict(map=self.tile, gaps=[gap, ladder]), guide=guide, parts=parts)
        row = dict(guide=deepcopy(guide), liftEvents=[survey.review(gap), {"ladder": event}])
        links = [dict(kind=kind, forward=True, reverse=False) for kind in ("paired_lift", "ladder")]
        proof = dict(canDepart=True, parts=[dict(reverse=True)] * 3, links=links)
        _check_lifts(route, proof, row)
        for link in links:
            with patch.dict(link, reverse=True), self.assertRaises(ValueError):
                _check_lifts(route, proof, row)
        with patch.dict(event, up=False), self.assertRaises(ValueError):
            _check_lifts(route, proof, row)
        row["liftEvents"].reverse()
        with self.assertRaises((KeyError, ValueError)):
            _check_lifts(route, proof, row)

    def test_two_way_seam_does_not_reverse_the_lift(self):
        from scripts.snapshot_reader import content_digest

        gap, survey = self.fixture()
        tile = self.tile
        stamp = "a" * 64

        def edge(file):
            return dict(file=file, face=0, map=tile, digest=stamp, interval=[[1, 0, -1], [1, 0, 1]])

        boundary = dict(record={"forward": [2, 1], "reverse": [3, 1]}, left=edge("a"), right=edge("b"))
        seam = dict(reason="map_edge", end=[1, 0, 0], start=[1.03, 0, 0], detail="过接缝", boundary=boundary)
        parts = [dict(points=[[-1, 8, 0], [0, 8, 0]]), dict(points=[[0, 0, 0], seam["end"]], faces=[["a", 0]]),
                 dict(points=[seam["start"], [2, 0, 0]], faces=[["b", 0]])]
        steps = [[0, 1, 0, "乘升降机下行", "衔接"], [1, 1, 0, "沿石路走", "过接缝", "衔接"]]
        guide = dict(length=3, steps=steps)
        route = dict(id="tower", receipt=dict(map=tile, gaps=[gap, seam]), guide=guide, parts=parts,
                     sources={tile + ".json.gz": stamp})
        row = dict(guide=deepcopy(guide), liftEvents=[survey.review(gap), {"seam": content_digest(seam)}])
        links = [dict(kind="paired_lift", forward=True, reverse=False), dict(kind="map_edge", forward=True, reverse=True)]
        proof = dict(canDepart=True, parts=[dict(reverse=True)] * 3, links=links)
        _check_lifts(route, proof, row)
        for link in links:
            with patch.dict(link, reverse=not link["reverse"]), self.assertRaises(ValueError):
                _check_lifts(route, proof, row)
        with patch.dict(boundary["right"], face=1), self.assertRaises(ValueError):
            _check_lifts(route, proof, row)
        seam["start"][0] = 1.06
        row["liftEvents"][1]["seam"] = content_digest(seam)
        with self.assertRaises(ValueError):
            _check_lifts(route, proof, row)

    def test_return_must_bind_the_same_controller_and_both_stops(self):
        gap, survey = self.fixture()
        record = survey.review(gap)
        turns = [[0, 1, 0, "乘升降机下行", "衔接"]]
        guide = dict(steps=turns, labels=["升降机"], length=2)
        parts = [dict(points=[[i, h, 0], [i+1, h, 0]], faces=[[self.tile, i+1]])
                 for i, h in ((-1, 8), (0, 0))]
        route = dict(id="hall", origin="gate", receipt=dict(map=self.tile, gaps=[gap]), guide=guide, parts=parts)
        stamp = content_digest(route)
        row = dict(original=stamp, origin="gate", guide=guide, liftEvents=[record])
        link = transfer(gap, gap["end"], gap["start"])
        proof = dict(digest=stamp, routeId="hall", canDepart=True, links=[link],
                     parts=[dict(floor=self.tile, reverse=True, anchors=[None, None])] * 2)

        def build(entry):
            trace, proofs = deepcopy(route), {"hall": deepcopy(proof)}
            apply_pickup(trace, stamp, proofs, entry)
            return trace, proofs["hall"]

        self.assertFalse(build(row)[1]["links"][0]["reverse"])
        signed = dict(row, returnRides=[return_ride(self.tile, gap, record)])
        trace, after = build(signed)
        self.assertEqual(after["links"], [dict(link, reverse=True)])
        self.assertEqual(after["parts"], proof["parts"])
        self.assertEqual(trace["guide"], route["guide"])
        check_connection(after, content_digest(trace), trace)
        for stamps in ([], [None], ["a"*64], signed["returnRides"] * 2):
            with self.assertRaises(ValueError):
                build(dict(row, returnRides=stamps))
        with patch.dict(record, index=4), self.assertRaises(ValueError):
            build(signed)
        for extra in (dict(forwardOnly=True), dict(firstVisit=True), dict(frameOffset=[0, 0, 0])):
            with self.assertRaises(ValueError):
                return_ride(self.tile, dict(gap, **extra), record)

    def test_only_the_verified_ladder_stances_can_be_used_both_ways(self):
        from scripts.connection_proofs import return_climb

        gap = dict(reason="ladder", end=[0, 0, 0], start=[1, 8, 0], ladder=dict(
            scene=self.tile, part="steps_01", entity=192, model="steps", registration=[21, 0, 2, 3], up=True))
        survey = dict(call=5, model="0"*64, scene="1"*64, event="2"*64,
                      points=[[0, 0, 0], [1, 8, 0], [0, .2, 0], [1, 8, 1.4]])
        ascent = return_climb(self.tile, gap, survey)
        back = dict(gap, end=gap["start"], start=gap["end"], ladder=dict(gap["ladder"], up=False))
        self.assertNotEqual(return_climb(self.tile, back, survey), ascent)
        for i, other in enumerate(([0, 0, .3], [1, 8, .3], [0, .24, 0], [1, 8, 1.46])):
            changed = deepcopy(survey)
            changed["points"][i] = other
            with self.assertRaises(ValueError):
                return_climb(self.tile, back, changed)
        with self.assertRaises(ValueError):
            return_climb(self.tile, dict(gap, forwardOnly=True), survey)
        with patch.dict(gap["ladder"], shadedExit=True), self.assertRaises(ValueError):
            return_climb(self.tile, gap, survey)

    def test_ladder_belongs_to_the_tile_touching_both_stances(self):
        from scripts.connection_proofs import ladder_tile, return_climb

        tile = "m60_38_49_00"
        face = ["n60_38_49_00_384900.hkx", 1]
        trace = dict(receipt=dict(map="m60_38_48_00"), parts=[dict(faces=[face]), dict(faces=[face])])
        self.assertEqual(ladder_tile(trace, 0), tile)
        actor = dict(scene="m60_19_24_01", part=tile + "-steps_01", entity=192,
                     model="steps", registration=[42, 3, 41, 43], up=True)
        gap = dict(reason="ladder", end=[0, 0, 0], start=[1, 8, 0], ladder=actor)
        survey = dict(scene="a"*64, model="b"*64, event="c"*64, call=2,
                      points=[[0, 0, 0], [1, 8, 0], [0, 0, 0], [1, 8, 0]])
        self.assertEqual(len(return_climb(tile, gap, survey)), 64)
        for change in (dict(scene="m60_18_24_01"), dict(part="m60_38_48_00-steps_01"), dict(part="steps_01")):
            with patch.dict(actor, change), self.assertRaises(ValueError):
                return_climb(tile, gap, survey)
        trace["parts"][1]["faces"] = [["n60_38_48_00_384800.hkx", 2]]
        with self.assertRaises(ValueError):
            ladder_tile(trace, 0)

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

    def test_unlisted_wheel(self):
        gap = dict(reason="event_lift", detail="墓地", cue="踏板", mechanism=dict(kind="wheel", frames=[170, 836]))
        guide = dict(length=2, steps=[[0, 1, 0, "乘大水车到北侧墓地", "墓地", "踏板", "衔接"]])
        route = dict(id="unregistered", guide=guide, receipt=dict(map="m14_00_00_00", gaps=[gap]),
                     parts=[dict(points=[[1, h, 0], [0, h, 0]]) for h in (8, 0)])
        row = dict(guide=deepcopy(guide), liftEvents=[dict(wheel=content_digest(gap))])
        proof = dict(canDepart=True, parts=[dict(reverse=True), dict(reverse=True, anchors=["d74fb9b6afa06ee2ccb97af6"])],
                     links=[dict(kind="event_lift", forward=True, reverse=False)])
        with self.assertRaisesRegex(ValueError, "Unverified cemetery paddle"):
            _check_lifts(route, proof, row)
