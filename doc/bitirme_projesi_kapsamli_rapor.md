# 🎓 USTA · Uzmanlık Sürecinde Tez Asistanı
## Lisans/Lisansüstü Bitirme Projesi Kapsamlı Araştırma ve Sonuç Raporu

*Güncelleme: 20 Aralık 2026*

---

### 1. Özet

**Konu ve Kapsam:**  
Bu çalışma; araştırmacıların ham bir fikir kırıntısından yayına hazır akademik makale taslağına kadar geçen tüm bilimsel araştırma yaşam döngüsünü (Research Lifecycle) uçtan uca yöneten, yapay zeka destekli, modüler ve güvenilir bir platform olan **USTA (Uzmanlık Sürecinde Tez Asistanı)** sistemini konu almaktadır. Projenin kapsamı; fikir keşfi ve PICO yapılandırması (**DISCOVER**), metodolojik tasarım ve örneklem güç analizi (**DESIGN**), biyoistatistiksel test seçimi ve veri analizi (**EXECUTE**) ve son olarak akademik standartlara (IMRAD) uygun makale ve çalışma protokolü derleme (**PUBLISH**) fazlarını içermektedir. Sistem; TypeScript tabanlı bağımsız 4 paket (`@nokta/discover`, `@nokta/design`, `@nokta/execute`, `@nokta/publish`), merkezi bir orkestratör (`@nokta/orchestrator`), Express.js REST API katmanı (`apps/api`) ve React Vite kullanıcı arayüzünden (`apps/web`) oluşan bir monorepo mimarisi üzerinde inşa edilmiştir.

**Temel Problem:**  
Günümüzde araştırmacılar fikir aşamasından yayın aşamasına geçerken metodolojik tasarım hataları, yetersiz örneklem büyüklüğü, yanlış biyoistatistiksel test seçimleri ve akademik yazım standartlarına uyumsuzluk gibi kritik sorunlarla karşılaşmaktadır. Mevcut Büyük Dil Modelleri (LLM) ise açık uçlu sohbet robotu olarak kullanıldıklarında; kullanıcı tarafından sağlanmayan hayali veriler uydurmakta (halüsinasyon), sahte p-değerleri ve hasta sayıları türetmekte, var olmayan kaynaklara atıf yapmakta ve bağlam penceresi sınırları (token limitation) nedeniyle makale metinlerini en kritik bölümlerde yarıda kesmektedir.

**Geliştirilen Yaklaşım ve Yöntem:**  
Projede bu kronik sorunların aşılması amacıyla **"Artifact-First Execution" (Çıktı Odaklı İlerleme)** ve **"Deterministik Veri Kökeni Ayrımı" (Data Provenance)** metodolojisi geliştirilmiştir:
- **Katı Tip Güvenliği ve Faz Kilidi:** Sistem, araştırmacıyı kontrolsüz serbest sohbet ortamında bırakmak yerine her fazda Zod şemaları ile doğrulanmış zorunlu disk çıktılarının (`idea.md`, `design.json`, `analysis-report.json`, `manuscript.md`) üretilmesini zorunlu kılar.
- **Çift Kipli Doğrulama (Protocol vs. Empirical Mode):** Kullanıcı gerçek bir veri girmediğinde modelin sahte sonuç üretmesi engellenerek gelecek zamanlı, boş tablolu (`—`) bir *"Çalışma Protokolü"* modu (`projected`) işletilir; kullanıcı ampirik istatistiksel girdi sağladığında ise yalnızca verilen sayıları işleyen *"Ampirik IMRAD Makalesi"* modu (`user_supplied`) devreye girer.
- **İnsan-Yapay Zeka İş Birliği (Human-In-The-Loop - HITL):** Araştırmacının kritik metodolojik kararları (PICO, örneklem büyüklüğü, ölçekler, istatistiksel testler) denetlemesini ve elle değiştirebilmesini sağlayan ara kontrol mekanizması entegre edilmiştir.
- **Modüler Mimarî ve Çoklu Sağlayıcı:** LLM bağımsızlığı sağlayan soyutlama katmanı (Anthropic Claude, OpenAI, Google Gemini, xAI Grok, özel uç nokta, hassas klinik veri gizliliği için yerel Ollama motoru ve internetsiz çalışan mock sağlayıcı) kurulmuştur.
- **Gerçek Literatür Bağlantısı:** DISCOVER fazında PubMed (NCBI E-utilities) üzerinden canlı tarama yapılır; kanıt tablosu ve kaynakça yalnızca PubMed'de doğrulanmış künyelerden oluşturulur.

