# FUTURE WORK (Geliştirici Yol Haritası ve Yapılacaklar)

Bu doküman, USTA projesini devralacak sonraki insan geliştiriciler ve yapay zeka (AI) ajanları için nesnel bir yol haritası ve yapılacaklar (To-Do) listesi sunmaktadır.

---

## 🗺️ Kısa ve Orta Vadeli Geliştirme Yol Haritası

### 1. AcaVibe PubMed API Entegrasyonu (En Kritik Adım)
*   **Mevcut Durum:** [literature-gap.ts](file:///c:/Users/gzmta/OneDrive/Desktop/USTA/packages/discover/src/literature-gap.ts) altındaki `AcaVibeHook` sınıfı tamamen statik mock veri üretmektedir.
*   **Gelecek Çalışma:** AcaVibe'ın gerçek HTTP API endpoint'leri bağlanarak PubMed üzerinde canlı literatür taraması yapılması sağlanmalıdır.
*   **Yapılacaklar:**
    - [ ] AcaVibe API bağlantısı için çevre değişkeni (`ACAVIBE_API_KEY`) desteği eklenmesi.
    - [ ] `findGap` fonksiyonunda `fetch` / `axios` çağrısı ile gerçek makale başlıklarını, DOI'lerini ve özetlerini getiren servis katmanının yazılması.
    - [ ] Hatalı API durumlarında (rate-limiting veya 404) mock veriye dönen "Graceful Fallback" mekanizmasının entegrasyonu.

### 2. Fazlar Arası Literatür Köprüsü (Hafıza Bütünlüğü)
*   **Mevcut Durum:** DISCOVER fazında AcaVibe'dan alınan `seed_papers` verisi `project-memory.json`'a yazılmamakta ve DESIGN fazına aktarılamamaktadır. Bu durum DESIGN fazında yapay zekanın uydurma kaynaklar üretmesine yol açmaktadır.
*   **Gelecek Çalışma:** AcaVibe çıktısının tüm fazlara taşınması.
*   **Yapılacaklar:**
    - [ ] `@nokta/orchestrator` paketindeki `ProjectMemorySchema` Zod şemasına `seed_papers: z.array(SeedPaperSchema)` alanının eklenmesi.
    - [ ] `discover.ts` rotasında `formulateResearchQuestion` sonucundan dönen `seed_papers` verisinin `ContextManager` ile `project-memory.json` hafızasına yazılması.
    - [ ] `design.ts` rotasındaki prompt oluşturucunun bu `seed_papers` dizisini AI modeline besleyerek modelin uydurma kaynak üretmesini engellemesi.

### 3. Ölçek (Scale Recommender) ve Anket (Survey) Modüllerinin Geliştirilmesi
*   **Mevcut Durum:** DESIGN fazında `survey_url` ve `selected_scales` alanları genellikle boş veya mock olarak dönmektedir.
*   **Gelecek Çalışma:** Harici anket form oluşturucu (Google Forms/Qualtrics API) ve ölçek veritabanı bağlantısı.
*   **Yapılacaklar:**
    - [ ] Ölçek önerileri için `ScaleModuleHook` implementasyonunun gerçek bir tıp/diş hekimliği ölçek veritabanına bağlanması.
    - [ ] Yapay zekanın tasarladığı anket sorularını otomatik olarak Google Forms API üzerinden canlı forma dönüştürüp linkini `survey_url` olarak döndüren bir modül geliştirilmesi.

### 4. Çoklu Dosya Çıktı Desteği ve İnceleme (Audit) Geliştirmeleri
*   **Mevcut Durum:** `publish` fazında tek bir `manuscript.md` çıktısı üretilmekte ve basit atıf/LaTeX kontrolleri yapılmaktadır.
*   **Gelecek Çalışma:** Dergi format şablonları ve tam denetim raporu.
*   **Yapılacaklar:**
    - [ ] Çıktı formatları arasına PDF, DOCX ve LaTeX zip arşivi seçeneklerinin eklenmesi.
    - [ ] `citation-auditor.ts`'in makale içi atıfları (örneğin `[Yazar, Yıl]`) ve kaynakça (References) bölümünü regex ve LLM iş birliğiyle %100 doğrulukla denetleyecek şekilde güçlendirilmesi.
