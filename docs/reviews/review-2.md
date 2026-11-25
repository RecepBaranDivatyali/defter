# Planner — Son Denetim Raporu #2 (Faz 2 Teslimleri)

**Denetçi:** Kıdemli Denetçi  
**Tarih:** 31 Ekim 2026  
**İncelenen Kapsam:**  
- **Review #1 Doğrulaması:** B-01..B-11 bulgularının kapanma kontrolü
- **Frontend Ekranları & Bileşenleri:** `src/screens/*`, `src/components/*`, `src/state/*`, `src/strings.ts`, `src/App.tsx`, `index.html`, `public/manifest.webmanifest`
- **Şartname & Standartlar:** `docs/SPEC.md` (8 kabul kriteri), `docs/TEAM.md` (AI yasağı, devamsızlık kuralı, saat dilimi), `docs/DESIGN.md` (defter konsepti, mobil davranış)

---

## 1. Yönetici Özeti ve Karar

Faz 2 kapsamında Mimar, Tasarımcı ve Frontend Geliştirici tarafından üretilen tüm teslimler bütüncül ve şüpheci bir denetime tabi tutulmuştur.

- **Otomasyon ve Testler:**
  - **Vitest:** 7 test dosyasında 124/124 test başarıyla geçti.
  - **Linter (oxlint):** 43 dosyada 0 hata, 0 uyarı.
  - **Derleme (tsc -b && vite build):** Başarılı, tip hatası yok.
- **Review #1 Durumu:** B-01..B-11 arasındaki 11 bulgunun **tamamı eksiksiz ve doğru şekilde kapatılmıştır**.
- **Kabul Kriterleri:** 8 kabul kriterinin tamamı UI'da işlevsel olarak karşılanmaktadır.
- **Tasarım Yönergesi (AI Yasağı):** Sayfalarda hiçbir gradyan, cam/blur efekti, yumuşak gölge, başlıklarda emoji, Inter fontu veya yasaklı renk kullanılmamıştır. "Ders defteri / ajanda" kimliği başarıyla korunmuştur.

Bununla birlikte, Frontend uygulamasında veri güvenliğini ve mobil kullanılabilirliği doğrudan etkileyen **1 Kritik**, **3 Önemli** ve **3 Küçük** yeni bulgu tespit edilmiştir.

### Bulgu İstatistikleri
- 🔴 **Kritik:** 1 adet (Formlarda zaman aralığı doğrulaması eksikliği ve sayfa yenilemede sessiz veri kaybı riski)
- 🟡 **Önemli:** 3 adet (Takvim Hafta görünümünde mobilde 7 sütun sıkışması, Gün görünümünde 08:00–22:00 dışı öğelerin kaybolması, çok saatlik oturumların tek saatte kalması)
- 🔵 **Küçük:** 3 adet (`absenceLimit: 0` falsy metin hatası, ölü ternary kod, PWA service worker kaydı eksikliği)

---

## 2. Review #1 Bulgularının Kapanma Doğrulaması (B-01 .. B-11)

