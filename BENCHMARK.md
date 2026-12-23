# USTA Ürün ve Rakip Benchmark Analizi

Bu rapor; USTA platformunu pazar lideri akademik AI araçlarıyla (SciSpace, Jenni AI, Elicit, Aveksana, Perplexity vb.) fonksiyonel, teknik ve konumlandırma açılarından kıyaslayan kapsamlı bir benchmark analizi belgesidir.

---

## 1. Ürün ve Rakip Profilleri

### USTA 
-   **Ne Yapar?** Kullanıcıdan aldığı araştırma konusu ile PubMed üzerinden gerçek makaleleri bulur, bunlara göre deneysel tasarım (örneklem hesabı, anket iskeleti ve ölçek önerileri) yapar, veri seti sağlığını denetler, istatistiksel testleri önerir ve tüm bu süreçleri birleştirerek 100% Türkçe, IMRAD formatında ve atıf/LaTeX denetimleri yapılmış bir makale taslağı (`manuscript.md`) üretir.
-   **Hangi Problemi Çözer?** Yapay zeka makale yazımındaki uydurma kaynak (hallucination) sorununu, istatistiksel metot-metin uyuşmazlığı problemini ve LLM token sınırı kaynaklı yarıda kesilme (truncation) hatalarını çözer.
-   **Hedef Kullanıcı Kitlesi:** Klinik araştırmacılar, tıp/sağlık bilimleri akademisyenleri, veri analistleri ve lisansüstü tez yazarları.
-   **Ana Kullanım Senaryosu:** Bir klinik çalışma fikrinin PubMed literatür taramasının yapılması -> PICO araştırma sorusunun oluşturulması -> Değişkenler ve anket iskeletinin tasarlanması -> Örnek veri kümesi analizi -> IMRAD formatında Türkçe makale taslağının üretilmesi.

---

### Rakiplerin Profilleri

