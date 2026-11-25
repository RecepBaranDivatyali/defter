# Planner — Denetim Raporu #1 (Faz 1 Teslimleri)

**Denetçi:** Kıdemli Denetçi  
**Tarih:** 30 Ekim 2026  
**İncelenen Teslimler:**  
- **Tasarımcı:** `docs/DESIGN.md`, `src/styles/tokens.css`, `src/styles/base.css`
- **Mimar / Domain:** `src/domain/*` (types, dates, sessions, attendance, events, tasks, testkit), `src/storage/*` (schema, storage, backup)
- **Referans Belgeler:** `docs/SPEC.md`, `docs/TEAM.md`

---

## 1. Yönetici Özeti ve Karar

Tasarımcı ve Mimar'ın ilk faz teslimleri derinlemesine incelenmiş; testler çalıştırılmış (117/117 test başarılı), statik analiz (oxlint: 0 hata/uyarı) ve tip kontrolü/derleme (`tsc -b && vite build`: başarılı) gerçekleştirilmiştir.

Teslimler genel olarak yüksek teknik olgunlukta, şartnameye sadık ve birbirini tamamlayıcı niteliktedir. Ancak Frontend aşamasına geçilmeden önce giderilmesi gereken **1 Kritik**, **6 Önemli** ve **4 Küçük** bulgu tespit edilmiştir.

### Bulgu İstatistikleri
- 🔴 **Kritik:** 1 adet (Haftanın günü indeks uyuşmazlığı ve potansiyel gün kayması)
- 🟡 **Önemli:** 6 adet (Geçersiz ISO tarih kayması, öncelik seviyesi eşleşmesi, 31. gün aylık tekrar atlaması, ders pigmentleri tip/sabit eksikliği, gelecek oturum iptali kilidi, Vite kalıntıları/dil etiketi)
- 🔵 **Küçük:** 4 adet (Eksik NOTES.md referansları, inProgress oturum CSS sınıfı, saatli görev blok yüksekliği, görev bölümleme yardımcısı)

---

## 2. Ne İyi Yapılmış? (Objektif Değerlendirme)

1. **Devamsızlık Hesabı ve Kutsal Kurallar:**
   Ders bazında toplama (AC 1 & AC 3), `absent`'in sayılması, `excused`'un sayılmayıp parantezde tutulması (AC 2), `cancelled`'ın hiçbir sayaca girmemesi ve geçmiş işaretsiz oturumların `pending` sayılması kusursuz modellenmiş ve birim testlerle mühürlenmiştir.
2. **"AI Tasarımı" Klişelerinden Tam Arınma:**
   `docs/DESIGN.md` ve CSS dosyalarında `TEAM.md` yasaklı listesindeki unsurlardan (mor-mavi gradyanlar, cam/blur efektleri, aşırı yuvarlak kartlar, yumuşak gölgeler, başlıklarda emojiler, Inter fontu) tamamen kaçınılmıştır. "Ders defteri / ajanda" konsepti (marjin çizgisi, damga etiketleri, el çetelesi, fosforlu kalem bandı) projeye özgün ve yoğun bir karakter kazandırmıştır.
3. **WCAG 2.2 Kontrast Uyumu:**
   Renk paletindeki tüm metin/zemin ve durum renkleri hesaplanmış ve doğrulanmıştır; `--ink-3` ve `--rule-strong` dahil tüm kritik kombinasyonlar AA/AAA standartlarını (en az 4.7:1 metin, 3:1 kontroller) sağlamaktadır.
4. **Saat Dilimi ve DST Güvenliği:**
   Yerel takvim günleri için saf `YYYY-MM-DD` ve epoch day string aritmetiği kullanılarak JavaScript `Date` nesnesinin getirdiği saat dilimi ve DST (yaz/kış saati) gün kayması tuzakları başarıyla bertaraf edilmiştir.
5. **Veri Bütünlüğü ve Koruma:**
   LocalStorage ve JSON yedekleme katmanı; şema versiyonlama, migrasyon zinciri, referans bütünlüğü kontrolü (yetim kayıt tespiti) ve bozuk veriyi ezmeden yedekleme mekanizmasıyla sağlamlaştırılmıştır.

---

## 3. Bulgu Özeti Tablosu

