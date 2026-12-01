const assert = require('assert');
const { AYAR, pozKesiti, pozCoz, durumBul, icIceleriAt, DusmeTakipci } = require(require('path').join(__dirname, '..', 'dusme.js'));
let ok = 0; const test = (ad, f) => { f(); ok++; console.log('GECTI:', ad); };

// Verilen omuz/kalça/ayak bileği noktalarından 17 noktalık iskelet (diğerleri güvensiz)
const iskelet = ({ omuz, kalca, bilek }, s = 0.9) => {
  const n = Array.from({ length: 17 }, () => ({ x: 0, y: 0, s: 0 }));
  if (omuz) { n[5] = { ...omuz, s }; n[6] = { ...omuz, s }; }
  if (kalca) { n[11] = { ...kalca, s }; n[12] = { ...kalca, s }; }
  if (bilek) { n[15] = { ...bilek, s }; n[16] = { ...bilek, s }; }
  return n;
};
const DIK = iskelet({ omuz: { x: 100, y: 100 }, kalca: { x: 102, y: 150 }, bilek: { x: 101, y: 200 } });
const YATIK = iskelet({ omuz: { x: 100, y: 200 }, kalca: { x: 150, y: 205 }, bilek: { x: 200, y: 202 } });

test('pozKesiti modelin oranında ve kutudan büyük', () => {
  const k = pozKesiti({ x: 100, y: 100, w: 40, h: 120 });
  assert(Math.abs(k.w / k.h - AYAR.POZ_W / AYAR.POZ_H) < 1e-9);
  assert(k.h >= 120 * AYAR.POZ_PAY - 1e-9);
  assert(Math.abs(k.x + k.w / 2 - 120) < 1e-9 && Math.abs(k.y + k.h / 2 - 160) < 1e-9); // aynı merkez
});
test('pozKesiti yatık kutuda genişliğe göre büyür', () => {
  const k = pozKesiti({ x: 0, y: 0, w: 200, h: 50 });
  assert(Math.abs(k.w - 200 * AYAR.POZ_PAY) < 1e-9);
});
test('pozCoz tepe noktasını video koordinatına çevirir', () => {
  const nx = AYAR.POZ_W * AYAR.SIMCC_ORAN, ny = AYAR.POZ_H * AYAR.SIMCC_ORAN;
  const sx = new Float32Array(17 * nx), sy = new Float32Array(17 * ny);
  sx[0 * nx + 192] = 0.9; sy[0 * ny + 128] = 0.7;   // nokta 0: kesitin yatay ortası, dikey çeyreği
  const n = pozCoz(sx, sy, { x: 10, y: 20, w: 96, h: 128 });
  assert.strictEqual(n.length, 17);
  assert(Math.abs(n[0].x - (10 + 48)) < 1e-6 && Math.abs(n[0].y - (20 + 32)) < 1e-6, JSON.stringify(n[0]));
  assert(Math.abs(n[0].s - 0.7) < 1e-6); // iki eksenden düşük olan güven
});
test('dik iskelet dik, yatık iskelet yatıyor', () => {
  assert.strictEqual(durumBul(DIK, { w: 40, h: 120 }).durum, 'dik');
  const y = durumBul(YATIK, { w: 120, h: 40 });
  assert.strictEqual(y.durum, 'yatiyor'); assert(y.aci > 80);
});
test('40 derece eğik iskelet: egik; 50 derece: yatiyor', () => {
  assert.strictEqual(durumBul(iskelet({ omuz: { x: 100, y: 100 }, kalca: { x: 130, y: 136 } }), { w: 50, h: 60 }).durum, 'egik');
  assert.strictEqual(durumBul(iskelet({ omuz: { x: 100, y: 100 }, kalca: { x: 136, y: 130 } }), { w: 50, h: 60 }).durum, 'yatiyor');
});
test('dik iskelet ama belirgin yatay kutu: belirsiz (kadraj kenarında kesilmiş yatan kişi)', () => {
  assert.strictEqual(durumBul(DIK, { w: 126, h: 74 }).durum, 'belirsiz');
});
test('güvensiz noktalarda kutu oranına bakılır', () => {
  const bos = iskelet({ omuz: { x: 1, y: 1 }, kalca: { x: 1, y: 50 } }, 0.1);
  assert.deepStrictEqual([durumBul(bos, { w: 150, h: 50 }).durum, durumBul(bos, { w: 40, h: 120 }).durum, durumBul(bos, { w: 50, h: 50 }).durum],
    ['yatiyor', 'dik', 'belirsiz']);
});