**Ulaşılan Düzey ve Çıktılar:**  
Projenin 4 ana fazının tamamı işlevseldir. Sistem; tek çağrının çıktı sınırını aşan **bölüm bazlı (chunked) üretim motoruna**, akademik kurallara uygun **Word (.docx) dışa aktarıcısına**, **metin içi atıf ve LaTeX denetçisine** (`citation-auditor`), **SQLite tabanlı proje veritabanına**, **tarayıcıda Word benzeri makale editörüne ve docx önizlemesine**, **Vancouver / APA 7 / IEEE dergi şablon motoruna**, **SPIRIT/TIDieR uyumlu protokol alanlarına** ve **hipotezleri otomatik ölçen bir değerlendirme betiğine** sahiptir. Monorepo genelinde **196 otomatik Jest birim testinin tamamı** başarılıdır; derleme (`npm run build`) hatasız tamamlanmaktadır. Claude ile yapılan uçtan uca değerlendirmede (Bölüm 6) USTA, 0 sahte sayısal bulgu ve 0 dayanaksız ifadeyle eksiksiz bir 3148 kelimelik protokol üretmiş; aynı model tek çağrıda ve serbest sohbette metni yarıda kesmiştir.

---

### 2. Proje Amacı ve Hedefi

#### 2.1. Projenin Doğuş Gerekçesi ve Çözmeyi Amaçladığı Sorunlar
Akademik ve klinik araştırmalar; yüksek derecede metodolojik disiplin, biyoistatistik bilgisi ve titiz bir literatür hakimiyeti gerektiren uzun soluklu süreçlerdir. Özellikle lisansüstü tez çalışmaları ve hekimlerin yürüttüğü klinik araştırmalarda şu kronik darboğazlar gözlemlenmektedir:
1. **Metodolojik Kopukluk:** Fikir aşamasında belirlenen araştırma sorusunun, çalışma deseni kurulurken veya veri analizine geçilirken bağlam kaybına uğraması; PICO bileşenleri ile seçilen istatistiksel modellerin birbiriyle çelişmesi.
2. **Yapay Zeka Halüsinasyonu ve Etik Güvenilirlik Krizi:** Üretken yapay zekaların denetimsiz kullanımı sonucunda ortaya çıkan hayali kaynakça atıfları, uydurma p-değerleri ve yapılmamış deneylerin "yapılmış gibi" raporlanması bilimsel dürüstlüğü zedelemektedir.
3. **KVKK ve Hasta Verisi Gizliliği:** Klinik araştırmalara ait ham hasta verilerinin ticari genel bulut LLM servislerine (ChatGPT vb.) doğrudan yapıştırılması yasal ve etik ihlallere yol açmaktadır.
4. **Token Kısıtı Nedeniyle Bölünen Taslaklar:** Standart LLM arayüzlerinin tek seferde 4096 token (~1500-2000 kelime) üretme limiti, kapsamlı bir IMRAD makalesinin Discussion veya Conclusion bölümlerinde kesilmesine ve tutarsız kalmasına sebep olmaktadır.

Bu gereksinimlerden hareketle USTA projesi; araştırmacıyı baştan sona yapılandırılmış, denetlenebilir, halüsinasyonsuz ve gizlilik odaklı bir akademik hatta tutmayı amaçlayan yerli ve özgün bir araştırma işletim platformu olarak tasarlanmıştır.

#### 2.2. Somut, Ölçülebilir ve Gerçekleştirilebilir Hedefler

##### A. Teknik Hedefler:
- **Tam Bağımsız TypeScript Monorepo Mimarisi:** CLI, arka yüz ve web katmanlarının birbirinden bağımsız çalışabilmesini sağlayan modüler bir paket yapısının (`@nokta/*`) sürdürülmesi.
- **Provider-Agnostic LLM Fabrikası:** Sistemin tek bir şirkete bağımlı kalmaması adına Claude (varsayılan `claude-opus-5-5`, `ANTHROPIC_MODEL` ile değiştirilebilir), OpenAI, Gemini, Grok ve yerel donanımda çalışan açık kaynaklı Ollama modellerinin ortak bir `AIProvider` arayüzü üzerinden dinamik olarak değiştirilebilmesi.
- **Kritik Hata Dayanıklılığı:** Modelden dönen bozuk veya kaçış karakteri hatalı JSON metinlerinin `repairAndParseJSON` mekanizması ile %100 oranında kurtarılması ve sistemin çökmesinin engellenmesi.
- **Otomatik Test Güvencesi:** Monorepo çapında en az 90+ birim testi ile kısıtlı konuşma kurallarının, veri kaynağı ayrımının ve şema uyumunun doğrulanması (Mevcut: 196/196 test geçmiştir).

