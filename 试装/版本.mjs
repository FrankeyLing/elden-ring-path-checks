export function hasPassages(version) {
  return version === '1.0.0-alpha.26';
}

export function hasWaypoints(version) {
  return version === '1.0.0-alpha.25' || hasPassages(version);
}

export function hasWyndhamSeal(toolVersion) {
  return ['1.0.0-alpha.23', '1.0.0-alpha.24', '1.0.0-alpha.25'].includes(toolVersion);
}

export function groupsScenes(version) {
  return version === '1.0.0-alpha.24' || hasWaypoints(version);
}

export function graceSchema(version) {
  if (groupsScenes(version) || ['1.0.0-alpha.21', '1.0.0-alpha.22', '1.0.0-alpha.23'].includes(version)) return 'grace-notes@2';
  if (version === '1.0.0-alpha.19' || version === '1.0.0-alpha.20') return 'grace-notes@1';
}
