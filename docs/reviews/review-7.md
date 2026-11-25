# Kıdemli Denetçi Raporu: Hafta Zaman Izgarası, Ders Bloğu Ağırlığı ve Takipsiz Ders Denetimi (Review 7)

**Tarih:** 2026-11-01  
**Denetçi:** Kıdemli Denetçi (Eleştirmen)  
**Kapsam:** 
1. `CalendarScreen.tsx` hafta görünümü zaman ızgarası (`layoutTimedEntries`, çakışma sütunları, `position: absolute` top/height hesabı, saat ekseni, şimdi çizgisi, mobil liste `cal-week-mobile`, print ve kenar durumlar).
2. `Slot.lessonCount` (ders bloğu ağırlığı, varsayılan 1, `attendance.ts` devamsızlık sayımı, pay-payda tutarlılığı, kind limitleri, `schema.ts`, `CoursesScreen` formu).
3. `Course.trackAttendance=false` (takipsiz ders, domain erken dönüş, dışlamalar, store entegrasyonu, ekranlar ve .ics uyumu).
4. Genel kurallar (Pazartesi=0 / `getDay()` yasağı, `strings.ts` i18n disiplini, `text-transform: uppercase` yasağı, AI tasarım klişesi kontrolü).

**Hedef Dosyalar:**
- `src/screens/CalendarScreen.tsx`
- `src/screens/CoursesScreen.tsx`
- `src/screens/AttendanceScreen.tsx`
- `src/screens/TodayScreen.tsx`
- `src/domain/attendance.ts`
- `src/domain/types.ts`
- `src/domain/ics.ts`
- `src/storage/schema.ts`
- `src/state/usePlannerStore.ts`
- `src/state/sampleData.ts`
- `src/strings.ts`

---

## 1. Yönetici Özeti

Müdür tarafından iletilen 3 yeni teslim paketi, şartnameye ([docs/SPEC.md](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/docs/SPEC.md)), tasarım yönergesine ([docs/DESIGN.md](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/docs/DESIGN.md)), mimari kararlara ([src/domain/NOTES.md](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/domain/NOTES.md)) ve kabul kriterlerine göre bağımsız ve derinlemesine denetlenmiştir.

- **P0 (Kritik Hata / Blocker):** 0
- **P1 (Önemli Hata / Major):** 3
- **P2 (Küçük Hata & Gözlem / Minor):** 4
- **Genel Değerlendirme:** **Kritik (P0) engelleyici hata bulunmamaktadır; ONAYLANDI (P1 düzeltmeleriyle sevk edilebilir).**

---

## 2. Otomasyon ve Doğrulama Kanıtları

Tüm test, derleme ve statik analiz adımları terminalde fiilen çalıştırılarak doğrulanmıştır:

### 2.1 Birim Testleri (`npm test -- --run`)
```text
 RUN  v5.0.5 planner

 ✓ src/domain/palette.test.ts (2 tests) 13ms
 ✓ src/domain/ics.test.ts (5 tests) 23ms
 ✓ src/domain/dates.test.ts (12 tests) 41ms
 ✓ src/domain/tasks.test.ts (21 tests) 55ms
 ✓ src/domain/sessions.test.ts (14 tests) 55ms
 ✓ src/domain/events.test.ts (19 tests) 69ms
 ✓ src/storage/storage.test.ts (34 tests) 47ms
 ✓ src/domain/attendance.test.ts (47 tests) 112ms

 Test Files  8 passed (8)
      Tests  154 passed (154)
   Duration  1.07s
```
*Kanıt:* 8 test dosyasındaki 154 birim testinin tamamı başarıyla geçmektedir.

### 2.2 Tip Kontrolü (`npx tsc -b`)
```text
Exit code: 0 (Hata yok)
```
*Kanıt:* TypeScript katı mod derlemesi sıfır hata ile tamamlanmıştır.

### 2.3 Statik Kod Analizi (`npx oxlint src`)
```text
Found 0 warnings and 0 errors.
Finished in 175ms on 44 files with 116 rules using 16 threads.
```
*Kanıt:* 44 kaynak dosyada hiçbir linter uyarısı veya hatası bulunmamaktadır.

---

## 3. Teslim Maddelerinin Ayrıntılı İncelemesi

