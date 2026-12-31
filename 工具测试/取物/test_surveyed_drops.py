"""Exercise the installed packer with artificial ledges and transfer indices.
使用人工构造的台沿与衔接编号验证已安装的装包程序。
"""
from copy import deepcopy
from math import dist
import unittest

from scripts.snapshot_reader import content_digest
from scripts.surveyed_pickups import _ground_events


class SurveyedDrop(unittest.TestCase):
    def setUp(self):
        a, b = [-0.5, 3, 0], [2.5, 0, 0]
        t = dict(map='tile', fromFace=103, toFace=106, edge=10, opposite=14,
                 depart=[0, 3, 0], arrival=[2, 0, 0], flags=[20, 52], digest='a' * 64)
        self.gap = dict(end=a, start=b, distance=dist(a, b), horizontal=3, height=-3,
                        transition=t, reason='native_transfer', detail='单向下落')
        self.route = dict(id='example', receipt=dict(gaps=[self.gap]),
                          parts=[dict(faces=[['file', 3]], points=[[-1, 3, 0], a]),
                                 dict(faces=[['file', 6]], points=[b, [3, 0, 0]])],
                          sources={'tile.json.gz': t['digest']},
                          guide=dict(steps=[[0, 1, 0, '落下', self.gap['detail'], '衔接']]))
        self.proof = dict(canDepart=True, parts=[dict(reverse=True), dict(reverse=True)],
                          links=[dict(kind='native_transfer', forward=True, reverse=False)])
        self.event = dict(kind='native_transfer', reverse=False, action=content_digest(self.gap),
                          faceBase=100, faces=[
                              [[-1, 3, -1], [0, 3, -1], [0, 3, 1], [-1, 3, 1]],
                              [[2, 0, -1], [3, 0, -1], [3, 0, 1], [2, 0, 1]]])

    def test_measured_drop(self):
        before = deepcopy(self.route)
        self.assertEqual(_ground_events(self.route, self.proof, [self.event]), [self.event])
        self.assertEqual(self.route, before)
        with self.assertRaises(ValueError):
            _ground_events(self.route, self.proof)

    def test_wrong_terrain_or_direction(self):
        transition = self.gap['transition']
        for obj, key, value in (
            (self.event, 'faceBase', 101), (transition, 'toFace', 105),
            (transition, 'edge', 14), (transition, 'digest', 'b' * 64),
            (transition, 'flags', [20, 20]), (transition, 'arrival', [2.01, 0, 0]),
            (transition, 'depart', [0, 3, 1]), (self.gap, 'surfaceCheck', True),
            (self.proof['links'][0], 'reverse', True), (self.proof, 'canDepart', False),
            (self.route['guide']['steps'][0], 4, 'return'),
            (self.event['faces'][1], 0, [2, 1, -1]),
        ):
            with self.subTest(key=key), self.assertRaises(ValueError):
                prior = obj.get(key) if isinstance(obj, dict) else obj[key]
                try:
                    obj[key] = value
                    _ground_events(self.route, self.proof, [self.event])
                finally:
                    if prior is None:
                        obj.pop(key)
                    else:
                        obj[key] = prior


if __name__ == '__main__':
    unittest.main()
