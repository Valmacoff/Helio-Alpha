import {excluded, siteFromUrl} from './filters.js';
import {apply,blockTypes,clearTrials,trialAt,updateTrial} from './engine.js';
import {defaults,validate,normalizeRepair} from './storage.js';

let queue = Promise.resolve();
let healthy = false;
let pendingCount = 0;
let countTimer;

function enqueue(task) {
  const result = queue.then(task);
  queue = result.catch(() => {});
  return result;
}

async function read() {
  const {settings,total} = await chrome.storage.local.get(['settings','total']);
  return {settings:validate(settings ?? defaults),total:Number.isSafeInteger(total) && total >= 0 ? total : 0};
}

async function start() {
  await chrome.storage.local.setAccessLevel({accessLevel:'TRUSTED_CONTEXTS'});
  try {
    await apply((await read()).settings);
    healthy = true;
  } catch {
    await apply({...defaults,enabled:false});
    await clearTrials();
    healthy = false;
  }
}
enqueue(start);

async function commit(message) {
  const reset = message.type === 'reset';
  const next = validate(reset ? defaults : message.settings);
  const previous = await read().catch(() => ({settings:validate({...defaults,enabled:false})}));
  if (!reset && JSON.stringify(validate(message.base)) !== JSON.stringify(previous.settings)) return false;
  const networkChanged = ['enabled','exceptions','repairs','pack'].some(
    key => JSON.stringify(previous.settings[key]) !== JSON.stringify(next[key]));
  if (networkChanged || !healthy) await apply(next);
  try {
    if (reset) await clearTrials();
    await chrome.storage.local.set(reset ? {settings:next,total:0} : {settings:next});
    if (reset) pendingCount = 0;
    healthy = true;
    return true;
  } catch (error) {
    if (networkChanged) {
      try { await apply(previous.settings); } catch { healthy = false; }
    }
    throw error;
  }
}

async function activeSite(id) {
  if (!Number.isInteger(id) || id < 0 || id >= 2147483647) throw new Error('Invalid tab');
  const tab = await chrome.tabs.get(id);
  const site = siteFromUrl(tab.url);
  if (!site || !tab.active) throw new Error('Tab unavailable');
  return site;
}

chrome.runtime.onMessage.addListener((message,sender,respond) => {
  if (sender.id !== chrome.runtime.id || !message || typeof message !== 'object') return false;
  const ui = sender.url === chrome.runtime.getURL('index.html');
  const client = ui || sender.url === chrome.runtime.getURL('index.html?settings');
  if (!client && (message.type !== 'cosmetic' || !sender.tab || !siteFromUrl(sender.url))) return false;
  enqueue(async () => {
    if (!client) {
      const {settings} = await read();
      return {enabled:healthy && settings.enabled && !excluded(siteFromUrl(sender.url),settings.exceptions)};
    }

    let conflict = false;
    switch (message.type) {
      case 'reset':
      case 'save':
        conflict = !await commit(message);
        break;
      case 'trial':
      case 'stopTrial': {
        if (!ui) throw new Error('Popup required');
        const site = await activeSite(message.tabId);
        const repair = message.type === 'trial' ? normalizeRepair({...message.repair,site}) : null;
        if (repair) {
          const {settings} = await read();
          if (!healthy || !settings.enabled || excluded(site,settings.exceptions)) throw new Error('Filtering disabled');
          if (!settings.pack.domains.includes(repair.target)) throw new Error('Unknown filter domain');
        }
        await updateTrial(message.tabId,repair);
        break;
      }
      case 'status':
        break;
      default:
        throw new Error('Unknown command');
    }
    const {settings,total} = await read();
    let trial = null;
    if (ui && message.tabId !== undefined) {
      const site = await activeSite(message.tabId).catch(() => null);
      if (site) {
        const candidate = await trialAt(message.tabId);
        if (candidate?.site === site) trial = candidate;
      }
    }
    return {settings,total:Math.min(Number.MAX_SAFE_INTEGER,total + pendingCount),healthy,conflict,trial};
  }).then(respond, () => respond({error:true}));
  return true;
});

chrome.tabs.onRemoved.addListener(id => {
  if (Number.isInteger(id) && id >= 0 && id < 2147483647) enqueue(() => updateTrial(id,null));
});

chrome.declarativeNetRequest.onRuleMatchedDebug?.addListener(({rule}) => {
  if (rule.rulesetId !== '_dynamic' || !blockTypes.has(rule.ruleId)) return;
  pendingCount += 1;
  countTimer ??= setTimeout(() => {
    countTimer = undefined;
    enqueue(async () => {
      const amount = pendingCount;
      if (!amount) return;
      const {total} = await chrome.storage.local.get('total');
      const previous = Number.isSafeInteger(total) && total >= 0 ? total : 0;
      await chrome.storage.local.set({total:Math.min(Number.MAX_SAFE_INTEGER,previous + amount)});
      pendingCount -= amount;
    });
  },750);
});
