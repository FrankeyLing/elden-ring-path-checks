"""Check projected drop heights and forbid a reverse across an unsigned boundary.
核对投影下落高度，拒绝未经核实的反向接缝。
"""
from unittest import TestCase, main
from unittest.mock import patch

from scripts import surveyed_pickups as pickups
from scripts.snapshot_reader import content_digest


class JoinedSteps(TestCase):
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
