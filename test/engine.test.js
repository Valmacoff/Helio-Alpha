import test from 'node:test';
import assert from 'node:assert/strict';
import {hostname,siteFromUrl,excluded} from '../src/filters.js';
import {defaults,validate,maxRepairs} from '../src/storage.js';
import {rules,repairRule,blockTypes} from '../src/engine.js';
import {validatePack,previewPack} from '../src/update.js';
import {readFile} from 'node:fs/promises';

test('validates domain boundaries and schemes', () => {
  assert.equal(hostname('ADS.example'),'ads.example');
  assert.equal(siteFromUrl('https://пример.рф:443/'),'xn--e1afmkfd.xn--p1ai');
  assert.equal(siteFromUrl('file:///example.com'),null);
  assert.equal(excluded('sub.example.com',['example.com']),true);
  assert.equal(excluded('badexample.com',['example.com']),false);
});
test('migrates schema 1 and rejects malformed state', () => {
  const saved = {schema:1,enabled:false,theme:'dark',language:'ru',exceptions:['example.com']};
  const migrated = validate(saved);
  assert.equal(migrated.schema,2);
  assert.equal(migrated.enabled,false);
  assert.equal(migrated.theme,'dark');
  assert.deepEqual(migrated.exceptions,['example.com']);
  assert.deepEqual(migrated.repairs,[]);
  for (const settings of [null,{}, {...defaults,schema:3},{...defaults,exceptions:['*']},
    {...defaults,exceptions:Array(129).fill('example.com')},
    {...defaults,repairs:Array(maxRepairs+1).fill({site:'example.com',target:'ads.test',type:'image'})}]) {
    assert.throws(() => validate(settings));
  }
});
test('blocks only known subordinate resource types and scopes full exceptions to the top site', () => {
  const entries = rules({...defaults,exceptions:['example.com']});
  assert.equal(entries.length,blockTypes.size);
  for (const entry of entries) {
    assert.equal(entry.condition.domainType,'thirdParty');
    assert.deepEqual(entry.condition.excludedTopDomains,['example.com']);
    assert.notEqual(entry.condition.resourceTypes[0],'main_frame');
  }
  assert.deepEqual(rules({...defaults,enabled:false}),[]);
});
test('targeted allow is bounded by site, destination, type and optionally the current tab', () => {
  const repair = {site:'news.test',target:'ads.test',type:'image'};
  const trial = repairRule(repair,7,6);
  assert.deepEqual(trial.condition,{topDomains:['news.test'],requestDomains:['ads.test'],resourceTypes:['image'],tabIds:[6]});
  const entries = rules({...defaults,repairs:[repair]});
  assert.ok(entries.at(-1).priority > entries[0].priority);
  assert.deepEqual(entries.at(-1),repairRule(repair,100));
  assert.throws(() => repairRule({...repair,type:'main_frame'},100));
  assert.throws(() => repairRule({...repair,site:'*'},100));
});
test('preview reports added and removed entries and overlapping targeted exceptions', () => {
  const first = validatePack({version:'1',domains:['shared.test','old.test']});
  const second = validatePack({version:'2',domains:['shared.test','new.test']});
  const related = {site:'page.test',target:'sub.new.test',type:'image'};
  assert.deepEqual(previewPack(first,second,[related,{...related,target:'other.test'}]),
    {added:['new.test'],removed:['old.test'],overlapping:[related]});
  assert.throws(() => validatePack({version:'2',domains:[]}));
  assert.throws(() => validatePack({version:'2',domains:['new.test','new.test']}));
  assert.throws(() => validatePack({version:'2',domains:Array(1001).fill('new.test')}));
  assert.throws(() => validatePack({version:'2\n',domains:['new.test']}));
});
test('rejects malformed hosts in import and rules under deterministic fuzzing', () => {
  let state = 0x5eed;
  for (let i=0;i<2000;i++) {
    state = (Math.imul(state,1664525) + 1013904223) >>> 0;
    const value = 'ads' + state.toString(36) + ['*','\n','/','@','\0'][state % 5] + '.test';
    assert.equal(hostname(value),null);
    assert.throws(() => rules(defaults,[value]));
  }
});
test('manifest constrains permissions, CSP and the Chrome baseline and ships correctly sized icons', async () => {
  const manifest = JSON.parse(await readFile(new URL('../src/manifest.json',import.meta.url)));
  assert.deepEqual(manifest.permissions,['storage','activeTab','declarativeNetRequest','declarativeNetRequestFeedback']);
  assert.equal(manifest.manifest_version,3);
  assert.equal(manifest.minimum_chrome_version,'145');
  assert.match(manifest.content_security_policy.extension_pages,/connect-src 'none'/);
  assert.equal(manifest.externally_connectable,undefined);
  for (const [size,filename] of Object.entries(manifest.icons)) {
    const png = await readFile(new URL('../src/'+filename,import.meta.url));
    assert.equal(png.readUInt32BE(16),Number(size));
    assert.equal(png.readUInt32BE(20),Number(size));
  }
});
