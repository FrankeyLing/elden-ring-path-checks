"""Check measured one-way stone jumps with a synthetic two-floor map.
用两层人工地图核对实测石阶跳跃的单向许可。
"""
from copy import deepcopy
from unittest import TestCase, main
from unittest.mock import patch

from scripts import surveyed_pickups as pickups
from scripts.snapshot_reader import content_digest


class StoneSurvey(TestCase):
    def setUp(self):
        self.tile = 'm01_02_03_04'
        self.file = 'n01_02_03_04_000100.hkx'
        a, b = [0, 4, 0], [3, 0, 0]
        action = ['jump', 'step off the edge', 'land on the path', 'turn left']
        stone = dict(map=self.tile, part='step', kind='jump', departure=a, faces=[13, 14],
                     legs=[dict(rise=-4, run=3, distance=5, point=b)], distance=5, digest='7' * 64)
        self.gap = dict(reason='stone_steps', directions=action, end=a, start=b, stones=stone)
        self.terrain = '9' * 64
        self.route = dict(id='example', sources={self.tile + '.json.gz': self.terrain},
                          parts=[dict(faces=[[self.file, 3]], points=[[-1, 4, 0], a]),
                                 dict(faces=[[self.file, 4]], points=[b, [4, 0, 0]])],
                          guide=dict(length=2, steps=[[0, 1, 0, *action, '衔接']]),
                          receipt=dict(gaps=[self.gap]))
        self.survey = dict(check='fixture', source='4' * 64, offsets=[10, 10])
        self.seal = content_digest(dict(terrain=self.terrain, ends=[[self.file, 3], [self.file, 4]],
                                        action=content_digest(self.gap), survey=self.survey))
        self.proof = dict(canDepart=True, parts=[dict(reverse=True), dict(reverse=True)],
                          links=[dict(kind='stone_steps', forward=True, reverse=False)])
        self.events = [dict(kind='stone_steps', reverse=False, action=content_digest(self.gap),
                            survey=self.survey)]

    def test_ordinary_short_step_limits_remain_in_force(self):
        with self.assertRaises(ValueError):
            pickups._ground_events(self.route, self.proof)
        with self.assertRaises(ValueError):
            pickups._ground_events(self.route, self.proof, self.events)

    def test_exact_survey(self):
        original = deepcopy(self.route)
        with patch.object(pickups, '_STONE_SURVEYS', {self.seal}):
            self.assertEqual(pickups._ground_events(self.route, self.proof, self.events), self.events)
        self.assertEqual(self.route, original)

    def test_changed_exterior_rechecks_its_own_mesh(self):
        tile = 'm61_46_45_10'
        name = 'n61_46_45_00_464500.hkx'
        self.gap['stones']['map'] = tile
        self.route['receipt']['variant'] = True
        self.route['sources'] = {tile + '.json.gz': self.terrain}
        for part in self.route['parts']:
            part['faces'][0][0] = name
        ends = [[name, 3], [name, 4]]
        seal = content_digest(dict(terrain=self.terrain, ends=ends, action=content_digest(self.gap),
                                   survey=self.survey))
        with patch.object(pickups, '_STONE_SURVEYS', {seal}):
            pickups._stone_survey(self.route, 0, self.gap, self.survey)
            # The original landscape and a second possible mesh must both fail closed.
            # 错用原地貌或出现第二份候选地形时，均须拒收这条路线。
            stale = deepcopy(self.route)
            stale['receipt']['variant'] = False
            ambiguous = deepcopy(self.route)
            ambiguous['sources']['m61_46_45_00.json.gz'] = self.terrain
            different = deepcopy(self.route)
            different['sources'][tile + '.json.gz'] = '8' * 64
            wrong_tile = deepcopy(self.route)
            wrong_tile['parts'][0]['faces'][0][0] = 'n61_47_45_00_474500.hkx'
            for doc in (stale, ambiguous, different, wrong_tile):
                with self.assertRaises(ValueError):
                    pickups._stone_survey(doc, 0, self.gap, self.survey)


    def test_changed_survey(self):
        changes = [(self.proof['links'][0], 'reverse', True), (self.proof['links'][0], 'forward', False),
                   (self.survey, 'offsets', [10, 11]), (self.survey, 'source', '1' * 64),
                   (self.route['parts'][0]['faces'][0], 1, 2),
                   (self.route['sources'], self.tile + '.json.gz', '2' * 64),
                   (self.route['guide']['steps'][0], 4, 'unreviewed'),
                   (self.gap['stones']['legs'][0], 'distance', 5.1),
                   (self.gap['stones']['legs'][0], 'rise', -3),
                   (self.gap['stones']['legs'][0], 'run', 4)]
        with patch.object(pickups, '_STONE_SURVEYS', {self.seal}):
            for obj, key, value in changes:
                old = obj[key]
                try:
                    obj[key] = value
                    with self.subTest(key=key), self.assertRaises(ValueError):
                        pickups._ground_events(self.route, self.proof, self.events)
                finally:
                    obj[key] = old


if __name__ == '__main__':
    main()
