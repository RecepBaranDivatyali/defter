# Kıdemli Denetçi Raporu: Devamsızlık Sadeleştirme & Geçmiş Katılım (Review 10)

**Tarih:** 2026-11-04  
**Denetçi:** Kıdemli Denetçi (Eleştirmen)  
**Kapsam:** Domain ve Frontend ajanları tarafından tamamlanan devamsızlık sadeleştirmesi ve geçmiş katılım oranı hesaplamaları.  
**İncelenen Dosyalar:**
- [`src/domain/attendance.ts`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/domain/attendance.ts)
- [`src/screens/AttendanceScreen.tsx`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/AttendanceScreen.tsx)
- [`src/strings.ts`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/strings.ts)
- [`src/domain/attendance.test.ts`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/domain/attendance.test.ts)

---

## 1. Yönetici Özeti

Domain ve Frontend ajanları tarafından teslim edilen devamsızlık sadeleştirmesi ve katılım oranı revizyonu; ürün şartnamesi ([`docs/SPEC.md`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/docs/SPEC.md)), kutsal devamsızlık sayım kuralı (SPEC §1.4, TEAM.md) ve talep edilen 6 kontrol kriterine göre incelenmiştir.

- **P0 (Kritik Engelleyici):** 0
- **P1 (Önemli Kusur):** 0
- **P2 (Küçük İyileştirme / Gözlem):** 2
- **Genel Karar:** **ONAYLANDI (Kritik veya önemli hata yoktur; teslim şartnameye, kutsal kurallara ve tasarım ilkelerine tam uygundur).**

---

## 2. Kriter Bazlı Denetim ve Kanıtlar

