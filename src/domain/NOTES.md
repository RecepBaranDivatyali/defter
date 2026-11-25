# Domain ve Storage Mimari Notları

Bu belge, Planner uygulamasının saf iş mantığı (`src/domain/`) ve depolama katmanı (`src/storage/`) mimari kararlarını, Public API özetini ve şartname/denetim kararlarını içerir.

---

## 1. Mimari Kararlar

### 1.1 Tarih ve Saat Politikası
* **Yerel Duvar Saati (Local Wall-Clock):** Tarih alanları (`ISODate`: `YYYY-MM-DD`), saat alanları (`TimeOfDay`: `HH:mm`) ve ISO alanları (`LocalISO`: `YYYY-MM-DDTHH:mm[:ss]`) yerel duvar saati olarak saklanır. Saat dilimi eki (`Z` veya `+03:00`) taşımaz.
* **UTC Dönüşümü ve Gün Kayması Koruması:** `Date.toISOString()` gün kaymasına yol açtığı için yerel tarih çevrimlerinde doğrudan yerel bileşenler kullanılır (`formatLocalDate`, `toLocalIso`). Gün sayımı ve takvim aritmetiği saf sayaç (`epochDay = UTC midnight / 86400000`) üzerinden yapılır; DST (yaz saati) geçişlerinden ve saat dilimi sapmalarından etkilenmez.
* **Haftanın Günü Standardı (B-01):**
  * **Karar:** `0 = Pazartesi, 1 = Salı, ..., 6 = Pazar` (ISO 8601 ve Türkiye takvim standardı).
  * **JS getDay() Köprüsü:** JavaScript'in `Date.getDay()` (0 = Pazar) fonksiyonu ile domain indeksleri arasında güvenli köprü kurulmuştur:
    - `jsDayToWeekday(jsDay: number): Weekday` (`(jsDay + 6) % 7`)
    - `weekdayToJsDay(w: Weekday): number` (`(w + 1) % 7`)
    - `WEEKDAY_NAMES_TR` ve `WEEKDAY_SHORT_TR` sabitleri Türkçe arayüz için sunulur.
* **Ofsetli ISO Ayrıştırma Güvenliği (B-02):**
  * V8 ve JS motorlarının geçersiz tarihleri (örn. `2025-02-30`) sonraki aya sessizce taşımasını önlemek için `tryParseLocalIso` fonksiyonunda ofsetli dizgiler önce `isValidDate(iso.slice(0, 10))` ile doğrulanır, geçersizse `null` döndürülür.

### 1.2 Veri Modeli ve Saf Fonksiyonlar (Immutability)
* **Slot × Tarih = Session:** Ders oturumları (`Session`) kalıcı veritabanında saklanmaz. `Slot` şablonundan (`validFrom`, `validTo`, `weekday`) çalışma zamanında türetilir (`generateSessions`).
* **Ders Renk Pigmentleri (B-05):**
  * `src/styles/tokens.css` ve `docs/DESIGN.md` ile birebir uyumlu 10 pigment (`COURSE_PALETTE`: `#B5452F` Kiremit, `#B97708` Hardal, `#667626` Zeytin, `#2E7A5B` Çam, `#1F6F85` Petrol, `#34569B` Lacivert, `#8C4A6B` Erik, `#85603F` Kahve, `#5E6B73` Kurşun, `#B04A6A` Gül) tanımlanmıştır.
  * `nextCourseColor(existingCount)` fonksiyonu döngüsel pigment ataması sağlar.
* **Devamsızlık Takibi (Kutsal Sayım Kuralı):**
  * Devamsızlık kaydı (`Attendance`), `slotId + date` tekil anahtarıyla tutulur.
  * **Ders (Course) Bazında Toplama:** Devamsızlık dersin tüm slotları (ders, recitation, lab, other) için tek bir sayaçta birleşir. Tür kırılımı (`byKind`) özet nesnesinde bilgi amaçlı sunulur.
  * `absent` (Gelmedi) → Devamsızlık sayısına **sayılır**.
  * `excused` (Mazeretli) → Devamsızlık sayısına **sayılmaz**, ayrı bir sayaçta tutulur; **üniversite kuralına göre değerlendirmeye alınan toplam ders saatinden (paydadan) düşer** (ne katıldıya ne devamsızlığa sayılır; muaf tutulur).
  * `cancelled` (İptal) → Oturumu devreden çıkarır, ne katılım ne devamsızlık ne de bekleyen sayacına girer; değerlendirilen toplam saatten düşer.
  * `attended` (Katıldı) → Katılım sayılır.
  * `pending` (Bekliyor) → Zamanı bitmiş (`end <= now`) ve henüz durumu girilmemiş geçmiş oturumlardır.
