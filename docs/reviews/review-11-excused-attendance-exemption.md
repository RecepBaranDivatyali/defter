# Kıdemli Denetçi Raporu: Mazeretli Derslerin Paydadan Düşürülmesi (Review 11)

**Tarih:** 2026-11-04  
**Denetçi:** Kıdemli Denetçi (Eleştirmen)  
**Kapsam:** Domain ve Frontend ajanları tarafından uygulanan "Mazeretli derslerin paydadan düşürülmesi (muafiyet)" ve katılım metni revizyonu.  
**İncelenen Dosyalar:**
- [`src/domain/attendance.ts`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/domain/attendance.ts)
- [`src/screens/AttendanceScreen.tsx`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/AttendanceScreen.tsx)
- [`src/strings.ts`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/strings.ts)
- [`src/domain/attendance.test.ts`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/domain/attendance.test.ts)

---

## 1. Yönetici Özeti

Domain ve Frontend ekiplerinin ortak teslimi; ürün şartnamesi ([`docs/SPEC.md`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/docs/SPEC.md)), kutsal devamsızlık sayım kuralları (SPEC §1.4, `TEAM.md`) ve denetim talimatında belirtilen 4 kontrol maddesine göre incelenmiştir.

- **P0 (Kritik Engelleyici):** 0
- **P1 (Önemli Kusur):** 0
- **P2 (Küçük İyileştirme / Gözlem):** 1
- **Genel Karar:** **ONAYLANDI (Kritik veya önemli hata yoktur; matematiksel hesaplama ve arayüz sunumu şartnameye ve kullanıcı talebine tam uygundur).**

---

## 2. Kriter Bazlı Denetim ve Kanıtlar

