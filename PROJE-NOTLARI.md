# IP Kamera Yaya/Araç Tespiti – Proje Notları

Son güncelleme: 17 Kasım 2026. Bir sonraki oturumda kaldığımız yerden devam etmek için.
**18 Kasım 2026:** Kullanıcı "biten 50 klip yeterli" dedi; kalan 129 klip koşulmayacak, ölçüm `s.jsonl` (50 klip) ile yapılacak. Kullanıcı mevcut sayfayı paylaşımlı hostinge yüklemek istedi. Yükleme paketi hazırlandı: `C:\claude-lessons\ipcam-site.zip` (39,9 MB, 14 dosya, yollar `/` ile). Kavga işi sayfada yok, yalnızca `_test/` araçlarında. Kullanıcı yükleyince canlı adres ve sunucu türü sorulacak, site kontrol edilecek.
**1 Aralık 2026:** Proje GitHub'a gönderildi: https://github.com/shortubeco/ipcam (public, `main`). Veri setleri, ölçüm çıktıları ve D-FINE s/m modelleri `.gitignore` ile dışarıda; `_test/` içinden yalnızca betikler, listeler ve `dusme-sahte.webm` repoda.
Önceki kalınan yer (17 Kasım 2026, gece): 3a, kavga tespiti. D-FINE s ile iskelet çıkarma koşusu bilerek durduruldu. 179 klibin 50'si bitti ve `_test/kavga/s.jsonl` dosyasında; kalan 129 klip `_test/kavga/s-kalan.txt` dosyasında.

Sonraki oturumda sırasıyla:
1. php sunucusunu aç: proje klasöründe `php -S 127.0.0.1:8123`.
2. Kalan klipleri koş (arka planda, ~1 saat): `MODEL=dfine_s_obj2coco bash _test/kavga/cikar-hepsi.sh s-kalan.txt s.jsonl`. Betik çıktıya ekler, sıfırlamaz.
3. `node _test/kavga/ozellik.js _test/kavga/s.jsonl` ile kavga özelliklerinin AUC değerlerini al. Nano sonucu 0,55 idi.
   - AIRTLab ve İTÜ'yü ayrı ayrı da değerlendir; ad öneki `air-` ya da `itu-`.
4. Sonuca göre kural tasarla. Yetmezse iskelet dizisi üzerinde küçük bir model öner. Kullanıcıya özet ver.
- Not: AIRTLab'da her karede 4 kişi çıkması doğru. 3 oyuncu ve kadraj altında bir izleyici var; görsel kontrol `_test/kavga/kontrol/air-nv2.jpg`.

## Yol haritası (17 Kasım 2026'da kullanıcıyla belirlendi)
Kullanıcının talimatı: "en uygun sıralamaya göre ilerle; sonraki adıma geçmeden önce beni bilgilendir ve onay al." Her adımın sonunda durulur, özet verilir, onay alınır.
1. [x] **Tarayıcıda düşme ve bayılma, iskelet kurallarıyla:** Poz modeli ve kurallar eklendi (ayrıntılar aşağıda).
2. [x] **Gerçek veriyle ölçüm:** Kullanıcı onayladı. Kullanıcının videosu yoktu, açık veri seti bulundu. Kullanıcı "30 video yeterli" dedi. Sonuçlar aşağıda.

### 2. adım: UR Fall ölçümü (17 Kasım 2026)
- **Veri:** UR Fall Detection Dataset (Rzeszów Üniv., https://fenix.ur.edu.pl/~mkepski/ds/uf.html).
  - Lisans: CC BY-NC-SA 4.0. Yalnızca iç değerlendirmede kullanılır; dağıtılmaz, ürüne konmaz.
  - 30 düşme var; her düşme cam0 (duvar hizası) ve cam1 (tavandan dik) ile çekilmiş. Ayrıca 40 günlük aktivite (ADL) var, yalnızca cam0.
  - `_test/urfd/`: indirilen ham mp4 dosyaları (100 adet; sol yarı derinlik, sağ yarı RGB, 640x240) ve kare etiketleri (`urfall-cam0-*.csv`, 3. sütun: -1 ayakta, 0 düşüyor, 1 yerde).
  - `_test/urfd-rgb/`: 56 klip dönüştürüldü. Dönüştürme yalnızca RGB yarıyı alır ve sona 8 sn son kareyi ekler, çünkü klipler düşmeden hemen sonra bitiyor.
  - Bayılma bu veriyle ölçülemez (sondaki sabit kare yapay hareketsizlik).
- **Seçilen 30 klip:** `_test/olcum/klipler.txt`. 16'sı düşme (fall-01..08, iki kamera), 14'ü ADL (8 normal, 6 bilerek yatma).
- **Araçlar (`_test/olcum/`):**
  - `olc-hepsi.sh <çıktı.jsonl> [hız] [liste]`: sayfayı headless Chrome'da açar, klipleri test videosu olarak oynatır, takipçiye giden her gözlemi kaydeder. Hız < 1 ise video yavaş oynar ve sayfanın saati (`simdi`, index.html'de bu yüzden `let`) video zamanına bağlanır. Bu, 1/hız kat hızlı bir cihazı taklit eder. Koşmak için php sunucusu 8123'te açık olmalı.
  - `degerlendir.js <jsonl> [AYAR=değer ...]`: kayıtları dusme.js ile yeniden oynatır. Ayarlar sayfayı yeniden çalıştırmadan denenebilir.
