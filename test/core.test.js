import test from 'node:test';
import assert from 'node:assert/strict';
import {defaults} from '../src/storage.js';

test('popup trials, persistent commit, sender checks, rollback and tab cleanup', async () => {
  const ui = 'chrome-extension://test/index.html';
  const client = {id:'test',url:ui};
  const page = {id:'test',url:'https://news.test/',tab:{id:99}};
  const repair = {site:'news.test',target:'helio-ads.test',type:'image'};
  let outgoing;
  let removed;
  let dynamic = [{id:1}];
  let session = [];
  let rejectStorage = false;
  const persisted = {settings:{schema:1,enabled:true,exceptions:[],theme:'dark',language:'ru'},total:3};
  let activeUrl = 'https://news.test/';
  function update(old,{removeRuleIds,addRules}) {
    return [...old.filter(rule => !removeRuleIds.includes(rule.id)),...addRules];
  }
  globalThis.chrome = {
    runtime:{id:'test',getURL:name => 'chrome-extension://test/'+name,onMessage:{addListener:fn => { outgoing=fn; }}},
    tabs:{get:async () => ({active:true,url:activeUrl}),onRemoved:{addListener:fn => {removed=fn;}}},
    storage:{local:{setAccessLevel:async () => {},get:async () => structuredClone(persisted),
      set:async changes => {
        if (rejectStorage) throw new Error('Storage unavailable');
        Object.assign(persisted,structuredClone(changes));
      }}},
    declarativeNetRequest:{
      updateDynamicRules:async changes => { dynamic = update(dynamic,changes); },
      getSessionRules:async () => structuredClone(session),
      updateSessionRules:async changes => { session = update(session,changes); }
    }
  };
  await import('../src/core.js');
  const ask = (message,sender = client) => new Promise(resolve => {
    if (!outgoing(message,sender,resolve)) resolve(false);
  });

  const base = (await ask({type:'status',tabId:99})).settings;
  assert.equal(base.schema,2);
  assert.equal(base.theme,'dark');
  assert.ok(dynamic.every(rule => rule.id !== 1));
  assert.equal(await ask({type:'trial',tabId:99,repair},page),false);
  assert.deepEqual((await ask({type:'trial',tabId:99,repair})).trial,repair);
  assert.equal(session.length,1);
  assert.deepEqual(session[0].condition.tabIds,[99]);
  assert.deepEqual(session[0].condition.topDomains,['news.test']);
  assert.deepEqual(persisted.settings.repairs,undefined);
  activeUrl = 'https://other.test/';
  assert.equal((await ask({type:'status',tabId:99})).trial,null);
  activeUrl = 'https://news.test/';
  const saved = (await ask({type:'save',base,settings:{...base,repairs:[repair]}})).settings;
  assert.deepEqual(saved.repairs,[repair]);
  assert.deepEqual(dynamic.at(-1).condition.resourceTypes,['image']);
  assert.equal((await ask({type:'save',base,settings:defaults})).conflict,true);
  rejectStorage = true;
  assert.deepEqual(await ask({type:'save',base:saved,settings:{...saved,enabled:false}}),{error:true});
  assert.equal(dynamic.at(-1).action.type,'allow');
  assert.equal((await ask({type:'status'})).settings.enabled,true);
  rejectStorage = false;
  removed(99);
  await ask({type:'status'});
  assert.deepEqual(session,[]);
  assert.equal((await ask({type:'reset'})).total,0);
  assert.deepEqual(persisted.settings.repairs,[]);
});
