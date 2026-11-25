# Kıdemli Denetçi Raporu: Bugün Geçmiş Saatler Gölgelemesi (Review 9)

**Tarih:** 2026-11-04  
**Denetçi:** Kıdemli Denetçi (Eleştirmen)  
**Kapsam:** Frontend ajanının eklediği "Bugünün kırmızı çizgi üstündeki geçmiş saatlerini `--paper-past` ile gölgeleme" (`.cal-today-past-shade`) özelliği.  
**İncelenen Dosyalar:**
- [`src/screens/CalendarScreen.tsx`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/CalendarScreen.tsx)
- [`src/styles/base.css`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/styles/base.css)
- [`src/styles/tokens.css`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/styles/tokens.css)

---

## 1. Yönetici Özeti

Frontend ajanı tarafından eklenen `.cal-today-past-shade` geliştirmesi, ürün şartnamesi ([`docs/SPEC.md`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/docs/SPEC.md)), tasarım dokümantasyonu ([`docs/DESIGN_NOW_AND_PAST.md`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/docs/DESIGN_NOW_AND_PAST.md)), ekip yönergesi ([`docs/TEAM.md`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/docs/TEAM.md)) ve verilen 4 denetim kriterine göre titizlikle incelenmiştir.

- **P0 (Kritik Engelleyici):** 0
- **P1 (Önemli Kusur):** 0
- **P2 (Küçük İyileştirme):** 1 (Yazdırma modunda anlık gölgenin gizlenmesi önerisi)
- **Genel Karar:** **ONAYLANDI (Kritik/Önemli hata yoktur, teslim şartnameye uygundur).**

---

## 2. Kriter Bazlı Denetim ve Kanıtlar

### Kriter 1: Yalnızca Bugün ve Kırmızı Çizgi Üstünde (`topPx`) Çalışma Doğrulaması