- **Sonuçlar:**
  - **Gerçek hızda (bu dizüstü, analiz başına ~3 sn):** 0/16 düşme yakalandı, 0/14 yanlış alarm. Klip başına 1–3 gözlem alındı; düşme 1 sn'den kısa sürdüğü için yakalanamıyor. Sonuç: bu dizüstü düşme tespiti için yetersiz, en az ~4 kat hızlı cihaz gerekli.
  - **¼ hızda, eski eşiklerle (~0,7 sn/analiz):** 4/16 yakalandı, 0/14 yanlış alarm.
  - **Görülen sorunlar:**
    - Yerdeki kişi iskelette 50–58° okunuyordu ve "eğik" sayılıyordu.
    - Öne düşen kişinin merkezi kaydığı için yeni kişi sanılıyordu.
    - Kadraj kenarında kesilen yatan kişi "dik" okunup sayımı sıfırlıyordu.
    - Kanepeye uzanma (adl-10) eşik gevşetilince yanlış alarm veriyordu.
  - **Yapılan değişiklikler (dusme.js):**
    - YATIK_ACI 60→45.
    - ESLESME 1.0→1.2.
    - Dik iskelet ile yatay kutu (en/boy ≥ 1.2) birlikteyse sonuç "belirsiz".
    - ART_ARDA=1: düşme onayı art arda yatık gözlem ister; iskeletten "eğik" gelirse sayım sıfırlanır.
    - Ayağa kalkınca art arda sayacının sıfırlanmaması hatası düzeltildi.
    - 24 birim testi geçiyor.
  - **Yeni eşiklerle yeniden oynatma:**
    - cam0 (duvar hizası): 8/8 düşme, gecikme yere yatıştan 0,6–2,3 sn.
    - cam1 (tavandan dik): 0/8. Gövde açısı yöntemi tepeden bakışta çalışmaz; okulda kameralar açılı duvar montajı olmalı.
    - ADL: 0/14 yanlış alarm.
  - **Canlı doğrulama koşusu (cam0 + ADL, 22 klip, ¼ hız), tamamlandı:** Tüm kayıtlar `_test/olcum/sonuc-v2-tum.jsonl` dosyasında (v2 + v2b). 10 ADL klibi iki kez koşuldu, bu yüzden dosyada 32 kayıt var.
    - Düşme: 7/8 yakalandı, gecikme yere yatıştan 0,7–2,0 sn.
    - Kaçan fall-05-cam0: kişi yalnızca bir kez yatık görüldü, sonra tespit edilemedi.
    - Normal ADL (8 klip): yanlış alarm yok.
    - Bilerek yatma ADL (6 klip): 2'sinde yanlış "Düşme" alarmı çıktı. adl-10 (kanepeye uzanma) iki koşuda da, adl-11 iki koşudan birinde. Klip bazında 2/14, koşu bazında 3/24.
    - Yeniden oynatmada görülmeyen bu alarmlar canlıda çıktı, çünkü canlıda gözlem sayısı daha fazla (16–21).
  - **Düzeltme: kontrollü iniş kuralı (`INIS_DUSUS_ORAN` 0,15).**
    - Uzanan kişi önce oturuyor, bu yüzden dik ile yatık arasında iskeletten "eğik" okunuyor ve bu anda zaten alçalmış oluyor. Sonrasında kutu merkezi hiç alçalmıyor (≤ %0).
    - Düşmede ara "eğik" çoğunlukla yok. Varsa düşme anında havada yakalanmış oluyor ve sonrasında merkez eğik kutunun uzun kenarının %31–35'i kadar alçalıyor (eski koşu, fall-02 ve fall-08).
    - Kural: ara eğik varsa ve son eğikten ilk yatığa merkez %15'ten az alçaldıysa düşme alarmı verilmez.
    - İlk denenen "ara eğik ≥0,5 sn ise düşme değil" kuralı eski koşuda 2 gerçek düşmeyi kaçırttı, bu yüzden bırakıldı.
    - **Sonuç:** son koşu 7/8 düşme, yanlış alarm 3/24 → 0/24. Eski koşuda düşme 8/16 → 8/16 (kayıp yok). 27 birim testi geçiyor.
    - **Sınır:** Hızlı cihazda eğik gözlem düşmenin sonuna, yere yakın bir ana denk gelirse alçalma küçük kalır ve düşme kaçabilir. Uç cihaz aşamasında yeniden ölçülmeli.
