"""Check reversible approaches without moving the published endpoints.
验证双向接近路线，同时保留已发布的起点和终点。
"""
from copy import deepcopy
from unittest import TestCase, main
from unittest.mock import patch

from scripts import surveyed_pickups as pickups
from scripts.snapshot_reader import content_digest


class SupportedApproach(TestCase):
    def test_whole_segment_must_lie_on_the_face(self):
        face = [[0, 1, 0], [3, 1, 0], [3, 1, 3], [2, 1, 3], [2, 1, 1],
                [1, 1, 1], [1, 1, 3], [0, 1, 3]]
        start, end = [.5, 1, 2], [2.5, 1, 2]
        self.assertTrue(pickups._projected_stance(face, start))
        self.assertTrue(pickups._projected_stance(face, end))
        self.assertFalse(pickups._supported_approach(face, start, end, end))
        self.assertTrue(pickups._supported_approach(face, [.5, 1, .5], [2.5, 1, .5], [2.5, 1, .5]))
        self.assertFalse(pickups._supported_approach(face, [.5, 1.01, .5], [2.5, 1, .5], [2.5, 1, .5]))

    def test_two_short_approaches_require_an_exact_pair_of_native_edges(self):
        file = 'n61_50_45_00_000000.hkx'
        a, b = [1, 1, 1], [4, 1, 1]
        t = dict(map='m61_50_45_00', fromFace=31, toFace=35, flags=[20, 20], edge=9, opposite=7,
                 digest='d'*64, depart=[2, 1, 1], arrival=[3, 1, 1])
        gap = dict(reason='native_transfer', end=a, start=b, distance=3, horizontal=3, height=0,
                   transition=t, detail='east')
        route = dict(id='river', sources={t['map']+'.json.gz':t['digest']}, receipt=dict(gaps=[gap]),
                     parts=[dict(faces=[[file, 1]], points=[[.5, 1, 1], a]),
                            dict(faces=[[file, 5]], points=[b, [5, 1, 1]])],
                     guide=dict(steps=[[0, 1, 0, 'cross', 'east', 'bank', 'stop', '衔接']]))
        proof = dict(canDepart=True, parts=[dict(reverse=True), dict(reverse=True)],
                     links=[dict(kind='native_transfer', forward=True, reverse=True)])
        faces = [[[i, 1, 0], [i+2, 1, 0], [i+2, 1, 2], [i, 1, 2]] for i in [0, 3]]
        survey = dict(faces=faces, faceBase=30, stances=[[1.95, 1, 1], [3.05, 1, 1]])
        bind = [dict(approachSurvey=survey)]
        with self.assertRaises(ValueError):
            pickups._ground_events(route, proof, bind)
        original = deepcopy(route)
        with patch.object(pickups, '_APPROACH_SURVEYS', {content_digest([gap, survey])}):
            event, = pickups._ground_events(route, proof, bind)
            self.assertTrue(event['reverse'])
            self.assertEqual(route, original)
            survey['faceBase'] = 0
            with self.assertRaises(ValueError):
                pickups._ground_events(route, proof, bind)
        survey['faceBase'] = 30
        t['flags'] = [20, 52]
        with patch.object(pickups, '_APPROACH_SURVEYS', {content_digest([gap, survey])}), self.assertRaises(ValueError):
            pickups._ground_events(route, proof, bind)


if __name__ == '__main__':
    main()
