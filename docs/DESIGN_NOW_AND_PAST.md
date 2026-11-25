# Planner — Zaman ve Gün Belirginliği Tasarım Spesifikasyonu (v1.0)
**Tasarım Referansı:** Geçmiş vs. Gelecek Ayrımı, Bugün Rozeti ve Anlık Zaman ("Şimdi") Göstergesi  
**İlgili Belgeler:** [`docs/DESIGN.md`](./DESIGN.md), [`src/styles/tokens.css`](../src/styles/tokens.css), [`src/styles/base.css`](../src/styles/base.css)  
**Hedef Kitle:** Frontend Mühendisi, Denetçi, QA  

---

## 1. Giriş ve Problem Analizi

### Kullanıcı Geri Bildirimi
> *"Tam hangi gün ve hangi saatte olduğumuz daha belirgin olabilir aslında. Hangi günde olduğumuz belli de geçmişle gelecek aynı gözükmemeli bence."*

### Kök Neden Analizi
Mevcut arayüzde (v0.1):
1. **Geçmiş ile Gelecek Sütunları Birebir Aynı:** Pazartesi ile Cuma sütunları tamamen aynı beyaz/krem zemine (`--paper` / `--surface`), aynı başlık ağırlığına ve aynı parlaklıktaki ders bloklarına sahiptir. Kullanıcı haftaya baktığında hangi günlerin kapandığını, hangi günlerin ise önünde olduğunu hissetmekte zorlanmaktadır.
2. **"Bugün" Sütun Başlığı Zayıf:** Bugünün tarih numarasının altındaki sarı fosfor çizgisi (`.today-mark`), sütunun zemininde yer alan `--today-wash` (açık krem-sarı) üzerinde kontrastını kaybetmekte ve gözden kaçmaktadır.
3. **Zaman Ekseninde Dakika Belirsizliği:** Sol saat cetvelinde (time-axis) yalnızca statik saatler (`09:00`, `10:00`) yazmakta; kırmızı "şimdi" çizgisinin o an saat kaçı gösterdiği (örneğin `14:23` mü, `14:40` mı) anlaşılamamaktadır.
4. **Izgara Sınırından Kaçan "Şimdi" Çizgisi:** Sabah erken saatlerde (ör. 07:30) veya akşam geç saatlerde (ör. 22:45) takvimde ders yoksa `minHour` 08:00, `maxHour` 22:00 olarak hesaplanmakta ve kırmızı çizgi ızgara dışına taştığı için ekrandan tamamen kaybolmaktadır.

---

## 2. Tasarım Felsefesi: Ders Defterinde "Zaman Katmanları"

Fiziksel bir öğrenci ajandasında:
- **Geçmiş Günler (Arşiv):** Yaşanmış, dersler tamamlanmış, mürekkep ve kurşun kalem notları kuruyup solmuştur. Canlı ve acil değildir; arka planda sakin, arşivlenmiş bir katman olarak durur.
- **Bugün (Aktif Odak):** Defterin o gün açık olan yaprağıdır. En yüksek kontrastlı damga ile mühürlenir; anlık zaman kırmızı çizgi ve cetvel rozetiyle tam dakikayı işaret eder.
- **Gelecek Günler (Hazırlık):** Temiz, ferah, yazılmaya hazır kâğıt alanıdır. Yaklaşan dersler net renkleriyle kullanıcının dikkatini bekler.

> [!IMPORTANT]
> **Anti-AI İlkesi:** Neon mavi/mor ışıltılar, cam/blur (`backdrop-filter`) efektleri, parıldayan gradyanlar veya jenerik takvim kütüphanesi hazır şablonları KESİNLİKLE KULLANILMAZ. Ayrım; **kâğıt tonu (paper wash)**, **mürekkep desatürasyonu (desaturated pigment)** ve **mühür damga (ink stamp)** gibi editoryal defter araçlarıyla kurulur.

---

## 3. Renk ve Zemin Token'ları

`src/styles/tokens.css` içine eklenen ve güncellenen token'lar:

