# USTA Repository Analizi ve Stratejik SWOT/TOWS Değerlendirmesi

Bu rapor; USTA platformunun kaynak kodları, monorepo bağımlılıkları, mimari katmanları, veri akışları, kod kalitesi ve ürün vizyonu üzerine gerçekleştirilmiş kapsamlı bir teknik denetim (Technical Audit) belgesidir.

---

## 1. Proje Özeti

### Projenin Amacı ve Çözdüğü Problem

USTA (Academic Research & Manuscript Generation Engine), akademik araştırma tasarımından nihai makale taslağı (manuscript) yazımına kadar uzanan süreçleri otomatize eden çok ajanlı (multi-agent) bir araştırma asistanıdır. Platform, akademik araştırmacıların karşılaştığı şu kritik problemleri çözmeyi hedefler:

1.  **Literatür Tarama ve Kaynak Doğrulama Zorlukları:** Yapay zeka modellerinin yaygın olarak ürettiği uydurma kaynak (hallucination) problemini, canlı PubMed API entegrasyonu ile çözerek tüm atıfları gerçek literatür verileriyle eşleştirir.
2.  **Yanlış Metot ve İstatistiksel Analiz Seçimleri:** Araştırma desenine, değişken türlerine ve dağılım varsayımlarına göre en uygun istatistiksel testleri ve örneklem büyüklüklerini belirler.
3.  **İçerik Kesintileri (Token Truncation):** Büyük dil modellerinin 4096 output token sınırını, prompt seviyesinde dikte edilmiş kompakt kelime sınırları ve hata toleranslı JSON kurtarma algoritmaları ile aşar.

### Hedef Kullanıcı Kitlesi

- Tıp, diş hekimliği, fen ve mühendislik bilimlerinde çalışan akademisyenler ve araştırmacılar.
- Klinik karar vericiler ve sağlık sektörü danışmanları.
- Metodolojik ve istatistiksel planlama desteğine ihtiyaç duyan tez öğrencileri.

### Kullanılan Teknolojiler

- **Core:** TypeScript, Node.js.
- **Backend:** Express (REST API), ts-node-dev.
- **Frontend:** React (Vite), Tailwind CSS.
- **Orkestrasyon & Doğrulama:** Zod (Şema doğrulama), Commander.js (CLI engine).
- **AI Entegrasyonu:** Anthropic Messages API (Claude), OpenAI API, Gemini API, Grok API, Ollama (Lokal LLM).
- **Veri Tabanı & Persistence:** Dosya tabanlı yerel JSON saklama sistemi (`project-memory.json`).
- **Test:** Jest, ts-jest.

### Genel Mimari Yapı

Proje, bir **monorepo** yapısına sahiptir:

- `apps/api`: REST API katmanı.
- `apps/web`: React tabanlı arayüz.
- `packages/discover`: Literatür tarama ve PICO formülasyonu.
- `packages/design`: Örneklem hesabı, ölçek önerileri ve araştırma deseni.
- `packages/execute`: Veri sağlığı teşhisi, test seçimi ve bulguların yorumlanması.
- `packages/publish`: IMRAD şablonlama, atıf denetimi ve LaTeX kontrolü.
- `packages/orchestrator`: Sağlayıcı adaptörleri (provider adapters), JSON tamir araçları ve ortak CLI motoru.

---

## 2. Özellik Envanteri

### Mevcut Özellikler Raporu

