// Accept only named releases. A newer, unreviewed player cannot inherit these expectations.
// 仅收录已核准的版本，避免新版本在复核前沿用这些验收值。
const mixed = new Map([32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53]
  .map(n => ['1.0.0-alpha.' + n, n]));

export function hasMixedRoutes(version, since = 32) {
  return mixed.has(version) && mixed.get(version) >= since;
}

export function hasRestoredGraces(version) {
  return ['1.0.0-alpha.29', '1.0.0-alpha.30', '1.0.0-alpha.31'].includes(version) || hasMixedRoutes(version);
}

export function hasPassages(version) {
  return ['1.0.0-alpha.26', '1.0.0-alpha.27', '1.0.0-alpha.28'].includes(version) || hasRestoredGraces(version);
}

export function hasWaypoints(version) {
  return version === '1.0.0-alpha.25' || hasPassages(version);
}

export function hasWyndhamSeal(toolVersion) {
  return ['1.0.0-alpha.23', '1.0.0-alpha.24', '1.0.0-alpha.25', '1.0.0-alpha.26', '1.0.0-alpha.27', '1.0.0-alpha.28', '1.0.0-alpha.29', '1.0.0-alpha.30', '1.0.0-alpha.31', '1.0.0-alpha.32', '1.0.0-alpha.33', '1.0.0-alpha.34', '1.0.0-alpha.35', '1.0.0-alpha.36', '1.0.0-alpha.37', '1.0.0-alpha.38', '1.0.0-alpha.39', '1.0.0-alpha.40', '1.0.0-alpha.41', '1.0.0-alpha.42', '1.0.0-alpha.43', '1.0.0-alpha.44', '1.0.0-alpha.45', '1.0.0-alpha.46', '1.0.0-alpha.47', '1.0.0-alpha.48', '1.0.0-alpha.49', '1.0.0-alpha.50', '1.0.0-alpha.51', '1.0.0-alpha.52'].includes(toolVersion);
}

export function groupsScenes(version) {
  return version === '1.0.0-alpha.24' || hasWaypoints(version);
}

export function graceSchema(version) {
  if (groupsScenes(version) || ['1.0.0-alpha.21', '1.0.0-alpha.22', '1.0.0-alpha.23'].includes(version)) return 'grace-notes@2';
  if (version === '1.0.0-alpha.19' || version === '1.0.0-alpha.20') return 'grace-notes@1';
}