* **Zorunlu Katılım Yüzdesi ve NA Takibi ("60 iyi, 59 patlatır"):**
  * `absenceLimitMode`: `'count'` (izin verilen devamsızlık adedi) veya `'percent'` (zorunlu minimum katılım yüzdesi, örn. %80 veya %60).
  * `kindLimits`: `{ [kind]: { limit, mode } }` şeklinde slot türü bazında bağımsız limitler (örn. ODTÜ "%50 ders, %50 lab devam zorunlu" NA kuralı).
  * `totalActiveSessions` ($N$): Dönem planlanan oturumlardan `cancelled` ve `excused` (mazeretli) olanlar paydadan düşürülerek hesaplanır.
  * `minRequiredAttended`: Katılması gereken asgari oturum sayısı: `Math.ceil((N * R) / 100)`.
  * `effectiveLimitCount`: Öğrencinin katılım şartını bozmadan yapabileceği maksimum devamsızlık adedi: `N - minRequiredAttended`. (Örn. $N=100, R=60 \implies 40$; $N=14, R=80 \implies 2$).
  * `limitStatus` Kuralı:
    - `absent < effectiveLimitCount` $\implies$ `'ok'` (devamsızlık hakkı var)
    - `absent === effectiveLimitCount` $\implies$ `'atLimit'` (katılım tam sınırda, şartı hâlâ sağlıyor / **iyi**, kalan hak 0)
    - `absent > effectiveLimitCount` $\implies$ `'over'` (**patladı / NA!**)
  * `kindLimitBreaches`: Yalnızca `limitStatus === 'over'` olan (şartı ihlal eden / kalan) slot türleri listesi. `atLimit` olanlar `kindLimitWarnings` dizisinde tutulur.
  * `formatAbsenceSummary`:
    - $N > 0$: `"Matematik: 2 / 2 devamsızlık · %85.7 katılım (en az %80 zorunlu)"` (varsa mazeretli ekiyle).
    - $N = 0$: `"Matematik: 0 devamsızlık (en az %80 katılım zorunlu)"`.
* **Akademik Katılım Yüzdesi ve Değerlendirilen Oturum Kuralı (Kullanıcı Kuralı & R-01):**
  - **Şu Ana Kadarki Geçerli Oturumlar (`pastActiveSessions`):** Katılım ve devamsızlık yüzdeleri henüz gerçekleşmemiş gelecekteki derslere katılmış gibi sahte yüksek katılım (%91.3 vb.) üretmemesi için **tüm dönem değil**, sadece şu ana kadarki (başlamış/bitmiş) geçerli oturumlar (`pastActive = total.attended + total.absent + total.excused + total.pending`) üzerinden takip edilir.
  - **Değerlendirilen Oturum Sayısı (`pastEvaluatedSessions`):** Üniversite kuralına göre resmi mazeretli dersler ("Mazeretli"), tıpkı iptal edilen dersler gibi **değerlendirmeye alınan toplam saatten düşer**; ne katıldıya ne devamsızlığa sayılır (yok hükmündedir):
    `pastEvaluatedSessions = Math.max(0, pastActiveSessions - total.excused)`.
  - **İptal ve Mazeretli Ders İstisnası:** İptal edilen (`cancelled`) oturumlar ne katıldıya ne gelmediye sayılır; geçmiş oturum havuzuna (`pastActiveSessions`) kesinlikle dahil edilmez. Mazeretli (`excused`) dersler de oran hesaplanırken paydadan (`pastEvaluatedSessions`) ve dönemlik toplam aktif oturumdan (`totalActiveSessions`) düşürülür.
  - **Dönemlik NA / Limit Kotası Korunması:** Dönemlik devamsızlık hakkı hesabı (`effectiveLimitCount = totalActiveSessions - Math.ceil(totalActiveSessions * limit / 100)`), dönem sonu için geçerli bir kota olduğundan `totalActiveSessions` (iptal ve mazeretliler düşülmüş haliyle) üzerinden hesaplanır. Yalnızca katılım oranı (`attendancePercent`) ve devamsızlık oranı (`absencePercent`) şu ana kadarki değerlendirilen durumu yansıtır.
  - Katılım yüzdesi hesabı (`calcAttendancePercent`), öğrencinin hak etmediği bir tam yüzdeye yukarı yuvarlanmasını engellemek amacıyla tek ondalığa aşağı yuvarlanır / kırpılır:
    `pastEvaluatedSessions > 0 ? Math.floor(((pastEvaluatedSessions - absent) / pastEvaluatedSessions) * 1000 + 1e-9) / 10 : 100`.
  - Devamsızlık yüzdesi (`calcAbsencePercent`), tamamlayıcı olarak `Math.round((100 - calcAttendancePercent(absent, pastEvaluatedSessions)) * 10) / 10` ile türetilir; katılım ve devamsızlık yüzdeleri toplamı daima $\%100.0$ verir. `pastEvaluatedSessions === 0` iken %0 döner.
