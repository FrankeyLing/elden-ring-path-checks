"""Accept only the measured low step between the original endpoints.
仅允许在原有起点和终点之间换用已核实的低跨步。
"""
from copy import deepcopy
from unittest import TestCase, main
from unittest.mock import patch

from scripts import pickup_detours, surveyed_pickups as pickups
from scripts.snapshot_reader import content_digest


class CrossingDetour(TestCase):
    def setUp(self):
        name, tile = 'n60_36_54_00_365400.hkx', 'm60_36_54_00'
        first, last = [.5, 1, 1], [4.5, 1, 1]
        start, end = [1.95, 1, 1], [3.05, 1, 1]
        edge = dict(map=tile, fromFace=1, toFace=4, flags=[20, 20], edge=9, opposite=7,
                    digest='a' * 64, depart=[2, 1, 1], arrival=[3, 1, 1])
        step = dict(reason='native_transfer', transition=edge, end=start, start=end, distance=1.1,
                    horizontal=1.1, height=0, detail='cross east', surfaceCheck=True)
        def part(index, a, b):
            return dict(faces=[[name, index]], points=[a, b], trace=[a, b], joins=[])
        faces = [[[x, 1, 0], [x+2, 1, 0], [x+2, 1, 2], [x, 1, 2]] for x in [0, 3]]
        parts = [part(1, first, start), part(4, end, last)]
        anchors = [['a'*24, 'b'*24], ['c'*24, 'd'*24]]
        self.proof = dict(canDepart=True, links=[dict(kind='native_transfer', forward=True, reverse=True)],
                          parts=[dict(anchors=list(a), reverse=True) for a in anchors])
        route = dict(id='detour', sources={tile+'.json.gz':edge['digest']}, guide=dict(length=4),
                     parts=[part(1, first, [1, 1, 2]), part(4, [3, 3, 2], last)],
                     receipt=dict(gaps=[dict(reason='native_transfer', transition=deepcopy(edge))]))
        guide = dict(length=2, relief=0, steps=[[0, 1, 0, 'east', step['detail'], 'bank', 'stop', '衔接']])
        survey = dict(faceBase=0, faces=faces)
        self.detour = dict(parts=parts, anchors=anchors, steps=[step], surveys=[survey])
        self.route = route
        self.row = dict(original='f'*64, guide=guide, priorMeters=4, stepDetour=self.detour)

    def test_ridge_permission_requires_the_original_cliff_and_full_roster(self):
        self.route['origin'] = 'grace_altus_plateau_main_rampartside_path'
        self.detour.update(pairedSteps=True, adjoining={})
        prior = self.route['receipt']['gaps']
        steps = self.detour['steps'] * 2
        with self.assertRaisesRegex(ValueError, 'Changed Rampartside Path crossing'):
            pickup_detours._rampart_bypass(self.route, self.row, prior, steps)
        with self.assertRaisesRegex(ValueError, 'Changed Rampartside Path pickup roster'):
            pickups.register_pickups({'walk-test': self.row}, {}, {})
        self.detour['pairedSteps'] = False
        with self.assertRaisesRegex(ValueError, 'Changed Rampartside Path crossing'):
            pickup_detours._rampart_bypass(self.route, self.row, prior, steps)
        del self.detour['pairedSteps']
        self.assertFalse(pickup_detours._rampart_bypass(self.route, self.row, prior, steps))

    def test_stormhill_must_not_borrow_the_rampart_roster(self):
        self.detour.update(pairedSteps=True, adjoining={})
        self.row["origin"] = "grace_limgrave_stormhill_warmasters_shack"
        self.route["origin"] = self.row["origin"]
        with self.assertRaisesRegex(ValueError, "Changed Stormhill pickup roster"):
            pickups.register_pickups({"walk-test": self.row}, {}, {})
        with self.assertRaises(ValueError):
            pickup_detours._rampart_bypass(self.route, self.row, self.route["receipt"]["gaps"], self.detour["steps"] * 3)
        self.route["origin"] = "unknown"
        with self.assertRaisesRegex(ValueError, "Unregistered stepping stone route"):
            pickup_detours._rampart_bypass(self.route, self.row, self.route["receipt"]["gaps"], self.detour["steps"] * 3)

    def test_descent_requires_the_signed_native_route_and_entire_roster(self):
        self.detour.update(oneWayDrop=True, adjoining={})
        with self.assertRaisesRegex(ValueError, "Changed one-way drop roster"):
            pickups.register_pickups({"walk-test": self.row}, {}, {})
        with self.assertRaisesRegex(ValueError, "Unregistered neighbouring tile"):
            pickups._rebuild(self.route, self.row, self.proof)

    def seals(self):
        return {content_digest(['detour', self.row['original'], self.row['guide'], self.detour])}

    def test_recompute_link_and_reject_unregistered_words(self):
        with patch.object(pickup_detours, '_LOW_CROSSINGS', self.seals()):
            route = deepcopy(self.route)
            proof = pickups._rebuild(route, self.row, self.proof)
            self.assertEqual(route['parts'], self.detour['parts'])
            self.assertTrue(proof['links'][0]['reverse'])
            self.row['guide']['steps'][0][3] = 'west'
            with self.assertRaises(ValueError):
                pickups._rebuild(self.route, self.row, self.proof)

    def test_changed_endpoint_or_forbidden_return_never_moves_the_player(self):
        mutations = [(self.detour['anchors'][0], 0, 'e'*24),
                     (self.proof['links'][0], 'reverse', False),
                     (self.row['guide'], 'length', 3),
                     (self.detour['steps'][0]['transition'], 'flags', [20, 52])]
        for obj, name, value in mutations:
            old = obj[name]
            try:
                obj[name] = value
                original = deepcopy(self.route)
                with self.subTest(field=name), patch.object(pickup_detours, '_LOW_CROSSINGS', self.seals()):
                    with self.assertRaises(ValueError):
                        pickups._rebuild(self.route, self.row, self.proof)
                    self.assertEqual(self.route, original)
            finally:
                obj[name] = old


    def test_adjoining_tile_must_be_signed_and_crossed(self):
        tile = 'm60_36_54_00.json.gz'
        original = self.route['sources'][tile]
        prior = self.route['receipt']['gaps']
        steps = self.detour['steps']

        def verify(reseal=True):
            if not reseal:
                return pickup_detours._verified_sources(self.route, self.row, prior, steps)
            with patch.object(pickup_detours, '_ADJOINING_CROSSINGS', self.seals()):
                return pickup_detours._verified_sources(self.route, self.row, prior, steps)

        self.detour['adjoining'] = {}
        self.assertEqual(verify(), {tile: original})
        self.detour['adjoining'] = {tile: 'b' * 64}
        with self.assertRaises(ValueError):
            verify()
        for name in ('m61_36_55_00', 'm60_36_55_10', 'm60_36_57_00', 'm60_36_55_00'):
            self.detour['adjoining'] = {name + '.json.gz': 'b' * 64}
            with self.subTest(tile=name), self.assertRaises(ValueError):
                verify()
        self.detour['parts'][0]['faces'].append(['n60_36_55_00_365500.hkx', 5])
        self.assertEqual(verify(), {tile: original, 'm60_36_55_00.json.gz': 'b' * 64})
        with patch.object(pickup_detours, '_ADJOINING_CROSSINGS', self.seals()):
            self.detour['adjoining']['m60_36_55_00.json.gz'] = 'c' * 64
            with self.assertRaises(ValueError):
                verify(reseal=False)

    def test_directed_drop_does_not_enable_a_return(self):
        step = self.detour['steps'][0]
        edge = step['transition']
        edge.update(flags=[20, 52], arrival=[3, -1, 1])
        self.proof['links'][0]['reverse'] = False
        self.route['receipt']['gaps'][0]['transition']['flags'] = [20, 52]
        step.update(detail='单向下落', height=-2, distance=2.28)
        self.row['guide']['steps'][0][4] = step['detail']
        step['start'][1] = self.route['parts'][-1]['points'][-1][1] = -1
        self.row['guide']['relief'] = 2
        for point in self.detour['surveys'][0]['faces'][1]:
            point[1] = -1
        with patch.object(pickup_detours, '_LOW_CROSSINGS', self.seals()):
            proof = pickups._rebuild(deepcopy(self.route), self.row, self.proof)
            self.assertFalse(proof['links'][0]['reverse'])
        for target, field, change in [
                (step, 'surfaceCheck', False), (edge, 'arrival', [3, -1.3, 1]),
                (step, 'detail', '随时返回'), (edge, 'flags', [20, 20]),
                (self.detour['surveys'][0], 'faceBase', 1), (self.proof['links'][0], 'reverse', True)]:
            old = target[field]
            try:
                target[field] = change
                with self.subTest(field=field), patch.object(pickup_detours, '_LOW_CROSSINGS', self.seals()):
                    with self.assertRaises(ValueError):
                        pickups._rebuild(deepcopy(self.route), self.row, self.proof)
            finally:
                target[field] = old