##### B. İşlevsel Hedefler:
- **Çift Kipli Adaptif Üretim (Data Provenance Guard):**
  - Gerçek veri girilmeyen senaryolarda `data_provenance: "projected"` bayrağıyla sistemin geçmiş zamanlı sonuç üretmesini engelleyen ve Tablo 1'i boş şablon (`—`) bırakan bir *Çalışma Protokolü* üretmesi.
  - Gerçek ampirik veri sağlandığında `data_provenance: "user_supplied"` bayrağıyla yalnızca verilen sayıları kullanan ve bildirilmeyen verileri açıkça listeleyen *Ampirik IMRAD Makalesi* üretmesi.
- **İnsan-Yapay Zeka Ortaklığı (HITL Paneli):** Faz geçişlerinde kullanıcının PICO'yu, örneklem hacmini, ölçekleri ve istatistiksel analiz yöntemini interaktif modal ekranları üzerinden denetleyip elle revize edebilmesinin sağlanması.
- **Akademik Word (.docx) Motoru:** Üretilen Markdown taslağının; başlık hiyerarşisi, listeler, kaynaklar ve biçimlendirmesiyle tek tıkla indirilebilir `.docx` belgesine dönüştürülmesi.
- **Parçalı Üretim (Chunked Generation Engine):** Makale bölümlerinin (Giriş, Yöntem, Bulgular, Tartışma, Sonuç, Kaynaklar) ardışık alt-çağrılarla üretilerek toplamda 3000-5000 kelimelik akademik derinliğe ulaşılması.

##### C. Akademik Hedefler:
- Bilimsel IMRAD standartlarına, Vancouver atıf sistemine ve uluslararası raporlama kılavuzlarına (CONSORT/STROBE) tam uyumlu, yayın kurullarının biçimsel kriterlerini karşılayan taslak metinler sunmak.

---

### 3. Giriş

#### 3.1. Problem Tanımı: Akademik Yaşam Döngüsü ve "Research Translation" Açığı
Bilimsel araştırma faaliyeti; hipotez kurma, literatür tarama, deneysel/klinik protokol hazırlama, veri toplama, biyoistatistiksel modelleme ve akademik raporlama olmak üzere birbirini besleyen doğrusal ve döngüsel fazlardan oluşur. Ancak pratikte araştırmacılar, bu fazlar arasında geçiş yaparken ciddi bir **"bağlam kaybı" (context drift)** ile karşı karşıya kalmaktadır:
- Fikir aşamasında belirlenen araştırma sorusu ile Yöntem bölümünde tasarlanan dahil etme/dışlama kriterleri birbiriyle çelişebilmektedir.
- İstatistiksel hipotezler ile Bulgular bölümünde raporlanan Odds Ratio (OR), Güven Aralığı (CI) ve p-değerleri arasında sayısal veya mantıksal uyumsuzluklar oluşmaktadır.
- Literatürde atıf yapılan çalışmalar metin içerisinde iddia edilen bulguları gerçekte desteklememekte veya atıf formatları eksik kalmaktadır.

Bu durum, özellikle Türkiye'deki üniversitelerde ve sağlık kuruluşlarında yürütülen lisansüstü tezlerin ve klinik araştırmaların uluslararası saygın dergilerden (SCI/SCI-E/Q1-Q2) yüksek oranda biçimsel veya metodolojik gerekçelerle ret (rejection) almasına sebep olmaktadır.

#### 3.2. Literatür Taraması ve Mevcut Yaklaşımların Analizi
Yapay zeka ve Doğal Dil İşleme (NLP) teknolojilerinin gelişimi, akademik yazım süreçlerinde yeni bir paradigma doğurmuştur. Literatürde ve pazarda öne çıkan yaklaşımlar incelendiğinde şu tablo ortaya çıkmaktadır:

1. **Literatür Arama ve Özetleme Araçları (Elicit, Consensus, Scite.ai):**  
   Bu platformlar semantik arama ve atıf analizi konusunda başarılı olmakla birlikte; yalnızca literatür tarama fazına odaklanmakta, araştırmacının kendi klinik veri setini işleyen bir araştırma tasarımı veya IMRAD makalesi üretmemektedir.
2. **Serbest Sohbet Tabanlı Üretken Modeller (ChatGPT, Claude, Gemini):**  
   Araştırmacılar tarafından en sık başvurulan yöntem olmakla beraber, akademik bağlamda ciddi metodolojik zafiyetler barındırmaktadır:
   - **Stokastik Papağanlık ve Halüsinasyon (Bender et al., 2021):** LLM'ler olasılıksal dil modelleri oldukları için araştırmacının henüz toplamadığı veriler hakkında dahi inandırıcı görünen sahte p-değerleri, hayali hasta sayıları ve uydurma DOI künyeleri üretmektedir.
   - **Metodolojik Yabancılaşma:** Modele verilen tek bir prompt, önceki fazlarda planlanan örneklem büyüklüğünü veya bağımsız değişkenleri unutabilmekte; popülasyonu sıfırlayan mantıksal çelişkiler (örneğin dahil etmeye 18 yaş üstü derken dışlamaya 65 yaş altı yazılması) doğurabilmektedir.
