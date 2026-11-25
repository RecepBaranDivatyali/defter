# Ajan Ekibi ve Orkestrasyon

## Roller
| Rol | Sorumluluk | Yazabileceği alan |
|---|---|---|
| **Müdür (Orkestratör)** | Şartnameyi sahiplenir, işi böler, sırayı belirler, çatışmaları çözer, her teslimi denetçiden geçirmeden "bitti" saymaz. | `docs/` |
| **Tasarımcı** | `docs/DESIGN.md` + `src/styles/` (tokenlar, global CSS). Görsel kimlik. | `docs/DESIGN.md`, `src/styles/` |
| **Mimar/Domain** | Tipler, saf iş mantığı (devamsızlık, oturum üretimi, görev sıralama), storage soyutlaması, testler. | `src/domain/`, `src/storage/` |
| **Frontend** | Ekranlar ve bileşenler; domain'i kullanır, iş mantığını kopyalamaz. | `src/components/`, `src/screens/`, `src/App.tsx`, `src/main.tsx` |
| **Denetçi (Eleştirmen)** | Her teslimi şartname + tasarım belgesine göre sorgular; bulguları `docs/reviews/` altına yazar. Kodu **düzeltmez**, sadece bulgu yazar. | `docs/reviews/` |
| **QA** | Kabul kriterlerini testlere/çalıştırarak doğrular, regresyon arar. | `src/**/*.test.ts(x)`, `docs/reviews/qa-*.md` |

## Akış
1. Müdür → Tasarımcı + Mimar **paralel** (yazma alanları ayrık).
2. Denetçi, ikisinin çıktısını sorgular (şartnameyle çelişki, eksik edge-case, "AI görünümü" kontrolü).
3. Müdür bulguları ilgili ajana geri gönderir; ajan düzeltir veya gerekçeyle itiraz eder.
4. Frontend, onaylı tasarım + domain ile ekranları kurar.
5. Denetçi + QA son tur. Açık kritik bulgu kalmadan teslim yok.

## Kurallar (herkes için)
- **Birbirinin alanına yazma.** Sorun varsa Müdür'e bildir.
- **Sorgulayıcı ol:** Belirsiz/çelişkili bir şey varsa varsayma, soru ya da bulgu olarak yaz.
- Şartname dışı özellik ekleme (scope creep) – öneri olarak yaz.
- Devamsızlık sayım kuralı kutsaldır: `absent` sayılır, `excused` sayılmaz ama ayrıca gösterilir, `cancelled` hiçbirine girmez; **ders (course) bazında** toplanır.
- Tarihler `YYYY-MM-DD` yerel tarih olarak işlenir; saat dilimi kaymasına dikkat (UTC dönüşümüyle gün kaydırma yok).

## Tasarım yönergesi (kullanıcıdan gelen sert kural)
**"AI tasarımı" gibi görünmeyecek.** Yasaklılar: mor-mavi gradyanlar, her şeyde cam/blur efekti, aşırı yuvarlak kartlar + yumuşak gölge yığını, her başlığa emoji/ikon, gradient metin, parıldayan "sparkle" ikonları, jenerik Inter + beyaz kart + mor buton görünümü, simetrik "özellik kartı" ızgaraları, anlamsız dekoratif blob'lar. 
Bunun yerine: net bir fikri olan, el yapımı hissi veren, bilgi yoğunluğuna saygılı, tipografi odaklı (editoryal / defter-ajanda / yoğun planlayıcı gibi) bir kimlik; sınırlı ve bilinçli renk paleti; gerçek hiyerarşi.
