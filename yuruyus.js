// Yürüyüş tespiti mantığı (tarayıcıdan bağımsız, Node ile test edilebilir).
//
// Fikir: Model her karede "insan" kutularını verir. Bir kutunun içinde, yarım saniye
// önceki kareye göre yeterince piksel değişmişse o kişi hareket ediyordur. Aynı kişi
// art arda ONAY kez hareketli görülünce yürüyüş alarmı üretilir. Böylece duran kişiler,
// insana benzeyen sabit nesneler (trafik lambası vb.) ve tek karelik hatalar elenir.

(function (kok) {
  const AYAR = {
    FARK_ESIGI: 18,        // iki gri kare arasında "değişti" sayılacak piksel farkı (0-255)
    HAREKET_ORANI: 0.12,   // kutudaki değişen piksel oranı bunun üstündeyse kişi hareketli
    ONAY: 2,               // alarm için aynı kişinin kaç kez hareketli görülmesi gerekir
    ESLESME_TABAN: 1.0,    // eşleşme yarıçapı = (TABAN + HIZ * geçen sn) * kutu boyu
    ESLESME_HIZ: 1.5,
    UNUTMA_SN: 15,         // bu kadar süre görülmeyen kişi unutulur
  };

  // Gri kare: { w, h, veri: Uint8Array(w*h) }. kutu: kaynak video koordinatında
  // { x, y, w, h }; olcekX/olcekY kaynak -> gri kare dönüşümü.
  function hareketOrani(onceki, simdiki, kutu, olcekX, olcekY, esik = AYAR.FARK_ESIGI) {
    const x0 = Math.max(0, Math.floor(kutu.x * olcekX));
    const y0 = Math.max(0, Math.floor(kutu.y * olcekY));
    const x1 = Math.min(simdiki.w, Math.ceil((kutu.x + kutu.w) * olcekX));
    const y1 = Math.min(simdiki.h, Math.ceil((kutu.y + kutu.h) * olcekY));
    let toplam = 0, degisen = 0;
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const i = y * simdiki.w + x;
        toplam++;
        if (Math.abs(simdiki.veri[i] - onceki.veri[i]) > esik) degisen++;
      }
    }
    return toplam ? degisen / toplam : 0;
  }

  // İki gri kare arasındaki hareketli bölgeleri kümeler. Kare `hucre` px'lik hücrelere
  // bölünür; içinde en az `minPiksel` değişen piksel olan hücreler komşuluk ile birleştirilir.
  // Dönüş: gri kare koordinatında [{ x, y, w, h, hucre }], büyükten küçüğe.
  function hareketKumeleri(onceki, simdiki, { esik = AYAR.FARK_ESIGI, hucre = 10, minPiksel = 6, enFazla = 8 } = {}) {
    const gw = Math.ceil(simdiki.w / hucre), gh = Math.ceil(simdiki.h / hucre);
    const sayim = new Uint16Array(gw * gh);
    for (let y = 0; y < simdiki.h; y++) {
      for (let x = 0; x < simdiki.w; x++) {
        const i = y * simdiki.w + x;
        if (Math.abs(simdiki.veri[i] - onceki.veri[i]) > esik) sayim[((y / hucre) | 0) * gw + ((x / hucre) | 0)]++;
      }
    }
    const etiket = new Int32Array(gw * gh).fill(-1);
    const kumeler = [];
    for (let s = 0; s < gw * gh; s++) {
      if (sayim[s] < minPiksel || etiket[s] >= 0) continue;
      const yigin = [s];
      etiket[s] = kumeler.length;
      let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1, adet = 0;
      while (yigin.length) {
        const c = yigin.pop(), cx = c % gw, cy = (c / gw) | 0;
        adet++;
        x0 = Math.min(x0, cx); y0 = Math.min(y0, cy); x1 = Math.max(x1, cx); y1 = Math.max(y1, cy);
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const nx = cx + dx, ny = cy + dy;
          if (nx < 0 || ny < 0 || nx >= gw || ny >= gh) continue;
          const n = ny * gw + nx;
          if (sayim[n] >= minPiksel && etiket[n] < 0) { etiket[n] = kumeler.length; yigin.push(n); }
        }
      }
      kumeler.push({
        x: x0 * hucre, y: y0 * hucre,
        w: Math.min(simdiki.w, (x1 + 1) * hucre) - x0 * hucre,
        h: Math.min(simdiki.h, (y1 + 1) * hucre) - y0 * hucre,
        hucre: adet,
      });
    }
    return kumeler.sort((a, b) => b.hucre - a.hucre).slice(0, enFazla);
  }

  // Hareket kümelerini modele verilecek kare (kare şeklinde) kesitlere dönüştürür.
  // Birbirine yakın kümeler tek kesitte toplanır. Girdi/çıktı kaynak video koordinatında.
  // minKenar: küçük kümeler bu boyuta büyütülerek kesilir (model için yakınlaştırma etkisi).
  function kesitler(kumeler, vw, vh, { minKenar = 240, pay = 1.4 } = {}) {
    const enBuyuk = Math.min(vw, vh);
    const kare = (x0, y0, x1, y1) => {
      const kenar = Math.min(enBuyuk, Math.max(minKenar, Math.max(x1 - x0, y1 - y0) * pay));
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      const x = Math.min(vw - kenar, Math.max(0, cx - kenar / 2));
      const y = Math.min(vh - kenar, Math.max(0, cy - kenar / 2));
      return { x, y, w: kenar, h: kenar };
    };
    const gruplar = [];
    for (const k of kumeler) {
      const kx1 = k.x + k.w, ky1 = k.y + k.h;
      const g = gruplar.find(g => Math.max(g.x1, kx1) - Math.min(g.x0, k.x) <= enBuyuk / pay &&
                                 Math.max(g.y1, ky1) - Math.min(g.y0, k.y) <= enBuyuk / pay);
      if (g) { g.x0 = Math.min(g.x0, k.x); g.y0 = Math.min(g.y0, k.y); g.x1 = Math.max(g.x1, kx1); g.y1 = Math.max(g.y1, ky1); }
      else gruplar.push({ x0: k.x, y0: k.y, x1: kx1, y1: ky1 });
    }
    return gruplar.map(g => kare(g.x0, g.y0, g.x1, g.y1));
  }

  // Bir kameradaki kişileri ayak noktalarından takip eder ve yeni yürüyüşleri döndürür.
  class YuruyusTakipci {
    constructor(ayar = {}) {
      this.ayar = { ...AYAR, ...ayar };
      this.kisiler = [];
      this.sayac = 0;
    }

    // t: saniye cinsinden zaman. hareketliKutular: [{ x, y, w, h, skor }]
    // Dönüş: bu çağrıda ilk kez yürüyüş onayı alan kişiler.
    guncelle(t, hareketliKutular) {
      const a = this.ayar;
      this.kisiler = this.kisiler.filter(k => t - k.son <= a.UNUTMA_SN);
      const kullanildi = new Set();
      const yeniAlarmlar = [];
      const sirali = [...hareketliKutular].sort((p, q) => (q.skor || 0) - (p.skor || 0));

      for (const kutu of sirali) {
        const ax = kutu.x + kutu.w / 2, ay = kutu.y + kutu.h;
        let enIyi = null, enIyiMesafe = Infinity;
        for (const k of this.kisiler) {
          if (kullanildi.has(k)) continue;
          const gecen = Math.min(10, Math.max(0, t - k.son));
          const yaricap = (a.ESLESME_TABAN + a.ESLESME_HIZ * gecen) * Math.max(kutu.h, k.h);
          const d = Math.hypot(ax - k.x, ay - k.y);
          if (d <= yaricap && d < enIyiMesafe) { enIyi = k; enIyiMesafe = d; }
        }
        let kisi = enIyi;
        if (kisi) {
          Object.assign(kisi, { x: ax, y: ay, h: kutu.h, son: t });
          kisi.vurus++;
        } else {
          kisi = { id: ++this.sayac, x: ax, y: ay, h: kutu.h, son: t, vurus: 1, alarm: false };
          this.kisiler.push(kisi);
        }
        kullanildi.add(kisi);
        if (!kisi.alarm && kisi.vurus >= a.ONAY) {
          kisi.alarm = true;
          yeniAlarmlar.push({ kisiId: kisi.id, kutu, t });
        }
      }
      return yeniAlarmlar;
    }
  }

  const disa = { AYAR, hareketOrani, hareketKumeleri, kesitler, YuruyusTakipci };
  if (typeof module !== 'undefined' && module.exports) module.exports = disa;
  else kok.Yuruyus = disa;
})(typeof window !== 'undefined' ? window : globalThis);