| ID | Seviye | Konum | Konu Özeti |
|---|---|---|---|
| **B-01** | 🔴 Kritik | `src/domain/types.ts:18-19`, `src/domain/dates.ts:76-79` | `Weekday` tanımının (0=Pzt..6=Paz) standart JS `Date.getDay()` (0=Paz..6=Cts) ile taban tabana zıt olması ve Frontend'de oturumların 1 gün kayma riski. |
| **B-02** | 🟡 Önemli | `src/domain/dates.ts:152-157` | Ofsetli ISO dizgilerinde (örn. `2025-02-30T12:00:00Z`) `isValidDate` kontrolü yapılmadığı için JS `Date` motorunun geçersiz tarihi sessizce 2 Mart'a kaydırması. |
| **B-03** | 🟡 Önemli | `src/domain/tasks.ts:10`, `src/styles/base.css:461-468` | Görev öncelik indeks uyumsuzluğu: Domain'de `PRIORITY_RANK` 0-tabanlı (`low: 0`), CSS'te `.prio[data-level]` 1-tabanlı (`1..4`). |
| **B-04** | 🟡 Önemli | `src/domain/events.ts:86-101` | Ayın 31'inde başlayan aylık tekrarlı etkinliklerin 31 çekmeyen 5 ayı (Şubat, Nisan, Haziran, Eylül, Kasım) tamamen atlaması. |
| **B-05** | 🟡 Önemli | `src/domain/types.ts:39`, `src/styles/tokens.css:54-65` | Tasarımcı 10 pigment belirlemişken Domain'de `Course.color` serbest bırakılmış, TS tarafında ortak palet sabiti tanımlanmamış. |
| **B-06** | 🟡 Önemli | `src/domain/attendance.ts:80-96`, `docs/DESIGN.md:318` | Gelecek oturumların işaretlenememesi kuralı sebebiyle önceden duyurulan tatil/iptal durumlarının sisteme önceden girilememesi. |
| **B-07** | 🟡 Önemli | `index.html:2-8`, `src/index.css` | `index.html`'de `<html lang="en">` ve `theme-color` eksikliği; `src/index.css`'te Vite şablonundan kalan yasaklı mor renklerin durması. |
| **B-08** | 🔵 Küçük | `src/domain/*.ts` (4 dosyada) | Kod açıklamalarında 4 farklı yerde referans verilen `NOTES.md` dosyasının depoda bulunmaması. |
| **B-09** | 🔵 Küçük | `src/domain/attendance.ts:34`, `src/styles/base.css:277-282` | Domain'in ürettiği `'inProgress'` oturum durumu için `base.css`'te görsel karşılık (`.block--in-progress`) bulunmaması. |
| **B-10** | 🔵 Küçük | `src/domain/tasks.ts:134-165`, `docs/DESIGN.md:71, 163` | Takvim zaman ızgarasında saatli görev son tarihlerinin kaç dakikalık blok/çizgi olarak render edileceğinin belirsizliği. |
| **B-11** | 🔵 Küçük | `src/domain/tasks.ts:59-74`, `docs/DESIGN.md:197` | Görev listesindeki 6 bölüm başlığı için (`Gecikmiş`, `Bugün`, `Bu hafta`, `Sonra` vb.) Domain katmanında sepetleme (grouping) fonksiyonu eksikliği. |

---

## 4. Detaylı Bulgular

### B-01 (Kritik): `Weekday` İndeks Çelişkisi ve Frontend Kayma Riski
- **Nerede:** `src/domain/types.ts:18-19`, `src/domain/dates.ts:76-79`
- **Neden Sorun:**
  Mimar `Weekday` tipini ISO/Avrupa/Türkiye mantığıyla `0 = Pazartesi, 1 = Salı, … 6 = Pazar` olarak tanımlamıştır.
  Standart JavaScript `Date.prototype.getDay()` ve projede kurulu `date-fns` kütüphanesinde ise `0 = Pazar, 1 = Pazartesi, … 6 = Cumartesi`dir.
  Frontend bileşenleri yazılırken bir geliştirici doğal refleksle `new Date(date).getDay() as Weekday` veya HTML `<input type="date">` çıktısını `getDay()` ile bağlarsa:
  - Pazar günü girildiğinde gün `0` olur; sistem bunu **Pazartesi** sanır!
  - Pazartesi günü girildiğinde gün `1` olur; sistem bunu **Salı** sanır!
  Tüm ders oturumu şablonları takvimde ve yoklamada tam 1 gün kayar.
