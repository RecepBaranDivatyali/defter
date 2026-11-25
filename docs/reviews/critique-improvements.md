# Planner — Eleştirel Değerlendirme ve İyileştirme Raporu

**Hazırlayan:** Kıdemli Denetçi  
**Tarih:** 31 Ekim 2026  
**Odak:** Gerçek bir üniversite öğrencisinin günlük kullanım sürtünmeleri, kenar durumlar, akademik ihtiyaçlar ve "ders defteri" estetiğinin derinleştirilmesi.

---

## 1. Yönetici Özeti ve Eleştirel Bakış

Planner uygulaması; yerel depolama güvenliği, sıkı tarih/saat mimarisi, devamsızlık toplama ve kutsal "60 iyi, 59 patlatır" eşik kurallarıyla son derece sağlam bir çekirdeğe sahiptir. Tasarımda jenerik SaaS şablonlarından, yapay zekâ gradyanlarından ve cam efektlerinden kaçınılmış; defter kimliği başarıyla kurulmuştur.

Bununla birlikte, **uygulamayı gerçek bir üniversite öğrencisinin dönem başından final haftasına kadarki 16 haftalık serüvenine koyup acımasızca sorguladığımızda**, bazı kritik kullanıcı deneyimi sürtünmeleri ve işlevsel kopukluklar göze çarpmaktadır:

1. **İçerik Adaları (Siloed Data):** Görevler (ödevler/projeler) derslerden bağımsızdır. Matematik ödevi Matematik dersine bağlanamamakta, dersin pigmentini taşıyamamakta ve ders ekranında listelenememektedir.
2. **Kurulum Eziyeti (High Setup Friction):** Haftada 3 gün dersi olan bir öğrenci, aynı dönem tarihlerini ve saatleri 3 kez sıfırdan girmek ve modalı 3 kez açıp kapamak zorundadır.
3. **Üniversite Gerçekliğinin Eksik Parçaları:** Üniversite hayatının kalbi olan **Vize/Final sınavları**, **resmi tatiller**, **doktor raporu/mazeret açıklaması** ve **iCal (.ics) dışa aktarımı** henüz sistemde birinci sınıf vatandaş değildir.

Aşağıda bu eksikler ve somut çözüm önerileri öncelik sırasıyla listelenmiştir.

---

## 2. Kullanıcı Deneyimi (UX) Sürtünmeleri

### 2.1. Görevlerin (Ödev/Proje) Derslerle İlişkilendirilememesi (En Büyük Kopukluk)
- **Mevcut Durum:** `Task` modeli yalnızca `id, title, notes, priority, due, done` alanlarına sahiptir. Derse referans veren bir `courseId` alanı yoktur.
- **Öğrencinin Yaşadığı Sorun:** Öğrenci "Fizik 101 Lab Raporu" veya "Cebir Ödevi #3" girdiğinde bunu derse bağlayamaz. Görevler ekranında ders rengi görünmez; "Fizik dersine ait ödevleri göster" gibi bir filtreleme yapılamaz; `CoursesScreen` içinde dersin yaklaşan ödevleri izlenemez.
- **Öneri:**
  - `Task` modeline opsiyonel `courseId?: string` eklenmeli.
  - Görev kartlarında ders pigmenti ince bir dikey çizgi veya küçük bir ders kodu etiketi (`[MATH 101]`) olarak gösterilmeli.
  - Görevler ekranına "Tüm Dersler / Belirli Ders" filtre rozetleri eklenmeli.
  - `CoursesScreen` ders detayında o derse ait bekleyen görevler mini bir liste olarak gösterilmeli.

