# Planner — Tasarım Belgesi (v0.1)

Kapsam: görsel kimlik, token'lar, bileşen kuralları. Kod karşılıkları:
[`src/styles/tokens.css`](../src/styles/tokens.css) ve [`src/styles/base.css`](../src/styles/base.css).
Frontend bu belgedeki sınıf/değişken adlarını kullanır; ham hex/px yazmaz.

---

## 1. Konsept: "Ders defteri"

**Tek cümle:** Bir öğrencinin kalemle tuttuğu ders defteri ve ajanda — kâğıt, mürekkep, çizgi, çetele, fosforlu kalem.

### Neden bu fikir?
1. **İçerikle birebir örtüşüyor.** Uygulamanın kalbi *devamsızlık çetelesi*, *ders programı* ve *yapılacaklar listesi*. Bunların üçünün de gerçek dünyada bir kâğıt karşılığı var (yoklama çizelgesi, haftalık program, ajanda sayfası). Metafor dekor değil, bilgi yapısı.
2. **Bilgi yoğunluğuna saygılı.** Defter dili doğası gereği yoğundur: ince çizgiler, hizalı sütunlar, küçük ama okunur yazı. Büyük boşluklu "kart" düzenine ihtiyaç duymaz; 360 px'de de 1440 px'de de çalışır.
3. **Şablon izi bırakmaz.** Yuvarlak kart + gölge + gradyan yerine *çizgi, damga, çetele, marjin sütunu* gibi kendine özgü öğeler kullanır. Bunlar jenerik SaaS kütüphanelerinde hazır gelmez.
4. **Mahremiyet/kişisellik hissi.** Kişisel kullanım öncelikli; "kurumsal panel" değil "benim defterim" tonu.

### Beş imza öğe (kimliği taşıyan şeyler — her yerde tutarlı kullanılır)
| # | Öğe | Ne | Nerede |
|---|---|---|---|
| 1 | **Marjin sütunu** | Sol sabit sütun (72 px) saat/tarih/sayaç için, sağında kırmızı kenar çizgisi (`--margin-line`), gövde sağda | Bugün, Görevler, Devamsızlık listeleri (`.ledger`) |
| 2 | **Damgalar** | `DERS` / `REC` / `LAB` mono, köşeli, şekille ayrışan etiketler | Her ders oturumu (takvim, liste, devamsızlık) |
| 3 | **Çetele** | Devamsızlık sayısı el çetelesi gibi çizilir (5. çizgi çaprazlar); limit varsa kare hücre şeridi | Devamsızlık satırı |
| 4 | **Fosforlu bant** | "Bugün"ün tarih rakamının altında hafif eğik sarı bant | Kenar çubuğu tarih yaprağı, takvimde bugünün başlığı, Bugün ekranı başlığı |
| 5 | **Kırmızı kalem** | `--red` yalnızca: gecikmiş, Gelmedi, Acil, silme, "şu an" çizgisi. Başka hiçbir yerde kırmızı yok | — |

> Kırmızı kenar çizgisi (`--margin-line`) tek istisna: dekoratif, bilgi taşımaz, yalnızca `.ledger` içinde.