- **Nasıl Doğrulanır:**
  ```ts
  new Date('2025-02-03').getDay(); // 1 (Pazartesi günü JS'te 1'dir)
  weekdayOf('2025-02-03');         // 0 (Pazartesi günü domain'de 0'dır)
  ```
- **Önerilen Çözüm:**
  1. `src/domain/dates.ts` içine açık dönüştürücü ve yardımcı fonksiyonlar eklenmelidir:
     - `jsDayToWeekday(jsDay: number): Weekday` (`(jsDay + 6) % 7`)
     - `weekdayToJsDay(w: Weekday): number` (`(w + 1) % 7`)
     - `WEEKDAY_NAMES: readonly string[] = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar']`
  2. Frontend ekibine açık bir yönerge verilmeli: "Asla yerel `getDay()` çağrılmayacak; daima domain `weekdayOf(date)` kullanılacak."

---

### B-02 (Önemli): Ofsetli ISO Ayrıştırmasında Geçersiz Tarihlerin Sessizce Ay Kaydırması
- **Nerede:** `src/domain/dates.ts:152-157`
- **Neden Sorun:**
  `tryParseLocalIso` fonksiyonu yerel ISO'ları (`LOCAL_ISO_RE`) ayrıştırırken `isValidDate(m[1])` ile takvim kontrolü yapmaktadır (örn. `2025-02-30` girilirse `null` döner).
  Ancak `OFFSET_ISO_RE` eşleştiğinde doğrudan `new Date(iso)` çağrılmaktadır:
  ```ts
  if (OFFSET_ISO_RE.test(iso)) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return null;
    return { date: formatLocalDate(d), time: formatLocalTime(d) };
  }
  ```
  V8 ve modern JS motorlarında `new Date('2025-02-30T12:00:00Z')` ifadesi `NaN` **döndürmez**; taşarak sessizce `2025-03-02` (2 Mart 2025) tarihini üretir!
  Böylece dışarıdan içe aktarılan veya girilen hatalı bir tarih reddedilmek yerine sessizce yanlış bir güne mutasyona uğrar.
- **Nasıl Doğrulanır:**
  Node.js konsolunda çalıştırıldığında:
  `new Date('2025-02-30T12:00:00Z').toISOString()` → `"2025-03-02T12:00:00.000Z"`
  `tryParseLocalIso('2025-02-30T12:00:00Z')` → `{ date: '2025-03-02', time: '15:00' }` (beklenen: `null`).
- **Önerilen Çözüm:**
  `OFFSET_ISO_RE` eşleştiğinde tarih kısmı yakalanmalı ve `isValidDate(extractedDate)` kontrolünden geçirilmelidir. Geçersizse `new Date` çalıştırılmadan doğrudan `null` dönmelidir.

---

### B-03 (Önemli): Görev Öncelik (Priority) Seviye Uyumsuzluğu
- **Nerede:** `src/domain/tasks.ts:10-15` vs `src/styles/base.css:461-468` & `docs/DESIGN.md:91, 198`
- **Neden Sorun:**
  - `src/domain/tasks.ts` içinde öncelik sıralaması 0-tabanlıdır:
    `PRIORITY_RANK = { low: 0, medium: 1, high: 2, urgent: 3 }`
  - `src/styles/base.css` içinde ise gösterge 1-tabanlıdır:
    `.prio[data-level="1"]` (Düşük) … `.prio[data-level="4"]` (Acil).
    `[data-level="0"]` için hiçbir CSS kuralı yoktur!
  - Frontend geliştirici `<span className="prio" data-level={PRIORITY_RANK[task.priority]}>` yazdığında `low` görevler `data-level="0"` alır; CSS bunu tanımaz, hücreler boyanmaz ve stil çöker.
- **Nasıl Doğrulanır:**
  `base.css:461-468` incelendiğinde sadece `1`, `2`, `3`, `4` seçicilerinin bulunduğu, `0` seçicisinin olmadığı görülür.
- **Önerilen Çözüm:**
  1. Tercihen `base.css` doğrudan anlamsal özniteliği desteklemelidir:  
     `.prio[data-priority="low"]`, `.prio[data-priority="medium"]`, `.prio[data-priority="high"]`, `.prio[data-priority="urgent"]`
  2. Ya da domain `priorityToLevel(p: TaskPriority): 1 | 2 | 3 | 4` fonksiyonunu export etmelidir.