* **Devamsızlık Takibi Yapılmayan Dersler (trackAttendance: false):**
  * `Course.trackAttendance?: boolean` alanı tanımlıdır (undefined veya true = takip edilir; false = takipsiz).
  * `isAttendanceTracked(course)` saf fonksiyonu güvenli kontrol sağlar.
  * Takip edilmeyen derslerde `summarizeCourse` erken dönüş yapar: sayaçlar 0, `limitStatus = 'none'`, `limit`/`effectiveLimitCount`/`remaining` undefined, `kindLimitBreaches`/`kindLimitWarnings` boş ve `tracked: false` döner.
  * `listPendingSessions` ve `markAllPastPending` (tüm dersler modunda ve ders belirtildiğinde) takipsiz ders oturumlarını dışlar; bekleyen oturum uyarısı üretmez.
  * `markAttendance` takipsiz ders oturumu işaretlenmek istendiğinde `{ ok: false, error: 'not-tracked' }` döner.
  * `formatAbsenceSummary` takipsiz dersler için `${ders}: devamsızlık takibi yok` döner.
  * `listSessionsOn` gün ekranında takipsiz ders oturumları için `status` dönmeye devam eder, satırda `tracked: false` alanı yer alır.
  * **Eski Kayıtların Korunması:** Takip kapatıldığında mevcut `attendances` kayıtları kalıcı veriden asla silinmez; yalnızca sayaçlardan ve bekleyenlerden düşülür. Takip tekrar açıldığında tüm geçmiş kayıtlar ve devamsızlık özeti eksiksiz geri gelir.
* **Gelecek Oturumlar ve İptal İstisnası (B-06):**
  * Henüz başlamamış (gelecek) oturumlar için `attended`, `absent`, `excused` işaretlemesi kilitlidir (`future-session` hatası).
  * **İstisna:** Önceden duyurulan tatil/iptal durumları için `status === 'cancelled'` olarak gelecek oturumlar işaretlenebilir.
* **Dönem Ortası Toplu İşaretleme (B-06):**
  * `markAllPastPending(attendances, slots, now, status = 'attended', courseId?)` fonksiyonu, geçmişteki tüm işaretsiz (`pending`) oturumları tek seferde seçilen duruma getirir.
* **Aylık Tekrarlar (B-04):**
  * Aylık tekrarlarda (`freq: 'monthly'`) ayın başlangıç günü o ayda bulunmuyorsa (örn. 31 Ocak etkinliğinde 31 çekmeyen Şubat veya Nisan aylarında) ay atlanmaz; ayın son gününe (`Math.min(day, daysInMonth)`) yuvarlanır (28/29 Şubat, 30 Nisan vb.).
* **Görevler ve Öncelik Seviyeleri (B-03 & B-11):**
  * `PRIORITY_RANK` (`low: 0` .. `urgent: 3`) sıralama için kullanılır.
  * `PRIORITY_LEVEL` ve `priorityLevel(p)` (`low: 1`, `medium: 2`, `high: 3`, `urgent: 4`) CSS `.prio[data-level=1..4]` ile 1-tabanlı tam uyum sağlar.
  * `groupTasksBySection(tasks, now)`: Görevleri `DESIGN.md` ekranındaki 6 kümeye (`overdue`, `today`, `thisWeek` [bugün hariç bu haftanın kalan günleri], `later`, `undated`, `done`) ayırır ve her kümeyi sıralı döndürür.
  * Saatsiz son tarih (`YYYY-MM-DD`), günün sonuna (`24:00`) kadar geçerli sayılır.

