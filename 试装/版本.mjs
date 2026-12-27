export function groupsScenes(version) {
  return version === '1.0.0-alpha.24';
}

export function graceSchema(version) {
  if (['1.0.0-alpha.21', '1.0.0-alpha.22', '1.0.0-alpha.23', '1.0.0-alpha.24'].includes(version)) return 'grace-notes@2';
  if (version === '1.0.0-alpha.19' || version === '1.0.0-alpha.20') return 'grace-notes@1';
}
