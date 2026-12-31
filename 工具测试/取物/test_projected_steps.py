"""Check a projected short step beside a registered ladder.
复验梯子旁短跨步的投影站位和通行方向。
"""
from math import dist
import unittest

from scripts.surveyed_pickups import _projected_stance, _ground_events


class ProjectedStep(unittest.TestCase):
    def setUp(self):
        a, b = [-0.25, 0, 0], [1.25, 0.75, 0]
        t = dict(map='tile', fromFace=103, toFace=106, edge=10, opposite=14,
                 depart=[0, 0, 0], arrival=[1, 0.75, 0], flags=[20, 20], digest='b' * 64)
        self.gap = dict(end=a, start=b, distance=dist(a, b), horizontal=1.5, height=0.75,
                        transition=t, reason='native_transfer', detail='cross', surfaceCheck=True)
        ladder = dict(end=[-1, -3, 0], start=[-1, 0, 0], reason='ladder', detail='climb',
                      ladder=dict(scene='tile', entity=2, model='model', part='model_1',
                                  registration=[1, 2, 3, 4], up=True))
        self.route = dict(id='example', receipt=dict(gaps=[ladder, self.gap]),
                          parts=[dict(faces=[['file', 2]], points=[[-2, -3, 0], ladder['end']]),
                                 dict(faces=[['file', 3]], points=[ladder['start'], a]),
                                 dict(faces=[['file', 6]], points=[b, [2, 0.75, 0]])],
                          sources={'tile.json.gz': t['digest']},
                          guide=dict(steps=[[0, 1, 0, 'up', 'climb', '衔接'], [1, 1, 0, 'step', 'cross', '衔接']]))
        self.proof = dict(canDepart=True, parts=[dict(reverse=True) for _ in range(3)],
                          links=[dict(kind='ladder', forward=True, reverse=False),
                                 dict(kind='native_transfer', forward=True, reverse=True)])
        self.step = dict(faceBase=100, faces=[
            [[-1, 0, -1], [0, 0, -1], [0, 0, 1], [-1, 0, 1], [-0.75, 0, 0]],
            [[1, 0.75, -1], [2, 0.75, -1], [2, 0.75, 1], [1, 0.75, 1]]])

    def test_mixed(self):
        events = _ground_events(self.route, self.proof, [{}, self.step])
        self.assertEqual([e['reverse'] for e in events], [False, True])
        self.assertEqual(events, _ground_events(self.route, self.proof, events))
        for missing in ([], [self.step], [self.step, {}]):
            with self.assertRaises(ValueError):
                _ground_events(self.route, self.proof, missing)

    def test_membership_and_height(self):
        face = self.step['faces'][0]
        self.assertFalse(_projected_stance(face, [-0.9, 0, 0]))
        self.assertFalse(_projected_stance(face, [-0.25, 0.001, 0]))
        self.assertFalse(_projected_stance([[0, 0, 0]] * 3, [0, 0, 0]))
        self.assertTrue(_projected_stance(face, [-0.25, 0.00099, 0]))

    def test_tampering(self):
        t = self.gap['transition']
        for obj, key, new in (
            (self.step, 'faceBase', 99), (t, 'toFace', 107), (t, 'flags', [20, 52]),
            (t, 'depart', [-1, 0, 0]), (t, 'arrival', [1, 1.2, 0]),
            (self.gap, 'distance', 2), (self.gap, 'height', 1),
            (self.gap, 'horizontal', 1.4), (self.step['faces'][1], 0, [1, 0.7, -1]),
            (self.route['guide']['steps'][1], 4, 'other'),
        ):
            prior = obj[key]
            try:
                obj[key] = new
                with self.subTest(key=key), self.assertRaises(ValueError):
                    _ground_events(self.route, self.proof, [{}, self.step])
            finally:
                obj[key] = prior


if __name__ == '__main__':
    unittest.main()