### 1.3 Hayat Odaklı Planlayıcı ve Kategori Modeli (B-12)
* **Kategori Varlığı (`Category`):** `{ id: string, name: string, color: string }`. Uygulama yalnızca ders değil, kişisel işler, iş, spor, projeler gibi hayat alanlarını da kapsar.
* **Sahiplik ve XOR Kuralı (`courseId XOR categoryId`):**
  * `Task` ve `CalEvent` modelleri en fazla bir sahibe bağlanabilir (ders veya kategori).
  * `courseId` ve `categoryId` ikisi birden dolu olamaz (`validateAppData` doğrulamasında hata verir). İkisi de boş olabilir (sahipsiz öğe, `kind: 'none'`).
* **Sahiplik ve Renk Çözümlemesi (`resolveOwner`):**
  * Renk ve sahip bilgisi için tek kaynak `resolveOwner(item, courses, categories)` saf fonksiyonudur.
  * Kursa bağlıysa kurs adı ve rengini; kategoriye bağlıysa kategori adı ve rengini; sahipsizse `kind: 'none'` ve öğenin kendi rengini döner.
* **Yetim Referans Toleransı ve Kategori Silme:**
  * Kurs veya kategori silindiğinde görev veya etkinliklerdeki `courseId`/`categoryId` yetim kalsa bile uygulama çökmez; `resolveOwner` ismi undefined yapıp öğe rengine geri düşer.
  * `removeCategoryRefs(data, categoryId)` saf fonksiyonu silinen kategoriyi diziden çıkarır ve ona bağlı görev ve etkinliklerin `categoryId` alanını siler.
* **Ortak Sahiplik Filtresi (`OwnerFilter`):**
  * Görev ve etkinlikler için ortak `'all' | { courseId: string } | { categoryId: string } | 'none'` filtre tipi tanımlanmıştır.
  * `filterByOwner`, `filterTasksByOwner`, `filterEventsByOwner` yardımcı fonksiyonları bu filtreye göre süzme yapar.
  * `tasks.ts` içindeki `filterTasks`, `queryTasks`, `groupTasksBySection` fonksiyonları hem eski `courseId?: string` hem yeni `OwnerFilter` parametrelerini tam uyumla destekler.

### 1.4 Haftalık Düzenli Program ve weekdays Tekrar Açılımı (B-13)
* **`Recurrence.weekdays?: Weekday[]` Standardı:**
  * Yalnızca `freq === 'weekly'` ile geçerlidir (0 = Pzt .. 6 = Paz).
  * Tanımlıysa boş olamaz ve elemanlar benzersiz olmalıdır.
* **`expandEvent` Haftalık Açılım Sınırları:**
  * Hafta başlangıcı `startOfWeek(s.date)` (Pazartesi) baz alınarak `weekdays` günleri üretilir.
  * `interval` haftalık atlama katsayısına saygı gösterir (`k * 7 * interval`).
  * **İlk Gün Kuralı:** Etkinliğin ilk haftasında, `start` tarihinden önceki günler üretilmez (örn. Çarşamba başlayan etkinliğin o haftadaki Pazartesi günü atlanır).
  * `until` sınırı tanımlıysa son güne (dahil) kadar üretilir.
  * `weekdays` tanımlı değilse mevcut standart haftalık davranış (`addDays(s.date, k * 7 * interval)`) aynen korunur.
* **Gece Yarısını Aşan Saatli Etkinlikler ve Çok Günlü Etkinlik Kuralı:**
  * Gece yarısını aşan saatli tek etkinliklerde (örn. `23:30` - ertesi gün `01:00`, `allDay: false`), başlangıç ve bitiş günleri farklı olsa bile (`span > 0`) `recurrence.weekdays` açılımı eksiksiz çalışır (`!allDay || span === 0`). Her oluşumun bitiş tarihi ve saati, başlangıca eklenen süre kadar (`addDays(d, span)`) kaydırılır.
  * Çok günlü tüm gün (`allDay: true` ve `span > 0`) etkinliklerde ise `weekdays` dikkate alınmaz; standart haftalık blok tekrar davranışı (`addDays(s.date, k * 7 * interval)`) aynen korunur.