---

### B-04 (Önemli): Aylık Tekrar Eden Etkinliklerde 31 Günden Az Çeken Ayların Atlanması
- **Nerede:** `src/domain/events.ts:86-101`
- **Neden Sorun:**
  Aylık tekrar algoritması `dateFromMonthIndex(idx, day)` çağırır; eğer o ayda o gün yoksa `null` döner ve döngü `continue` ile bir sonraki aya atlar.
  Örneğin 31 Ocak'ta başlayan aylık bir etkinlik ("Kira Ödemesi", "Aylık Rapor") tanımlandığında:
  Şubat (28/29), Nisan (30), Haziran (30), Eylül (30) ve Kasım (30) aylarında 31. gün olmadığı için bu 5 ay **tamamen atlanır**. Etkinlik yılda 12 kez yerine sadece 7 kez oluşur!
- **Nasıl Doğrulanır:**
  `expandEvent(ev({ start: '2025-01-31T09:00', recurrence: { freq: 'monthly' } }), '2025-01-01', '2025-12-31')` çalıştırıldığında dönen liste sadece 7 elemanlıdır (1, 3, 5, 7, 8, 10, 12. aylar).
- **Önerilen Çözüm:**
  Aylık tekrarlarda kullanıcı beklentisi genellikle ayın son gününe yuvarlanmasıdır (clamping):
  `const d = dateFromMonthIndex(idx, Math.min(day, daysInMonth(y, m)))`.
  Eğer Mimar bilerek RFC 5545 katı kuralını seçtiyse, bu davranış hem kullanıcı arayüzünde uyarılmalı hem de belgelenmelidir.

---

### B-05 (Önemli): Ders Pigmentlerinin Tip Güvenliği ve Domain Palet Sabiti Eksikliği
- **Nerede:** `src/domain/types.ts:39`, `src/styles/tokens.css:54-65`, `src/domain/testkit.ts:7-8`
- **Neden Sorun:**
  - Tasarımcı `--course-1` ile `--course-10` arasında 10 adet kâğıt/mürekkep pigmenti belirlemiş ve ders eklendikçe sırayla atanmasını kurala bağlamıştır.
  - Domain tarafında ise `Course.color` rastgele `string` olarak bırakılmıştır. Hatta Mimar `testkit.ts` içinde palet dışı rastgele renkler (`#a33`, `#33a`) kullanmıştır.
  - TypeScript tarafında 10 pigmentin hex değerlerini veya token adlarını tutan ortak bir sabit dizi (`COURSE_PIGMENTS`) yoktur.
  - Frontend, ders ekleme formundaki 10'lu renk seçiciyi oluştururken veya yeni derse otomatik renk atarken bu değerleri CSS'ten elle kopyalamak zorunda kalacaktır.
- **Nasıl Doğrulanır:**
  `src/domain/` içinde `course-1` veya pigment renk hex kodları arandığında hiçbir tanım bulunamaz.
- **Önerilen Çözüm:**
  `src/domain/types.ts` veya `src/domain/constants.ts` içine 10 ders pigmentini içeren tip ve sabit eklenmelidir:
  ```ts
  export const COURSE_PALETTE = [
    { id: 'course-1', name: 'Kiremit', hex: '#B5452F' },
    { id: 'course-2', name: 'Hardal', hex: '#B97708' },
    ...
  ] as const;
  ```

---

### B-06 (Önemli): Gelecek Tarihli Oturumların "İptal" (Cancelled) Edilememesi
- **Nerede:** `src/domain/attendance.ts:80-96`, `docs/DESIGN.md:318`
- **Neden Sorun:**
  SPEC şartı: "Gelecekteki oturumlar işaretlenemez." (AC 4).
  Mimar bunu `canMarkSession` içinde katı bir şekilde uygulamış ve başlamamış oturumlar için `markAttendance`'ı tamamen kilitlemiştir.
  Ancak gerçek hayat senaryosunda bir dersin haftaya tatil olacağı veya hocanın gelemeyeceği önceden duyurulur. Öğrenci takvime girip o oturumu `İptal` (`cancelled`) durumuna getirmek istediğinde sistem buna izin vermez (`future-session` hatası döner).
  Tasarımcı da `DESIGN.md` Açık Soru #3'te bu çelişkiyi vurgulamıştır.
