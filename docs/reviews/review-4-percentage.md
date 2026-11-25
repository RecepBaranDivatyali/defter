# Planner — Denetim Raporu #4: Yüzdelik (%) Devamsızlık Limiti ve Tür Bazlı NA Kuralı

**Denetçi:** Kıdemli Denetçi  
**Tarih:** 31 Ekim 2026  
**İncelenen Kapsam:**  
- `src/domain/attendance.ts` (Yüzdelik hesaplama, tür bazlı limitler, `summarizeCourse`, `formatAbsenceSummary`)
- `src/storage/schema.ts` (Yeni alanların şema ve tip doğrulamaları)
- `src/screens/CoursesScreen.tsx` (Ders ekleme/düzenleme formundaki yüzde ve NA limit kontrolleri)
- `src/screens/AttendanceScreen.tsx` (Yüzde sayaçları, Tally entegrasyonu, NA ihlal bildirimleri)
- Otomasyon ve Kalite: `npm test`, `npx oxlint`, `npm run build`

---

## 1. Yönetici Özeti ve Karar

Mimar ve Frontend Geliştirici tarafından geliştirilen "Yüzdelik (%) Devamsızlık Limiti ve Tür Bazlı NA Kuralı (örn. derslerin %50'si, labların %50'si)" özelliği şüpheci ve kapsamlı bir denetime tabi tutulmuştur.

- **Otomasyon Testleri (vitest):** 7 test paketinde **129/129 test** geçti.
- **Linter (oxlint):** 44 kaynak dosyada **0 hata, 0 uyarı**.
- **Derleme (`tsc -b && vite build`):** Başarılı, sıfır tip hatası.

Ancak kod ve çalışma zamanı simülasyonları derinlemesine incelendiğinde, **yeni açılan veya oturumu bulunmayan derslerde öğrenciyi daha ilk günden "devamsızlıktan kalmış / sınırı doldurmuş" gösteren çok ciddi bir KRİTİK mantık hatası** tespit edilmiştir.

### Bulgu İstatistikleri
- 🔴 **Kritik:** 1 adet (Oturumu olmayan veya henüz başlamamış derste `totalActiveSessions === 0` veya `active === 0` iken `absent === 0` eşitliğiyle sahte `atLimit` ve NA ihlali tetiklenmesi)
- 🟡 **Önemli:** 1 adet (`totalActiveSessions === 0` durumunda `formatAbsenceSummary` fonksiyonunun `0 / 0 ders` şeklinde anlamsız metin üretmesi)
- 🔵 **Küçük:** 1 adet (`CoursesScreen.tsx` içinde hardcoded İngilizce `(Lecture)` kalıntısı)

---

## 2. Detaylı Bulgular

### 🔴 [Kritik] P-01: Oturumu Olmayan Derste / Türde `0 === 0` Eşitliği Yüzünden Yanlış "Sınır Doldu" ve Sahte NA İhlali Uyarısı