### 1.5 RFC 5545 iCalendar Dışa Aktarımı Güncellemeleri
* **Kategori Desteği (`CATEGORIES`):** `categoryId` tanımlı etkinlikler ve görevler için tanımlı bir kategori mevcutsa VEVENT bileşenine `CATEGORIES:<ad>` (RFC 5545 kaçışlarıyla) eklenir. Yetim referanslarda (`categoryId` mevcut ancak kategorisi silinmiş/tanımsız ise) ham id basılmaz; `CATEGORIES` satırı hiç üretilmez (görevler ile etkinlikler arasında tam tutarlılık sağlanmıştır).
* **Haftalık BYDAY Desteği (`RRULE:FREQ=WEEKLY;BYDAY=...`):** `weekdays` tanımlı haftalık etkinlikler için `WEEKDAY_TO_ICS_BYDAY` (0=MO, 1=TU, 2=WE, 3=TH, 4=FR, 5=SA, 6=SU) eşlemesiyle `BYDAY=MO,WE` kuralı üretilir.

### 1.6 Storage Katmanı ve Güvenlik
* **Arayüz Soyutlaması:** `PlannerStorage` arayüzü sayesinde UI depolama teknolojisine doğrudan bağımlı değildir.
* **Şema Versiyonlama ve Geriye Dönük Uyumluluk:**
  * Güncel şema sürümü: `schemaVersion: 1`.
  * `categories` ve `exams` alanları şema sürümü artırılmadan eklenmiştir. Eski JSON verileri veya yedekler içe aktarılırken `categories` veya `exams` eksikse hata vermez; `validateAppData`, `LocalStorageStorage.loadSync` ve `importFromJson` katmanlarında otomatik olarak `categories: []` ve `exams: []` varsayılarak normalize edilir (mevcut kullanıcı verisi asla kaybolmaz / yüklenemez duruma düşmez).
  * `emptyAppData()` varsayılan olarak `categories: []` ve `exams: []` döner.
* **Doğrulama (Validation):** JSON içe aktarma (`importFromJson`) ve depolama okuma adımlarında katı referans bütünlüğü, XOR kuralları ve şema kısıtları doğrulanır.

### 1.7 Sınav Takip Sistemi ve Yer/Derslik Alanı
* **Sınav Modeli (`Exam`):** `{ id, courseId, title, type, date, start, end, location?, notes?, status? }`.
  * Sınav türleri (`ExamType`): `'midterm' | 'final' | 'quiz' | 'makeup' | 'resit' | 'other'`.
  * Sınav yoklama durumları (`ExamStatus`): `'upcoming' | 'attended' | 'absent' | 'excused' | 'cancelled'`.
* **Sınav İşaretleme Kuralları (`canMarkExam`):**
  * `cancelled` (İptal) durumu, önceden duyurulan tatil veya iptaller için **her zaman (sınavdan önce de)** işaretlenebilir.
  * Diğer durumlar (`attended`, `absent`, `excused`) yalnızca sınav başlangıç zamanı (`date` ve `start <= now`) geldikten sonra işaretlenebilir; henüz başlamamış sınavlar için işaretleme yapılamaz.
* **Efektif Sınav Durumu (`getExamEffectiveStatus`):**
  * Eğer `exam.status` kullanıcı tarafından açıkça girilmişse o değer döner.
  * Durum girilmemişse, kullanıcı işaretleyene kadar `'upcoming'` döner.
* **Bekleyen Sınav Tespiti (`isExamPending`):**
  * Sınavın bitiş zamanı geçmiş (`date` geçmişte veya aynı gün `end <= now`) olmasına rağmen durumu kesinleşmemiş (`status` undefined veya `upcoming`) olan sınavlar inceleme bekleyen (`pending`) kabul edilir.
  * Durumu `attended`, `absent`, `excused` veya `cancelled` olan sınavlar bekleyen sayılmaz.
* **Ders Sınav Özeti (`getCourseExamSummary`):**
  * O derse ait toplam (`total`), girildi (`attended`), girilmedi (`absent`), mazeretli (`excused`), iptal (`cancelled`), yaklaşan (`upcoming`) ve bekleyen (`pending`) sınav sayılarını hesaplar.
  * **Kritik Sınav Uyarısı (`hasMissedExam`):** Derse ait vize veya final sınavlarında (`type === 'midterm' || type === 'final'`) `absent` (girilmedi) durumu varsa `true` döner; öğrencinin telafi/mazeret/bütünleme durumunu takip etmesi için uyarı bayrağı üretir.
