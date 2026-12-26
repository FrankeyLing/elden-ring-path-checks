export function graceSchema(version) {
  if (version === '1.0.0-alpha.21' || version === '1.0.0-alpha.22') return 'grace-notes@2';
  if (version === '1.0.0-alpha.19' || version === '1.0.0-alpha.20') return 'grace-notes@1';
}