| Token | Değer | Rol / Kullanım Amacı | Kontrast (WCAG 2.2) |
|---|---|---|---|
| `--paper-past` | `#EAE6D8` | **Geçmiş gün sütunları:** Kurşun kalemle taranmış, oturmuş hafif gri-krem kâğıt tonu. | `--ink` ile 11.7:1 (AAA), `--ink-3` ile 4.7:1 (AA) |
| `--today-wash` | `#F8F0CB` | **Bugün sütunu:** Hafif fosforlu sarı-krem kâğıt wash'ı; geçmiş ve geleceğe göre belirgin odak. | `--ink` ile 13.5:1 (AAA) |
| `--col-future-bg` | `var(--surface)` (`#FBF9F3`) | **Gelecek gün sütunları:** Temiz, açılmamış pürüzsüz defter sayfası. | `--ink` ile 14.8:1 (AAA) |
| `--ink` | `#1D2433` | Bugün tarih rozeti (`.cal-date-badge--today`) zemini. | Beyaz metinle **15.5:1 (AAA)** |
| `--ink-inverse` | `#FFFFFF` | Bugün tarih rozetindeki beyaz rakam ve saat rozeti metni. | `--ink` üzerinde 15.5:1, `--red` üzerinde 6.8:1 |
| `--red` | `#A82E1C` | "Şimdi" çizgisi ve sol zaman ekseni rozeti. | Beyaz metinle **6.8:1 (AAA)** |
| `--block-past-opacity` | `0.68` | Geçmiş blokların hafif transparan solukluk çarpanı. | Okunabilirlik korunur, hiyerarşi geriye çekilir |
| `--block-past-saturate` | `0.70` | Geçmiş blokların renk pigment desatürasyonu. | Canlı bloklardan anında ayrışır |

---

## 4. Sütun ve Gün Başlığı Sistemi (3 Zaman Durumu)

Haftalık takvim ızgarası 7 sütundan oluşur. Her sütun ve başlık hücresi ait olduğu zamana göre 3 farklı görsel duruma bürünür:

```
          GEÇMİŞ (Dün)                    BUGÜN                     GELECEK (Yarın)
    ┌───────────────────────┐   ┌───────────────────────┐   ┌───────────────────────┐
    │  Sal                  │   │  Çar                  │   │  Per                  │
    │  3                    │   │  [ 4 ]  (Mürekkep     │   │  5                    │
    │  (--ink-3 soluk)      │   │          rozet)       │   │  (--ink normal)       │
    ├───────────────────────┤   ├───────────────────────┤   ├───────────────────────┤
    │  Zemin: #EAE6D8       │   │  Zemin: #F8F0CB       │   │  Zemin: #FBF9F3       │
    │  (hafif kurşunkalem)  │   │  (today-wash sarımsı) │   │  (temiz kâğıt)        │
    │                       │   │                       │   │                       │
    │  [Matematik] %68 opak │   │ 14:25 ══════════════■ │   │  [Fizik] %100 canlı   │
    │  (arşivlenmiş his)    │   │  (Kırmızı şimdi hattı)│   │  (yaklaşan odak)      │
    └───────────────────────┘   └───────────────────────┘   └───────────────────────┘
```

### 4.1. Geçmiş Günler (`dayDate < now.date`)
- **Sütun Başlığı (`.cal-day-header--past`):**
  - Gün adı (ör. `Pzt`): `--ink-3` (`#5C6374`), `font-weight: 500`.
  - Gün numarası (ör. `2`): `--ink-3`, `font-weight: 600`, çerçeve veya rozet yok.
  - Başlık hücresi zemini: `var(--paper-past)` (`#EAE6D8`).
- **Sütun Gövdesi (`.cal-col--past`):**
  - Arka plan: `var(--paper-past)` (`#EAE6D8`).
  - Saat ve yarım saat çizgileri: Hafifçe sönükleştirilmiş ayraç (`var(--rule-faint)`).
  - Tüm Gün şeridi hücresi: `var(--paper-past)`.