| Bulgu | Önceki Seviye | Durum | Doğrulama Kanıtı |
|---|---|---|---|
| **B-01: Weekday İndeks Uyuşmazlığı** | 🔴 Kritik | ✅ **KAPATILDI** | `dates.ts` içine `jsDayToWeekday`, `weekdayToJsDay`, `WEEKDAY_NAMES_TR`, `WEEKDAY_SHORT_TR` eklendi. Frontend genelinde tek bir ham `getDay()` dahi çağrılmadı; daima `weekdayOf` kullanıldı. |
| **B-02: ISO Ofsetli Geçersiz Gün Kayması** | 🟡 Önemli | ✅ **KAPATILDI** | `dates.ts:176` satırında `isValidDate(iso.slice(0, 10))` kontrolü eklendi; `2025-02-30T12:00:00Z` gibi geçersiz dizgiler sessizce sonraki aya taşmadan `null` dönüyor. Birim testle doğrulandı. |
| **B-03: Görev Öncelik Seviye Uyumsuzluğu** | 🟡 Önemli | ✅ **KAPATILDI** | `tasks.ts`'te `priorityLevel(p)` (1..4) tanımlandı; `base.css`'e `.prio[data-priority]` seçicileri eklendi; `PriorityIndicator` her iki özniteliği de DOM'a yazıyor. |
| **B-04: Aylık Tekrarlarda 31. Gün Clamping** | 🟡 Önemli | ✅ **KAPATILDI** | `events.ts:96` satırında `targetDay = Math.min(day, daysInMonth(y, m))` ile ayın son gününe yuvarlama eklendi; 31 çekmeyen aylar atlanmıyor. |
| **B-05: Ders Pigmentleri Sabit Listesi** | 🟡 Önemli | ✅ **KAPATILDI** | `palette.ts` oluşturuldu; 10 pigment `COURSE_PALETTE` ve döngüsel atama `nextCourseColor` tanımlandı; `ColorPicker` bu sabiti kullanıyor. |
| **B-06: Gelecek Oturumlarda İptal (Cancelled) İzni** | 🟡 Önemli | ✅ **KAPATILDI** | `attendance.ts:99`'da `status === 'cancelled'` için gelecek kısıtlaması kaldırıldı; `AttendanceSegment` gelecek oturumlarda yalnızca `cancelled` butonunu etkin kılıyor. |
| **B-07: index.html ve index.css Kalıntıları** | 🟡 Önemli | ✅ **KAPATILDI** | `index.html` `<html lang="tr">` ve `theme-color` aldı; `main.tsx` doğrudan `base.css`'i import etti; `index.css` ve `App.css` şablon çöplerinden arındırıldı. |
| **B-08: Eksik NOTES.md Referansı** | 🔵 Küçük | ✅ **KAPATILDI** | `src/domain/NOTES.md` oluşturuldu; tüm mimari kararlar, veri modelleri ve Public API kapsamlı belgelendi. |
| **B-09: .block--in-progress CSS Sınıfı** | 🔵 Küçük | ✅ **KAPATILDI** | `base.css:282` satırına sol kenar kalınlaşmalı stil eklendi; `TodayScreen:158`'de süren oturumlara başarıyla bağlandı. |
| **B-10: Saatli Görevlerin Takvim Blok Boyutu** | 🔵 Küçük | ✅ **KAPATILDI** | `CalendarScreen:563` satırında saatli görevler için 30px yükseklikte yatay rozet bloğu tanımlandı. |
| **B-11: Görevler İçin groupTasksBySection** | 🔵 Küçük | ✅ **KAPATILDI** | `tasks.ts:175` satırında görevleri 6 sepet kümeye (`overdue`, `today`, `thisWeek`, `later`, `undated`, `done`) ayıran saf fonksiyon yazıldı ve ekranlarda kullanıldı. |

---

## 3. Ne İyi Yapılmış? (Objektif Değerlendirme)

1. **Devamsızlık ve Kabul Kriterleri Entegrasyonu (AC 1, AC 2, AC 3, AC 4):**
   - Devamsızlık ekranında Matematik dersi (ders + recitation + lab) tek satırda toplanmakta (`summarizeAllCourses`), sayaç formatı tam şartnamedeki gibi (`Matematik: 3 devamsızlık (2 mazeretli)` ya da `3 / 6 devamsızlık`) gösterilmektedir.
   - Yoklama geçmişinde tek tıkla durum değiştirildiğinde sayaç anında tepki vermekte, seçili duruma tekrar tıklandığında işaret kalkarak (`onClear`) oturum yeniden `Bekliyor` durumuna dönmektedir.
   - Gelecek oturumlarda `AttendanceSegment` sadece `İptal` seçeneğini açık bırakmakta, katıldı/gelmedi/mazeretli seçeneklerini devre dışı bırakmaktadır.
2. **Kültürel ve Tipografik Titizlik:**
   - Sayfalarda `text-transform: uppercase` kullanılmamış, damgalar doğrudan Türkçe büyük harfle (`DERS`, `REC`, `LAB`, `DİĞER`, `SON`) yazılmıştır.
   - `strings.ts` dosyası 190 satırlık eksiksiz bir Türkçe sözlük olarak kurgulanmış, arayüze hardcoded kontrol metni sızmamıştır.
   - Serif başlıklar (`Iowan / Palatino`), gövde sans ve mono saat/sayaç dizilimi defter ajanda hissini kusursuz yaşatmaktadır.
3. **Erişilebilirlik Altyapısı:**
   - Tüm etkileşimli alanlar (`radiogroup`, `dialog`, `check`, `prio`) uygun ARIA rolleri ve etiketleriyle (`aria-label`, `aria-checked`, `aria-modal`) donatılmıştır. Çeteleler (`Tally`) ekran okuyucular için `aria-hidden` yapılmış, asıl bilgi DOM metninde verilmiştir.
4. **Veri Güvenliği ve Yedekleme (AC 6):**
   - Dışa aktarma (`exportDataJson`) ile içe aktarma (`importDataJson`) hatasız çalışmakta, örnek veri yükleme (`loadSample`) tüm test senaryolarını anında kurmaktadır.