- **Uyarılar:**
  - Örneklem küçük: 8 düşme, tek oda, tek kişi.
  - Bilerek yatma ADL'lerinin çoğunda kişi yatakta hiç tespit edilmedi. Bu yüzden yanlış alarm testi zayıf.
  - Okul koşulu (kalabalık, uzak kamera) için Le2i benzeri ek veri ya da kendi canlandırma kayıtlarımız gerekli.
  - Le2i'nin resmî sayfası (UBFC) erişimi engelliyordu; Montreal çok kameralı veri setinin indirme adresi bulunamadı.
3. [~] **Kullanıcının Jetson'u yok (17 Kasım 2026).** 3. adım ikiye bölündü ve kullanıcı onayladı: 3a, cihazdan bağımsız kavga tespiti (ölçüm bu dizüstünde yavaş oynatmayla, eğitim gerekirse Colab); 3b, cihaz seçimi sonra (Jetson Orin Nano / RPi5 + Hailo / Intel NPU mini PC karşılaştırması).
   - **3a araştırması, kavga veri setleri:**
     - AIRTLab: 350 klip (230 şiddet, 120 şiddetsiz; sarılma ve alkış gibi zor örnekler var), tek oda, tavan köşesinden 2 kamera, 1080p. GitHub'da açık. "Araştırma ve eğitim amaçlı serbest", resmî lisans yok.
     - Surveillance Camera Fight (Aktı, Ekenel, İTÜ 2019): 300 klip × 2 sn, kavgalar YouTube'dan. Repo MIT, ama görüntülerin hakları YouTube sahiplerinde.
     - RWF-2000: 2000 klip, gerçek güvenlik kamerası görüntüsü. Videolar indirilemiyor; laboratuvara başvuru gerekli. Ticari kullanım ve dağıtım onaysız yasak.
     - Kampüs şiddeti (IEEE DataPort): 160 canlandırma klibi, CC BY 4.0, ama IEEE aboneliği gerekiyor.
     - UBI-Fights: sitesi erişilemedi (bağlantı reddedildi).
     - Real Life Violence: lisansı belirsiz (YouTube kaynaklı).
   - **3a yöntemi (kullanıcı onayladı): iskeletten kavga.** Önce kurallar (yakınlık + uçların gövdeye göre hızı + temas), yetmezse iskelet dizisi üzerinde küçük bir model.
   - **Araçlar (`_test/kavga/`):**
     - `cikar-hepsi.sh <liste> <çıktı.jsonl>`: listede her satır "ad url". `MODEL=dfine_s_obj2coco` verilirse kişi tespiti o modelle yapılır.
     - `cikar-sablon.js`: kareleri 5 fps'de ilerletir. D-FINE 3 karede bir çalışır, arada kutu iskeletten güncellenir. Kişi başına 4 kişiye kadar iskelet çıkarır.
     - `ozellik.js <jsonl>`: klip başına özellik ve AUC.
     - `goster.js`: kareye iskelet çizip jpg üretir (kontrol için).
     - Veriler `_test/kavga/itu/` ve `_test/kavga/airtlab/` klasörlerinde.
   - **Bulgu (17 Kasım 2026):** D-FINE nano, kavga görüntülerinde kavga edenleri bulamıyor (güven 0,1–0,25, eşik 0,3). İTÜ'nün 300 klibiyle tüm özelliklerde AUC 0,55 çıktı (`itu-nano.jsonl`).
     - D-FINE s/m `obj2coco` (Apache 2.0, onnx-community) aynı karelerde 0,7–0,9 güvenle buluyor. Hız: s ≈ 3×, m ≈ 5× nano.
     - Modeller `models/dfine_s_obj2coco.onnx` (42 MB) ve `models/dfine_m_obj2coco.onnx` (79 MB) olarak indirildi; henüz sayfada kullanılmıyor.
     - **Sonuç:** Uç cihazda en az D-FINE s gerekli. Düşme ve yaya tespiti için de yeniden değerlendirilmeli.
   - **Yarım kalan koşu:** D-FINE s ile 179 klip (`s-liste.txt`: AIRTLab 79 + İTÜ 100), çıktı `s.jsonl`. 50'si bitti, kalanı `s-kalan.txt`. Hız: AIRTLab klibi ~55 sn, İTÜ klibi ~20 sn.
   - **Hazır modeller:** Hazır kavga modeli yok. Hugging Face'teki VideoMAE + RWF-2000 ince ayarları CC BY-NC (ticari değil) ya da lisanssız ve ağır.