| Özellik Adı                                              | Açıklama                                                                                                                                                          | İlgili Dosyalar                                                                               | Tamamlanma Durumu                 | Kullanıcı Değeri                                                                      | Teknik Karmaşıklık |
| :------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------- | :-------------------------------- | :------------------------------------------------------------------------------------ | :----------------- |
| **PubMed Literatür Arama & Hata Toleranslı Arama**       | Belirlenen anahtar kelimeleri PubMed üzerinde arar. Sonuç dönmezse kelimeleri dilimleyerek (slicing) daha geniş kapsamlı aramalarla otomatik olarak tekrar dener. | `packages/discover/src/literature-gap.ts`                                                     | Tamamlandı                        | Canlı ve gerçek akademik kaynakları bulur, uydurma kaynakların önüne geçer.           | Orta               |
| **PICO ve Araştırma Sorusu Formülasyonu**                | Girdiyi analiz edip Population, Intervention, Comparison, Outcome yapılarına ayırır ve `idea.md` üretir.                                                          | `packages/discover/src/rq-formulator.ts`, `packages/discover/src/prompts/discover.prompts.ts` | Tamamlandı                        | Araştırmanın kavramsal çerçevesini hatasız çizer.                                     | Orta               |
| **Örneklem Büyüklüğü Hesaplama**                         | Cohen'in formül yaklaşımını kullanarak hedef etki büyüklüğü, alfa ve güç değerlerine göre örneklem hacmini hesaplar.                                              | `packages/design/src/power-analysis.ts`                                                       | Tamamlandı (Statik Model)         | Etik kurul onayları için gerekli minimum katılımcı sayısını verir.                    | Düşük              |
| **Ölçek Önerileri**                                      | Araştırma konusuna göre ilgili psikometrik/klinik ölçekleri (örneğin OHIP-14, GAD-7) önerir.                                                                      | `packages/design/src/scale-recommender.ts`                                                    | Kısmen Tamamlandı (Basit Eşleşme) | Doğru ölçüm araçlarını seçmeye yardımcı olur.                                         | Düşük              |
| **Anket Taslak Oluşturucu**                              | Belirlenen ölçekler ve değişkenlere göre anket iskeleti oluşturur.                                                                                                | `packages/design/src/survey-builder.ts`                                                       | Kısmen Tamamlandı (Mock URL)      | Veri toplama formu tasarımını kolaylaştırır.                                          | Düşük              |
| **Veri Tanılama (Diagnostics)**                          | Veri kümesindeki eksik değer oranını hesaplar, uç değerleri (outliers) listeler ve varsayım kontrollerini simüle eder.                                            | `packages/execute/src/data-diagnose.ts`                                                       | Tamamlandı                        | Verinin analiz için hazır olup olmadığını denetler.                                   | Düşük              |
| **İstatistiksel Test Seçimi**                            | Değişkenlerin türü (binary, continuous, vb.) ve dağılımına göre test önerir (Anova, t-test vb.).                                                                  | `packages/execute/src/stat-selector.ts`                                                       | Tamamlandı (Hatalı Mantık Var)    | Yanlış istatistiksel analiz yöntemlerinin seçilmesini engeller.                       | Düşük              |
| **Hata Toleranslı JSON Çözümleyici (Repair & Recovery)** | LLM yanıtlarındaki kod bloklarını temizler, yarım kalmış string'leri ve parantezleri yığın (stack) ile kapatır. Ağır durumlarda Regex ile kurtarır.               | `packages/orchestrator/src/utils/json-repair.ts`                                              | Tamamlandı                        | LLM kesintilerinde çalışmanın çökmesini veya ham JSON'ın makaleye sızmasını engeller. | Yüksek             |
| **IMRAD Manuscript Üretimi & 100% Türkçe Kilidi**        | Tüm faz girdilerini birleştirip 100% Türkçe dilinde, atıfları istatistiksel verilerin hemen önüne yerleştirerek taslak üretir.                                    | `packages/publish/src/prompts/publish.prompts.ts`                                             | Tamamlandı                        | Doğrudan yayına hazır yapılandırılmış taslak oluşturur.                               | Yüksek             |
| **Atıf ve LaTeX Denetleyici (Audit)**                    | Metin içi atıfların gerçek kaynaklarla tutarlılığını kontrol eder. LaTeX matematik sınırlarının ($ ve $$) kapanma durumlarını doğrular.                           | `packages/publish/src/citation-auditor.ts`                                                    | Tamamlandı                        | Akademik yazım hatalarını ve render sorunlarını yayından önce yakalar.                | Orta               |

---

### Eksik ve Yarım Kalmış Özellikler, Teknik Borçlar

1.  **Veritabanı Yoksunluğu (No Database Persistence):**
    Tüm fazların durum bilgisi lokal diskteki `project-memory.json` dosyasına yazılmaktadır. Çok kullanıcılı sistemlerde dosya kilitleme (file locking), veri ezilmesi ve eşzamanlılık (concurrency) sorunları kaçınılmazdır.
2.  **Ölçek ve Dergi Önerilerinde Mock/Hardcoded Yapı:**
    `scale-recommender.ts` ve `journal-matcher.ts` tamamen statik string karşılaştırmaları yapmaktadır (örn: sadece "implant" veya "anksiyete" kelimeleri için kısıtlı öneriler). Gerçek bir ölçek veya dergi veritabanı (API) entegrasyonu yoktur.
