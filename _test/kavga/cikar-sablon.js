// Kavga ölçümü: her klibi kare kare (FPS) ilerletir, kişileri ve iskeletlerini çıkarır.
// D-FINE her TESPIT_ARALIK karede bir tüm karede çalışır; arada kişi kutusu bir önceki
// karenin iskelet noktalarından güncellenir (kavgada kişiler hızlı yer değiştirir).
// Sonuç: klip başına bir JSON satırı { ad, fps, w, h, k: [ { t, p: [ { b:[x,y,w,h], s, n:[[x,y,s]...] } ] } ] }
(async () => {
  const KLIPLER = __KLIPLER__, MODEL = '__MODEL__', FPS = 5, TESPIT_ARALIK = 3, EN_FAZLA = 4;
  const bekle = ms => new Promise(r => setTimeout(r, ms));
  for (let i = 0; i < 180 && !oturum; i++) await bekle(1000);
  if (!oturum) return ['HATA model yok'];
  // Kişi tespiti için daha büyük model (ör. dfine_s_obj2coco): sayfanın nano modeli kavgada kişileri bulamıyor
  if (MODEL) oturum = await ort.InferenceSession.create(`models/${MODEL}.onnx`, { executionProviders: ['wasm'] });
  for (const k of kameralar) if (k.islenir) { islemeAyarla(k, false); k.etiket.querySelector('input').checked = false; }
  const out = [];
  // İskelet noktalarından kutu (güvenilir noktalar, %15 pay)
  const noktaKutu = (n) => {
    const iyi = n.filter(p => p.s >= 0.3); if (iyi.length < 5) return null;
    const xs = iyi.map(p => p.x), ys = iyi.map(p => p.y);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const px = (x1 - x0) * 0.15 + 5, py = (y1 - y0) * 0.15 + 5;
    return { x: x0 - px, y: y0 - py, w: x1 - x0 + 2 * px, h: y1 - y0 + 2 * py, skor: 0 };
  };
  for (const [ad, url] of KLIPLER) {
    try {
      const v = document.createElement('video'); v.muted = true; v.preload = 'auto'; v.src = url;
      await new Promise((r, h) => { v.onloadeddata = r; v.onerror = () => h(new Error('video açılamadı')); });
      const W = v.videoWidth, H = v.videoHeight, kayit = [];
      let kisiler = [];
      for (let i = 0; i / FPS < v.duration - 0.05; i++) {
        v.currentTime = i / FPS; await new Promise(r => v.onseeked = r);
        if (i % TESPIT_ARALIK === 0) {
          // Tüm kare, iki kare kesitle (sol ve sağ) taranır; yatay videoyu sıkıştırmamak için
          const kenar = Math.min(W, H), kesitler = W > H ? [{ x: 0, y: 0, w: kenar, h: kenar }, { x: W - kenar, y: 0, w: kenar, h: kenar }] : [{ x: 0, y: 0, w: W, h: H }];
          let kutular = [];
          for (const kesit of kesitler) kutular.push(...await nesneleriBul(v, kesit, ['yaya']));
          kisiler = Dusme.icIceleriAt(cakisanlariAt(kutular)).slice(0, EN_FAZLA);
        }
        const p = [], yeni = [];
        for (const q of kisiler) {
          const n = await pozBul(v, q);
          p.push({ b: [q.x, q.y, q.w, q.h].map(Math.round), s: +(q.skor || 0).toFixed(2), n: n.map(o => [Math.round(o.x), Math.round(o.y), +o.s.toFixed(2)]) });
          yeni.push(noktaKutu(n) || q); // iskelet zayıfsa eski kutu korunur
        }
        kayit.push({ t: +(i / FPS).toFixed(2), p });
        if ((i + 1) % TESPIT_ARALIK !== 0) kisiler = yeni;
      }
      out.push(JSON.stringify({ ad, fps: FPS, w: W, h: H, k: kayit }));
      v.removeAttribute('src'); v.load();
    } catch (e) { out.push(JSON.stringify({ ad, hata: String(e) })); }
  }
  return out;
})()