3. [ ] **(eski plan) Uç cihaz ve kavga:** Jetson; tespit (D-FINE/RT-DETR) → takip (ByteTrack) → poz (RTMPose/RTMO) → eylem (PoseC3D/ST-GCN). Kavga için ince ayar. Model karşılaştırması `modeller.docx` / `modeller.pdf` dosyalarında.

## Amaç
- **Uzun vadede:** Okullardaki kameralarda (yaklaşık 1000 okul, okul başına ~10 kamera) olay tespiti. Hedeflenen olaylar: düşme, bayılma, kavga vb. Kontrol merkezlerinde görevliler sürekli açık tarayıcılardan izleyecek.
- **Şimdiki prototip:** Halka açık canlı kameralarda, analizi tarayıcıda yaparak yürüyen yayayı (ve isteğe bağlı aracı) tespit etmek. Tespitler sayfadaki listeye yazılıyor; popup yok.
- Prototip paylaşımlı sunucuda çalışacak; bu yüzden analiz tarayıcıda yapılıyor.

## Nasıl çalıştırılır
```
cd C:\claude-lessons\ipcam
php -S 127.0.0.1:8123
```
Ardından `http://127.0.0.1:8123/` açılır. Sayfa dosyaya çift tıklanarak açılamaz; model yüklenmez.

Paylaşımlı sunucuya klasör olduğu gibi yüklenebilir. `.htaccess` doğru dosya türlerini ve çok çekirdek için gereken COOP/COEP başlıklarını ayarlıyor.

Birim testleri: `node test/yuruyus.test.js` (14 test) ve `node test/dusme.test.js` (27 test). Hepsi geçiyor.

Düşme denemesi: `http://127.0.0.1:8123/?video=_test/dusme-sahte.webm` ya da sayfadaki "Test videosu" ile kendi videonuzu seçin.

## Dosyalar
| Dosya | Görev |
|---|---|
| `index.html` | Sayfa: video oynatıcılar, seçenekler, analiz döngüsü, çizim, tespit listesi |
| `yuruyus.js` | Saf mantık: hareket oranı, hareket kümeleri, kesitler, takipçi (`YuruyusTakipci`) |
| `dusme.js` | Saf mantık: poz kesiti, SimCC çözümü, duruş (dik/eğik/yatıyor), `DusmeTakipci` (düşme, bayılma) |
| `models/dfine_n_coco.onnx` | D-FINE nano, COCO 80 sınıf, 15 MB, Apache 2.0 (Hugging Face `onnx-community/dfine_n_coco-ONNX`) |
| `models/rtmpose-t_body7.onnx` | RTMPose-t, 17 vücut noktası, giriş 192x256, 13 MB (OpenMMLab `rtmpose-t_simcc-body7_pt-body7_420e-256x192-026a1439_20230504`, onnx_sdk) |
| `test/dusme.test.js` | `dusme.js` birim testleri |
| `_test/dusme-sahte.webm` | Sahte düşme videosu (COCO örnek görselinden kesilmiş kişi: 4 sn ayakta → devrilme → 16 sn hareketsiz). Uçtan uca deneme için |
| `modeller.docx`, `modeller.pdf` | Kullanılabilecek yapay zekâ modelleri, lisansları ve çalıştıkları ortamlar |
| `diğer-senaryolar.docx` | 19 Kasım 2026 planlaması: ilçede merkezi analiz ve okulda uç cihaz + bulut doğrulaması senaryoları, Jetson ekleme, sadece CPU, GPU bulunabilirliği |
| `lib/ort/` | ONNX Runtime Web **1.31.1** (işlemci: `ort.wasm.min.js`, GPU: `ort.webgpu.min.js` + asyncify/jspi wasm) |
| `.htaccess` | Apache ayarları |
| `ornek-kameralar.txt` | Kamera kaynakları (Arnavutköy ve Seattle) |
| `test/yuruyus.test.js` | `yuruyus.js` birim testleri |
| `test/webgpu-karsilastirma.mjs` | Headless Chrome + SwiftShader WebGPU ile GPU ve işlemci çıktısını karşılaştıran test betiği |
| `_test/` | Geçici test görüntüleri (`webgpu-karsilastirma.mjs` kullanıyor), silinebilir |

