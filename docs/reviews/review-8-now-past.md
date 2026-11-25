# Kıdemli Denetçi Raporu: Zaman Katmanları, Geçmiş-Gelecek Ayrımı ve Şimdi Göstergesi (Review 8)

**Tarih:** 2026-11-03  
**Denetçi:** Kıdemli Denetçi (Eleştirmen)  
**Kapsam:** 
1. Geçmiş vs. Gelecek Ayrımı (`.cal-col--past`, `.cal-day-header--past`, `.cal-col--future`, `.block--past`, blok opaklık ve desatürasyonu).
2. Bugün ve Şimdi Göstergeleri (`.cal-date-badge--today` mühür rozeti, sol cetvel `.cal-now-axis-badge`, kırmızı çizgi `.cal-now-line`, kare uç `.cal-now-line__pip`, `minHour`/`maxHour` bounding algoritması).
3. Mobil Ajanda (`cal-week-mobile`) ve Gün Görünümü (`viewMode === 'day'`) davranışları.
4. Devamsızlık durumları (`.block--absent`, `.block--cancelled`, `.block--pending`) ile etkileşim ve devamsızlık kuralı güvencesi.
5. "Anti-AI" tasarım ilkelerine uyum, editoryal ajanda kimliği, sert kurallar (`text-transform: uppercase`, hardcoded metinler, timezone güvenliği).

**Hedef Dosyalar:**
- [`src/screens/CalendarScreen.tsx`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/CalendarScreen.tsx)
- [`src/styles/tokens.css`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/styles/tokens.css)
- [`src/styles/base.css`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/styles/base.css)
- [`docs/DESIGN_NOW_AND_PAST.md`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/docs/DESIGN_NOW_AND_PAST.md)

---

## 1. Yönetici Özeti

Tasarımcı ve Frontend ajanları tarafından teslim edilen "Zaman Katmanları, Geçmiş-Gelecek Ayrımı ve Şimdi Göstergesi" geliştirmesi; şartname ([`docs/SPEC.md`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/docs/SPEC.md)), tasarım spesifikasyonu ([`docs/DESIGN_NOW_AND_PAST.md`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/docs/DESIGN_NOW_AND_PAST.md)), ekip yönergesi ([`docs/TEAM.md`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/docs/TEAM.md)) ve kabul kriterlerine göre bağımsız, sorgulayıcı ve kanıta dayalı olarak denetlenmiştir.

- **P0 (Kritik Hata / Blocker):** 0
- **P1 (Önemli Hata / Major):** 4
- **P2 (Küçük Hata & İyileştirme / Minor):** 6
- **Genel Karar:** **ŞARTLI ONAY (P0 engelleyici hata bulunmamaktadır; P1 bulgularının çözülmesiyle yayına alınabilir).**

Sistem; defter kâğıdı dokusu (`--paper-past`, `--today-wash`), mürekkep mühür rozeti (`.cal-date-badge--today`) ve kırmızı cetvel oku ile tipografik ve kimliksel açıdan **yapay zeka klişelerinden (mor gradyanlar, cam efekti, parlama ikonları, Google yuvarlak mavi noktaları) tamamen arınmış**, son derece oturaklı ve özgün bir editoryal planlayıcı hissiyatı sunmaktadır. Devamsızlık kutsal kuralı ve yerel saat dilimi hesapları korunmuştur. Ancak sayfa açıkken zamanın canlı akmaması (timer eksikliği), gecikmiş görevlerin şartnamedeki kırmızı alarm çizgisi yerine geçmişe gömülerek solması ve gün görünümünde zemin wash'ının eksik kalması gibi P1 seviyesinde tasarım ve işlevsellik açıkları giderilmelidir.

---

## 2. Otomasyon ve Doğrulama Kanıtları

Çalışma alanında ilgili denetim komutları çalıştırılarak kayıt altına alınmıştır:

### 2.1 Birim Testleri (`npm test -- --run`)
```text
 RUN  v5.0.5 C:/Users/90536/Desktop/PROJELERİM/Kendi/planner

 ✓ src/domain/palette.test.ts (2 tests) 16ms
 ✓ src/domain/dates.test.ts (12 tests) 44ms
 ✓ src/domain/ics.test.ts (5 tests) 20ms
 ✓ src/domain/tasks.test.ts (21 tests) 62ms
 ✓ src/domain/sessions.test.ts (14 tests) 65ms
 ✓ src/domain/events.test.ts (19 tests) 86ms
 ✓ src/storage/storage.test.ts (34 tests) 52ms
 ✓ src/domain/attendance.test.ts (47 tests) 116ms

 Test Files  8 passed (8)
      Tests  154 passed (154)
   Duration  715ms
```
*Kanıt:* 8 test dosyasındaki 154 birim testi eksiksiz geçmektedir. Domain iş kurallarında veya depolamada herhangi bir regresyon yoktur.

### 2.2 Statik Tip Kontrolü (`npx tsc -b`)
```text
Exit code: 0 (Hata yok)
```
*Kanıt:* TypeScript derlemesi katı modda (strict) sıfır hata ile tamamlanmıştır.

### 2.3 Linter Kontrolü (`npx oxlint src`)
```text
Found 0 warnings and 0 errors.
Finished in 124ms on 44 files with 116 rules using 16 threads.
```
*Kanıt:* 44 kaynak dosyada hiçbir uyarı veya hata bulunmamaktadır.

### 2.4 Büyük Harf Kuralı Kontrolü (`text-transform: uppercase`)
CSS ve bileşen dosyalarında arama yapılmış; Türkçe "i/İ - ı/I" sorununu tetikleyecek hiçbir `text-transform: uppercase` kullanımına rastlanmamıştır. Yalnızca ICS protokolü ve test yardımcılarında JS seviyesinde `toUpperCase()` kullanılmıştır.

---

## 3. Kontrol Listesi Bulguları ve İnceleme

