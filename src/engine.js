import {types,validate,normalizeRepair,maxRepairs} from './storage.js';
import {validatePack} from './update.js';

export const blockTypes = new Map(types.map((type,index) => [10 + index,type]));
const owned = [1,2,...blockTypes.keys(),...Array.from({length:maxRepairs},(_,index) => 100 + index)];
export function rules(settings, domains) {
  settings = validate(settings);
  const pack = domains === undefined ? settings.pack : validatePack({version:'test',domains});
  if (!settings.enabled) return [];
  const block = [...blockTypes].map(([id,type]) => ({
    id, priority:1, action:{type:'block'},
    condition:{requestDomains:pack.domains, domainType:'thirdParty', resourceTypes:[type],
      ...(settings.exceptions.length ? {excludedTopDomains:settings.exceptions} : {})}
  }));
  return [...block, ...settings.repairs.map((repair,index) => repairRule(repair,100 + index))];
}
export function repairRule(value, id, tabId) {
  const {site,target,type} = normalizeRepair(value);
  return {id,priority:2,action:{type:'allow'},condition:{
    topDomains:[site],requestDomains:[target],resourceTypes:[type],
    ...(tabId === undefined ? {} : {tabIds:[tabId]})
  }};
}
export async function apply(settings) {
  await chrome.declarativeNetRequest.updateDynamicRules({removeRuleIds:owned,addRules:rules(settings)});
}
export async function trialAt(tabId) {
  const rule = (await chrome.declarativeNetRequest.getSessionRules()).find(entry => entry.id === tabId + 1);
  if (!rule) return null;
  const {topDomains,requestDomains,resourceTypes} = rule.condition;
  return normalizeRepair({site:topDomains[0],target:requestDomains[0],type:resourceTypes[0]});
}
export async function updateTrial(tabId, repair) {
  await chrome.declarativeNetRequest.updateSessionRules({
    removeRuleIds:[tabId + 1],addRules:repair ? [repairRule(repair,tabId + 1,tabId)] : []
  });
}
export async function clearTrials() {
  const active = await chrome.declarativeNetRequest.getSessionRules();
  if (active.length) await chrome.declarativeNetRequest.updateSessionRules({removeRuleIds:active.map(({id}) => id)});
}