### Kriter 1: `pastEvaluatedSessions = Math.max(0, pastActiveSessions - total.excused)` Hesabı ve Paydadan Düşme
- **Kod İncelemesi:** [`src/domain/attendance.ts:392-396, 405-408, 497-498`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/domain/attendance.ts#L392-L396)
  ```ts
  // Geçmiş geçerli (iptal hariç) aktif oturum sayısı (ağırlıklı)
  const pastActiveSessions = total.attended + total.absent + total.excused + total.pending;
  // Katılımın değerlendirildiği oturum sayısı (mazeretli oturumlar düşer)
  const pastEvaluatedSessions = Math.max(0, pastActiveSessions - total.excused);

  const absencePercent = calcAbsencePercent(total.absent, pastEvaluatedSessions);
  const attendancePercent = calcAttendancePercent(total.absent, pastEvaluatedSessions);
  ```
- **Matematiksel Doğrulama:**
  - `pastActiveSessions` formülünde `total.excused` yer alır. Formüle yerine konulduğunda:  
    `pastEvaluatedSessions = (attended + absent + excused + pending) - excused = attended + absent + pending`.
  - Mazeretli dersler (`excused`) paydadan tam olarak düşmektedir.
  - Katılım yüzdesi formülü:  
    `Math.floor(((pastEvaluatedSessions - absent) / pastEvaluatedSessions) * 1000 + 1e-9) / 10`.
  - `(pastEvaluatedSessions - absent) = attended + pending` olduğundan payda yalnızca fiilen katılım beklenen/katılınan dersler kalır.
  - **Örnek Doğrulaması:** 6 katıldı, 2 gelmedi, 2 mazeretli:  
    `pastActiveSessions = 10`, `pastEvaluatedSessions = 10 - 2 = 8`.  
    Katılım: `(8 - 2) / 8 = 6 / 8 = %75.0` (Mazeretli muafiyeti olmasaydı 6 / 10 = %60.0 olacaktı).
  - Tür bazında kırılımda da (`summary.byKind[k]`) `kindPastEvaluated = Math.max(0, kindPastActive - counts.excused)` ile birebir aynı kural işletilmiştir.
  - Dönemlik toplam planlanan ders saatinde de ([`src/domain/attendance.ts:370-373`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/domain/attendance.ts#L370-L373)) `status === 'excused'` olan oturumlar `totalActiveSessions`'tan düşürülmekte; böylece yüzde limitli derslerde (%70 devam zorunlu vb.) `effectiveLimitCount` doğru hesaplanmaktadır.

### Kriter 2: Arayüz Gösterimi `Katılım: %X (Değerlendirilen Y ders · Z mazeretli muaf)`
- **Kod İncelemesi:**  
  - [`src/screens/AttendanceScreen.tsx:497-506`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/AttendanceScreen.tsx#L497-L506)
  - [`src/strings.ts:210-224`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/strings.ts#L210-L224)
  ```ts
  evaluatedAttendanceInfo: (
    attendancePercent: number,
    evaluatedSessions: number,
    excused?: number,
    cancelled?: number,
  ) => {
    const parts: string[] = [`Değerlendirilen ${evaluatedSessions} ders`];
    if (excused && excused > 0) {
      parts.push(`${excused} mazeretli muaf`);
    }
    if (cancelled && cancelled > 0) {
      parts.push(`${cancelled} iptal`);
    }
    return `Katılım: %${attendancePercent} (${parts.join(' · ')})`;
  }
  ```
- **Doğrulama:**
  - Yalnızca mazeretli olduğunda: `Katılım: %75 (Değerlendirilen 8 ders · 2 mazeretli muaf)` formatında ekrana yansıtılmaktadır.
  - `pastEvaluatedSessions === 0` durumunda (ör. tüm dersler mazeretli veya henüz değerlendirilen ders yok): sahte bir `%100` yerine doğrudan `STRINGS.attendance.noEvaluatedSessions` ("Henüz değerlendirilen ders yok") gösterilmektedir.
  - Tür kırılımı dökümünde de ([`src/screens/AttendanceScreen.tsx:327`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/AttendanceScreen.tsx#L327)) `kindBreakdownCount` fonksiyonuna `b.pastEvaluatedSessions` geçilerek `(değerlendirilen X ders)` tutarlılığı korunmuştur.

### Kriter 3: İptal ve Mazeretli Birlikte Olduğunda Hesaplama ve Metin
- **Hesaplama:**
  - İptal edilen oturumlar (`cancelled`) zaten `pastActiveSessions` toplamına hiç dahil edilmez (`attended + absent + excused + pending`).
  - Mazeretli oturumlar (`excused`) `pastEvaluatedSessions` aşamasında düşülür.
  - Örneğin: 5 katıldı, 1 gelmedi, 2 mazeretli, 2 iptal:
    - `totalActiveSessions`: iptal ve mazeret hariç hesaplanır.
    - `pastActiveSessions`: 5 + 1 + 2 = 8.
    - `pastEvaluatedSessions`: 8 - 2 = 6.
    - `total.absent`: 1.
    - Katılım: `(6 - 1) / 6 = 5 / 6 = %83.3`.
- **Metin:**
  - Canlı katılım satırı: `evaluatedAttendanceInfo` hem `excused` hem `cancelled` parametrelerini alarak:  
    `Katılım: %83.3 (Değerlendirilen 6 ders · 2 mazeretli muaf · 2 iptal)` üretir.
  - Kart başlık satırı ([`src/screens/AttendanceScreen.tsx:180-189`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/AttendanceScreen.tsx#L180-L189)):  
    `Matematik: 1 devamsızlık (2 mazeretli, 2 iptal)` şeklinde iki durumu da parantez içinde eksiksiz birleştirir.
  - Kutsal sayım kuralı (`absent` sayılır, `excused` sayılmaz ama parantezde gösterilir, `cancelled` hiçbirine girmez) tamamen korunmuştur.

### Kriter 4: Testler ve Statik Kontroller
1. **Birim Testleri (`npm test -- --run`):**
   - 8 test dosyası, **157 testin tamamı başarılı** (0 hata).
   - `attendance.test.ts` içindeki yeni testler ([satır 642-780](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/domain/attendance.test.ts#L642-L780)):
     - Geçmiş geçerli oturumlar ve mazeretli payda muafiyeti testi: PASSED.
     - 6 katıldı, 2 devamsızlık, 2 mazeretli -> %75.0 testi: PASSED.
     - Yalnızca mazeretli derslerin olduğu senaryoda `pastEvaluatedSessions === 0` ve katılım %100 testi: PASSED.
2. **Tip Kontrolü (`npx tsc -b`):**
   - Sıfır hata ile tamamlandı.
3. **Linter (`npx oxlint src`):**
   - 44 dosya, 116 kural ile tarandı; **0 uyarı, 0 hata**.
4. **Vite Üretim Derlemesi (`npm run build`):**
   - 531ms sürede sıfır hatayla derlendi (`dist/`).

---

## 3. İyi Yapılanlar (Güçlü Yönler)

1. **Matematiksel Tutarlılık:**  
   `pastEvaluatedSessions = Math.max(0, pastActiveSessions - total.excused)` mantığı ve `Math.max(0, ...)` koruması ile negatif oturum sayısı olasılığı sıfırlanmıştır.
2. **Ders Ağırlıkları (Slot Lesson Count) Uyumu:**  
   `bump` fonksiyonu blok derslerin (ör. 2 ders saati) ağırlığını hem `excused` hem `pastActiveSessions` hem de `totalActiveSessions` içine eşit oranda yansıttığı için oranlar ağırlıklı derslerde de bozulmamaktadır.
3. **Kullanıcı Bilgilendirmesi ve Tipografi:**  
   Defter/ajanda estetiğine uygun, parantez içi bilgi mimarisi (`Değerlendirilen Y ders · Z mazeretli muaf · W iptal`) net ve gereksiz görsel gürültüden uzaktır.

---

## 4. Küçük Gözlemler (P2)

### P2-01: `pastAttendanceInfo` Dizesinin Artık Kullanılmaması (Dead Code)
- **Konum:** [`src/strings.ts:225-232`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/strings.ts#L225-L232)
- **Neden Gözlem:** Arayüzde `evaluatedAttendanceInfo`'ya geçildiği için eski `pastAttendanceInfo` dizesi artık hiçbir bileşen tarafından çağrılmamaktadır.
- **Önerilen Çözüm:** Temizlik aşamasında `strings.ts` içindeki bu kullanılmayan dize kaldırılabilir veya geriye dönük uyumluluk için tutulabilir (herhangi bir çalışma zamanı hatasına yol açmaz).

---

## 5. Sonuç

"Mazeretli derslerin paydadan düşürülmesi" özelliği, şartnameye, kutsal sayım kuralına ve verilen kontrol kriterlerine tam olarak uygundur.

- Kritik Hata (P0): 0
- Önemli Hata (P1): 0
- Küçük Gözlem (P2): 1

**Karar: ONAYLANDI.**