* **Tüm Etkinliklerde Yer/Derslik Desteği (`CalEvent.location`):**
  * `CalEvent` arayüzüne opsiyonel `location?: string` alanı eklenmiştir.
* **RFC 5545 iCalendar Dışa Aktarımı:**
  * Sınavlar: `SUMMARY:[SINAV] <DersAdı veya Kodu> - <Başlık>`, başlangıç/bitiş saatleri ve varsa `LOCATION:<Yer>` ve `DESCRIPTION:<Notlar>` alanlarıyla VEVENT olarak üretilir.
  * Etkinlikler: `location` tanımlıysa `LOCATION:<Yer>` (RFC 5545 kaçışlarıyla) VEVENT bileşenine eklenir.

---

## 2. Public API Özeti

### 2.1 Tipler (`src/domain/types.ts`)
* `ISODate`, `TimeOfDay`, `LocalISO`, `Weekday` (0=Pzt .. 6=Paz)
* `SlotKind` (`'lecture' | 'recitation' | 'lab' | 'other'`)
* `AttendanceStatus` (`'attended' | 'absent' | 'excused' | 'cancelled'`)
* `ExamType` (`'midterm' | 'final' | 'quiz' | 'makeup' | 'resit' | 'other'`) ve `EXAM_TYPES`
* `ExamStatus` (`'upcoming' | 'attended' | 'absent' | 'excused' | 'cancelled'`) ve `EXAM_STATUSES`
* `Exam`: Sınav veri modeli (`id`, `courseId`, `title`, `type`, `date`, `start`, `end`, `location?`, `notes?`, `status?`)
* `TaskPriority` (`'low' | 'medium' | 'high' | 'urgent'`)
* `LimitMode` (`'count' | 'percent'`), `KindLimit`, `KindLimits`
* `Course`, `Slot`, `Attendance`, `CalEvent` (`location?` alanı dahil), `Task`, `Category`, `AppData` (`exams?: Exam[]` dahil), `LocalNow`, `Recurrence`
* `isAttendanceTracked(course)`: `Course.trackAttendance !== false` korumalı kontrol fonksiyonu.

### 2.2 Renk Paleti (`src/domain/palette.ts`)
* `COURSE_PALETTE`: 10 ders pigmenti sabiti (`id`, `name`, `hex`).
* `nextCourseColor(existingCount: number): string`: Döngüsel renk ataması.

### 2.3 Tarih Yardımcıları (`src/domain/dates.ts`)
* `isValidDate(s)`, `isValidTime(s)`
* `weekdayOf(date)`: 0=Pzt .. 6=Paz
* `jsDayToWeekday(jsDay)`: JS getDay() (0..6) → Weekday (0..6)
* `weekdayToJsDay(weekday)`: Weekday (0..6) → JS getDay() (0..6)
* `WEEKDAY_NAMES_TR`, `WEEKDAY_SHORT_TR`: Türkçe gün isimleri dizileri
* `startOfWeek(date)`, `endOfWeek(date)`: Haftanın Pazartesi ve Pazar günleri
* `addDays(date, n)`, `diffDays(a, b)`, `compareDates(a, b)`
* `eachDate(from, to)`: Gün aralığı üretimi
* `daysInMonth(year, month)`
* `localNow(d?)`: Testlenebilir yerel an nesnesi
* `formatLocalDate(d)`, `formatLocalTime(d)`, `toLocalIso(d)`
* `splitLocalIso(iso)`, `tryParseLocalIso(iso)`

### 2.4 Oturum Mantığı (`src/domain/sessions.ts`)
* `generateSlotSessions(slot, from, to)`: Slotun geçerlilik aralığında oturum üretimi.
* `generateSessions(slots, from, to)`: Birden çok slot için sıralı oturum listesi.
* `slotHasSessionOn(slot, date)`: Slotun belirli günde oturumu olup olmadığını sınar.
* `sessionKey(slotId, date)`: `${slotId}|${date}` formatında oturum anahtarı.