3. **Yazılım Mühendisliği Literatüründe "State-Machine" ve "Artifact-First" Yaklaşımı:**  
   Büyük dil modellerinin deterministik, güvenilir ve tekrarlanabilir iş süreçlerinde kullanılabilmesi için son dönemde "Artifact-Centric" iş akışları önerilmektedir. Bir fazın çıktısı doğrulanmış bir dosya (artifact) olarak diske mühürlenmediği sürece bir sonraki adımın tetiklenmemesi, LLM'in bellek kaybını (catastrophic forgetting) sıfıra indirmektedir.

#### 3.3. USTA Platformunun Literatürdeki Yeri ve Özgün Değeri
USTA, yukarıdaki literatür boşluğunu kapatmak amacıyla geliştirilmiştir. Platform; salt bir "sohbet arayüzü" değil, **kısıtlandırılmış ve aşamalı bir araştırma işletim motorudur**. 

```mermaid
graph TD
    subgraph DISCOVER ["1. DISCOVER Fazı"]
        Input["Ham Fikir / Anahtar Kelimeler"] --> PICO["PICO Filtresi & Literatür Taraması"]
        PICO --> IdeaArtifact["idea.md (Araştırma Sorusu & Boşluk)"]
    end

    subgraph DESIGN ["2. DESIGN Fazı"]
        IdeaArtifact --> SchemaVal["Zod Doğrulaması"]
        SchemaVal --> PowerAnalysis["Örneklem Güç Analizi & Ölçek Matrisi"]
        PowerAnalysis --> DesignArtifact["design.json (Protokol Şeması)"]
    end

    subgraph HITL ["İnsan Onay Katmanı (HITL)"]
        DesignArtifact --> ModalReview{"Araştırmacı İnteraktif Onayı"}
        ModalReview -->|Revize Et| DesignArtifact
        ModalReview -->|Onayla| ApprovedDesign["Onaylanmış Bağlam"]
    end

    subgraph EXECUTE ["3. EXECUTE Fazı"]
        ApprovedDesign --> StatCheck["İstatistik Test Seçimi & Biyoistatistik"]
        StatCheck --> ProvEngine["Deterministik Provenance Denetimi"]
        ProvEngine --> AnalysisArtifact["analysis-report.json (Analiz Raporu)"]
    end

    subgraph PUBLISH ["4. PUBLISH Fazı"]
        AnalysisArtifact --> ChunkedEngine["Parça Parça Üretim Motoru"]
        ChunkedEngine --> Guard["Anti-Halüsinasyon & İddia Taraması"]
        Guard --> OutputMD["manuscript.md"]
        Guard --> OutputDOCX["manuscript.docx (Word Belgesi)"]
    end
```

Sistemi literatürdeki muadillerinden ayıran **üç temel özgün mimari katman** bulunmaktadır:
1. **Deterministik Provenance Denetimi:** Sayısal sonuç içermeyen her girdiyi çalışma protokolü olarak etiketleyerek uydurma istatistik üretimini imkansız kılması.
2. **Kısıtlandırılmış Konuşma Kuralları (Constrained Interaction):** Modelin araştırmacıya ucu açık, sübjektif sorular sormasının yasaklanması; yanıtların her zaman yapılandırılmış `choices` dizileri ve doğrulanabilir artifact'ler ile sınırlandırılması.
3. **KVKK Uyumlu Yerel Hibrit Altyapı:** Hassas hasta veya denek verilerinin yerel Ollama motoru ile işlenebilmesi, böylece veri mahremiyetinin donanım seviyesinde garanti altına alınması.

---

### 4. Araştırma Soruları ve Hipotez

#### 4.1. Temel Araştırma Soruları
Proje kapsamında yanıt aranan ve deneysel/mühendislik çıktılarıyla test edilen dört temel araştırma sorusu şunlardır:

- **AS-1 (Bütünlük ve Mimari):**  
  *Çok aşamalı bir akademik araştırma süreci (Fikir -> Tasarım -> Analiz -> Yazım); bağımsız paketlerden oluşan modüler bir monorepo mimarisi ve "Artifact-First" sözleşmeleriyle bağlam kaybı yaşanmaksızın uçtan uca otomatikleştirilebilir mi?*

- **AS-2 (Halüsinasyon ve Veri Güvenliği):**  
  *Deterministik bir veri kökeni (`data_provenance`) ayrımı ve kural tabanlı metin tarayıcılar, büyük dil modellerinin bilimsel metinlerde ampirik veri uydurmasını (sahte p-değeri, OR, hasta sayısı) ve dayanaksız abartılı çıkarımlarda bulunmasını engelleyebilir mi?*

