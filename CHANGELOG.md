# CHANGELOG (USTA Gelişim ve Sürüm Günlüğü)

USTA platformunun iskelet kurulumundan kararlı sürüme giden kronolojik sürüm geçmişi ve yapılan geliştirmeler aşağıda listelenmiştir.

---

## [1.0.0] - Stable (Kararlı Sürüm)

### Değişiklikler

- **Single-Call Kompakt Yayınlama Motoru:** Claude'un 4096 output token limitine takılmasını önlemek adına iki aşamalı sequential akış iptal edilerek tek çağrılı kompakt sisteme geçildi. 1500-1800 kelime sınırları prompt seviyesinde dikte edilerek kesintisiz üretim sağlandı.

---

## [0.9.0-beta] - Beta Sürümü

### Değişiklikler

- **Faz Geçiş Hafıza Kaybı (State Persistence) Onarımı:** Kullanıcı DISCOVER fazını tamamlayıp DESIGN fazına geçerken sistemin "Fikir tanımlanmadı" hatası vermesine sebep olan yol uyumsuzluğu giderildi. `project-memory.json` ve `idea.md` yolları `path.normalize()` ile Windows uyumlu hale getirilerek faz geçiş köprüleri onarıldı.
- **Faz Tetikleyicisi Kilit Çözümü:** `Raporu onayla ve PUBLISH fazına geç` butonunun frontend ve backend üzerindeki state makinesi kilidi kırıldı. `publish.ts` rotasında `current_phase: "PUBLISH"` güncellemesi eklenerek sistemin tekrar `EXECUTE` fazına dönen sonsuz döngüsü engellendi.

---

## [0.5.0-alpha] - İlk Altyapı İskeleti

### Değişiklikler

- **Monorepo Kurulumu:** TypeScript monorepo yapısı 4 bağımsız paket (`discover`, `design`, `execute`, `publish`) ve 1 CLI/Orkestratör (`orchestrator`) ile kuruldu.
- **API Entegrasyonları:** Express API sunucusu (`apps/api`) ve React Vite kullanıcı arayüzü (`apps/web`) oluşturuldu.
- **Sağlayıcı Katmanı:** Anthropic Claude (Messages API), OpenAI ve Ollama entegrasyonlarını sağlayan Provider factory kuruldu.
- **Birim Testleri:** Orkestratör ve modül mantığının kararlılığını test eden 63 adet birim testi entegre edildi.
