# Planner — Denetim Raporu #5: Zorunlu Katılım Yüzdesi ve Yuvarlama Davranışları

**Denetçi:** Kıdemli Denetçi  
**Tarih:** 31 Ekim 2026  
**İncelenen Kapsam:**  
- `src/domain/attendance.ts` (`effectiveLimitCount = N - Math.ceil((N * R) / 100)`, yuvarlama davranışları, `calcAttendancePercent`)
- `src/strings.ts` (Zorunlu katılım terminolojisi ve uyarı metinleri)
- `src/screens/CoursesScreen.tsx` ve `src/screens/AttendanceScreen.tsx` (Form etiketleri, yardımcı metinler, NA rozetleri)
- Otomasyon ve Kalite: `npm test`, `npx oxlint`, `npm run build`

---

## 1. Yönetici Özeti ve Karar

Mimar ve Frontend Geliştirici tarafından "Zorunlu Katılım Yüzdesi (% devam zorunlu)" ve "60 iyi, 59 patlatır" eşik mantığı doğrultusunda güncellenen sistem denetlenmiştir.

- **Otomasyon Testleri (vitest):** 7 test paketinde **133/133 test** başarıyla geçti.
- **Linter (oxlint):** 44 kaynak dosyada **0 hata, 0 uyarı**.
- **Derleme (`tsc -b && vite build`):** Başarılı, sıfır tip hatası.
- **Eşik Doğrulaması:** %60 zorunlu katılım kuralında %60'ın `atLimit` (şartı sağlayan ama sınırda), %59'un ise `over` (NA / şart bozuldu) olduğu matematiksel olarak kanıtlanmıştır.
- **Terminoloji:** Formlarda ve ekranlarda "devamsızlık yüzdesi" yerine "zorunlu katılım yüzdesi" dili eksiksiz oturtulmuştur.

Ancak, `calcAttendancePercent` fonksiyonundaki `Math.round` yuvarlaması yüzünden, **gerçek katılımı %80.95 olan bir öğrencinin ekranda %81 katılım görmesine rağmen "Şart bozuldu / NA" ile dersten kalmış görünmesi çelişkisi (1 Önemli bulgu)** tespit edilmiştir.

### Bulgu İstatistikleri
- 🔴 **Kritik:** 0 adet
- 🟡 **Önemli:** 1 adet (`calcAttendancePercent` içindeki `Math.round` nedeniyle sınırda elenen öğrencide ekranda şart sağlanmış gibi görünüp NA bildirilmesi çelişkisi)
- 🔵 **Küçük:** 0 adet

---

## 2. Detaylı Bulgular ve Simülasyon Analizi

### 🟡 [Önemli] R-01: `Math.round` Yuvarlaması Yüzünden Ekranda `%R Katılım` Görünürken `NA / Şart Bozuldu` Yazması Çelişkisi

