// Her UR Fall klibini sırayla test videosu olarak oynatır; takipçiye giden gözlemleri ve alarmları kaydeder.
// HIZ < 1 ise video yavaş oynatılır ve sayfanın saati (simdi) video zamanına bağlanır: böylece
// analiz bu dizüstünden 1/HIZ kat hızlı bir cihazda çalışıyormuş gibi olur.
// Sonuç: [klip başına bir JSON satırı]
(async () => {
  const ADLAR = ['adl-30-cam0','adl-33-cam0'], HIZ = 0.25;
  const out = [], bekle = ms => new Promise(r => setTimeout(r, ms));
  for (let i = 0; i < 180 && !oturum; i++) await bekle(1000);
  if (!oturum) return ['HATA model yok'];
  for (const k of kameralar) if (k.islenir) { islemeAyarla(k, false); k.etiket.querySelector('input').checked = false; }
  let kayit = null, taban = 0, aktif = null;
  if (HIZ < 1) simdi = () => taban + (aktif ? aktif.currentTime : 0);
  const asil = Dusme.DusmeTakipci.prototype.guncelle;
  Dusme.DusmeTakipci.prototype.guncelle = function (t, gozlemler, bolge) {
    const olaylar = asil.call(this, t, gozlemler, bolge);
    if (kayit && this === kayit.takipci) kayit.g.push({ v: +kayit.video.currentTime.toFixed(2), t: +t.toFixed(2),
      o: gozlemler.map(g => ({ k: [g.kutu.x, g.kutu.y, g.kutu.w, g.kutu.h].map(Math.round), s: +(g.kutu.skor ?? 0).toFixed(2), d: g.durum, kn: g.kaynak, a: g.kutu.aci == null ? null : Math.round(g.kutu.aci), h: +(g.hareket ?? 0).toFixed(3),
        n: (g.kutu.noktalar || []).map(p => [Math.round(p.x), Math.round(p.y), +p.s.toFixed(2)]) })),
      b: bolge ? [bolge.x, bolge.y, bolge.w, bolge.h].map(Math.round) : null, e: olaylar.map(e => e.tur) });
    return olaylar;
  };
  for (const ad of ADLAR) {
    taban += 1000; // her klipte saat ileri atlar, önceki klibin durumları karışmaz
    testVideosuAc(ad, '_test/urfd-rgb/' + ad + '.webm');
    const k = kameralar[0]; k.video.loop = false; k.video.playbackRate = HIZ; k.video.defaultPlaybackRate = HIZ;
    aktif = k.video;
    kayit = { takipci: k.dusmeTakipci, video: k.video, g: [] };
    const bas = performance.now();
    while (!k.video.ended && performance.now() - bas < 40000 / HIZ) await bekle(200);
    await bekle(500);
    out.push(JSON.stringify({ ad, hiz: HIZ, sure: +k.video.currentTime.toFixed(2), g: kayit.g }));
    kayit = null;
  }
  return out;
})()