#### 1. SciSpace (Pazar Lideri)
-   **Web Sitesi:** [scispace.com](https://scispace.com)
-   **Hedef Kitle:** Genel akademik araştırmacılar, kurumlar ve tıp/biyoloji alanındaki uzmanlar.
-   **Temel Özellikler:** 280M+ makale veritabanı, PDF ile Sohbet, AI Sütunları (veri çıkarma), Deep Review (Ajan bazlı tarama), Biyomedikal Ajan (2025), Zotero senkronizasyonu.
-   **İş Modeli:** Freemium (Aylık/Yıllık abonelik).
-   **Güçlü Yönler:** Devasa veritabanı, uçtan uca araştırma yönetimi, güçlü PDF analiz yeteneği.
-   **Zayıf Yönler:** Sistematik derlemelerde tekrarlanamayan sonuçlar üretmesi, gelişmiş ajanların yüksek maliyetli olması.

#### 2. Jenni AI (Yazma Uzmanı)
-   **Web Sitesi:** [jenni.ai](https://jenni.ai)
-   **Hedef Kitle:** Tez, ödev ve makale yazma sürecini hızlandırmak isteyen öğrenciler ve genç araştırmacılar.
-   **Temel Özellikler:** AI Autocomplete (yazdıkça tamamlama), atıf destekli yazma, parafraz aracı, taslak genişletici.
-   **İş Modeli:** Freemium (Kelime sınırı bazlı paketler).
-   **Güçlü Yönler:** Gerçek zamanlı interaktif yazım deneyimi, kelime bazlı akıcı öneriler.
-   **Zayıf Yönler:** Bilimsel derinliğin zayıf kalabilmesi, kaynak uydurma (hallucination) riskinin yüksekliği.

#### 3. Elicit (Veri Çıkarma Uzmanı)
-   **Web Sitesi:** [elicit.com](https://elicit.com)
-   **Hedef Kitle:** Sistematik derleme ve meta-analiz yapan araştırmacılar, epidemiyologlar.
-   **Temel Özellikler:** Semantik arama, yapılandırılmış veri çıkarımı (makalelerden metodoloji, örneklem vb. bilgileri tabloya dökme), PRISMA eleme süreci (Claude 4.5 tabanlı).
-   **İş Modeli:** Freemium ($12/ay Plus plandan başlayan abonelik).
-   **Güçlü Yönler:** Son derece güvenilir cümle düzeyi atıflar, güçlü veri analitiği tabloları.
-   **Zayıf Yönler:** Arayüzün öğrenme eğrisinin yüksek olması, metin düzenleme/yazım asistanlığının sınırlı olması.

#### 4. Aveksana (Fikir & Boşluk Keşif Uzmanı)
-   **Web Sitesi:** [aveksana.com](https://aveksana.com)
-   **Hedef Kitle:** Orijinal araştırma konusu bulmakta zorlanan araştırmacılar ve PhD adayları.
-   **Temel Özellikler:** Konu önerileri, Araştırma Boşluğu Puanı (Research Gap Score), Konu Kilitleme (patent benzeri), Teklif Oluşturucu.
-   **İş Modeli:** Ücretsiz deneme yok, sadece haftalık/aylık abonelik ($45/ay - $135/ay).
-   **Güçlü Yönler:** Fikir özgünlüğünü somut puanla ölçmesi, konu kilitleme ile rekabet koruması.
-   **Zayıf Yönler:** Ücretsiz sürümün olmaması, literatür veritabanının rakiplere göre daha dar olması.

#### 5. Perplexity AI (Hızlı Arama & Derin Araştırma)
-   **Web Sitesi:** [perplexity.ai](https://perplexity.ai)
-   **Hedef Kitle:** Genel bilgi işçileri ve hızlı literatür/web taraması yapmak isteyen araştırmacılar.
-   **Temel Özellikler:** Pro Search, Deep Research (derin araştırma motoru),Spaces, Comet tarayıcı entegrasyonu.
-   **İş Modeli:** Freemium (Pro ~$20/ay).
-   **Güçlü Yönler:** Gerçek zamanlı web erişimi, çok hızlı kaynaklı yanıtlar.
-   **Zayıf Yönler:** Akademik formatlara (IMRAD, LaTeX) veya veri seti analizine yönelik özelleşmiş yeteneklerinin olmaması.

---

## 2. Özellik Benchmark Analizi

Aşağıdaki tablo, USTA platformunun özellik setini rakiplerle kıyaslamaktadır:

| Özellik | USTA | SciSpace | Elicit | Jenni AI | Aveksana | Perplexity AI |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Canlı PubMed/NCBI Sorgulama** | **Var** | Var | Var | Var | Kısmen Var | Kısmen Var |
| **Boşluk Analizi ve Gap Score** | **Var** | Yok | Yok | Yok | Var | Yok |
| **Otomatik Arama Dilimleme (Slicing)** | **Var** | Yok | Yok | Yok | Yok | Yok |
| **İstatistiksel Test Seçimi** | **Var** | Yok | Kısmen Var | Yok | Yok | Yok |
| **Veri Sağlığı Teşhisi (Outliers/Missing)**| **Var** | Yok | Yok | Yok | Yok | Yok |
| **Anket Taslak Oluşturucu** | **Var** | Yok | Yok | Yok | Yok | Yok |
| **Örneklem Güç Analizi (Power Calculation)**| **Var** | Yok | Yok | Yok | Yok | Yok |
| **IMRAD Formatında Taslak Üretimi** | **Var** | Kısmen Var| Kısmen Var| Var | Kısmen Var | Kısmen Var |
| **Ölçek Önerileri** | **Var** | Yok | Yok | Yok | Kısmen Var | Yok |
| **Atıf Doğrulama Denetçisi (Audit)** | **Var** | Yok | Var | Yok | Yok | Yok |
| **LaTeX Matematik Dengesi Kontrolü** | **Var** | Yok | Yok | Yok | Yok | Yok |
| **PDF Dosyası Yükleme & RAG** | **Yok** | Var | Var | Var | Var | Var |
| **Görsel Atıf Haritası (Visual Map)** | **Yok** | Yok | Yok | Yok | Yok | Yok |
| **İşbirlikçi Editör (Collaboration)** | **Yok** | Yok | Yok | Yok | Yok | Yok |

---

### Özellik Sınıflandırması

#### 🚀 Benzersiz Özellikler (Unique Features)
-   **Uçtan Uca İstatistik-Metin Köprüsü:** Veri teşhisinden çıkan istatistiksel sonuçların (OR, CI, p-değeri) IMRAD formatındaki metne otomatik aktarılması ve test seçimlerinin bilimsel kurallara göre yapılması.
-   **LaTeX ve Atıf Audit Motoru:** Üretilen taslaktaki LaTeX ifadelerinin doğruluğunun ve atıfların PubMed kaynaklarıyla 1:1 eşleştiğinin yayın öncesinde otomatik denetlenmesi.
-   **PubMed Arama Dilimleme Entegrasyonu:** Arama sıfır sonuç verdiğinde, sistemin otomatik olarak sorguları sadeleştirip PubMed'e tekrar istek atması.

#### 🔍 Eksik Özellikler (Missing Features)
-   **PDF Yükleme ve Vektör Arama (RAG):** Kullanıcının kendi PDF kütüphanesini yükleyip sohbet etme özelliğinin olmaması (SciSpace, Elicit ve Jenni'de mevcut).
-   **İşbirlikçi Editör:** Birden fazla yazarın aynı anda metin üzerinde çalışabileceği bir arayüz (Overleaf benzeri).
-   **Görsel Atıf Ağı Haritalama:** Makaleler arasındaki ilişkileri gösteren ağ grafiklerinin olmaması (Litmaps/Research Rabbit benzeri).

#### 📦 Standart Özellikler (Commodity Features)
-   Makale referanslarının APA/Vancouver formatlarında listelenmesi.
-   Konu başlığından PICO araştırma sorusu üretilmesi.
-   Sohbet üzerinden yapay zeka ile etkileşim kurulması.

---

## 3. Teknik Benchmark

### Karşılaştırmalı Teknik Değerlendirme

| Teknik Başlık | USTA'nın Güçlü Olduğu Alanlar | USTA'nın Geride Kaldığı Alanlar |
| :--- | :--- | :--- |
| **Mimari Yapı** | Monorepo workspaces tasarımı son derece temizdir. Paketler (`design`, `discover`, `execute`, `publish`) gevşek bağlıdır (loosely coupled). | Backend stateless yapıda olmasına rağmen lokal dosya sistemine (`project-memory.json`) sıkı sıkıya bağımlıdır. |
| **Performans** | Node.js native fetch kullanımı ve hafif veri yapıları sayesinde sunucu içi gecikme (latency) yok denecek kadar azdır. | Her istekte diske okuma/yazma yapılması disk G/Ç (I/O) darboğazı yaratır. PubMed sorgularında önbellek (cache) yoktur. |
| **Ölçeklenebilirlik**| Bellek içi ve Zod şemalı doğrulama mekanizması runtime hatalarını önler. | Dosya tabanlı hafıza kullanımı nedeniyle yatayda ölçeklenemez (horizontal scaling yapılamaz). Çok kullanıcılı SaaS modeli için elverişsizdir. |
| **Güvenlik** | Giriş parametreleri Zod şemaları ile sıkı şekilde valide edilmektedir. | API rotalarında kimlik doğrulama yoktur. `outputPath` parametresi Path Traversal açığına izin verecek şekilde güvensizdir. |
| **API Kalitesi** | Express rotaları sade ve REST standartlarına uygundur. | API dokümantasyonu (Swagger/OpenAPI) bulunmamaktadır. |
| **Entegrasyon** | `ProviderFactory` sayesinde Claude, OpenAI, Gemini ve Ollama gibi farklı model API'leri tek satırla entegre edilebilir. | Harici veri toplama (Google Forms) veya ölçek kütüphanesi API'leri eksiktir, mock seviyesindedir. |
| **Test Altyapısı** | 69 adet Jest birim testi bulunmakta ve tsc derlemeleri sıkı denetlenmektedir. | API entegrasyon (endpoint) testleri ve UI bileşen testleri bulunmamaktadır. |
| **Deployment** | TypeScript derlemesi hızlıdır, monorepo bağımlılıkları npm workspaces ile tek merkezden kurulur. | Dockerfile veya Kubernetes manifestoları gibi containerize dağıtım araçları tanımlanmamıştır. |
| **Maintainability** | TypeScript modülerliği sayesinde yeni AI prompt kuralları eklemek çok kolaydır. | `ChatView.tsx` 865 satırlık tek bir parça olduğundan frontend bakımı zordur. Hesaplama modüllerinde mock kodlar birikmiştir. |

---

## 4. Konumlandırma ve Farklılaşma Stratejisi

### Mevcut Konumlanma
USTA şu an bir **"Akademik Ajan & İstatistiksel Doğrulama Motoru"** olarak konumlanmaktadır. Diğer rakiplerin sadece literatür taramasına (SciSpace/Elicit) veya sadece metin yazımına (Jenni) odaklandığı pazarda USTA; literatür taraması, veri sağlığı denetimi, istatistiksel analiz planı ve IMRAD taslak yazımını **uçtan uca birleştiren tek araçtır.**

### Rakiplerden Ayrışma Noktaları
1.  **İstatistiksel Zeka:** Rakiplerin hiçbiri yüklenen veri setinin uç değerlerini denetlemez veya normallik testi sonucuna göre metindeki istatistiksel dili revize etmez. USTA bu boşluğu doldurmaktadır.
2.  **Strict Citation Matcher (Hallucination Guard):** Jenni AI gibi araçlar yazım esnasında kaynak uydurabilirken, USTA atıf denetim motoru ile sadece PubMed'den çekilen gerçek makalelerin atıflanmasını garanti altına alır.
3.  **Matematiksel Dil Güvencesi:** LaTeX matematik ifadelerinin kapalılık durumunu denetleyerek akademik çıktıda render hatası olmamasını sağlar.

### Rakiplerden Kopyalanması Gereken Özellikler
-   **PDF Upload & RAG (SciSpace/Elicit):** Araştırmacıların kendi bilgisayarlarındaki makaleleri sisteme besleyerek bunlardan veri çıkarmasını sağlamak.
-   **Canlı Google Forms Entegrasyonu:** Tasarlanan anket sorularını API üzerinden canlı anket linkine dönüştürmek.
-   **Word/LaTeX İhracatı (Overleaf/Jenni):** Üretilen taslağın dergilere gönderilmeye hazır formatta (.docx, .tex) indirilmesini sağlamak.

### Kaçınılması Gereken Stratejiler
-   **Kendi Makale Veritabanını Tutmak:** SciSpace'in 280M+ makale veritabanını taramak çok maliyetlidir. Bunun yerine PubMed, Semantic Scholar ve Crossref API'lerini hibrit kullanmak teknik maliyeti minimize eder.
-   **Jenerik Chatbot Olmak:** ChatGPT veya Claude ile doğrudan rekabet etmek yerine, sadece "akademik metodoloji ve istatistik" dikeyinde kalmak ürünü benzersiz kılacaktır.

---

## 5. Gap Analysis (Eksiklik Analizi)

Rakiplere kıyasla projedeki eksikliklerin etki dereceleri (1-10 arası) aşağıda listelenmiştir:

### 1. Kritik Fonksiyonel Eksikler
-   **PDF Dosyası Yükleme Desteği (Etki Puanı: 9/10):** Araştırmacılar sadece PubMed arama sonuçlarına bağlı kalmak istemez; kendi arşivlerindeki makaleleri de senteze dahil etmek isterler.
-   **Canlı Anket Linki Entegrasyonu (Etki Puanı: 8/10):** `survey_url` alanının her zaman `null` dönmesi kullanıcıyı form tasarladıktan sonra tekrar başka bir araca yönlendirir.
-   **Gerçek İstatistik Analiz Motoru (Etki Puanı: 8/10):** İstatistiksel testlerin mock formüller yerine arka planda çalışacak izole bir Python/R betiği ile gerçek veri setleri üzerinde koşulması gerekir.

### 2. Teknik ve Altyapısal Eksikler
-   **Veritabanı Entegrasyonu (Etki Puanı: 9/10):** Dosya tabanlı `project-memory.json` yapısı nedeniyle eşzamanlılık (concurrency) kilitlemeleri ve veri kaybı riski çok yüksektir.
-   **API Kimlik Doğrulama (Auth) ve Güvenlik (Etki Puanı: 9/10):** Path Traversal açığı bulunması ve Auth katmanı olmaması sistemi dış saldırılara tamamen açık hale getirir.
-   **Önbellek (Caching) Mekanizması (Etki Puanı: 7/10):** Aynı literatür aramaları için PubMed'e sürekli istek atılması rate-limit engellerine yol açar.

### 3. UX ve Tasarım Eksikleri
-   **Monolitik Frontend Durum Yönetimi (Etki Puanı: 7/10):** Zustand/Redux eksikliği nedeniyle `ChatView.tsx` içindeki durum güncellemelerinde tüm sayfanın gereksiz re-render olması.
-   **Doküman Önizleme Paneli (Etki Puanı: 6/10):** Üretilen Markdown taslağını yan panelde zengin metin (Rich Text) veya PDF formatında eşzamanlı önizleme yeteneğinin olmaması.

### 4. İş Modeli Eksikleri
-   **Kullanıcı Bazlı Yetkilendirme & Faturalandırma (Etki Puanı: 8/10):** Bireysel araştırmacılar ve kurumlar için üyelik limitleri (token limitörleri) ve ödeme geçidi (Stripe vb.) entegrasyonunun olmaması.

---

## 6. Stratejik Öneriler

### ⚡ Hızlı Kazanımlar (0-30 Gün) — Güvenlik ve Kararlılık
1.  **Giriş Güvenliği Sandbox:** API rotalarında `outputPath` parametresinin dışarıdan değiştirilmesini engelleyin; tüm dosya yazma işlemlerini `output/` klasörüne sabitleyin.
2.  **İstatistik Algoritması Düzeltmesi:** `stat-selector.ts` dosyasındaki parametric/non-parametric mantık koşulunu (Mann-Whitney U yerine independent t-test) hemen güncelleyin.
3.  **API Rate Limiting:** Express sunucusuna IP bazlı istek sınırlaması ekleyerek PubMed API anahtarlarınızı ve LLM bütçenizi koruyun.
4.  **Frontend Bileşen Bölme:** `ChatView.tsx` içindeki dev arayüz kodunu en az 3 alt bileşene (Sohbet Listesi, Giriş Alanı, Doküman Paneli) ayırın.

### 📅 Kısa Vadeli Geliştirmeler (1-3 Ay) — Veritabanı ve API Entegrasyonları
1.  **Prisma ve PostgreSQL Geçişi:** `project-memory.json` dosyasını veri tabanına taşıyarak eşzamanlı istek desteği kazandırın.
2.  **JWT Authentication:** Kullanıcı kayıt, giriş ve oturum yönetimini JWT token'ları ile güvenli hale getirin.
3.  **Google Forms API Entegrasyonu:** Tasarlanan anket formlarını otomatik olarak Google Forms üzerinde yayına alın ve linkini kullanıcıya iletin.
4.  **Dışa Aktarım (Export):** manuscript.md dosyasını Word (.docx) ve PDF formatına dönüştürerek indirme desteği sunun.

### 🚀 Orta Vadeli Geliştirmeler (3-12 Ay) — Bilimsel Derinleşme
1.  **Python Analiz Motoru:** Docker container'ı içinde çalışacak bir Flask API oluşturun. Bu API, kullanıcının yüklediği CSV dosyasını alıp Python `scipy.stats` ve `statsmodels` kütüphaneleriyle analiz etsin ve bulguları USTA'ya iletsin.
2.  **Ölçek ve Dergi Canlı Veritabanı:** Statik ölçek önerilerini PubMed MeSH terimleri ve harici dergi/ölçek indeks veri tabanlarına bağlayın.
3.  **PDF Upload & RAG:** Vector veritabanı (PGVector) kurarak kullanıcının kendi makale arşivlerini sisteme yüklemesini ve atıf yapabilmesini sağlayın.

### 🔮 Uzun Vadeli Rekabet Avantajları (12+ Ay) — SaaS ve Ajan Ekosistemi
1.  **Sanal Hakem Heyeti Ajanları:** Üretilen makaleyi yayına göndermeden önce 3 farklı LLM ajanına (Metodoloji Hakemi, İstatistik Hakemi, Dil Editörü) denetletip detaylı bir revizyon raporu sunun.
2.  **Kurumsal Workspace (B2B):** Laboratuvarlar, üniversiteler ve araştırma hastaneleri için ortak çalışma alanları (Workspaces) ve rol yönetimli takım hesapları.
3.  **Akademik İntihal Filtreleme Entegrasyonu:** Makalenin yapay zeka tarafından yazıldığının saptanmasını en aza indiren cümle varyasyon jeneratörleri ekleyin.