- **Konum:** [`src/domain/attendance.ts:310-327`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/domain/attendance.ts#L310-L327) ve [`src/domain/attendance.ts:348-360`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/domain/attendance.ts#L348-L360)
- **Neden Sorun:**
  1. **Yeni Açılan / Oturumu Olmayan Ders:**
     Kullanıcı yeni bir ders oluşturup devamsızlık limitini `%50` olarak belirlediğinde, henüz slotlar eklenmediyse `totalActiveSessions = 0` olmaktadır.
     Satır 351:
     `effectiveLimitCount = Math.floor((0 * 50) / 100) = 0` hesaplanır.
     Öğrencinin devamsızlığı ise `total.absent = 0`'dır.
     Satır 357:
     `total.absent === effectiveLimitCount` (`0 === 0`) şartı **DOĞRU (true)** çıkmakta ve `limitStatus = 'atLimit'` atanmaktadır!
     Sonuç olarak: Öğrenci dersi oluşturduğu an, henüz tek bir ders dahi yapılmamışken `AttendanceScreen`'de kırmızı harflerle **"(Devamsızlık sınırı doldu!)"** uyarısı çıkmaktadır!
  2. **Dersin Sahip Olmadığı Bir Slot Türü İçin Sahte NA İhlali:**
     Örneğin "Tarih" dersinde sadece ders (lecture) slotu vardır, lab slotu yoktur (`active = 0`). Ancak kullanıcı dersi kaydederken lab için `%50` NA kuralı tanımlanmışsa (veya şablondan geldiyse):
     `effectiveLimitCount = Math.floor((0 * 50) / 100) = 0` ve `counts.absent = 0` olduğundan:
     `0 === 0` -> `limitStatus = 'atLimit'` olmakta ve `kindLimitBreaches.push('lab')` çalışmaktadır!
     Sonuç olarak `AttendanceScreen`'de kırmızı panoyla:
     **"Kritik devamsızlık eşiği aşıldı / doldu: Laboratuvar (Devamsızlıktan kalma riski!)"** sahte uyarısı verilmektedir!
- **Nasıl Doğrulanır:**
  `scratch/test_empty.ts` içinde `slots = []` ve `absenceLimit: 50, absenceLimitMode: 'percent'` olan bir ders `summarizeCourse`'a verildiğinde:
  ```text
  GENEL LIMIT STATUS: atLimit
  EFFECTIVE LIMIT COUNT: 0
  KIND LIMIT BREACHES: [ 'lab' ]
  LAB LIMIT STATUS: atLimit
  ```
  çıktısı alınmıştır (kanıtlanmıştır).
- **Önerilen Çözüm:**
  - Genel limit hesabında `totalActiveSessions === 0` ve `absenceLimitMode === 'percent'` ise devamsızlık hakkı sayıya dökülemez; `effectiveLimitCount = undefined` ve `limitStatus = 'none'` olmalıdır.
  - Tür bazlı (`byKind`) hesapta o türe ait planlanmış aktif oturum yoksa (`active === 0`), tür için `limitStatus = 'none'` olmalı ve `kindLimitBreaches` dizisine ASLA eklenmemelidir:
  ```ts
  // byKind içinde:
  if (kindLimit !== undefined) {
    if (active === 0) {
      effectiveLimitCount = undefined;
      limitStatus = 'none';
    } else {
      effectiveLimitCount =
        kindLimit.mode === 'percent'
          ? Math.floor((active * kindLimit.limit) / 100)
          : kindLimit.limit;

      if (counts.absent > effectiveLimitCount) {
        limitStatus = 'over';
      } else if (counts.absent === effectiveLimitCount) {
        limitStatus = 'atLimit';
      } else {
        limitStatus = 'ok';
      }

      if (limitStatus === 'atLimit' || limitStatus === 'over') {
        kindLimitBreaches.push(k);
      }
    }
  }

  // Genel limit içinde:
  if (hasLimit) {
    if (absenceLimitMode === 'percent' && totalActiveSessions === 0) {
      effectiveLimitCount = undefined;
      limitStatus = 'none';
    } else {
      effectiveLimitCount =
        absenceLimitMode === 'percent'
          ? Math.floor((totalActiveSessions * limit) / 100)
          : limit;

      limitStatus =
        total.absent > effectiveLimitCount
          ? 'over'
          : total.absent === effectiveLimitCount
            ? 'atLimit'
            : 'ok';
    }
  }
  ```

---

### 🟡 [Önemli] P-02: `formatAbsenceSummary` İçinde Oturum Yokken `0 / 0 ders` Şeklinde Anlamsız Gösterim

- **Konum:** [`src/domain/attendance.ts:495-498`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/domain/attendance.ts#L495-L498)
- **Neden Sorun:**
  `s.absenceLimitMode === 'percent'` durumunda metin formatı şöyledir:
  `%${s.absencePercent} / %${s.limit} devamsızlık · ${s.absent} / ${eff} ders${excused}`.
  Henüz oturumu olmayan bir derste bu metin:
  `Matematik: %0 / %50 devamsızlık · 0 / 0 ders`
  şeklinde anlamsız bir payda (`/ 0 ders`) göstermektedir.
- **Nasıl Doğrulanır:**
  `totalActiveSessions: 0` olan bir derste çıktı incelendiğinde doğrudan görülür.
- **Önerilen Çözüm:**
  `s.effectiveLimitCount === undefined` veya `s.totalActiveSessions === 0` durumunda `· 0 / 0 ders` kısmı gösterilmemeli, `Matematik: %0 / %50 devamsızlık (planlanan ders yok)` veya sadece `%${s.limit} sınır` formatına dönülmelidir.

---

### 🔵 [Küçük] P-03: `CoursesScreen.tsx` İçinde Hardcoded İngilizce Kalıntısı

- **Konum:** [`src/screens/CoursesScreen.tsx:657`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/CoursesScreen.tsx#L657)
- **Neden Sorun:**
  Modal içinde checkbox etiketinde `<span ...>Ders (Lecture)</span>` şeklinde hardcoded İngilizce ifade bulunmaktadır. Oysa projenin dil bütünlüğü kuralları gereği tüm terimler `strings.ts` içindeki sözlükten (`STRINGS.courses.slotKindLecture`) çekilmelidir.
- **Nasıl Doğrulanır:**
  `CoursesScreen.tsx:657` satırında açıkça görülmektedir.
- **Önerilen Çözüm:**
  Doğrudan Türkçe sözlük anahtarı kullanılmalıdır.

---

## 3. Doğrulanan Başarılı Noktalar

1. **Form Giriş Doğrulamaları:**
   `CoursesScreen.tsx:135-163` satırlarında hem genel devamsızlık limiti hem de tür bazlı NA limitleri için `< 0` ve `> 100` sınırları tam olarak denetlenmekte, geçersiz durumlarda kullanıcıya Türkçe hata mesajı verilerek form durdurulmaktadır.
2. **Şema Doğrulaması:**
   `src/storage/schema.ts:136-174` satırlarında `absenceLimitMode`, `absenceLimit` ve `kindLimits` için 0-100 aralığı ve tamsayı kontrolleri eksiksiz şemaya bağlanmıştır.
3. **Tally Bileşeni Uyumu:**
   `AttendanceScreen.tsx:279` satırında `Tally` bileşenine `summary.effectiveLimitCount` aktarılmakta; böylece %50 limit 6 derse karşılık geliyorsa arayüzde doğru şekilde 6 adet hücre çizilmektedir.

---

## 4. Sonuç ve Özet Karar

Yüzdelik limit ve NA kuralı mimari olarak çok doğru kurgulanmış olmakla birlikte, **P-01 numaralı Kritik Bulgu** nedeniyle henüz oturumu olmayan derse sahip tüm kullanıcılar ekranda hatalı olarak "Devamsızlık sınırı doldu" ve "Laboratuvar devamsızlık riski" uyarısıyla karşılaşmaktadır.

P-01 ve P-02 bulgularının düzeltilmesi için dosyanın Frontend / Domain ekibine iletilmesi gerekmektedir.