### Kriter 1: Oturum Geçmişlerinin Varsayılan Olarak Kapalı Olması
- **Kod İncelemesi:** [`src/screens/AttendanceScreen.tsx:47`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/AttendanceScreen.tsx#L47)
  ```tsx
  const [expandedCourseIds, setExpandedCourseIds] = useState<Set<string>>(new Set());
  ```
- **Doğrulama:**
  - `expandedCourseIds` boş bir `Set` olarak ilklendirildiğinden, ekran ilk açıldığında tüm dersler için `isExpanded = expandedCourseIds.has(course.id)` değeri `false` üretir.
  - Oturum geçmişi bloğu (`{isExpanded && ...}`) DOM'a girmez; ekran sade, taranabilir bir defter özetiyle açılır.
  - Kart başlığına tıklandığında `toggleCourseExpand` ile ilgili ders bağımsız olarak açılıp kapanabilmektedir.
  - Açma/kapama durumunu gösteren gösterge kapalıyken `STRINGS.attendance.historyOpen` ("▼ Geçmiş"), açıkken `STRINGS.attendance.historyClose` ("▲ Kapat") metnini vermektedir.

### Kriter 2: Tek Türlü Derslerde (İngilizce vb.) Alt Satırdaki Tekrarın Gizlenmesi
- **Kod İncelemesi:** [`src/screens/AttendanceScreen.tsx:292-306, 548-587`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/AttendanceScreen.tsx#L292)
  ```tsx
  const courseSlots = slots.filter((s) => s.courseId === course.id);
  const kindsFromSlots = new Set(courseSlots.map((s) => s.kind));
  const allKinds: SlotKind[] = ['lecture', 'recitation', 'lab', 'other'];
  const kindsWithSessions = allKinds.filter(
    (k) =>
      kindsFromSlots.has(k) ||
      summary.byKind[k].totalActiveSessions > 0 ||
      summary.byKind[k].absent > 0 ||
      summary.byKind[k].kindLimit
  );

  if (kindsWithSessions.length > 1) {
    // kindBreakdowns dizisini doldur...
  }
  ```
- **Doğrulama:**
  - Yalnızca tek bir türe (ör. yalnızca `lecture`) sahip derslerde `kindsWithSessions.length <= 1` olacağından `kindBreakdowns` boş kalır (`[]`).
  - `{kindBreakdowns.length > 0 && ...}` koşulu sağlanmadığı için alt satırdaki gereksiz `Ders: 0 devamsızlık · %100 katılım` tekrarı tamamen gizlenmektedir.
  - Yalnızca 2 veya daha fazla farklı oturum türü olan (ör. Ders + Recitation veya Ders + Lab) derslerde tür kırılımı satırı görüntülenir.

### Kriter 3: Katılım Oranının Yalnızca İşlenen Oturumlar (`pastActiveSessions`) Üzerinden Hesaplanması & İptallerin Hariç Tutulması
- **Kod İncelemesi:** [`src/domain/attendance.ts:283-291, 385-386, 486-487`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/domain/attendance.ts#L283)
  ```ts
  const calcAttendancePercent = (absent: number, pastActive: number): number =>
    pastActive > 0
      ? Math.floor(((pastActive - absent) / pastActive) * 1000 + 1e-9) / 10
      : 100;

  // Geçmiş geçerli (iptal hariç) aktif oturum sayısı:
  const pastActiveSessions = total.attended + total.absent + total.excused + total.pending;
  ```
- **Doğrulama:**
  - `pastActiveSessions` yalnızca geçmiş/başlamış oturumların `attended`, `absent`, `excused` ve `pending` durumlarını toplar; `total.cancelled` oturumları **kesinlikle paydaya dahil edilmez**.
  - `attendancePercent`, dönem boyu toplam oturumlar yerine doğrudan `pastActiveSessions` üzerinden hesaplanır.
  - Kutsal devamsızlık kuralı korunmuştur: `absent` devamsızlığa sayılır, `excused` sayılmaz, `cancelled` hiçbir sayaca girmez.
  - Henüz işlenen ders olmadığında (`pastActiveSessions === 0`) arayüzde yanıltıcı bir "%100" yerine `STRINGS.attendance.noPastSessionsTaught` ("Henüz işlenen ders yok") gösterilir; varsa iptal sayısı da `noPastSessionsTaughtWithCancelled` ile belirtilir.
  - Bu davranış [`src/domain/attendance.test.ts:640-687`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/domain/attendance.test.ts#L640) testinde kanıtlanmıştır.

### Kriter 4: Çifte Oranların Kaldırılması & Sade Katılım Bilgisi
- **Kod İncelemesi:** [`src/screens/AttendanceScreen.tsx:496-507`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/AttendanceScreen.tsx#L496), [`src/strings.ts:206-212`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/strings.ts#L206)
  ```tsx
  <div className="caption faint">
    {summary.pastActiveSessions === 0
      ? summary.cancelled > 0
        ? STRINGS.attendance.noPastSessionsTaughtWithCancelled(summary.cancelled)
        : STRINGS.attendance.noPastSessionsTaught
      : STRINGS.attendance.pastAttendanceInfo(
          summary.attendancePercent,
          summary.pastActiveSessions,
          summary.cancelled
        )}
  </div>
  ```
- **Doğrulama:**
  - Eski dönem boyu çifte yüzdeli kalıp (`%X devamsızlık · %Y katılım (Dönem boyu toplam Z aktif oturum)`) kart gövdesinden tamamen kaldırılmıştır.
  - Yerine tek ve net: `Katılım: %85.7 (İşlenen 14 ders)` veya iptal varsa `Katılım: %75 (İşlenen 4 ders, 1 iptal)` ifadesi gelmiştir.
  - Kart başlık satırındaki devamsızlık cümlesinde de iptal edilen dersler parantez içine eklenerek (`(2 mazeretli, 1 iptal)` veya `(1 iptal)`) şeffaflık sağlanmıştır.

### Kriter 5: Çoklu Türü Olan Derslerde Tür Dökümünün Anlaşılırlığı
- **Kod İncelemesi:** [`src/screens/AttendanceScreen.tsx:306-369, 548-587`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/AttendanceScreen.tsx#L306)
- **Doğrulama:**
  - Matematik gibi birden çok tür içeren derslerde her tür için açık ve tipografik hiyerarşiye uygun döküm üretilmektedir:
    - Limitsiz tür: `Ders: 1 devamsızlık · %85.7 katılım`
    - Adet limitli tür: `Recitation: 1 / 2 devamsızlık (işlenen 4 ders)`
    - Yüzde limitli tür: `Lab: 1 devamsızlık · %75 katılım (en fazla 2 devamsızlık hakkı)`
  - Bir türde NA kuralı ihlali varsa `[Şart bozuldu / NA]` (kırmızı) veya sınırda durumdaysa `[Sınırda · Kalan hak: 0]` (amber) rozetleri eklenmekte; ayrıca kart tepesinde de dikkat çekici ama bağırmayan uyarı şeritleri gösterilmektedir.

### Kriter 6: Test ve Statik Kontroller
- **Birim Testleri:** `vitest run --run` çalıştırıldı:
  - 8 test dosyası, **155 testin tamamı geçti** (0 başarısız).
  - Devamsızlık domain testleri (`attendance.test.ts` 48 test) eksiksiz doğrulandı.
- **Tip Kontrolü:** `npx tsc -b` çalıştırıldı:
  - **0 hata**, tip uyumsuzluğu yok.
- **Linter:** `npx oxlint src` çalıştırıldı:
  - **0 uyarı, 0 hata** (44 dosya, 116 kural).
- **Üretim Derlemesi:** `npm run build` çalıştırıldı:
  - Vite client derlemesi 532ms içinde başarıyla tamamlandı (`dist/`).

---

## 3. İyi Yapılanlar (Güçlü Yönler)

1. **Katılım Yüzdesinde Matematiksel Güvenilirlik:**
   `Math.floor(((pastActive - absent) / pastActive) * 1000 + 1e-9) / 10` formülü sayesinde kayan nokta (IEEE 754) yuvarlama tuzakları önlenmiş; öğrencinin aleyhine olmayan aşağı yuvarlama kuralı ve `%80.95` gibi değerlerin sahte bir biçimde `%81.0`'e yuvarlanması engellenmiştir.
2. **Defter Görsel Dili ve Tipografi:**
   Yasaklı AI klişelerine (mor gradyan, cam efekti, gölge yığını) asla kaçılmamış; `.ledger__row`, `.ledger__margin`, `.figure` ve sınırlı renk paletiyle (`--paper`, `--rule`, `--amber-tint`) tutarlı bir editoryal ajanda kimliği korunmuştur.
3. **Akordeon Durum Yönetimi:**
   Derslerin `expandedCourseIds` ile bir `Set` üzerinden bağımsız açılıp kapanabilmesi, kullanıcının aynı anda birden fazla dersin geçmişini karşılaştırmasına olanak tanımaktadır.

---

## 4. Küçük İyileştirme Önerileri (P2)

### P2-01: Akordeon Başlık Satırının Klavye Erişilebilirliği (a11y)
- **Konum:** [`src/screens/AttendanceScreen.tsx:392-404`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/AttendanceScreen.tsx#L392-L404)
- **Neden Gözlem:** Başlık satırı `div.ledger__row` bileşeni `cursor: pointer`, `onClick`, `aria-expanded` ve `aria-label` özelliklerine sahip olmasına rağmen `tabIndex={0}` ve klavye etkileşimi (`onKeyDown` ile Enter / Space) içermemektedir. Yalnızca klavye kullanan veya ekran okuyucuyla gezinen kullanıcılar için bu satıra odaklanıp açmak zorlaşabilir.
- **Önerilen Çözüm:** `tabIndex={0}`, `role="button"` ve `onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleCourseExpand(course.id); } }}` eklenmesi tavsiye edilir.

### P2-02: `formatAbsenceSummary` İptal Rozeti Entegrasyonu
- **Konum:** [`src/screens/AttendanceScreen.tsx:180-189`](file:///c:/Users/90536/Desktop/PROJELERİM/Kendi/planner/src/screens/AttendanceScreen.tsx#L180-L189)
- **Neden Gözlem:** İptal edilen oturumların başlık cümlesine yansıtılması, ekranda `absenceSentence.replace('(${summary.excused} mazeretli)', ...)` şeklinde bir dize değişimiyle yapılmaktadır. Mevcut şablonlarda kusursuz çalışmakla birlikte, metin formatlama iş mantığının ekran bileşeni yerine domain katmanındaki `formatAbsenceSummary` fonksiyonuna parametrik olarak taşınması daha sağlam bir mimari sağlayacaktır.

---

## 5. Sonuç

Teslim edilen değişiklikler şartnameye, kutsal devamsızlık sayım kurallarına ve talep edilen 6 kriterin tamamına eksiksiz uygundur. Herhangi bir kritik (P0) veya önemli (P1) bulgu saptanmamıştır.

**Karar: ONAYLANDI.**
