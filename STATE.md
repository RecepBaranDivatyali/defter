# Proje Durumu (STATE) — Defter: Üniversite Ders Takip

## Özet
- Uygulama: **Defter: Üniversite Ders Takip** (`com.defter.planner` · slug: `defter`)
- Teknoloji: Vite + Capacitor (Android + iOS) · Kod kökü: `Kendi\planner`
- Güncel Sürüm: **v1.0.2 (kod 3)** · Durum: **Kapalı Beta**
- Web: Vercel canlıda 🟢 (`https://defter-six-gamma.vercel.app`) · GitHub: `https://github.com/RecepBaranDivatyali/defter`
- Mağazalar: Google Play Kapalı Beta 🟢 (`https://play.google.com/apps/testing/com.defter.planner`) · Apple App Store 🟡 (v1.0.2 build 1 App Store Connect'e yüklendi, inceleme gönderimi bekliyor) · Huawei AppGallery (—) · Portföy APK: `defter.apk` (3.3 MB)
- Otomasyon: `npm run release:android`, `release:android:bump`, `release:android:hq` (`build_release.ps1`) ve `.github/workflows/deploy-ios.yml` mevcut

## Aktif Görev
AKTIF_GOREV: yok
SOHBET_ROLU: yok

## Sohbetler Arası Devir (Kaldığımız Yerler)
- **Geliştirici:** v1.0.2 düzeltmeleri tamamlandı; açık kritik hata yok. Sıradaki işler: çift dil (EN varsayılan + TR) kontrolü ve test geri bildirimleri.
- **Pazarlama:** Kapalı betadan açık yayına geçiş için EN (varsayılan) + TR vitrin metinleri (`store-metadata.json`) ve üniversite öğrenci büyüme planı hazırlanacak.
- **Yayınlayıcı:** Vercel (`https://defter-six-gamma.vercel.app`) canlıya alındı ve Genel Müdürlük'e bildirildi. GitHub reposu (`RecepBaranDivatyali/defter`) açıldı, 5 iOS secret'ı yüklendi ve v1.0.2 (build 1) App Store Connect'e yüklendi. Sırada: App Store Connect'ten vitrin bilgilerini girip incelemeye göndermek, Huawei AppGallery ilk yayını ve Google Play production geçişi.

## Bilinen Sorunlar
- Bilinen açık P0 sorun yok.

## Son Değişiklikler
- 2026-12-10: Defter iOS v1.0.2 (build 1) GitHub Actions (`deploy-ios.yml`) ile başarıyla derlenip App Store Connect'e yüklendi.
- 2026-12-10: Defter Vercel'e yayınlandı (`https://defter-six-gamma.vercel.app`), Genel Müdürlük portföyüne eklendi ve GitHub reposu (`RecepBaranDivatyali/defter`) oluşturuldu.
- 2026-12-05: Üç sohbet kural kitapçığı (`AGENTS.md`), `STATE.md` ve `BACKLOG.md` standardı kuruldu.
- 2026-11-25: Defter v1.0.2 (kod 3) Google Play kapalı betaya yüklendi; Vercel web dağıtımı ve Mac'siz iOS CI otomasyonu kuruldu.
