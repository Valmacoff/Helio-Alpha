import http from 'node:http';
const page = `<!doctype html><meta charset="utf-8"><title>HELIO fixture</title>
<h1>Content</h1><form action="/done"><label>Username <input name="user" required></label><button>Continue</button></form>
<p data-helio-test-ad>Cosmetic fixture</p><img alt="Same-origin image" src="/content.svg">
<img alt="Third-party ad" src="http://helio-ads.test:17639/ad.svg">
<a href="/done">Navigate</a><script src="/dynamic.js"></script><script src="http://helio-ads.test:17639/third-party.js"></script>`;
http.createServer((request,response) => {
  const route = request.url.split('?')[0];
  if (route.endsWith('.svg')) {
    response.setHeader('content-type','image/svg+xml');
    response.end('<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><rect width="32" height="32" fill="orange"/></svg>');
  } else if (route === '/third-party.js') {
    response.setHeader('content-type','text/javascript');
    response.end("document.body.append('Third-party script loaded')");
  } else if (route === '/dynamic.js') {
    response.setHeader('content-type','text/javascript');
    response.end("document.body.append('Dynamic content loaded')");
  } else {
    response.setHeader('content-type','text/html; charset=utf-8');
    response.end(route === '/done' ? '<h1>Navigation worked</h1>' : page);
  }
}).listen(17639,'127.0.0.1');
