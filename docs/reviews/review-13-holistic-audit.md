# Denetim Raporu 13: Bütüncül Sistem, UX ve Mantık Denetimi (Holistic Audit)

**Denetlenen Alan:** Tüm Uygulama (Gerçek Hayat & Günlük Kullanım UX'i, Devamsızlık ve Blok Ders Kuralları, Hayat Odaklı Kategoriler & Sahiplik, Takvim ve Görev Entegrasyonu, Teknik Sağlamlık).  
**Tarih:** 2026-11-04  
**Denetçi:** Kıdemli Yazılım ve Ürün Denetçisi  
**Karar:** **Düzeltme Gerekiyor** (3 Kritik / P0-P1, 4 Önemli / P1, 3 İyileştirme / P2)

---

## 1. Yönetici Özeti ve Otomasyon Kanıtları

Kullanıcının *"her şeyi sorgulayarak kontrol eder misin iyi çalışıyor mu mantıklı mı vs"* talebi doğrultusunda uygulama uçtan uca; gerçek bir üniversite öğrencisi ve çalışanın sabah uyanıp gece yatana kadar karşılaşacağı senaryolarla şüpheci bir gözle denetlenmiştir.

### 1.1 Otomasyon ve Araç Doğrulamaları
- **Birim Testler (`npm test -- --run`):** 10 test dosyası, 182 testin tamamı geçti (`0` hata, 737ms).
- **Tip Kontrolü (`npx tsc -b`):** 0 derleme veya tip hatası.
- **Linter (`oxlint`):** 49 dosyada 116 kural ile 0 hata, 0 uyarı.
- **Üretim Derlemesi (`npm run build`):** Sorunsuz tamamlandı (`dist/index.html` 0.60 kB, CSS 17.57 kB, JS 388.68 kB).
- **Tasarım Yönergesi Uyumu ("AI Görünümü" Kuralı):** Mor-mavi gradyanlar, cam/blur efektleri, yapay parıldayan ikonlar veya jenerik kart ızgaraları bulunmamaktadır; editoryal ajanda, serif başlıklar ve mono saat kimliği korunmuştur.

### 1.2 Ana Bulguların Özeti
Uygulamanın veri modeli ve birim testli iş mantığı güçlü olmakla birlikte, ekranların birleşim noktalarında ve günlük kullanım akışlarında **3 kritik mantık hatası** ve **4 önemli UX sürtünmesi** saptanmıştır:
1. **Çok Günlü ve Gece Yarısını Aşan Etkinliklerin Takvimde Kaybolması (Kritik):** Gün, Hafta ve Ay görünümlerinde filtreleme `e.start.startsWith(dayDate)` ile yapıldığı için çok günlü veya gece yarısını aşan etkinlikler başladığı ilk gün dışındaki günlerde takvimden tamamen silinmektedir.
2. **Takvimde Görevlerin Tıklanamaz ve Düzenlenemez Olması (Kritik UX):** Şartname takvimde üç tür öğe (Ders, Etkinlik, Görev) vadetmektedir. Etkinlik ve derslere tıklanıp modal açılırken, takvimdeki görevler salt statik bir `<div>` olarak basılmakta; tıklanamamakta, tamamlanamamakta ve düzenlenememektedir.
3. **Bugün Ekranında Zamanın Donması (`localNow()` Statikliği - Önemli):** Takvim ekranında 60 saniyelik canlı zamanlayıcı varken, Bugün ekranında hiçbir timer yoktur. Sekme açık bırakıldığında saatler ve günler ilerlese de ekran donuk kalmaktadır.
4. **Kategori / Ders Rengi Değiştiğinde Etkinliklerin Eski Renkte Kilitlenmesi (Önemli):** Etkinlik oluşturulurken sahibin rengi `CalEvent.color` alanına sabit hex olarak damgalanmakta, daha sonra kategori rengi değiştiğinde etkinlikler eski renkte kilitli kalmaktadır.
5. **Blok Derslerde (`lessonCount > 1`) "Devamsızlık Limiti (Ders Adedi)" Semantik Yanıltıcılığı (Önemli):** 2 saatlik blok derslerde devamsızlık sayacı 2 saat artarken formda "Ders Adedi" yazması, öğrencinin ders saati yerine blok sayısı sanarak devamsızlıktan kalmasına (NA) yol açabilecek bir yanıltıcılıktır.

---

## 2. Denetim Bulguları Tablosu

| No | Önem | Başlık | Konum | Durum |
|---|---|---|---|---|
| 1 | **Kritik (P0)** | Çok günlü ve gece yarısını aşan etkinliklerin takvim gün/hafta/ay görünümlerinde kaybolması | `CalendarScreen.tsx:853, 996, 1326, 1489, 2115` | Hata |
| 2 | **Kritik (P1)** | Takvim ekranında görevlere tıklanamaması (tamamlama veya detay modalı yok) | `CalendarScreen.tsx:916, 1368, 1814` | Eksik |
| 3 | **Önemli (P1)** | Bugün ekranında canlı saat (`setInterval`) olmaması ve zamanın donması | `TodayScreen.tsx:54` | Eksik |
| 4 | **Önemli (P1)** | Kategori veya ders rengi değiştiğinde etkinliklerin renginin güncellenmemesi | `CalendarScreen.tsx:257-261, 503; domain/categories.ts:53` | Tutarsızlık |
| 5 | **Önemli (P1)** | Haftalık tekrarlı etkinlikte başlangıç günü ile seçilen günler uyumsuzluğunda uyarı olmaması | `CalendarScreen.tsx:455-458; domain/events.ts:98-99` | Edge-Case |
| 6 | **Önemli (P1)** | Blok derslerde (`lessonCount > 1`) "Ders Adedi" etiketinin saat ile çelişmesi | `strings.ts:142, 144, 165; domain/attendance.ts:361` | Semantik Hata |
| 7 | **Önemli (P1)** | Sol navigasyon menüsünde kategorilerin gizlenmesi ("Dersler" yazması) | `strings.ts:16; Navigation.tsx:42` | UX Engeli |
| 8 | **İyileştirme (P2)** | Devamsızlık ekranında geçmiş oturum listesi uzadığında (42+ satır) filtre/sayfalama yokluğu | `AttendanceScreen.tsx:578-660` | UX Sürtünmesi |
| 9 | **İyileştirme (P2)** | `LocalStorage` kayıt hatalarında (`saveSync`) UI bildiriminin olmaması (Silent Failure) | `usePlannerStore.ts:131-135; storage.ts:119` | Dayanıklılık |
| 10 | **İyileştirme (P2)** | Bugün ekranındaki ders ve etkinlik kartlarına tıklanamaması (detay açılamaması) | `TodayScreen.tsx:165-194, 253-294` | UX Sürtünmesi |

---

## 3. Detaylı Bulgu İncelemeleri

### [Bulgu 1 - Kritik / P0] Çok Günlü ve Gece Yarısını Aşan Etkinliklerin Takvimde Kaybolması
- **Önem:** Kritik (P0 - Veri Görünürlüğü Hatası)
- **Konum:** [CalendarScreen.tsx:852-854](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/CalendarScreen.tsx#L852-L854), [CalendarScreen.tsx:995-997](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/CalendarScreen.tsx#L995-L997), [CalendarScreen.tsx:1325-1327](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/CalendarScreen.tsx#L1325-L1327), [CalendarScreen.tsx:1488-1490](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/CalendarScreen.tsx#L1488-L1490), [CalendarScreen.tsx:2115](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/CalendarScreen.tsx#L2115)
- **Neden Sorun:**
  1. `expandEvents(events, rangeStart, rangeEnd)` fonksiyonu, çok günlü (örneğin 4 Kasım - 6 Kasım arası 3 günlük bir konferans veya gezi) bir etkinliği belirtilen aralıkla kesiştiği için doğru bir şekilde döndürmektedir (`EventOccurrence`: `startDate: "2026-11-04"`, `endDate: "2026-11-06"`, `start: "2026-11-04T00:00"`).
  2. Ancak `CalendarScreen.tsx` içindeki gün, hafta ve ay görünümlerinde etkinlikler o güne ait mi diye süzülürken **yalnızca başlangıç tarihine** bakılmaktadır:
     ```ts
     // Gün görünümü allDay:
     const allDayEvents = periodEvents.filter((e) => e.allDay && e.start.startsWith(selectedDate));
     // Hafta görünümü allDay:
     const dayAllDayEvents = periodEvents.filter((e) => e.allDay && e.start.startsWith(dayDate));
     // Ay görünümü:
     const mEvents = periodEvents.filter((e) => e.start.startsWith(dayDate));
     ```
  3. Kullanıcı 5 Kasım gününe (etkinliğin 2. gününe) baktığında `e.start.startsWith("2026-11-05")` kontrolü `FALSE` vermektedir (çünkü `start` "2026-11-04T00:00"dır).
  4. Sonuç olarak çok günlü etkinlikler yalnızca başladıkları 1. günde görünmekte, **2. ve sonraki günlerde Gün, Hafta ve Ay görünümlerinde tamamen yok olmaktadır**. Kullanıcı o günleri boş zannetmektedir.
  5. Benzer şekilde, gece yarısını aşan saatli bir etkinlikte (ör. Salı 23:00 - Çarşamba 02:00) Çarşamba günü saat 00:00 - 02:00 aralığı Çarşamba sütununda hiç çizilmemektedir.
- **Nasıl Doğrulanır:**
  Takvimde 2026-11-04 ile 2026-11-06 tarihleri arasında tüm gün süren bir "Akademik Konferans" etkinliği oluşturun. Takvimde 5 Kasım veya 6 Kasım gün görünümüne gidin; etkinliğin hiç görünmediğini doğrulayın.
- **Önerilen Çözüm:**
  Etkinlik kontrolü başlangıç tarihi yerine tarih aralığı kapsama testi ile yapılmalıdır:
  ```ts
  const isEventOnDate = (ev: EventOccurrence, date: string) => {
    const sDate = ev.start.slice(0, 10);
    const eDate = ev.end.slice(0, 10);
    return date >= sDate && date <= eDate;
  };
  ```
  Hafta ve gün görünümü zaman ızgarasında ise gece yarısını aşan etkinlikler için ertesi güne taşan saat dilimi (`00:00` ile `end` arası) ertesi gün sütununa da eklenmelidir.

---

### [Bulgu 2 - Kritik / P1] Takvim Ekranında Görevlere Tıklanamaması (Salt Statik `div` Olması)
- **Önem:** Kritik (P1 - Kullanıcı Deneyimi & Etkileşim Engeli)
- **Konum:** [CalendarScreen.tsx:913-927](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/CalendarScreen.tsx#L913-L927), [CalendarScreen.tsx:1365-1387](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/CalendarScreen.tsx#L1365-L1387), [CalendarScreen.tsx:1810-1848](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/CalendarScreen.tsx#L1810-L1848)
- **Neden Sorun:**
  1. Şartname §1.1 ve §1.2 açıkça takvimin ve görevlerin entegre olduğunu, son tarihi olan görevlerin takvimde yer alacağını belirtir.
  2. `CalendarScreen.tsx` içinde etkinlikler tıklandığında `openEditEventModal(ev.event)` ile düzenleme modalı açılmaktadır. Ders oturumlarına tıklandığında `openSessionDetail(s)` ile yoklama detay modalı açılmaktadır.
  3. Ancak görevler (`entry.type === 'task'` ve `allDayTasks`/`dayUntimedTasks`):
     ```tsx
     <div key={entry.id} className={`block block--due${isPast ? ' block--past' : ''}`}>
       <Stamp isDue />
       <span className="block__time mono">{td.time}</span>
       <span className="block__title truncate">{td.task.title}</span>
     </div>
     ```
     Sadece statik bir `<div>` olarak render edilmektedir!
  4. Göreve tıklanamaz (`cursor: pointer` yok, `onClick` yok, `toggleTask` yok, detay veya düzenleme modalı yok).
  5. Takvimde çalışan veya öğrenci gününü planlarken teslim etmesi gereken bir ödevi veya görevi gördüğünde, görevi tamamlamak veya notunu görmek için Takvim sekmesinden çıkıp Görevler sekmesine gitmek ve yüzlerce görev arasından o görevi aramak zorunda kalmaktadır.
- **Nasıl Doğrulanır:**
  Son tarihi olan bir görev oluşturun. Takvime gidin. Görevin üzerine tıklamayı deneyin; hiçbir etkileşim olmadığını, imlecin bile işaretçi olmadığını gözlemleyin.
- **Önerilen Çözüm:**
  Görev blokları buton yapılmalı veya bir tamamlama checkbox'ı eklenmelidir:
  - Tıklandığında küçük bir hızlı işlem popover'ı / modalı açılmalı: "Tamamla / Geri Al", "Görevi Düzenle", "Görevlere Git".
  - Ya da doğrudan `toggleTask(td.taskId)` tetiklenebilecek bir checkbox içermelidir.

---

### [Bulgu 3 - Önemli / P1] Bugün Ekranında Canlı Saat (`setInterval`) Olmaması ve Zamanın Donması
- **Önem:** Önemli (P1 - Gün Boyu Açık Sekme UX Hatası)
- **Konum:** [TodayScreen.tsx:54](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/TodayScreen.tsx#L54)
- **Neden Sorun:**
  1. `CalendarScreen.tsx` satır 224-229'da:
     ```ts
     const [now, setNow] = useState(() => localNow());
     useEffect(() => {
       const timer = setInterval(() => setNow(localNow()), 60_000);
       return () => clearInterval(timer);
     }, []);
     ```
     sayesinde anlık saat ve "şimdi çizgisi" her dakika güncellenmektedir.
  2. Ancak bir kullanıcının sabah kalktığında tarayıcısında açıp akşama kadar açık bıraktığı **Bugün (`TodayScreen.tsx`)** ekranında hiçbir timer veya state tabanlı zaman yönetimi yoktur:
     `const now = localNow();`
  3. Kullanıcı sekmeyi açık bıraktığında:
     - 09:00 - 10:30 arasındaki ders bittiğinde saat 10:31 olsa bile ders `upcoming` veya `inProgress` olarak kalmaya devam eder; kullanıcı sayfada başka bir yere tıklayana kadar `pending` (işaretleme bekliyor) durumuna geçmez.
     - Gece 23:59'dan 00:01'e geçildiğinde gün atlamaz; Bugün ekranı dünkü tarihi ve dünün derslerini göstermeye devam eder.
- **Nasıl Doğrulanır:**
  `TodayScreen.tsx` kaynak kodunda `setInterval` veya `useEffect` arayın; bulunmadığını doğrulayın.
- **Önerilen Çözüm:**
  `TodayScreen.tsx` içine de `CalendarScreen`'deki gibi 60 saniyelik bir `setInterval` eklenerek `now` değeri component state'ine bağlanmalıdır.

---

### [Bulgu 4 - Önemli / P1] Kategori veya Ders Rengi Değiştiğinde Etkinliklerin Renginin Güncellenmemesi
- **Önem:** Önemli (P1 - Veri Tutarsızlığı & Sahiplik Hatası)
- **Konum:** [CalendarScreen.tsx:257-261, 365, 503, 519](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/CalendarScreen.tsx#L257-L261), [categories.ts:53, 61](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/domain/categories.ts#L53)
- **Neden Sorun:**
  1. `domain/categories.ts` içindeki `resolveOwner` fonksiyonu, bir etkinliğin sahibi varsa sahibin rengini önceliklendirecek şekilde tasarlanmıştır: `color: course?.color ?? item.color`.
  2. Ancak `CalendarScreen.tsx` içinde etkinlik modalı açıldığında:
     `setEventColor(o.color || COURSE_PALETTE[4].hex);`
     yapılmakta ve kullanıcı kaydettiğinde (`handleSaveEvent` satır 503 & 519):
     `color: eventColor` değeri doğrudan `CalEvent` nesnesine yazılmaktadır.
  3. Dahası `CalendarScreen.tsx` satır 257-261'de:
     ```ts
     const getEventEffectiveColor = (ev: CalEvent): string => {
       if (ev.color) return ev.color;
       const owner = resolveOwner(ev, courses, categories);
       return owner.color || 'var(--ink)';
     };
     ```
     `if (ev.color) return ev.color;` kontrolü yapıldığı için, etkinliğin üzerine yazılmış olan eski hex rengi daima sahibin güncel rengini ezmektedir!
  4. Kullanıcı Kategoriler ekranından "Spor" kategorisinin rengini Yeşilden Mora çevirdiğinde, Spor'a bağlı tüm etkinliklerin rengi Yeşil kalmaya devam etmektedir. Kullanıcı rengin neden değişmediğini anlayamamaktadır.
- **Nasıl Doğrulanır:**
  Bir kategoriye bağlı etkinlik kaydedin. Ardından Kategoriler sekmesinden o kategorinin rengini değiştirin. Takvimde etkinliğin renginin değişmediğini gözlemleyin.
- **Önerilen Çözüm:**
  1. Eğer bir etkinlik bir derse veya kategoriye bağlıysa (`courseId` veya `categoryId` doluysa) ve kullanıcı formda özel bir renk seçmemişse, `ev.color` alanı `undefined` olarak saklanmalıdır (sahiplik rengini dinamik miras alsın).
  2. `getEventEffectiveColor` fonksiyonu önce sahibin rengine bakmalı, sadece sahipsiz etkinliklerde `ev.color`'a düşmelidir:
     ```ts
     const owner = resolveOwner(ev, courses, categories);
     return owner.color || ev.color || 'var(--ink)';
     ```

---

### [Bulgu 5 - Önemli / P1] Haftalık Tekrarlı Etkinlikte Başlangıç Günü ile Seçilen Günlerin Uyumsuzluğu Uyarısı Olmaması
- **Önem:** Önemli (P1 - Beklenmeyen Davranış & Kullanıcı Yanılgısı)
- **Konum:** [CalendarScreen.tsx:455-458](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/CalendarScreen.tsx#L455-L458), [domain/events.ts:98-99](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/domain/events.ts#L98-L99)
- **Neden Sorun:**
  1. `events.ts` haftalık tekrar açılımında ilk gün kuralını uygular: `if (d < s.date) continue;`.
  2. Bir kullanıcı başlangıç tarihi olarak 2026-11-04 Çarşamba gününü seçip, tekrar günlerinden yalnızca "Pazartesi"yi seçtiğinde:
     - İlk hafta Pazartesi günü `2026-11-02 < 2026-11-04` olduğu için atlanır.
     - Çarşamba günü seçilen günler arasında olmadığı için üretilmez.
     - İlk etkinlik ancak bir sonraki Pazartesi (2026-11-09) günü takvimde belirir.
  3. Kullanıcı "Ben etkinliği 4 Kasım Çarşamba gününe kurdum, kaydettim, takvimde neden 4 Kasım'da hiçbir şey çıkmadı?" diye düşünerek sistemin bozulduğunu veya etkinliğin kaydedilmediğini sanır.
- **Nasıl Doğrulanır:**
  Başlangıç tarihini Çarşamba seçip sadece Pazartesi gününü işaretleyerek haftalık bir etkinlik kaydedin. 4 Kasım gününe bakın, etkinliğin oluşmadığını görün.
- **Önerilen Çözüm:**
  Modal formunda:
  - Ya başlangıç gününün haftanın günü (`weekdayOf(eventStartDate)`) otomatik olarak `eventWeekdays` listesine zorunlu eklenmeli (kullanıcı kaldıramamalı),
  - Ya da formda dinamik bir bilgilendirme rozeti gösterilmelidir: *"Başlangıç günü (Çarşamba) tekrar günleri arasında değil; ilk etkinlik 9 Kasım Pazartesi gerçekleşecek."*

---

### [Bulgu 6 - Önemli / P1] Blok Derslerde (`lessonCount > 1`) "Ders Adedi" Etiketinin Saat ile Çelişmesi
- **Önem:** Önemli (P1 - Yönetmelik & Devamsızlık İhlali Riski)
- **Konum:** [strings.ts:142, 144, 165](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/strings.ts#L142-L144), [domain/attendance.ts:361-363, 387](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/domain/attendance.ts#L361-L363)
- **Neden Sorun:**
  1. Üniversite sistemlerinde devamsızlık sayımları **ders saati** bazında yapılır. Planner'ın domain mantığı da buna tam uygundur: bir slotun `lessonCount = 2` (2 saatlik blok) ise, öğrenci gelmediğinde (`absent`), sayaç 2 birim artar (`bump(total, row.status, w)`).
  2. Ancak `CoursesScreen` arayüzünde limit modu `count` seçildiğinde:
     - Etiket: `"Devamsızlık Limiti (Ders Adedi)"`
     - Placeholder: `"Örn. 6 (ders sayısı)"`
     - Ders kartı rozeti: `"Devamsızlık hakkı: 6 ders"`
  3. Öğrenci bunu görünce "Ben bu derse 6 kere (6 gün/hafta) gitmeyebilirim" varsayımında bulunur.
  4. Oysa ders 2 saatlik blok olduğu için öğrenci 3 hafta gitmediğinde 6 ders saatini doldurur ve devamsızlıktan kalır (NA alır)!
  5. Bu semantik çelişki öğrenciyi yanıltıp doğrudan akademik zarara uğratabilecek düzeydedir.
- **Nasıl Doğrulanır:**
  2 saatlik blok bir ders ekleyin (`lessonCount = 2`). Limiti "6 ders" olarak belirleyin. 3 oturuma gelmedi işaretleyin. Sayacın "6 / 6 (Sınırda)" olduğunu ve 4. oturumda "Patladı" durumuna düştüğünü görün.
- **Önerilen Çözüm:**
  Arayüz metinlerinde "Ders Adedi" ifadesi yerine **"Ders Saati"** ifadesi kullanılmalıdır:
  - `absenceLimitLabelCount`: `"Devamsızlık Limiti (Ders Saati)"`
  - `absenceLimitPlaceholderCount`: `"Örn. 6 (ders saati)"`
  - `cardAbsenceLimitCount`: `(count: number) => `Devamsızlık hakkı: ${count} ders saati``
  - Ayrıca slot tanımında `lessonCount > 1` olan derslerin limit kutucuğunun altına ufak bir ipucu eklenmelidir: *"Blok derslerde her oturum ders saati ağırlığı kadar (örn. 2 saat) sayılır."*

---

### [Bulgu 7 - Önemli / P1] Sol Navigasyon Menüsünde Kategorilerin Gizlenmesi ("Dersler" Başlığı)
- **Önem:** Önemli (P1 - Keşfedilebilirlik & Vizyon Tutarsızlığı)
- **Konum:** [strings.ts:16](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/strings.ts#L16), [Navigation.tsx:42](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/components/Navigation.tsx#L42)
- **Neden Sorun:**
  1. Uygulama "Hayat Odaklı Ajanda" vizyonuyla genişletilmiş; `Category` varlığı, kategori renkleri ve sahiplik filtreleri eklenmiştir. Ekranın kendi başlığı `CoursesScreen.tsx` üzerinde **"Dersler ve Kategoriler"** olarak güncellenmiştir.
  2. Ancak sol menüde (`Navigation.tsx`) ve mobil alt navigasyonda sekme etiketi hâlâ tek başına **"Dersler"** yazmaktadır (`STRINGS.nav.courses = 'Dersler'`).
  3. Kişisel işleri, sporu veya projeleri için kategori oluşturmak isteyen bir kullanıcı sol menüye baktığında "Kategoriler" diye bir yer göremez; kategorilerin "Dersler" sekmesinin içinde bir alt sekme olarak yer aldığını tahmin etmek zorundadır.
- **Nasıl Doğrulanır:**
  Sol kenar çubuğuna bakın; "Bugün", "Takvim", "Görevler", "Devamsızlık", "Dersler", "Veri" sekmelerini görün. "Kategoriler" ifadesinin menüde hiç geçmediğini doğrulayın.
- **Önerilen Çözüm:**
  `STRINGS.nav.courses` metni **"Dersler & Alanlar"** veya **"Dersler & Kategoriler"** şeklinde güncellenmelidir.

---

### [Bulgu 8 - İyileştirme / P2] Devamsızlık Ekranında Geçmiş Oturum Listesi Uzadığında (42+ Satır) Filtre/Sayfalama Yokluğu
- **Önem:** İyileştirme (P2 - Uzun Liste UX Sürtünmesi)
- **Konum:** [AttendanceScreen.tsx:578-660](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/AttendanceScreen.tsx#L578-L660)
- **Neden Sorun:**
  Bir dönem 14 hafta sürdüğünde haftada 3 saatlik bir ders için geçmiş oturum listesi 42 satıra ulaşmaktadır. Akordeon açıldığında tüm 42 oturum tek seferde alta doğru uzamakta; filtreleme (ör. "Sadece Gelmedi / Bekleyenler", "Sadece Bu Ay") veya "Daha Fazla Göster" (pagination) bulunmadığından kullanıcı geçmiş bir tarihi ararken uzun listeyi taramak ve kaydırmak zorunda kalmaktadır.
- **Önerilen Çözüm:**
  Geçmiş oturum listesinin üstüne hızlı bir filtre segmenti eklenebilir: `[Tümü | Bekleyenler | Devamsızlıklar]` veya ilk 10 oturum gösterilip altına `Daha Fazla Göster (32 oturum)` butonu konulabilir.

---

### [Bulgu 9 - İyileştirme / P2] `LocalStorage` Kayıt Hatalarında (`saveSync`) UI Bildiriminin Olmaması
- **Önem:** İyileştirme (P2 - Veri Güvenliği & Silent Failure)
- **Konum:** [usePlannerStore.ts:131-135](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/state/usePlannerStore.ts#L131-L135), [storage.ts:119](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/storage/storage.ts#L119)
- **Neden Sorun:**
  `usePlannerStore.ts` içindeki `persist` fonksiyonu `defaultStorage.save(fullData)` çağrısı hata verdiğinde (örneğin localStorage kotası dolduğunda veya gizli sekmede erişim engellendiğinde), hatayı sadece `console.error` ile yakalamakta ve yutmaktadır. Kullanıcı arayüzünde hiçbir hata uyarısı veya banner gösterilmemektedir. Kullanıcı verisinin kaydedildiğini sanırken tarayıcıyı kapattığında veri kaybı yaşamaktadır.
- **Önerilen Çözüm:**
  Store state'ine bir `saveError: string | null` alanı eklenmeli ve bir hata oluştuğunda ekranın üstünde kalıcı kırmızı bir uyarı çubuğu gösterilmelidir: *"Tarayıcı depolama alanı dolu veya erişilemiyor; son değişiklikler kaydedilemedi!"*.

---

### [Bulgu 10 - İyileştirme / P2] Bugün Ekranındaki Ders ve Etkinlik Kartlarına Tıklanamaması
- **Önem:** İyileştirme (P2 - UX Akışkanlığı)
- **Konum:** [TodayScreen.tsx:165-194, 253-294](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/TodayScreen.tsx#L165-L194)
- **Neden Sorun:**
  Bugün ekranında ders oturumları ve etkinlikler statik kutular olarak render edilmektedir. Kullanıcı etkinliğin notunu okumak, düzenlemek veya dersin devamsızlık durumunu incelemek istediğinde karta tıklayamamakta; Takvim veya Devamsızlık sekmesine geçip o dersi/etkinliği baştan aramak zorunda kalmaktadır.
- **Önerilen Çözüm:**
  Etkinlik kartına tıklandığında Takvimdeki gibi etkinlik düzenleme modalı; ders kartına tıklandığında ilgili dersin Devamsızlık ekranındaki detayına yönlendirme veya oturum detay modalı açılmalıdır.

---

## 4. Sistemde İyi Çalışan ve Takdir Edilen Yönler

1. **Kutsal Devamsızlık Sayım Kuralı Kusursuz İşliyor:**
   - Gelmedi (`absent`) sayaca dahil ediliyor.
   - Mazeretli (`excused`) devamsızlığa sayılmıyor, parantez içinde gösteriliyor ve üniversite kuralına uygun olarak değerlendirilen paydadan ve aktif oturum sayısından düşüyor.
   - İptal (`cancelled`) oturumu tamamen devre dışı bırakıyor.
   - Slot türü bazında NA kuralları (ör. %80 Lecture, %80 Lab) ve sınır durumu (`atLimit` "60 iyi, 59 patlatır") matematiksel olarak kusursuz çalışıyor.
2. **Kategori Modeli ve XOR Kuralı Tam Oturmuş:**
   - Görev ve etkinliklerde `courseId XOR categoryId` kuralı hem store hem schema seviyesinde eksiksiz korunuyor.
   - Formlarda tek `<select>` içinde `optgroup` kullanımı kullanıcı hatasını sıfıra indiriyor.
3. **Geriye Dönük Veri Güvenliği ve Bozulma Koruması:**
   - Eski şema veya yedek verilerinde `categories` alanı olmasa dahi `categories: []` ile karşılanıyor, çökme yaşanmıyor.
   - `loadError` varken `persist` çağrısının durdurulması, bozuk verinin üzerine boş veri yazılarak veri kaybı oluşmasını kesin olarak engelliyor.
4. **Tasarım Bütünlüğü ve Editoryal Kimlik:**
   - Yasaklı mor-mavi gradyanlar, cam/blur efektleri veya simetrik AI kartları bulunmuyor. Kağıt hissi, tipografik hiyerarşi ve ledger düzeni korunuyor.

---

## 5. Karar ve Eylem Çağrısı

Uygulamanın omurgası, veri modeli ve matematiksel mantığı son derece sağlamdır. Ancak günlük hayatta gerçek bir kullanıcı deneyimi açısından tespit edilen **Bulgu 1 (Çok günlü etkinliklerin takvimde kaybolması)** ve **Bulgu 2 (Takvimde görevlere tıklanamaması)** kritik birer kullanım engelidir.

Bu iki kritik bulgu ile birlikte Bulgu 3 (Bugün ekranı canlı saati), Bulgu 4 (Kategori renk mirası) ve Bulgu 6 (Blok ders saat semantiği) düzeltildiğinde uygulama eksiksiz bir ürün kalitesine ulaşacaktır.
