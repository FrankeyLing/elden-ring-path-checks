"""Exercise one-way leap admission without using private game assets.
用人工构造的台沿测试单向上跳，不依赖私有游戏资源。
"""
from copy import deepcopy
import unittest
from unittest.mock import patch

from scripts import connection_proofs

from scripts.snapshot_reader import content_digest
from scripts.surveyed_pickups import _rebuild


class SurveyedLeap(unittest.TestCase):
    def setUp(self):
        a, b = [0, 2, 0], [3, 3, 0]
        transfer = dict(map='example', fromFace=3, toFace=4, edge=11, opposite=12,
                        flags=[20, 20], digest='a' * 64)
        cue = ['climb', 'jump', 'land', 'check']
        gap = dict(reason='native_transfer', transition=transfer, end=a, start=b,
                   surfaceCheck=True, detail=cue[1], directions=cue)
        self.route = dict(id='example', sources={'example.json.gz': transfer['digest']},
                          parts=[dict(faces=[['mesh', 3]], points=[[-1, 2, 0], a]),
                                 dict(faces=[['mesh', 4]], points=[b, [4, 3, 0]])],
                          guide=dict(length=2, steps=[[0, 1, 0, *cue, '衔接']]),
                          receipt=dict(gaps=[gap]))
        self.proof = dict(canDepart=True, parts=[dict(reverse=True) for _ in range(2)],
                          links=[dict(kind='native_transfer', forward=True, reverse=True)])
        contact = [dict(radius=0.30, clearance=2, minNormal=0.8, shoeRadius=0.17,
                        headroom=0.4, primitives=['rock'], center=p, shoe=p) for p in (a, b)]
        arc = dict(coefficients=[1.85, 2.25], footAllowance=0.15, height=2, horizontal=0.30,
                   riseRange=[1.0976, 1.1736], slices=161, vertical=True)
        tier = dict(points=[a, b], contact=contact,
                    sweeps={k: deepcopy(arc) for k in ('trace', 'floor', 'shoe')})
        self.evidence = dict(action=content_digest(gap), source='c' * 64, coefficients=[1.85, 2.25],
                             l=deepcopy(tier), h=deepcopy(tier))
        self.row = dict(guide=deepcopy(self.route['guide']), surveyedLeap=self.evidence)

    def test_only_restrict_reverse(self):
        old = deepcopy(self.route)
        new = _rebuild(self.route, self.row, self.proof)
        self.assertTrue(self.proof['links'][0]['reverse'])
        self.assertEqual(new, dict(self.proof, links=[dict(self.proof['links'][0], reverse=False)]))
        self.assertIs(self.route['receipt']['gaps'][0].pop('forwardOnly'), True)
        self.assertEqual(self.route, old)

    def test_return_requires_the_original_gap_and_the_measured_sweep(self):
        gap = self.route['receipt']['gaps'][0]
        gap['transition'].update(depart=gap['end'], arrival=gap['start'])
        self.evidence['action'] = content_digest(gap)
        self.proof['links'][0].update(meters=0, rise=1)
        sample = dict(sweep='d' * 64, peak=[1, 1.2], speed=.6)
        with patch.object(connection_proofs, '_LEDGE_RETURNS', {content_digest([gap, sample])}):
            for stamps in ([], [sample, sample], [dict(sample, speed=.61)]):
                with self.subTest(stamps=stamps), self.assertRaises(ValueError):
                    _rebuild(deepcopy(self.route), dict(self.row, returnLeaps=stamps), self.proof)
            rebuilt = _rebuild(self.route, dict(self.row, returnLeaps=[sample]), self.proof)
            self.assertEqual(rebuilt, self.proof)
            self.assertEqual(self.route['receipt']['gaps'][0]['returnLeap'], sample)

    def test_doorway_stamp_cannot_authorize_a_jump(self):
        with self.assertRaisesRegex(ValueError, 'Missing doorway survey'):
            _rebuild(self.route, dict(self.row, returnThreshold={}), self.proof)
        gap = dict(reason='stone_steps', end=[0, 0, 0], start=[1, 0, 0], stones={'kind': 'threshold'})
        stamp = dict(source='3' * 64, reverse='4' * 64)
        with patch.object(connection_proofs, '_THRESHOLD_RETURNS', {content_digest([gap, stamp])}):
            marked = dict(gap, returnThreshold=stamp)
            self.assertTrue(connection_proofs.transfer(marked, gap['end'], gap['start'])['reverse'])
            self.assertFalse(connection_proofs.transfer(gap, gap['end'], gap['start'])['reverse'])
            for changed in [dict(marked, returnThreshold={}), dict(marked, stones={'kind': 'drop'})]:
                with self.assertRaises(ValueError):
                    connection_proofs.transfer(changed, gap['end'], gap['start'])

    def test_arena_stamp_cannot_authorize_a_jump(self):
        with self.assertRaisesRegex(ValueError, 'Missing arena survey'):
            _rebuild(self.route, dict(self.row, returnArena={}), self.proof)
        gap = dict(reason='encounter_gate', end=[0, 0, 0], start=[1, 0, 0], mechanism={'kind': 'gate'})
        stamp = dict(source='3' * 64, reverse='4' * 64)
        with patch.object(connection_proofs, '_ARENA_RETURNS', {content_digest([gap, stamp])}):
            marked = dict(gap, returnArena=stamp)
            self.assertTrue(connection_proofs.transfer(marked, gap['end'], gap['start'])['reverse'])
            self.assertFalse(connection_proofs.transfer(gap, gap['end'], gap['start'])['reverse'])
            for changed in [dict(marked, returnArena={}), dict(marked, stones={'kind': 'drop'})]:
                with self.assertRaises(ValueError):
                    connection_proofs.transfer(changed, gap['end'], gap['start'])

    def test_reject_changed_survey(self):
        changes = [(self.evidence, 'action', '0' * 64), (self.row['guide'], 'length', 1),
                   (self.proof, 'canDepart', False), (self.route['parts'][1]['faces'][0], 1, 99)]
        for label in ('l', 'h'):
            tier = self.evidence[label]
            changes.extend([(tier['contact'][1], 'headroom', 0.30),
                            (tier['contact'][0], 'minNormal', 0.7), (tier['points'][0], 1, 4)])
            for arc in tier['sweeps'].values():
                changes.extend([(arc, 'slices', 159), (arc, 'riseRange', [1, 1.3]),
                                (arc, 'vertical', False), (arc, 'height', 1.5)])
        for obj, key, value in changes:
            old = obj[key]
            try:
                obj[key] = value
                with self.subTest(key=key), self.assertRaises(ValueError):
                    _rebuild(deepcopy(self.route), self.row, self.proof)
            finally:
                obj[key] = old


if __name__ == '__main__':
    unittest.main()