const dik = { kutu: { x: 100, y: 100, w: 40, h: 120 }, durum: 'dik', hareket: 0.3 };
const yatik = (hareket = 0.2) => ({ kutu: { x: 70, y: 180, w: 120, h: 45 }, durum: 'yatiyor', hareket });

test('dik -> yatık geçişi düşme olayı üretir (2 onayla, bir kez)', () => {
  const t = new DusmeTakipci();
  assert.strictEqual(t.guncelle(0, [dik]).length, 0);
  assert.strictEqual(t.guncelle(1, [yatik()]).length, 0);               // 1. yatık gözlem: onay bekleniyor
  assert.deepStrictEqual(t.guncelle(2, [yatik()]).map(o => o.tur), ['dusme']);
  assert.strictEqual(t.guncelle(3, [yatik()]).length, 0);               // tekrar yok
});
test('yatık gözlemler arasında iskeletten eğik gelirse düşme onayı sıfırlanır (yavaşça uzanma)', () => {
  const t = new DusmeTakipci();
  const egik = { ...yatik(), durum: 'egik', kaynak: 'iskelet' };
  t.guncelle(0, [dik]);
  assert.strictEqual(t.guncelle(1, [yatik()]).length, 0);
  assert.strictEqual(t.guncelle(2, [egik]).length, 0);
  assert.strictEqual(t.guncelle(3, [yatik()]).length, 0);              // art arda değil: henüz düşme yok
  assert.deepStrictEqual(t.guncelle(4, [yatik()]).map(o => o.tur), ['dusme']); // yatikBas(1) - sonDik(0) <= 4
});
// Yatık kutunun merkezi y = 202,5. Oturmuş kişide eğik kutu zaten aşağıda; düşmede havada.
const egikOturmus = { kutu: { x: 80, y: 150, w: 80, h: 100 }, durum: 'egik', kaynak: 'iskelet', hareket: 0.4 }; // merkez 200
const egikHavada = { kutu: { x: 80, y: 110, w: 80, h: 100 }, durum: 'egik', kaynak: 'iskelet', hareket: 0.4 };  // merkez 160
test('oturup uzanma (eğikken alçalmış, sonra alçalmıyor) düşme değil', () => {
  const t = new DusmeTakipci(), tur = [];
  [[0, dik], [1, egikOturmus], [2, yatik()], [3, yatik()], [4, yatik()]].forEach(([s, g]) => tur.push(...t.guncelle(s, [g])));
  assert.strictEqual(tur.length, 0);
});
test('düşerken havada eğik görülen kişi sonra yere inerse düşme', () => {
  const t = new DusmeTakipci(), tur = [];
  [[0, dik], [1, egikHavada], [2, yatik()], [3, yatik()]].forEach(([s, g]) => tur.push(...t.guncelle(s, [g])));
  assert.deepStrictEqual(tur.map(o => [o.tur, o.t]), [['dusme', 3]]);
});
test('uzanıp kalkan kişi sonra düşerse alarm verilir (kontrollü iniş durumu sıfırlanır)', () => {
  const t = new DusmeTakipci(), tur = [];
  [[0, dik], [1, egikOturmus], [2, yatik()], [3, yatik()], [5, dik], [6, yatik()], [7, yatik()]].forEach(([s, g]) => tur.push(...t.guncelle(s, [g])));
  assert.deepStrictEqual(tur.map(o => [o.tur, o.t]), [['dusme', 7]]);
});
test('hiç dik görülmeden yatan kişi düşme değil', () => {
  const t = new DusmeTakipci();
  for (let s = 0; s < 5; s++) assert.strictEqual(t.guncelle(s, [yatik()]).length, 0);
});
test('dik görüldükten çok sonra yatarsa düşme değil (yavaşça uzanma)', () => {
  const t = new DusmeTakipci();
  t.guncelle(0, [dik]);
  t.guncelle(2, [{ ...dik, durum: 'egik' }]);
  t.guncelle(6, [yatik()]);
  assert.strictEqual(t.guncelle(7, [yatik()]).length, 0);
});
test('yatık ve hareketsiz BAYILMA_SN kalırsa bayılma', () => {
  const t = new DusmeTakipci();
  t.guncelle(0, [dik]); t.guncelle(1, [yatik()]); t.guncelle(2, [yatik()]); // düşme
  const olaylar = [];
  for (let s = 3; s <= 14; s++) olaylar.push(...t.guncelle(s, [yatik(0.01)]));
  assert.deepStrictEqual(olaylar.map(o => [o.tur, o.t]), [['bayilma', 13]]); // 3. sn'den 10 sn sonra
});
test('yatık ama hareket ediyorsa bayılma yok', () => {
  const t = new DusmeTakipci();
  for (let s = 0; s <= 20; s++) assert(t.guncelle(s, [yatik(0.2)]).every(o => o.tur !== 'bayilma'));
});
test('hareketsizlik bozulursa bayılma süresi baştan başlar', () => {
  const t = new DusmeTakipci();
  const tur = [];
  for (let s = 0; s <= 8; s++) tur.push(...t.guncelle(s, [yatik(0.01)]));
  tur.push(...t.guncelle(9, [yatik(0.3)]));                 // kıpırdadı
  for (let s = 10; s <= 18; s++) tur.push(...t.guncelle(s, [yatik(0.01)]));
  assert.strictEqual(tur.length, 0);
  assert.deepStrictEqual(t.guncelle(20, [yatik(0.01)]).map(o => o.tur), ['bayilma']);
});
test('ayağa kalkan kişi yeniden düşerse yeni düşme olayı', () => {
  const t = new DusmeTakipci();
  t.guncelle(0, [dik]); t.guncelle(1, [yatik()]); assert.strictEqual(t.guncelle(2, [yatik()]).length, 1);
  t.guncelle(5, [dik]); t.guncelle(6, [yatik()]); assert.deepStrictEqual(t.guncelle(7, [yatik()]).map(o => o.tur), ['dusme']);
});
test('iki ayrı kişi karışmaz', () => {
  const t = new DusmeTakipci();
  const uzak = { kutu: { x: 600, y: 100, w: 40, h: 120 }, durum: 'dik', hareket: 0.3 };
  t.guncelle(0, [dik, uzak]); t.guncelle(1, [yatik(), uzak]);
  const o = t.guncelle(2, [yatik(), uzak]);
  assert.strictEqual(o.length, 1); assert.strictEqual(t.kisiler.length, 2);
});
test('izlenecekler(): duran dik kişi izlenmez, yatan kişi unutulana kadar izlenir', () => {
  const t = new DusmeTakipci();
  t.guncelle(0, [{ ...dik, hareket: 0.01 }]); assert.strictEqual(t.izlenecekler(0).length, 0);
  t.guncelle(1, [yatik(0.01)]); assert.strictEqual(t.izlenecekler(1).length, 1);
  assert.strictEqual(t.izlenecekler(1 + AYAR.UNUTMA_SN - 1).length, 1);
  assert.strictEqual(t.izlenecekler(1 + AYAR.UNUTMA_SN + 1).length, 0);
});
test('izlenecekler(): hareket eden kişi, hareketi durduktan sonra IZLEME_SN boyunca izlenir', () => {
  const t = new DusmeTakipci();
  t.guncelle(0, [{ ...dik, hareket: 0.3 }]);
  assert.strictEqual(t.izlenecekler(AYAR.IZLEME_SN - 0.5).length, 1);
  assert.strictEqual(t.izlenecekler(AYAR.IZLEME_SN + 0.5).length, 0);
});
test('izlenecekler(): bölge kişi merkezli ve devrilen bedeni kapsayacak kadar geniş', () => {
  const t = new DusmeTakipci();
  t.guncelle(0, [dik]); // kutu 100,100 40x120 -> merkez 120,160
  const [b] = t.izlenecekler(0);
  assert(Math.abs(b.x + b.w / 2 - 120) < 1e-9 && Math.abs(b.y + b.h / 2 - 160) < 1e-9);
  assert.strictEqual(b.w, 120 * AYAR.IZLEME_KENAR); assert.strictEqual(b.w, b.h);
});
test('bakılan bölgede 3 kez bulunamayan yatan kişi silinir; aynı yere yeni düşme yeniden alarm verir', () => {
  const t = new DusmeTakipci();
  const bolge = { x: 0, y: 0, w: 500, h: 500 };
  t.guncelle(0, [dik], bolge); t.guncelle(1, [yatik()], bolge); assert.strictEqual(t.guncelle(2, [yatik()], bolge).length, 1);
  t.guncelle(3, [], bolge); t.guncelle(4, [], bolge); assert.strictEqual(t.kisiler.length, 1); // 2 kayıp: hâlâ var
  t.guncelle(5, [], bolge); assert.strictEqual(t.kisiler.length, 0);                          // 3. kayıp: silindi
  t.guncelle(6, [dik], bolge); t.guncelle(7, [yatik()], bolge);
  assert.deepStrictEqual(t.guncelle(8, [yatik()], bolge).map(o => o.tur), ['dusme']);
});
test('yeni düşen kişi, yakındaki eski (görülmeyen) yatan kayıtla değil kendi kaydıyla eşleşir', () => {
  const t = new DusmeTakipci();
  // Eski kayıt: 0-2 sn'de düşmüş, sonra görülmemiş (götürülmüş)
  t.guncelle(0, [dik]); t.guncelle(1, [yatik()]); t.guncelle(2, [yatik()]);
  // Yeni kişi yakında dikiliyor (eski kaydın yarıçapı içinde), 6. sn'de aynı yere düşüyor
  const yeniDik = { kutu: { x: 60, y: 90, w: 40, h: 120 }, durum: 'dik', hareket: 0.3 };
  t.guncelle(5, [yeniDik]);
  t.guncelle(6, [yatik()]);
  assert.deepStrictEqual(t.guncelle(7, [yatik()]).map(o => o.tur), ['dusme']);
});
test('bölge dışındaki kişi kayıp sayılmaz', () => {
  const t = new DusmeTakipci();
  t.guncelle(0, [yatik()]);
  for (let s = 1; s <= 5; s++) t.guncelle(s, [], { x: 400, y: 400, w: 100, h: 100 });
  assert.strictEqual(t.kisiler.length, 1);
});
test('yalnızca kutu oranına dayalı "dik", yatan kişinin bayılma süresini bozmaz', () => {
  const t = new DusmeTakipci();
  const tur = [];
  for (let s = 0; s <= 6; s++) tur.push(...t.guncelle(s, [yatik(0.01)]));
  tur.push(...t.guncelle(7, [{ ...yatik(0.01), durum: 'dik', kaynak: 'kutu' }]));
  for (let s = 8; s <= 10; s++) tur.push(...t.guncelle(s, [yatik(0.01)]));
  assert.deepStrictEqual(tur.map(o => [o.tur, o.t]), [['bayilma', 10]]);
});
test('icIceleriAt: iç içe kutulardan skoru yüksek olan kalır, ayrı kişiler kalır', () => {
  const buyuk = { x: 0, y: 0, w: 100, h: 40, skor: 0.8 }, parca = { x: 10, y: 5, w: 40, h: 30, skor: 0.5 }, ayri = { x: 300, y: 0, w: 30, h: 80, skor: 0.6 };
  assert.deepStrictEqual(icIceleriAt([parca, ayri, buyuk]), [buyuk, ayri]);
});
console.log(`\n${ok} test gecti`);