### Bilinçli olmayanlar
Dark tema yok (v0.1), illüstrasyon yok, emoji/ikon seti yok, gradyan yok, `backdrop-filter` yok, yumuşak gölge yok, animasyonlu "süs" yok, doku/gürültü resmi yok (kâğıt hissi **renkten ve çizgiden** gelir, resimden değil → PWA'da hafif).

---

## 2. Renk paleti

Kâğıt-mürekkep temelli, **dar**: 4 zemin + 3 mürekkep + 1 vurgu + 4 anlamsal "kalem" + 10 ders pigmenti. Mor yok, mavi-mor geçiş yok.

### 2.1 Zeminler ve metin
| Token | Hex | Rol |
|---|---|---|
| `--paper` | `#F3F0E7` | Sayfa zemini (hafif gri-yeşil krem) |
| `--surface` | `#FBF9F3` | Takvim gövdesi, form, açılır panel, girdi zemini |
| `--sunken` | `#E8E4D6` | Segment arka planı, devre dışı zemin, ders bloğu yedek rengi |
| `--today-wash` | `#F8F0CB` | Takvimde bugünün sütun zemini |
| `--ink` | `#1D2433` | Ana metin, birincil buton, onay kutusu |
| `--ink-2` | `#474E60` | İkincil metin, saatler |
| `--ink-3` | `#5C6374` | Yardımcı metin, placeholder (alt sınır; daha açık metin yok) |
| `--rule` | `#D6D2C3` | İnce ayraç (dekoratif) |
| `--rule-faint` | `#E4E0D2` | Yarım saat çizgisi |
| `--rule-strong` | `#8A8676` | Girdi/kontrol kenarlığı (≥3:1) |
| `--margin-line` | `#C4553F` | Defter kenar çizgisi (dekoratif) |

### 2.2 Vurgu ve anlamsal renkler ("kalemler")
| Token | Hex | Rol |
|---|---|---|
| `--accent` | `#1D5C70` | Bağlantı, odak halkası, metin düğmesi (petrol mürekkebi) |
| `--marker` | `#F2D45C` | Yalnızca "bugün" bandı ve metin seçimi |
| `--red` | `#A82E1C` | Gecikmiş, Gelmedi, Acil, silme, "şimdi" çizgisi |
| `--green` | `#2B6A3C` | Katıldı |
| `--amber` | `#8A5300` | Mazeretli, "işaretlenmemiş" uyarısı, limite yakın |
| `--slate` | `#5C6374` | İptal, nötr |

Ana (birincil) eylem rengi **mürekkep siyahı-lacivert** (`--ink`), renkli buton değil. Bu bilinçli: "mor/mavi buton" imzasından kaçınır ve renk ekonomisini anlamsal renklere bırakır.

### 2.3 Üç içerik türü nasıl ayrışır? (renk **+ şekil**)
| Tür | Renk kaynağı | Şekil dili | Sınıf |
|---|---|---|---|
| **Ders oturumu** | Dersin pigmenti (`--course-1…10`) | Dolgulu (pigment %16) + **4 px sol çubuk** + damga (DERS/REC/LAB) | `.block` |
| **Etkinlik** | Kullanıcı rengi (aynı 10 pigment; varsayılan `--ink`) | **Dolgusuz**, 1.5 px tam çerçeve, çubuk yok | `.block--event` |
| **Görev son tarihi** | Her zaman nötr `--ink-2` | **Kesikli** çerçeve, dolgusuz, `SON` damgası, önem göstergesi (saatli ise varsayılan 30 dk blok) | `.block--due` |

Renk körü bir kullanıcı üçünü de şekilden ayırır.

### 2.4 Ders pigmentleri
`--course-1…10`: kiremit `#B5452F`, hardal `#B97708`, zeytin `#667626`, çam `#2E7A5B`, petrol `#1F6F85`, lacivert `#34569B`, erik `#8C4A6B`, kahve `#85603F`, kurşun `#5E6B73`, gül `#B04A6A`.
- Kullanım: **sadece** sol çubuk, çerçeve ve dolgu karışımı (`color-mix(var(--c) 16%, var(--surface))`). Renkli *metin* yok; metin daima `--ink`/`--ink-2`.
- Sıra, ders eklendikçe otomatik atanır (1→10, sonra başa); kullanıcı değiştirebilir.
- Aynı dersin bütün slotları aynı rengi taşır; tür (Ders/REC/LAB) **damgayla** ayrışır, renkle değil.

### 2.5 Devamsızlık durumları
| Durum (spec) | Etiket | Renk | Şekil/ek ipucu |
|---|---|---|---|
| `attended` | Katıldı | `--green` | Segmentte dolu yeşil |
| `absent` | Gelmedi | `--red` | Blokta 1 px kırmızı iç çerçeve (`.block--absent`) |
| `excused` | Mazeretli | `--amber` | Parantez içi sayaç |
| `cancelled` | İptal | `--slate` | Üstü çizili başlık, %70 opaklık |
| (yok) | Bekliyor | `--ink-2` | Kesikli çerçeve (`.block--pending`) — **yalnız geçmişte** |

### 2.6 Önem dereceleri (görev)
Düşük `--pr-low` `#5C6374` · Orta `--pr-medium` `#1D5C70` · Yüksek `--pr-high` `#8A5300` · Acil `--pr-urgent` `#A82E1C`.
Renk **ikincil**; birincil gösterge 4 hücreli ölçü (dolu hücre sayısı = seviye, 1–4) + görünür metin etiketi (geniş ekran) / `aria-label`.

### 2.7 Kontrast (WCAG 2.2, hesaplanmış)
| Çift | Oran | Hedef |
|---|---|---|
| `--ink` / `--paper` `--surface` `--sunken` | 13.6 / 14.8 / 12.2 | ≥ 4.5 ✓ |
| `--ink-2` / paper, surface, sunken | 7.3 / 7.9 / 6.5 | ✓ |
| `--ink-3` / paper, surface, sunken | 5.3 / 5.7 / **4.7** | ✓ (sunken'da sınıra yakın; daha açık yok) |
| `--red` / paper, surface, sunken | 6.0 / 6.5 / 5.4 | ✓ |
| `--green` / paper, surface, sunken | 5.7 / 6.2 / 5.1 | ✓ |
| `--amber` / paper, surface, sunken | 5.6 / 6.0 / 5.0 | ✓ |
| `--accent` / paper, surface, sunken | 6.5 / 7.1 / 5.9 | ✓ |
| Beyaz / `--ink` `--red` `--green` `--amber` `--accent` (dolgulu düğme/segment) | 15.5 / 6.8 / 6.5 / 6.3 / 7.5 | ✓ |
| `--ink` / ders dolgusu (10 pigmentin hepsi, %16) | 11.6 – 12.3 | ✓ |
| `--ink-2` / ders dolgusu | 6.2 – 6.6 | ✓ |
| `--ink` / `--marker` | 10.6 | ✓ |
| Ders çubukları / `--surface` (grafik öğe ≥3:1) | en düşük hardal 3.5, diğerleri 4.8–6.8 | ✓ |
| `--rule-strong` / paper, surface | 3.2 / 3.5 | Girdi kenarlığı ≥3:1 ✓ |

Kurallar: renk **tek başına** bilgi taşımaz (şekil/metin eşlik eder); `--rule`, `--rule-faint` yalnız dekoratif ayraçta; metin hiçbir zaman `--ink-3`'ten açık olmaz; ders pigmenti metin rengi olarak kullanılmaz.

---

## 3. Tipografi

### Seçim ve gerekçe
| Rol | Yığın | Neden |
|---|---|---|
| **Başlık / büyük sayaç** | Serif sistem yığını: Iowan Old Style → Palatino Linotype → Palatino → Georgia → Noto Serif | Defter/gazete sesi; sistemde var (Windows'ta Palatino Linotype, Apple'da Iowan/Palatino, Android'de Noto Serif). Türkçe karakter (ğ ı İ ş ç ö ü) desteği tam. |
| **Gövde / UI** | Sistem sans: Segoe UI Variable → Segoe UI → system-ui → Roboto | Dosya ağırlığı 0, çevrimdışı PWA'da anında, her platformda yerel his. Karakteri gövde fontundan değil serif + mono + yerleşimden alır. |
| **Saat, tarih, sayaç, damga** | Mono sistem yığını: ui-monospace → Cascadia Mono → Consolas | Defter çizelgesindeki hizalı rakam; saatler sütunda düz dizilir (`tabular-nums`). |

**Neden Google Fonts yok?** Ağ bağımlılığı (çevrimdışı PWA'yı bozar), gizlilik (üçüncü taraf istek), ve "herkesin kullandığı Inter" riski. Sistem yığını bu üçünü de çözer. *İsteğe bağlı yükseltme* (Açık Sorular #6): self-host Source Serif 4 + IBM Plex Mono (ikisi de OFL, Türkçe destekli); `--font-serif/--font-mono` değişkenlerinin başına eklemek yeter, hiçbir bileşen değişmez.

### Ölçek (taban 15 px; `rem`)
| Token | px | Kullanım |
|---|---|---|
| `--fs-0` | 12 | Damga, saat etiketi, bölüm etiketi (en küçük; altı yok) |
| `--fs-1` | 13 | Yardımcı metin, takvim blok içi, düğme |
| `--fs-2` | 15 | Gövde |
| `--fs-3` | 17 | Satır başlığı (görev, ders adı) |
| `--fs-4` | 22 | Bölüm başlığı (h2) |
| `--fs-5` | 30 (mobil 26) | Sayfa başlığı (h1) |
| `--fs-6` | 40 (mobil 34) | Büyük sayaç (`.figure`, devamsızlık sayısı) |

- h1/h2 serif **bold**, `letter-spacing: -0.01em`; h3 sans semibold.
- **`text-transform: uppercase` kullanılmaz** (Türkçe i/İ sorunu). Damgalar zaten sabit büyük harf metindir (`DERS`, `REC`, `LAB`, `DİĞER`, `SON`).
- `<html lang="tr">` zorunlu (Frontend'e not): doğru yazım, tırnaklama ve sesli okuyucu için.
- Rakamlar: tarih/saat/sayaç her zaman `.mono` veya `.tnum`.

---

## 4. Aralık, ızgara, şekil

- **4 px taban:** `--sp-1…8` = 4, 8, 12, 16, 24, 32, 48, 72.
- **Köşe yarıçapı:** blok/damga/onay kutusu **0**; düğme/girdi **2 px**; açılır panel **4 px** (en büyüğü). Hiçbir yerde pill/dairesel kart yok.
- **Gölge yok.** Yalnız açılır panelde sert ofsetli iz (`--lift`: `2px 2px 0` %16 mürekkep) — baskı kaydırması gibi. Katmanlama çoğunlukla **1 px çizgiyle** yapılır.
- **Çizgi sistemi:** `--rule` (ayraç) → `--rule-strong` (kontrol / bölüm üst çizgisi) → `--ink` (panel çerçevesi).
- **Sayfa düzeni (masaüstü ≥ 960 px):** sol kenar çubuğu 208 px (yazı tabanlı gezinme) + içerik (en çok 1152 px). Liste ekranlarında içerik `.ledger` (marjin sütunu 72 px + gövde); form/okuma genişliği 640 px.
- **Gezinme:** metin tabanlı, ikonsuz. Aktif öğe: sol 3 px mürekkep çubuk + bold. Kenar çubuğunun tepesi "tarih yaprağı": büyük serif gün rakamı (fosforlu bantlı), altında ay ve haftanın günü.
- **Dokunma hedefi:** min 44 px (`--touch-min`); `@media (pointer: coarse)` altında düğme/girdi/segment otomatik büyür.

---

## 5. Bileşen kuralları

### 5.1 Takvim ızgarası
- **Hafta başı Pazartesi.** Gün sütunu başlığı: `Pzt 3` — mono, rakam bold; bugün: rakam `.today-mark` + sütun zemini `--today-wash`.
- **Zaman ekseni:** sol sütun `--hour-label-w` (48 px), saat etiketi mono 12 px, sağa yaslı, çizginin *üzerine* oturur. 1 saat = `--hour-h` (48 px; mobil 56 px) → 15 dk = 12 px.
- **Çizgiler:** tam saat `--rule`, yarım saat `--rule-faint` **noktalı**; dikey gün ayracı `--rule`. Izgara dış kenarı 1 px `--rule-strong`. Zemin `--surface`.
- **"Şimdi" çizgisi:** 2 px `--red`, solda 7 px kare uç (yuvarlak değil); yalnızca bugün sütununda.
- **Tüm gün şeridi** ızgaranın üstünde: etkinlikler (`.block--event`) ve saatsiz görev son tarihleri (`.block--due`); satır yüksekliği 24 px, taşarsa "+N" metin bağlantısı.
- **Saatli görev son tarihleri (B-10 netleşti):** Takvim saat ızgarasında, belirtilen saatte başlayan **varsayılan 30 dakikalık** ince kesikli blok (`.block--due`) olarak render edilir (örn. 14:00 son tarihi için 14:00–14:30 bloğu; içerik: `SON` damgası + görev başlığı + önem göstergesi). Görev bir zaman aralığı değil bir an olduğu için 30 dk varsayılan yükseklik okunabilirlik ve tıklama hedefi sağlar.
- **Çakışma:** yan yana eşit bölünür; en dar blok 56 px'e inmez (altında yatay kaydırma yerine "+N" tek blokta toplanır — Açık Soru #13).
- **Ay görünümü:** hücre min 104 px (`--month-cell-min-h`); gün numarası mono sol üst; en çok 3 satır blok (tek satır, ders: sol çubuk + saat + kısa ad), fazlası `+2` metni. Bugün: rakam `.today-mark`. Başka ayın günleri `--ink-3`.
- **Sol üst araç çubuğu:** `‹` `Bugün` `›` metin düğmeleri + segment `Gün | Hafta | Ay` (`.seg`) + dönem başlığı serif (`Ekim 2026`).

### 5.2 Ders oturumu bloğu (`.block`)
```
┌─┬───────────────────────────┐
│█│ 10:00–12:00               │   saat: mono 12, --ink-2
│█│ Matematik          [DERS] │   ad: sans 13 semibold; damga sağ üst/yanında
│█│ B-204                     │   yer: 12, --ink-2 (yükseklik elveriyorsa)
└─┴───────────────────────────┘
 ↑ 4px sol çubuk = ders pigmenti; dolgu = pigment %16
```
- **İçerik önceliği (yüksekliğe göre):** ≥ 72 px: saat + ad + damga + yer · 48–71 px: saat + ad + damga · 30–47 px: tek satır `ad · damga` · < 30 px (nadir): yalnız çubuk + `title`.
- **Tür damgaları** (şekille ayrışır; renkten bağımsız):
  - `DERS` — dolu mürekkep zemin, beyaz yazı (`.tag--lecture`)
  - `REC` — 1 px çerçeveli, boş (`.tag--recitation`). Tam adı "Recitation" liste/ayrıntıda yazılır; takvimde `REC`.
  - `LAB` — çift çerçeve (`.tag--lab`)
  - Özel/`other` — kesikli çerçeve, kullanıcının `label`'ı (en çok 6 karakter damgada; uzunsa kısaltılır, tam metin `title`)
- **Durum:**
  - *Süren oturum:* o an devam eden oturumlar (`status: 'inProgress'`) için `.block--in-progress` (sol şerit 6 px'e kalınlaşır, çerçeve belirginleşir, %24 dolgu ile ayırt edilir).
  - *Geçmiş oturumlar:* `Bekliyor` → kesikli çerçeve (`.block--pending`); `Gelmedi` → kırmızı iç çerçeve (`.block--absent`); `İptal` → çizili başlık + soluk (`.block--cancelled`); `Katıldı`/`Mazeretli` → blok normal kalır, ayrıntıda durum metni görünür (takvim sakin kalsın).
  - *Gelecek oturumlar:* durum taşımaz.
- Aynı dersin 3 slotu + REC + LAB = **5 ayrı blok**, aynı pigment, damgalar farklı (kabul kriteri #1 görsel olarak doğrulanabilir).

### 5.3 Görev satırı
```
 ☐  Rapor taslağını gönder                  Cum 14:00   ▮▮▮▯
    laboratuvar föyü ekte                    (mono)     önem
```
- Satır: min 44 px; `[onay kutusu .check]` · `[başlık + tek satır not]` · `[son tarih (mono)]` · `[.prio]`. Geniş ekranda `.prio`'nun yanında etiket metni ("Yüksek", `--fs-1`, `--ink-2`).
- Başlık sans 15, `--ink`; not 13, `--ink-2`, tek satır kısaltılır.
- **Son tarih metni** göreli+mutlak: `Bugün 14:00`, `Yarın`, `Cum 14:00`, `3 Kas`. Saat yoksa yalnız tarih.
- **Gecikmiş (belirgin ama bağırmayan):** sol kenarda 3 px `--red` çubuk + son tarih metni `--red` ve "2 gün gecikmiş" ifadesi. Başlık **kırmızı olmaz**, zemin boyanmaz, ikon/ünlem yok.
- **Tamamlanan:** onay kutusu dolu mürekkep, başlık üstü çizili `--ink-3`; listede "Tamamlananlar" bölümüne düşer (varsayılan kapalı), takvimde vurgusu kalkar.
- **Sıralama bölüm başlıkları** `.eyebrow`: `Gecikmiş`, `Bugün`, `Bu hafta`, `Sonra`, `Tarihsiz`, `Tamamlananlar`. Başlıkta sayı mono: `Gecikmiş · 2`.
- **Önem göstergesi** `.prio[data-level=1..4]` veya anlamsal `.prio[data-priority="low"|"medium"|"high"|"urgent"]`: Düşük 1, Orta 2, Yüksek 3, Acil 4 dolu hücre. Metin etiketi her zaman erişilebilir isimde (`role="img" aria-label="Önem: Yüksek"`). Acil'de ölçü kırmızı; ek ayrıştırma: dolu hücre sayısı.
- Eylem düğmeleri satırın sağında sürekli görünmez; satıra dokununca/odaklanınca ayrıntı paneli (`.sheet`) açılır. Hover-only eylem **yok** (mobilde erişilemez).

### 5.4 Devamsızlık satırı ve durum seçici
Spec ekran metni **aynen**: `Matematik: 3 devamsızlık (2 mazeretli)`; limit varsa `Matematik: 3 / 6 devamsızlık (2 mazeretli)`.

```
 3 │ Matematik: 3 / 6 devamsızlık (2 mazeretli)
 ┃ │ ▪▪▪▫▫▫   (hücre şeridi — süs, aria-hidden)
(.figure)  Ders 1 · Recitation 1 · Lab 1        işaretlenmemiş 2 oturum ▸
   (marjin)  ↑ bilgi amaçlı kırılım, --ink-2        ↑ .btn--text.t-warn
```
- **Marjin sütunu:** büyük `.figure` sayaç (devamsızlık sayısı) + dersin pigmentinde 4 px dikey çubuk. Gövde: tek satırlık ders adı + sayı metni **(erişilebilir tam cümle, ekranda asıl bilgi)**, altında çetele/hücre şeridi, altında tür kırılımı, sağda "işaretlenmemiş N oturum" bağlantısı (yalnız N>0; `--amber`).
- **Ders adı** serif bold 17; "`: 3 devamsızlık`" aynı satırda sans 15.
- **Parantez** yalnız mazeretli > 0 ise gösterilir (Açık Soru #1). Sayılar mono/tabular.
- **Çetele** (limit yoksa): her devamsızlık 1 çizgi, 5.'si çapraz. **Hücre şeridi** (limit varsa): limit kadar kare, dolu = sayılan devamsızlık. Eşikler (Açık Soru #4): kalan hak 1 → `--warn` (amber); limit aşıldı/doldu → `--over` (kırmızı) + metne "limit aşıldı"/"limit doldu" eklenir (renk tek başına değil).
- **Mazeretli sayacı çeteleye/hücreye girmez** (sayılmıyor; yalnız parantezde). 
- **Satır açılınca** (disclosure, `aria-expanded`): geçmiş oturum listesi, yeni → eski. Her oturum satırı `.ledger__row`: marjin = tarih (mono `Pzt 12.10`), gövde = damga + saat + yer, sağda **durum seçici**.
- **Durum seçici** = `.seg` radiogroup: `Katıldı | Gelmedi | Mazeretli | İptal`. Seçili seçenek anlamsal renkle dolar (yeşil/kırmızı/amber/gri), beyaz yazı. Mobilde seçici satırın altına iner ve tam genişlik olur (4 eşit parça, her biri ≥ 44 px yüksek).
- Hiç seçili olmayan = `Bekliyor` (geçmişte, kesikli çerçeveli satır + "işaretlenmemiş" metni). İşareti geri alma biçimi: Açık Soru #2.
- **Gelecek oturum:** seçici yerine düz metin `Henüz yapılmadı` (`--ink-3`) ve segment `disabled`; gizlenmez ki "neden yok?" sorusu doğmasın.
- Sayaç değişince `aria-live="polite"` bölgesi güncel cümleyi okur.

### 5.5 Bugün ekranı
Tek `.ledger`; marjin sütunu = saat (`09:00`), gövde = oturum/etkinlik satırı. Sıra: (1) başlık: serif `Cuma, 30 Ekim` (gün rakamı `.today-mark`), (2) *İşaretlenmemiş dersler* uyarısı (varsa; amber, tek satır + bağlantı), (3) bugünün programı zaman sırasıyla, (4) *Gecikmiş* ve *Yaklaşan* görevler (görev satırı bileşeni). Boş bölümler başlığı bile göstermez.

### 5.6 Formlar ve paneller
- Masaüstünde ayrıntı/form `.sheet` sağdan 420 px'lik panel; mobilde **tam ekran** (alt çubuğun üstünü kaplar, üstte `Vazgeç` / `Kaydet` metin düğmeleri). Köşe yarıçapı sıfır, mobilde üst kenar çizgisi.
- Etiketler üstte (`.field__label`), yardım metni altta; hata metni kırmızı **ve** kalın, girdinin kenarlığı 2 px kırmızı (renk dışı ipucu).
- Silme: `.btn--danger` yalnız onay adımında; ilk düğme `.btn--quiet`.
- Ders formundaki renk seçici: 10 pigmentlik kare örnekler (24 px, 44 px dokunma alanı); seçili olan 2 px mürekkep çerçeve + tik (`.check` benzeri CSS tik). Sadece renkle değil, her örneğin `aria-label`'ı pigment adı ("Kiremit").

---

## 6. Boş durumlar
Düz yazı + tek eylem; illüstrasyon/ikon yok. Çizgili "boş defter sayfası" görünümü (`.empty`, kesikli çerçeve). Ton: kısa, sakin, suçlamayan; ünlem yok.

| Yer | Başlık | Metin | Eylem |
|---|---|---|---|
| Bugün (hiçbir şey yok) | Bugün sayfa boş. | Ders, etkinlik ya da görev yok. | `Etkinlik ekle` · `Görev ekle` |
| Takvim (gün/hafta boş) | — (ızgara olduğu gibi kalır) | Boş ızgara yeterli; üstte hiçbir mesaj yok. | — |
| Görevler | Yapılacak bir şey yok. | Yeni bir görev eklediğinde önem ve son tarihe göre sıralanır. | `Görev ekle` |
| Görevler (filtre sonucu boş) | Bu filtrede görev yok. | | `Filtreyi temizle` |
| Dersler | Henüz ders eklenmedi. | Önce dersi, sonra haftalık oturumlarını (Ders, Recitation, Lab) ekle. | `Ders ekle` |
| Ders (slot yok) | Bu derse oturum eklenmedi. | Oturum eklenene kadar takvimde görünmez ve devamsızlık sayılmaz. | `Oturum ekle` |
| Devamsızlık (ders yok) | Takip edilecek ders yok. | Devamsızlık, derslere göre tutulur. | `Ders ekle` (Dersler'e gider) |
| Devamsızlık (ders var, geçmiş oturum yok) | Henüz geçmiş oturum yok. | Dönem başladığında oturumlar burada listelenir. | — |
| Devamsızlık (işaretlenmemiş yok) | Her şey işaretli. | | — |

---

## 7. Mobil davranış (360 px hedef)
- **Gezinme:** alt çubuk `--tabbar-h` 56 px, **yalnız metin** (ikonsuz), 5 sekme: `Bugün · Takvim · Görevler · Devamsızlık · Dersler`. Aktif sekme: üstte 3 px mürekkep çizgi + bold. Yedekleme (JSON) ekranı başlıktaki `Veri` metin bağlantısında (Açık Soru #12).
- **Kenar çubuğu yok**; tarih yaprağı sayfa başlığına iner.
- **Takvim:**
  - *Gün:* varsayılan görünüm (≤ 639 px). Tam genişlik bloklar, saat 56 px.
  - *Hafta:* 640 px altında **ajanda listesi** (gün başlığı + o günün blokları, `.ledger` biçiminde, marjin = saat). Yedi sütun 360 px'e sığmaz; yatay kaydırma kullanılmaz. ≥ 640 px'te gerçek 7 sütun, 640–959 px arası hafta sütunu min 88 px, gerekirse yatay kaydırma.
  - *Ay:* 7×N hücre, hücre ≥ 44 px kare; içinde yalnız gün rakamı + en çok 3 küçük kare işaret (ders = dolu pigment karesi, etkinlik = çerçeveli kare, görev = kesikli kare). Gün seçilince ızgaranın altında o günün listesi açılır.
- **Devamsızlık seçici:** satırın altında tam genişlik 4'lü segment (≥ 44 px).
- **Formlar:** tam ekran; klavye açılınca `Kaydet` düğmesi görünür kalır (`position: sticky; bottom: 0` ile çubuk).
- Yatay taşma yasak: 360 px'te `overflow-x` oluşmamalı; uzun ders adı `.truncate`/`.clamp-2`.
- Güvenli alan: alt çubuk `padding-bottom: env(safe-area-inset-bottom)`.

### 7.1 Yazdırılabilir Ders Programı (`@media print`)
Kullanıcı haftalık ders programını veya ajandasını kağıda dökmek istediğinde (`Ctrl+P` / Yazdır), arayüz otomatik olarak mürekkep tasarruflu basılı çizelgeye dönüşür (`src/styles/base.css` §13):
- **Gizlenen öğeler:** `.nav`, `nav`, `.no-print`, `.scrim`, `.sheet`, `.btn`, `.seg`, `.filter-bar`, `.toolbar` ve sekme/diyalog kabukları `display: none !important` ile tamamen gizlenir.
- **Yalnızca baskıda görünen öğeler:** `.print-only` sınıfı ekran görünümünde `display: none`, `@media print` altında `display: block !important` olur (ör. basılı sayfa üst başlığı/dönem bilgisi).
- **Sayfa ve mürekkep ekonomisi:** `@page { size: A4 landscape; margin: 10mm; }`. Sayfa zemini saf beyaz (`#FFFFFF`), metinler net siyah (`#000000`), tüm kenarlıklar `1px solid #000000` olur.
- **Tam genişlikli tek sütun kabuk:** `.app-shell`, `.app-main` ve `.container` `display: block !important; width: 100% !important` olarak sıfırlanır.
- **7 sütunlu haftalık ızgara:** `.cal-week-grid` baskıda `grid-template-columns: repeat(7, 1fr) !important` ile 7 günü yan yana korur. Ders blokları (`.block`) ve satırlar (`.ledger__row`) `break-inside: avoid` ile sayfa geçişlerinde bölünmez; blok iç dolgusu beyaz kalırken sol `4px` ders şeridi ve damga şekilleri korunur.

---

## 8. Erişilebilirlik
- Kontrast tablosu §2.7; metin için en düşük oran 4.7:1, büyük/grafik öğe ≥ 3:1.
- **Renk tek başına bilgi taşımaz:** damgalar şekille, önem sayı/ölçüyle, durum metinle, gecikme "gecikmiş" ifadesiyle.
- **Odak:** her etkileşimli öğede 2 px `--accent` halka + 2 px ofset (`:focus-visible`). Halka kaldırılamaz.
- **Klavye:** takvim blokları `button`/`a` olmalı (tabbable); segment `radiogroup` (ok tuşları); `Esc` panel kapatır. Odak tuzağı yalnız modal/tam ekran formda.
- **Okuyucu metni:** takvim bloğu `aria-label`: "Matematik, Recitation, 10:00–12:00, B-204, Gelmedi". Devamsızlık cümlesi gerçek metin olarak DOM'da (görseller `aria-hidden`).
- **Hareket:** yalnız 80–160 ms renk geçişi; `prefers-reduced-motion`'da sıfırlanır.
- **Metin boyutu:** `rem` tabanlı; tarayıcı yazı boyutu büyütülünce düzen bozulmaz (takvim blokları `min-height` değil içerik önceliği kuralıyla davranır).
- `<html lang="tr">`; `<meta name="theme-color" content="#F3F0E7">` (PWA).
- Min dokunma hedefi 44 px (kural: `--touch-min`).

---

## 9. "Neden AI gibi görünmüyor?" kontrol listesi
Denetçi ve Frontend her ekranda bunu işaretler. Hepsi "Evet" olmalı.

**Yasaklılar (TEAM.md) — hiçbiri yok:**
- [ ] Mor / mavi-mor gradyan yok; sayfada **hiç gradyan yok** (hatta çizgi dolgu/hatch yok).
- [ ] Cam/blur (`backdrop-filter`) yok.
- [ ] Aşırı yuvarlak kart yok: en büyük yarıçap 4 px; bloklar 0.
- [ ] Yumuşak gölge yığını yok: gölge yok, tek sert ofsetli iz yalnız panelde.
- [ ] Başlıklarda emoji/ikon yok; ikon seti hiç kullanılmıyor (durumlar metin/şekil).
- [ ] Gradient metin yok; renkli metin yalnız anlamsal ve düz renk.
- [ ] "Sparkle"/yıldız ikonları, "AI ile planla" tarzı süs yok.
- [ ] Inter + beyaz kart + mor buton üçlüsü yok: serif başlık + sistem sans + mono; zemin krem, buton mürekkep rengi.
- [ ] Simetrik "özellik kartı" ızgarası yok: ana yapı **liste/çizelge** (`.ledger`, takvim ızgarası); eşit kartlar yok.
- [ ] Dekoratif blob/şekil yok.

**Olumlu kontrol (kimlik gerçekten uygulanmış mı?):**
- [ ] Liste ekranları marjin sütunu + kırmızı kenar çizgisiyle mi çizilmiş?
- [ ] Ders türü damgası şekille ayrışıyor mu (dolu / çerçeveli / çift çerçeveli / kesikli)?
- [ ] Devamsızlıkta çetele/hücre şeridi ve cümle birlikte mi?
- [ ] "Bugün" yalnız fosforlu bantla mı işaretli (ve başka yerde sarı yok)?
- [ ] Kırmızı yalnızca gecikmiş / Gelmedi / Acil / silme / şimdi çizgisi için mi?
- [ ] Rakamlar hizalı (mono/tabular) mı? Hiyerarşi yalnız boyut+ağırlıkla mı kurulmuş, "kalın renkli başlık yığını" yok mu?
- [ ] Her ekranda tek net odak var mı (başlık → ilk satır), dekoratif boşluk değil bilgi mi dolduruyor?
- [ ] Başlıkta ünlem/süslü slogan, "Merhaba 👋" tarzı karşılama yok mu? (Metinler sade, Türkçe, kısa.)
- [ ] Boş durumlar düz yazıyla mı, tek eylemle mi?

---

## 10. Frontend için notlar
- `src/main.tsx` içinde `import './styles/base.css'` (base zaten `tokens.css`'i içe aktarır). Vite şablonundaki `src/index.css` ve `src/App.css` kaldırılmalı/içi boşaltılmalı; çakışırlar (bu benim yazma alanım dışı, Müdür'e not).
- `index.html`: `<html lang="tr">`, `theme-color` = `#F3F0E7`.
- Ders rengi atama: `style={{ '--c': 'var(--course-3)' }}`; bloğun `.block` sınıfı geri kalanı halleder.
- Hazır sınıflar (base.css): `.ledger/.ledger__row/.ledger__margin/.ledger__body`, `.tag(--lecture|--recitation|--lab|--other|--due)`, `.block(--event|--due|--pending|--cancelled|--absent|--in-progress)`, `.btn(--quiet|--danger|--text|--sm)`, `.field/.input/.select/.textarea/.check`, `.seg/.seg__opt[data-status]`, `.prio[data-level|data-priority]`, `.tally/.cells`, `.sheet/.scrim`, `.empty`, `.eyebrow`, `.today-mark`, `.figure`, yerleşim: `.stack .row .cluster .grow .truncate .clamp-2 .sr-only .container`.
- Takvim ızgarası, kenar çubuğu, alt çubuk gibi bileşene özel CSS Frontend'in dosyalarında; yalnız `tokens.css` değişkenlerini kullanmalı.

---

## 11. Açık Sorular
Şartnamede belirsiz bulduğum ve tasarımı etkileyen noktalar (varsayımım yanında):

1. **Mazeretli 0 iken** metin "Matematik: 3 devamsızlık" mı, yoksa "Matematik: 3 devamsızlık (0 mazeretli)" mi? *Varsayım:* parantez yalnız >0 ise. Ayrıca limit formatı: "3 / 6 devamsızlık (2 mazeretli)" — spec'te sadece "3 / 6" yazıyor; tam cümle düzeni bu mu?
2. **İşareti geri alma:** `Katıldı/Gelmedi/Mazeretli/İptal` seçildikten sonra `Bekliyor`'a dönülebilir mi? `Bekliyor` seçilebilir bir seçenek değil (spec: "işaretlenmemiş"). *Önerim:* seçili seçeneğe tekrar dokunmak işareti kaldırır + küçük `Temizle` metin düğmesi. Domain bunu `attendance` kaydını silerek mi çözecek?
3. **Gelecek oturumun `İptal`'i:** "Gelecekteki oturumlar işaretlenemez" kuralı `cancelled` için de geçerli mi? Önceden duyurulan tatil/iptali girmek meşru bir ihtiyaç. *Varsayım:* tamamen kilitli.
4. **Limit eşikleri:** "3 / 6" iken 6'ya ulaşınca (6/6) durum "limit doldu" (uyarı) mı, yoksa yalnız 7'de "aşıldı" mı? *Önerim:* kalan hak 1 → amber, 6/6 → kırmızı "limit doldu", >6 → kırmızı "limit aşıldı". Yoksa görsel eşik tanımlanmamış kalıyor.
5. **Görev son tarihi (B-10 karara bağlandı):** Saatsiz son tarihler takvimde "tüm gün şeridinde" tek satır kesikli blok, saatli son tarihler ise takvim saat ızgarasında son tarihin saatinde başlayan **varsayılan 30 dakikalık ince kesikli blok** (`.block--due`) olarak gösterilir. Tamamlanan görevler takvimde gizlenir.
6. **Font self-host onayı:** Sistem yığını varsayılan. Self-host Source Serif 4 + IBM Plex Mono eklensin mi? (paketi/dosyayı ben ekleyemem — `public/` benim alanım değil; onaylanırsa Frontend/Müdür dosyaları koyar, ben `@font-face`'i `tokens.css`'e yazarım.)
7. **Karanlık tema** v0.1'de kapsam dışı bıraktım (şartnamede yok). İstenirse ayrı bir token seti gerekir; ders pigmentleri koyu zeminde yeniden hesaplanmalı (şu anki değerler koyuda 2.2–3.2:1, yetersiz).
8. **Etkinlik rengi:** Etkinlik `color` alanı serbest hex mi, yoksa 10 pigmentlik palet mi? *Önerim:* palet (kontrast garantisi); serbest renk seçici kontrastı bozabilir.
9. **Ders sayısı 10'dan çok olursa** pigmentler başa dönecek; aynı pigmentte iki ders çakışabilir. Kabul edilebilir mi, yoksa 12–14 renge çıkarayım mı?
10. **Özel (`other`) tür etiketi** uzunluğu: damgada 6 karaktere kısaltma kabul mü? (Örn. "Seminer" → "SEMİNE" kötü; *önerim:* `label` en çok 6 karakter olsun ya da damga yerine ilk 3 harf + tam metin tooltip.)
11. **Toplu işaretleme:** dönem ortasında uygulamaya girilmişse yüzlerce işaretlenmemiş geçmiş oturum çıkabilir. "Hepsini Katıldı yap" gibi bir toplu eylem spec'te yok (scope creep olur) ama kullanılabilirlik riski; Müdür karar versin.
12. **Gezinme sayısı:** Spec 6 alan sayıyor (Bugün, Takvim, Görevler, Dersler, Devamsızlık, Veri/yedek). Mobilde 5 sekme + `Veri` başlıkta önerdim. Devamsızlık ayrı sekme mi, Dersler içinde sekme mi olsun? (Spec 1.4 "devamsızlık ekranı" diyor → ayrı bıraktım.)
13. **Çakışan oturumlar:** farklı derslerin aynı saate denk gelmesi mümkün (spec bir kısıt koymuyor). Çakışma yan yana dilimlenecek; 3+ çakışmada okunurluk için "+N" kuralı yeterli mi?
14. **Dönem sonrası/öncesi** (validFrom/validTo dışı) takvimde slot hiç çizilmiyor — doğru anladım mı? Görsel olarak "dönem bitti" göstergesi (örn. ders sayfasında) gerekir mi?
15. **Tatil günleri:** `İptal` oturum başına işaretleniyor; toplu tatil tanımı spec'te yok. Takvimde ayrı bir "tatil" öğesi (tür) beklenmiyor, doğru mu?
