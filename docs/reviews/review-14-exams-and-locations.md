# Denetim Raporu 14: Sınav Takip Sistemi (Exam) ve Etkinliklerde Yer/Derslik Desteği

**Denetlenen Özellik:** Sınav Takip Sistemi (`Exam` CRUD, durum/yoklama, `canMarkExam`, `getCourseExamSummary`, `hasMissedExam`), Etkinliklerde ve Sınavlarda Yer/Derslik Desteği (`location`), Takvim Entegrasyonu (Hafta timed-grid, mobil ajanda, gün, ay), Bugün Ekranı ve RFC 5545 iCalendar (.ics) İhracı.  
**Tarih:** 2026-11-04  
**Denetçi:** Kıdemli Denetçi (Eleştirmen)  
**Karar:** **Onaylandı** (0 Kritik / P0, 1 Önemli / P1, 4 Küçük / P2)

---

## 1. Yönetici Özeti

'Sınav Takip Sistemi ve Etkinliklerde Yer/Derslik Desteği' teslimatı; şartnameye (`docs/SPEC.md`), domain mimari ilkelerine (`src/domain/NOTES.md`) ve tasarım yönergesine (`docs/DESIGN.md`) tam uyumlu şekilde tamamlanmıştır.

- **Otomasyon ve Kalite Doğrulamaları:**
  - `npm test -- --run`: 11 test dosyasındaki 201 birim testin tamamı firesiz geçti (`0` hata).
  - `npx tsc -b`: Sıfır TypeScript derleme/tip hatası.
  - `npx oxlint src`: 49 kaynak dosyada sıfır uyarı, sıfır hata.
- **Kutsal Devamsızlık Kuralı Güvencesi:**
  Sınav yoklaması (`ExamStatus`: `attended`, `absent`, `excused`, `cancelled`), derslerin devamsızlık saat sayaçlarına (`Attendance`) sahte devamsızlık saati bindirmemekte; sınavlar ve ders oturumları domain seviyesinde doğru ayrıştırılmıştır. Vize/final kaçırıldığında öğrenciye yönelik kırmızı uyarı rozeti (`hasMissedExam: true`) izole şekilde üretilmektedir.
- **Geriye Dönük Uyumluluk:**
  `exams` alanı içermeyen eski kullanıcı verileri ve JSON yedekleri `validateAppData`, `LocalStorageStorage.loadSync` ve `importFromJson` katmanlarında otomatik olarak `exams: []` varsayılarak karşılanmakta, veri kaybı veya `loadError` yaşanmamaktadır.
- **Tasarım Yönergesi Uyumu:**
  `text-transform: uppercase` yasağına firesiz uyulmuştur (0 ihlal). "AI tasarımı" klişelerinden (mor degrade, aşırı blur/cam efekti, anlamsız ikonlar) uzak durulmuş; editoryal ajanda, pul (`Stamp`) ve ledger düzeni korunmuştur.

Engelleyici nitelikte (P0) kritik hata tespit edilmemiştir. Ancak Bugün ekranında etkinlik kartlarında `location` render edilmemesi (P1) ve bazı ekranlarda `strings.ts` dışında kalan hardcoded Türkçe metinler (P2) raporlanmıştır.

---

## 2. Kontrol Listesi Değerlendirmesi