### 2.2. Slot Eklemede Çoklu Gün ve Dönem Tarihi Tekrarı Eziyeti
- **Mevcut Durum:** Her slot için tek bir `weekday` seçilebilmekte ve her slot için `validFrom` / `validTo` tarihleri sıfırdan girilmektedir.
- **Öğrencinin Yaşadığı Sorun:** Örneğin "Pazartesi, Çarşamba ve Cuma 10:00–12:00" olan 3 oturumlu bir ders için öğrenci modalı 3 defa açıp kapatmak, günleri ayrı ayrı seçip aynı dönem tarihlerini (örn. 15.02.2025 - 30.05.2025) 3 defa elle girmek zorundadır. Bu, dönem başında 5 dersi olan bir öğrenci için 15 kez sıkıcı form doldurmak demektir.
- **Öneri:**
  - **Akademik Dönem Tarihleri:** Ders veya uygulama düzeyinde varsayılan bir "Dönem Başlangıç ve Bitiş Tarihi" tanımlanmalı; yeni slotlar bu tarihi otomatik miras almalı.
  - **Çoklu Gün Seçimi (Multi-day Slot Creation):** Slot ekleme formunda tekli radio yerine birden fazla gün `[Pzt] [Sal] [Çar] [Per] [Cum]` butonlarıyla seçilebilmeli; form kaydedildiğinde seçilen her gün için otomatik ayrı slot türetilmelidir.

### 2.3. Mazeret Notu / Açıklaması Girilememesi (Kayıp Veri)
- **Mevcut Durum:** `Attendance` veri modelinde `note?: string` alanı bulunmasına rağmen, ne `AttendanceScreen` ne de `AttendanceSegment` bileşeninde kullanıcıya not veya gerekçe girebileceği hiçbir giriş alanı sunulmamaktadır.
- **Öğrencinin Yaşadığı Sorun:** Öğrenci bir dersi "Mazeretli" (`excused`) işaretlediğinde, neden mazeretli olduğunu ("Grip - Aile Hekimi Raporu", "Fakülte Yönetim Kurulu İzni", "Bölüm Semineri") kaydedememektedir. Dönem sonunda hoca veya danışmanla konuşurken bu mazeretlerin detayına ulaşılamamaktadır.
- **Öneri:**
  - Yoklama satırında mazeretli (veya diğer durumlar) seçildiğinde küçük bir "Not ekle" kalemi (`✎`) görünmeli veya durum seçildiğinde tek satırlık zarif bir açıklama kutusu açılmalıdır.
  - Varsa girilen not, geçmiş listesinde italik defter el yazısı stilinde (`caption faint`) gösterilmelidir.

### 2.4. Takvimde Ders ve Etkinlik Çakışma Uyarısı (Conflict Warning) Olmaması
- **Mevcut Durum:** Takvimde aynı gün ve saate denk gelen iki oturum veya bir oturum ile bir etkinlik eklendiğinde sistem bunu sessizce kabul eder; bloklar sadece flex-wrap ile yan yana kayar.
- **Öğrencinin Yaşadığı Sorun:** Öğrenci bir vize sınavı veya doktor randevusu eklerken, o saatte dersinin olduğunu fark etmeyebilir. Çakışma görsel olarak uyarılmadığında ders saatine çakışan etkinlik koyma riski doğar.
- **Öneri:**
  - Takvim render edilirken aynı zaman aralığında örtüşen iki blok varsa, blok kenarında hafif bir kırmızı tarama (hatch) deseni ve "Çakışma" damgası (`[!] Çakışma`) gösterilmelidir.

---

## 3. Kenar Durumlar ve Akademik İhtiyaçlar

### 3.1. Sınavların (Vize / Final / Quiz) Takibi
- **Mevcut Durum:** Sınavlar sadece genel `CalEvent` olarak girilebilmektedir.
- **Öğrencinin Yaşadığı Sorun:** Sınavlar üniversite öğrencisinin en yüksek stres ve öncelik kaynağıdır. Sınavın hangi derse ait olduğu, sınıfı/amfisi, ağırlık yüzdesi (%30 vize, %40 final) ve en önemlisi "Sınava Kaç Gün Kaldı?" geri sayımı takip edilememektedir.
- **Öneri:**
  - Etkinliklere veya Görevlere `type: 'exam' | 'assignment' | 'event'` sınıflandırması ya da özel bir `Stamp` (`VİZE`, `FİNAL`, `QUİZ`) desteği eklenmeli.
  - `TodayScreen` ve `CalendarScreen` üzerinde yaklaşan sınavlar için bir **"Sınav Geri Sayımı"** (örn. *Matematik Vize: 4 gün kaldı — Amfi-1*) mini bloğu konumlandırılmalıdır.