### 4.2. Bugün (`dayDate === now.date`)
- **Sütun Başlığı (`.cal-day-header--today`):**
  - Gün adı (ör. `Çar`): `var(--ink)` (`#1D2433`), `font-weight: 700`.
  - **Tarih Rozeti (`.cal-date-badge--today`):**
    - Şekil: `28px x 28px` karemsi yuvarlak veya tam daire (`border-radius: 999px;` veya `border-radius: 3px;`).
    - Zemin: `var(--ink)` (`#1D2433`) koyu mürekkep.
    - Metin: `var(--ink-inverse)` (`#FFFFFF`) net beyaz mono rakam.
    - Tipografi: `var(--font-mono)`, `font-size: var(--fs-1)` (13px), `font-weight: 700`.
    - Anlam: Klasik defter mühürü. Göz ekrana çarptığı anda bugünün hangi gün olduğunu 1 milisaniyede algılar.
  - Başlık hücresi zemini: `var(--today-wash)` (`#F8F0CB`).
  - Alt kenarlık vurgusu: `border-bottom: 2px solid var(--ink);` (bugün sütununun başını sağlam bir çizgiyle kilitler).
- **Sütun Gövdesi (`.cal-col--today`):**
  - Arka plan: `var(--today-wash)` (`#F8F0CB`).
  - Yan kenarlıklar: Sol ve sağda `1px solid var(--rule-strong)` (isteğe bağlı hafif koyulaştırılmış ayraç ile sütunu yanlardan ayırır).

### 4.3. Gelecek Günler (`dayDate > now.date`)
- **Sütun Başlığı (`.cal-day-header--future`):**
  - Gün adı (ör. `Per`): `var(--ink-2)` (`#474E60`), `font-weight: 600`.
  - Gün numarası (ör. `5`): `var(--ink)` (`#1D2433`), `font-weight: 600`.
  - Başlık hücresi zemini: `var(--surface)` (`#FBF9F3`).
- **Sütun Gövdesi (`.cal-col--future`):**
  - Arka plan: `var(--surface)` (`#FBF9F3`) veya takvim gövde kâğıdı.
  - Çizgiler: Standart `--rule` ve `--rule-faint`.

---

## 5. Blok Hiyerarşisi (Past, Current, Future Blocks)

Kullanıcının takvimdeki en büyük bilişsel yükü, "Hangileri bitti, hangileri henüz yapılmadı?" sorusudur.

### 5.1. Geçmiş Gün Blokları (`.block--past`)
Geçmiş günlerdeki tüm ders, etkinlik ve görev bloklarına `.block--past` sınıfı eklenir:
```css
.block--past {
  opacity: var(--block-past-opacity, 0.68);
  filter: saturate(var(--block-past-saturate, 0.7));
  border-color: color-mix(in srgb, var(--c) 20%, var(--rule));
}
.block--past .block__time {
  color: var(--ink-3);
}
```
*Etki:* Blokların ders pigmentleri (kiremit, petrol, çam vb.) kimliğini kaybetmez ancak sayfada bağırmayı bırakır; defterde "kurumuş mürekkep" hissi verir.

### 5.2. Bugün İçindeki Geçmiş Saatler (`s.date === now.date && s.end <= now.time`)
Bugün içinde saati tamamlanmış olan bloklar da gelecekteki bloklarla aynı canlılıkta kalmamalıdır:
- Eğer devamsızlık işareti verilmişse (ör. `Katıldı`), blok `.block--past` sınıfını alarak `%72` opaklığa ve `%75` doygunluğa çekilir.
- Eğer oturum geçmişte kalmış ama henüz işaretlenmemişse (ve takip edilen bir ders ise), `.block--pending` (kesikli kenarlık) korunur, ancak yine hafif solukluk uygulanır (`opacity: 0.85`).
- Böylece kullanıcının gözü doğrudan **Şimdi Çizgisi**'nin altındaki henüz başlamamış veya o an devam eden (`.block--in-progress`) derse kilitlenir.