3.  **Anket URL'inin Üretilmemesi:**
    `survey-builder.ts` çıktısında anket linki (`url`) her zaman `null` dönmektedir. Google Forms veya Qualtrics API entegrasyonu bulunmamaktadır.
4.  **Uç Değer Teşhisinde Statik Limitler (Hardcoded Outliers):**
    `data-diagnose.ts` içerisinde uç değerler `< -999` veya `> 9999` şeklinde statik sayılarla kontrol edilmektedir. Standard Sapma (Z-score) veya IQR (Interquartile Range) gibi dinamik istatistiksel metotlar kullanılmamıştır.
5.  **Giriş Güvenliği Eksikliği (Security Path Traversal):**
    Rotalardan gelen `outputPath` parametreleri doğrudan dosya sistemine yazılmaktadır (örn: `fs.writeFileSync(outputPath, ...)`). Kötü niyetli kullanıcılar path traversal (`../../etc/passwd` vb.) saldırıları yapabilir.

---

## 3. Teknik Mimari Analizi

### Mimari Bileşenlerin Değerlendirmesi

```mermaid
graph TD
    subgraph Frontend [React / Vite Web App]
        UI[Arayüz - ChatView & PhaseSelector]
        Axios[API İstemcisi - api.ts]
    end

    subgraph Backend [Express API Server]
        Routes[API Rotaları - routes/*]
        Factory[ProviderFactory - providers/factory.ts]
        CM[ContextManager - context-manager.ts]
    end

    subgraph Packages [Modular Packages]
        Disc[Discover - Literature & PICO]
        Des[Design - Protocol & Sample Size]
        Exec[Execute - Diagnostics & Stats]
        Pub[Publish - IMRAD & Audit]
    end

    subgraph Ext [External APIs]
        PubMed[PubMed NCBI API]
        LLM[AI Providers - Claude/OpenAI/Gemini/Ollama]
    end

    UI --> Axios
    Axios --> Routes
    Routes --> Factory
    Routes --> CM
    CM -->|Dosya Oku/Yaz| Memory[(project-memory.json)]
    Routes --> Packages
    Disc --> PubMed
    Factory --> LLM
```

#### Backend (API)

- **Yapı:** Express tabanlı modüler yönlendirme (routing). Her faz bağımsız bir rota dosyası (`discover.ts`, `design.ts`, `execute.ts`, `publish.ts`) ile yönetilir.
- **Güçlü Yönler:** Rotalardaki veri akışı nettir. Giriş ve çıkışlar `@nokta/orchestrator` altındaki ortak adaptörler ve JSON parser'lar ile yönetildiğinden kod tekrarı azdır.
- **Zayıf Yönler:** Express uygulamasında herhangi bir kimlik doğrulama (Authentication), yetkilendirme (Authorization) veya hız sınırlaması (Rate Limiting) mekanizması bulunmamaktadır. Rotalarda doğrudan dosya sistemine yazma yapılması güvenlik açığı barındırır.

#### Frontend (UI/UX)

- **Yapı:** React 19 ve Vite kullanan, Tailwind CSS ile şekillendirilmiş tek sayfalık uygulama (SPA).
- **Güçlü Yönler:** Faz odaklı süreç takibi (PhaseSelector) kullanıcı deneyimini artırır. Sohbet ekranında (ChatView) markdown render yeteneği ve dinamik seçim butonları bulunur.
- **Zayıf Yönler:** `ChatView.tsx` dosyası **865 satırlık dev bir monolit** halindedir. State yönetimi (useState) tamamen inline olarak bu dev bileşenin içine gömülmüştür. Redux, Zustand veya React Context gibi bir state management kütüphanesi kullanılmadığından re-render maliyetleri yüksektir ve test edilebilirliği zayıftır.

#### Database (Veri Katmanı)

- **Yapı:** Herhangi bir RDBMS (SQL) veya NoSQL veritabanı kullanılmamıştır. Proje durumu yerel diskteki `project-memory.json` dosyasında Zod şeması (`ProjectMemorySchema`) ile valide edilerek saklanmaktadır.
- **Güçlü Yönler:** Kurulum maliyeti sıfırdır, dosya insan tarafından kolayca okunup düzenlenebilir. Zod şeması ile veri bütünlüğü sıkı şekilde kontrol edilir.
- **Zayıf Yönler:** Eşzamanlılık (concurrency) desteği yoktur. Birden fazla kullanıcı aynı anda istek attığında `project-memory.json` dosyası kilitlenebilir, bozulabilir veya birbirinin verisini ezebilir. Ölçeklenemez (horizontal scaling yapılamaz).

