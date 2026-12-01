// Headless Chrome'da verilen sayfayı açar, verilen JS dosyasını (async ifade) çalıştırıp sonucu yazar.
// Kullanım: node calistir.mjs <chrome.exe> <profil klasörü> <url> <js dosyası>
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
const [chromeYolu, profil, url, jsDosya] = process.argv.slice(2);
const PORT = +(process.env.PORT || 9336);
const chrome = spawn(chromeYolu, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profil}`, '--no-first-run', url], { stdio: 'ignore' });
const bekle = ms => new Promise(r => setTimeout(r, ms));
try {
  let h; for (let i = 0; i < 40; i++) { try { h = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); if (h.some(x => x.type === 'page')) break; } catch {} await bekle(500); }
  const ws = new WebSocket(h.find(x => x.type === 'page').webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
  let id = 0; const b = new Map();
  ws.onmessage = m => { const v = JSON.parse(m.data); if (b.has(v.id)) { b.get(v.id)(v); b.delete(v.id); } else if (v.method === 'Runtime.consoleAPICalled') console.log('  [konsol]', v.params.args.map(a => a.value ?? a.description ?? '').join(' ').slice(0, 300)); };
  const cdp = (method, params = {}) => new Promise(r => { const i = ++id; b.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  await cdp('Runtime.enable');
  for (let i = 0; i < 60; i++) { const o = await cdp('Runtime.evaluate', { expression: 'location.href + "|" + document.readyState', returnByValue: true }); if (o.result.result?.value === url + '|complete') break; await bekle(500); }
  const r = await cdp('Runtime.evaluate', { awaitPromise: true, returnByValue: true, expression: readFileSync(jsDosya, 'utf8') });
  const v = r.result.result?.value; console.log(Array.isArray(v) ? v.join('\n') : JSON.stringify(r.result).slice(0, 1500));
  if (process.argv[6]) { // isteğe bağlı: ekran görüntüsü
    await cdp('Emulation.setDeviceMetricsOverride', { width: 1400, height: 900, deviceScaleFactor: 1, mobile: false });
    await bekle(500);
    const g = await cdp('Page.captureScreenshot', { format: 'png' });
    (await import('node:fs')).writeFileSync(process.argv[6], Buffer.from(g.result.data, 'base64'));
  }
  ws.close();
} finally { chrome.kill(); }