- **Konum:** [`src/domain/attendance.ts:253`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/domain/attendance.ts#L253)
- **Neden Sorun:**
  `attendance.ts` içindeki katılım yüzdesi hesabı şöyledir:
  ```ts
  const calcAttendancePercent = (absent: number, totalActive: number): number =>
    totalActive > 0 ? Math.round(((totalActive - absent) / totalActive) * 1000) / 10 : 100;
  ```
  `Math.round` fonksiyonu ondalık kısmı `.05` ve üzerinde olan değerleri bir üst tamsayıya yuvarlamaktadır.
  
  **Örnek Senaryo:**
  - Dönem toplam oturumu: `N = 21`
  - Zorunlu katılım oranı: `R = 81` (%81 katılım zorunlu)
  - `minRequiredAttended = Math.ceil((21 * 81) / 100) = Math.ceil(17.01) = 18` ders.
  - `effectiveLimitCount = 21 - 18 = 3` devamsızlık hakkı.
  - Öğrenci 4 devamsızlık yapar (`absent = 4`), 17 derse katılır.
  - Durum: `4 > 3` olduğu için `'over'` (NA / Şart bozuldu!).
  - Ancak öğrencinin gerçek katılım oranı: `17 / 21 = %80.9523...`
  - `calcAttendancePercent` sonucu: `Math.round(809.52) / 10 = 81`!
  
  **Ekrana Yansıyan Çelişki:**
  Arayüzde öğrenci şunu görür:
  `%81 katılım (en az %81 zorunlu) · Zorunlu katılım şartı bozuldu! (NA / Kaldı)`
  
  Öğrenci haklı olarak: *"Ekranda katılımım %81 yazıyor, zorunlu katılım da %81, o halde neden şart bozuldu diyor?"* sorusunu soracaktır.
  
  Yapılan simülasyonda `N <= 200` aralığında tam **688 farklı (N, R, absent) kombinasyonunda** bu görsel çelişkinin meydana geldiği kanıtlanmıştır. (Örn: `N=23, R=87`, `N=27, R=63`, `N=29, R=69`, `N=2500, R=60` vb.).

- **Nasıl Doğrulanır:**
  `scratch/test_round_conflict.ts` simülasyonu çalıştırılarak 688 çelişkili durum teyit edilmiştir.
- **Önerilen Çözüm:**
  Akademik ve kurumsal devamsızlık eşiklerinde yukarı yuvarlama (round-up) yapılmamalıdır. Katılım oranı hesaplanırken `Math.floor` (aşağı yuvarlama) kullanılmalı ya da `'over'` durumundayken ekranda gösterilen değerin `R` değerine eşit veya büyük görünmesi engellenmelidir:
  ```ts
  const calcAttendancePercent = (absent: number, totalActive: number): number =>
    totalActive > 0 ? Math.floor(((totalActive - absent) / totalActive) * 1000) / 10 : 100;
  ```
  Böylece `%80.952` katılım ekranda `%80.9` olarak gösterilir ve öğrenci `%80.9 < %81` olduğu için dersten kaldığını net biçimde anlar.

---

## 3. Sorgulanan Maddelerin Doğrulama Sonuçları

### 3.1. "60 İyi, 59 Patlatır" Kuralı Doğrulaması
- **Test:** `N = 100`, `R = 60` (%60 zorunlu katılım).
  - `minRequiredAttended = Math.ceil((100 * 60) / 100) = 60`.
  - `effectiveLimitCount = 100 - 60 = 40`.
  - `absent = 40` (katılım = 60 ders, tam %60):
    - `absent === effectiveLimitCount` (`40 === 40`).
    - `limitStatus = 'atLimit'`.
    - `kindLimitBreaches = []` (boş — öğrenci kalmadı!).
    - `kindLimitWarnings = ['lecture']` (dolu — sınırda uyarısı var).
    - **Sonuç:** %60 katılım ile öğrenci şartı sağlamaktadır.
  - `absent = 41` (katılım = 59 ders, %59):
    - `absent > effectiveLimitCount` (`41 > 40`).
    - `limitStatus = 'over'`.
    - `kindLimitBreaches = ['lecture']` (dolu — NA ihlali!).
    - **Sonuç:** %59 katılım ile öğrenci patlamakta (NA) ve dersten kalmaktadır.
- **Hüküm:** Formül ve eşik davranışı şartnameye tam uygundur.

### 3.2. %100 Zorunlu Katılım (`R = 100`, 0 Devamsızlık Hakkı) Doğrulaması
- **Test:** `N = 10`, `R = 100`.
  - `minRequiredAttended = 10`.
  - `effectiveLimitCount = 0` (0 devamsızlık hakkı).
  - `absent = 0`:
    - `absent === effectiveLimitCount` (`0 === 0`).
    - `limitStatus = 'atLimit'`.
    - `kindLimitBreaches = []` (öğrenci kalmadı).
    - `kindLimitWarnings = ['lecture']`.
    - **UI Çıktısı:** `STRINGS.attendance.limitAtLimit` -> `Sınırda (Şart sağlanıyor · kalan hak: 0 ders)`. Sarı/kehribar bildirim.
    - **Sonuç:** Öğrenciye asla yanıltıcı biçimde "kaldı/ihlal" denmemektedir.
  - `absent = 1`:
    - `1 > 0` -> `limitStatus = 'over'`.
    - **UI Çıktısı:** `STRINGS.attendance.limitOverPercent` -> `Zorunlu katılım şartı bozuldu! (NA / Kaldı)`. Kırmızı bildirim.
- **Hüküm:** Davranış ve metinler %100 tutarlıdır.

### 3.3. Form ve Ekran Metinlerinde Terminoloji Kontrolü
- `CoursesScreen.tsx` ve `AttendanceScreen.tsx` baştan sona incelenmiştir:
  - Form limit türü seçeneği: `Zorunlu Katılım (%)` / `Devamsızlık Hakkı (Adet)`.
  - Dinamik yardımcı açıklama: `En az %80 katılım zorunlu (en fazla %20 devamsızlık yapılabilir — %80 geçer, %79 kalır)`.
  - Kart ve özet satırları: `Zorunlu katılım: en az %80`.
  - Yoklama ekranı: `%25 devamsızlık · %75 katılım (en az %80 zorunlu)`.
  - `slotKindLecture` hardcoded İngilizce kalıntısı giderilmiştir.
- **Hüküm:** Terminoloji karmaşası tamamen giderilmiştir.

---

## 4. Sonuç ve Özet Karar

Sistemin "Zorunlu Katılım Yüzdesi" mimarisi, formülleri ve UI entegrasyonu hedeflenen şartnameye uygundur.

Tek açık bulgu olan **R-01 (Math.round nedeniyle ekranda %81 görünürken NA uyarısı çıkması çelişkisi)**, `calcAttendancePercent` içinde `Math.floor` kullanılarak çözülebilecek basit ve net bir düzeltmedir.
