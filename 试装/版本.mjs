// Accept only named releases. A newer, unreviewed player cannot inherit these expectations.
// 仅收录已核准的版本，避免新版本在复核前沿用这些验收值。
const mixed = new Map([32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80, 81, 82, 83, 84, 85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100, 101, 102, 103, 104, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114, 115, 116, 117, 118, 119, 120, 121, 122, 123, 124, 125, 126, 127, 128, 129, 130, 131, 132, 133, 134]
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

// Keep the list of reviewed tool releases shared by all terrain checks.
// 地形核查共用同一份已经验收的制作工具版本表。
const tools = new Map([23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80, 81, 82, 83, 84, 85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100, 101, 102, 103, 104, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114, 115, 116, 117, 118, 119, 120, 121, 122, 123, 124, 125, 126, 127, 128, 129, 130, 131, 132]
  .map(n => ['1.0.0-alpha.' + n, n]));

export function hasFootholds(toolVersion) {
  return tools.has(toolVersion) && tools.get(toolVersion) >= 45;
}

export function hasWyndhamSeal(toolVersion) {
  return tools.has(toolVersion);
}

export function groupsScenes(version) {
  return version === '1.0.0-alpha.24' || hasWaypoints(version);
}

export function graceSchema(version) {
  if (groupsScenes(version) || ['1.0.0-alpha.21', '1.0.0-alpha.22', '1.0.0-alpha.23'].includes(version)) return 'grace-notes@2';
  if (version === '1.0.0-alpha.19' || version === '1.0.0-alpha.20') return 'grace-notes@1';
}