### 3.2. Resmi Tatiller ve Toplu Gün İptali (Batch Cancel / Holiday Mode)
- **Mevcut Durum:** Resmi tatil günlerinde (örn. 29 Ekim, 23 Nisan, bayramlar veya kar tatili) o günkü dersleri iptal etmek için öğrencinin her derse tek tek gidip "İptal" butonuna basması gerekmektedir.
- **Öğrencinin Yaşadığı Sorun:** Tek bir resmi tatilde 4-5 oturumu tek tek iptal etmek gereksiz bir operasyonel yüktür.
- **Öneri:**
  - Takvimde veya Yoklama ekranında "Günü Tatil İlan Et / Dersleri İptal Et" butonu eklenmeli.
  - Seçilen günün tüm slot oturumları tek tıkla `cancelled` statüsüne geçirilmelidir (Kabul kriteri 2 gereği iptal edilen dersler devamsızlığa girmez ve toplam aktif oturum paydasından düşer).

### 3.3. Devamsızlıkta "Şu Ana Kadarki Durum" vs. "Dönem Sonu Projeksiyonu"
- **Mevcut Durum:** Hesaplanan katılım oranı doğrudan dönem sonundaki toplam oturum sayısına (`totalActiveSessions`) bölünerek sunulmaktadır.
- **Öğrencinin Yaşadığı Sorun:** Henüz dönemin 3. haftasında olan ve 6 dersten 2'sine girmeyen bir öğrenci, toplam 40 derslik dönemde %5 devamsızlık yapmış gibi görünürken; gerçekte şu ana kadar işlenen derslerin %33'ünü kaçırmıştır. Öğrenci iki sorunun cevabını ayrı ayrı görmek ister:
  1. *Şu ana kadar işlenen derslerde katılımım ne?* (%66)
  2. *Dönem sonuna kadar kaç devamsızlık hakkım kaldı?* (kalan hak: 6 ders)
- **Öneri:**
  - Kartlarda iki metrik netleştirilmeli:
    - **Şu Anki Katılım:** `(işlenen - devamsızlık) / işlenen`
    - **Kalan Kredi / Kota:** `kalan devamsızlık hakkı: X ders`

### 3.4. Dışa Aktarma: iCal (.ics) ve Yazdırılabilir Ders Programı (Print Timetable)
- **Mevcut Durum:** Yalnızca ham JSON yedekleme mevcuttur.
- **Öğrencinin Yaşadığı Sorun:** Öğrenci ders programını telefonunun yerel takvimine (Google Takvim, Apple Takvim) aktaramaz ve haftalık programını panoya asmak için temiz bir çıktı alamaz.
- **Öneri:**
  - **iCalendar Export:** Harici kütüphane gerektirmeyen, `slots` ve `events` listesini standart `.ics` formatında indiren bir fonksiyon eklenmeli.
  - **Ders Programı Çıktısı (Print View):** `@media print` CSS kuralları ile takvim haftalık görünümü; kenar çubuğunu, butonları gizleyip sadece haftalık program tablosunu siyah-beyaz yüksek kontrastla yazıcıya gönderilebilir hale getirilmelidir.

---

## 4. "Ders Defteri" Tasarım ve Görsel Hiyerarşi İyileştirmeleri

Tasarım yönergesindeki (`DESIGN.md`) "kâğıt, mürekkep, çizgi, çetele" dili harikadır. Bu dili bozmadan, defter hissini zenginleştirecek 4 ince dokunuş:

1. **Hafif Defter Çizgisi Dokusu (Subtle Ruled Paper):**
   - Sayfa zemininde resim veya ağır desen kullanmadan, saf CSS `repeating-linear-gradient` ile 28px aralıklı çok silik yatay kılavuz çizgileri (`color-mix(var(--rule-faint) 40%, transparent)`) kullanılabilir. Bu, "düz dijital arka plan" hissini kırıp gerçek bir Moleskine / okul defteri sayfasına dönüştürür.
2. **Kırmızı Kumaş Ayraç Sekmesi (Ribbon Bookmark):**
   - Defterlerin üstünden sarkan ayraç kurdele gibi; ekranın üst kenarında bugünün tarihini gösteren küçük kırmızı/petrol rengi dikey bir şerit bulunabilir.
