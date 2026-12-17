import {hostname,hosts,version,excluded} from './filters.js';

export const bundled = Object.freeze({version, domains:hosts});
export function validatePack(pack) {
  if (!pack || typeof pack.version !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,31}$/.test(pack.version)
    || !Array.isArray(pack.domains) || pack.domains.length < 1 || pack.domains.length > 1000
    || !pack.domains.every(name => typeof name === 'string' && hostname(name) === name)
    || new Set(pack.domains).size !== pack.domains.length) throw new Error('Invalid filter pack');
  return {version:pack.version, domains:[...pack.domains].sort()};
}

export function previewPack(current, next, repairs) {
  const before = new Set(current.domains);
  const after = new Set(next.domains);
  const added = next.domains.filter(name => !before.has(name));
  const removed = current.domains.filter(name => !after.has(name));
  const overlapping = repairs.filter(({target}) => next.domains.some(domain =>
    excluded(target,[domain]) || excluded(domain,[target])));
  return {added,removed,overlapping};
}
