import {hostname} from './filters.js';
import {bundled,validatePack} from './update.js';

export const types = Object.freeze(['script','image','sub_frame','xmlhttprequest','ping','media','font','stylesheet']);
export const defaults = Object.freeze({
  schema:2, enabled:true, exceptions:[], repairs:[], theme:'system', language:'auto',
  pack:bundled, previousPack:null
});
export const maxRepairs = 64;
function isDomain(name) {
  return typeof name === 'string' && hostname(name) === name;
}
export function normalizeRepair(value) {
  if (!value || !isDomain(value.site) || !isDomain(value.target) || !types.includes(value.type)) {
    throw new Error('Invalid exception');
  }
  return {site:value.site, target:value.target, type:value.type};
}
export function validate(data) {
  if (data?.schema === 1) data = {...defaults, enabled:data.enabled, exceptions:data.exceptions,
    theme:data.theme, language:data.language};
  if (!data || data.schema !== 2 || typeof data.enabled !== 'boolean'
    || !Array.isArray(data.exceptions) || data.exceptions.length > 128 || !data.exceptions.every(isDomain)
    || !Array.isArray(data.repairs) || data.repairs.length > maxRepairs
    || !['system','dark','light'].includes(data.theme)
    || !['auto','ru','en'].includes(data.language)) throw new Error('Invalid settings');
  const repairs = data.repairs.map(normalizeRepair);
  return {...defaults, enabled:data.enabled, exceptions:[...new Set(data.exceptions)],
    repairs:[...new Map(repairs.map(rule => [JSON.stringify(rule),rule])).values()],
    theme:data.theme, language:data.language, pack:validatePack(data.pack),
    previousPack:data.previousPack === null ? null : validatePack(data.previousPack)};
}