1. **Hafta Görünümü (`viewMode === 'week'`):**
   - [`src/screens/CalendarScreen.tsx:1382-1387`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/CalendarScreen.tsx#L1382-L1387):
     ```tsx
     {isToday && todayTopPx !== null && todayTopPx > 0 && (
       <div
         className="cal-today-past-shade"
         style={{ height: `${todayTopPx}px` }}
       />
     )}
     ```
   - Sadece `isToday` (`dayDate === now.date`) olan sütunda render edilmektedir; diğer 6 günün sütunlarına sızmamaktadır.
   - Sütun içinde `top: 0`'dan başlayıp `${todayTopPx}px` yüksekliğe kadar uzanmaktadır.
   - Kırmızı çizgi (`.cal-now-line`) tam olarak `top: ${todayTopPx}px` hizasında yer aldığından gölge milimetrik olarak kırmızı çizginin bittiği yerde son bulmaktadır.
   - Kırmızı çizginin altında kalan günün gelecekteki saatleri ise `.cal-col--today` üzerinden `var(--today-wash)` rengini korumaktadır.

2. **Gün Görünümü (`viewMode === 'day'`):**
   - [`src/screens/CalendarScreen.tsx:754, 766-774`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/CalendarScreen.tsx#L754):
     ```tsx
     {selectedDate === now.date && (() => {
       ...
       {topPx > 0 && (
         <div
           className="cal-today-past-shade"
           style={{
             left: 'var(--hour-label-w)',
             height: `${topPx}px`,
           }}
         />
       )}
     ```
   - Sadece `selectedDate === now.date` durumunda DOM'a girmektedir. Geçmiş bir gün seçildiğinde tüm zemin zaten `cal-col--past` (`var(--paper-past)`), gelecek bir gün seçildiğinde ise `cal-col--future` (`var(--surface)`) olmaktadır.
   - Sol saat cetvelini (`var(--hour-label-w)`) gölgelemeden yalnızca sağ içerik alanını kaplamakta (`left: var(--hour-label-w)`), yüksekliği `topPx` kadar olup kırmızı çizgiyle (`top: ${topPx}px, left: var(--hour-label-w)`) birebir örtüşmektedir.

---

### Kriter 2: Z-Index Katman Hiyerarşisi ve Blok Tıklanabilirliği

1. **Etkileşim Güvencesi (`pointer-events`):**
   - [`src/styles/base.css:312-320`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/styles/base.css#L312-L320):
     ```css
     .cal-today-past-shade {
       position: absolute;
       top: 0;
       left: 0;
       right: 0;
       background-color: var(--paper-past);
       pointer-events: none;
       z-index: 0;
     }
     ```
   - `pointer-events: none` kuralı sayesinde fare tıklamaları ve dokunmalar gölgeye takılmadan doğrudan altındaki/üstündeki bileşenlere geçmektedir.

2. **Bloklara Tıklanabilirlik:**
   - Hafta görünümünde tüm bloklar (`session`, `event`, `taskDue`) `position: absolute` ve `zIndex: 2` ile çizilmektedir ([`CalendarScreen.tsx:1473, 1576, 1644`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/CalendarScreen.tsx#L1473)).
   - Gün görünümünde saat satırının içerik konteyneri ve blokları `zIndex: 2` ile render edilmektedir ([`CalendarScreen.tsx:865, 915, 975, 1004`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/CalendarScreen.tsx#L865)).
   - Bloklar `z-index: 2`, gölge `z-index: 0` katmanında olduğundan bloklar her iki görünümde de gölgenin üstünde yer alır; `onClick` eylemleri kusursuz çalışmaktadır.

3. **Saat ve Yarım Saat Çizgilerinin Netliği:**
   - Hafta görünümünde tam saat çizgileri (`borderTop: var(--bw) solid var(--rule)`) ve yarım saat kesikli çizgileri (`borderTop: var(--bw) dotted var(--rule-faint)`) açıkça `zIndex: 1` almıştır ([`CalendarScreen.tsx:1402, 1416`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/CalendarScreen.tsx#L1402)).
   - Gün görünümünde her saat satırı `borderBottom: var(--bw) solid var(--rule)` ile `zIndex: 1` almıştır ([`CalendarScreen.tsx:835`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/CalendarScreen.tsx#L835)).
   - Çizgiler `z-index: 1`, gölge `z-index: 0` olduğundan hiçbir çizgi gölge arkasında kaybolmamakta, jilet gibi net görünmektedir.
   - Kırmızı lazer çizgisi (`.cal-now-line`) ise `z-index: 8` ile tüm ızgaranın ve blokların üzerinde belirginliğini korumaktadır.

---

### Kriter 3: Kenar Durumlar (00:00 - 08:00 ve 23:59) Sınaması

1. **Dinamik Sınırlandırma (Bounding Mantığı):**
   - [`src/screens/CalendarScreen.tsx:480-490`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/CalendarScreen.tsx#L480-L490) gereğince eğer takvim görünümü bugünü içeriyorsa:
     - `nowH < minHour` (0..7) ise: `minHour = Math.max(0, nowH - 1)`
     - `nowH >= maxHour` (22..23) ise: `maxHour = Math.min(23, nowH + 1)`
2. **Gece Yarısı (00:00 - 00:05):**
   - `nowH = 0` -> `minHour = 0`, `gridStartMinutes = 0`.
   - `curMinutes = 0` -> `topPx = 0`.
   - `topPx > 0` koşulu `false` döner; sıfır yükseklikte anlamsız gölge DOM'a eklenmez.
   - Kırmızı çizgi `top: 0px` hizasında ızgaranın en üst sınırına oturur.
3. **Sabah Erken Saatler (ör. 04:30):**
   - `nowH = 4` -> `minHour = 3`, `gridStartMinutes = 180`.
   - `curMinutes = 270` -> `topPx = ((270 - 180) / 60) * 48 = 72px`.
   - Gölge 72px boyunca uzanır, kırmızı çizgi 72px'te bekler; hiçbir taşma oluşmaz.
4. **Gün Sonu (23:59):**
   - `nowH = 23` -> `maxHour = 23`.
   - `gridEndMinutes = (23 + 1) * 60 = 1440`.
   - `curMinutes = 23 * 60 + 59 = 1439`.
   - `curMinutes <= gridEndMinutes` (1439 <= 1440) koşulu sağlanır; `todayTopPx` değeri `null` olmaz.
   - `topPx = ((1439 - gridStartMinutes) / 60) * 48`. Toplam ızgara yüksekliği `dynamicHours.length * 48` olup, `topPx` son piksellerin hemen 0.8px içinde kalır; sınır dışına taşma veya patlama yaşanmaz.
5. **Veri Bütünlüğü:**
   - `localNow()` formatı sabit `"HH:mm"` olduğu için `parseInt` NaN üretmez; `topPx` her zaman geçerli, pozitif bir sayıdır.

---

### Kriter 4: Test, Tip ve Linter Doğrulaması

İlgili komutlar çalışma dizininde koşturulmuş ve kanıt toplanmıştır:

1. **Birim Testleri (`npm test -- --run`):**
   ```text
    RUN  v5.0.5 C:/Users/90536/Desktop/PROJELERİM/Kendi/planner

    ✓ src/domain/palette.test.ts (2 tests) 15ms
    ✓ src/domain/dates.test.ts (12 tests) 43ms
    ✓ src/domain/sessions.test.ts (14 tests) 60ms
    ✓ src/domain/ics.test.ts (5 tests) 16ms
    ✓ src/domain/events.test.ts (19 tests) 73ms
    ✓ src/domain/tasks.test.ts (21 tests) 70ms
    ✓ src/storage/storage.test.ts (34 tests) 52ms
    ✓ src/domain/attendance.test.ts (47 tests) 126ms

    Test Files  8 passed (8)
         Tests  154 passed (154)
      Duration  725ms
   ```
   *Sonuç:* 154 birim testinin tamamı başarıyla geçmiştir.

2. **Statik Tip Denetimi (`npx tsc -b`):**
   ```text
   Exit code: 0 (Hata yok)
   ```
   *Sonuç:* Strict modda TypeScript derlemesi sıfır hata vermiştir.

3. **Linter Denetimi (`npx oxlint src`):**
   ```text
   Found 0 warnings and 0 errors.
   Finished in 145ms on 44 files with 116 rules using 16 threads.
   ```
   *Sonuç:* 0 hata, 0 uyarı.

---

## 3. Bulgular ve Küçük Öneri (P2)

### [P2] Bulgu 1: Yazdırma Çıktısında (`@media print`) Anlık Gölge ve Kırmızı Çizginin Görünmesi
- **Önem:** Küçük (P2)
- **Nerede:** [`src/styles/base.css:676-794`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/styles/base.css#L676)
- **Neden Sorun:**
  Kullanıcı takvimi kâğıda yazdırırken veya PDF olarak dışa aktarırken anlık günün geçmiş saat gölgesi (`.cal-today-past-shade`) ve kırmızı şimdi çizgisi (`.cal-now-line`) kâğıtta basılmaya devam eder. Fiziksel haftalık program çıktısında bu anlık durum çizgisinin ve gölgesinin yer alması kâğıt ajanda temizliğini hafifçe bozabilir.
- **Nasıl Doğrulanır:**
  `window.print()` önizlemesinde kırmızı çizgi ve bugünün geçmiş saat gölgesi sayfada görünür.
- **Önerilen Çözüm (İsteğe bağlı):**
  `src/styles/base.css` içindeki `@media print` bloğuna şu kural eklenebilir:
  ```css
  .cal-today-past-shade,
  .cal-now-line,
  .cal-now-axis-badge {
    display: none !important;
  }
  ```

---

## 4. Nihai Değerlendirme

Frontend ajanı tarafından eklenen geçmiş saatleri gölgeleme özelliği:
1. Hafta ve gün görünümünde yalnızca bugün için ve kırmızı çizginin tam üstünde çalışmaktadır.
2. Katman hiyerarşisi (`z-index: 0` gölge, `z-index: 1` çizgiler, `z-index: 2` bloklar, `z-index: 8` şimdi çizgisi) ve `pointer-events: none` uygulamasıyla hiçbir tıklama engeli veya görsel örtüşme yaratmamaktadır.
3. 00:00 ve 23:59 kenar durumlarında dinamik bounding sayesinde hesaplama sapmamaktadır.
4. Tüm testler, tipler ve linter kontrolleri eksiksiz yeşildir.
5. Editoryal ajanda kimliğine, anti-AI kurallarına ve kutsal devamsızlık mantığına tam uyumludur.

**Teslim onaylanmıştır.**
