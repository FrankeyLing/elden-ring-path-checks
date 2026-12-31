"""Exercise the two consecutive jumps and their independent permissions.
核对连续两次上跳各自的通行许可。
"""
from copy import deepcopy
from unittest import TestCase, main
from unittest.mock import patch

from scripts import surveyed_pickups as pickups
from scripts.snapshot_reader import content_digest
import test_surveyed_leap as single


class ConsecutiveJumps(TestCase):
    def setUp(self):
        first = single.SurveyedLeap()
        first.setUp()
        self.route, self.row, self.proof = first.route, first.row, first.proof
        self.tile = 'm01_02_03_04'
        self.file = 'n01_02_03_04_000100.hkx'
        a, b = [4, 3, 0], [7, 4, 0]
        words = ['climb', 'jump again', 'find the path', 'turn left']
        record = dict(map=self.tile, part='ledge', kind='climb', departure=a, faces=[14, 15],
                      legs=[dict(rise=1, run=3, distance=3.16, point=b)], distance=3.16, digest='6' * 64)
        second = dict(reason='stone_steps', directions=words, end=a, start=b, stones=record)
        self.route['sources'][self.tile + '.json.gz'] = 'b' * 64
        self.route['receipt']['gaps'].append(second)
        for index, part in enumerate(self.route['parts']):
            part['faces'][0][0] = self.file
        self.route['parts'].append(dict(faces=[[self.file, 5]], points=[b, [8, 4, 0]]))
        self.route['guide']['steps'].append([1, 1, 0, *words, '衔接'])
        self.route['guide']['length'] = 3
        self.row['guide'] = deepcopy(self.route['guide'])
        self.proof['parts'].append(dict(reverse=True))
        self.proof['links'].append(dict(kind='stone_steps', forward=True, reverse=False))
        survey = dict(offsets=[10, 10], check='example', source='8' * 64)
        self.row['surveyedLeap']['stoneSurvey'] = survey
        self.seal = content_digest(dict(terrain='b' * 64, ends=[[self.file, 4], [self.file, 5]],
                                        action=content_digest(second), survey=survey))

    def test_second_jump_cannot_inherit_the_first_approval(self):
        with self.assertRaises(ValueError):
            pickups._rebuild(self.route, self.row, self.proof)
        with patch.object(pickups, '_STONE_SURVEYS', {self.seal}):
            for key, bad in [('reverse', True), ('forward', False), ('kind', 'native_transfer')]:
                proof = deepcopy(self.proof)
                proof['links'][1][key] = bad
                with self.subTest(key=key), self.assertRaises(ValueError):
                    pickups._rebuild(self.route, self.row, proof)
            checked = pickups._rebuild(self.route, self.row, self.proof)
        self.assertEqual([link['reverse'] for link in checked['links']], [False, False])
        self.assertEqual(self.proof['links'][1], checked['links'][1])
        self.assertNotIn('forwardOnly', self.route['receipt']['gaps'][1])


    def test_passage_prefix(self):
        self.route['origin'] = 'grace_hill'
        self.proof['parts'][-1].update(floor=self.tile, anchors=['a' * 24, 'b' * 24])
        row = dict(passagePrefix='grace-downhill', guide=self.route['guide'])
        actions = [{k: v for k, v in gap.items() if k not in ('detail', 'directions', 'cue', 'forwardOnly')}
                   for gap in self.route['receipt']['gaps']]
        stamp = content_digest([row['passagePrefix'], 'grace_hill', self.route['parts'][:-1], actions,
                                self.proof['links'], [self.file, 5], [7, 4, 0], self.tile, 'a' * 24])
        with self.assertRaisesRegex(ValueError, 'Changed pickup junction'):
            pickups._rebuild(self.route, row, self.proof)
        with patch.object(pickups, '_PASSAGE_PREFIXES', {stamp}):
            self.assertIs(pickups._rebuild(self.route, row, self.proof), self.proof)
            wrong = deepcopy(self.proof)
            wrong['parts'][-1]['anchors'].reverse()
            with self.assertRaisesRegex(ValueError, 'Changed pickup junction'):
                pickups._rebuild(self.route, row, wrong)
            wrong = deepcopy(self.proof)
            wrong['links'][0]['reverse'] = not wrong['links'][0]['reverse']
            with self.assertRaises(ValueError):
                pickups._rebuild(self.route, row, wrong)
            self.route['parts'][-1]['faces'][0][1] += 1
            with self.assertRaisesRegex(ValueError, 'Changed pickup junction'):
                pickups._rebuild(self.route, row, self.proof)


if __name__ == '__main__':
    main()
