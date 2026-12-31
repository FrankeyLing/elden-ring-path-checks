import unittest

from scripts.pickup_ground import bind_ground, rebind_origins


class GroundApproachTests(unittest.TestCase):
    def test_no_implicit_approvals(self):
        records = {"walk-one": {"origin": "grace_river"}}
        self.assertIs(bind_ground(records, None), records)
        with self.assertRaises(ValueError):
            bind_ground(records, {})
        records["walk-one"]["groundApproach"] = {}
        with self.assertRaises(ValueError):
            bind_ground(records, None)

    def test_old_departure_must_remain_reachable(self):
        river = "grace_gravesite_plain_main_ellac_river_downstream"
        coast = "grace_gravesite_plain_cerulean_coast_cerulean_coast"
        route = "walk-5a3ec8e5328b7a"
        edge = "grace-deaee356cc493c"
        records = {route: dict(priorOrigin=river, origin=coast, groundApproach={}, survey={})}
        starts = {route: river}
        for routes in ({}, {edge: [coast, river, 726, 75]}, {edge: [river, coast, 725, 75]}):
            with self.assertRaises(ValueError):
                rebind_origins(records, starts, routes, {})
        routes = {edge: [river, coast, 726, 75]}
        with self.assertRaises(ValueError):
            rebind_origins(records, starts, routes, {route: "Original notice"})
        self.assertEqual(starts[route], river)
        rebind_origins(records, starts, routes, {})
        self.assertEqual(starts[route], coast)
        with self.assertRaises(ValueError):
            rebind_origins(records, starts, routes, {})
