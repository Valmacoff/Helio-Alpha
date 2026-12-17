(async () => {
  try {
    const result = await chrome.runtime.sendMessage({type:'cosmetic'});
    if (!result?.enabled) return;
    const style = document.createElement('style');
    style.textContent = 'ins.adsbygoogle, iframe[src^="https://googleads.g.doubleclick.net/"] { display: none !important; }';
    if (location.hostname === 'helio-page.test') style.textContent += '[data-helio-test-ad] { display: none !important; }';
    const install = () => document.documentElement.append(style);
    if (document.documentElement) install();
    else document.addEventListener('DOMContentLoaded', install, {once:true});
  } catch { /* Leave the page visible. */ }
})();