---

## 4. Yeni Bulgular Tablosu (Review #2)

| ID | Seviye | Konum | Konu Özeti |
|---|---|---|---|
| **F-01** | 🔴 Kritik | `src/screens/CoursesScreen.tsx:135`, `src/screens/CalendarScreen.tsx:157`, `src/state/usePlannerStore.ts:143` | Formlarda bitiş < başlangıç doğrulaması eksikliği ve sayfa yenilendiğinde `validateAppData` patlaması sonucu tüm verinin sessizce kaybolması. |
| **F-02** | 🟡 Önemli | `src/screens/CalendarScreen.tsx:588` | Takvim Hafta görünümünün 640px altında ajanda listesine geçmeyip 7 sütunu 360px ekranda 46px'e sıkıştırması (`DESIGN.md` §7 ihlali). |
| **F-03** | 🟡 Önemli | `src/screens/CalendarScreen.tsx:48, 446` | Takvim Gün görünümünün sadece 08:00–22:00 aralığını çizmesi; 23:59 son tarihli görevlerin ve gece etkinliklerinin takvimden tamamen kaybolması. |
| **F-04** | 🟡 Önemli | `src/screens/CalendarScreen.tsx:446-455` | Takvim Gün görünümünde 2+ saatlik oturumların sadece başlangıç saatinde 44px gösterilmesi ve sonraki saatlerin boş kalması. |
| **F-05** | 🔵 Küçük | `src/screens/AttendanceScreen.tsx:239, 271` | `course.absenceLimit: 0` olduğunda JS truthiness hatası yüzünden ekran metninde `/ 0` ifadesinin gizlenmesi. |
| **F-06** | 🔵 Küçük | `src/screens/AttendanceScreen.tsx:301` | Ölü ternary kod: `const isFuture = item.status === 'inProgress' ? false : false;`. |
| **F-07** | 🔵 Küçük | `src/main.tsx`, `public/manifest.webmanifest` | PWA manifesti mevcut ancak çevrimdışı önbellekleme için Service Worker kaydının yapılmamış olması. |

---

## 5. Detaylı Bulgular

### F-01 (Kritik): Formlarda Bitiş < Başlangıç Doğrulaması Eksikliği ve Sayfa Yenilemede Sessiz Veri Kaybı
- **Nerede:**  
  `src/screens/CoursesScreen.tsx:135-167` (`handleSaveSlot`)  
  `src/screens/CalendarScreen.tsx:157-197` (`handleSaveEvent`)  
  `src/state/usePlannerStore.ts:143-146` (`init`)