### 5.3. O An Devam Eden Oturum (`.block--in-progress`)
- Saat aralığı o anki zamana denk gelen oturum (`s.start <= now.time && now.time < s.end`):
  - Sol çubuk `6px` kalınlığa çıkar (`border-left-width: 6px;`).
  - Arka plan dolgusu `%24` pigment karışımına yükseltilir (`color-mix(in srgb, var(--c) 24%, var(--surface))`).
  - Kesinlikle `opacity: 1` ve `filter: none`.

### 5.4. Gelecek Oturumlar
- Standart `%100` opaklık, pürüzsüz netlik ve tam renk doygunluğu.

---

## 6. Şu Anki Saat ("Şimdi" Çizgisi & Zaman Göstergesi)

Kullanıcının "hangi saatte olduğumuz belli olsun" talebini karşılayan 3 kritik öğe:

### 6.1. Sol Zaman Cetvelinde Dakika Rozeti (`.cal-now-axis-badge`)
Sol zaman cetvelinde (`--hour-label-w: 48px`), anlık dakikanın dikey piksel hizasında (`topPx`) kırmızı bir zaman rozeti gösterilir:
- **Konumlandırma:** `position: absolute; right: 2px; top: ${topPx}px; transform: translateY(-50%); z-index: 10;`
- **Görsel Tasarım:**
  - Zemin: `var(--red)` (`#A82E1C`).
  - Metin: `var(--ink-inverse)` (`#FFFFFF`), `font-family: var(--font-mono)`, `font-size: var(--fs-0)` (11px / 12px), `font-weight: 700`.
  - Format: `14:25` (anlık saat ve dakika).
  - Dolgu ve Şekil: `padding: 2px 4px; border-radius: var(--radius-1); line-height: 1;`.
  - Kontrast: Kırmızı üzerinde beyaz metin **6.8:1** (WCAG AAA seviyesi).
- **İşlev:** Kullanıcı cetvele baktığında sadece çizginin hizasını değil, doğrudan rakamsal olarak dakikayı okur.

### 6.2. Bugün Sütunundaki Kırmızı Lazer Çizgisi (`.cal-now-line`)
- **Konum:** Yalnızca **Bugün** sütununun içine yerleştirilir (haftalık görünümde diğer günlere taşmaz). Günlük görünümde ise cetvelin hemen sağından başlar (`left: var(--hour-label-w); right: 0;`).
- **Görsel:**
  - Kalınlık: `height: 2px; background-color: var(--red);`.
  - Sol Uç (Damga): Solda `7px x 7px` kırmızı kare uç (`.cal-now-line__pip`). DESIGN.md kuralı: yuvarlak Google noktası değil, defter kare ucu (`border-radius: 0;`).
  - Katman: `z-index: 8; pointer-events: none;` (bloklara tıklamayı engellemez).

### 6.3. Dinamik Saat Aralığı (`minHour` / `maxHour`) Bounding Kuralı
Önemli bir bug'ı çözen zorunlu kural:

> [!CAUTION]
> **Bounding Kuralı:** Eğer görüntülenen takvim aralığı bugünü içeriyorsa (`isTodayInView`), `minHour` ve `maxHour` dinamik aralığı mutlak suretle `now.time` değerini de kapsamalıdır.

#### Frontend Algoritması (TypeScript):
```typescript
// CalendarScreen.tsx içinde minHour ve maxHour taraması:
let minHour = 8;
let maxHour = 22;

// 1. Oturumlar, etkinlikler ve görevler taranır (mevcut kod)...

// 2. BUGÜN KAPSAMA KURALI:
const isTodayInView =
  (viewMode === 'day' && selectedDate === now.date) ||
  (viewMode === 'week' && weekDays.includes(now.date));

if (isTodayInView) {
  const [curHStr] = now.time.split(':');
  const curHour = parseInt(curHStr, 10);
  if (!Number.isNaN(curHour)) {
    if (curHour < minHour) {
      minHour = curHour; // Sabah erken saatte çizgi kaybolmaz (ör. 07:15)
    }
    if (curHour >= maxHour) {
      maxHour = Math.min(23, curHour); // Gece geç saatte çizgi kaybolmaz (ör. 23:10)
    }
  }
}
```
*Sonuç:* Kırmızı çizgi hiçbir zaman ızgara tepesinden veya tabanından dışarı taşmaz; her an ekranda görünür kalır.