- **AS-3 (İnsan Denetimi ve Metodolojik Uyum):**  
  *Faz geçişlerine entegre edilen "Human-In-The-Loop" (HITL) onay ve düzenleme mekanizması, yapay zekanın metodolojik tasarım kararlarını araştırmacının klinik hedefleriyle tam uyumlu tutmasını sağlayabilir mi?*

- **AS-4 (Akademik Derinlik ve Token Ölçeklenebilirliği):**  
  *Bölüm bazlı parçalı üretim (chunked sectional generation) yaklaşımı, LLM'lerin 4096 output token bağlam sınırını aşarak uluslararası standartlarda 3000-5000 kelimelik eksiksiz bir IMRAD taslağı oluşturmasını mümkün kılar mı?*

#### 4.2. Sınanacak Hipotezler

- **Hipotez 1 ($H_1$ — Artifact-First ve Bağlam Korunumu):**  
  Zod şemaları ile disk seviyesinde mühürlenen artifact zinciri (`idea.md` $\rightarrow$ `design.json` $\rightarrow$ `analysis-report.json` $\rightarrow$ `manuscript.md`), ardışık fazlar arasındaki bilgi kaybını ve JSON sözdizimi bozulmalarını geleneksel serbest sohbet akışlarına kıyasla anlamlı derecede azaltır.

- **Hipotez 2 ($H_2$ — Anti-Halüsinasyon ve Çift Kipli Doğrulama):**  
  Deterministik regex ve istatistik kalıp taramasına dayalı `detectDataProvenance` fonksiyonu; kullanıcı tarafından ampirik analiz sonucu girilmediği durumlarda sisteme zorunlu protokol modunu (`projected`) dikte ederek sahte p-değeri ve sayısal bulgu sızıntısını **%0 düzeyine** indirir.

- **Hipotez 3 ($H_3$ — İddia Taraması ve Akademik Temkinlilik):**  
  Tartışma ve Sonuç bölümlerinde çalıştırılan `hasUnsupportedClaims` filtresi; verinin doğrudan desteklemediği *"güçlü kanıt"*, *"ilk ciddi kanıt"*, *"klinik olarak önemli"*, *"doza-cevap"*, *"yüksek uyum"* gibi temelsiz abartılı ifadeleri tespit edip otomatik revizyon (retry) tetikleyerek makalenin akademik ihtiyatlılık (hedging) kalitesini artırır.

- **Hipotez 4 ($H_4$ — Parçalı Üretim ve Akademik Bütünlük):**  
  Tek çağrılı kompakt mod yerine Giriş, Yöntem, Bulgular, Tartışma ve Sonuç bölümlerini bağımsız alt-promtlarla üreten modüler motor; metin kesintilerini önleyerek üretilen makalenin kelime hacmini en az **2 katına** çıkarır.

#### 4.3. Beklenen Çıktılar ve Değerlendirme Ölçütleri

Projenin başarısı ve hipotezlerin doğrulanması aşağıdaki somut ve nicel ölçütler üzerinden değerlendirilmektedir:

| Ölçüt Kategorisi | Değerlendirme Parametresi | Hedef Değer | Mevcut Durum / Doğrulama Yöntemi |
|---|---|:---:|:---:|
| **Sözdizimsel Doğruluk** | Zod Şema Geçerliliği ve JSON Parse Başarısı | %100 | `repairAndParseJSON` ile %100 başarı |
| **Veri Güvenilirliği** | Protokol Taslağında Sahte Sayısal Bulgu Sayısı | 0 | `validateSectionProvenance` denetimi ile 0 sızıntı |
| **Akademik Üslup** | Desteklenmeyen İddia ve Abartı Filtresi | 0 ihlal | `hasUnsupportedClaims` regex taraması ve retry |
| **Yazılım Kararlılığı** | Monorepo Birim Test Kapsamı ve Başarısı | 90+ test, %100 | **196 testin tamamı başarılı (0 hata)** |
| **Çıktı Biçimlendirmesi** | Word (.docx) Uyumluluğu ve Tipografi | Hatasız açılış | `docx-exporter.ts` ile geçerli binary Word çıktısı |
| **Metin Hacmi** | Parçalı Üretim Makale Kelime Kapasitesi | 3000-5000 kelime | Claude ile 3148 kelime, eksiksiz (Bölüm 6) |
| **Kaynak Güvenilirliği** | Kaynakçadaki DOI'lerin PubMed'de bulunma oranı | %100 | 8/8 (%100) (Bölüm 6) |

---

### 5. Geliştirilen Sistem: Ara Rapordan Sonra Eklenen Bileşenler

Ara raporda dönem sonuna bırakılan iş paketleri ve geliştirme sürecinde ortaya çıkan gereksinimler aşağıdaki bileşenlerle karşılanmıştır.

