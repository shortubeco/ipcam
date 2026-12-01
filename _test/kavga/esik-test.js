(async () => {
  const bekle = ms => new Promise(r => setTimeout(r, ms));
  for (let i = 0; i < 180 && !oturum; i++) await bekle(1000);
  const out = [];
  for (const url of ['_test/kavga/itu/fight/fi010.mp4', '_test/kavga/itu/fight/fi003.mp4']) {
    const v = document.createElement('video'); v.muted = true; v.src = url; await new Promise(r => v.onloadeddata = r);
    v.currentTime = 1.0; await new Promise(r => v.onseeked = r);
    const W = v.videoWidth, H = v.videoHeight, kenar = Math.min(W, H);
    TURLER.yaya.esik = 0.05;
    for (const [ad, kesit] of [['sol', { x: 0, y: 0, w: kenar, h: kenar }], ['sag', { x: W - kenar, y: 0, w: kenar, h: kenar }], ['tum', { x: 0, y: 0, w: W, h: H }]]) {
      const k = await nesneleriBul(v, kesit, ['yaya']);
      out.push(url.slice(-9) + ' ' + ad + ' ' + W + 'x' + H + ': ' + k.map(q => q.skor.toFixed(2) + '@' + [q.x, q.y, q.w, q.h].map(Math.round).join(',')).join(' | '));
    }
    TURLER.yaya.esik = 0.3;
  }
  return out;
})()