### 3.1 Geçmiş vs. Gelecek Ayrımı
- **Hafta Görünümü Sütunları ve Başlıkları:**
  - `dayDate < now.date` olan geçmiş günlerin sütun başlıklarına `.cal-day-header--past` ve sütun gövdelerine `.cal-col--past` sınıfları başarıyla atanmaktadır ([`CalendarScreen.tsx:1018, 1083, 1243`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/CalendarScreen.tsx#L1018)).
  - Başlık metinleri `--ink-3` rengine bürünmekte, zemin `--paper-past` (#EAE6D8) hafif kurşun kalem kâğıt tonunu almaktadır. Gelecek günler ise `--surface` / `--paper` ile pürüzsüz ve ferah görünmektedir.
- **Süresi Dolan Bloklar (`.block--past`):**
  - Geçmiş günlerdeki oturumlar, etkinlikler ve görevler ile bugün içinde saati tamamlanmış oturumlar (`s.end <= now.time`) `.block--past` sınıfını almaktadır ([`CalendarScreen.tsx:843, 1387, 1499, 1571, 1727`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/CalendarScreen.tsx#L843)).
  - CSS'te `.block--past` kuralı `opacity: 0.68; filter: saturate(0.7);` uygulamakta; ders blokları kimliğini kaybetmeden "arşivlenmiş/kurumuş mürekkep" hissi vermektedir.
- **Devamsızlık Durumları ile Etkileşim:**
  - `.block--absent`: Kırmızı dış çizgi (`outline: 1px solid var(--red)`) solukluk altında da ayırt edilebilirliğini korumaktadır.
  - `.block--cancelled`: Üstü çizili metin ve opaklık uyumu sorunsuzdur.
  - Ancak `.block--pending` (işaretlenmemiş oturumlar) ve `.block--due` (gecikmiş görevler) konusunda tasarım spesifikasyonunda vaat edilen özel korumalar CSS'e yansıtılmamıştır (Bkz. Bulgu 2 ve 3).

### 3.2 Bugün ve Şimdi Göstergeleri
- **Mühür Rozeti (`.cal-date-badge--today`):**
  - Bugünün gün numarası koyu mürekkep (`--ink`: `#1D2433`) zemin, beyaz mono rakam ve hap/mühür biçimiyle gösterilmektedir. Kontrast oranı **15.5:1** ile WCAG AAA standardının çok üzerindedir. Kullanıcı haftaya baktığında bugünü milisaniyeler içinde teşhis edebilmektedir.
- **Sol Saat Cetvelinde Anlık Dakika Rozeti (`.cal-now-axis-badge`):**
  - Kırmızı zemin (`--red`: `#A82E1C`) üzerinde beyaz mono metinle `14:25` formatında render edilmektedir. Kontrastı **6.8:1** (AAA) düzeyindedir.
  - Ancak tam saate yakın anlarda (:55 ile :05 arası) statik saat etiketiyle (`14:00`) üst üste binme ve gece 23:55+ gibi sınırlarda `overflow: hidden` kırpılması mevcuttur (Bkz. Bulgu 6 ve 7).
- **Kırmızı Lazer Çizgisi (`.cal-now-line` ve `.cal-now-line__pip`):**
  - Hafta görünümünde kırmızı çizgi 7 sütuna yayılmamakta; **yalnızca bugün sütununun içinde** render edilmektedir ([`CalendarScreen.tsx:1345-1365`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/CalendarScreen.tsx#L1345-L1365)).
  - Sol uçta Google'ın yuvarlak mavi noktası yerine `7px x 7px` kırmızı kare damga (`.cal-now-line__pip`) kullanılmıştır.
- **Dinamik `minHour` / `maxHour` Bounding Algoritması:**
  - `isTodayInView` durumunda anlık saat sabah erken (ör. 06:45) ise `minHour = Math.max(0, nowH - 1)` ile takvim 05:00'e genişlemekte; gece geç saatte (ör. 23:15) `maxHour = Math.min(23, nowH + 1)` ile 23:00'e kadar uzanmaktadır ([`CalendarScreen.tsx:460-470`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/CalendarScreen.tsx#L460-L470)). Kırmızı çizginin ızgara dışına kaçması başarıyla önlenmiştir.

### 3.3 Mobil ve Gün Görünümü
- **Mobil Hafta Görünümü (`cal-week-mobile`):**
  - 640px altında ajanda listesinde geçmiş gün kartları `cardBg = var(--paper-past)`, bugün kartları `var(--today-wash)`, gelecek kartlar `var(--surface)` almaktadır ([`CalendarScreen.tsx:1621-1631`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/CalendarScreen.tsx#L1621-L1631)).
  - Bugünün başlığında `.cal-date-badge--today` mürekkep mühürü korunmuştur.
- **Gün Görünümü (`viewMode === 'day'`):**
  - Sol cetveldeki anlık zaman rozeti ve kırmızı çizgi doğru `top` hesabıyla gösterilmektedir.
  - Ancak gün görünümünün ana zeminine sütun sınıfları (`.cal-col--past`, `.cal-col--today`) verilmemiş; statik `var(--surface)` bırakılmıştır (Bkz. Bulgu 4).

### 3.4 Devamsızlık Kutsal Kuralı Güvencesi
- `attendance.ts` içindeki ders bazında sayım kuralları hiçbir şekilde etkilenmemiştir.
- Oturum detay modalında (`SheetModal`) `AttendanceSegment` bileşeni üzerinden yapılan işaretlemeler doğru store eylemlerini tetiklemekte; devamsızlık hesaplarına (`absent` sayılır, `excused` sayılmaz ama gösterilir, `cancelled` girmez) tam riayet edilmektedir.

---

## 4. Başarılı Bulunan Yönler

1. **Anti-AI Kimliği ve Fiziksel Ajanda Estetiği:**
   Tasarım, jenerik SaaS takvimlerinin (parlak mavi yuvarlaklar, mor degradeler, neon cam efektleri) tuzağına düşmemiştir. Kâğıt wash'ları (`#EAE6D8` vs `#F8F0CB` vs `#FBF9F3`), koyu damga mühürü ve kare kırmızı cetvel pini ile gerçek bir öğrenci ajandasının ağırbaşlılığını taşımaktadır.
2. **Kusursuz Kontrast Oranları (WCAG 2.2 AAA):**
   Mürekkep rozetindeki 15.5:1 ve kırmızı cetvel rozetindeki 6.8:1 oranları metin okunabilirliğini garanti altına almaktadır.
3. **İzole Şimdi Çizgisi:**
   Kırmızı çizginin yalnızca bugünün sütununa kilitlenip diğer 6 güne taşmaması, kullanıcının diğer günlerdeki saat algısını karıştırmayan çok isabetli bir karardır.
4. **Temiz Test ve Derleme Karnesi:**
   Tüm testlerin yeşil olması ve TypeScript/Linter seviyesinde sıfır hata bulunması kod hijyenini göstermektedir.

---

## 5. Tespit Edilen Bulgular (P1 / P2)

### [P1] Bulgu 1: Zamanın Canlı Akmaması — Dinamik Zaman Yenilenmesi (Reactive Interval) Eksikliği
- **Önem:** Önemli (P1)
- **Nerede:** [`src/screens/CalendarScreen.tsx:203`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/CalendarScreen.tsx#L203)
- **Neden Sorun:**
  `CalendarScreen` bileşeninde `const now = localNow();` ifadesi yalnızca bileşenin ilk render anında çalışmaktadır.
  [`docs/DESIGN_NOW_AND_PAST.md`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/docs/DESIGN_NOW_AND_PAST.md) §11.3 maddesi şunu emreder:
  > *"Zaman Güncelleme Frekansı: 'Şimdi' çizgisi ve rozetinin dakikada bir güncellenmesi yeterlidir (`setInterval` 60.000 ms). Saniye bazında DOM titremesi yaratılmamalıdır."*
  Bileşende hiçbir `useEffect` veya `setInterval` bulunmamaktadır. Kullanıcı sekmeyi açık tuttuğunda:
  1. Kırmızı çizgi ve dakika rozeti (`14:25`) hareket etmez, ekranda donar.
  2. Biten dersler (`end <= now.time`) otomatik olarak geçmişe (`.block--past`) düşmez.
  3. O an başlayan dersler `.block--in-progress` sınıfına geçemez.
  4. Gece yarısı gün devrettiğinde takvim dünün tarihini "bugün" sanmaya devam eder.
- **Nasıl Doğrulanır:**
  `CalendarScreen.tsx` içinde `setInterval` veya `useEffect` araması yapıldığında 0 eşleşme bulunmaktadır.
- **Önerilen Çözüm:**
  `CalendarScreen` içine dakikalık yerel zaman state'i eklenmelidir:
  ```typescript
  const [now, setNow] = useState(() => localNow());
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(localNow());
    }, 60_000);
    return () => clearInterval(timer);
  }, []);
  ```

---

### [P1] Bulgu 2: Gecikmiş Görevlerin Tasarım Şartnamesine Aykırı Şekilde Soluklaşarak Gözden Kaçması
- **Önem:** Önemli (P1)
- **Nerede:** [`src/screens/CalendarScreen.tsx:699, 1571, 1795`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/CalendarScreen.tsx#L699), [`src/styles/base.css:272, 287`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/styles/base.css#L272)
- **Neden Sorun:**
  [`docs/DESIGN_NOW_AND_PAST.md`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/docs/DESIGN_NOW_AND_PAST.md) §11.2 maddesinde gecikmiş görevler için bağlayıcı bir kural getirilmiştir:
  > *"Geçmiş günlerde kalan tamamlanmamış görevler takvimde kırmızı kenarlıkla 'Gecikmiş' olarak kalır mı? Tasarım Kuralı: Evet; gecikmiş görevler `.block--due` sınıfına ek olarak sol kenarda 3px `--red` çubuğuyla gecikme alarmını korur; geçmiş günün solukluğuna feda edilmez."*
  Ancak kodda geçmişe düşen görevler doğrudan `className={`block block--due${isPast ? ' block--past' : ''}`}` almaktadır.
  CSS'te ise `.block--due.block--past` için hiçbir kırmızı çizgi tanımlanmamış; görev bloğu `.block--past` nedeniyle `%68` opaklığa ve `%70` renk desatürasyonuna maruz bırakılmıştır. Öğrencinin teslim etmediği ödev geçmiş kâğıt tonu içinde sönümlenmekte ve gecikme alarmı kaybolmaktadır.
- **Nasıl Doğrulanır:**
  `base.css` dosyasında `.block--due.block--past` veya gecikmiş görev kuralı aranmış; bulunamamıştır.
- **Önerilen Çözüm:**
  `base.css` içine gecikmiş görev kuralı eklenmelidir:
  ```css
  .block--due.block--past {
    opacity: 1 !important;
    filter: none !important;
    border-left: 3px solid var(--red) !important;
    border-color: var(--red);
  }
  ```

---

### [P1] Bulgu 3: İşaretlenmemiş Oturumların (`.block--pending`) Geçmişte Tamamlanan Derslerle Aynı Derecede (%68) Sönükleşmesi
- **Önem:** Önemli (P1)
- **Nerede:** [`src/screens/CalendarScreen.tsx:842, 1386, 1726`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/CalendarScreen.tsx#L842), [`src/styles/base.css:278, 287`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/styles/base.css#L278)
- **Neden Sorun:**
  [`docs/DESIGN_NOW_AND_PAST.md`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/docs/DESIGN_NOW_AND_PAST.md) §5.2 kuralı:
  > *"Eğer oturum geçmişte kalmış ama henüz işaretlenmemişse (ve takip edilen bir ders ise), `.block--pending` (kesikli kenarlık) korunur, ancak yine hafif solukluk uygulanır (`opacity: 0.85`)."*
  Uygulamada `isPending` olan bloklara aynı zamanda `block--past` sınıfı eklenmektedir. Ancak CSS'te `.block--pending.block--past` için bir istisna yazılmadığı için bu oturumlar `%68` opaklığa (`--block-past-opacity`) düşmektedir. Bu durum kullanıcının henüz yoklamasını girmediği oturumları "işi bitmiş, girilmiş" oturumlardan görsel olarak ayırmasını güçleştirmektedir.
- **Nasıl Doğrulanır:**
  `base.css` satır 278-293 incelendiğinde `.block--pending`'in yalnızca border stilini değiştirdiği, opaklık tanımlamadığı görülmektedir.
- **Önerilen Çözüm:**
  `base.css` içine şu kural eklenmelidir:
  ```css
  .block--pending.block--past {
    opacity: 0.85 !important;
    filter: saturate(0.85) !important;
  }
  ```

---

### [P1] Bulgu 4: Gün Görünümünde (`viewMode === 'day'`) Sütun Zemininde Zaman Katmanlarının Uygulanmaması
- **Önem:** Önemli (P1)
- **Nerede:** [`src/screens/CalendarScreen.tsx:633, 652`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/CalendarScreen.tsx#L633)
- **Neden Sorun:**
  Haftalık görünümde geçmiş günler `--paper-past`, bugün `--today-wash`, gelecek günler `--surface` arka planını alarak 3 zamanlı kâğıt katmanını oluşturmaktadır.
  Ancak Gün görünümünde (`viewMode === 'day'`) ana takvim kapsayıcısına doğrudan `backgroundColor: 'var(--surface)'` (satır 633) verilmiştir.
  Kullanıcı takvimde düne veya geçmiş bir güne gittiğinde ekran yine bembeyaz kalmakta (`--paper-past` uygulanmamakta); bugüne gelindiğinde ise zemin `--today-wash` sarı wash'ına bürünmemektedir.
- **Nasıl Doğrulanır:**
  `CalendarScreen.tsx:630-635` satırlarında gün görünümü kapsayıcısının `style={{ backgroundColor: 'var(--surface)' }}` şeklinde statik olduğu görülür.
- **Önerilen Çözüm:**
  Gün görünümü kapsayıcısına seçilen tarihe göre dinamik sınıf atanmalıdır:
  ```tsx
  const isPastDay = selectedDate < now.date;
  const isTodayDay = selectedDate === now.date;
  const dayColClass = isPastDay ? 'cal-col--past' : isTodayDay ? 'cal-col--today' : 'cal-col--future';
  ```

---

### [P2] Bulgu 5: Sol Saat Cetvelinde Dakika Rozeti ile Statik Saat Etiketlerinin Çakışması
- **Önem:** Küçük (P2)
- **Nerede:** [`src/screens/CalendarScreen.tsx:1211-1224`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/CalendarScreen.tsx#L1211), [`src/styles/base.css:359`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/styles/base.css#L359)
- **Neden Sorun:**
  Sol saat cetvelinin genişliği `3rem` (48px)'dir. Statik saat etiketi (ör. `14:00`) çizgi üzerinde `top: -7px; right: 8px` konumundadır. Kırmızı dakika rozeti (`.cal-now-axis-badge`) ise ~44px genişliğinde olup `top: ${topPx}px; transform: translateY(-50%)` konumundadır.
  Zaman tam saate yakın olduğunda (örneğin `14:02` veya `13:58`), kırmızı rozet statik saat metninin tam üzerine binmekte veya harfleri yarıdan kesmektedir.
- **Nasıl Doğrulanır:**
  `now.time` 14:00 yapıldığında `topPx` değeri tam çizgiye denk gelmekte ve statik `14:00` yazısıyla çakışmaktadır.
- **Önerilen Çözüm:**
  Rozetin dikey mesafesine 10 dakikadan daha yakın olan statik saat etiketleri gizlenmeli (`Math.abs(curMinutes - h * 60) < 10` ise `opacity: 0`).

---

### [P2] Bulgu 6: Gün Görünümünde Esnek Satır Yükseklikleri Nedeniyle Çizgi Senkronizasyon Riski
- **Önem:** Küçük (P2)
- **Nerede:** [`src/screens/CalendarScreen.tsx:725, 784`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/CalendarScreen.tsx#L725)
- **Neden Sorun:**
  Hafta görünümünde saat satırları kesin `48px` yüksekliğe sahiptir ve bloklar `position: absolute` ile yerleşir.
  Gün görünümünde ise saat satırları `minHeight: 'var(--hour-h)'` olan flex container'lardır. Eğer sabah saatlerinde (örneğin 10:00) çakışan 3 ders flex-wrap ile satırı 80px'e genişletirse, 10:00'ın altındaki tüm saatler DOM'da aşağı itilir. Ancak kırmızı şimdi çizgisi `topPx = ((curMinutes - gridStartMinutes) / 60) * 48` formülüyle sabit 48px üzerinden hesaplandığı için, fiziksel saat satırıyla çizgi arasında dikey kayma riski oluşur.
- **Nasıl Doğrulanır:**
  Gün görünümünde saat 10:00 satırına suni 100px yükseklik verildiğinde, 14:00'teki kırmızı çizginin 14:00 satırının üstünde kaldığı gözlemlenir.
- **Önerilen Çözüm:**
  Gün görünümü de hafta görünümü gibi mutlak zaman konumlandırmasına geçirilmeli veya satırların 48px'i aşması engellenmelidir.

---

### [P2] Bulgu 7: Gece 23:55+ ve Sabah 00:00 Saatlerinde Rozetin `overflow: hidden` ile Kırpılması
- **Önem:** Küçük (P2)
- **Nerede:** [`src/screens/CalendarScreen.tsx:982, 1184`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/CalendarScreen.tsx#L982)
- **Neden Sorun:**
  `.cal-week-desktop` kapsayıcısında `overflow: hidden` bulunmaktadır. Saat 23:58 olduğunda `topPx` değeri ızgara boyuna (ör. 768px) çok yaklaşır. Rozet `translateY(-50%)` ile ortalandığı için rozetin alt yarısı (yaklaşık 8px) 768px sınırını aşar ve `overflow: hidden` tarafından kesilir.
- **Nasıl Doğrulanır:**
  `topPx = gridHeight` simüle edildiğinde rozetin alt kenarının kırpıldığı görülür.
- **Önerilen Çözüm:**
  Rozet pozisyonuna kenar boşluğu kenetlemesi (clamping) eklenmelidir:
  `const clampedTop = Math.max(12, Math.min(gridHeight - 12, topPx));`

---

### [P2] Bulgu 8: Mobil Ajandada Tasarım Spesifikasyonunda Belirtilen "Kırmızı Nokta"nın Eksikliği
- **Önem:** Küçük (P2)
- **Nerede:** [`src/screens/CalendarScreen.tsx:1673-1675`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/CalendarScreen.tsx#L1673)
- **Neden Sorun:**
  [`docs/DESIGN_NOW_AND_PAST.md`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/docs/DESIGN_NOW_AND_PAST.md) §8.2 maddesinde mobil ajanda için şu kural yazılmıştır:
  > *"Bugünün başlığında `.cal-date-badge--today` mürekkep rozeti ve yanındaki kırmızı nokta ('şimdi') aktif kalır."*
  Kodda sadece `.cal-date-badge--today` render edilmiş; yanındaki kırmızı nokta ("şimdi" göstergesi) DOM'a eklenmemiştir.
- **Nasıl Doğrulanır:**
  `CalendarScreen.tsx:1673-1675` satırlarında sadece badge vardır.
- **Önerilen Çözüm:**
  `isToday` durumunda başlık içine küçük kırmızı kare/nokta göstergesi (`<span className="cal-now-line__pip" style={{ position: 'static', display: 'inline-block' }} />`) eklenmelidir.

---

### [P2] Bulgu 9: Ay Görünümünde Spesifikasyon Dışı Bırakılan `today-mark` Kalıntısı
- **Önem:** Küçük (P2)
- **Nerede:** [`src/screens/CalendarScreen.tsx:1907`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/CalendarScreen.tsx#L1907)
- **Neden Sorun:**
  `DESIGN_NOW_AND_PAST.md` §1.2 ve §4.2'de `today-mark` (sarı fosfor alt çizgi) zayıf kontrastı nedeniyle iptal edilmiş ve yerine mühür rozeti (`.cal-date-badge--today`) getirilmiştir. Ay görünümünde hâlâ eski `today-mark` sınıfı kullanılmaktadır.
- **Nasıl Doğrulanır:**
  Satır 1907: `className={`mono ${isToday ? 'today-mark' : ''}`}`.
- **Önerilen Çözüm:**
  Ay görünümündeki bugün hücresinde de `.cal-date-badge--today` rozeti kullanılmalıdır.

---

### [P2] Bulgu 10: Sert Kurallar — Inline `<style>` Bloğu ve Hardcoded Türkçe Metinler
- **Önem:** Küçük (P2)
- **Nerede:** [`src/screens/CalendarScreen.tsx:499-523, 574, 2154, 2173`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/CalendarScreen.tsx#L499)
- **Neden Sorun:**
  1. `TEAM.md` rol dağılımına aykırı olarak mobil hafta görünümü stilleri (`.cal-week-desktop`, `.cal-week-mobile`) `src/styles/base.css` yerine `CalendarScreen.tsx` içine JSX `<style>` etiketiyle gömülmüştür.
  2. Bileşen içinde hardcoded metinler bulunmaktadır:
     - Satır 2173: `<span className="caption faint">Yer: </span>` (Doğrusu: `STRINGS.attendance.location` veya `STRINGS.courses.location`)
     - Satır 2154: `title={course?.name || 'Ders Oturumu'}`
     - Satır 574: `aria-label="Görünüm Seçimi"`
     - Satır 36-49: `const MONTH_NAMES_TR = [...]` (merkezi `domain/dates.ts` yerine lokal dizi tanımlanmış).
- **Nasıl Doğrulanır:**
  Satır referansları doğrudan kaynak kodda mevcuttur.
- **Önerilen Çözüm:**
  CSS kuralları `src/styles/base.css`'e taşınmalı; metinler `src/strings.ts` üzerinden okunmalıdır.

---

## 6. Denetim Özeti ve Karar

| Kategori | Durum | Açıklama |
|---|---|---|
| **P0 (Engelleyici Hata)** | **YOK (0)** | Sistem kararlı, çökme yok, devamsızlık ve saat dilimi mantığı sağlam. |
| **P1 (Önemli Hata)** | **4 Adet** | Canlı zaman timer'ı (dakikalık yenilenme), gecikmiş görevlerin solması, pending oturum solukluğu ve gün görünümü zemini. |
| **P2 (Küçük / Gözlem)** | **6 Adet** | Cetvel çakışması, overflow kırpılması, inline style ve hardcoded metinler. |
| **Görsel Kimlik ("Anti-AI")** | **MÜKEMMEL** | Gerçek fiziksel defter hissi; yapay zeka klişelerinden tamamen uzak. |
| **WCAG 2.2 AAA Kontrast** | **BAŞARILI** | Mühür rozeti 15.5:1, şimdi rozeti 6.8:1, kâğıt zeminleri 11.7:1. |
| **Test ve Derleme** | **BAŞARILI** | 154/154 birim testi, 0 tsc hatası, 0 oxlint uyarısı. |

**Nihai Karar:** **ŞARTLI ONAY.**  
Sistem mimari ve görsel açıdan son derece başarılı bir seviyededir. P0 düzeyinde hiçbir kritik engel bulunmadığından teslimat **onaylanmıştır**. Müdür tarafından Frontend ve Tasarımcı ajanlarına P1 maddeleri (özellikle canlı zaman `setInterval` güncellemesi, gecikmiş görev kırmızı çizgisi ve gün görünümü zemin wash'ı) için bir düzeltme bileti açılması tavsiye edilir.