## Kameralar
Kaynak: Seattle SDOT halka açık trafik kameraları. HLS yayını şifresiz ve CORS açık:
`https://61e0c5d388c2e.streamlock.net/live/{akis}.stream/playlist.m3u8`

| Kamera | Akış adı | Not |
|---|---|---|
| 1st Ave & Stewart St | `1_Stewart_NS` | Varsayılan olarak işlenen tek kamera |
| 1st Ave & Union St | `1_Union_NS` | |
| 4th Ave & Pine St | `4_Pine` | |
| 5th Ave & Pine St | `5_Pine_NS` | |

- **Kalite:** Akışlar 720x480 (video 853x480), ~1 Mbps, 10 sn'lik parçalar; görüntü canlıdan ~30 sn geride.
- **1080p akışlar** (`3_Union_SWC`, `2_Pike_NS` vb., ~4 Mbps): Bu bağlantıda dördü birlikte takıldı, bu yüzden kullanılmıyor.
- **Arnavutköy kameraları** (opencctv, yayin.com.tr): AES şifreli ve IP/süreye bağlı token istiyor. Erişim korumasını aşmak gerekeceği için kullanılmadı.
- **Saat farkı:** Seattle, Türkiye'den 11 saat geride. Oradaki gündüz, Türkiye saatiyle ~19:00-05:00'e denk geliyor.

## Sayfanın şu anki özellikleri
- **Düzen:** Solda 2 sütunda 4 kamera, sağda "Tespitler" listesi (yapışkan). Dar ekranda alt alta.
- **Tespit seçenekleri:** "Yaya tespiti", "Araç tespiti" ve "Düşme / bayılma tespiti" onay kutuları. Varsayılan: yalnızca yaya.
- **Test videosu:** Dosya seçilince listenin başına "Test videosu: <ad>" kartı eklenir; işlenir, başa sararak oynar ve düşme seçeneği kendiliğinden açılır. Adres çubuğundan da verilebilir: `?video=yol/dosya.webm`.
- **Düşme görünümü:** Poz çıkarılan kişilerin iskeleti çizilir (dik: camgöbeği, yatık: mor). Yatan kişinin kutusu mor ve "yatıyor" yazılı. Listede "Düşme" ve "Bayılma" rozetleri.
- **Kamera seçimi:** "İşlenen kameralar:" onay kutuları. Varsayılan yalnızca 1st Ave & Stewart St (`VARSAYILAN_ISLENEN`).
- **Çerçeveler:** İşlenen kamera yeşil, işlenmeyen kırmızı. İşlenmeyenin başlığında "· işlenmiyor" yazıyor.
- **Seçimler hatırlanmıyor:** Kullanıcı istedi; her açılışta varsayılanlar geliyor.
- **Yükleme ekranı:** Model yüklenirken tam ekran "Yapay zekâ modeli yükleniyor…" ve altında model adı ("D-FINE nano (COCO) · dfine_n_coco.onnx") gösteriliyor. Model adı HTML'de sabit yazılı; model değişirse elle güncellenmeli (`MODEL_URL` satırında not var).
- **Liste:** Her satırda saat:dakika, tür etiketi (Yaya kırmızı / Araç turuncu) ve kamera adı. Aynı kamerada aynı dakikadaki araçlar tek satırda sayılıyor. En fazla 200 satır.
- **Video üstü kutular:** Kırmızı = yürüyor, turuncu = hareketli araç, sarı kesikli = duran insan, mavi noktalı = modelin baktığı bölge.
- **Durum satırı:** Hızlandırıcıyı ("GPU (WebGPU)" ya da "işlemci"), analiz süresini ve hareketli kamera sayısını gösteriyor.

