"""Verify both sides of a portal while keeping their walking graphs separate.
核对传送门两侧的原路，防止步道跨层误接。
"""
from copy import deepcopy
from types import SimpleNamespace
from unittest import TestCase

from scripts.snapshot_reader import content_digest
from scripts.walk_restrictions import register_landings, _shared_paths


class PickupLanding(TestCase):
    def setUp(self):
        self.landing = 'a' * 24
        access = dict(level='recorded', routeId='walk-test', origin='woods', meters=30)
        self.site = dict(siteId='site', claimId='claim', position=dict(layer='M01', point=[1, 2]), access=access)
        self.catalog = dict(sources=[dict(sourceId='pick', sites=[self.site])])
        gate = dict(kind='portal', forward=True, reverse=False)
        part = dict(floor='water', anchors=[self.landing, 'b' * 24], reverse=True)
        proof = dict(routeId='walk-test', canDepart=True, parts=[dict(part), part], links=[gate])
        self.proofs = {'walk-test': proof}
        local = dict(self.site, access=dict(access, level='local', landing=self.landing))
        evidence = content_digest([[['pick', local]], [proof], [[]]])
        self.record = dict(scope='landing', keys=['walk-test'], paths=[[]], landing=self.landing, evidence=evidence)
        self.review = SimpleNamespace(shared_paths={'woods': self.record}, pickups={}, departures={}, stationary={})
        self.rules = dict(oneWay=[], terrain={}, gates={}, returns={})

    def assemble(self):
        catalog = deepcopy(self.catalog)
        register_landings(self.review, catalog, self.proofs)
        return _shared_paths(self.review, catalog, self.rules, proofs=self.proofs)

    def test_local_permission_keeps_the_actual_guide_and_the_same_reward(self):
        self.assertEqual(self.assemble(), {'woods': dict(keys=['walk-test'], paths=[[]])})
        self.site['claimId'] = 'other'
        with self.assertRaisesRegex(ValueError, 'Shared pickup paths changed'):
            self.assemble()

    def test_rejected_roster_leaves_all_sites_unchanged(self):
        extra = dict(self.site, access=dict(self.site["access"], origin="another"))
        self.catalog["sources"][0]["sites"].append(extra)
        original = deepcopy(self.catalog)
        with self.assertRaisesRegex(ValueError, "Changed landing source"):
            register_landings(self.review, self.catalog, self.proofs)
        self.assertEqual(self.catalog, original)
        with self.assertRaisesRegex(ValueError, "Missing landing sites"):
            register_landings(self.review, {"sources": []}, self.proofs)
        self.proofs['walk-test']['parts'].pop()
        with self.assertRaisesRegex(ValueError, "Unverified landing"):
            self.assemble()

    def test_missing_or_changed_landing_proof(self):
        proof = self.proofs['walk-test']
        for row, key, value in [(proof, 'canDepart', False), (proof['parts'][1], 'reverse', False),
                                (proof['links'][0], 'reverse', True), (proof['links'][0], 'kind', 'lift'),
                                (self.record, 'landing', 'c' * 24), (self.site['access'], 'origin', 'other'),
                                (self.rules, 'oneWay', ['walk-test']), (self.rules, 'gates', {'walk-test': ['flag']})]:
            with self.subTest(key=key):
                previous = row[key]
                row[key] = value
                with self.assertRaises(ValueError):
                    self.assemble()
                row[key] = previous

    def test_shared_origin_keeps_landing_indices_independent(self):
        second = deepcopy(self.site)
        second.update(siteId='other', claimId='other')
        second['access']['routeId'] = 'other'
        self.catalog['sources'][0]['sites'].append(second)
        proof = self.proofs['other'] = deepcopy(self.proofs['walk-test'])
        proof['routeId'] = 'other'
        anchor = proof['parts'][-1]['anchors'][0] = 'c' * 24
        local = dict(second, access=dict(second['access'], level='local', landing=anchor))
        evidence = content_digest([[['pick', local]], [proof], [[]]])
        extra = dict(self.record, keys=['other'], landing=anchor, evidence=evidence)
        self.review.shared_paths = {'woods': [self.record, extra]}
        index = self.assemble()['woods']
        self.assertEqual(index, dict(keys=['walk-test', 'other'], paths=[[], []]))
        with self.assertRaisesRegex(ValueError, 'Duplicate shared pickup group'):
            self.review.shared_paths['woods'].append(extra)
            self.assemble()
        self.review.shared_paths['woods'].pop()
        # A signed index cannot borrow a helper from the neighboring landing.
        # 即使审核摘要一致，岔路编号也不能越过当前场景的范围。
        extra.update(paths=[[1]], evidence=content_digest([[['pick', local]], [proof], [[1]]]))
        with self.assertRaisesRegex(ValueError, 'Invalid pickup helper'):
            self.assemble()
        proof['parts'][-1]['anchors'][0] = self.landing
        with self.assertRaisesRegex(ValueError, 'Unverified landing'):
            self.assemble()

    def test_unverified_approaches_cannot_grant_a_walk_from_the_grace(self):
        second = deepcopy(self.site)
        second.update(siteId='two', claimId='second')
        second['access']['routeId'] = 'walk-two'
        self.catalog['sources'][0]['sites'].append(second)
        self.proofs['walk-test']['links'][0]['kind'] = 'native_transfer'
        other = self.proofs['walk-two'] = deepcopy(self.proofs['walk-test'])
        other['routeId'] = 'walk-two'
        other['links'][0].update(kind='stone_steps', reverse=True)
        other['parts'][-1]['anchors'][-1] = 'd' * 24
        self.record.update(approach='unverified', paths=[[], []], keys=['walk-test', 'walk-two'])
        bindings = []
        for site in [self.site, second]:
            access = dict(site['access'], level='local', landing=self.landing, approach='unverified')
            bindings.append(['pick', dict(site, access=access)])
        self.record['evidence'] = content_digest([bindings, list(self.proofs.values()), self.record['paths']])
        self.assertEqual(self.assemble()['woods']['floors'], [[0, 2, self.landing]])
        for entry, key, value in [(other['links'][0], 'kind', 'portal'), (other['links'][0], 'forward', False),
                                  (other['parts'][-1], 'reverse', False), (self.rules, 'oneWay', ['walk-test']),
                                  (self.rules, 'gates', {'walk-two': ['flag']}), (self.record, 'approach', 'walk')]:
            with self.subTest(key=key):
                old = entry[key]
                entry[key] = value
                with self.assertRaises(ValueError):
                    self.assemble()
                entry[key] = old

    def test_mechanisms_are_bound_in_order_before_the_shared_floor(self):
        second = deepcopy(self.site)
        second.update(siteId='two', claimId='second')
        second['access']['routeId'] = 'walk-two'
        self.catalog['sources'][0]['sites'].append(second)
        prefix = ['ladder', 'event_lift']
        first = self.proofs['walk-test']
        first['links'] = [dict(kind=k, forward=True, reverse=False) for k in prefix]
        first['parts'].insert(1, dict(floor='stairs', anchors=['foot', 'top'], reverse=True))
        other = self.proofs['walk-two'] = deepcopy(first)
        other['routeId'] = 'walk-two'
        other['parts'][-1]['anchors'][-1] = 'd' * 24
        self.record.update(approach='unverified', prefix=prefix, paths=[[], []], keys=list(self.proofs))
        local = deepcopy(self.catalog)
        register_landings(self.review, local, self.proofs)
        slots = [['pick', site] for site in local['sources'][0]['sites']]
        self.record['evidence'] = content_digest([slots, list(self.proofs.values()), self.record['paths'], prefix])
        self.assertEqual(self.assemble()['woods']['floors'], [[0, 2, self.landing, prefix]])
        for entry, key, value in [(self.record, 'prefix', prefix[::-1]), (self.record, 'prefix', ['ladder']),
                                  (self.record, 'prefix', ['portal', 'ladder']), (self.record, 'prefix', []),
                                  (first['links'][0], 'forward', False), (other['parts'][-1], 'reverse', False),
                                  (first['links'][0], 'reverse', True), (self.site, 'claimId', 'changed'),
                                  (self.rules, 'gates', {'walk-two': ['locked']})]:
            with self.subTest(key=key):
                old = entry[key]
                entry[key] = value
                with self.assertRaises(ValueError):
                    self.assemble()
                entry[key] = old
        del self.record['prefix']
        with self.assertRaisesRegex(ValueError, 'Unverified landing'):
            self.assemble()