class SharedApproaches(TestCase):
    def test_gate_group_binds_every_action_and_both_directions(self):
        from types import SimpleNamespace
        from scripts.walk_restrictions import _shared_paths

        ids, gate = ["bank", "cave"], "flag:99"
        entries = [{"access": dict(level="walk", routeId=k, origin="well"),
                    "position": dict(layer="M10")} for k in [*ids, "ungated"]]
        catalog = {"sources": [{"sites": entries}]}
        proofs = {k: dict(routeId=k, canDepart=True,
                          parts=[dict(reverse=True, anchors=["a", "b"]), dict(reverse=True, anchors=["c"])],
                          links=[dict(kind="switch_door", forward=True, reverse=True)]) for k in ids}
        marks = [[gate, 1, 2], [gate, 2, 1]]
        rules = dict(gates={k: [gate] for k in ids}, thresholds={k: marks for k in ids}, terrain={}, oneWay=[])
        paths = [[1], []]
        record = dict(scope="threshold", gate=gate, paths=paths,
                      evidence=content_digest([[[k, proofs[k], marks] for k in ids], paths]))
        review = SimpleNamespace(shared_paths={"well": record})

        def build():
            return _shared_paths(review, catalog, rules, proofs=proofs)

        self.assertEqual(build(), {"well": {"keys": ids, "paths": paths}})
        for row, change in [(record, {"paths": [[], []]}), (record, {"gate": "other"}),
                            (proofs["bank"]["links"][0], {"reverse": False}),
                            (proofs["bank"]["parts"][0], {"anchors": ["a", "x"]}),
                            (rules["thresholds"], {"bank": marks[:1]}),
                            (rules["thresholds"], {"bank": [[gate, 0, 1], [gate, 1, 0]]}),
                            (rules["gates"], {"bank": ["unrelated"]}),
                            (rules, {"terrain": {"cave": "crater"}}), (rules, {"oneWay": ["bank"]})]:
            with patch.dict(row, change), self.assertRaises(ValueError):
                build()


    def test_reversible_group_rejects_changed_permissions_even_with_a_new_receipt(self):
        from types import SimpleNamespace
        from scripts.walk_restrictions import _shared_paths

        ids, paths = ["bank", "cave"], [[1], []]
        sites = [{"access": dict(level="walk", routeId=k, origin="pool"),
                  "position": dict(layer="M00")} for k in ids]
        catalog = {"sources": [{"sites": sites}]}
        proofs = {k: dict(routeId=k, canDepart=True,
                          parts=[dict(reverse=True), dict(reverse=True)],
                          links=[dict(forward=True, reverse=True)]) for k in ids}
        rules = dict(gates={}, terrain={}, oneWay=[])
        receipts = [[k, proofs[k], None] for k in ids]
        group = dict(scope="reversible", paths=paths, evidence=content_digest([receipts, paths]))
        review = SimpleNamespace(pickups={}, shared_paths={"pool": group})

        def build():
            return _shared_paths(review, catalog, rules, proofs=proofs)

        self.assertEqual(build(), {"pool": {"keys": ids, "paths": paths}})
        with patch.dict(group, {"paths": [[], []]}), self.assertRaises(ValueError):
            build()
        for row, change in [(proofs["bank"], {"canDepart": False}),
                            (proofs["cave"]["parts"][1], {"reverse": False}),
                            (proofs["bank"]["links"][0], {"reverse": False}),
                            (proofs["cave"]["links"][0], {"forward": False}),
                            (sites[1]["position"], {"layer": "M10"}),
                            (rules, {"gates": {"bank": ["flag:1"]}}),
                            (rules, {"thresholds": {"bank": [["flag:1", 0, 1]]}}),
                            (rules, {"terrain": {"cave": "intact"}}),
                            (rules, {"oneWay": ["bank"]}),
                            (rules, {"returnVia": {"cave": ["bank"]}})]:
            with patch.dict(row, change), self.assertRaises(ValueError):
                group["evidence"] = content_digest([receipts, paths])
                build()

    def test_shared_walks_bind_one_way_outlet_to_the_reachable_landing(self):
        from types import SimpleNamespace
        from scripts.walk_restrictions import _shared_paths

        keys = ["branch", "drop"]
        floor, exit_id = "woods", "exit"
        sites = [{"access": dict(level="walk", routeId=k, origin=floor),
                  "position": dict(layer="M01")} for k in keys]
        catalog = {"sources": [{"sites": sites}]}
        rules = {"gates": {}, "terrain": {}, "oneWay": ["drop"], "returnVia": {"drop": [exit_id]}}
        tail = dict(floor=floor, reverse=True, anchors=["ledge", "site"])
        before = dict(floor=floor, reverse=True, anchors=["start", "rim"])
        proofs = {"branch": dict(routeId="branch"), "drop": dict(
            routeId="drop", canDepart=True, parts=[before, tail], links=[{"reverse": False}])}
        outlets = {floor: {(floor, "ledge"): {exit_id}}}
        paths = [[], [0]]
        receipts = [[k, proofs[k], None, k == "drop", rules["returnVia"].get(k)] for k in keys]
        receipt = content_digest([receipts, [[exit_id, "signed"]], paths])
        record = dict(scope="outlet", paths=paths, evidence=receipt)
        review = SimpleNamespace(pickups={}, shared_paths={floor: record})

        def build():
            return _shared_paths(review, catalog, rules, proofs=proofs, outlets=outlets)

        with patch.dict("scripts.walk_restrictions._PICKUP_OUTLETS", {exit_id: "signed"}):
            self.assertEqual(build(), {floor: {"keys": keys, "paths": paths}})
            for row, change in [(record, {"scope": "catalog"}), (record, {"paths": [[], []]}),
                                (outlets, {floor: {(floor, "rim"): {exit_id}}}),
                                (outlets, {floor: {("elsewhere", "ledge"): {exit_id}}}),
                                (rules, {"returnVia": {"drop": ["unknown"]}}),
                                (rules, {"thresholds": {exit_id: [["flag:1", 0, 1]]}}),
                                (rules, {"terrain": {"drop": "crater"}}),
                                (rules, {"gates": {"branch": ["flag:1"]}}),
                                (tail, {"anchors": ["ledge", "other"]})]:
                with patch.dict(row, change), self.assertRaises(ValueError):
                    build()

    def test_mixed_outlets_recompute_return_choices_and_their_landing(self):
        from types import SimpleNamespace
        from scripts.walk_restrictions import _shared_paths

        floor, road = "m61", "exit"
        keys = ["branch", "drop"]
        sites = [{"access": dict(origin="west", routeId=k, level="walk"), "position": dict(layer="M10")}
                 for k in keys]
        catalog = {"sources": [{"sites": sites}]}
        exits = {"west": {(floor, "rock"): {road}}}
        before = dict(floor=floor, anchors=["start", "rim"], reverse=True)
        after = dict(floor=floor, anchors=["rock", "wall"], reverse=True)
        proofs = {
            "branch": dict(routeId="branch", canDepart=True, parts=[dict(before, anchors=["start", "rock"])]),
            "drop": dict(routeId="drop", canDepart=True, parts=[before, after], links=[{"reverse": False}]),
        }
        rules = dict(terrain={}, gates={}, returns={}, oneWay=["drop"], returnVia={"drop": ["branch", road]})
        paths = [[], [0]]
        pickups = {"drop": {"branchRoster": ["branch", "drop"]}}
        records = [[k, proofs[k], pickups.get(k), k == "drop", rules["returnVia"].get(k)] for k in keys]
        record = dict(scope="mixedOutlet", paths=paths, evidence=content_digest([records, [[road, "signed"]], paths]))
        review = SimpleNamespace(pickups=pickups, shared_paths={"west": record})

        def rebuild():
            return _shared_paths(review, catalog, rules, proofs=proofs, outlets=exits)

        with patch.dict("scripts.walk_restrictions._PICKUP_OUTLETS", {road: "signed"}):
            self.assertEqual(rebuild(), {"west": {"keys": keys, "paths": paths}})
            for target, changes in [
                (pickups, {"drop": {}}), (pickups, {"drop": {"branchRoster": ["drop"]}}),
                (exits, {"west": {(floor, "rim"): {road}}}), (exits, {"west": {("other", "rock"): {road}}}),
                (rules, {"gates": {road: ["flag:1"]}}), (rules, {"returns": {road: ["back"]}}),
                (rules, {"returnVia": {"drop": [road]}}), (rules, {"returnVia": {"drop": ["branch"]}}),
                (record, {"scope": "catalog"}), (record, {"scope": "outlet"}), (record, {"paths": [[], []]}),
                (after, {"anchors": ["other", "wall"]}),
            ]:
                with patch.dict(target, changes), self.assertRaises(ValueError):
                    rebuild()

    def test_nokron_guarded_outlet_checks_victory_before_accepting_the_exit(self):
        from types import SimpleNamespace
        from scripts.walk_restrictions import _shared_paths, _PICKUP_OUTLETS

        origin, floor = "grace_nokron_eternal_city", "m12_07_00_00"
        drop, outlet = "walk-e8e24b0de237a9", "grace-3fcfa9d8593b75"
        keys, paths, gates = ["branch", drop], [[], [0]], ["flag:12020850"]
        sites = [{"access": dict(level="walk", routeId=k, origin=origin),
                  "position": dict(layer="M01")} for k in keys]
        catalog = {"sources": [{"sites": sites}]}
        rules = {"gates": {outlet: gates}, "terrain": {}, "oneWay": [drop], "returnVia": {drop: [outlet]}}
        tail = dict(floor=floor, reverse=True, anchors=["ledge", "site"])
        before = dict(floor=floor, reverse=True, anchors=["start", "rim"])
        proofs = {"branch": dict(routeId="branch"), drop: dict(
            routeId=drop, canDepart=True, parts=[before, tail], links=[{"reverse": False}])}
        outlets = {origin: {(floor, "ledge"): {outlet}}}
        receipts = [[k, proofs[k], None, k == drop, rules["returnVia"].get(k)] for k in keys]
        bound = [[outlet, _PICKUP_OUTLETS[outlet], gates]]
        record = dict(scope="guardedOutlet", paths=paths, evidence=content_digest([receipts, bound, paths]))
        review = SimpleNamespace(pickups={}, shared_paths={origin: record})

        def build():
            return _shared_paths(review, catalog, rules, proofs=proofs, outlets=outlets)

        self.assertEqual(build(), {origin: {"keys": keys, "paths": paths}})
        for row, change in [(rules, {"gates": {}}), (rules, {"gates": {outlet: ["flag:12020851"]}}),
                            (rules, {"thresholds": {outlet: []}}), (rules, {"terrain": {outlet: "crater"}}),
                            (rules, {"returns": {outlet: True}}), (rules, {"returnVia": {drop: ["branch"]}}),
                            (record, {"scope": "outlet"}), (tail, {"anchors": ["different", "site"]}),
                            (outlets, {origin: {("other", "ledge"): {outlet}}})]:
            with patch.dict(row, change), self.assertRaises(ValueError):
                build()

    def test_full_group_keeps_isolated_and_unchanged_routes(self):
        from types import SimpleNamespace
        from scripts.walk_restrictions import _shared_paths

        keys = ["branch", "drop", "no-exit", "open"]
        proofs = {k: {"routeId": k, "canDepart": True} for k in keys}
        sites = [{"access": dict(level="walk", routeId=k, origin="pipe"),
                  "position": dict(layer="M00")} for k in keys]
        catalog = {"sources": [{"sites": sites}]}
        rules = {"gates": {}, "terrain": {}, "oneWay": keys[:3], "returnVia": {"branch": ["drop"]}}
        records = {"drop": {"origin": "pipe"}}
        paths = [[1, 3], [3], [], []]
        receipts = [[k, proofs[k], records.get(k), k in rules["oneWay"], rules["returnVia"].get(k)] for k in keys]
        record = dict(scope="catalog", paths=paths, evidence=content_digest(receipts))
        review = SimpleNamespace(pickups=records, shared_paths={"pipe": record})

        def build():
            return _shared_paths(review, catalog, rules, proofs=proofs)

        self.assertEqual(build(), {"pipe": {"keys": keys, "paths": paths}})
        with self.assertRaises(ValueError):
            _shared_paths(review, catalog, rules)
        for row, change in [(proofs["open"], {"canDepart": False}), (rules, {"oneWay": keys[:2]}),
                            (rules, {"thresholds": {"open": [["seal", 1, 2]]}}),
                            (rules, {"returnVia": {"branch": ["no-exit"]}}),
                            (sites[2]["access"], {"level": "recorded"}), (record, {"scope": "other"})]:
            with patch.dict(row, change), self.assertRaises(ValueError):
                build()

    def test_revalidate_helpers_and_access(self):
        from types import SimpleNamespace
        from scripts.walk_restrictions import _shared_paths

        rows = [["drop", {"origin": "hall"}], ["ramp", {"origin": "hall"}]]
        profile = {"paths": [[1], []], "evidence": content_digest(rows)}
        review = SimpleNamespace(pickups=dict(rows), shared_paths={"hall": profile})
        sites = [{"access": dict(level="walk", routeId=k, origin="hall"),
                  "position": dict(layer="M10")} for k, _ in rows]
        catalog = {"sources": [{"sites": sites}]}
        rules = {"gates": {}, "terrain": {}, "oneWay": ["drop"], "returnVia": {"drop": ["ramp"]}}
        self.assertEqual(_shared_paths(review, catalog, rules),
                         {"hall": {"keys": ["drop", "ramp"], "paths": [[1], []]}})
        for change in (dict(oneWay=[]), dict(returnVia={}), dict(terrain={"ramp": "crater"}),
                       dict(gates={"drop": ["lock"]}), dict(thresholds={"drop": [["key", 1, 2]]})):
            with self.assertRaises(ValueError):
                _shared_paths(review, catalog, rules | change)
        for invalid in ([], False, {"hall": None}, {"hall": {"paths": []}}):
            with patch.object(review, "shared_paths", invalid), self.assertRaises(ValueError):
                _shared_paths(review, catalog, rules)
        for bad in ([0], [2], [1, 1], [-1], [True]):
            with patch.dict(profile, paths=[bad, []]), self.assertRaises(ValueError):
                _shared_paths(review, catalog, rules)
        for row, key in ((profile, "evidence"), (sites[1]["position"], "layer"), (rows[0][1], "origin")):
            with patch.dict(row, {key: "other"}), self.assertRaises(ValueError):
                _shared_paths(review, catalog, rules)


