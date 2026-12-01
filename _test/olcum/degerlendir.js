// Kullanım: node degerlendir.js sonuc.jsonl [AYAR_ADI=deger ...]
// Kayıtlı gözlemleri (iskelet + kutu) dusme.js ile yeniden oynatır; ayar değiştirilerek eşik denenebilir.
const fs = require('fs');
const Dusme = require('/c/claude-lessons/ipcam/dusme.js'.replace(/^\/c\//, 'C:/'));
const [dosya, ...ayarlar] = process.argv.slice(2);
for (const a of ayarlar) { const [k, v] = a.split('='); Dusme.AYAR[k] = +v; }
const etiket = {};
for (const f of ['falls', 'adls']) for (const satir of fs.readFileSync(`C:/claude-lessons/ipcam/_test/urfd/urfall-cam0-${f}.csv`, 'utf8').trim().split('\n')) {
  const [ad, kare, l] = satir.split(','); const e = etiket[ad] ??= { yatma: null };
  if (+l === 1 && e.yatma === null) e.yatma = +kare / 30;
}
const kayitlar = fs.readFileSync(dosya, 'utf8').trim().split('\n').filter(s => s.startsWith('{')).map(s => JSON.parse(s));
const sonuc = { dusmeBulunan: 0, dusme: 0, yanlis: [], kacan: [], gecikme: [], adlYatan: [] };
for (const r of kayitlar) {
  const tk = new Dusme.DusmeTakipci(); const olaylar = [];
  for (const g of r.g) {
    const goz = g.o.map(o => {
      const kutu = { x: o.k[0], y: o.k[1], w: o.k[2], h: o.k[3], skor: o.s };
      const d = Dusme.durumBul(o.n.map(([x, y, s]) => ({ x, y, s })), kutu);
      return { kutu, durum: d.durum, kaynak: d.kaynak, hareket: o.h };
    });
    const bolge = Array.isArray(g.b) ? { x: g.b[0], y: g.b[1], w: g.b[2], h: g.b[3] } : null;
    for (const e of tk.guncelle(g.t, goz, bolge)) olaylar.push({ tur: e.tur, v: g.v });
  }
  const canli = r.g.flatMap(g => g.e.map(e => e + '@' + g.v)).join(',') || '-';
  const ad = r.ad.replace(/-cam\d$/, ''), dus = olaylar.find(o => o.tur === 'dusme');
  const adl = r.ad.startsWith('adl');
  const ozet = `${r.ad}: yeniden: ${olaylar.map(o => o.tur + '@' + o.v).join(',') || '-'} canlı: ${canli} | gözlem ${r.g.length} | durumlar ${r.g.map(g => g.o.map(o => o.d[0]).join('')||'_').join(' ')}`;
  if (adl) { if (olaylar.length) sonuc.yanlis.push(ozet + (etiket[ad]?.yatma != null ? ' (bilerek yatıyor)' : '')); }
  else { sonuc.dusme++; if (dus) { sonuc.dusmeBulunan++; sonuc.gecikme.push(+(dus.v - etiket[ad].yatma).toFixed(1)); } else sonuc.kacan.push(ozet); }
}
const adlSayi = kayitlar.filter(r => r.ad.startsWith('adl')).length;
console.log(`Düşme: ${sonuc.dusmeBulunan}/${sonuc.dusme} yakalandı; ADL yanlış alarm: ${sonuc.yanlis.length}/${adlSayi}`);
console.log('Gecikme (sn, yere yatıştan alarma, video zamanı):', sonuc.gecikme.sort((a, b) => a - b).join(' '));
console.log('\nKAÇAN:\n' + sonuc.kacan.join('\n') + '\n\nYANLIŞ ALARM:\n' + sonuc.yanlis.join('\n'));