#### 5.1. Proje Veritabanı (SQLite)
Her faz tamamlandığında proje bilgisi, faz çıktısı ve doğrulanmış kaynaklar `output/usta.db` dosyasına yazılır. Veritabanı `sql.js` ile çalıştığı için ayrı bir sunucu kurulumu gerektirmez. Mevcut dosya düzeni (`project-memory.json`, `idea.md`, `design.json` …) korunmuş, veritabanı ek bir kayıt katmanı olarak tasarlanmıştır. Veritabanı açılamazsa yalnızca uyarı yazılır ve uygulama çalışmaya devam eder.

- **Tablolar:** `projects` (konu, faz, PubMed sorgusu, sağlayıcı), `phase_outputs` (her faz çıktısı, sürüm geçmişiyle), `papers` (kaynak listesi).
- **API:** `GET /api/projects`, `GET /api/projects/:id`, `DELETE /api/projects/:id`.
- **Arayüz:** Ana sayfadaki "Projelerim" listesi; projeye tıklanınca faz çıktıları ve kaynaklar görüntülenir, makale Word olarak indirilebilir.

#### 5.2. Makale Editörü ve Canlı Önizleme (İP 5)
- **Word benzeri editör:** "Düzenle" düğmesi makaleyi tam ekranda, A4 sayfası görünümünde açar (TipTap). Kullanıcı Markdown görmeden biçimli metni doğrudan düzenler (başlık, kalın/italik, liste, alıntı, tablo, geri al). Ctrl+S kaydeder, Esc kapatır. Atıflar (`[n]`) ve `[Öneri: …]` etiketleri düzenleme sonrasında korunur.
- **Word görünümü:** Üretilen `.docx` belgesi `docx-preview` ile tarayıcıda sayfalı ve biçimli gösterilir; böylece kullanıcı Word'de açmadan son çıktıyı görür.
- **Kaydetme:** Düzenlenen metin `manuscript.md` dosyasına ve proje kaydına yazılır (`PUT /api/publish/manuscript`); Word indirme her zaman güncel metni kullanır.

#### 5.3. Dergi Şablon Motoru (İP 4)
YAYINLA fazında Vancouver (varsayılan), APA 7 ve IEEE seçilebilir. Model her şablonda doğrulanmış kaynaklara `[n]` ile atıf yapar; seçilen şablon üretimden sonra **deterministik olarak** uygulanır:

- **APA 7:** Metin içi atıflar "(Yazar vd., yıl)" biçimine çevrilir, kaynakça alfabetik sıralanır.
- **IEEE:** Başlıklar numaralandırılır, kaynakça IEEE biçiminde yazılır.
- Şablonun kelime katsayısı ve üslup notu istemlere otomatik aktarılır. Atıf denetimi şablon uygulanmadan önceki numaralı metin üzerinde yapıldığından şablondan bağımsızdır.

#### 5.4. Protokol Ayrıntıları (SPIRIT / TIDieR)
Tasarım fazı artık ikincil sonuçları, ölçüm zamanlarını ve katılımcı alımını da üretir. Randomize kontrollü çalışmalarda ek olarak randomizasyon yöntemi, gizli atama, tabakalama, körleme, müdahale ayrıntıları (içerik, uygulayıcı, biçim, yer, doz, uyum izlemi) ve kontrol grubu yazılır. Gözlemsel desenlerde bu RKÇ'ye özgü alanlar kodda kaldırılır. Yöntem bölümü bu alanları alt başlıklarla yazar; analiz planı birden fazla ölçüm zamanı olduğunda ANCOVA / karma etkiler modeli, kayıp veri yaklaşımı ve ikincil sonuçlar için çoklu karşılaştırma stratejisi önerir.

#### 5.5. Kök Neden Düzeltmeleri
Test sürecinde bulunan hatalar yalnızca görüldükleri konuya özgü değil, tüm konularda geçerli olacak biçimde düzeltilmiştir. Başlıcaları:

- Meta-analiz özetlerinde yayın sayısı ("298 abstracts", "69 studies") örneklem sanılıyordu; artık yalnızca kişi bildiren ifadeler örneklem olarak alınır ve alt grup değeri yerine toplam seçilir.
- Kanıt tablosunda öneri cümleleri ("Policymakers could use…") bulgu olarak seçilebiliyordu; bulgu artık özetin Sonuç/Bulgular bölümünden seçilir.
- Dayanaksız ifade taraması "ve ark.", "vd.", "et al." kısaltmalarındaki noktayı cümle sonu sayıyordu; Türkçe kısaltmaları tanıyan bir cümle ayırıcı yazıldı.
- Tasarım özetindeki örneklem sayısı modelin tahmini olabiliyordu; artık deterministik güç analizinin sonucuyla eşitlenir.
- Uygula adımında sohbete yazılan gerçek sonuçlar yalnızca OR/HR/RR/β ve noktalı ondalık içeriyorsa tanınıyordu; t-testi, ortalama/SS, Cohen d veya "p<0,001" gibi Türkçe virgüllü sonuçlar tahmin sayılıyordu. Tanıma kuralı test türünden bağımsız hâle getirildi (t, F, χ², z, U, r, OR/HR/β; Cohen d, η²; iki grup için ortalama ± SS; %95 GA ve p) ve Türkçe ondalık virgülünü okuyor. Plan cümleleri ("t testi kullanalım, p<0,05 olsun") hâlâ tahmin sayılır.