## Analiz hattı (özet)
1. **Hareket ölçümü:** Saniyede 4 kez, işlenen kameraların 320x180 gri kopyası alınıyor. Önceki kopyayla karşılaştırılıyor (fark eşiği 18, 30'dan fazla piksel değiştiyse "hareket var"). Son ~2 sn saklanıyor.
2. **Analiz sırası:** Tek kuyruk, kameralar arasında dönüyor. Bir kamera sıraya girmek için:
   - işlenmesi seçili olmalı,
   - videosu oynuyor olmalı,
   - son 2 sn'de hareket görülmüş olmalı,
   - en az 0,5 sn'dir analiz edilmemiş olmalı.
3. **Hareketli bölge:** Kare, 0,5 sn önceki kareyle karşılaştırılıyor. 10x10 hücrelerden hareket kümeleri çıkarılıp kare kesitlere çevriliyor (en az 240 px). Birden çok kesit varsa her ziyarette sıradakine bakılıyor.
4. **Model:** Kesit 480x480'e büyütülüp D-FINE'a veriliyor. Yakınlaştırma şart; tüm kareyle küçük yayalar hiç bulunamıyordu.
   - Yaya: sınıf 0, eşik 0,3.
   - Araç: sınıf 2, 3, 5, 7 içinden en yüksek skor, eşik 0,4.
   - Ardından NMS (IoU 0,6).
5. **"Hareket ediyor mu":** Kutu içinde 0,5 sn'de değişen piksel oranı %12'nin üstündeyse hareketli sayılıyor. Duran insan, park etmiş araç ve insana benzeyen trafik lambası böyle eleniyor.
6. **Takip ve onay:** Her kamerada her tür için ayrı takipçi, ayak noktasıyla eşleştirme.
   - Yaya: `ONAY` 2, `ESLESME_HIZ` 1,5, unutma 15 sn.
   - Araç: `ONAY` 1, `ESLESME_TABAN` 1,5, `ESLESME_HIZ` 6, unutma 4 sn.
7. **Düşme / bayılma** (seçenek açıksa; yaya tespiti kapalı olsa da kişiler aranır):
   - İç içe kişi kutuları elenir (yatan kişide model gövde ve bacakları ayrı kutu verebiliyor). Skoru en yüksek en fazla 3 kişi (`POZ_EN_FAZLA`) için kutu 1,25 kat genişletilip 192x256 kesit alınır, RTMPose-t ile 17 nokta bulunur.
   - **Duruş:** Omuz→kalça ve kalça→ayak bileği (yoksa diz) doğrularının dikeyle açısının ortalaması. ≤35° dik, ≥60° yatıyor, arası eğik. Noktalar güvensizse (<0,3) kutu oranı: en/boy ≥1,2 yatıyor, ≤0,8 dik.
   - **Düşme:** Kişi dik görüldükten sonra en geç 4 sn içinde yatık hâle geçerse ve bu 2 art arda gözlemle doğrulanırsa. Kontrollü iniş (önce oturup sonra uzanma) düşme sayılmaz (`INIS_DUSUS_ORAN`).
   - **Bayılma:** Yatık ve hareketsiz (kutuda değişen piksel <%4) 10 sn.
   - **İzlemeye devam:** Yatan kişiler ve son 6 sn'de hareketli görülen kişiler, sahnede hareket olmasa da izlenir (saniyede bir). Bölge kişi merkezli, kutunun uzun kenarının 1,6 katı kare. Hareketli bölgelerle tek listede kesitlere dönüştürülür; yakın olanlar aynı kesitte toplanır.
   - **Takip:** Kutu merkezi ile eşleştirme; maliyet = uzaklık/yarıçap + 0,5 × en son görülmeden beri geçen sn. Bakılan bölgede 3 kez bulunamayan kişi silinir. Yalnızca kutu oranına dayalı "dik", yatan kişinin durumunu sıfırlamaz.
8. **Ayarların yeri:** `yuruyus.js` ve `dusme.js` içindeki `AYAR`, `index.html` içindeki `TURLER` ve `POZ_EN_FAZLA`.

## Alınan kararlar ve nedenleri
- **D-FINE nano seçildi.** Denenen diğer modeller ve sonuçları:
  - COCO-SSD: yayaları hiç bulamadı.
  - MediaPipe EfficientDet: trafik lambasını %85 güvenle "insan" sandı.
  - YOLO26n: AGPL lisanslı ve lambayı insan sandı.

  D-FINE küçük yayayı buldu, lambayı insan sanmadı ve Apache 2.0 lisanslı.
- **Yürüyüş kararı uzun süreli takip yerine "kutu içi hareket + 2 onay" ile veriliyor:** Analiz seyrek (~1 sn/bölge), uzun süreli takip bu sıklıkta güvenilir olmaz.
- **ONNX Runtime 1.31.1'e geçildi:** 1.20.1'in WebGPU desteği bu modeldeki MaxPool (`ceil`) katmanını çalıştıramıyordu ("using ceil() in shape computation is not yet supported for MaxPool").
- **Tarayıcıda poz için RTMPose-t (RTMO değil):** RTMO-s bu dizüstünde kare başına 3,4 sn sürdü ve yalnızca 640x640 giriş kabul ediyor. Bunun yerine D-FINE'ın bulduğu kişilere tek tek RTMPose-t uygulanıyor (~135 ms/kişi). RTMO kalabalıkta avantajlı; uç cihaz aşamasında yeniden değerlendirilecek.
- **Lisans notu:** RTMPose kodu ve ağırlıkları Apache 2.0. Ancak "body7" ağırlıkları, bazıları yalnızca araştırma amaçlı olan 7 veri setiyle eğitildi (AI Challenger, Halpe vb.). Ticari ürün aşamasında ağırlıkların kullanım koşulları incelenmeli ya da kendi verimizle eğitilmiş ağırlıklar kullanılmalı.
- **WebGPU yolu:** Önce `["webgpu"]` deneniyor, olmazsa işlemciye düşülüyor. Bu yedek durumda `proxy` kullanılamıyor (GPU paketi bir kez başlatıldıktan sonra ayarlanamıyor), yani işlemci analizi ana iş parçacığında çalışıyor. WebGPU hiç yoksa yalnızca küçük işlemci paketi yükleniyor ve `proxy` (worker) açık.

## Ölçümler (bu dizüstü: Dell Inspiron 3521, i3-3217U 2 çekirdek, Intel HD 4000, 16 GB RAM)
- **WebGPU yok:** HD 4000'de DirectX 12 yok, WebGPU çalışmıyor. Model işlemcide; 480 girişte bölge başına ~0,9-1,1 sn (1.31.1 ile ~860 ms).
- **Çok çekirdek** (COOP/COEP ile 4 iş parçacığı): Belirgin kazanç sağlamadı.
- **CPU yükü:** Analiz kapalıyken 2 ve 4 kamera arasında Chrome işlemci kullanımında fark yok (~%26-28). Yükü kamera sayısı değil model belirliyor; model hareket olduğu sürece tek kuyrukta sürekli çalışıyor.
- **Daha az kamera işlemek** doğruluğu artırmıyor, ama her kameraya daha sık bakıldığı için olay kaçırmayı azaltıyor.
- **GPU doğruluğu:** SwiftShader WebGPU ile (headless Chrome, `--enable-unsafe-webgpu --enable-unsafe-swiftshader --use-webgpu-adapter=swiftshader --enable-features=Vulkan`) iki gerçek karede GPU ve işlemci tespitleri birebir aynı (skoru >0,1 olan 25/25 ve 46/46 tespit, skor farkı 0). SwiftShader GPU'yu işlemcide taklit ettiği için hız testi değil (~60 sn/analiz).
- **Poz modelleri** (işlemci, tek çekirdek, headless Chrome): RTMO-s 640: 3416 ms · RTMPose-t: 135 ms/kişi · RTMPose-s: 265 ms/kişi · RTMPose-t 4 kişi toplu: 580 ms (toplu çalıştırma kazanç sağlamıyor). Aynı ölçümde D-FINE-n 480: 1064 ms.
- **Poz doğruluğu (tek görsel):** COCO örnek görselindeki kayakçı ayakta 14° → dik; 90° ve -90° döndürülünce 77° → yatıyor; 45° döndürülünce 32° → dik. Nokta güvenleri 0,6-0,96.
- **Uçtan uca (sahte video, 150 sn, ~7 tur):** Her turda Düşme ve Bayılma yakalandı. Düşme alarmı devrilmeden ~3-8 sn sonra, Bayılma ~13-15 sn sonra. Gerçek görüntüde doğruluk ölçülmedi (yol haritası 2. adım).
- **Canlı doğrulama:** 1st Ave & Stewart St'te gerçek yürüyen yaya için alarm üretildiği ve araç tespitinin çalıştığı görüldü. Sistematik doğruluk ölçümü yapılmadı.

## Canlıya alma (16 Kasım 2026)
Kullanıcı kodu paylaşımlı sunucuya yükleyecek. Yüklenecekler (~88 MB):
- `index.html`
- `yuruyus.js`
- `dusme.js` (17 Kasım'da eklendi)
- `.htaccess`
- `lib/ort/` (8 dosyanın hepsi)
- `models/dfine_n_coco.onnx`
- `models/rtmpose-t_body7.onnx` (17 Kasım'da eklendi)

Yüklenmeyecekler: `test/`, `_test/`, `PROJE-NOTLARI.md`, `ornek-kameralar.txt`, `modeller.docx`, `modeller.pdf`.

Dikkat edilecekler:
- **HTTPS gerekli:** WebGPU ve çok çekirdek yalnızca güvenli bağlamda çalışır.
- **Sunucu türü:** `.htaccess` Apache/LiteSpeed içindir; nginx ise ayarlar ayrıca yapılmalı.
- **Büyük dosya:** En büyük dosya 28,7 MB; panel dosya yöneticisi reddederse FTP ile yüklenmeli.
- **Kontrol:** Canlı sitede durum satırı "(işlemci)" ya da "(GPU (WebGPU))" göstermeli.

Canlı adres ve sunucu türü henüz bilinmiyor; sonraki oturumda kullanıcıya sorulmalı.

## Açık işler / sıradaki adımlar
- [ ] **Canlı siteyi kontrol et:** Kullanıcı yükledikten sonra sitenin açıldığını, modelin yüklendiğini ve durum satırını doğrula.
- [ ] **Sayfanın GPU yolunu baştan sona doğrula:** `index.html`'in GPU yolunun SwiftShader'daki tam testi takılı kaldı (SwiftShader'da analiz başına ~60 sn); 16 Kasım'da kapatıldı, sonuç alınamadı. Doğrulananlar: ORT 1.31.1 ile modelin GPU çıktısının işlemciyle birebir aynı olması ve işlemci yolunun çalışması. En kolay doğrulama: WebGPU'lu gerçek bir bilgisayardan canlı siteyi açıp durum satırında "GPU (WebGPU)" görmek. Alternatif: `test/webgpu-karsilastirma.mjs` (php sunucusu açık olmalı; argümanlar: chrome.exe yolu, yeni bir geçici profil klasörü, `ort`).
- [ ] **Gerçek GPU'lu bilgisayarda deneme:** WebGPU'lu (DirectX 12 destekli) bir bilgisayarda gerçek hız ölçülmeli.
- [ ] **Doğruluk ölçümü:** Seattle gündüzü (TR ~19:00-05:00) bir süre izlenip yakalanan/kaçırılan/yanlış alarm sayılmalı. Eşikler buna göre ayarlanmalı.
- [ ] **Temizlik:** `_test/` silinebilir (karşılaştırma testi ve sahte düşme videosu için gerekirse kalsın).
- [ ] **Düşme, bilinen sınırlar:**
  - Kavga yok.
  - Oturur hâlde yığılma (gövde dik kalırsa) yakalanmaz.
  - Yukarıdan bakan kamerada "yatık" açısı farklı görünebilir.
  - Kalabalıkta analiz başına yalnızca 3 kişiye bakılıyor.
  - Bu dizüstünde düşme alarmı birkaç saniye gecikiyor.
- Not: Yerel test sunucusu (`php -S 127.0.0.1:8123`, bu oturumda başlatıldı) oturum kapanırken hâlâ açıktı; bilgisayar yeniden başlayınca kapanır. Gerekirse proje klasöründe yeniden başlatılır.
- [ ] **Fikir – analiz hızı sınırı:** Yükü azaltmak için analizler arasına bekleme eklenebilir.
- [ ] **Fikir – bölge/saat kuralları:** Okul senaryosu için kamera başına alan ve takvim tanımı.
- [ ] **Uzun vade:** Düşme, bayılma ve kavga tespiti için poz tahmini veya eylem modelleri gerekecek. Muhtemelen tarayıcıdan okul içi uç cihaza (ör. Jetson) taşınmalı; 1000 okul ölçeğinde önerilen mimari uç cihazda analiz, merkeze yalnızca olay ve WebRTC ile isteğe bağlı canlı görüntü.
