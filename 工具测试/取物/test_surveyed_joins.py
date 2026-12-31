"""Check projected drop heights and forbid a reverse across an unsigned boundary.
核对投影下落高度，拒绝未经核实的反向接缝。
"""
from unittest import TestCase, main
from unittest.mock import patch

from scripts import surveyed_pickups as pickups
from scripts.snapshot_reader import content_digest


class JoinedSteps(TestCase):
    def test_intermediate_ledge_requires_two_independent_downward_steps(self):
        tile = 'm31_00_00_00'
        a, via, b = [0, 8, 0], [3, 4, 0], [6, 0, 0]
        faces = [['n31_00_00_00.hkx', i] for i in (1, 2)]
        legs = [dict(point=p, run=3, rise=-4, distance=5) for p in (via, b)]
        stones = dict(kind='drop', map=tile, part='rock', digest='a'*64, distance=10, departure=a,
                      faces=[1, None, 2], legs=legs)
        gap = dict(stones=stones, end=a, start=b, detail='jump', cue='rock')
        line = ['down', 'jump', 'rock', 'stop']
        route = dict(id='cave', sources={tile + '.json.gz': 'terrain'},
                     parts=[dict(points=[p], faces=[f]) for p, f in zip((a, b), faces)],
                     guide=dict(steps=[[0, 0, 0, *line, '衔接']]))
        survey = dict(offsets=[0, 0], instructions=line, ledge=dict(face=None, point=via))
        stamp = content_digest(dict(terrain='terrain', ends=faces, action=content_digest(gap), survey=survey))
        with patch.object(pickups, '_STONE_SURVEYS', {stamp}):
            self.assertEqual(pickups._stone_survey(route, 0, gap, survey), survey)
            for change in [dict(instructions=line[::-1]), dict(ledge=dict(face=0, point=via)),
                           dict(ledge=dict(face=None, point=b)), dict(offsets=[0, 1])]:
                with self.assertRaises(ValueError):
                    pickups._stone_survey(route, 0, gap, survey | change)
            with self.assertRaises(ValueError):
                pickups._stone_survey(route, 0, gap, dict(offsets=[0, 0], instructions=line))
            with self.assertRaises(ValueError):
                pickups._stone_survey(route, 0, gap | dict(directions=line), survey)

    def test_return_requires_the_adjacent_edge_on_the_same_pair_of_faces(self):
        before = dict(map='tile', digest='source', fromFace=1, toFace=3, flags=[20, 52], edge=4, opposite=5)
        route = dict(id='shore', receipt=dict(gaps=[dict(transition=before)]))
        prior = dict(canDepart=True, parts=[dict(reverse=True)] * 2, links=[dict(reverse=False)])
        for change in [dict(flags=[20, 20]), dict(flags=[20, 20], edge=6, opposite=7, toFace=9)]:
            row = dict(returnStep=dict(guide={}, gap=dict(transition=dict(before, **change))))
            with patch.object(pickups, '_STEP_RETURNS', {content_digest(['shore', row])}), \
                    patch.object(pickups, '_rebuild', return_value=prior):
                with self.assertRaisesRegex(ValueError, 'Missing adjacent return'):
                    pickups._return_step(route, row, {})
            with self.assertRaisesRegex(ValueError, 'Changed step survey'):
                pickups._return_step(route, row, {})

    def test_ladder_descent_requires_an_independent_return(self):
        gap = dict(reason='ladder')
        route = dict(id='castle', parts=[{}, {}], receipt=dict(gaps=[gap]))
        prior = dict(links=[dict(reverse=False)])
        row = dict(ladder={}, returnClimbs=[[{}, 'unregistered']])
        with patch.object(pickups, '_ladder_descent', return_value=prior):
            with self.assertRaisesRegex(ValueError, 'Unverified ladder descent'):
                pickups._rebuild(route, row, {})
            row['returnClimbs'][0][1] = next(iter(pickups._DESCENT_RETURNS))
            route['receipt']['trigger'] = dict(wakeEdge=1)
            with self.assertRaisesRegex(ValueError, 'Unverified ladder descent'):
                pickups._rebuild(route, row, {})
            route['receipt'].pop('trigger')
            self.assertTrue(pickups._rebuild(route, row, {})['links'][0]['reverse'])
            self.assertNotIn('returnClimb', gap)
            self.assertFalse(prior['links'][0]['reverse'])

    def test_rejects_old_or_unverified_boundary(self):
        old = {'gap': {'boundary': {'record': {'row': 67}}}}
        with self.assertRaisesRegex(ValueError, 'Changed coast survey'):
            pickups._coast_return({'id': 'shore'}, {}, {'returnCoast': old})

    def test_drop_still_requires_both_short_approaches(self):
        faces = [[[x, y, 0], [x+2, y, 0], [x+2, y, 2], [x, y, 2]] for x, y in ((0, 4), (3, 0))]
        stances = [[1.95, 4, 1], [3.05, 0, 1]]
        gap = dict(end=[1.5, 4, 1], start=[3.5, 0, 1], transition=dict(depart=[2, 4, 1], arrival=[3, 0, 1]))
        def test():
            with patch.object(pickups, '_DROP_SURVEYS', {content_digest([gap, faces, stances])}):
                return pickups._supported_drop(gap, faces, stances)
        self.assertTrue(test())
        gap['end'] = [.5, 4, 1]
        self.assertFalse(test())
        gap['end'] = [1.5, 4, 1]
        stances[1][1] += .03
        self.assertFalse(test())

    def test_near_stations_must_match_across_the_whole_bridge_width(self):
        original = dict(reason='map_edge', boundary=dict(record=dict(row=55)))
        route = dict(id='bridge', receipt=dict(gaps=[original]), guide=dict(length=478))
        proof = dict(canDepart=True, links=[dict(forward=True, reverse=False)])
        start, end = [0, 0, 0], [0, .05, 0]
        north = dict(interval=[[-.45, 0, 0], [.45, 0, 0]])
        for record, rise in [(56, .05), (55, .1), (55, .15)]:
            south = dict(interval=[[-.45, .05, 0], [.45, rise, 0]])
            edges = dict(record=dict(row=record), left=north, right=south)
            row = dict(priorMeters=478, returnSeam=dict(boundary=edges, end=end, start=start))
            with self.subTest(record=record, rise=rise), self.assertRaisesRegex(ValueError, 'Unmatched bridge'):
                pickups._bridge_return(route, proof, row)

    def test_one_way_seam_cannot_gain_a_return(self):
        first = dict(reason='map_edge', boundary={}, end=[2, 0, 0], start=[2, 0, .01])
        second = dict(reason='native_transfer', transition={}, end=[4, 0, 1], start=[5, 0, 2])
        steps = [first, second]
        proof = dict(links=[dict(kind=g['reason'], forward=True, reverse=(i == 1)) for i, g in enumerate(steps)])
        route = dict(id='boundary', receipt=dict(gaps=steps), parts=[{}, {}, {}], guide=dict(steps=[]))
        with self.assertRaises(ValueError):
            pickups._seam_and_step(route, proof, [{}, {}])


if __name__ == '__main__':
    main()