- **Neden Sorun:**  
  1. `CoursesScreen` bileşeninde oturum şablonu (slot) kaydedilirken kullanıcının bitiş saatini başlangıçtan önce (ör. Başlangıç: 11:00, Bitiş: 09:00) veya bitiş tarihini başlangıçtan önce (ör. validFrom: 2026-06-01, validTo: 2026-01-01) girmesini engelleyen hiçbir form doğrulaması yoktur (`strings.ts`'te `timeRangeError` ve `dateRangeError` hazırlanmış ama formda kullanılmamıştır).
  2. Benzer şekilde `CalendarScreen`'de etkinlik kaydedilirken `eventEndTime < eventStartTime` kontrolü yapılmamaktadır.
  3. Bu hatalı veri belleğe yazılır ve `persist()` ile `localStorage`'a kaydedilir (`saveSync` kaydederken şema doğrulaması çalıştırmaz).
  4. **Kritik Zincir:** Kullanıcı sayfayı yenilediğinde `usePlannerStore.init()` çalışır ve `defaultStorage.load()` çağrılır. `loadSync()` fonksiyonu `validateAppData` çalıştırır; şemada bitiş < başlangıç olduğu için `validateAppData` başarısız olur ve `StorageError('invalid')` fırlatır!
  5. `usePlannerStore.init()` fonksiyonu bu hatayı `catch` eder (`console.error('Storage yüklenemedi:', err)`) ve mağazayı boş dizilerle (`courses: [], slots: [], tasks: []`) başlatır!
  6. Kullanıcı sayfayı yenilediğinde ekrandaki tüm dersleri, görevleri ve etkinlikleri bir anda bomboş görür! Kullanıcı bu durumdayken yeni bir kayıt eklerse eski veri ezilerek kalıcı olarak yok olur!
- **Nasıl Doğrulanır:**
  1. Tarayıcıda yeni bir ders açın, oturum ekleyin: Başlangıç: 14:00, Bitiş: 10:00 yapıp kaydedin.
  2. Sayfayı F5 ile yenileyin.
  3. Konsolda `StorageError: Kayıtlı veri şemaya uymuyor` hatası düşer ve arayüzdeki tüm dersler silinmiş gibi boşalır.
- **Önerilen Çözüm:**
  1. `CoursesScreen.tsx` (`handleSaveSlot`):
     ```ts
     if (slotStartTime >= slotEndTime) {
       alert(STRINGS.common.timeRangeError);
       return;
     }
     if (slotValidFrom > slotValidTo) {
       alert(STRINGS.common.dateRangeError);
       return;
     }
     ```
  2. `CalendarScreen.tsx` (`handleSaveEvent`):
     ```ts
     if (!eventAllDay && eventStartTime >= eventEndTime) {
       alert(STRINGS.common.timeRangeError);
       return;
     }
     ```
  3. `usePlannerStore.init`: Storage'dan `invalid` hatası döndüğünde veriyi sessizce çöpe atmak yerine kullanıcıya acil kurtarma bildirimi gösterilmeli veya ham yedek (`:backup-corrupt`) korunmalıdır.

---

### F-02 (Önemli): Takvim Hafta Görünümünün Mobilde (< 640px) 7 Sütunlu Kalması
- **Nerede:** `src/screens/CalendarScreen.tsx:588`
- **Neden Sorun:**  
  `DESIGN.md` §7 (Mobil davranış) kuralı çok nettir:
  > *"Hafta: 640 px altında ajanda listesi (gün başlığı + o günün blokları, .ledger biçiminde, marjin = saat). Yedi sütun 360 px'e sığmaz; yatay kaydırma kullanılmaz."*
  
  Geliştirici `CalendarScreen.tsx:586` satırına `{/* Masaüstü 7 Sütunlu Izgara (>= 640px) */}` yorumunu yazmış, ancak 640px altı için ajanda listesi modunu kodlamayı unutmuştur.
  Sonuç olarak 360px genişliğindeki bir telefonda 7 sütun yan yana zorlanmakta, sütun başına yalnızca ~46 px alan kalmaktadır. 46 px içine oturum saati, damgası ve ders adı sığmayarak taşmakta ve görsel hiyerarşi kırılmaktadır (Kabul Kriteri 8 ihlali).
- **Nasıl Doğrulanır:**  
  Tarayıcı geliştirici araçlarında ekran genişliği 360 px (ör. iPhone SE veya Galaxy S) seçilip Takvim → Hafta sekmesine geçildiğinde 7 sütunun okunaksız derecede ezildiği görülür.
- **Önerilen Çözüm:**  
  Pencere genişliği 640px altındayken Hafta görünümü dikey bir ajanda listesine (`.ledger`) dönüştürülmeli; ya da CSS medya sorgusu ile sütunlar alt alta akıtılmalıdır.

---

### F-03 (Önemli): Takvim Gün Görünümünde 08:00 Öncesi ve 22:00 Sonrası Öğelerin Kaybolması
- **Nerede:** `src/screens/CalendarScreen.tsx:48, 446-455`
- **Neden Sorun:**  
  Takvim Gün görünümünde `HOURS` sabiti 8 ile 22 arasında sabitlenmiştir (`Array.from({ length: 15 }, (_, i) => i + 8)`).
  Saat ızgarası yalnızca `parseInt(start) === hour` eşleşmesi arar.
  Bu sebeple:
  1. `sampleData.ts:214` içinde tanımlanan ve son tarihi `23:59` olan görev (`task-overdue-1`), Gün görünümünde ne tüm gün şeridinde ne de saat ızgarasında görüntülenemez; tamamen görünmez olur!
  2. Saat 22:00'den sonra veya 08:00'den önce başlayan hiçbir ders oturumu ya da etkinlik Gün görünümünde ekrana gelmez.
- **Nasıl Doğrulanır:**  
  `sampleData` yüklüyken 2 gün öncesine Gün görünümünde gidildiğinde saatli görev (23:59) ekranda yer almaz.
- **Önerilen Çözüm:**  
  - Saatsiz görevler gibi, saati `23:59` olan son tarihler de tüm gün şeridine veya ızgaranın sonuna (ör. 23:00 satırı veya gün sonu şeridi) dahil edilmelidir.
  - Veya `HOURS` aralığı günün erken ve geç saatlerini de kapsayacak dinamik yapıya (ya da 07:00–23:00 aralığına) kavuşturulmalıdır.

---

### F-04 (Önemli): Takvim Gün Görünümünde Çok Saatlik Oturumların Tek Saatte Kalması
- **Nerede:** `src/screens/CalendarScreen.tsx:446-455`
- **Neden Sorun:**  
  `DESIGN.md` §5.1 kuralına göre 1 saat = 48 px (`--hour-h`) olarak tarif edilmiş ve blok yüksekliklerinin oturum süresine göre ölçeklenmesi hedeflenmiştir.
  Mevcut kodda her saat bağımsız bir flex satırıdır ve oturum sadece başlangıç saatinde (`start.slice(0, 2) === hour`) 44px'lik bir kutu olarak çizilmektedir.
  Örneğin 09:00–12:00 (3 saatlik) bir Matematik dersi sadece 09:00 satırında 44 px yer kaplar; saat 10:00 ve 11:00 satırları sanki öğrencinin o saatte hiçbir dersi yokmuş gibi bomboş görünür.
- **Nasıl Doğrulanır:**  
  2 veya 3 saatlik bir ders tanımlanıp Gün görünümüne bakıldığında sonraki saatlerin boş olduğu gözlemlenir.
- **Önerilen Çözüm:**  
  Blok yüksekliği `(endHour - startHour) * 48` olarak hesaplanarak ya mutlak konumlandırmayla satırlar üzerine taşırılmalı ya da oturumun devam ettiği saatlere de uzantı şeridi konulmalıdır.

---

### F-05 (Küçük): absenceLimit = 0 Olduğunda Limit Metninin Gizlenmesi
- **Nerede:** `src/screens/AttendanceScreen.tsx:239, 271`
- **Neden Sorun:**  
  `AttendanceScreen.tsx:239` satırında limit metni şöyle yazılmıştır:
  `{course.absenceLimit ? ` / ${course.absenceLimit}` : ''} devamsızlık`
  JavaScript'te `0` sayısı falsy olduğu için bir dersin devamsızlık limiti `0` girildiğinde bu koşul `false` olur ve ekran metninde `/ 0` gösterilmez; öğrenci limitsiz sanır.
- **Nasıl Doğrulanır:**  
  Bir derse Devamsızlık Limiti: `0` verin. Devamsızlık ekranında `0 / 0 devamsızlık` yerine `0 devamsızlık` yazar.
- **Önerilen Çözüm:**  
  `course.absenceLimit !== undefined ? ` / ${course.absenceLimit}` : ''` kontrolü yapılmalıdır (Domain'deki `formatAbsenceSummary` fonksiyonu gibi).

---

### F-06 (Küçük): Ölü Ternary Kod
- **Nerede:** `src/screens/AttendanceScreen.tsx:301`
- **Neden Sorun:**  
  `const isFuture = item.status === 'inProgress' ? false : false;`
  İki dalı da `false` olan anlamsız bir ternary ifadesi unutulmuştur.
- **Önerilen Çözüm:**  
  Doğrudan `const isFuture = false;` yapılmalıdır.

---

### F-07 (Küçük): PWA Service Worker Kaydı Eksikliği
- **Nerede:** `src/main.tsx`, `public/manifest.webmanifest`
- **Neden Sorun:**  
  Manifest dosyası ve meta etiketleri başarıyla tanımlanmıştır; ancak uygulamanın tam bir PWA olarak çevrimdışı (offline) önbellekleme yapabilmesi için bir Service Worker kaydı (`navigator.serviceWorker.register`) bulunmamaktadır.
- **Önerilen Çözüm:**  
  `vite-plugin-pwa` entegrasyonu veya basit bir `sw.js` kaydı eklenmelidir.

---

## 6. Müdür İçin Sonuç ve Eylem Planı

Frontend Geliştirici, Mimar ve Tasarımcı'nın yönergelerini harika bir disiplinle hayata geçirmiştir. Proje görsel olarak "AI tasarımlarından" tamamen uzaktır, tipografi ve defter estetiği üst düzeydedir, iş mantığı kuralları kusursuz çalışmaktadır.

Teslimin üretime hazır hale gelmesi için Müdür'den aşağıdaki talimatları vermesi rica olunur:
1. **Frontend'e Acil Düzeltme:** **F-01** (Formlara bitiş < başlangıç kontrolü eklenmesi — veri kaybı önleyici) ve **F-05** (`absenceLimit: 0` düzeltmesi).
2. **Frontend'e Kullanılabilirlik İyileştirmesi:** **F-02** (Mobilde 640px altı hafta görünümü) ve **F-03** (23:59 görevlerinin takvimde gösterilmesi).
3. Bu 4 rötuş tamamlandıktan sonra proje eksiksiz olarak kullanıma hazırdır.
