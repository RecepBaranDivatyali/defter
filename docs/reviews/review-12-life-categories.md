# Denetim Raporu 12: Hayat Odaklı Ajanda (Kategoriler, Sahiplik XOR, Haftalık Program ve ICS)

**Denetlenen Özellik:** Hayat Odaklı Ajanda (`Category`, `Task`/`CalEvent` için `courseId XOR categoryId`, `Recurrence.weekdays`, sahip filtreleri, ICS çıktısı).  
**Tarih:** 2026-11-04  
**Denetçi:** Kıdemli Denetçi (Eleştirmen)  
**Karar:** **Onaylandı** (0 Kritik / P0, 1 Önemli / P1, 4 Küçük / P2)

---

## Yönetici Özeti

'Hayat odaklı ajanda' teslimatı mimari açıdan yüksek kalitede, şartnameye (`docs/SPEC.md`), tasarım yönergesine (`docs/DESIGN.md`) ve kutsal devamsızlık sayım kurallarına sadık kalınarak tamamlanmıştır.

- **Otomasyon Doğrulamaları:**
  - `npm test -- --run`: 9 test dosyası, 178 birim testin tamamı geçti (`0` hata).
  - `npx tsc -b`: Sıfır derleme hatası.
  - `npx oxlint src`: 46 dosyada 116 kural ile sıfır uyarı, sıfır hata.
  - `npm run build`: Sorunsuz üretim derlemesi (`dist/`).
- **Geriye Uyumluluk (Kritik Kabul Kriteri):**
  Eski şemaya sahip (`categories` alanı içermeyen) kullanıcı verileri ve yedek dosyaları `validateAppData`, `LocalStorageStorage.loadSync` ve `importFromJson` aşamalarında otomatik olarak `categories: []` ile karşılanmakta, `loadError` üretmemekte ve hiçbir veri kaybı yaşanmamaktadır (Scratch testleriyle kanıtlandı).
- **Kutsal Devamsızlık Kuralı:**
  Ders oturumlarının devamsızlık takibi, slot kind limitleri (%80 lecture, %80 lab vb.), mazeretli derslerin paydadan düşmesi ve takipsiz ders (`trackAttendance: false`) izolasyonu eksiksiz korunmuştur.
- **Tasarım Bütünlüğü:**
  Yasaklı mor-mavi gradyanlar, cam/blur efektleri, gereksiz ikon yığınları ve simetrik AI klişelerinden uzak durulmuş; editoryal ajanda ve ledger kimliği muhafaza edilmiştir.

Kritik seviyede (P0) engelleyici hata bulunmamakla birlikte, etkinlik modalında `until` form alanının bulunmaması ve düzenlemede `until`'in sessizce silinmesi (P1) ile kurs silindiğinde etkinliklerdeki referansın asimetrik bırakılması (P2) tespit edilmiştir.

---

## Kontrol Listesi Değerlendirmesi

| No | Kontrol Maddesi | Durum | Notlar |
|---|---|---|---|
| 1 | **Geriye Uyumluluk** | **GEÇTİ** | `categories` alanı bulunmayan eski yerel veriler ve JSON yedekleri `categories: []` varsayılarak sorunsuz yükleniyor. |
| 2 | **XOR Kuralı** | **GEÇTİ** | Hem store sanitizasyonunda hem `validateAppData` aşamasında `courseId` ve `categoryId` ikilisi birbirini dışlar. |
| 3 | **Kategori / Ders Silme** | **KISMİ (P2)** | Kategori silinince `removeCategoryRefs` hem task hem event'leri temizler. Ders silinince task'lar temizlenir ancak event'ler temizlenmez. |
| 4 | **Haftalık weekdays** | **KISMİ (P1)** | `expandEvent` sınırları, ilk gün kuralı, until ve interval>1 tam uyumlu. Ancak Calendar modalında `until` inputu yoktur ve düzenlemede silinir. |
| 5 | **Filtreler** | **GEÇTİ** | Takvim sahip filtresi devamsızlık/pending sayaçlarını etkilemez (salt görünüm). TasksScreen 6 bölümle tam tutarlı. |
| 6 | **Ders Avantajları** | **GEÇTİ** | Devamsızlık hesabı, kind limitleri, takipsiz dersler ve ders kartı açık görev sayaçları (yalnızca `!done`) korunmuştur. |
| 7 | **ICS Çıktısı** | **GEÇTİ** | `CATEGORIES` kaçışları (`\,`, `\;`, `\\`), `WEEKDAY_TO_ICS_BYDAY` (0=MO..6=SU), `RRULE:FREQ=WEEKLY;INTERVAL=..;BYDAY=..;UNTIL=..` doğru üretilir. |
| 8 | **Sert Kurallar** | **GEÇTİ** | `Date.getDay()` kullanılmamış (`weekdayOf` kullanılmış), `text-transform: uppercase` yok, AI klişesi yok. |
| 9 | **Test & Build** | **GEÇTİ** | 178 test passed, tsc -b temiz, oxlint temiz, build başarılı. |