### 3.1 Hafta Görünümü Zaman Izgarası (`CalendarScreen.tsx`)
- **Algoritma (`layoutTimedEntries`):** Greedy column packing (açgözlü sütun paketleme) algoritması düzgün kurgulanmıştır. Başlangıç dakikasına ve süreye göre sıralama yapılarak çakışan kümeler (`clusters`) tespit edilmekte ve `leftPercent`/`widthPercent` paylaştırılmaktadır.
- **Saat Ekseni ve Çizgiler:** `SLOT_HEIGHT = 48` px (1 saat = 48px) oranıyla tam saatler düz çizgi (`var(--rule)`), yarım saatler noktalı çizgi (`var(--rule-faint)`) olarak yerleştirilmiştir.
- **Mobil Görünüm (`cal-week-mobile`):** 640px altında CSS medya sorgusu ile masaüstü ızgarası gizlenip dikey ajanda görünümüne geçiş başarıyla sağlanmıştır.
- **Print Desteği:** `@media print` altında mobil liste gizlenip masaüstü ızgarası aktif tutulmaktadır.

### 3.2 Ders Bloğu Ağırlığı (`Slot.lessonCount`)
- **Pay-Payda Tutarlılığı:** `summarizeCourse` fonksiyonunda hem dönem toplam aktif oturum sayısı (`totalActiveSessions` ve `kindActiveSessions`) hem de işaretlenen durumlar (`bump`), `slot.lessonCount` ağırlığı ile toplanmaktadır. Dolayısıyla her iki taraf da "ders saati" birimindedir ve matematiksel tutarlılık tamdır.
- **İptal Edilen Oturumlar:** `map.get(sess.key)?.status === 'cancelled'` olduğunda döngü `continue` edilerek iptal edilen oturum paydadan ağırlığıyla (`w`) düşürülmektedir.
- **Yüzdelik ve Sınır Koruması:** `effectiveLimitCount` hesabı ağırlıklı payda üzerinden yapıldığı için, `%60` katılım zorunluluğunda `%60` tam sınırda şartı sağlamakta (`atLimit`), `%59`'a düştüğünde patlamaktadır (`over`).

### 3.3 Takipsiz Ders (`Course.trackAttendance=false`)
- **Domain Katmanı:** `summarizeCourse` takipsiz derste erken dönüş yapmakta, sayaçları 0, limit durumunu `'none'`, `tracked: false` döndürmektedir.
- **Dışlama:** `listPendingSessions` ve `markAllPastPending` fonksiyonları takipsiz dersleri dışlamakta; gereksiz uyarı veya toplu yoklama üretmemektedir.
- **Güvenlik:** `markAttendance` takipsiz ders oturumu için `{ ok: false, error: 'not-tracked' }` dönmektedir. `usePlannerStore` bu fonksiyona `state.courses` parametresini eksiksiz iletmektedir.
- **Arayüz:** `AttendanceScreen`, `TodayScreen` ve `CalendarScreen` takipsiz ders oturumlarında durum seçiciyi gizlemekte veya sade bilgilendirme metni sunmaktadır.
- **ICS ve Veri:** Takvim entegrasyonu (`exportToIcs`) takipsiz derslerin takvimde yer alması gerektiği kuralına uygun olarak slotları dışa aktarmaya devam etmektedir.

---

## 4. Tespit Edilen Bulgular