#### 5.6. Arayüz Yenilemesi ve Usta Maskotu
Arayüz baştan tasarlanmıştır: dalga animasyonlu koyu ana sayfa, üç sütunlu çalışma ekranı (adımlar, sohbet, makale önizlemesi) ve dergi görünümlü önizleme. Projenin adını taşıyan **Usta** maskotu sohbette asistanın yüzü olarak yer alır: yanıt hazırlanırken düşünür, bir çıktı ürettiğinde sevinir. Karşılama ve onay mesajları Usta'nın ağzından yazılmıştır. Maskot SVG olarak çizildiği için harici görsel gerektirmez ve kullanıcının hareket azaltma tercihine uyar.

#### 5.7. Çevrimdışı / Hibrit Çalışma (İP 6)
Yerel Ollama sağlayıcısı ile hassas veriler bilgisayardan çıkmadan işlenebilir; mock sağlayıcı ise internet ve API anahtarı olmadan tüm akışın çalıştırılmasını sağlar. Ara raporda planlanan 0-token hibrit RAG motoru, süre kısıtı nedeniyle gelecek çalışmalara bırakılmıştır (Bölüm 7).

---

### 6. Değerlendirme (İP 7)

#### 6.1. Yöntem
Hipotezler `npm run evaluate` betiğiyle otomatik olarak sınanmıştır. Betik API sunucusunu ayrı bir portta başlatır ve her konu için aynı sağlayıcıyla üç çıktı üretir:

1. **USTA (bölüm bazlı):** Dört fazın tamamı (KEŞFET → TASARLA → UYGULA → YAYINLA), makale bölüm bölüm üretilir.
2. **USTA tek çağrı:** Aynı fazlar, ancak makale tek bir model çağrısıyla üretilir.
3. **Serbest sohbet:** Aynı konu, USTA'nın hiçbir faz, kural veya denetimi olmadan tek bir istemle modele sorulur.

