# USTA Multi-Agent Orkestrasyonu ve Sistem Rolleri

USTA projesi, insan araştırmacının klinik ve metodolojik vizyonunu, otonom kodlama ajanlarının mühendislik gücünü ve büyük dil modellerinin (LLM) akademik kabiliyetlerini harmanlayan çok katmanlı bir iş birliği sistemidir.

---

## 👥 İnsan-Makine İş Birliği ve Sistem Rolleri

Sistemde sorumluluklar, her aktörün en güçlü olduğu alanlara göre dağıtılmıştır:

```mermaid
graph LR
    Human[İnsan Araştırmacı / Klinik Karar Alıcı] <--> Agent[Antigravity / Başmühendis Ajan]
    Agent <--> LLM[Claude & Gemini / Akademik Motor]
```

### 1. İnsan Araştırmacı (Klinik & Metodolojik Otorite)

- **Rolü:** Çalışmanın amacını belirler, girdileri sağlar ve platformun ürettiği artifact'leri (PICO, Araştırma Sorusu, Çalışma Deseni, İstatistiksel Bulgular) onaylar veya düzenler.
- **Sınırları:** Platform klinik kararlar almaz; son onay ve etik sorumluluk her zaman insan araştırmacıya aittir.

### 2. Antigravity (Sistem Yönetimi & Kodlama Ajanı)

- **Rolü:** USTA projesinin tüm mimari, derleme, hata ayıklama (debug) ve dosya/state yönetim süreçlerini yönetir.
- **Debug Sorumluluğu:**
  - Express servis rotaları (`design.ts`, `execute.ts`, `publish.ts`) arasındaki hafıza kayıplarını (state persistence) çözer.
  - Windows dosya sistemi üzerindeki çift eğik çizgili (`//`) dosya yollarının normalleştirilmesini sağlar.
  - Kod kalitesinin ve orkestrasyon köprülerinin kesintisiz çalışmasını garanti eder.

### 3. LLM Katmanı (Akademik Çıktı Motoru)

- **Rolü:** Orkestratör üzerinden beslenen verileri (girdiler, istatistikler ve önceki faz bağlamları) kullanarak akademik kurallara uygun taslaklar üretir.
- **Modeller:** `claude-haiku-4-5-20251001` (Birincil motor), `gpt-4o` ve yerel çalıştırılan `ollama` modelleri.

---

## 🛡️ Entegrasyon Sınırları ve Token Yönetimi

Büyük dil modellerinin çıktı üretirken karşılaştığı kilitlenme ve yarıda kalma (truncation) problemleri USTA mimarisinde şu standartlarla çözülmüştür:

### 1. Çıktı Sınırları ve 4096 Token Limiti

- **Kısıt:** Claude ve benzeri gelişmiş modeller tek seferde maksimum 4096 output token üretebilmektedir. Devasa ve kontrolsüz metin üretim talepleri, makalenin en kritik yerinde (Discussion veya Conclusion) üretimin kesilmesine yol açar.
- **USTA Çözümü (Kompakt Şablon):** PUBLISH fazında Claude'dan 1500-1800 kelime aralığında kompakt bir çıktı talep edilmektedir. Bölüm bazlı kelime sınırları prompt seviyesinde dikte edilmiştir:
  - **Giriş (Introduction):** Maksimum 300 kelime.
  - **Yöntem (Methods):** Maksimum 400 kelime (sample_size ve study_design harmanlanmış).
  - **Bulgular (Results):** Maksimum 400 kelime (Odds Ratio ve p-değeri harmanlanmış).
  - **Tartışma (Discussion):** Maksimum 400 kelime (Devil's Advocate zayıflık alt paragrafıyla beraber).
  - **Sonuç (Conclusion):** Maksimum 150 kelime.

### 2. JSON Yapısı ve Karakter Sanitasyonu

- **Problem:** LLM'lerden gelen JSON çıktılarının veya Markdown gövdelerinin içerisinde yer alan ham ters eğik çizgiler (`\`), tırnaklar (`"`) ve LaTeX matematik delimiter'ları (`$`, `$$`) standart JSON parse (`JSON.parse`) işlemlerini kilitler veya çökertir.
- **USTA Çözümü:**
  - **Kaçış Karakteri Temizliği (Sanitization):** Modelden gelen ham veriler, `repairAndParseJSON` süzgecine girmeden önce tırnak ve ters eğik çizgilerden backend içindeki regex metotlarıyla arındırılır.
  - **Doğrulama (`repairAndParseJSON`):** `@nokta/orchestrator` altında yer alan JSON tamir mekanizması, yapısal hataları (eksik süslü parantezler, arkada kalan virgüller) otomatik olarak onararak sistemin hata fırlatmasını engeller.