### 2.5 Devamsızlık Mantığı (`src/domain/attendance.ts`)
* `canMarkSession(session, now, status?)`: Gelecek oturum kontrolü (cancelled serbest, diğerleri kilitli).
* `markAttendance(attendances, slots, input, now, courseOrCourses?)`: Durumu günceller / yeni kayıt ekler. Takipsiz derste `{ ok: false, error: 'not-tracked' }` döner.
* `markAllPastPending(attendances, slots, now, status?, courseIdOrCourses?, courses?)`: Geçmiş bekleyen oturumları topluca işaretler (takipsiz dersleri dışlar).
* `clearAttendance(attendances, slotId, date)`: İşareti temizler (oturum tekrar bekliyora döner).
* `summarizeCourse(course, slots, attendances, now)`: Tek ders devamsızlık özeti (yüzdelik ve tür bazlı limitler dahil; takipsiz derste erken dönüşle sayaçlar 0, `tracked: false`).
* `summarizeAllCourses(courses, slots, attendances, now)`: Tüm dersler için özet listesi.
* `KindBreakdown`: Slot türü bazında detaylı yüzdeler, `pastActiveSessions`, `pastEvaluatedSessions`, limitler ve `limitStatus`.
* `CourseAbsenceSummary` / `CourseAttendanceSummary`: Genel devamsızlık ve yüzdelik özet (`pastActiveSessions`, `pastEvaluatedSessions` ve `tracked: boolean` alanlarını içerir).
* `listCourseSessions(courseId, slots, attendances, now)`: Dersin geçmiş oturumları ve durumları.
* `listPendingSessions(courses, slots, attendances, now, courseId?)`: İşaretlenmemiş geçmiş oturumlar (takipsiz dersleri dışlar).
* `listSessionsOn(date, slots, attendances, now, courses?)`: Gün ekranı için oturum ve durum listesi (`TodaySessionRow[]`, `tracked: boolean` alanı içerir).
* `formatAbsenceSummary(courseNameOrSummary, maybeSummary?)`: Formatlanmış UI metni (takipsiz ders için `${ders}: devamsızlık takibi yok`).
* `findOrphanAttendances(attendances, slots)`: Yetim kayıtları tespit eder.

### 2.6 Etkinlik Mantığı (`src/domain/events.ts`)
* `expandEvent(event, from, to)`: Tekrarlı veya tekrarsız etkinliği aralık içine açar (31. gün yuvarlamalı).
* `expandEvents(events, from, to)`: Çoklu etkinlik listesini açar ve sıralar.

### 2.7 Görev Mantığı (`src/domain/tasks.ts`)
* `PRIORITY_RANK`, `PRIORITY_LEVEL`, `priorityLevel(p)`: 0-tabanlı sıra ve 1-tabanlı seviye.
* `groupTasksBySection(tasks, now, order?, ownerOrCourseId?)`: 6 kümeye bölümleme (`overdue`, `today`, `thisWeek`, `later`, `undated`, `done`), hem `OwnerFilter` hem `courseId` destekli.
* `filterTasks(tasks, filter, now, ownerOrCourseId?)`: Tekil filtreler, sahiplik/ders filtresi destekli.
* `sortTasks(tasks, order)`: Sıralama.
* `queryTasks(tasks, filter, now, order?, ownerOrCourseId?)`: Filtreleme ve sıralama kombinasyonu.
* `completeTask(task, at?)`, `reopenTask(task)`: Görev tamamlama ve geri alma.
* `isOverdue(task, now)`, `isDueToday(task, now)`, `isDueThisWeek(task, now)`: Görev durum testleri.
* `taskDueEntries(tasks, from, to, opts?)`: Takvimde görüntülenecek son tarih girdileri.

### 2.8 Kategori ve Sahiplik Mantığı (`src/domain/categories.ts`)
* `Category`: `{ id: string, name: string, color: string }`.
* `nextCategoryColor(existing)`: Kategori sayısına göre döngüsel pigment seçimi (sayı veya liste parametresi).
* `resolveOwner(item, courses, categories)`: Bir görevin veya etkinliğin sahibini (`kind: 'course' | 'category' | 'none'`), adını ve rengini çözer.
* `OwnerFilter`: `'all' | { courseId: string } | { categoryId: string } | 'none'`.
* `matchesOwnerFilter(item, filter?)`: Sahiplik filtresi eşleme testi.
* `filterByOwner(items, filter?)`, `filterTasksByOwner(tasks, filter?)`, `filterEventsByOwner(events, filter?)`: Ortak filtreleme yardımcıları.
* `removeCategoryRefs(data, categoryId)`: Kategori silindiğinde veri modelindeki referansları temizleyen saf fonksiyon (immutability korumalı).