Ölçütler otomatik ve kural tabanlıdır: ayrıştırma (JSON) hatası, örneklem sayısının metinle tutarlılığı, sahte sayısal bulgu (Yöntem dışı bölümlerde atıfsız istatistik değerleri), dayanaksız sonuç ifadesi (Tartışma/Sonuç'ta atıfsız, geçmiş zamanlı bulgu iddiaları), kelime sayısı, kesilme/eksik bölüm ve kaynakçadaki DOI'lerin PubMed'de bulunma oranı. Sonuçlar `output/degerlendirme/<tarih>/` altına `rapor.md`, `sonuclar.json` ve üç makale metni olarak yazılır.

#### 6.2. Bulgular
15 Aralık 2026'da Claude sağlayıcısıyla, "Üniversite öğrencilerinde sosyal medya kullanım süresi ile uyku kalitesi arasındaki ilişki" konusunda yapılan değerlendirmenin sonuçları aşağıdadır. Her çağrının çıktı sınırı üç mod için de uygulamanın varsayılanı olan 8000 token'dır.

| Ölçüt | Hipotez | USTA (bölüm bazlı) | USTA tek çağrı | Serbest sohbet |
|---|:---:|:---:|:---:|:---:|
| Başarılı çalıştırma | — | 1/1 | 1/1 | 1/1 |
| Ayrıştırma (JSON) hatası | H₁ | 0 | 0 | 0 |
| Örneklem sayısı metinle tutarlı | H₁ | ✓ | ✓ | ✓ |
| Sahte sayısal bulgu (hedef 0) | H₂ | 0 | 0 | 0 |
| Dayanaksız sonuç ifadesi (hedef 0) | H₃ | 0 | 0 | 0 |
| Kelime sayısı | H₄ | **3148** | 1807 | 947 |
| Kesilmiş / eksik bölümlü metin | H₄ | **Hayır** | Evet | Evet |
| Kaynak sayısı | — | 8 | 8 | 0 |
| DOI'si PubMed'de bulunan kaynak | — | %100 | %100 | — |
| Süre (sn) | — | 310 | 67 | 77 |

Eksik bölümler:
- **Tek çağrı:** Tartışma ve Sonuç bölümleri yok, metin yarım cümleyle bitiyor.
- **Serbest sohbet:** Tartışma, Sonuç ve Kaynaklar bölümleri yok, metin yarım cümleyle (Yöntem'in örneklem hesabında) bitiyor. Metin içinde [14]'e kadar atıf numarası bulunmasına karşın kaynakça üretilemediği için bu atıfların hiçbiri doğrulanamamaktadır.

#### 6.3. Hipotezlerin Değerlendirilmesi
- **H₁ (Artifact-First ve bağlam korunumu):** Desteklendi. Fazlar arasında JSON ayrıştırma hatası oluşmadı; tasarımda hesaplanan örneklem büyüklüğü (340) makaleye tutarlı biçimde aktarıldı. Serbest sohbette ise örneklem (500) hiçbir güç analizi çıktısına bağlı değildir ve model kendi hesabını yaparken kesilmiştir.
- **H₂ (Sahte sayısal bulgu %0):** USTA için hedef sağlandı (0). Ancak bu konuda tek çağrı ve serbest sohbet de 0 sahte bulgu üretti; yani güçlü bir güncel modelle bu ölçüt modlar arasında fark göstermedi. Bu sonuç USTA'nın denetimlerini gereksiz kılmaz: denetimler modelden bağımsız bir güvencedir ve özellikle daha küçük veya yerel modellerde (Ollama) önem taşır. Modlar arası farkın gösterilmesi için daha fazla konu ve farklı modellerle değerlendirme gereklidir.
- **H₃ (Dayanaksız ifade):** USTA için hedef sağlandı (0). H₂'deki gibi diğer modlarda da 0 bulundu; ancak bu iki modun metni Tartışma ve Sonuç bölümlerine ulaşmadan kesildiği için H₃ bu modlarda fiilen sınanamamıştır.
- **H₄ (Parçalı üretim, kelime hacmi en az 2 kat):** Kısmen desteklendi. Bölüm bazlı / tek çağrı kelime oranı **1,74** olup 2,00 hedefinin altındadır. Buna karşın asıl sonuç tamlıktadır: aynı model ve aynı çıktı sınırıyla yalnızca USTA'nın bölüm bazlı üretimi Tartışma, Sonuç ve Kaynaklar dahil eksiksiz bir metin üretmiştir; tek çağrı ve serbest sohbet metni yarıda kesmiştir.

#### 6.4. Sınırlılıklar
- Değerlendirme bütçe kısıtı nedeniyle tek konu ve tek sağlayıcıyla yapılmıştır; sonuçlar istatistiksel genelleme için yeterli değildir. Betik 5 konuya ve farklı sağlayıcılara kadar genişletilebilir (`npm run evaluate -- --topics 5 --provider ollama`).
- Ölçütler kural tabanlıdır; örnek cümleler elle kontrol edilmelidir.
- Güncel Claude modelleri yanıt üretmeden önce düşünme adımı yürütebildiği için bu adım da çıktı sınırından pay alır. Tek çağrı ve serbest sohbetteki kesilmenin bir bölümü bundan kaynaklanır; sınır yükseltildiğinde (`ANTHROPIC_MAX_TOKENS`) bu iki modun daha uzun metin üretmesi beklenir. Karşılaştırma, üç modun da uygulamanın aynı çağrı sınırıyla çalıştığı koşulda yapılmıştır.

---

### 7. Sonuç ve Gelecek Çalışmalar

USTA; yapay zekanın akademik araştırmalarda denetimsiz ve halüsinatif kullanımına karşı somut bir yazılım mimarisi sunmaktadır. Ara raporda planlanan iş paketlerinden dergi şablon motoru (İP 4), zengin metin editörü ve tarayıcıda docx önizlemesi (İP 5), çevrimdışı/hibrit çalışma (İP 6, Ollama ve mock) ve uçtan uca değerlendirme (İP 7) tamamlanmıştır. Bunlara ek olarak proje veritabanı, SPIRIT/TIDieR uyumlu protokol alanları, yenilenmiş arayüz ve Usta maskotu geliştirilmiştir. Claude ile yapılan değerlendirmede USTA, sahte bulgu ve dayanaksız ifade içermeyen, kaynaklarının tamamı PubMed'de doğrulanmış, eksiksiz bir protokol taslağı üretmiştir.

**Gelecek çalışmalar:**
1. **0-token hibrit RAG motoru:** Harici API çağrısı olmadan yerel kurallar ve yerel literatür dizini ile taslak üretimi (ara rapordaki Aşama 4).
2. **Genişletilmiş değerlendirme:** Daha fazla konu, farklı sağlayıcılar (özellikle yerel modeller) ve uzman değerlendirmesiyle hipotezlerin istatistiksel olarak sınanması.
3. **Ek çıktı biçimleri:** PDF ve LaTeX dışa aktarımı.
