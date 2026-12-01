const assert = require('assert');
const { hareketOrani, YuruyusTakipci } = require(process.argv[2] || require('path').join(__dirname, '..', 'yuruyus.js'));
let ok = 0; const test = (ad, f) => { f(); ok++; console.log('GECTI:', ad); };

const gri = (w, h, dolu) => { const v = new Uint8Array(w * h).fill(50); if (dolu) for (const [x0, y0, x1, y1] of dolu) for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) v[y * w + x] = 200; return { w, h, veri: v }; };

test('sabit sahnede hareket orani 0', () => {
  const a = gri(100, 100, [[10, 10, 20, 40]]);
  assert.strictEqual(hareketOrani(a, a, { x: 10, y: 10, w: 10, h: 30 }, 1, 1), 0);
});
test('kayan kisi kutusunda hareket orani yuksek', () => {
  const a = gri(100, 100, [[10, 10, 20, 40]]), b = gri(100, 100, [[15, 10, 25, 40]]);
  const r = hareketOrani(a, b, { x: 10, y: 10, w: 15, h: 30 }, 1, 1);
  assert(r > 0.5, 'oran ' + r);
});
test('olcek donusumu kutuyu dogru yere esler', () => {
  const a = gri(50, 50), b = gri(50, 50, [[5, 5, 10, 20]]);
  assert(hareketOrani(a, b, { x: 10, y: 10, w: 10, h: 30 }, 0.5, 0.5) > 0.9);
  assert.strictEqual(hareketOrani(a, b, { x: 60, y: 60, w: 10, h: 30 }, 0.5, 0.5), 0);
});
test('yuruyen kisi: tek alarm, sonraki gorulmelerde tekrar yok', () => {
  const t = new YuruyusTakipci();
  const k = x => [{ x, y: 100, w: 20, h: 50, skor: 0.8 }];
  assert.strictEqual(t.guncelle(0, k(100)).length, 0);   // 1. gorulme: henuz onay yok
  assert.strictEqual(t.guncelle(2.5, k(170)).length, 1);  // 2. gorulme: alarm
  assert.strictEqual(t.guncelle(5, k(240)).length, 0);    // ayni kisi: tekrar alarm yok
  assert.strictEqual(t.guncelle(7.5, k(310)).length, 0);
});
test('tek karelik hata alarm uretmez', () => {
  const t = new YuruyusTakipci();
  assert.strictEqual(t.guncelle(0, [{ x: 100, y: 100, w: 20, h: 50 }]).length, 0);
  assert.strictEqual(t.guncelle(3, []).length, 0);
  assert.strictEqual(t.guncelle(30, [{ x: 100, y: 100, w: 20, h: 50 }]).length, 0); // 15 sn sonra unutuldu, yeni kisi
});
test('birbirinden uzak iki yuruyen iki ayri alarm', () => {
  const t = new YuruyusTakipci();
  t.guncelle(0, [{ x: 50, y: 100, w: 20, h: 40 }, { x: 600, y: 300, w: 30, h: 60 }]);
  const r = t.guncelle(2, [{ x: 70, y: 100, w: 20, h: 40 }, { x: 580, y: 300, w: 30, h: 60 }]);
  assert.strictEqual(r.length, 2);
  assert.notStrictEqual(r[0].kisiId, r[1].kisiId);
});
test('ayni kisi gidip 15 sn sonra baska yerde yeniden yururse yeni alarm', () => {
  const t = new YuruyusTakipci();
  const k = x => [{ x, y: 100, w: 20, h: 50 }];
  t.guncelle(0, k(100)); assert.strictEqual(t.guncelle(2, k(130)).length, 1);
  t.guncelle(40, k(600)); assert.strictEqual(t.guncelle(42, k(630)).length, 1);
});
test('ONAY=1 ayari ilk gorulmede alarm verir', () => {
  const t = new YuruyusTakipci({ ONAY: 1 });
  assert.strictEqual(t.guncelle(0, [{ x: 1, y: 1, w: 5, h: 10 }]).length, 1);
});
console.log(`\n${ok} test gecti`);

const { hareketKumeleri, kesitler } = require(process.argv[2] || require('path').join(__dirname, '..', 'yuruyus.js'));
test('hareketsiz karede kume yok', () => {
  const a = gri(320, 180, [[10, 10, 20, 40]]);
  assert.strictEqual(hareketKumeleri(a, a).length, 0);
});
test('iki ayri hareket iki kume, buyukten kucuge', () => {
  const a = gri(320, 180), b = gri(320, 180, [[20, 20, 28, 40], [200, 100, 260, 150]]);
  const k = hareketKumeleri(a, b);
  assert.strictEqual(k.length, 2);
  assert(k[0].x >= 190 && k[0].x <= 200, JSON.stringify(k));
  assert(k[1].x <= 20 && k[1].x + k[1].w >= 28, JSON.stringify(k));
});
test('tek pikselik gurultu kume uretmez', () => {
  const a = gri(320, 180), b = gri(320, 180, [[50, 50, 52, 52]]);
  assert.strictEqual(hareketKumeleri(a, b).length, 0);
});
test('kucuk kume en az minKenar boyunda kare kesite buyutulur ve kareye sigar', () => {
  const k = kesitler([{ x: 5, y: 5, w: 10, h: 20 }], 853, 480);
  assert.strictEqual(k.length, 1);
  assert.strictEqual(k[0].w, 240); assert.strictEqual(k[0].h, 240);
  assert(k[0].x >= 0 && k[0].y >= 0);
});
test('yakin kumeler tek kesit, uzaklar ayri kesit', () => {
  assert.strictEqual(kesitler([{ x: 100, y: 100, w: 20, h: 40 }, { x: 160, y: 120, w: 20, h: 40 }], 853, 480).length, 1);
  assert.strictEqual(kesitler([{ x: 10, y: 10, w: 20, h: 40 }, { x: 800, y: 400, w: 20, h: 40 }], 853, 480).length, 2);
});
test('kesit kare disina tasmaz', () => {
  for (const k of kesitler([{ x: 840, y: 470, w: 13, h: 10 }, { x: 0, y: 0, w: 853, h: 480 }], 853, 480)) {
    assert(k.x >= 0 && k.y >= 0 && k.x + k.w <= 853.001 && k.y + k.h <= 480.001, JSON.stringify(k));
  }
});
console.log(`\n${ok} test gecti`);