#### DevOps & CI/CD

- **Yapı:** Monorepo yapısı npm workspaces ile yönetilmektedir.
- **Güçlü Yönler:** `npm run build` komutu ile tüm paketler ve uygulamalar TypeScript derlemesinden (tsc) geçirilir. Kararlı 69 adet birim testi jest ile koşulur.
- **Zayıf Yönler:** GitHub Actions veya benzeri bir CI/CD boru hattı (pipeline) tanımlanmamıştır. Dockerfile veya containerize dağıtım yapılandırmaları bulunmamaktadır. API sunucusunda herhangi bir merkezi loglama (Winston, Morgan vb.) veya monitoring (Prometheus, Grafana vb.) altyapısı yoktur.

---

## 4. Kod Kalitesi İncelemesi

### Metrik Puanları ve Gerekçeleri

1.  **Kod Okunabilirliği (Readability): 8/10**
    - _Gerekçe:_ Kodlar TypeScript ile sıkı tiplemeye sahip olup temiz yazılmıştır. Fonksiyon ve değişken isimlendirmeleri anlaşılırdır. Ancak `ChatView.tsx` içerisindeki uzun inline JSX blokları ve API rotalarındaki iç içe geçmiş try-catch blokları okunabilirliği düşürmektedir.
2.  **Modülerlik (Modularity): 8.5/10**
    - _Gerekçe:_ Monorepo ve npm workspaces tasarımı mükemmeldir. Her faz bağımsız bir NPM paketi gibi kurgulanmış ve sorumluluklar net bir şekilde dağıtılmıştır.
