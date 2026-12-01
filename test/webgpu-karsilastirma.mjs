// Headless Chrome + SwiftShader WebGPU: verilen ORT klasoruyle modeli GPU ve islemcide calistirip karsilastirir.
import { spawn } from 'node:child_process';
const [chromeYolu, profil, ortKlasoru] = process.argv.slice(2);
const chrome = spawn(chromeYolu, ['--headless=new', '--enable-unsafe-webgpu', '--enable-unsafe-swiftshader', '--use-webgpu-adapter=swiftshader', '--enable-features=Vulkan',
  '--remote-debugging-port=9335', `--user-data-dir=${profil}`, '--no-first-run', 'http://127.0.0.1:8123/yuruyus.js'], { stdio: 'ignore' });
const bekle = ms => new Promise(r => setTimeout(r, ms));
try {
  let h; for (let i = 0; i < 40; i++) { try { h = await (await fetch('http://127.0.0.1:9335/json/list')).json(); if (h.some(x => x.type === 'page' && x.url.includes('8123'))) break; } catch {} await bekle(500); }
  await bekle(1500);
  const ws = new WebSocket(h.find(x => x.type === 'page').webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
  let id = 0; const b = new Map();
  ws.onmessage = m => { const v = JSON.parse(m.data); if (b.has(v.id)) { b.get(v.id)(v); b.delete(v.id); } else if (v.method === 'Runtime.consoleAPICalled' && v.params.type !== 'log') console.log('  [konsol]', v.params.args.map(a => a.value ?? a.description ?? '').join(' ').slice(0, 250)); };
  const cdp = (method, params = {}) => new Promise(r => { const i = ++id; b.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  await cdp('Runtime.enable');
  for (let i = 0; i < 60; i++) {
    const o = await cdp('Runtime.evaluate', { expression: 'location.origin + "|" + document.readyState', returnByValue: true });
    if (o.result.result?.value === 'http://127.0.0.1:8123|complete') break;
    await bekle(500);
  }
  const r = await cdp('Runtime.evaluate', { awaitPromise: true, returnByValue: true, expression: `(async () => {
    const out = [];
    try {
      const a = await navigator.gpu?.requestAdapter(); out.push('adapter: ' + (a ? 'var' : 'yok'));
      await new Promise((ok, no) => { const s = document.createElement('script'); s.src = '/lib/${ortKlasoru}/ort.webgpu.min.js'; s.onload = ok; s.onerror = no; document.head.append(s); });
      ort.env.wasm.wasmPaths = location.origin + '/lib/${ortKlasoru}/';
      ort.env.wasm.numThreads = 1;
      const S = 480;
      const kare = async src => { const i = new Image(); i.src = src; await i.decode(); const c = document.createElement('canvas'); c.width = S; c.height = S; const x = c.getContext('2d'); x.drawImage(i, 0, 0, 640, 360, 0, 0, S, S); const d = x.getImageData(0, 0, S, S).data, n = S*S, f = new Float32Array(3*n); for (let k = 0; k < n; k++) { f[k] = d[4*k]/255; f[n+k] = d[4*k+1]/255; f[2*n+k] = d[4*k+2]/255; } return f; };
      const girdiler = [await kare('/_test/3_Stewart_NS.jpg'), await kare('/_test/2_Pike_NS.jpg')];
      let t = performance.now();
      const gpu = await ort.InferenceSession.create('/models/dfine_n_coco.onnx', { executionProviders: ['webgpu'] });
      out.push('GPU oturumu: ' + Math.round(performance.now() - t) + ' ms');
      const cpu = await ort.InferenceSession.create('/models/dfine_n_coco.onnx', { executionProviders: ['wasm'] });
      const sig = z => 1 / (1 + Math.exp(-z));
      for (const [no, f] of girdiler.entries()) {
        const g0 = await gpu.run({ pixel_values: new ort.Tensor('float32', f.slice(), [1,3,S,S]) });
        t = performance.now(); const g = await gpu.run({ pixel_values: new ort.Tensor('float32', f.slice(), [1,3,S,S]) }); const tg = performance.now() - t;
        t = performance.now(); const w = await cpu.run({ pixel_values: new ort.Tensor('float32', f.slice(), [1,3,S,S]) }); const tw = performance.now() - t;
        // Skoru 0.1 ustundeki tespitleri (sinif, kutu) olarak cikar ve GPU/islemci arasinda IoU ile esle
        const tespitler = o => { const r = []; for (let i = 0; i < 300; i++) for (let k = 0; k < 80; k++) { const s = sig(o.logits.data[i*80+k]); if (s > 0.1) { const [cx, cy, bw, bh] = o.pred_boxes.data.slice(i*4, i*4+4); r.push({ k, s, x0: cx-bw/2, y0: cy-bh/2, x1: cx+bw/2, y1: cy+bh/2 }); } } return r; };
        const iou = (a, c) => { const ix = Math.max(0, Math.min(a.x1, c.x1) - Math.max(a.x0, c.x0)), iy = Math.max(0, Math.min(a.y1, c.y1) - Math.max(a.y0, c.y0)); const k = ix*iy; return k / ((a.x1-a.x0)*(a.y1-a.y0) + (c.x1-c.x0)*(c.y1-c.y0) - k); };
        const TG = tespitler(g), TW = tespitler(w);
        let eslesen = 0, mL = 0, mB = 1;
        for (const a of TW) { const e = TG.filter(c => c.k === a.k).map(c => [iou(a, c), c]).sort((p, q) => q[0] - p[0])[0]; if (e && e[0] > 0.9) { eslesen++; mL = Math.max(mL, Math.abs(a.s - e[1].s)); mB = Math.min(mB, e[0]); } }
        out.push('  tespit (>0.1): islemci ' + TW.length + ', GPU ' + TG.length + ', eslesen ' + eslesen + ' | eslesenlerde en buyuk skor farki ' + mL.toFixed(4) + ', en dusuk IoU ' + mB.toFixed(3));
        const ust = o => [...Array(300).keys()].map(i => { let m = 0, c = 0; for (let k = 0; k < 80; k++) { const s = sig(o.logits.data[i*80+k]); if (s > m) { m = s; c = k; } } return [m, c]; }).sort((p, q) => q[0] - p[0]).slice(0, 3).map(([m, c]) => c + ':' + m.toFixed(3)).join(' ');
        out.push('kare ' + (no+1) + ': GPU ilk3 [' + ust(g) + '] islemci ilk3 [' + ust(w) + '] | sure GPU ' + Math.round(tg) + ' ms, islemci ' + Math.round(tw) + ' ms');
      }
      out.push('yuklenen wasm: ' + performance.getEntriesByType('resource').map(e => e.name.split('/').pop()).filter(n => n.includes('wasm')).join(', '));
    } catch (e) { out.push('HATA: ' + (e && e.message || e)); }
    return out;
  })()` });
  const v = r.result.result?.value; console.log(Array.isArray(v) ? v.join(String.fromCharCode(10)) : JSON.stringify(r.result).slice(0, 500));
  ws.close();
} finally { chrome.kill(); }
