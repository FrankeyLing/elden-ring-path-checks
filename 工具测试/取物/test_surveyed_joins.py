"""Check projected drop heights and forbid a reverse across an unsigned boundary.
核对投影下落高度，拒绝未经核实的反向接缝。
"""
from unittest import TestCase, main
from unittest.mock import patch

from scripts import surveyed_pickups as pickups
from scripts.snapshot_reader import content_digest


class JoinedSteps(TestCase):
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
