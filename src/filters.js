export const version = '2026.12.17.1';
export const hosts = Object.freeze(['doubleclick.net','googlesyndication.com','googleadservices.com','hotjar.com','helio-ads.test']);
export function hostname(value) {
  if (typeof value !== 'string' || value.length > 253) return null;
  const host = value.toLowerCase();
  return /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(host)
    && /[a-z]/.test(host.split('.').at(-1)) ? host : null;
}
export function siteFromUrl(value) {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) ? hostname(url.hostname) : null;
  } catch { return null; }
}
export function excluded(host, exceptions) {
  return Boolean(host && exceptions.some(domain => host === domain || host.endsWith('.' + domain)));
}