3. **Karalama Sayfası / Hızlı Notlar (Scratchpad / Quick Jot):**
   - Her okul defterinin arkasında karalama sayfaları olur. Öğrencinin ders sırasında hocanın söylediği bir kitap ismini, sınav tarihini veya anlık bir fikri hızla not alabileceği, hiçbir kategoriye bağlı olmayan tek tıklamalık bir "Karalama Defteri" çekmecesi.
4. **Görevlerde Üstü Çizilme ve El Yazısı Vurgusu:**
   - Görev tamamlandığında yalnızca checkbox işaretlenmekle kalmayıp, tükenmez kalemle üzeri cetvelsiz çizilmiş gibi hafif açılı bir çizgi (`line-through`) ve soluklaşan mürekkep efekti defter hissini zirveye taşır.

---

## 5. Önceliklendirilmiş Geliştirme Yol Haritası (Matrix)

Aşağıdaki matris, geliştirme eforuna karşılık öğrenciye sağlayacağı faydayı oranlayarak oluşturulmuştur:

| Öncelik | Başlık | Neden ve Etkisi | Efor |
|---|---|---|---|
| **P1 — Yüksek Etki / Hızlı Kazanım** | **Görevlere `courseId` Eklenmesi** | Ödev ve projelerin ait olduğu derse bağlanması, ders rengini alması ve filtrelenmesi. Uygulamanın bütünlüğünü sağlar. | Düşük |
| **P1 — Yüksek Etki / Hızlı Kazanım** | **Mazeret Notu (`Attendance.note`) Girişi** | Modelde hazır olan not alanının UI'da tek tıkla girilebilmesi. Raporlu devamsızlıkların unutulmasını önler. | Düşük |
| **P1 — Yüksek Etki / Hızlı Kazanım** | **Slot Eklemede Çoklu Gün & Dönem Tarihi Mirası** | 3 gün dersi olan bir ders için tek formda 3 slot oluşturulması; dönem başı kurulum eziyetini %70 azaltır. | Orta |
| **P2 — Orta Seviye / Yüksek Değer** | **iCalendar (.ics) Dışa Aktarma** | Ders programını Google Calendar ve Apple Calendar'a senkronize etme imkânı. Öğrenci için müthiş bir özgürlük. | Düşük-Orta |
| **P2 — Orta Seviye / Yüksek Değer** | **Sınav (Exam/Milestone) Takibi & Geri Sayım** | Vize/Final tarihlerinin `TodayScreen` ve Takvimde geri sayım kartıyla (`4 gün kaldı`) vurgulanması. | Orta |
| **P2 — Orta Seviye / Yüksek Değer** | **Resmi Tatil / Günü Toplu İptal Etme** | Bayram ve tatillerde o günün tüm derslerini tek tıkla iptal etme; devamsızlık paydasını hatasız tutma. | Düşük |
| **P2 — Orta Seviye / Yüksek Değer** | **Zaman Çakışması (Conflict) Uyarısı** | Aynı saate denk gelen ders veya etkinliklerde kullanıcıya görsel çakışma uyarısı verme. | Orta |
| **P3 — İleri Seviye / Dönüştürücü** | **Yazdırılabilir Haftalık Program (Print CSS)** | Duvara, panoya asmak için defter estetiğinde siyah-beyaz temiz PDF / Yazıcı çıktısı. | Düşük-Orta |
| **P3 — İleri Seviye / Dönüştürücü** | **Hafif Defter Çizgisi Dokusu & Defter Ayracı** | Sayfada saf CSS ile çizgili defter arka planı ve defter estetiğinin zirveye taşınması. | Düşük |
| **P3 — İleri Seviye / Dönüştürücü** | **Hızlı Karalama Defteri (Scratchpad)** | Ders anında akla gelenleri veya hoca tahtayı silmeden önce hızlıca not alma alanı. | Orta |

---

## 6. Sonuç

Planner, temel şartnameyi ve kabul kriterlerini başarıyla tamamlamıştır. Yukarıda sunulan öneriler, uygulamayı bir "öğrenci takip formu" olmaktan çıkarıp, bir üniversite öğrencisinin **telefonundan veya dizüstü bilgisayarından her gün zevkle açtığı vazgeçilmez dijital defteri** haline getirecek somut adımlardır.
