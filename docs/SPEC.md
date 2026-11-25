# Planner – Ürün Şartnamesi (v0.1)

Kişisel kullanım öncelikli, ileride yayınlanabilir bir **takvim + görev + ders/devamsızlık** uygulaması.
Platform: Web (PWA), Vite + React + TypeScript. Veri: tarayıcıda yerel (localStorage/IndexedDB),
`storage` katmanı arkasında soyutlanmış olmalı (ileride bulut/hesap eklenebilsin). Dil: Türkçe arayüz (i18n'e hazır: metinler tek dosyada).

## 1. Modüller

### 1.1 Takvim (Google Takvim benzeri)
- Görünümler: Gün, Hafta, Ay. Bugüne git, ileri/geri.
- Üç tür öğe aynı takvimde: **Etkinlik** (gerçek hayat), **Ders oturumu**, **Görev son tarihi** (due).
- Etkinlik: başlık, başlangıç/bitiş, tüm gün, renk, not, (opsiyonel) tekrar: yok/günlük/haftalık/aylık.

### 1.2 Görevler
- Alanlar: başlık, not, **önem derecesi** (Düşük / Orta / Yüksek / Acil), **son tarih (en geç ne zamana kadar)**, tamamlandı.
- Liste görünümü: önem + son tarihe göre sıralama/filtre (bugün, bu hafta, gecikmiş, tamamlanan).
- Gecikmiş görevler belirgin ama bağırmayan şekilde gösterilir.
- Son tarihi olan görevler takvimde de görünür.

### 1.3 Dersler
- **Ders (Course)**: ad, renk, (opsiyonel) kod, (opsiyonel) izin verilen devamsızlık limiti.
- **Ders oturumu şablonu (Slot)**: bir derse bağlı; **tür: Ders / Recitation / Lab (veya özel)**, haftanın günü, saat aralığı, yer, geçerli olduğu dönem (başlangıç–bitiş tarihi).
  Aynı dersin haftada birden fazla slotu olabilir (ör. Matematik: Pzt 2 saat, Çar 2 saat, Cum 2 saat; ayrıca Recitation ve Lab ayrı slotlar).
- Takvimde her slot kendi türüyle (Ders/Recitation/Lab) etiketli ayrı görünür.

### 1.4 Devamsızlık takibi (kritik kural)
- Geçmişteki her ders oturumu (slot × tarih) için durum işaretlenir:
  `Katıldı` · `Gelmedi` · `Mazeretli` · (işaretlenmemiş = `Bekliyor`, sadece geçmiş için uyarı gösterir).
- **Devamsızlık DERS bazında toplanır**, slot/tür bazında değil: Matematik'in dersi + recitation + lab devamsızlıkları tek sayaçta birleşir.
- Sayım kuralı:
  - `Gelmedi` → devamsızlığa **sayılır**.
  - `Mazeretli` → devamsızlığa **sayılmaz**, ama ayrıca parantez içinde gösterilir.
  - Ekran metni: **"Matematik: 3 devamsızlık (2 mazeretli)"**. Limit tanımlıysa: "3 / 6".
- Devamsızlık ekranında: ders başına özet + tür kırılımı (ders/recitation/lab, bilgi amaçlı) + geçmiş oturumların listesi (durumu düzenlenebilir).
- İşaretlenmemiş geçmiş oturumlar için "işaretlenmemiş N oturum" bağlantısı.
- Tatil/iptal edilen oturum: `İptal` durumu → hiçbir sayaca girmez.
- Gelecekteki oturumlar işaretlenemez.

### 1.5 Genel
- Bugün ekranı: bugünün dersleri, etkinlikleri, yaklaşan/gecikmiş görevler, işaretlenmemiş dersler.
- Veri dışa/içe aktarma (JSON) – yedekleme için.
- Çevrimdışı çalışır (PWA).

## 2. Veri modeli (özet)
```ts
Course { id, name, code?, color, absenceLimit? }
Slot   { id, courseId, kind: 'lecture'|'recitation'|'lab'|'other', label?, weekday(0-6), start 'HH:mm', end 'HH:mm', location?, validFrom 'YYYY-MM-DD', validTo 'YYYY-MM-DD' }
Attendance { slotId, date 'YYYY-MM-DD', status: 'attended'|'absent'|'excused'|'cancelled', note? }   // anahtar: slotId+date
CalEvent { id, title, start ISO, end ISO, allDay, color?, notes?, recurrence? }
Task   { id, title, notes?, priority: 'low'|'medium'|'high'|'urgent', due ISO?, done, doneAt? }
```
Devamsızlık hesabı **saf fonksiyonlar** halinde `src/domain/` içinde, birim testli olmalı.

## 3. Kabul kriterleri (Denetçi/QA bunlara göre sınar)
1. Matematik'e 3 slot (2'şer saat) + 1 recitation + 1 lab eklenince takvimde 5 ayrı şablon görünür; devamsızlık ekranında tek "Matematik" satırı vardır.
2. Bir dersi `Gelmedi` → sayaç +1; aynısını `Mazeretli` yapınca sayaç −1, mazeretli sayısı +1.
3. Recitation'a `Gelmedi` → Matematik sayacı artar.
4. Gelecek tarihli oturum işaretlenemez.
5. Görev: önem + son tarih ile eklenir, sıralanır, tamamlanınca listeden/vurgudan çıkar; son tarihi takvimde görünür.
6. Sayfa yenilenince tüm veri korunur. JSON dışa aktar → temiz tarayıcıda içe aktar → aynı veri.
7. Dönem (validFrom/validTo) dışındaki tarihlerde oturum üretilmez / sayılmaz.
8. Mobil (360px) ve masaüstünde kullanılabilir.