---

## Bulgular ve Detaylar

### [P1] CalendarScreen Etkinlik Modalında `until` (Bitiş Tarihi) Form Alanının Olmaması ve Düzenlemede Sessizce Silinmesi
- **Önem:** Önemli (P1)
- **Konum:** [CalendarScreen.tsx:443-458](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/CalendarScreen.tsx#L443-L458) ve [CalendarScreen.tsx:2314-2356](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/CalendarScreen.tsx#L2314-L2356)
- **Neden Sorun:**
  1. `types.ts` ve `SPEC.md` uyarınca tekrarlı etkinliklerde `Recurrence.until?: ISODate` alanı opsiyonel bir son tekrar günüdür. Örneğin `sampleData.ts` içindeki haftalık fitness etkinliği `until: validTo` olarak tanımlıdır.
  2. Ancak `CalendarScreen.tsx` modal formunda (`SheetModal`) `eventRecurrence` seçildiğinde kullanıcıya bir bitiş tarihi (`until`) girebileceği hiçbir giriş alanı sunulmamaktadır.
  3. Daha da kötüsü, kullanıcı `until` içeren mevcut bir etkinliği (örneğin fitness antrenmanını) açıp hiçbir şeye dokunmadan "Kaydet" dediğinde, `handleSaveEvent` (satır 443-458) `recurrenceObj` oluştururken `until` alanını dahil etmediği için eski `until` değeri sessizce silinmekte ve etkinlik sonsuz tekrara dönüşmektedir (veri kaybı).
- **Nasıl Doğrulanır:**
  Örnek veriyi yükleyin (`Fitness / Spor Salonu` etkinliğinde `until: validTo` vardır). Takvimde etkinliği tıklayıp düzenleme modalını açın ve "Kaydet"e basın. Etkinliğin `recurrence.until` alanının `undefined` olduğunu gözlemleyin.
- **Önerilen Çözüm:**
  `CalendarScreen.tsx` içine `eventUntil` state'i eklenmeli; `eventRecurrence !== 'none'` iken görünecek opsiyonel bir `input[type="date"]` sunulmalı; `openEditEventModal` içinde `ev.recurrence?.until` form state'ine yüklenmeli ve `handleSaveEvent` içinde `recurrenceObj` nesnesine `until: eventUntil || undefined` aktarılmalıdır.

---

### [P2] `deleteCourse` İşleminde Etkinliklerdeki (`events`) `courseId` Referansının Temizlenmemesi (Asimetri)
- **Önem:** Küçük (P2)
- **Konum:** [usePlannerStore.ts:252-270](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/state/usePlannerStore.ts#L252-L270)
- **Neden Sorun:**
  `deleteCategory` çağrıldığında `removeCategoryRefs` saf fonksiyonu hem `tasks` hem de `events` dizisindeki `categoryId` referanslarını temizler.
  Ancak `deleteCourse` çağrıldığında `tasks` içindeki `courseId` temizlenirken (satır 262-267), `events` içindeki `courseId` referansları temizlenmemektedir. Silinen derse bağlı etkinlikler `courseId: "silinmis-id"` şeklinde yetim kalır. Her ne kadar `resolveOwner` güvenli şekilde bunu tolere etse de, etkinlik düzenleme modalı açıldığında select listesinde silinen ders bulunamayacağından kullanıcı arayüzü tutarsızlaşmaktadır.
- **Nasıl Doğrulanır:**
  Bir derse bağlı etkinlik oluşturup ardından dersi silin. `usePlannerStore.getState().events` içinde etkinliğin `courseId`'sinin hâlâ silinen ders id'si olduğunu görün.
- **Önerilen Çözüm:**
  `deleteCourse` fonksiyonunda `events` de temizlenmelidir:
  ```ts
  const events = state.events.map((e) => {
    if (e.courseId !== id) return e;
    const { courseId: _drop, ...rest } = e;
    void _drop;
    return rest;
  });
  set({ courses, slots: remainingSlots, attendances, tasks, events });
  persist({ courses, slots: remainingSlots, attendances, tasks, events });
  ```

---

### [P2] ICS Dışa Aktarımında Yetim Referanslı Etkinliklerde `CATEGORIES` Çıktısının Tutarsızlığı
- **Önem:** Küçük (P2)
- **Konum:** [ics.ts:186-189](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/domain/ics.ts#L186-L189)
- **Neden Sorun:**
  `buildTaskVEvents` (satır 236) görevlerde yetim kategori varsa (`categoryMap.get(task.categoryId)` undefined ise) `CATEGORIES` satırı üretmez. Ancak `buildEventVEvents` (satır 186-189) kategori bulunamadığında `catName = ev.categoryId` fallback'i yaparak `.ics` dosyasına `CATEGORIES:cat-12345` şeklinde anlamsız ham id yazar.
- **Nasıl Doğrulanır:**
  Yetim kategoriye sahip bir etkinlikle `exportToIcs` çalıştırıldığında `CATEGORIES:<ham-id>` basıldığını gözlemleyin.
- **Önerilen Çözüm:**
  Task mantığıyla eşitlenerek `if (cat) lines.push(...)` şeklinde kontrol edilmelidir.

---

### [P2] Gece Yarısını Aşan Saatli Haftalık Etkinliklerde `weekdays` Açılımının Devre Dışı Kalması
- **Önem:** Küçük (P2 - Edge Case)
- **Konum:** [events.ts:80](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/domain/events.ts#L80)
- **Neden Sorun:**
  `expandEvent` satır 80'de:
  `else if (rec.freq === 'weekly' && rec.weekdays && rec.weekdays.length > 0 && span === 0)`
  `span === 0` şartı çok günlü allDay etkinlikleri ayıklamak amacıyla konmuştur. Ancak saatli bir etkinlik gece yarısını aşıyorsa (örn. 23:30 - ertesi gün 01:00) `diffDays(endDate0, s.date) === 1` (`span = 1`) olur. Bu durumda tek günlük allDay olmamasına rağmen `span === 0` sağlanmadığı için `weekdays` açılımı atlanır ve standart haftalık tek gün bloğuna düşer.
- **Nasıl Doğrulanır:**
  Başlangıcı 23:30, bitişi ertesi gün 01:00 olan ve `weekdays: [0, 4]` seçilen bir etkinlikte Pazartesi gününün üretilmediğini gözlemleyin.
- **Önerilen Çözüm:**
  Koşul `!allDay || span === 0` şeklinde netleştirilebilir.

---

### [P2] Yeni Ekranlarda Strings.ts Dışında Kalan Hardcoded Türkçe Metin Kalıntıları
- **Önem:** Küçük (P2)
- **Konum:**
  - `CoursesScreen.tsx:1038-1039, 1109-1110, 1179-1180` (`"% (Zorunlu Katılım)"`, `"Adet (Devamsızlık)"`)
  - `TasksScreen.tsx:258` (`"Önem derecesi ve son tarihe göre düzenlenen ajanda"`)
  - `DataScreen.tsx:200, 211, 219, 223, 227, 231, 329, 382` (`"Mevcut Durum"`, `"Ders"`, `"Oturum Şablonu"`, `"Dosya Seç ve Yükle"`, vb.)
- **Neden Sorun:**
  i18n hazırlığı gereği tüm UI metinlerinin `src/strings.ts` üzerinden okunması gerekmektedir.
- **Önerilen Çözüm:**
  Kalan statik metinler `strings.ts` içerisine taşınmalıdır.

---

## İyi Olan Yönler

1. **Örnek Veri ve Palet Uyumu:** `sampleData.ts` içine eklenen İş, Spor, Kişisel kategorileri ve fitness etkinliği (`weekdays: [0, 2, 4]`) uygulamanın ilk açılışta zengin ve canlı hissettirmesini sağlamaktadır.
2. **Kategori Pigmentleri:** `nextCategoryColor` saf fonksiyonu, `palette.ts` ile döngüsel pigment seçimini kusursuz entegre etmiştir.
3. **Güçlü Form Güvenliği:** Hem `CoursesScreen` hem `TasksScreen` hem de `CalendarScreen` üzerinde `courseId XOR categoryId` seçimi tek bir `<select>` menüsü altında `optgroup` ayrımlarıyla birleştirilmiş, kullanıcı arayüzünde iki sahip seçme ihtimali fiziksel olarak ortadan kaldırılmıştır.
4. **Geriye Dönük Veri Sağlamlığı:** `LocalStorageStorage.loadSync` ve `importFromJson` aşamalarında `categories: []` normalizasyonu hiçbir eski kullanıcının verisinin bozulmamasını veya yükleme hatasına düşmemesini garanti altına almıştır.

---

## Karar ve Sonraki Adım

Uygulamanın ana veri akışını, geriye uyumluluğunu veya devamsızlık sayımını bozan hiçbir P0 hata bulunmamaktadır. Teslimat **ONAYLANMIŞTIR**. Tespit edilen P1 (`until` inputu ve veri kaybı önleme) ve P2 bulguları bir sonraki iyileştirme turunda ele alınabilir.
