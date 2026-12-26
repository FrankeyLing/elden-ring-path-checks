import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';

export const rounded = n => Math.round(n * 10) / 10;

export function distribution(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = (sorted.length - 1) / 2;
  return {median: rounded((sorted[Math.floor(middle)] + sorted[Math.ceil(middle)]) / 2),
    p95: sorted[Math.ceil(sorted.length * .95) - 1], max: sorted.at(-1)};
}

function group(name) {
  if (name === 'index.html' || name === 'launch.json') return 'page';
  if (name.endsWith('.css')) return 'styles';
  if (name.startsWith('player/')) return 'player';
  if (name.startsWith('core/dist/')) return 'core';
  if (name.startsWith('maps/')) return 'map';
  if (name.startsWith('routes/')) return 'routeIndex';
  if (name.startsWith('objects/')) return 'binary';
  return name;
}

// Count each transfer once, including matching page and worker requests.
// 页面和后台线程即使请求同一个文件，也按实际传输次数计入流量。
export function materials(samples) {
  const groups = new Map();
  for (const [i, sample] of samples.entries()) {
    for (const req of sample.requests) {
      const label = group(req.name);
      if (!groups.has(label)) groups.set(label, samples.map(() => []));
      groups.get(label)[i].push(req);
    }
  }
  const results = {};
  for (const [label, trials] of groups) {
    const durations = [], spans = [];
    let incomplete = 0;
    for (const rows of trials) {
      const complete = rows.filter(r => r.sent === r.bytes && Number.isFinite(r.durationMs));
      incomplete += rows.length - complete.length;
      if (!complete.length) continue;
      durations.push(Math.max(...complete.map(r => r.durationMs)));
      if (complete.every(r => Number.isFinite(r.startMs))) {
        const end = Math.max(...complete.map(r => r.startMs + r.durationMs));
        spans.push(rounded(end - Math.min(...complete.map(r => r.startMs))));
      }
    }
    results[label] = {incomplete, requests: distribution(trials.map(t => t.length)),
      distinct: distribution(trials.map(t => new Set(t.map(r => r.key)).size)),
      bytes: distribution(trials.map(t => t.reduce((n, r) => n + r.sent, 0))),
      slowestRequestMs: distribution(durations), spanMs: distribution(spans)};
  }
  return results;
}

if (import.meta.main) {
  const [dir] = process.argv.slice(2);
  assert(dir, '性能分项.mjs <report-directory>');
  const report = JSON.parse(readFileSync(join(dir, 'results.json')));
  const trials = readFileSync(join(dir, 'samples.jsonl'), 'utf8').trimEnd().split('\n').map(line => JSON.parse(line));
  assert.equal(trials.length, report.measured);
  assert(trials.every((t, i) => t.number === i + 1 && t.requests.reduce((n, r) => n + r.sent, 0) === t.bytes));
  console.log(JSON.stringify({mode: report.mode, edition: report.edition, measured: trials.length,
    failures: report.failures, materials: materials(trials)}, null, 2));
}