- **Nasıl Doğrulanır:**
  `markAttendance([], allSlots, { slotId: 'm-mon', date: '2025-02-10', status: 'cancelled' }, at('2025-02-09'))` çağrısı `{ ok: false, error: 'future-session' }` ile reddedilir.
- **Önerilen Çözüm:**
  Müdür ürün kararı vermelidir:
  - *Seçenek A (Katı v0.1):* Gelecek her durum için kilitli kalır; iptal ancak o gün/sonrasında girilebilir.
  - *Seçenek B (Gerçekçi):* `status === 'cancelled'` durumu gelecek oturumlar için istisna tutulur (`canMarkSession` veya `markAttendance` içinde iptale izin verilir; katıldı/gelmedi/mazeretli kilitli kalır).

---

### B-07 (Önemli): Vite Şablon Kalıntıları, index.html Dil ve Tema Eksikliği
- **Nerede:** `index.html:2-8`, `src/main.tsx:3`, `src/index.css`
- **Neden Sorun:**
  - `index.html` içinde `<html lang="en">` tanımlıdır. Türkçe karakterlerin (i/İ) doğru hecelenmesi, tırnaklama ve sesli ekran okuyucuların Türkçe telaffuzu için `<html lang="tr">` zorunludur.
  - PWA için `<meta name="theme-color" content="#F3F0E7">` etiketi eksiktir.
  - `src/main.tsx` halen Vite'ın varsayılan `index.css` dosyasını import etmektedir. Bu dosyada `TEAM.md` tarafından kesinlikle yasaklanan mor renkler (`#aa3bff`), koyu mod stilleri ve gölgeler yer almaktadır.
  - Tasarımcı bu duruma dikkat çekmiş ancak rol sınırları (`docs/TEAM.md`) gereği bu dosyaları düzenlememiştir.
- **Nasıl Doğrulanır:**
  `index.html` ve `src/index.css` dosyaları incelendiğinde görülür.
- **Önerilen Çözüm:**
  Frontend ekibine görev verilmeli:
  1. `index.html` → `<html lang="tr">`, `theme-color` meta etiketi ve doğru başlık (`Planner`).
  2. `src/main.tsx` → `import './index.css'` kaldırılarak yerine `import './styles/base.css'` konulmalı.
  3. `src/index.css` ve `src/App.css` temizlenmelidir.

---

### B-08 (Küçük): Var Olmayan `NOTES.md` Referansları
- **Nerede:** `src/domain/types.ts:11`, `src/domain/attendance.ts:7, 306`, `src/domain/events.ts:37`
- **Neden Sorun:**
  Kaynak kod yorumlarında 4 yerde kritik mimari kararlar için `bkz. NOTES.md` yazılmıştır. Ancak depoda `NOTES.md` veya `docs/NOTES.md` dosyası bulunmamaktadır. Bilgiye ulaşmak isteyen geliştirici için kırık referanstır.
- **Önerilen Çözüm:**
  Ya bu notlar doğrudan `SPEC.md` / `TEAM.md` içine taşınmalı ya da kısa bir `docs/NOTES.md` dosyası oluşturulmalıdır.

---

### B-09 (Küçük): Süren (inProgress) Oturumlar İçin CSS Sınıfı Eksikliği
- **Nerede:** `src/domain/attendance.ts:34, 209`, `src/styles/base.css:277-282`
- **Neden Sorun:**
  Domain katmanı şu anda başlayan ama bitmemiş olan ders oturumları için `status: 'inProgress'` üretmektedir.
  Tasarımcı `base.css`'te `.block--pending`, `.block--absent`, `.block--cancelled` tanımlamış; fakat süren ders için bir sınıf (`.block--in-progress` veya `.block--ongoing`) hazırlamamıştır.
- **Önerilen Çözüm:**
  `base.css` içine `.block--in-progress` sınıfı eklenmelidir (ör. sol kenar çubuğunda belirgin bir vurgu veya hafif dolgu farkı).

---

### B-10 (Küçük): Saatli Görev Son Tarihlerinin Takvim Izgarasındaki Blok Boyutu Belirsizliği
- **Nerede:** `src/domain/tasks.ts:134-165`, `docs/DESIGN.md:71, 163, 320`
- **Neden Sorun:**
  Görev son tarihi bir aralık (ör. 10:00–12:00) değil, bir andır (ör. 15:00). Saatsiz görevler tüm gün şeridine oturur; fakat saatli bir görev takvim saat ızgarasında gösterilirken kaç piksellik/dakikalık bir blok olarak çizilecektir?