### 2.9 Sınav Mantığı (`src/domain/exams.ts`)
* `filterExamsByCourse(exams, courseId)`: Belirli derse ait sınavlar.
* `sortExams(exams)`: Sınavları tarih, başlangıç, bitiş ve başlığa göre artan sıralar.
* `getTodayExams(exams, date)`: Seçilen gündeki sınavları sıralı döner.
* `getExamEffectiveStatus(exam, now?)`: Sınavın efektif durumu (girilmişse o, girilmemişse 'upcoming').
* `isExamPending(exam, now)`: Sınav süresi bitmiş ve henüz durumu işaretlenmemiş mi kontrolü.
* `canMarkExam(exam, now, status?)`: İptal her an; diğer durumlar sınav başlangıcı geldikten sonra işaretlenebilir kuralı.
* `getCourseExamSummary(exams, courseId, now?)`: Dersin sınav istatistikleri ve vize/final uyarısı (`hasMissedExam`).
* `EXAM_TYPE_LABELS_TR`, `EXAM_STATUS_LABELS_TR`: Türkçe etiket sabitleri.

### 2.10 iCalendar Dışa Aktarımı (`src/domain/ics.ts`)
* `exportToIcs(data)`: RFC 5545 uyumlu VCALENDAR çıktısı.
* `LOCATION:<yer>`: `CalEvent.location` ve `Exam.location` tanımlıysa VEVENT bileşenine eklenir.
* `CATEGORIES:<ad>`: Kategoriye bağlı etkinlikler için VEVENT etiketleme.
* `RRULE:FREQ=WEEKLY;BYDAY=...`: `weekdays` tanımlı haftalık etkinlikler için gün açılımı (`WEEKDAY_TO_ICS_BYDAY`).
* Sınav VEVENT çıktısı: `SUMMARY:[SINAV] <DersAdı veya Kodu> - <Başlık>`, başlangıç/bitiş saati, `LOCATION` ve `DESCRIPTION` (notlar).

### 2.11 Depolama ve Yedekleme (`src/storage/`)
* `PlannerStorage`: `load()`, `save()`, `clear()` arayüzü.
* `LocalStorageStorage`: Tarayıcı yerel deposu uygulaması (senkron ve asenkron API).
* `MemoryStorage`: Test ve bellek içi kullanım için kopya yalıtımlı depolama.
* `validateAppData(raw, version?)`: Şema, referans bütünlüğü, XOR kuralları ve kısıt doğrulaması (eksik `categories` ve `exams` için `[]` normalizasyonu).
* `migrate(raw, migrations?, target?)`: Şema sürüm yükseltme zinciri.
* `exportToJson(data, exportedAt?)`: `BackupEnvelope` zarfında JSON dışa aktarma (`categories` ve `exams` alanları dahil).
* `importFromJson(text, migrations?, target?)`: Güvenli JSON içe aktarma ve doğrulama (eski yedekleri `categories: []` ve `exams: []` ile sorunsuz karşılama).

---

## 3. Açık Sorular (Open Questions)

1. **UI State & SampleData `categories` ve `exams` Entegrasyonu:**
   * `AppData.categories?: Category[]` ve `AppData.exams?: Exam[]` alanları şu an domain ve storage katmanında eksiksiz desteklenmekte, `validateAppData` ve depolama okumalarında daima `Category[]` ve `Exam[]` olarak normalize edilmektedir.
   * Ancak UI katmanına dokunmama kuralı gereğince `src/state/usePlannerStore.ts` ve `src/state/sampleData.ts` dosyaları düzenlenmemiştir. `AppData.categories` ve `AppData.exams` alanlarının zorunlu kılınabilmesi için UI ajanının store ve sampleData'ya bu state'leri ve CRUD eylemlerini bağlaması gerekmektedir.
2. **Çok Günlü Olaylarda `weekdays` Tekrar Açılımı:**
   * Şartnameye uygun olarak çok günlü (`span > 0`) allDay etkinliklerde `weekdays` göz ardı edilmiş ve tek günlük olaylar için geçerli kılınmıştır. İleride çok günlü blokların haftalık seçilen günlerde blok olarak tekrarlanması istenirse `expandEvent` içine çok günlü blok kaydırma mantığı eklenebilir.
