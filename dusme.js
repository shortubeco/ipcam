// Düşme ve bayılma tespiti mantığı (tarayıcıdan bağımsız, Node ile test edilebilir).
//
// Akış: D-FINE kişi kutusunu bulur -> pozKesiti() ile kutunun çevresinden 192x256'lık
// bir kesit alınır -> RTMPose-t bu kesitte 17 vücut noktası (COCO sırası) üretir ->
// pozCoz() noktaları video koordinatına çevirir -> durumBul() gövde açısından kişinin
// dik mi yatık mı olduğuna karar verir -> DusmeTakipci kişiyi zaman içinde izler:
//   Düşme  : kişi kısa süre önce dik görülmüşken yatık hâle geçerse
//   Bayılma: kişi yatık ve hareketsiz olarak BAYILMA_SN boyunca kalırsa

(function (kok) {
  const AYAR = {
    POZ_W: 192, POZ_H: 256,  // RTMPose-t giriş boyutu (genişlik x yükseklik)
    POZ_PAY: 1.25,           // kişi kutusunun çevresinden alınan pay (RTMPose eğitimindeki gibi)
    SIMCC_ORAN: 2,           // SimCC çıktısı giriş pikselinin bu katı çözünürlükte
    NOKTA_ESIK: 0.3,         // bu güvenin altındaki vücut noktaları kullanılmaz
    DIK_ACI: 35,             // vücut ekseni dikeyle bundan az açı yapıyorsa kişi dik
    YATIK_ACI: 45,           // bundan fazla açı yapıyorsa kişi yatık (UR Fall ölçümüyle 60'tan indirildi: yerdeki kişi çoğu zaman 50-58° okunuyor)
    YATIK_KUTU_ORAN: 1.2,    // vücut noktası yetersizse: kutu en/boy oranı bunun üstündeyse yatık
    DIK_KUTU_ORAN: 0.8,      // ... bunun altındaysa dik
    ONAY: 2,                 // yatık durumun kaç gözlemle doğrulanacağı
    ART_ARDA: 1,             // 1: düşme için yatık gözlemler art arda olmalı (arada iskeletten "eğik" gelirse sayım sıfırlanır)
    DUSME_PENCERE_SN: 4,     // dik görülmesiyle yatık görülmesi arası en fazla bu kadar sürerse düşme
    INIS_DUSUS_ORAN: 0.15,   // kontrollü iniş (oturup uzanma) düşme sayılmaz: dik ile yatık arasında iskelet "eğik" okunduysa ve
                             // son eğik gözlemden ilk yatık gözleme kutu merkezi, eğik kutunun uzun kenarının bu oranından az
                             // alçaldıysa kişi zaten oturmuştur. UR Fall: düşmelerde ara eğik ya yok ya da sonrasında %31-35 alçalma var;
                             // kanepeye uzanmada (adl-10, adl-11) alçalma ≤ %0. 0 kapatır.
    BAYILMA_SN: 10,          // yatık ve hareketsiz bu kadar kalırsa bayılma
    HAREKETSIZ_ORAN: 0.04,   // kutu içinde değişen piksel oranı bunun altındaysa kişi hareketsiz
    HAREKETLI_ORAN: 0.12,    // bunun üstündeyse kişi hareketli (yuruyus.js HAREKET_ORANI ile aynı)
    IZLEME_SN: 6,            // hareketi duran kişiye bu kadar süre daha bakılır (düşüp kalmış olabilir)
    IZLEME_KENAR: 1.6,       // izlenen bölge: kişi merkezli, kenarı kutunun uzun kenarının bu katı olan kare
    IC_ICE_ORAN: 0.7,        // bir kutunun bu oranı daha güvenilir bir kutunun içindeyse aynı kişi sayılır
    ESLESME: 1.2,            // eşleşme yarıçapı = ESLESME * kutunun uzun kenarı (öne düşen kişinin merkezi yaklaşık bir boy kayar)
    ESKILIK_CEZA: 0.5,       // eşleştirmede, kişinin en son görülmesinden beri geçen her saniyenin maliyeti
    UNUTMA_SN: 20,           // bu kadar süre görülmeyen kişi unutulur
    KAYIP_SAYI: 3,           // bulunduğu bölgeye bu kadar kez bakılıp bulunamayan kişi silinir (gitmiş ya da kaldırılmış)
  };

  // COCO vücut noktaları: 0 burun, 5/6 omuzlar, 11/12 kalçalar, 13/14 dizler, 15/16 ayak bilekleri
  const OMUZ = [5, 6], KALCA = [11, 12], DIZ = [13, 14], BILEK = [15, 16];
  // Çizim için iskelet bağlantıları
  const ISKELET = [[5, 6], [5, 7], [7, 9], [6, 8], [8, 10], [5, 11], [6, 12], [11, 12],
                   [11, 13], [13, 15], [12, 14], [14, 16], [0, 5], [0, 6]];

  // Kişi kutusundan poz modeline verilecek kesit (video koordinatında). Kesit, modelin
  // giriş oranında (192:256) ve kutudan POZ_PAY kat büyüktür; video dışına taşabilir.
  function pozKesiti(kutu, a = AYAR) {
    const oran = a.POZ_W / a.POZ_H;
    let w = kutu.w, h = kutu.h;
    if (w > h * oran) h = w / oran; else w = h * oran;
    w *= a.POZ_PAY; h *= a.POZ_PAY;
    return { x: kutu.x + kutu.w / 2 - w / 2, y: kutu.y + kutu.h / 2 - h / 2, w, h };
  }

  // SimCC çıktısını vücut noktalarına çevirir. simccX: Float32Array(17 * POZ_W*ORAN),
  // simccY: Float32Array(17 * POZ_H*ORAN). Dönüş: [{ x, y, s }] video koordinatında.
  function pozCoz(simccX, simccY, kesit, a = AYAR) {
    const nx = a.POZ_W * a.SIMCC_ORAN, ny = a.POZ_H * a.SIMCC_ORAN;
    const adet = simccX.length / nx;
    const noktalar = [];
    for (let k = 0; k < adet; k++) {
      let bx = 0, mx = -Infinity, by = 0, my = -Infinity;
      for (let i = 0; i < nx; i++) { const v = simccX[k * nx + i]; if (v > mx) { mx = v; bx = i; } }
      for (let i = 0; i < ny; i++) { const v = simccY[k * ny + i]; if (v > my) { my = v; by = i; } }
      noktalar.push({
        x: kesit.x + (bx / a.SIMCC_ORAN / a.POZ_W) * kesit.w,
        y: kesit.y + (by / a.SIMCC_ORAN / a.POZ_H) * kesit.h,
        s: Math.min(mx, my), // MMPose'daki gibi: iki eksenden düşük olanı
      });
    }
    return noktalar;
  }

  // Güvenilir noktaların ortası; hiçbiri güvenilir değilse null
  function orta(noktalar, idler, esik) {
    const iyi = idler.map(i => noktalar[i]).filter(n => n && n.s >= esik);
    if (!iyi.length) return null;
    return { x: iyi.reduce((t, n) => t + n.x, 0) / iyi.length, y: iyi.reduce((t, n) => t + n.y, 0) / iyi.length };
  }

  // İki nokta arasındaki doğrunun dikeyle yaptığı açı (derece, 0 = dik, 90 = yatay)
  const dikeyAci = (p, q) => Math.atan2(Math.abs(q.x - p.x), Math.abs(q.y - p.y)) * 180 / Math.PI;

  // Kişinin duruşu. Dönüş: { durum: "dik" | "egik" | "yatiyor" | "belirsiz", aci, kaynak }
  // Önce vücut ekseni (omuz ortası -> kalça ortası, kalça ortası -> diz/ayak bileği ortası)
  // kullanılır; noktalar yetersizse kutunun en/boy oranına bakılır.
  function durumBul(noktalar, kutu, a = AYAR) {
    const omuz = orta(noktalar, OMUZ, a.NOKTA_ESIK);
    const kalca = orta(noktalar, KALCA, a.NOKTA_ESIK);
    const alt = orta(noktalar, BILEK, a.NOKTA_ESIK) || orta(noktalar, DIZ, a.NOKTA_ESIK);
    const acilar = [];
    if (omuz && kalca) acilar.push(dikeyAci(omuz, kalca));
    if (kalca && alt) acilar.push(dikeyAci(kalca, alt));
    if (acilar.length) {
      const aci = acilar.reduce((t, x) => t + x, 0) / acilar.length;
      let durum = aci >= a.YATIK_ACI ? "yatiyor" : aci <= a.DIK_ACI ? "dik" : "egik";
      // Yerde yatan kişinin vücudu kadraj kenarında kesilince poz modeli onu "dik" okuyabiliyor.
      // Kutu belirgin biçimde yataysa bu "dik" okumaya güvenilmez (yeni düşme sayımını sıfırlamasın).
      if (durum === "dik" && kutu.w / kutu.h >= a.YATIK_KUTU_ORAN) durum = "belirsiz";
      return { durum, aci, kaynak: "iskelet" };
    }
    const oran = kutu.w / kutu.h;
    const durum = oran >= a.YATIK_KUTU_ORAN ? "yatiyor" : oran <= a.DIK_KUTU_ORAN ? "dik" : "belirsiz";
    return { durum, aci: null, kaynak: "kutu" };
  }

  // Aynı kişi için bulunan iç içe kutuları eler (yatan kişide model bazen gövdeyi ve
  // bacakları ayrı kutu olarak verir). Daha yüksek skorlu kutu kalır.
  function icIceleriAt(kutular, a = AYAR) {
    const kalan = [];
    for (const k of [...kutular].sort((p, q) => (q.skor || 0) - (p.skor || 0))) {
      const icinde = kalan.some(q => {
        const ix = Math.max(0, Math.min(k.x + k.w, q.x + q.w) - Math.max(k.x, q.x));
        const iy = Math.max(0, Math.min(k.y + k.h, q.y + q.h) - Math.max(k.y, q.y));
        return ix * iy >= a.IC_ICE_ORAN * Math.min(k.w * k.h, q.w * q.h);
      });
      if (!icinde) kalan.push(k);
    }
    return kalan;
  }

  // Bir kameradaki kişileri izler, düşme ve bayılma olaylarını üretir.
  class DusmeTakipci {
    constructor(ayar = {}) {
      this.ayar = { ...AYAR, ...ayar };
      this.kisiler = [];
      this.sayac = 0;
    }

    // t: saniye. gozlemler: [{ kutu: {x,y,w,h}, durum, kaynak, hareket }]
    // (durum/kaynak: durumBul() çıktısı; hareket: kutu içinde son ~0,5 sn'de değişen piksel oranı, 0-1)
    // bolge: bu analizde bakılan alan {x,y,w,h}. Verilirse, bu alanda olması gerekirken
    // görülmeyen kişilerin kayıp sayacı artar (yalnızca alandaki bütün kişiler gözlem
    // olarak verildiyse geçilmeli).
    // Dönüş: bu çağrıda oluşan olaylar [{ tur: "dusme" | "bayilma", kisiId, kutu, t }]
    guncelle(t, gozlemler, bolge = null) {
      const a = this.ayar;
      this.kisiler = this.kisiler.filter(k => t - k.son <= a.UNUTMA_SN);
      const kullanildi = new Set();
      const olaylar = [];

      for (const g of gozlemler) {
        const cx = g.kutu.x + g.kutu.w / 2, cy = g.kutu.y + g.kutu.h / 2;
        const uzun = Math.max(g.kutu.w, g.kutu.h);
        // Yarıçap içindeki kişilerden "maliyeti" en düşük olan seçilir: uzaklık (yarıçapa oranla)
        // + en son görülmeden bu yana geçen süre. Böylece birkaç saniyedir görülmeyen eski bir
        // kayıt (ör. kaldırılıp götürülmüş yatan kişi), az önce görülen kişiye tercih edilmez.
        let kisi = null, enIyi = Infinity;
        for (const k of this.kisiler) {
          if (kullanildi.has(k)) continue;
          const yaricap = a.ESLESME * Math.max(uzun, k.uzun);
          const d = Math.hypot(cx - k.x, cy - k.y);
          const maliyet = d / yaricap + a.ESKILIK_CEZA * Math.max(0, t - k.son);
          if (d <= yaricap && maliyet < enIyi) { kisi = k; enIyi = maliyet; }
        }
        if (!kisi) {
          kisi = { id: ++this.sayac, sonDik: null, sonEgik: null, sonHareketli: null, yatikSayi: 0, ardisikYatik: 0, yatikBas: null, hareketsizBas: null, dusmeVerildi: false, bayilmaVerildi: false };
          this.kisiler.push(kisi);
        }
        Object.assign(kisi, { x: cx, y: cy, uzun, kutu: g.kutu, son: t, durum: g.durum, kayip: 0 });
        if ((g.hareket ?? 0) >= a.HAREKETLI_ORAN) kisi.sonHareketli = t;
        kullanildi.add(kisi);

        if (g.durum === "dik") {
          if (g.kaynak === "kutu") {
            // Yalnızca kutu oranına dayalı "dik" zayıf bir kanıt: yatan kişinin dik duran
            // bir parçası (ör. bacaklar) da böyle görünebilir. Yatan kişinin durumunu bozmaz.
            if (kisi.yatikBas === null) kisi.sonDik = t;
            continue;
          }
          // Ayağa kalktı ya da hiç düşmedi: yeni bir düşme için her şeyi sıfırla
          Object.assign(kisi, { sonDik: t, sonEgik: null, yatikSayi: 0, ardisikYatik: 0, yatikBas: null, hareketsizBas: null, dusmeVerildi: false, bayilmaVerildi: false });
          continue;
        }
        if (g.durum !== "yatiyor") { // eğik / belirsiz: karar verme, durumu koru
          // Kararsız açı (ör. kanepeye yavaşça uzanma) art arda yatık sayımını bozar
          if (a.ART_ARDA && g.durum === "egik" && g.kaynak === "iskelet") kisi.ardisikYatik = 0;
          // Dik ile ilk yatık arasındaki son "eğik" gözlem (kontrollü iniş için)
          if (g.durum === "egik" && g.kaynak === "iskelet" && kisi.yatikBas === null) kisi.sonEgik = { cy, uzun };
          continue;
        }

        kisi.yatikSayi++;
        kisi.ardisikYatik = (kisi.ardisikYatik || 0) + 1;
        if (kisi.yatikBas === null) {
          kisi.yatikBas = t;
          // Düşmede eğik an havada geçer, ardından beden yere iner; oturup uzanan kişi eğikken zaten alçalmıştır
          kisi.kontrollu = a.INIS_DUSUS_ORAN > 0 && kisi.sonEgik !== null && cy - kisi.sonEgik.cy < a.INIS_DUSUS_ORAN * kisi.sonEgik.uzun;
        }
        const onayli = a.ART_ARDA ? kisi.ardisikYatik >= a.ONAY : kisi.yatikSayi >= a.ONAY;
        const kontrollu = kisi.kontrollu;
        if (!kisi.dusmeVerildi && onayli && !kontrollu && kisi.sonDik !== null && kisi.yatikBas - kisi.sonDik <= a.DUSME_PENCERE_SN) {
          kisi.dusmeVerildi = true;
          olaylar.push({ tur: "dusme", kisiId: kisi.id, kutu: g.kutu, t });
        }
        if ((g.hareket ?? 1) < a.HAREKETSIZ_ORAN) { if (kisi.hareketsizBas === null) kisi.hareketsizBas = t; }
        else kisi.hareketsizBas = null;
        if (!kisi.bayilmaVerildi && kisi.yatikSayi >= a.ONAY && kisi.hareketsizBas !== null && t - kisi.hareketsizBas >= a.BAYILMA_SN) {
          kisi.bayilmaVerildi = true;
          olaylar.push({ tur: "bayilma", kisiId: kisi.id, kutu: g.kutu, t });
        }
      }

      // Bakılan alanda olması gerekirken bulunamayanlar: art arda KAYIP_SAYI kez olursa silinir
      if (bolge) {
        for (const k of this.kisiler) {
          if (kullanildi.has(k)) continue;
          if (k.x >= bolge.x && k.x <= bolge.x + bolge.w && k.y >= bolge.y && k.y <= bolge.y + bolge.h) k.kayip = (k.kayip || 0) + 1;
        }
        this.kisiler = this.kisiler.filter(k => (k.kayip || 0) < a.KAYIP_SAYI);
      }
      return olaylar;
    }

    // Sahnede hareket olmasa da bakılmaya devam edilecek bölgeler (video koordinatında kare):
    //  - yatık görülen kişiler (bayılma ancak böyle anlaşılır),
    //  - son IZLEME_SN içinde hareketli görülen kişiler (düşüp hareketsiz kalmış olabilirler;
    //    yalnızca hareketli bölgelere bakılsaydı düşüşün hemen ardından gözden kaçarlardı).
    // Bölge kişi merkezlidir ve devrilen bedeni de kapsayacak kadar geniştir.
    izlenecekler(t) {
      const a = this.ayar;
      return this.kisiler
        .filter(k => t - k.son <= a.UNUTMA_SN && (k.yatikBas !== null || (k.sonHareketli !== null && t - k.sonHareketli <= a.IZLEME_SN)))
        .map(k => { const kenar = k.uzun * a.IZLEME_KENAR; return { x: k.x - kenar / 2, y: k.y - kenar / 2, w: kenar, h: kenar }; });
    }
  }

  const disa = { AYAR, ISKELET, pozKesiti, pozCoz, durumBul, icIceleriAt, DusmeTakipci };
  if (typeof module !== 'undefined' && module.exports) module.exports = disa;
  else kok.Dusme = disa;
})(typeof window !== 'undefined' ? window : globalThis);