### [P1] Bulgu 1: Devamsızlık Ekranında Ağırlıklı `summary.pending` Değerinin "Bekleyen Oturum" Sayısı Olarak Gösterilmesi
- **Önem:** Önemli (P1)
- **Nerede:** [`src/screens/AttendanceScreen.tsx:413-417`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/AttendanceScreen.tsx#L413-L417)
- **Neden Sorun:**
  `attendance.ts:375` satırında `bump(total, row.status, w)` çağrısı gereği `summary.pending` değeri oturumun ders ağırlığı (`lessonCount`, örn. 2) kadar artmaktadır.
  Ancak `AttendanceScreen.tsx` satır 415'te bu değer doğrudan oturum linkine parametre olarak verilmiştir:
  ```tsx
  {summary.pending > 0 && (
    <span className="caption t-warn" style={{ fontWeight: 600 }}>
      {STRINGS.attendance.unmarkedSessionsLink(summary.pending)}
    </span>
  )}
  ```
  `STRINGS.attendance.unmarkedSessionsLink(n)` metni ise `"işaretlenmemiş ${n} oturum ▸"` formatındadır.
  Örneğin Matematik dersinde 2 ders saati ağırlığında tek bir blok oturum işaretsiz kaldığında:
  - Sayfa başındaki genel uyarıda: *"Geçmişte işaretlenmemiş toplam 1 oturum var"* yazar (çünkü orada `allPendingSessions.length` kullanılmıştır).
  - Ders kartının sağ üstünde: *"işaretlenmemiş 2 oturum ▸"* yazar.
  - Kart tıklandığında liste açılır ve geçmişte yalnızca **1 adet** oturum satırı görünür!
  Bu durum kullanıcı açısından belirgin bir kavram karmaşası ve çelişki yaratmaktadır.
- **Nasıl Doğrulanır:**
  Matematik dersine `lessonCount: 2` olan tek bir geçmiş slot eklenip durumu boş bırakıldığında `AttendanceScreen` açılır; sayfa başı ile ders kartı arasındaki sayı uyuşmazlığı gözlemlenir.
- **Önerilen Çözüm:**
  Ders kartındaki bildirimde oturum sayısı gösterilmek isteniyorsa `sessions.filter(r => r.status === 'pending').length` verilmeli ya da metin ders saatini belirtecek şekilde güncellenmelidir (örn. `STRINGS.attendance.unmarkedHoursLink(summary.pending)` -> `"işaretlenmemiş ${n} ders saati ▸"`).

---

### [P1] Bulgu 2: `CalendarScreen` Hafta Görünümünde 30 Dakikalık Blokların Üst Üste Binmesi (Overlapping)
- **Önem:** Önemli (P1)
- **Nerede:** [`src/screens/CalendarScreen.tsx:145-146`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/CalendarScreen.tsx#L145-L146) ve [`src/screens/CalendarScreen.tsx:1131`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/CalendarScreen.tsx#L1131)
- **Neden Sorun:**
  `SLOT_HEIGHT = 48` olarak tanımlıdır (1 saat = 48px; dolayısıyla 30 dakika = 24px).
  Fakat `layoutTimedEntries` fonksiyonunda minimum yükseklik 26px olarak sabitlenmiştir:
  ```ts
  const rawHeight = ((item.endMinutes - item.startMinutes) / 60) * slotHeight;
  const height = Math.max(26, rawHeight);
  ```
  Bu durum iki ayrı soruna yol açmaktadır:
  1. **2px Fiziksel Taşma:** 30 dakikalık ardışık iki etkinlikte (örn. 10:00-10:30 ve 10:30-11:00), ilk bloğun `top = 0, height = 26px`, ikinci bloğun `top = 24px` olmaktadır. İkinci blok birincisinin üzerine 2px binmektedir.
  2. **Kısa Oturumlarda Küme Bozulması:** Etkinliklerde (`satır 1142`) `endMinutes: Math.max(st + 30, en)` koruması varken, ders oturumlarında (`satır 1131`) `endMinutes: parseTimeToMinutes(s.end)` doğrudan verilmektedir. Eğer 20 dakikalık bir oturum varsa (örn. 09:00-09:20), `rawHeight` 16px iken blok 26px'e zorlanır (32.5 dakikalık yer kaplar). Saat 09:20'de başlayan bir sonraki ders `startMinutes < clusterEnd` kuralında `560 < 560` false olduğu için ayrı bir kümeye düşer ve üstteki bloğun 10 piksel içine biner.
- **Nasıl Doğrulanır:**
  Aynı gün içinde 10:00-10:30 ve 10:30-11:00 saatlerine iki etkinlik eklenip hafta görünümüne bakıldığında blok kenarlıklarının üst üste bindiği görülür.
- **Önerilen Çözüm:**
  1. `SLOT_HEIGHT = 48` için 30 dakikalık blok yüksekliği 24px olmalıdır (`const height = Math.max(24, rawHeight);`). Kenarlık boşluğu için CSS'te `box-sizing: border-box` ve `margin-bottom: 1px` kullanılabilir.
  2. Ders oturumları için de minimum süre 30 dakikaya tamamlanmalıdır (`endMinutes: Math.max(st + 30, parseTimeToMinutes(s.end))`).

---

### [P1] Bulgu 3: "Şimdi Çizgisi"nin (Now Indicator) Gün Sonu Sınırında Izgaradan Dışarı Taşması
- **Önem:** Önemli (P1)
- **Nerede:** [`src/screens/CalendarScreen.tsx:1211-1215`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/CalendarScreen.tsx#L1211-L1215)
- **Neden Sorun:**
  Koddaki kontrol şu şekildedir:
  ```ts
  if (curH >= minHour && curH <= maxHour + 1) {
    const topPx = ((curH * 60 + curM - minHour * 60) / 60) * SLOT_HEIGHT;
  ```
  Burada `curH <= maxHour + 1` şartı hatalıdır. Izgaranın toplam yüksekliği `gridHeight = (maxHour - minHour + 1) * SLOT_HEIGHT` kadardır (yani en son saat `maxHour:59`'da biter; örneğin `maxHour = 22` ise ızgara 23:00'te biter ve 720px'dir).
  Eğer geçerli saat `23:15` ise:
  `curH = 23 <= 23` true olur ve `topPx = ((23*60 + 15 - 8*60) / 60) * 48 = 732px` hesaplanır.
  `732px > 720px (gridHeight)` olduğu için kırmızı çizgi ızgara kutusunun alt kenarlığının dışına, boşluğa taşar.
- **Nasıl Doğrulanır:**
  Yerel saat 22:30 veya 23:15 iken hafta görünümü açıldığında kırmızı zaman çizgisinin alt sınırı aştığı görülür.
- **Önerilen Çözüm:**
  Doğrulama dakika bazında yapılmalıdır:
  ```ts
  const curMinutes = curH * 60 + curM;
  const gridEndMinutes = (maxHour + 1) * 60;
  if (curMinutes >= minHour * 60 && curMinutes <= gridEndMinutes) {
    const topPx = ((curMinutes - minHour * 60) / 60) * SLOT_HEIGHT;
  ```

---

### [P2] Bulgu 4: Gece Yarısını Aşan veya `00:00` Bitişli Etkinliklerde Negatif Süre Hesabı
- **Önem:** Küçük (P2)
- **Nerede:** [`src/screens/CalendarScreen.tsx:1137-1142`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/CalendarScreen.tsx#L1137-L1142)
- **Neden Sorun:**
  `parseTimeToMinutes('00:00')` 0 döndürür. Bir CalEvent 23:00'te başlayıp ertesi gün 01:00'de bittiğinde (gece yarısını aşan etkinlik), o güne ait `en = parseTimeToMinutes('01:00') = 60` olur.
  `Math.max(st + 30, en)` kodu `st = 1380` olduğundan `1410` (23:30) üretir. Etkinlik 2 saatlik olmasına rağmen 1. günde 30 dk olarak gösterilir; 2. günde ise `start.startsWith(dayDate)` olmadığı için takvimde hiç görünmez.
  *(Not: Slotlar `schema.ts:198` kuralı gereği `start < end` olmak zorunda olduğundan slotlarda 00:00 bitişi girilemez).*
- **Nasıl Doğrulanır:**
  23:00-01:00 saatleri arasına saatli bir etkinlik eklendiğinde hafta görünümünde kontrol edilir.
- **Önerilen Çözüm:**
  Gün aşırı etkinliklerde o gün için bitiş `1440` (24:00) olarak kabul edilmeli, ertesi güne taşan kısım için de devam bloğu render edilmelidir.

---

### [P2] Bulgu 5: UI Metinlerinde `strings.ts` Dışına Çıkılması (Hardcoded Türkçe Dizgiler)
- **Önem:** Küçük (P2)
- **Nerede:** 
  1. [`src/screens/CalendarScreen.tsx:1473`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/CalendarScreen.tsx#L1473): `"Ders veya etkinlik yok"`
  2. [`src/screens/CalendarScreen.tsx:1947`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/CalendarScreen.tsx#L1947): `"Yoklama Durumu"`
  3. [`src/screens/CoursesScreen.tsx:559`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/CoursesScreen.tsx#L559): `"×${slot.lessonCount} ders saati"`
  4. [`src/screens/AttendanceScreen.tsx:419`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/AttendanceScreen.tsx#L419): `"'▲ Kapat' : '▼ Geçmiş'"`
- **Neden Sorun:**
  Şartname kuralı gereği ("Dil: Türkçe arayüz, i18n'e hazır: metinler tek dosyada") tüm UI metinlerinin `src/strings.ts` dosyasından tüketilmesi gerekmektedir. Bileşen içine gömülen metinler ileride yapılacak dil desteğini zorlaştırır.
- **Nasıl Doğrulanır:**
  İlgili satırlar incelendiğinde doğrudan Türkçe string literalleri görülür.
- **Önerilen Çözüm:**
  Bu metinler `STRINGS.calendar` ve `STRINGS.courses` altına taşınmalıdır.

---

### [P2] Bulgu 6: Örnek Veride (`sampleData.ts`) Çoklu Ders Saati (`lessonCount > 1`) Örneğinin Eksikliği
- **Önem:** Küçük (P2)
- **Nerede:** [`src/state/sampleData.ts:69-169`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/state/sampleData.ts#L69-L169)
- **Neden Sorun:**
  `sampleData.ts` içine takipsiz ders için Beden Eğitimi (`PE 101`) başarıyla eklenmiş; ancak `Slot.lessonCount` özelliğini temsil eden hiçbir slot (örneğin 2 saatlik blok lab) tanımlanmamıştır. Kullanıcı "Örnek Veri Yükle" dediğinde bu yeni özelliği arayüzde doğrudan deneyimleyememektedir.
- **Nasıl Doğrulanır:**
  `sampleData.ts` dosyasında `lessonCount` aratıldığında hiç rastlanmaz.
- **Önerilen Çözüm:**
  Fizik veya Matematik laboratuvar slotuna (`slot-phys-fri-lab` veya `slot-math-thu-lab`) `lessonCount: 2` atanmalıdır.

---

### [P2] Bulgu 7: `CoursesScreen` Sayı Girişinde (Lesson Count) UX Sürtünmesi
- **Önem:** Küçük (P2)
- **Nerede:** [`src/screens/CoursesScreen.tsx:1163-1166`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/CoursesScreen.tsx#L1163-L1166)
- **Neden Sorun:**
  ```tsx
  onChange={(e) => {
    const v = parseInt(e.target.value, 10);
    setSlotLessonCount(Number.isFinite(v) && v >= 1 ? v : 1);
  }}
  ```
  Kullanıcı kutudaki "1" değerini silip "2" yazmak istediğinde kutuyu sildiği an `e.target.value` boş kalır, `parseInt` NaN üretir ve state anında tekrar `1`'e döner. Kullanıcı eski rakamı silemeden önce yeni rakamı yazmak zorunda kalır.
- **Nasıl Doğrulanır:**
  Slot ekleme modalında "Kaç ders saati sayılsın" kutusundaki 1 silinmeye çalışıldığında silinmediği görülür.
- **Önerilen Çözüm:**
  Form state'inde string olarak tutulup (`slotLessonCountStr`), blur anında veya kaydederken `Math.max(1, parseInt(val, 10) || 1)` formatına çekilmelidir.

---

## 5. Güçlü Yönler ve Takdir Edilen Uygulamalar

1. **Akademik Kural Tutarlılığı (60 İyi, 59 Patlar):** `Slot.lessonCount` entegrasyonu yapılırken dönem aktif oturum sayısı paydasının da aynı ağırlıkla toplanması ve iptal edilen oturumların ağırlığıyla düşürülmesi kusursuz yapılmıştır.
2. **Takipsiz Derslerin İzolasyonu:** `trackAttendance: false` olan derslerin hem domain fonksiyonlarında (erken dönüş, filtreleme) hem de arayüz bileşenlerinde (segment gizleme, bilgi notu, yoklama uyarısı üretmeme) tam bir disiplinle izole edildiği görülmüştür.
3. **Kalıcı Veri Saygısı:** Takipsiz yapılan derslerin mevcut `attendances` kayıtlarının silinmeyip saklanması, takibin tekrar açılması durumunda verilerin geri dönmesini sağlayan harika bir mimari karardır.
4. **Sert Kurallara Tam Uyum:** `Date.getDay()` köprüler dışında hiçbir yerde kullanılmamış (0=Pazartesi standardı korunmuş), `text-transform: uppercase` yasağına titizlikle uyulmuş ve "AI tasarım klişelerinden" tamamen uzak, yoğun ve defter estetiğine sadık bir arayüz sunulmuştur.

---

## 6. Karar ve Sonuç

- **Kritik (P0) Hata:** 0
- **Önemli (P1) Hata:** 3 (AttendanceScreen pending etiket çelişkisi, 30dk blok 2px çakışması, şimdi çizgisi gün sonu taşması)
- **Küçük (P2) Hata:** 4 (hardcoded stringler, örnek veri eksikliği, UX sürtünmesi)

Proje mimari açıdan son derece sağlamdır. P0 engelleyici hata bulunmadığından teslimat **ONAYLANMIŞTIR**. Tespit edilen 3 adet P1 bulgusunun düzeltilmesi için rapor Müdür'e sunulmuştur.
