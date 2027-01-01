import assert from 'node:assert/strict';
import {test} from 'node:test';
import {source} from '../../源码.mjs';

const {seamGroups, attachSeamTurns} = await import(source('itineraries/seam-turns.mjs'));

function fixture() {
  const keys = new Map(['a', 'b', 'c', 'd', 'e', 'f'].map(id => [id, 'site-' + id]));
  const sites = [...keys].map(([routeId, siteId]) => ({
    siteId, access: {level: 'walk', origin: 'home', routeId},
  }));
  const rules = {oneWay: [], sharedPaths: {}, gates: {}, terrain: {}, thresholds: {}, returns: {}, returnVia: {}};
  const proofs = new Map([...keys.keys()].map((id, index) => [id, {
    routeId: id, canDepart: true,
    parts: [
      {floor: 'surface', reverse: true, anchors: ['home', index < 3 ? 'bank' : 'ridge']},
      {floor: 'surface', reverse: true, anchors: ['landing', id]},
    ],
    links: [{kind: 'map_edge', forward: true, reverse: true}],
  }]));
  return {keys, sites, proofs, rules};
}

test('接缝两侧的站位、地面、起点和双向通行凭据须逐项相同', () => {
  for (const mutate of [
    ({sites}) => { sites[0].access.origin = 'elsewhere'; },
    ({sites}) => { sites[0].access.level = 'local'; },
    ({proofs}) => { proofs.delete('a'); },
    ({proofs}) => { proofs.get('a').parts[0].anchors[1] = 'bend'; },
    ({proofs}) => { proofs.get('a').parts[1].anchors[0] = 'slope'; },
    ({proofs}) => { proofs.get('a').parts[1].floor = 'roof'; },
    ({proofs}) => { proofs.get('a').parts[0].reverse = false; },
    ({proofs}) => { proofs.get('a').links[0].kind = 'drop'; },
    ({proofs}) => { proofs.get('a').links[0].reverse = false; },
    ({proofs}) => { proofs.get('a').links[0].forward = false; },
    ({proofs}) => { proofs.get('a').canDepart = false; },
    ({rules}) => { rules.oneWay.push('a'); },
    ({rules}) => { rules.sharedPaths.home = {keys: ['a']}; },
    ...['terrain', 'gates', 'thresholds', 'returns', 'returnVia'].map(key => ({rules}) => { rules[key].a = ['condition']; }),
  ]) {
    const sample = fixture();
    mutate(sample);
    assert.deepEqual(seamGroups(sample.sites, sample.rules, sample.proofs), new Map([
      ['home', [new Set(['d', 'e', 'f'])]],
    ]), String(mutate));
  }
});

test('同一岔路可服务多个方向，随任一端装包即可', () => {
  const {keys, sites, proofs, rules} = fixture();
  const groups = seamGroups(sites, rules, proofs).get('home');
  const choices = new Map([['b', new Set(['d'])]]);
  // The two destinations share one certified turn. A third entry belongs to a gated route.
  // 两个目的地共用一处已核准的转弯。另一条路线有门禁，不能随接缝装包。
  const search = from => to => ({routes: from === 'site-a' && ['site-b', 'site-c'].includes(to)
    ? ['a', 'd', 'e', 'gated', to.at(-1)] : []});
  attachSeamTurns(groups, keys, choices, search);
  const expected = new Map([['a', new Set(['d', 'e'])], ['b', new Set(['d'])]]);
  assert.deepEqual(choices, expected);
  attachSeamTurns(groups, keys, choices, search);
  assert.deepEqual(choices, expected);
});

test('同组内的第三条步道只有在实际查路经过时才随包附带', () => {
  const {keys, sites, proofs, rules} = fixture();
  const groups = seamGroups(sites, rules, proofs).get('home'), choices = new Map();
  const search = from => to => ({routes: from === 'site-c' && to === 'site-a' ? ['b'] : []});
  attachSeamTurns(groups, keys, choices, search);
  assert.deepEqual(choices, new Map([['a', new Set(['b'])]]));
});