class SluiceDetour(TestCase):
    def test_reject_partial_roster(self):
        with self.assertRaisesRegex(ValueError, 'Changed Starfall sluice roster'):
            pickups.register_pickups({'other': {'stepDetour': {'sluice': 1}}}, {}, {})

    def test_keep_the_lever_before_the_drop(self):
        route = dict(id='walk-0da908621ed689', parts=[],
                     origin='grace_shadow_realm_ruined_forge_starfall_past')
        detour = dict(steps=[{}, {}], anchors=[['a', 'b'], [None, None], [None, 'c']], sluice=1)
        row = dict(stepDetour=detour)
        prior = [{}, {}]
        with self.assertRaisesRegex(ValueError, 'Unregistered sluice'):
            pickup_detours._sluice_links(route, prior, row, False)
        # Check the structural guard independently of the signed row.
        # 在单独核验行记录摘要后，检查拉杆至穿门之间的岔口限制。
        for index in (1, 2):
            copy = deepcopy(row)
            copy['stepDetour']['anchors'][index][0] = 'unexpected'
            seal = content_digest([route['id'], copy])
            with patch.object(pickup_detours, '_SLUICE_DETOURS', {seal}), self.assertRaisesRegex(
                    ValueError, 'Unregistered sluice'):
                pickup_detours._sluice_links(route, prior, copy, False)

    def test_bind_the_enemy_to_its_actual_floor(self):
        key = 'walk-11558dab66c2dc'
        stop = [143.749, 349.0585, -104.8]
        trigger = dict(actor=42020229, sites=['floor'], source='drop', stand=stop)
        guide = dict(steps=[['arrive']], labels=['ambush'])
        route = dict(id=key, receipt=dict(trigger=trigger), guide=guide,
                     parts=[{}, {}, {}, dict(points=[stop])])
        row = dict(guide=deepcopy(guide), sites={'floor': 'drop'},
                   stepDetour=dict(parts=deepcopy(route['parts'])))
        with patch.dict(pickup_detours._SLUICE_TRIGGERS, {key: content_digest(trigger)}):
            self.assertTrue(pickup_detours._sluice_trigger(route, row))
            for target, fields in [
                (trigger, dict(actor=42020205)),
                (row, dict(sites={'floor': 'other'})),
                (row['guide'], dict(steps=[['skip']])),
                (row['stepDetour']['parts'][-1], dict(points=[[0, 0, 0]])),
                (route['receipt'], dict(trigger=None)),
            ]:
                with patch.dict(target, fields):
                    self.assertFalse(pickup_detours._sluice_trigger(route, row))


if __name__ == '__main__':
    main()
