import {excluded, hostname, siteFromUrl} from './filters.js';
import {types} from './storage.js';
import {blockTypes} from './engine.js';
import {previewPack,validatePack} from './update.js';
const $ = id => document.getElementById(id);
const settingsPage = location.search === '?settings';
const labels = {
  en:{globalLabel:'Filter requests',siteLabel:'Filter this site',countLabel:'requests blocked locally',settingsTitle:'Settings',themeLabel:'Theme',languageLabel:'Language',exceptionsLabel:'Excluded domains',add:'Add',reset:'Reset settings and count',settingsLink:'Settings',on:'Filtering active',off:'Filtering paused',error:'Settings or filtering unavailable.',reload:'Reload open pages to refresh element hiding.',invalid:'Enter a valid domain.',inherited:'Excluded by a parent domain.',unavailable:'Site unavailable',remove:'Remove',confirm:'Reset settings and the local count?',themes:['System','Light','Dark'],auto:'Browser language'},
  ru:{globalLabel:'Фильтрация запросов',siteLabel:'Фильтрация на этом сайте',countLabel:'запросов заблокировано локально',settingsTitle:'Настройки',themeLabel:'Тема',languageLabel:'Язык',exceptionsLabel:'Домены-исключения',add:'Добавить',reset:'Сбросить настройки и счётчик',settingsLink:'Настройки',on:'Фильтрация активна',off:'Фильтрация выключена',error:'Настройки или фильтрация недоступны.',reload:'Перезагрузите открытые страницы, чтобы применить скрытие элементов.',invalid:'Введите корректный домен.',inherited:'Действует исключение для родительского домена.',unavailable:'Сайт недоступен',remove:'Удалить',confirm:'Сбросить настройки и локальный счётчик?',themes:['Системная','Светлая','Тёмная'],auto:'Язык браузера'}
};
let data;
let host;
let busy = false;
let tabId;
let candidatePack;
let recentMatches;
const advanced = {
  en:{repairTitle:'Fix this site',targetLabel:'Resource domain',kindLabel:'Resource type',tryRule:'Try exception',keepTrial:'Keep exception',stopTrial:'End trial',diagnose:'Check recent blocks',savedTitle:'Targeted exceptions',packTitle:'Local filter pack',packLabel:'Preview a JSON pack',diffTitle:'Show changes',applyPack:'Apply pack',rollbackPack:'Restore previous pack',trial:'Trial active in this tab. Reload the page to try it.',noMatches:'No recent matching blocks.',diagnoseError:'Chrome could not read recent matches.',invalidPack:'Invalid pack. Choose a JSON file up to 128 KB.',scope:'Matches in this tab in the last minute, grouped by type.',noRepairs:'No targeted exceptions.',packSame:'This pack is already active.',invalidTarget:'Choose a domain from the active pack.',tooMany:'Targeted exception limit reached.',added:'Added',removed:'Removed',overlapping:'Overlapping exceptions',types:['Scripts','Images','Frames','API requests','Tracking pings','Media','Fonts','Stylesheets']},
  ru:{repairTitle:'Восстановить сайт',targetLabel:'Домен ресурса',kindLabel:'Тип ресурса',tryRule:'Попробовать исключение',keepTrial:'Сохранить исключение',stopTrial:'Завершить пробу',diagnose:'Проверить недавние блокировки',savedTitle:'Точечные исключения',packTitle:'Локальный набор правил',packLabel:'Предпросмотр файла JSON',diffTitle:'Показать изменения',applyPack:'Применить набор',rollbackPack:'Вернуть предыдущий набор',trial:'Проба действует в этой вкладке. Перезагрузите страницу для проверки.',noMatches:'Недавних блокировок не найдено.',diagnoseError:'Chrome не смог прочитать недавние срабатывания.',invalidPack:'Выберите корректный файл JSON размером до 128 КБ.',scope:'Срабатывания в этой вкладке за последнюю минуту по типам ресурса.',noRepairs:'Точечных исключений пока нет.',packSame:'Этот набор уже используется.',invalidTarget:'Выберите домен из активного набора.',tooMany:'Достигнут лимит точечных исключений.',added:'Добавлено',removed:'Удалено',overlapping:'Связанные исключения',types:['Скрипты','Изображения','Фреймы','Запросы API','Пинги отслеживания','Медиа','Шрифты','Стили']}
};
function textRows(list, rows) {
  $(list).replaceChildren(...rows.map(text => {
    const item = document.createElement('li');
    item.textContent = text;
    return item;
  }));
}
let words = labels[navigator.language.startsWith('ru') ? 'ru' : 'en'];
function render(notice = '') {
  const language = data?.settings.language;
  const locale = language && language !== 'auto' ? language : navigator.language.startsWith('ru') ? 'ru' : 'en';
  words = {...labels[locale],...advanced[locale]};
  document.documentElement.lang = locale;
  const keys = ['globalLabel','siteLabel','countLabel','settingsTitle','themeLabel','languageLabel','exceptionsLabel','add','reset','settingsLink','repairTitle','targetLabel','kindLabel','tryRule','keepTrial','stopTrial','diagnose','savedTitle','packTitle','packLabel','diffTitle','applyPack','rollbackPack'];
  for (const key of keys) $(key).textContent = words[key];
  $('theme').querySelectorAll('option').forEach((option,index) => { option.textContent = words.themes[index]; });
  $('language').options[0].textContent = words.auto;
  $('notice').textContent = notice ? words[notice] : !data?.healthy ? words.error : '';
  if (!data) return;
  const {settings,total,healthy,trial} = data;
  document.documentElement.dataset.theme = settings.theme;
  $('enabled').checked = settings.enabled;
  $('enabled').disabled = busy;
  $('status').textContent = healthy && settings.enabled ? words.on : words.off;
  $('site').checked = Boolean(host && settings.enabled && !excluded(host,settings.exceptions));
  const inherited = host && excluded(host,settings.exceptions) && !settings.exceptions.includes(host);
  $('site').disabled = busy || !host || !settings.enabled || Boolean(inherited);
  $('domain').textContent = (host ?? words.unavailable) + (inherited ? ' · ' + words.inherited : '');
  $('total').value = new Intl.NumberFormat(locale).format(total);
  $('versions').textContent = chrome.runtime.getManifest().version_name + ' / ' + settings.pack.version;
  $('theme').value = settings.theme;
  $('language').value = settings.language;
  for (const id of ['theme','language','host','add','reset']) $(id).disabled = busy;
  $('repairPanel').hidden = settingsPage || !host;
  const repairEnabled = healthy && settings.enabled && !excluded(host,settings.exceptions);
  for (const id of ['target','kind','tryRule','keepTrial']) $(id).disabled = busy || !repairEnabled;
  for (const id of ['packFile','applyPack','diagnose','stopTrial']) $(id).disabled = busy;
  $('keepTrial').hidden = !trial;
  $('stopTrial').hidden = !trial;
  $('trialStatus').textContent = trial ? trial.target + ' · ' + words.types[types.indexOf(trial.type)] + '. ' + words.trial : '';
  const pick = $('kind').value;
  $('kind').replaceChildren(...types.map((type,index) => new Option(words.types[index],type)));
  $('kind').value = pick || types[0];
  $('knownDomains').replaceChildren(...settings.pack.domains.map(domain => new Option(domain,domain)));
  $('rollbackPack').disabled = busy || !settings.previousPack;
  $('preview').hidden = !candidatePack;
  if (candidatePack) {
    const {added,removed,overlapping} = previewPack(settings.pack,candidatePack,settings.repairs);
    $('applyPack').disabled = busy || JSON.stringify(candidatePack) === JSON.stringify(settings.pack);
    $('previewSummary').textContent = candidatePack.version + ' · ' + words.added + ': ' + added.length + ' · ' + words.removed + ': ' + removed.length + ' · ' + words.overlapping + ': ' + overlapping.length;
    textRows('diffRows',[...added.map(name => '+ ' + name),...removed.map(name => '− ' + name),
      ...overlapping.map(rule => rule.site + ' → ' + rule.target)]);
  }
  $('savedRepairs').replaceChildren(...settings.repairs.map((repair,index) => {
    const row = document.createElement('li');
    const label = document.createElement('span');
    label.textContent = repair.site + ' → ' + repair.target + ' · ' + words.types[types.indexOf(repair.type)];
    const remove = document.createElement('button');
    remove.textContent = words.remove;
    remove.setAttribute('aria-label',words.remove + ' ' + label.textContent);
    remove.disabled = busy;
    remove.onclick = () => save({repairs:settings.repairs.filter((_,position) => index !== position)},'reload');
    row.append(label,remove);
    return row;
  }));
  if (!settings.repairs.length) textRows('savedRepairs',[words.noRepairs]);
  if (recentMatches) {
    const rows = [...recentMatches].map(([type,count]) => words.types[types.indexOf(type)] + ': ' + count);
    textRows('diagnosis', rows.length ? [words.scope,...rows] : [words.noMatches]);
  }
  $('list').replaceChildren(...settings.exceptions.map(domain => {
    const row = document.createElement('li');
    const name = document.createElement('span');
    const remove = document.createElement('button');
    name.textContent = domain;
    remove.textContent = words.remove;
    remove.setAttribute('aria-label', words.remove + ' ' + domain);
    remove.disabled = busy;
    remove.onclick = () => save({exceptions:settings.exceptions.filter(entry => entry !== domain)}, 'reload');
    row.append(name,remove);
    return row;
  }));
}
async function request(message, notice) {
  if (busy) return;
  busy = true;
  render();
  try {
    const response = await chrome.runtime.sendMessage({...message,tabId});
    if (!response?.settings) throw new Error();
    if (response.conflict) { data = response; throw new Error(); }
    data = response;
    return true;
  } catch {
    notice = 'error';
  } finally {
    busy = false;
    render(notice);
  }
}
function save(changes, notice) {
  if (!data) return;
  return request({type:'save',base:data.settings,settings:{...data.settings,...changes}}, notice);
}
document.body.classList.toggle('settings',settingsPage);
$('preferences').hidden = !settingsPage;
$('siteRow').hidden = settingsPage;
$('settingsLink').hidden = settingsPage;
$('settingsLink').onclick = event => {
  event.preventDefault();
  chrome.runtime.openOptionsPage().catch(() => render('error'));
};
$('enabled').onchange = () => save({enabled:$('enabled').checked},'reload');
$('site').onchange = () => save({exceptions:$('site').checked ? data.settings.exceptions.filter(entry => entry !== host) : [...data.settings.exceptions,host]},'reload');
$('theme').onchange = () => save({theme:$('theme').value});
$('language').onchange = () => save({language:$('language').value});
$('reset').onclick = () => { if (confirm(words.confirm)) request({type:'reset'},'reload'); };
$('exceptions').onsubmit = async event => {
  event.preventDefault();
  const domain = hostname($('host').value.trim());
  if (!domain || !data || data.settings.exceptions.length >= 128) return render('invalid');
  if (await save({exceptions:[...data.settings.exceptions,domain]},'reload')) $('host').value = '';
};
if (!settingsPage) {
  try {
    const [tab] = await chrome.tabs.query({active:true,currentWindow:true});
    host = siteFromUrl(tab?.url);
    if (host) tabId = tab.id;
  } catch { /* Browser pages lack site controls. */ }
}
$('trialForm').onsubmit = async event => {
  event.preventDefault();
  const target = hostname($('target').value.trim());
  if (!data?.settings.pack.domains.includes(target)) return render('invalidTarget');
  await request({type:'trial',repair:{target,type:$('kind').value}});
};
$('stopTrial').onclick = () => request({type:'stopTrial'},'reload');
$('keepTrial').onclick = async () => {
  if (!data?.trial) return;
  const {trial,settings} = data;
  const already = settings.repairs.some(rule => rule.site === trial.site && rule.target === trial.target && rule.type === trial.type);
  if (!already && settings.repairs.length >= 64) return render('tooMany');
  if (already || await save({repairs:[...settings.repairs,trial]},'reload')) {
    await request({type:'stopTrial'},'reload');
  }
};
$('diagnose').onclick = async () => {
  if (!Number.isInteger(tabId) || busy) return;
  const button = $('diagnose');
  button.disabled = true;
  try {
    const {rulesMatchedInfo} = await chrome.declarativeNetRequest.getMatchedRules({
      tabId,minTimeStamp:Date.now() - 60000
    });
    recentMatches = new Map();
    for (const {rule} of rulesMatchedInfo) {
      const type = blockTypes.get(rule.ruleId);
      if (rule.rulesetId === '_dynamic' && type) recentMatches.set(type,(recentMatches.get(type) ?? 0) + 1);
    }
    render();
  } catch {
    recentMatches = undefined;
    textRows('diagnosis',[]);
    render('diagnoseError');
  } finally { button.disabled = busy; }
};
let selection = 0;
$('packFile').onchange = async () => {
  const requestId = ++selection;
  const file = $('packFile').files[0];
  candidatePack = undefined;
  render();
  if (!file) return;
  try {
    if (file.size > 131072) throw new Error();
    const pack = validatePack(JSON.parse(await file.text()));
    if (selection !== requestId) return;
    candidatePack = pack;
    render(JSON.stringify(pack) === JSON.stringify(data?.settings.pack) ? 'packSame' : '');
  } catch { if (selection === requestId) render('invalidPack'); }
};
$('applyPack').onclick = async () => {
  if (!candidatePack || !data) return;
  if (await save({pack:candidatePack,previousPack:data.settings.pack},'reload')) {
    candidatePack = undefined;
    $('packFile').value = '';
    render('reload');
  }
};
$('rollbackPack').onclick = () => {
  if (data?.settings.previousPack) save({pack:data.settings.previousPack,previousPack:data.settings.pack},'reload');
};
await request({type:'status'});
