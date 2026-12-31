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


if __name__ == '__main__':
    main()
