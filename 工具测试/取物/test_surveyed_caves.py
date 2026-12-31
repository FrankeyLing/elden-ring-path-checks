"""Check one-way cave chains using two measured actions on a synthetic map.
在人工地图上用两次实测动作核对单向洞道。
"""
from copy import deepcopy
from unittest import TestCase, main
from unittest.mock import patch

from scripts import surveyed_pickups as pickups
from scripts.snapshot_reader import content_digest


class CaveCrossings(TestCase):
    def setUp(self):
        tile = 'm31_09_00_00'
        name = 'n31_09_00_00_000000.hkx'
        terrain = 'a' * 64
        a, b, c, d = [0, 5, 0], [2, 4, 0], [3, 4, 0], [6, 0, 0]
        edge = dict(map=tile, fromFace=5, toFace=6, flags=[20, 20], edge=11, opposite=12,
                    digest=terrain, depart=a, arrival=b)
        step = dict(map=tile, kind='drop', faces=[6, 7], departure=c, digest='5' * 64,
                    legs=[dict(point=d, rise=-4, run=3, distance=5)])
        first = ['cross', 'face east', 'find the floor', 'turn back']
        second = ['jump', 'drop four metres', 'land on the rock', 'check before jumping']
        gaps = [dict(reason='native_transfer', end=a, start=b, surfaceCheck=True, directions=first, transition=edge),
                dict(reason='stone_steps', end=c, start=d, stones=step, directions=second)]
        guide = dict(length=3, steps=[[0, 1, 0, *first, '衔接'], [1, 1, 0, *second, '衔接']])
        parts = [dict(faces=[[name, 5]], points=[[-1, 5, 0], a]),
                 dict(faces=[[name, 6]], points=[b, c]),
                 dict(faces=[[name, 7]], points=[d, [7, 0, 0]])]
        self.route = dict(id='example', origin='entrance', sources={tile+'.json.gz':terrain},
                          receipt=dict(gaps=gaps), guide=guide, parts=parts)
        self.proof = dict(canDepart=True, parts=[dict(reverse=True) for _ in parts],
                          links=[dict(kind='native_transfer', forward=True, reverse=True),
                                 dict(kind='stone_steps', forward=True, reverse=False)])
        survey = dict(offsets=[[0, 0], [0, 0]], source={'fixture':'b' * 64})
        self.row = dict(guide=deepcopy(guide), caveCrossings=survey)
        endpoints = [[[name, 5], [name, 6]], [[name, 6], [name, 7]]]
        self.seal = content_digest(dict(origin='entrance', terrain=self.route['sources'], ends=endpoints,
                                        actions=gaps, survey=survey))

    def test_restrict_only_the_native_return(self):
        old = deepcopy(self.route)
        with self.assertRaises(ValueError):
            pickups._rebuild(self.route, self.row, self.proof)
        self.assertEqual(self.route, old)
        with patch.object(pickups, '_CAVE_SURVEYS', {self.seal}):
            revised = pickups._rebuild(self.route, self.row, self.proof)
        self.assertTrue(self.proof['links'][0]['reverse'])
        self.assertEqual([link['reverse'] for link in revised['links']], [False, False])
        old['receipt']['gaps'][0]['forwardOnly'] = True
        self.assertEqual(self.route, old)

    def test_reject_independent_changes_without_mutation(self):
        first, second = self.route['receipt']['gaps']
        bindings = [(first['transition'], 'edge', 8), (first, 'surfaceCheck', False),
                    (self.route, 'origin', 'somewhere else'), (self.proof['links'][1], 'reverse', True),
                    (self.proof['links'][0], 'forward', False), (second['stones']['legs'][0], 'run', 2.8),
                    (self.row['caveCrossings']['offsets'][0], 1, 7), (self.row['guide'], 'length', 1)]
        with patch.object(pickups, '_CAVE_SURVEYS', {self.seal}):
            for obj, key, value in bindings:
                old = obj[key]
                try:
                    obj[key] = value
                    before = deepcopy(self.route)
                    with self.subTest(key=key), self.assertRaises(ValueError):
                        pickups._rebuild(self.route, self.row, self.proof)
                    self.assertEqual(self.route, before)
                finally:
                    obj[key] = old


    def test_grotto_keeps_the_short_step(self):
        start, end = [0, 0, 0], [0, 0, .20]
        walks = [dict(points=[start, [1, 0, 0]]) for _ in range(3)]
        walks.append(dict(points=[start, end]))
        guide = dict(length=4, steps=[[3, 0, 3, '向北', '从新起点出发，沿亮线走约 1 米。']])
        route = dict(id='test', origin=pickups._GROTTO, parts=walks, guide=guide)
        row = dict(priorMeters=4, origin=route['origin'], original='test', sites={}, guide={}, caveCrossings={})
        result = pickups._grotto_guide(route, row)
        self.assertEqual(result['length'], 3)
        self.assertIn('20 厘米', result['steps'][0][4])
        self.assertEqual(guide['length'], 4)
        self.assertEqual(guide['steps'][0][4], '从新起点出发，沿亮线走约 1 米。')
        for data, values in [(row, dict(priorMeters=3)), (route, dict(origin='elsewhere')),
                             (walks[3], dict(points=[start, start])), (walks[3], dict(points=[start, [0, 0, .24]]))]:
            with patch.dict(data, values), self.assertRaises(ValueError):
                pickups._grotto_guide(route, row)
        with self.assertRaisesRegex(ValueError, 'Changed grotto pickup roster'):
            pickups.register_pickups({'test': row}, {}, {})


if __name__ == '__main__':
    main()