| No | Kontrol Maddesi | Durum | Kanıt / Notlar |
|---|---|---|---|
| 1 | **Sınav CRUD & Temizlik** | **GEÇTİ** | `addExam`, `updateExam`, `deleteExam`, `recordExamStatus` store ve local storage persist ile uyumlu. `deleteCourse` silinen derse ait sınavları `exams.filter(e => e.courseId !== id)` ile eksiksiz temizliyor (`usePlannerStore.test.ts:85-115`). |
| 2 | **Şema & Geriye Uyumluluk** | **GEÇTİ** | `schema.ts:112` ve `validateAppData` eski veriyi `exams: []` ile normalize ediyor. `storage.test.ts:509-651` kapsamında LocalStorage, JSON import, JSON export ve validation testleri tam. |
| 3 | **Etkinliklerde Yer/Derslik Formu** | **GEÇTİ** | `CalendarScreen.tsx:2988-2997` içinde `eventLocation` inputu mevcut; düzenlemede yükleniyor ve kaydediliyor (`location: eventLocation.trim() \|\| undefined`). |
| 4 | **Etkinlik Kartlarında Yer Gösterimi** | **KISMİ (P1)** | Takvim hafta timed-grid (`line 2233`), gün görünümü (`line 1456`) ve mobil ajandada (`line 2523`) yer gösteriliyor. Ancak **Bugün ekranındaki etkinlik kartında (`TodayScreen.tsx:463`) `ev.event.location` render edilmemiştir.** |
| 5 | **Sınavların Takvimde Render Edilmesi** | **GEÇTİ** | Hafta görünümü (timed-grid'de `TimedGridEntry` çakışma yerleşimi), mobil ajanda (`wExams`), gün görünümü (`examsInHour`) ve ay görünümünde (`displayedExams` puluyla) ders renginde ve `SINAV` damgasıyla render ediliyor. |
| 6 | **Sınav Detay Modalı & Yoklama** | **GEÇTİ** | Takvimde sınava tıklandığında detay modalı açılıyor. "Girildi", "Girilmedi", "Mazeretli", "İptal" seçenekleri seg içinde kaydediliyor. |
| 7 | **Erken İşaretleme Kuralı (`canMarkExam`)** | **GEÇTİ** | Sınav başlangıç saati gelmeden (`date` ve `start > now`) girildi/girilmedi/mazeretli kilitleniyor (`disabled`); iptal durumu ise her an işaretlenebiliyor. |
| 8 | **Bugün Ekranı Sınavlar Bölümü** | **GEÇTİ** | O gün sınav varsa sayfanın en üstünde dikkat çekici `section` olarak çıkıyor; sınav saati, salonu ve anında yoklama butonları sorunsuz çalışıyor (`TodayScreen.tsx:151-305`). |
| 9 | **Dersler Ekranı & Sınav Listesi** | **GEÇTİ** | Her ders kartında sınavlar listesi mevcut. Sınav ekleme modalında başlık, tür, tarih, başlangıç/bitiş saati, yer/derslik, notlar alanları tam (`CoursesScreen.tsx:1854-1950`). |
| 10 | **Vize/Final Kaçırılma Alarmı (`hasMissedExam`)** | **GEÇTİ** | Derse ait vize veya finalde `absent` varsa ders kartında kırmızı alarm rozeti (`missedExamAlert: "Vize/Final Kaçırıldı! (Mazeret Gerekli)"`) beliriyor. |
| 11 | **iCalendar (.ics) İhracı** | **GEÇTİ** | Etkinliklerdeki `LOCATION` ve sınavlardaki `SUMMARY:[SINAV] <Ders> - <Başlık>`, başlangıç/bitiş, `LOCATION` ve `DESCRIPTION` satırları RFC 5545 kaçışlarıyla tam uyumlu (`ics.test.ts:270-340`). |
| 12 | **Sert Kurallar & Tasarım Uyumu** | **KISMİ (P2)** | `text-transform: uppercase` sıfır ihlal. Defter/ajanda estetiğine uyuldu. Ancak bazı form placeholder ve etiketlerinde `strings.ts` dışı hardcoded Türkçe dizgiler var. |
| 13 | **Otomasyon Testleri** | **GEÇTİ** | `npm test -- --run` (201 test passed), `npx tsc -b` (0 error), `npx oxlint src` (0 warning, 0 error). |

---

## 3. Bulgular ve Detaylar

### [P1] Bugün Ekranında (`TodayScreen`) Etkinlik Kartlarında Yer / Derslik (`ev.event.location`) Bilgisinin Gösterilmemesi
- **Önem:** Önemli (P1)
- **Konum:** [`src/screens/TodayScreen.tsx:463-468`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/TodayScreen.tsx#L463-L468)
- **Neden Sorun:**
  Uygulamaya eklenen yer/derslik desteği kapsamında ders oturumlarında (`item.session.location`) ve sınavlarda (`ex.location`) Bugün ekranında salon bilgisi net biçimde gösterilmektedir. Ancak `TodayScreen.tsx` içindeki `todayEvents.map` bloğunda yalnızca `ev.event.notes` render edilmekte; `ev.event.location` alanı tamamen atlanmaktadır. Kullanıcı bir etkinliğe yer girdiğinde, günün programında yer bilgisini görememekte ve bilgi kaybı hissi oluşmaktadır.
- **Nasıl Doğrulanır:**
  [`src/screens/TodayScreen.tsx:460-470`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/TodayScreen.tsx#L460-L470) incelendiğinde `ev.event.notes` için koşullu JSX bulunurken `ev.event.location` için hiçbir render satırının bulunmadığı görülür. Yer bilgisi içeren bir etkinlik Bugün ekranında açıldığında konum bilgisi kartta basılmaz.
- **Önerilen Çözüm:**
  `TodayScreen.tsx` satır 463'e konum bilgisi eklenmelidir:
  ```tsx
  {ev.event.location && (
    <div className="caption muted truncate" style={{ marginTop: '2px' }}>
      <strong>Yer:</strong> {ev.event.location}
    </div>
  )}
  ```

---

### [P2] Örnek Verideki (`sampleData.ts`) Etkinliklerde `location` Alanının Kullanılmamış Olması
- **Önem:** Küçük (P2 - Örnek Veri Bütünlüğü)
- **Konum:** [`src/state/sampleData.ts:350-397`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/state/sampleData.ts#L350-L397)
- **Neden Sorun:**
  Yeni eklenen örnek sınavlarda (`exam-math-midterm` -> `location: 'YP-A1'`, `exam-prog-midterm` -> `location: 'U1'`) yer alanı tanımlanmışken; `sampleData.ts` içindeki hiçbir etkinlikte (`events`) `location` alanı kullanılmamıştır. Dahası, `event-weekly-seminar` etkinliğinde yer bilgisi ("Amfi C") yapılandırılmış `location` alanı yerine doğrudan notlar (`notes`) içine metin olarak yazılmıştır:
  `notes: 'Her hafta Çarşamba 14:30 Amfi C'`. Bu durum yeni kullanıcının etkinlik yer özelliğini örnek veride deneyimlemesini engellemektedir.
- **Nasıl Doğrulanır:**
  `sampleData.ts` 350-397. satırlar incelendiğinde `CalEvent` listesinde `location` özelliğinin hiçbir yerde tanımlanmadığı doğrulanır.
- **Önerilen Çözüm:**
  `sampleData.ts` içindeki etkinliklere semantik yer tanımları eklenmelidir:
  - `event-weekly-gym`: `location: 'Kampüs Spor Kompleksi'`
  - `event-weekly-seminar`: `location: 'Amfi C'`, notlar alanından salon bilgisi sadeleştirilebilir.
  - `event-today`: `location: 'Öğrenci Merkezi - Salon 1'`

---

### [P2] Yeni Ekranlarda `strings.ts` Dışında Kalan Hardcoded Türkçe Metinler (i18n Pürüzleri)
- **Önem:** Küçük (P2 - Kod Hijyeni)
- **Konum:**
  - [`src/screens/CalendarScreen.tsx:2995`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/CalendarScreen.tsx#L2995): `placeholder="Örn: Spor Salonu, Kütüphane, Amfi B..."` (Etkinlik formunda yer placeholder'ı hardcoded).
  - [`src/screens/CoursesScreen.tsx:1860`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/CoursesScreen.tsx#L1860): `placeholder="Örn. 1. Vize Sınavı"` (Sınav modalında başlık placeholder'ı hardcoded).
  - [`src/screens/CalendarScreen.tsx:1334, 1456, 2030, 2233, 2439, 2523`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/CalendarScreen.tsx#L2030) ve [`src/screens/CoursesScreen.tsx:782, 907`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/CoursesScreen.tsx#L907): `"Yer: "` metinleri inline yazılmış.
  - [`src/screens/TodayScreen.tsx:230`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/TodayScreen.tsx#L230): `<strong>Yer:</strong>` hardcoded.
  - [`src/screens/CalendarScreen.tsx:3461, 3466, 3472, 3479`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/CalendarScreen.tsx#L3461): Sınav detay modalında `"Tarih:"`, `"Saat:"`, `"Yer:"`, `"Notlar:"` etiketleri hardcoded.
  - [`src/components/Stamp.tsx:30, 39`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/components/Stamp.tsx#L30): `aria-label="Sınav"` ve `aria-label="Son Tarih"` hardcoded.
  - [`src/screens/CalendarScreen.tsx:3497`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/CalendarScreen.tsx#L3497) ve [`src/screens/TodayScreen.tsx:244`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/TodayScreen.tsx#L244): `aria-label="Sınav Yoklama Durumu"` hardcoded.
- **Neden Sorun:**
  `docs/SPEC.md` §1 ("i18n'e hazır: metinler tek dosyada") kuralı uyarınca tüm arayüz metinlerinin ve erişilebilirlik etiketlerinin `strings.ts` üzerinden beslenmesi gerekmektedir.
- **Önerilen Çözüm:**
  İlgili dizgiler `src/strings.ts` içine taşınmalı (`STRINGS.common.locationPrefix`, `STRINGS.calendar.locationPlaceholder`, `STRINGS.exams.titlePlaceholder` vb.) ve ekranlardan oraya başvurulmalıdır.

---

### [P2] Telafi / Bütünleme Sınavına Girildiğinde `hasMissedExam` Kırmızı Alarmının Sönmemesi (Domain İyileştirmesi)
- **Önem:** Küçük (P2 - Domain İyileştirmesi)
- **Konum:** [`src/domain/exams.ts:167-172`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/domain/exams.ts#L167-L172)
- **Neden Sorun:**
  `getCourseExamSummary` saf fonksiyonunda vize veya final `status === 'absent'` olduğunda `hasMissedExam = true` bayrağı set edilmektedir. Eğer öğrenci daha sonra aynı ders için bir mazeret sınavına (`makeup`) veya bütünleme sınavına (`resit`) girmiş ve `status: 'attended'` olarak işaretlemişse; geçmişteki vize `absent` olarak kaldığı sürece ders kartında hâlâ kırmızı renkte "Vize/Final Kaçırıldı! (Mazeret Gerekli)" alarmı görünmeye devam eder.
- **Nasıl Doğrulanır:**
  Bir derse `midterm: absent` ve ardından `makeup: attended` sınavı eklendiğinde `hasMissedExam` bayrağının hâlâ `true` olduğu görülür.
- **Önerilen Çözüm:**
  `getCourseExamSummary` içinde eğer derse ait başarılı girilmiş (`attended`) bir `makeup` veya `resit` sınavı mevcutsa, `hasMissedExam` bayrağını düşürecek veya durumu "Mazeret Sınavına Girildi" seviyesine çekecek opsiyonel bir çözümleme değerlendirilebilir.

---

### [P2] Takvim Ay Görünümünde (Month View) Sınav Mini Bloklarına Tıklama Davranışı
- **Önem:** Küçük (P2 - UX)
- **Konum:** [`src/screens/CalendarScreen.tsx:2689-2710`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/CalendarScreen.tsx#L2689-L2710)
- **Neden Sorun:**
  Ay görünümünde takvim hücresi içinde `[SINAV] Vize 1` mini bloğu en üstte dikkat çekici siyah/ink rengiyle render edilmektedir. Ancak kullanıcı bu bloğa tıkladığında `openExamDetail` modalı doğrudan açılmamakta; hücrenin genel tıklama fonksiyonu tetiklenerek takvim gün görünümüne (`viewMode = 'day'`) geçmektedir. Kullanıcı sınav detayını görmek ve yoklamayı işaretlemek için gün görünümünde sınavı bir kez daha bulup tıklamak zorunda kalmaktadır.
- **Nasıl Doğrulanır:**
  Ay görünümünde bir sınav mini etiketine tıklandığında sınav modalı yerine Gün görünümünün açıldığı gözlemlenir.
- **Önerilen Çözüm:**
  `displayedExams.map` içindeki div elemanına `onClick={(e) => { e.stopPropagation(); openExamDetail(ex); }}` ve `cursor: 'pointer'` eklenerek kullanıcıya tek tıkla detay modalına erişim sağlanabilir.

---

## 4. Başarılı Bulunan Yönler

1. **Çakışma Algoritması ile Tam Entegrasyon:**
   Haftalık zaman ızgarasında (`layoutTimedEntries`) sınavların `type: 'exam'` olarak yerleştirilmesi, birden fazla saatli etkinlik veya dersle çakıştığında genişlik ve sol konumunu hatasız hesaplaması takvim deneyimini çok akıcı kılmıştır.
2. **Kademeli Yükseklik Formatı:**
   Takvim hafta görünümünde 36px'ten kısa bloklarda kompakt tek satır formatı (`ex.start` + `SINAV` pulu + başlık), 56px ve üzeri bloklarda ise salon (`Yer:`) bilgisini gösterecek şekilde akıllı uyarlanması defter estetiğine yakışır bir tipografik hassasiyettir.
3. **Erken İşaretleme ve İptal Ayrımı:**
   `canMarkExam` fonksiyonunda iptal seçeneğinin tatil duyuruları için her an işaretlenebilmesi, ancak girildi/girilmedi durumlarının sınav saati gelene kadar kilitlenmesi akademik gerçeklikle tam örtüşmektedir.
4. **Kapsamlı Test Kapsamı:**
   Domain (`exams.test.ts`), depolama geriye dönük uyumluluk (`storage.test.ts:509-651`), store CRUD (`usePlannerStore.test.ts:85-151`) ve RFC 5545 uyumu (`ics.test.ts:270-340`) seviyelerinde 23 yeni test eklenmiş olup toplam test sayısı 201'e ulaşmıştır.
5. **Kutsal Devamsızlık Kuralının Korunması:**
   Sınav takip sistemi, ders devamsızlık sayaçlarını kirletmeden bağımsız bir istatistik ve uyarı katmanı olarak kurgulanmıştır.

---

## 5. Sonuç

"Sınav Takip Sistemi (Exam) ve Etkinliklerde Yer/Derslik Desteği" teslimatı **ONAYLANMIŞTIR**.  
Tespit edilen 1 adet P1 ve 4 adet P2 bulgu uygulamanın temel işleyişini veya veri bütünlüğünü bozmamakta olup sonraki iterasyonda kolaylıkla ele alınabilir.