- **Önerilen Çözüm:**
  `DESIGN.md` ve Frontend için netleştirilmelidir: Saatli görev takvim saat ızgarasında varsayılan 30 dakikalık ince kesikli blok (`.block--due`) olarak mı, yoksa saate iliştirilmiş bir rozet olarak mı gösterilecek?

---

### B-11 (Küçük): Görev Listesi İçin Bölümleme (Grouping) Yardımcısı Eksikliği
- **Nerede:** `src/domain/tasks.ts:59-74`, `docs/DESIGN.md:197`
- **Neden Sorun:**
  `DESIGN.md` görevler ekranında 6 bölüm başlığı öngörür (`Gecikmiş`, `Bugün`, `Bu hafta`, `Sonra`, `Tarihsiz`, `Tamamlananlar`).
  Domain katmanında tekil filtreler (`today`, `thisWeek` vb.) vardır ancak `thisWeek` filtresi `today`'i de kapsadığı için Frontend bunları ekranda listelerken birbirinden ayıklamak zorunda kalacaktır.
- **Önerilen Çözüm:**
  `src/domain/tasks.ts` içine görevleri bu 6 kümeye ayıran saf bir `groupTasksBySection(tasks, now)` fonksiyonu eklenmesi Frontend işini büyük ölçüde kolaylaştıracaktır.

---

## 5. Tasarımcı'nın Açık Sorularına (`DESIGN.md` §11) Denetçi Görüşü

Tasarımcı'nın belgesinde listelediği 15 açık soru incelenmiş olup Müdür için tavsiyeler aşağıdadır:

1. **Mazeretli 0 iken metin:** Mimar'ın `formatAbsenceSummary` fonksiyonundaki yaklaşımı doğrudur: `excused > 0` ise parantez gösterilir, 0 ise parantez gizlenir (`Matematik: 3 devamsızlık`). Limit varsa: `Matematik: 3 / 6 devamsızlık (2 mazeretli)`. Onaylanmalı.
2. **İşareti geri alma (Bekliyor'a dönüş):** Mimar `clearAttendance(attendances, slotId, date)` fonksiyonunu zaten yazmıştır. Seçili duruma tekrar tıklamak kaydı silmeli ve oturumu `Bekliyor` durumuna döndürmelidir.
3. **Gelecek oturumun iptali:** (Bkz. Bulgu B-06) Gelecek derslerin `cancelled` olarak işaretlenmesine izin verilmesi gerçek hayat kullanımı için şarttır.
4. **Limit eşikleri:** Tasarımcı'nın önerisi (`kalan hak 1` → amber, `absent === limit` → "limit doldu", `absent > limit` → kırmızı "limit aşıldı") uygundur ve domain'in `LimitStatus ('none'|'ok'|'atLimit'|'over')` yapısıyla tam örtüşmektedir.
5. **Tamamlanan görev takvimde:** Varsayılan olarak gizlenmesi (veya sadece opsiyonel filtreyle görünmesi) şartnamenin "vurgudan çıkar" ifadesini karşılar.
6. **Font self-host:** Ağ bağımsızlığı ve çevrimdışı PWA için Source Serif 4 ve IBM Plex Mono fontlarının `public/fonts` altına indirilip `tokens.css` üzerinden yerel bağlanması tavsiye edilir.

---

## 6. Sonuç ve Önerilen Sıradaki Adımlar

Mimar ve Tasarımcı şartnamenin ruhunu ve kurallarını olağanüstü bir titizlikle kavramış ve uygulamıştır. 

**Müdür'e Tavsiye Edilen Eylem Planı:**
1. Mimar'a **B-01** (Weekday dönüştürücüler), **B-02** (ISO offset doğrulama düzeltmesi) ve **B-05** (Ders renk paleti sabiti) konularında hızlı bir düzeltme görevi verilmesi.
2. Müdür'ün **B-06** (Gelecek oturum iptali) hakkında kararını vermesi.
3. Frontend görevlendirilirken **B-03** (Öncelik veri özniteliği) ve **B-07** (`index.html` ve `index.css` temizliği) direktiflerinin Frontend'e başlangıç şartı olarak iletilmesi.
4. Bu düzeltmelerin ardından Frontend ekran kurulumuna güvenle geçilebilir.