3.  **Bakım Yapılabilirlik (Maintainability): 7/10**
    - _Gerekçe:_ Dosya tabanlı veritabanı yapısı ve statik mock hesaplamalar ( Cohen's, Scale, Outlier sınırları) bakım yapmayı zorlaştırmaktadır. Gerçek sistem entegrasyonlarında bu sınıfların tek tek refactor edilmesi gerekecektir.
4.  **Test Kapsamı (Test Coverage): 8/10**
    - _Gerekçe:_ Toplam 69 birim testi bulunmaktadır. Testler JSON tamir, atıf denetimi, test seçimi ve şablon doldurma gibi kritik mantıksal süreçleri başarıyla kapsar. Ancak API entegrasyon testleri ve UI bileşen testleri eksiktir.
5.  **Güvenlik Riskleri (Security Risks): 4/10**
    - _Gerekçe:_ API rotalarında `outputPath` parametresinin doğrudan dosya yazımında kullanılması (Path Traversal riski), kimlik doğrulama olmaması ve CORS politikalarının kontrolsüz olması büyük bir güvenlik açığıdır.
6.  **Performans Riskleri (Performance Risks): 6/10**
    - _Gerekçe:_ API'ye gelen her istekte diskten senkron/asenkron dosya okunup yazılmaktadır. Dosya boyutu büyüdükçe veya eşzamanlı istek arttıkça disk G/Ç (I/O) darboğazı yaşanacaktır. PubMed sorgularında önbellekleme (caching) olmadığı için PubMed rate limitlerine takılma riski vardır.
7.  **Ölçeklenebilirlik (Scalability): 3/10**
    - _Gerekçe:_ Uygulama yerel dosya sistemine bağımlıdır. Birden fazla sunucu (load balancer arkasında) çalıştırıldığında kullanıcı hafızaları senkronize olamaz. Gerçek bir veritabanı veya paylaşımlı depolama (S3 vb.) olmadan ölçeklenmesi imkansızdır.
8.  **Teknik Borç Seviyesi (Technical Debt Level): 6/10**
    - _Gerekçe:_ Kodun içinde istatistiksel test mantık hatası bulunması, Cohen's hesaplamalarının ve veri tanılama sınırlarının basitleştirilmiş olması, merkezi loglama ve Docker yapılandırmasının olmaması ciddi bir teknik borç yükü oluşturmaktadır.

---

## 5. SWOT Analizi

### Strengths (Güçlü Yönler)

1.  **Modüler Monorepo Yapısı:** npm workspaces ile paketlerin bağımsız yönetilebilmesi.
2.  **Zod Şema Güvencesi:** Tüm girdi ve proje durumlarının şemalarla doğrulanarak tip güvenliğinin çalışma zamanında da (runtime) korunması.
3.  **Çift-Yönlü Arayüz:** Hem terminal kullanıcıları için CLI hem de son kullanıcılar için Web UI desteği.
4.  **Canlı PubMed API Entegrasyonu:** Gerçek literatür verilerinin dinamik olarak sorgulanması.
5.  **Otomatik PubMed Arama Kurtarma:** Arama başarısız olduğunda anahtar kelimeleri dilimleyerek (slicing) otomatik yeniden arama yapması.
6.  **Gelişmiş JSON Hata Tamiri:** LLM çıktılarındaki eksik tırnak/parantez hatalarını stack tabanlı olarak düzeltebilmesi.
7.  **Regex Fallback Çözümleyici:** Aşırı kesintiye uğramış (truncated) LLM çıktılarından bile makaleyi kurtarabilme yeteneği.
8.  **%100 Türkçe Dil Kilidi:** Prompt seviyesinde Türkçe çıktının güvenceye alınması.
9.  **Atıf Doğrulama Denetçisi:** Makaledeki atıfların gerçek PubMed makaleleriyle 1:1 eşleşmesini kontrol eden `citation-auditor.ts` modülü.
10. **Geniş Model Sağlayıcı Desteği:** Claude, OpenAI, Gemini, Grok ve Ollama'nın tek bir merkezden (`ProviderFactory`) kolayca yönetilebilmesi.

### Weaknesses (Zayıf Yönler)

1.  **Dosya Sistemine Bağımlılık:** `project-memory.json` kullanımı nedeniyle veritabanı olmaması.
2.  **Eşzamanlılık (Concurrency) Zayıflığı:** Eşzamanlı okuma/yazma isteklerinde verinin bozulma riski.
3.  **Metodolojik İstatistik Hatası:** `stat-selector.ts` içindeki normallik varsayımı mantık hatası.
4.  **Statik Cohen's Hesaplaması:** Örneklem hacmi hesabında alfa ve güç değerlerinin sınırlandırılmış olması.
5.  **Mock Ölçek Önerisi:** Sadece "implant" ve "anksiyete" kelimelerine duyarlı, veritabanı olmayan öneri yapısı.
6.  **Mock Anket Bağlantısı:** `survey_url` alanının her zaman `null` dönmesi ve entegrasyon eksikliği.
7.  **Yetersiz Uç Değer Analizi:** İstatistiksel formüller yerine static limitler ile outlier tespiti.
8.  **API Güvenlik Açıkları:** Path Traversal riski taşıyan `outputPath` parametre kabulleri ve Auth katmanının olmaması.
9.  **Monolitik React Bileşeni:** `ChatView.tsx` dosyasının 865 satıra ulaşması ve state management kütüphanesinin kullanılmaması.
10. **Önbellek (Cache) Eksikliği:** PubMed API sorgularının önbelleğe alınmaması sebebiyle dış servise aşırı bağımlılık.

### Opportunities (Fırsatlar)

1.  **Bulut Veri Tabanı Geçişi:** PostgreSQL + Prisma entegrasyonu ile SaaS modeline dönüştürülebilmesi.
2.  **Google Forms / Qualtrics API Bağlantısı:** Anket sorularının otomatik olarak canlı anket formlarına dönüştürülebilmesi.
3.  **Çoklu Dosya İhracatı (Export):** Makale taslağının PDF, DOCX ve LaTeX formatlarında indirilebilmesi.
4.  **Gelişmiş Ölçek Veri Tabanı (API):** Gerçek tıp/psikoloji ölçek kütüphaneleriyle entegrasyon.
5.  **Python İstatistik Motoru (SciPy/Statsmodels):** İstatistiksel testlerin mock yerine gerçek Python script'leri çalıştırılarak yapılması.
6.  **RAG (Retrieval-Augmented Generation) Desteği:** PubMed dışındaki makalelerin PDF formatında yüklenip vektör tabanlı sorgulanması.
7.  **Dergi Sıralama API Entegrasyonu:** `journal-matcher` modülünün Scopus veya SJR API'sine bağlanarak etki faktörü güncel dergiler önermesi.
8.  **Gelişmiş Akış Şeması (Workflow Visualization):** Çalışma deseninin web arayüzünde görsel şemalarla (Mermaid vb.) gösterilmesi.
9.  **Çoklu Dil Desteği:** Makalenin tek tıkla İngilizce veya diğer dillerde de üretilebilmesi.
10. **Ajan Tabanlı Hakem Simülasyonu:** Üretilen makalenin yayınlanmadan önce sanal hakem ajanları tarafından eleştirilmesi.

### Threats (Tehditler)

1.  **PubMed API Engellemeleri:** Yoğun kullanımda rate-limit nedeniyle uygulamanın durması.
2.  **Model API Maliyetleri:** Claude veya OpenAI kullanımının yüksek maliyetlere ulaşması.
3.  **Model API Güncellemeleri:** Kullanılan LLM modellerinin parametre ve API yapılarının değişmesiyle promptların bozulması.
4.  **Güvenlik İhlalleri:** Dosya sistemine yazma izni veren açıklar sebebiyle sunucunun ele geçirilmesi riski.
5.  **Akademik İntihal Filtreleri:** LLM tarafından üretilen makalelerin intihal (AI detection) yazılımlarına takılması.
6.  **Metodolojik Hatalardan Doğan Yasal Riskler:** Yapay zekanın yanlış istatistiksel yönlendirmesi sonucu hatalı yürütülen klinik çalışmaların yasal sorumluluğu.
7.  **Ölçek Telif Hakları:** Önerilen klinik ölçeklerin kullanım hakları ve lisans ihlalleri.
8.  **Eşzamanlılık Çökmeleri:** SaaS modeline geçildiğinde veri tabanı kilitlemeleri sebebiyle kullanıcı kaybı.
9.  **Lokal Ollama Performans Sınırları:** Ollama kullanılan lokal kurulumlarda donanım yetersizliklerinden doğan yavaşlıklar.
10. **Rakiplerin Hızlı Gelişimi:** Pazardaki diğer AI destekli akademik yazım araçlarının (Consensus, Elicit) gerisinde kalınması.

---

## 6. TOWS Strateji Matrisi

### SO Stratejileri (Güçlü Yönleri Kullanarak Fırsatlardan Yararlanma)

1.  **PubMed API + Önbellek & RAG:** Güçlü PubMed entegrasyonunu Redis önbelleği ile birleştirerek rate-limit tehdidini azaltın ve RAG fırsatıyla makale yükleme desteği sunun.
2.  **Çoklu Model Desteği + SaaS:** `ProviderFactory` altyapısını kullanarak kullanıcılara kendi API anahtarlarını girme fırsatı sunan SaaS modelini hayata geçirin.
3.  **Türkçe Kilit + Çoklu Dil İhracatı:** Türkçe dil kilidi başarısını kullanarak, çeviri modülü ekleyin ve PDF/Word formatında çoklu dilde ihracat (Export) yeteneği geliştirin.
4.  **JSON Hata Toleransı + API Entegrasyonları:** Güçlü JSON tamir motorunun sağladığı kararlılığı kullanarak Qualtrics ve Google Forms gibi harici API entegrasyonlarını sorunsuzca sisteme ekleyin.
5.  **Birim Testleri + Sürekli Dağıtım:** Mevcut 69 birim testini kullanarak GitHub Actions CI/CD boru hattını kurun ve sıfır kesintili otomatik dağıtımı başlatın.

### WO Stratejileri (Zayıf Yönleri Gidererek Fırsatları Değerlendirme)

1.  **Veritabanı Entegrasyonu (JSON -> PostgreSQL):** Yerel dosya sistemine bağımlılığı kaldırmak için Prisma + PostgreSQL entegrasyonu yapın, çok kullanıcılı SaaS fırsatını yakalayın.
2.  **İstatistiksel Düzeltme + Gerçek Hesaplama Motoru:** `stat-selector.ts` içindeki mantık hatasını düzeltin ve Python SciPy motorunu entegre ederek gerçek analiz yeteneği kazandırın.
3.  **Ölçek Veritabanı API Entegrasyonu:** Hardcoded ölçek önerilerini, harici tıp/psikoloji ölçek API'lerine bağlayarak jenerik yapıyı genişletin.
4.  **Frontend State Refactoring:** `ChatView.tsx` içerisindeki inline state yapısını Zustand kütüphanesine taşıyarak frontend performansını ve kod bakımını optimize edin.
5.  **Dinamik Outlier Analizi:** Statik outlier kontrol sınırlarını (<-999, >9999) IQR ve Z-score formülleri ile dinamik hale getirerek veri tanılama kalitesini artırın.

### ST Stratejileri (Güçlü Yönleri Kullanarak Tehditleri Azaltma)

1.  **Atıf Denetçisi + AI Plagiarism Önlemleri:** `citation-auditor.ts` yapısını güçlendirerek metnin yapay zeka tarafından yazıldığını gizleyecek akademik ifade varyasyonları öneren bir parafraz motoru ekleyin.
2.  **Model API Maliyet Kontrolü:** `ProviderFactory` üzerinden token kullanım takibi (token counter) yaparak bütçe aşımını engelleyen limitörler uygulayın.
3.  **Güvenli Dosya Yazma Katmanı:** `outputPath` parametrelerini filtreleyen ve sadece izin verilen klasör sınırlarında (sandbox) dosya yazımına izin veren bir güvenlik katmanı yazın.
4.  **Ollama Entegrasyonu ile Çevrimdışı Mod:** İnternet kesintisi veya PubMed rate-limit durumlarında yerel Ollama adaptörünü ve lokal önbelleğe alınmış makaleleri devreye sokan "Offline Mode" geliştirin.
5.  **Etik ve Yasal Sorumluluk Feragatnameleri:** Üretilen taslakların sorumluluğunu yazara bırakan yasal uyarıları prompt sınırlarına ve kullanıcı sözleşmelerine entegre edin.

### WT Stratejileri (Risk Azaltma ve Savunma Stratejileri)

1.  **JWT Authentication & API Sandbox:** API sunucusuna JWT tabanlı kimlik doğrulama ekleyerek yetkisiz erişimleri ve kötü niyetli istekleri engelleyin.
2.  **Hız Sınırlama (Rate Limiting):** API rotalarına IP bazlı `express-rate-limit` ekleyerek sunucu kaynaklarının aşırı tüketilmesini ve DDoS risklerini azaltın.
3.  **Veri Kaybı Önleme (Concurrency Locks):** Veritabanı geçişi tamamlanana kadar, dosya yazma işlemlerini kuyruğa alan (queue manager) geçici bir eşzamanlılık kilitleyicisi (Mutex) uygulayın.
4.  **Merkezi Loglama ve Alarm Sistemi:** Sunucuya Winston ve Morgan entegre ederek tüm kritik hataları (örn: PubMed API çökmeleri, disk doluluk oranları) kaydedin ve uyarı sistemi kurun.
5.  **Bağımlılık Güncellemeleri:** Düzenli olarak `npm audit` çalıştırarak monorepodaki güncel olmayan paketlerin oluşturduğu güvenlik tehditlerini yamayın.

---

## 7. Yol Haritası (Product Roadmap)

```
[0 - 3 AY]  -->  [3 - 12 AY]  -->  [12+ AY]
  * Auth & DB      * Google Forms     * RAG Engine
  * Winston Log    * export PDF/docx  * Python Stat Engine
  * Fix Stat Bug   * Scopus API       * Enterprise SaaS
```

### Kısa Vadeli (0–3 Ay) — Güvenlik, Kararlılık ve Temeller

- **Altyapı:** PostgreSQL ve Prisma ORM entegrasyonu ile yerel dosya bağımlılığının kaldırılması.
- **Güvenlik:** JWT Authentication, API Rate Limiting ve Path Traversal filtrelerinin uygulanması.
- **Loglama:** Winston ve Morgan kütüphaneleri ile merkezi hata takip sisteminin kurulması.
- **Bug Fix:** `stat-selector.ts` dosyasındaki parametric/non-parametric test seçim hatasının düzeltilmesi.
- **Refactoring:** `ChatView.tsx` dosyasının Zustand durum yönetimi kullanılarak bileşenlerine (MessageList, InputBar, ArtifactViewer) ayrıştırılması.

### Orta Vadeli (3–12 Ay) — Entegrasyonlar ve Fonksiyonellik

- **Anket Bağlantısı:** Google Forms ve Qualtrics API entegrasyonu ile anket formlarının canlı oluşturulması.
- **Dışa Aktarım (Export):** manuscript.md çıktılarının tek tıkla DOCX, PDF ve LaTeX zip formatında indirilebilmesi.
- **Ölçek ve Dergi API'leri:** Gerçek ölçek kütüphanelerine ve Scopus/SJR dergi metriği API'lerine canlı bağlantı sağlanması.
- **Dinamik İstatistik Analizi:** Veri tanılama modülünde uç değer tespiti için IQR ve Z-score standartlarının uygulanması.
- **CI/CD Pipeline:** GitHub Actions ile otomatik build, test ve AWS/GCP Docker deployment akışlarının kurulması.

### Uzun Vadeli (12+ Ay) — Gelişmiş Özellikler ve Ürün Vizyonu

- **RAG ve PDF Analizi:** Kullanıcıların kendi yükledikleri PDF makaleleri vektör veri tabanında (PGVector) indeksleyerek kaynak olarak kullanabilmesi.
- **Python Analiz Motoru:** Sunucu arkasında izole bir Docker container'ı içinde Python (SciPy/Statsmodels) çalıştırılarak gerçek veri kümelerinin analiz edilmesi.
- **Enterprise SaaS:** Akademik kurumlar ve üniversiteler için çoklu çalışma grupları (Workspaces) ve kurumsal faturalandırma modülleri.
- **Sanal Hakem Heyeti:** Makalenin yayından önce farklı LLM ajanları (Metodolog Ajan, İstatistikçi Ajan, Alan Editörü Ajan) tarafından hakem değerlendirmesine tabi tutulması.

---

## 8. Yönetici Özeti (Executive Summary)

### En Kritik 5 Problem (Öncelik Sırasına Göre)

1.  **Veritabanı Yoksunlugu:** Çok kullanıcılı ortamda veri kaybına ve çökmelere neden olacak yerel JSON bağımlılığı.
2.  **Giriş Güvenliği ve Yetkilendirme Eksikliği:** API rotalarında kimlik doğrulama olmaması ve Path Traversal güvenlik açığı.
3.  **İstatistiksel Mantık Hatası:** Normallik varsayımı sağlandığında non-parametric test öneren metodolojik bug.
4.  **Mock Entegrasyonlar:** Ölçek önerici, anket oluşturucu ve dergi eşleştiricinin harici sistemler yerine statik kodlarla çalışması.
5.  **Monolitik Frontend Kodu:** `ChatView.tsx` içindeki durum yönetiminin (state) spagetti koda dönüşme riski.

### En Büyük 5 Fırsat (Etki Derecesine Göre)

1.  **PostgreSQL + Prisma Geçişi:** Projeyi çok kullanıcılı ticari bir SaaS ürününe dönüştürmek.
2.  **Qualtrics/Google Forms API Entegrasyonu:** Araştırmacılara tek tıkla canlı veri toplama formu sunmak.
3.  **Python Analiz Çalıştırıcısı (Execution Engine):** Gerçek veri seti yüklemelerini analiz edebilen uçtan uca bir bilimsel motora dönüşmek.
4.  **RAG (Retrieval-Augmented Generation):** Kullanıcıların kendi kaynak kütüphanelerini yükleyip özelleştirilmiş atıf yapabilmesini sağlamak.
5.  **LaTeX ve DOCX Dışa Aktarım:** Akademik dergilerin doğrudan kabul edeceği formatlarda çıktı sunmak.

---

### İlk Yapılması Gereken 10 Aksiyon (Öncelikli Sıralama)

1.  **[GÜVENLİK]** API rotalarında `outputPath` parametresini filtreleyin; dosya yazma işlemlerini belirli bir klasör sınırında (sandbox) sabitleyin.
2.  **[BUG FIX]** `stat-selector.ts` içindeki normallik varsayımı mantık koşulunu parametric test (t-test) dönecek şekilde düzeltin.
3.  **[MİMARİ]** PostgreSQL veritabanı kurun ve `project-memory.json` yapısını Prisma ORM şemasına taşıyarak dosya bağımlılığını sonlandırın.
4.  **[GÜVENLİK]** API rotalarına JWT tabanlı Authentication katmanı ekleyin.
5.  **[GÜVENLİK]** API'ye hız sınırlayıcı (`express-rate-limit`) ekleyerek olası istismar ve aşırı tüketimi engelleyin.
6.  **[REFACOR]** `ChatView.tsx` bileşenindeki state yönetimini Zustand kütüphanesine taşıyarak bileşeni MessageList, InputBar ve ArtifactViewer olarak 3 parçaya bölün.
7.  **[PERFORMANS]** PubMed API'sinden çekilen makale özetlerini Redis veya veritabanı düzeyinde önbelleğe (cache) alarak PubMed rate limitlerini aşın.
8.  **[LOGLAMA]** Express uygulamasına `winston` loglama altyapısını entegre edin ve kritik hataları diske/buluta yazın.
9.  **[ENTEGRASYON]** `survey-builder.ts` çıktısını Google Forms API'sine bağlayarak gerçek anket linkleri üretmeye başlayın.
10. **[CI/CD]** Proje için Dockerfile oluşturun ve GitHub Actions üzerinden otomatik test koşan bir CI akışı yapılandırın.