---

## 7. CSS Sınıfları ve DOM Yapısı (base.css Eklentileri)

Aşağıdaki sınıflar `src/styles/base.css` dosyasına eklenmiştir ve Frontend bileşenlerinde doğrudan kullanılabilir:

```css
/* ==========================================================================
   Takvim Zaman Ayrımı ve Şimdi Göstergeleri (DESIGN_NOW_AND_PAST.md)
   ========================================================================== */

/* 1. Sütun ve Başlık Arka Planları */
.cal-col--past {
  background-color: var(--paper-past) !important;
}
.cal-col--today {
  background-color: var(--today-wash) !important;
}
.cal-col--future {
  background-color: var(--surface);
}

.cal-day-header--past {
  background-color: var(--paper-past) !important;
}
.cal-day-header--past .cal-weekday-text {
  color: var(--ink-3) !important;
}
.cal-day-header--past .cal-day-num {
  color: var(--ink-3) !important;
}

.cal-day-header--today {
  background-color: var(--today-wash) !important;
  border-bottom: 2px solid var(--ink) !important;
}
.cal-day-header--today .cal-weekday-text {
  color: var(--ink) !important;
  font-weight: 700;
}

/* 2. Bugün Tarih Rozeti (Ink Stamp) */
.cal-date-badge--today {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 1.625rem;
  height: 1.625rem;
  padding: 0 4px;
  border-radius: 999px;
  background-color: var(--ink);
  color: var(--ink-inverse);
  font-family: var(--font-mono);
  font-size: var(--fs-1);
  font-weight: 700;
  line-height: 1;
}

/* 3. Geçmiş Oturum/Etkinlik Blokları */
.block--past {
  opacity: var(--block-past-opacity, 0.68) !important;
  filter: saturate(var(--block-past-saturate, 0.7)) !important;
}
.block--past .block__time {
  color: var(--ink-3) !important;
}

/* 4. Zaman Ekseni Dakika Rozeti (Time Axis Now Badge) */
.cal-now-axis-badge {
  position: absolute;
  right: 2px;
  transform: translateY(-50%);
  background-color: var(--red);
  color: var(--ink-inverse);
  font-family: var(--font-mono);
  font-size: var(--fs-0);
  font-weight: 700;
  line-height: 1;
  padding: 2px 4px;
  border-radius: var(--radius-1);
  letter-spacing: -0.02em;
  z-index: 10;
  pointer-events: none;
  box-shadow: 0 1px 2px rgb(168 46 28 / 0.25);
}

/* 5. Izgara İçi Kırmızı Şimdi Çizgisi */
.cal-now-line {
  position: absolute;
  left: 0;
  right: 0;
  height: 2px;
  background-color: var(--red);
  z-index: 8;
  pointer-events: none;
}
.cal-now-line__pip {
  position: absolute;
  left: 0;
  top: -2.5px;
  width: 7px;
  height: 7px;
  background-color: var(--red);
}
```

---

## 8. Mobil Davranış (≤ 639px)

1. **Gün Görünümü (Varsayılan):**
   - Bugün seçiliyse sol zaman ekseninde `.cal-now-axis-badge` kırmızı rozeti görünür, sağa doğru kırmızı çizgi uzanır.
   - Seçilen gün geçmişse tüm bloklar `.block--past` ile yumuşatılır, üst başlıkta gün adı soluk görünür.
