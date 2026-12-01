// Kullanım: node ozellik.js <iskelet.jsonl> [...]  — klip başına kavga özelliklerini hesaplar, kavga/kavga değil dağılımlarını karşılaştırır.
// Etiket klip adından: "fi" / "violent" içeren kavga, "nofi" / "non-violent" içeren kavga değil.
const fs = require('fs');
const ESIK = 0.3;
const iyi = (n, i) => n[i] && n[i][2] >= ESIK ? { x: n[i][0], y: n[i][1] } : null;
const orta = (n, ids) => { const p = ids.map(i => iyi(n, i)).filter(Boolean); return p.length ? { x: p.reduce((t, q) => t + q.x, 0) / p.length, y: p.reduce((t, q) => t + q.y, 0) / p.length } : null; };
const uz = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// Kişinin gövde ölçüsü: omuz ortası - kalça ortası (yoksa kutu boyunun 1/3'ü)
function kisi(p) {
  const omuz = orta(p.n, [5, 6]), kalca = orta(p.n, [11, 12]);
  const govde = omuz && kalca ? Math.max(uz(omuz, kalca), p.b[3] / 6) : p.b[3] / 3;
  const merkez = omuz && kalca ? { x: (omuz.x + kalca.x) / 2, y: (omuz.y + kalca.y) / 2 } : { x: p.b[0] + p.b[2] / 2, y: p.b[1] + p.b[3] / 2 };
  return { ...p, omuz, kalca, govde, merkez, bas: iyi(p.n, 0) || omuz };
}

// Kareler arası kişi eşleştirme (merkez uzaklığı < 1.5 gövde)
function izle(kareler) {
  let sayac = 0, onceki = [];
  for (const k of kareler) {
    k.p = k.p.map(kisi); const kul = new Set();
    for (const q of k.p) {
      let en = null, d0 = Infinity;
      for (const o of onceki) { if (kul.has(o)) continue; const d = uz(q.merkez, o.merkez); if (d < 1.5 * Math.max(q.govde, o.govde) && d < d0) { en = o; d0 = d; } }
      if (en) { kul.add(en); q.id = en.id; q.onceki = en; } else q.id = ++sayac;
    }
    onceki = k.p;
  }
}

// Uç noktaların (bilekler, ayak bilekleri) gövde merkezine göre hızı, gövde/saniye
const UCLAR = [9, 10, 15, 16];
function ucHizi(q, dt) {
  if (!q.onceki) return null;
  const hz = [];
  for (const i of UCLAR) {
    const a = iyi(q.n, i), b = iyi(q.onceki.n, i); if (!a || !b) continue;
    const ga = { x: a.x - q.merkez.x, y: a.y - q.merkez.y }, gb = { x: b.x - q.onceki.merkez.x, y: b.y - q.onceki.merkez.y };
    hz.push(Math.hypot(ga.x - gb.x, ga.y - gb.y) / q.govde / dt);
  }
  return hz.length ? Math.max(...hz) : null;
}

function klipOzellik(r) {
  izle(r.k); const dt = 1 / r.fps;
  let maxHiz = 0, maxCiftHiz = 0, minYakin = Infinity, temas = 0, kisiOrt = 0, ciftKare = 0;
  const hizlar = [];
  for (const k of r.k) {
    kisiOrt += k.p.length / r.k.length;
    for (const q of k.p) { q.hiz = ucHizi(q, dt); if (q.hiz != null) { hizlar.push(q.hiz); maxHiz = Math.max(maxHiz, q.hiz); } }
    for (let i = 0; i < k.p.length; i++) for (let j = i + 1; j < k.p.length; j++) {
      const a = k.p[i], b = k.p[j];
      const yakin = uz(a.merkez, b.merkez) / Math.max(a.govde, b.govde); // gövde boyu cinsinden
      minYakin = Math.min(minYakin, yakin);
      if (yakin < 2.5) {
        ciftKare++;
        maxCiftHiz = Math.max(maxCiftHiz, Math.min(a.hiz ?? 0, b.hiz ?? 0) + Math.max(a.hiz ?? 0, b.hiz ?? 0)); // ikisinin toplamı
        // temas: birinin bileği ötekinin baş/gövdesine 0.6 gövde mesafesinde
        for (const [x, y] of [[a, b], [b, a]]) for (const w of [9, 10]) { const p = iyi(x.n, w); if (!p) continue;
          for (const h of [y.bas, y.merkez].filter(Boolean)) if (uz(p, h) < 0.6 * y.govde) temas++; }
      }
    }
  }
  hizlar.sort((a, b) => a - b);
  return { ad: r.ad, kavga: /(^|-)fi\d|(^|-)violent/.test(r.ad) && !/non-?violent|nofi/.test(r.ad),
    kare: r.k.length, kisiOrt: +kisiOrt.toFixed(1), maxHiz: +maxHiz.toFixed(2), p90Hiz: +(hizlar[Math.floor(hizlar.length * 0.9)] ?? 0).toFixed(2),
    minYakin: +minYakin.toFixed(2), ciftKare, maxCiftHiz: +maxCiftHiz.toFixed(2), temas };
}

// AUC: özellik kavgayı ne kadar iyi sıralıyor (0.5 = yazı tura, 1 = kusursuz)
function auc(liste, f) {
  const p = liste.filter(x => x.kavga).map(f), n = liste.filter(x => !x.kavga).map(f);
  let s = 0; for (const a of p) for (const b of n) s += a > b ? 1 : a === b ? 0.5 : 0;
  return +(s / (p.length * n.length)).toFixed(3);
}
module.exports = { klipOzellik, auc, kisi, izle, ucHizi, iyi, uz };

if (require.main === module) {
  const kayit = process.argv.slice(2).flatMap(f => fs.readFileSync(f, 'utf8').trim().split('\n')).map(s => JSON.parse(s)).filter(r => r.k);
  const oz = kayit.map(klipOzellik);
  if (process.env.AYRINTI) for (const o of oz) console.log(JSON.stringify(o));
  const kv = oz.filter(o => o.kavga).length;
  console.log(`klip: ${oz.length} (kavga ${kv}, değil ${oz.length - kv})`);
  const med = (a) => { a = [...a].sort((x, y) => x - y); return a[Math.floor(a.length / 2)]; };
  for (const f of ['kisiOrt', 'maxHiz', 'p90Hiz', 'maxCiftHiz', 'temas', 'ciftKare']) {
    const k = oz.filter(o => o.kavga).map(o => o[f]), d = oz.filter(o => !o.kavga).map(o => o[f]);
    console.log(f.padEnd(11), 'AUC', auc(oz, o => o[f]), ' medyan kavga', med(k), ' değil', med(d));
  }
  console.log('minYakin    AUC', auc(oz, o => -o.minYakin), '(küçük = yakın)');
}
