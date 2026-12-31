"""Bind separate crossing instructions to the exact landings that were replayed.
逐项核对实测落脚点及分栏保存的过渡指引。
"""
from copy import deepcopy
from unittest import TestCase, main
from unittest.mock import patch

from scripts import surveyed_pickups as pickups
from scripts.snapshot_reader import content_digest


class RiverCrossings(TestCase):
    def setUp(self):
        tile, filename = 'm61_50_45_00', 'n61_50_45_00_000000.hkx'
        a, b, c, d = [2, 9, 0], [5, 5, 0], [6, 5, 0], [7, 1, 0]
        stones = dict(map=tile, kind='leap', departure=a, faces=[3, 4], digest='a' * 64,
                      legs=[dict(point=b, rise=-4, run=3, distance=5)])
        native = dict(map=tile, fromFace=4, toFace=5, flags=[20, 52], edge=5, opposite=7,
                      digest='b' * 64, depart=c, arrival=d)
        gaps = [dict(reason='stone_steps', end=a, start=b, stones=stones, detail='face east', cue='ledge'),
                dict(reason='native_transfer', end=c, start=d, transition=native, surfaceCheck=True,
                     detail='drop four metres')]
        labels = [['jump', 'face east', 'ledge', 'stop at the edge'],
                  ['drop', 'drop four metres', 'bank', 'find the river']]
        guide = dict(length=3, steps=[[i, 1, i, *label, '衔接'] for i, label in enumerate(labels)])
        parts = [dict(faces=[[filename, i]], points=points)
                 for i, points in enumerate([[[1, 9, 0], a], [b, c], [d, [8, 1, 0]]], 3)]
        self.route = dict(id='river', origin='downstream', sources={tile+'.json.gz':'b' * 64},
                          receipt=dict(gaps=gaps), guide=guide, parts=parts)
        self.proof = dict(canDepart=True, parts=[dict(reverse=True) for _ in parts],
                          links=[dict(kind=g['reason'], forward=True, reverse=False) for g in gaps])
        self.survey = dict(offsets=[[0, 0], [0, 0]], source={'fixture':'c' * 64},
                           markersDigest=content_digest(labels))
        self.row = dict(guide=deepcopy(guide), caveCrossings=self.survey)
        ends = [[left['faces'][-1], right['faces'][0]] for left, right in zip(parts, parts[1:])]
        self.claim = dict(origin='downstream', terrain=self.route['sources'], ends=ends,
                          actions=gaps, survey=self.survey)

    def test_bind_landings_and_markers_to_same_survey(self):
        seal = content_digest(self.claim)
        with patch.object(pickups, '_CAVE_SURVEYS', {seal}), self.assertRaises(ValueError):
            pickups._rebuild(self.route, self.row, self.proof)
        with patch.object(pickups, '_RIVER_SURVEYS', {seal}):
            self.assertEqual(pickups._rebuild(self.route, self.row, self.proof), self.proof)
            for guide in [self.row['guide'], self.route['guide']]:
                guide['steps'][1][6] = 'modified cue'
            with self.assertRaises(ValueError):
                pickups._rebuild(self.route, self.row, self.proof)

    def test_reject_projection_drift_even_with_a_registered_claim(self):
        self.claim['actions'][1]['transition']['arrival'] = [7.07, 1, 0]
        with patch.object(pickups, '_RIVER_SURVEYS', {content_digest(self.claim)}), self.assertRaises(ValueError):
            pickups._rebuild(self.route, self.row, self.proof)


if __name__ == '__main__':
    main()