2. **Hafta Ajanda Listesi (Mobile Agenda View):**
   - 640px altında hafta görünümü `.ledger` listesi formatındadır.
   - Geçmiş gün başlıkları ve satırları `background-color: var(--paper-past)`, metinleri `--ink-2`/`--ink-3` olur.
   - Bugünün başlığında `.cal-date-badge--today` mürekkep rozeti ve yanındaki kırmızı nokta ("şimdi") aktif kalır.

---

## 9. Erişilebilirlik ve Kontrast Güvencesi (WCAG 2.2)

- **Renk Tek Başına Bilgi Taşımaz:**
  - Geçmiş günler sadece soluklukla değil, başlıkta çerçevesiz sade rakam ve tamamlanmış durum metinleriyle ayrışır.
  - Bugün sadece sarı wash ile değil, siyah zeminli mühür rozet (`.cal-date-badge--today`) ve DOM üzerinde `aria-current="date"` özniteliğiyle işaretlenir.
  - Şimdi rozeti sadece kırmızı çizgiyle değil, sol eksendeki rakamsal saat metniyle (`14:25`) ve `aria-label="Şu anki saat: 14:25"` ile seslendirilir.
- **Hesaplanmış Kontrast Oranları:**
  - Koyu mürekkep rozet: Beyaz metin / `#1D2433` = **15.5:1** (AAA)
  - Kırmızı saat rozeti: Beyaz metin / `#A82E1C` = **6.8:1** (AAA küçük metin)
  - Geçmiş kâğıt zemini: `#1D2433` / `#EAE6D8` = **11.7:1** (AAA)
  - Geçmiş yardımcı metin: `#5C6374` / `#EAE6D8` = **4.7:1** (AA)

---

## 10. "Neden AI Tasarımı Gibi Görünmüyor?" Doğrulama Listesi

- [x] **Mor/Mavi Radyal Gradyan YOK:** Zaman ayrımı yapay zeka klişesi renklerle değil, doğal kâğıt wash'ları (`#EAE6D8` vs `#F8F0CB` vs `#FBF9F3`) ile yapıldı.
- [x] **Cam / Blur (`backdrop-filter`) YOK:** Katmanlama ve şimdi çizgisi saf 1px/2px çizgiler ve opak rozetlerle sağlandı.
- [x] **Yuvarlak Hap / Aşırı Yumuşak Gölgeler YOK:** Zaman çizgisi ucu kare damga (`7px x 7px`), rozetler köşeli editoryal tipografiyle desteklendi.
- [x] **Anlamsız Emojiler / Parlama İkonları YOK:** "Şimdi" veya "Bugün" için 🌟 veya ⏰ gibi süslemeler yerine doğrudan dakikayı yazan mono rozet kullanıldı.
- [x] **Google / Material SaaS Şablonu Hissi YOK:** Google takvimin parlak mavi dairesi yerine, fiziksel defterlerdeki koyu mürekkep mühür (`#1D2433`) tercih edildi.

---

## 11. Açık Sorular ve Tasarım Kararları

1. **Haftalık Görünümde Şimdi Çizgisinin Genişliği:**
   - *Karar:* Kırmızı çizgi yalnızca **Bugün** sütununun içinde render edilir. 7 sütun boyunca yatay uzatılmaz; çünkü Salı veya Perşembe günü için saat 14:25 henüz bir "şimdi" anlamı taşımaz. Bu karar takvimdeki kafa karışıklığını önler.
2. **Geçmiş Görev Son Tarihleri (Due Dates):**
   - Geçmiş günlerde kalan tamamlanmamış görevler takvimde kırmızı kenarlıkla "Gecikmiş" olarak kalır mı?
   - *Tasarım Kuralı:* Evet; gecikmiş görevler `.block--due` sınıfına ek olarak sol kenarda 3px `--red` çubuğuyla gecikme alarmını korur; geçmiş günün solukluğuna feda edilmez.
3. **Zaman Güncelleme Frekansı:**
   - "Şimdi" çizgisi ve rozetinin dakikada bir güncellenmesi yeterlidir (`setInterval` 60.000 ms). Saniye bazında DOM titremesi yaratılmamalıdır.
