(async () => {
  const bekle = ms => new Promise(r => setTimeout(r, ms));
  for (let i = 0; i < 180 && !oturum; i++) await bekle(1000);
  const out = [], asil = oturum;
  const kareler = [['_test/kavga/itu/fight/fi010.mp4', 1.0], ['_test/kavga/itu/fight/fi003.mp4', 1.0], ['_test/kavga/itu/fight/fi020.mp4', 1.0], ['_test/kavga/itu/fight/fi040.mp4', 1.0]];
  for (const m of ['n', 's', 'm']) {
    oturum = m === 'n' ? asil : await ort.InferenceSession.create(`models/dfine_${m}_obj2coco.onnx`, { executionProviders: ['wasm'] });
    for (const [url, t] of kareler) {
      const v = document.createElement('video'); v.muted = true; v.src = url; await new Promise(r => v.onloadeddata = r);
      v.currentTime = t; await new Promise(r => v.onseeked = r);
      const W = v.videoWidth, H = v.videoHeight;
      const b = performance.now();
      const k = await nesneleriBul(v, { x: 0, y: 0, w: W, h: H }, ['yaya']);
      out.push(`${m} ${url.slice(-9)} ${Math.round(performance.now() - b)}ms ${k.length} kişi: ` + k.map(q => q.skor.toFixed(2)).join(' '));
    }
  }
  oturum = asil;
  return out;
})()
