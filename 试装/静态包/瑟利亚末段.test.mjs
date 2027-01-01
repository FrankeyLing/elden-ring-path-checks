import assert from 'node:assert/strict';
import {test} from 'node:test';
import {checkSelliaApproach} from './中层步行.mjs';

test('Sellia requires both illusory walls before the last walkable tunnel', () => {
  const points = Array(25).fill(null);
  points[10] = [62.1715, 177.5203, 61.6493];
  points[11] = [61.3324, 177.6555, 61.9444];
  points[23] = [42.8548, 175.5651, 72.2694];
  points[24] = [40.9427, 175.6138, 74.0092];
  const steps = [[2, 10, '隐藏墙'], [2, 11], [2, 23, '隐藏墙'], [2, 24]];
  const trace = {id: 'tunnel', parts: [{}, {}, {points}, {}], guide: {steps}};
  checkSelliaApproach(trace);
  for (const change of [
    t => {t.parts.pop();},
    t => {t.guide.steps.splice(0, 2);},
    t => {t.guide.steps[2][0] = 3;},
    t => {t.guide.steps[3][1] = 23;},
    t => {t.parts[2].points[10][1] += 0.001;},
    t => {t.parts[2].points[24][2] -= 0.001;},
    t => {t.guide.steps.push([3, 0, '隐藏墙']);},
  ]) {
    const copy = structuredClone(trace);
    change(copy);
    assert.throws(() => checkSelliaApproach(copy), {code: 'ERR_ASSERTION'});
  }
});
