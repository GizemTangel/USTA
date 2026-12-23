# 🎓 USTA · Uzmanlık Sürecinde Tez Asistanı

_Bir noktadan makaleye: nokta kadar küçük bir araştırma fikrini PubMed'de doğrulanmış kaynaklarla bir araştırma sorusuna, çalışma tasarımına, analiz planına ve yayına hazır bir makale taslağına büyüten araştırma asistanı._

![USTA](assets/USTA.png)

> USTA, araştırmacıyı açık uçlu bir sohbetle baş başa bırakmak yerine araştırmayı dört adıma böler (Keşfet → Tasarla → Uygula → Yayınla). Her adım somut ve denetlenebilir bir çıktı üretir; kaynaklar PubMed'de doğrulanır, örneklem büyüklüğü güç analiziyle hesaplanır ve model gerçek veri olmadan sonuç uydurmaz.

---

## 📺 Canlı Önizleme & Tanıtım

[![USTA Platform Walkthrough](https://img.shields.io/badge/USTA-Video__Walkthrough-red?style=for-the-badge&logo=youtube)](https://youtu.be/5n0VtmWZDA0)

---

## ✨ Öne Çıkan Özellikler

- **Dört adımlı akış:** Keşfet → Tasarla → Uygula → Yayınla. Her adımın çıktısı bir sonrakine bağlam olarak aktarılır ve projeler SQLite'ta saklanır.
- **Doğrulanmış kaynaklar:** Literatür PubMed'de canlı taranır; kaynakçaya yalnızca PMID/DOI'si doğrulanan makaleler girer.
- **Deterministik hesaplar:** Örneklem büyüklüğü güç analiziyle, kaynakça ve atıf sırası kodla belirlenir; model bu sayıları değiştiremez.
- **Uydurma sonuç yok:** Gerçek analiz verisi girilmezse makale bulgu içermez, yalnızca analiz planı ve beklenen bulgular çerçevesi yazılır.
- **Bölüm bölüm makale yazımı:** Uzun ve kesintisiz taslaklar; tek çağrıda yazılan metinlerdeki yarım kalma sorunu yaşanmaz.
- **Dergi biçimi:** Vancouver, APA 7 ve IEEE; makale yazıldıktan sonra da yeniden üretim yapmadan değiştirilebilir.
- **İnsan onayı:** Her çıktı incelenip düzeltilebilir; öneri ve varsayımlar işaretlenir, araştırmacı tek tek ya da toplu onaylar.
- **Word çıktısı:** Makale `.docx` olarak indirilebilir, uygulama içinde sayfalı Word görünümüyle önizlenir.
- **Çoklu model:** Claude, OpenAI, Gemini, Grok, yerel Ollama (hassas veri modu) ve çevrimdışı Mock.

---

## 🏗️ Monorepo Mimarisi

USTA, npm workspaces ile kurulmuş bir TypeScript monorepo'dur. Her adım bağımsız bir pakettir; API ve arayüz bu paketleri bir araya getirir.

```mermaid
graph TD
    Web["apps/web · React arayüzü"] --> API["apps/api · Express API + SQLite"]
    API --> Orchestrator["packages/orchestrator · sağlayıcılar, bellek, CLI"]
    API --> Discover["packages/discover · Keşfet"]
    API --> Design["packages/design · Tasarla"]
    API --> Execute["packages/execute · Uygula"]
    API --> Publish["packages/publish · Yayınla"]
    Discover -.-> Orchestrator
    Design -.-> Orchestrator
    Execute -.-> Orchestrator
    Publish -.-> Orchestrator
    Discover -.-> PubMed[("PubMed / NCBI E-utilities")]
```

| #   | Paket                 | Adım        | Girdi                                   | Çıktı                                                                                                                       |
| --- | --------------------- | ----------- | --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| 1   | `@nokta/discover`     | Keşfet      | Konu ya da anahtar kelimeler            | `idea.md`: PICO, araştırma sorusu, PubMed'de doğrulanmış kaynaklara dayalı literatür boşluğu                                 |
| 2   | `@nokta/design`       | Tasarla     | Araştırma fikri                         | `design.json`: desen, güç analiziyle örneklem, dahil etme/dışlama ölçütleri, ölçekler, kanıt tablosu, protokol ayrıntıları   |
| 3   | `@nokta/execute`      | Uygula      | Tasarım + (varsa) gerçek analiz sonuçları | `analysis-report.json`: uygun istatistiksel test ve gerekçesi; veri yoksa sonuç içermeyen analiz planı                       |
| 4   | `@nokta/publish`      | Yayınla     | Önceki adımların çıktıları              | `manuscript.md` / `.docx`: bölüm bölüm yazılmış, atıfları denetlenmiş, dergi biçimine göre düzenlenmiş makale taslağı        |
| 5   | `@nokta/orchestrator` | Orkestratör | `.env`, CLI                             | `project-memory.json`: adımlar arası bağlam; yapay zekâ sağlayıcıları ve JSON onarımı                                       |

---

## ⚙️ Nasıl Çalışır?

### 1. Keşfet: fikirden araştırma sorusuna

Kullanıcı ana sayfaya bir konu yazıp **Noktayı büyüt** der. Konu PICO'ya (Popülasyon, Müdahale, Karşılaştırma, Sonuç) dönüştürülür, PubMed'de canlı olarak taranır (en fazla 60 aday, en ilgili 15 makale) ve literatür boşluğu yalnızca bu doğrulanmış kaynaklara dayanarak yazılır. Kaynaklar PMID ve DOI ile listelenir.

> **Literatür kaynağı:** Varsayılan olarak gerçek PubMed taraması yapılır (`USTA_LITERATURE_SOURCE=pubmed`). İnternet yoksa veya PubMed yanıt vermezse kaynaklar "doğrulanmamış" işaretlenir ve kaynakçaya alınmaz. Çevrimdışı demo için `USTA_LITERATURE_SOURCE=mock` kullanılabilir.

### 2. Tasarla: desen, örneklem ve protokol

Araştırma sorusuna uygun desen (randomize kontrollü, kohort, kesitsel vb.) seçilir. Örneklem büyüklüğü modelin tahminiyle değil, **deterministik güç analiziyle** hesaplanır (iki ortalama, iki oran, sayım verisi vb.; kayıp payı dahil) ve metindeki tüm örneklem ifadeleri bu sayıyla eşitlenir. Dahil etme/dışlama ölçütleri, ölçekler, kanıt tablosu ve protokol ayrıntıları üretilir.

### 3. Uygula: analiz ve yorum

Tasarıma göre uygun istatistiksel test seçilir ve gerekçelendirilir. Kullanıcı gerçek analiz sonuçlarını sohbete yazarsa (grup ortalaması ± SS, t/F/χ²/r/U istatistiği, OR/HR/RR/β, Cohen d/η², %95 GA, p) yorum bu verilere göre yapılır. Gerçek sonuç olup olmadığına model değil kod karar verir; test türünden bağımsız çalışır ve Türkçe ondalık virgülünü (ör. `p<0,001`) tanır. Sonuç girilmezse sistem **sonuç uydurmaz**, yalnızca analiz planı ve raporlama çerçevesi yazar ve bunu açıkça belirtir.

### 4. Yayınla: makale taslağı

Makale tek seferde değil **bölüm bölüm** yazılır (Özet, Giriş, Yöntem, Beklenen Bulgular, Tartışma, Sonuç). Ardından:

- **Atıf denetimi:** Metindeki her [n] atfı doğrulanmış bir kaynağa bağlanır; kaynakça atıf sırasına göre otomatik oluşturulur, atıf yapılmayan kaynaklar listeye alınmaz.
- **Dergi biçimi:** Vancouver, APA 7 veya IEEE. Biçim, makale yazıldıktan sonra da yeniden üretim yapmadan değiştirilebilir.
- **Tutarlılık düzeltmeleri:** Örneklem sayıları, tekrar eden varsayımlar, tablo/şekil şablonları ve özet uzunluğu otomatik denetlenir.
- **Yer tutucular:** Araştırmacının karar vermesi gereken değerler `[Öneri: ...]`, doğrulanması gerekenler `[Varsayım: ...]` olarak işaretlenir ve makalenin sonunda "Tamamlanması Gereken Bilgiler" listesinde toplanır.

### Arayüz

- **Ana sayfa:** "Araştırmanda hangi noktadasın?" Konu kutusu, model seçimi, dört adım kartı ve kayıtlı projeler (SQLite).
- **Çalışma ekranı:** Solda adımlar ve model/dergi biçimi seçimi, ortada sohbet, Yayınla adımında sağda makale önizlemesi. Tasarım ve analiz çıktıları okunabilir kartlar olarak gösterilir; **İncele ve düzenle** ile araştırmacı her çıktıyı düzeltip onaylayabilir.
- **Usta maskotu:** Sohbette asistan, projenin adını taşıyan "Usta" karakteriyle konuşur; yanıt hazırlanırken düşünür, bir çıktı ürettiğinde sevinir. Ana sayfada ve makale önizlemesinin boş hâlinde de yer alır (SVG, harici görsel gerektirmez; hareket azaltma tercihine uyar).
- **Makale editörü:** Word benzeri tam ekran editör; öneriler renkli işaretlenir, **Sıradaki öneri** ile tek tek gezilir veya **Tümünü onayla** ile kabul edilir. **Word görünümü** belgeyi sayfalı gösterir, **Word indir** `.docx` üretir.

---

## 🖼️ Ekran Görüntüleri

### Ana sayfa

![Ana sayfa](assets/screenshots/ana-sayfa.png)

### Keşfet: araştırma sorusu ve PubMed kaynakları

![Keşfet adımı](assets/screenshots/kesfet.png)

### Tasarla: desen, örneklem ve güç analizi

![Tasarla adımı](assets/screenshots/tasarla.png)

### Uygula: istatistiksel test ve analiz planı

![Uygula adımı](assets/screenshots/uygula.png)

### Yayınla: makale önizlemesi

![Yayınla adımı](assets/screenshots/yayinla.png)

### Makale editörü

![Makale editörü](assets/screenshots/editor.png)

---

## 📁 Proje Yapısı

```text
USTA/
├── apps/
│   ├── api/                 # Express API (port 3001), SQLite (sql.js), değerlendirme betiği
│   │   └── src/routes/      # discover, design, execute, publish, review, projects
│   └── web/                 # React 19 + Vite + Tailwind arayüzü, TipTap makale editörü
├── packages/
│   ├── orchestrator/        # Yapay zekâ sağlayıcıları, proje belleği, niyet sınıflandırma, CLI
│   ├── discover/            # PubMed istemcisi, PICO, araştırma sorusu, literatür boşluğu
│   ├── design/              # Güç analizi, örneklem eşitleme, ölçekler, kanıt tablosu, protokol
│   ├── execute/             # Test seçimi, varsayım kontrolü, veri kökeni, sonuç yorumu
│   └── publish/             # Bölüm üretimi, atıf denetimi, dergi şablonları, .docx dışa aktarma
├── fixtures/                # CLI ve testler için örnek girdiler
├── doc/                     # Proje raporu ve örnek değerlendirme çıktısı
├── assets/                  # Logo ve ekran görüntüleri
└── .env.example             # Çevre değişkeni şablonu
```

## 🧰 Teknoloji Yığını

| Katman | Teknolojiler |
| --- | --- |
| Arayüz | React 19, TypeScript, Vite, Tailwind CSS 4, TipTap (editör), docx-preview, axios |
| Sunucu | Node.js, Express, sql.js (SQLite), docx |
| Yapay zekâ | Anthropic Claude (varsayılan `claude-opus-5-5`), OpenAI, Google Gemini, xAI Grok, Ollama |
| Literatür | NCBI E-utilities (PubMed) |
| Doğrulama ve test | Zod, Jest |

## 🔌 API Uç Noktaları

| Yöntem | Yol | Açıklama |
| --- | --- | --- |
| `POST` | `/api/discover` | Konudan PICO, araştırma sorusu ve PubMed'e dayalı literatür boşluğu |
| `POST` | `/api/design` | Çalışma deseni, güç analiziyle örneklem, ölçütler ve protokol |
| `POST` | `/api/execute` | İstatistiksel test seçimi ve (veri varsa) sonuç yorumu |
| `POST` | `/api/publish` | Bölüm bölüm makale taslağı |
| `POST` | `/api/publish/restyle` | Makaleyi başka bir dergi biçimine çevirme (Vancouver / APA 7 / IEEE) |
| `PUT` | `/api/publish/manuscript` | Editörde düzenlenen makaleyi kaydetme |
| `POST` / `GET` | `/api/publish/docx` | Word (`.docx`) çıktısı üretme ve indirme |
| `POST` | `/api/review` | Araştırmacının düzelttiği çıktıyı kaydetme (insan onayı) |
| `GET` | `/api/projects` | Kayıtlı projeleri listeleme |
| `GET` / `DELETE` | `/api/projects/:id` | Proje ayrıntısı / silme |
| `GET` | `/api/health` | Sağlık kontrolü |

---

## 🚀 Kurulum ve Çalıştırma

### Gereksinimler

- **Node.js:** v20.x veya üzeri
- **npm:** v10.x veya üzeri

### 1. Bağımlılıkların Yüklenmesi ve Derleme

```bash
npm install
npm run build
```

> Not: Kök `build` betiği paketleri bağımlılık sırasına göre derler (orchestrator → adım paketleri → CLI → api/web). Paketleri tek tek derlemeniz gerekmez.

### 2. Çevre Değişkenleri

Kök dizindeki `.env.example` dosyasını `.env` olarak kopyalayıp kullanacağınız sağlayıcının API anahtarını girin. Claude için model `ANTHROPIC_MODEL` ile ya da CLI'da `--model` bayrağıyla değiştirilebilir.

```bash
cp .env.example .env
```

Önemli değişkenler:

| Değişken | Açıklama |
| --- | --- |
| `USTA_ACTIVE_PROVIDER` | Varsayılan sağlayıcı: `mock`, `claude`, `openai`, `gemini`, `grok`, `ollama` |
| `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL` | Claude anahtarı ve modeli (varsayılan `claude-opus-5-5`) |
| `OPENAI_API_KEY`, `GEMINI_API_KEY`, `GROK_API_KEY` | Diğer bulut sağlayıcıların anahtarları |
| `OLLAMA_HOST`, `OLLAMA_MODEL` | Yerel Ollama sunucusu |
| `USTA_LITERATURE_SOURCE` | `pubmed` (varsayılan) veya `mock` (çevrimdışı) |
| `NCBI_API_KEY` | İsteğe bağlı; PubMed istek sınırını saniyede 3'ten 10'a çıkarır |
| `PORT` | API portu (varsayılan 3001) |

> `.env` dosyası `.gitignore` kapsamındadır; API anahtarlarınızı depoya eklemeyin.

### 3. Uygulamanın Başlatılması

API (Express, port 3001) ve arayüz (React + Vite, port 5173) tek komutla birlikte başlatılır:

```bash
npm run dev
```

Ardından tarayıcıda http://localhost:5173 adresini açın. API sağlık kontrolü: http://localhost:3001/api/health. İnternet bağlantısı yoksa `.env` içinde `USTA_LITERATURE_SOURCE=mock` ve arayüzde **Mock (çevrimdışı)** modeli seçilerek tamamen çevrimdışı demo yapılabilir.

### 4. Değerlendirme

Ara rapordaki H1–H4 hipotezleri, USTA'nın bölüm bölüm üretimi ile tek çağrılı üretim ve serbest sohbet karşılaştırılarak ölçülebilir:

```bash
npm run evaluate -- --topics 1
```

Sonuçlar `apps/api/output/degerlendirme/` altına rapor olarak yazılır. Örnek bir değerlendirme çıktısı `doc/degerlendirme/` klasöründedir.

---

## 📊 Değerlendirme Sonuçları

Aynı konu ("Üniversite öğrencilerinde sosyal medya kullanım süresi ile uyku kalitesi arasındaki ilişki") Claude ile üç yöntemle yazdırılmış ve kural tabanlı ölçütlerle karşılaştırılmıştır (15.12.2026, ayrıntılar: [`doc/degerlendirme/`](doc/degerlendirme/)).

| Ölçüt | Hipotez | USTA (bölüm bölüm) | USTA tek çağrı | Serbest sohbet |
| --- | --- | --- | --- | --- |
| Ayrıştırma (JSON) hatası | H₁ | 0 | 0 | 0 |
| Örneklem metinle tutarlı | H₁ | ✓ | ✓ | ✓ |
| Sahte sayısal bulgu | H₂ | 0 | 0 | 0 |
| Dayanaksız sonuç ifadesi | H₃ | 0 | 0 | 0 |
| Kelime sayısı | H₄ | **3148** | 1807 | 947 |
| Kesilmiş / eksik bölümlü metin | H₄ | **Hayır** | Evet | Evet |
| Kaynak sayısı | — | 8 | 8 | 0 |
| DOI'si PubMed'de bulunan kaynak | — | %100 | %100 | — |
| Süre (sn) | — | 310 | 67 | 77 |

- Bölüm bölüm üretim, tek çağrıya göre **1,74 kat** daha uzun metin üretti (hedef 2,00) ve tüm bölümleri eksiksiz tamamlayan tek yöntem oldu.
- Tek çağrı ve serbest sohbet Tartışma ve Sonuç bölümlerine ulaşamadan yarım cümleyle kesildi; serbest sohbet hiç kaynak vermedi.
- Bu ölçümler tek konu üzerindedir ve otomatik ölçütlerle yapılmıştır; daha fazla konu ile tekrarlanması planlanmaktadır.

---

## 💻 Komut Satırı (CLI) Kullanımı

USTA sistemini tamamen terminal veya CI/CD scriptleri üzerinden aşama aşama koşturmak için `@nokta/orchestrator` CLI aracı kullanılabilir. Her komut bir sonraki adım için gerekli olan disk artifact'ini üretir:

```bash
# 1. DISCOVER — Ham fikir dosyasından yapılandırılmış idea.md üretimi
ANTHROPIC_API_KEY=sk-ant-... node packages/orchestrator/dist/cli.js discover \
  --input fixtures/input/sample-keywords.txt \
  --output output/idea.md \
  --provider claude

# 2. DESIGN — idea.md spesifikasyonundan metodolojik protokol (design.json) üretimi
ANTHROPIC_API_KEY=sk-ant-... node packages/orchestrator/dist/cli.js design \
  --input output/idea.md \
  --output output/design.json \
  --provider claude

# 3. EXECUTE — design.json bağlamında ham analiz verilerinin biyoistatistik yorumlanması
ANTHROPIC_API_KEY=sk-ant-... node packages/orchestrator/dist/cli.js execute \
  --input fixtures/input/sample-analysis.txt \
  --context output/design.json \
  --output output/analysis-report.json \
  --provider claude

# 4. PUBLISH — Tüm bağımsız faz çıktılarından bütünsel manuscript.md dosyasının derlenmesi
ANTHROPIC_API_KEY=sk-ant-... node packages/orchestrator/dist/cli.js publish \
  --idea output/idea.md \
  --design output/design.json \
  --analysis output/analysis-report.json \
  --output output/manuscript.md \
  --provider claude
```

### Tek Komutla Tüm Pipeline Döngüsünü Çalıştırma

```bash
ANTHROPIC_API_KEY=sk-ant-... node packages/orchestrator/dist/cli.js run \
  --input fixtures/input/sample-keywords.txt \
  --output-dir output/ \
  --provider claude
```

---

## 🤖 Hibrit Zeka & Sağlayıcı Sözleşmeleri (LLM Contracts)

Tüm yapay zeka ve LLM entegrasyon süreçleri soyutlanmış bir `AIProvider` arayüzü (interface) üzerinden yönetilir. Sağlayıcı arayüzden (ana sayfa ve çalışma ekranındaki Model seçimi) ya da `.env` içindeki `USTA_ACTIVE_PROVIDER` ile seçilir. Kaynak doğrulama, örneklem hesabı, atıf denetimi ve dergi biçimlendirmesi modelden bağımsız, deterministik koddur; model yalnızca metin üretir.

| Sağlayıcı Adı | Çevre Değişkeni (Env) | Önerilen Model              | Güvenlik ve Mimari Rolü                                                                                                                                   |
| ------------- | --------------------- | --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `claude`      | `ANTHROPIC_API_KEY`   | `claude-opus-5-5`           | Akademik yoğunluk, üst düzey akıl yürütme ve IMRAD taslak derleme süreçleri için birincil sağlayıcı.                                                      |
| `openai`      | `OPENAI_API_KEY`      | `gpt-4o`                    | Alternatif çapraz validasyon ve JSON şema doğrulama süreçleri.                                                                                            |
| `gemini`      | `GEMINI_API_KEY`      | `.env` ile seçilir          | Alternatif bulut sağlayıcı.                                                                                                                              |
| `grok`        | `GROK_API_KEY`        | `.env` ile seçilir          | Alternatif bulut sağlayıcı.                                                                                                                              |
| `mock`        | —                     | —                           | Çevrimdışı demo ve testler: API anahtarı ve internet gerektirmez, konuya göre tutarlı örnek çıktılar üretir.                                            |
| `ollama`      | — (Yerel Ağda Local)  | `llama3 / llama3.1`         | Hassas Hasta Verisi Güvenlik Modu. Klinik veya KVKK kapsamında dışarı sızmaması gereken veri setlerinin lokal sunucuda internete çıkmadan işlenmesi rolü. |

---

## 🧪 Validasyon Sınırları & Test Kapıları

Sistem; JSON onarımı, örneklem hesabı, PubMed kaynak doğrulaması, atıf denetimi, dergi şablonları ve makale düzeltmeleri gibi deterministik adımları Jest testleriyle otomatik olarak denetler.

```bash
# Tüm monorepo testlerini koşturur (196 test: orchestrator 61, discover 26, design 22, execute 25, publish 54, api 8)
npm test

# Tek bir paketin testleri
npx jest packages/discover/tests/discover.test.ts --verbose
```

---

## 🚪 Sistem Çıkış Kodları Standartları (Exit Codes)

| Hata Kodu | Sembolik Karşılık    | Tetiklenme Koşulu ve Senaryo                                                                                   |
| --------- | -------------------- | -------------------------------------------------------------------------------------------------------------- |
| `0`       | `SUCCESS`            | İşlem başarılı; disk üzerinde validasyona uygun artifact eksiksiz şekilde üretildi.                            |
| `1`       | `GENERAL_ERROR`      | Eksik komut satırı argümanı, yanlış dosya yolu veya çevre değişkenlerinin (`API_KEY`) set edilmemesi.          |
| `2`       | `VALIDATION_ERROR`   | Üretilen yanıtın Zod şemasına uymaması veya artifact içerisindeki zorunlu alanların boş dönmesi durumu.        |
| `3`       | `DEPENDENCY_TIMEOUT` | Yerel Ollama motorunun kapalı olması veya NCBI PubMed dış API servislerinde yaşanan gecikme/kesinti durumları. |

---

## ⚠️ Sınırlılıklar ve Etik Not

- USTA'nın ürettiği her metin bir **taslaktır**. Yöntem, örneklem, kaynaklar ve yorumlar araştırmacı tarafından kontrol edilmeli; `[Öneri]` ve `[Varsayım]` işaretli değerler onaylanmadan makale gönderilmemelidir.
- Literatür taraması yalnızca PubMed'i kapsar; diğer veri tabanlarındaki çalışmalar dahil değildir.
- Gerçek analiz verisi girilmediğinde makale bulgu içermez; istatistiksel analizin kendisi araştırmacı tarafından yapılmalıdır.
- Hassas hasta verisiyle çalışırken veriler bulut sağlayıcılarına gönderilmemeli, yerel `ollama` sağlayıcısı kullanılmalıdır.
- Değerlendirme sonuçları sınırlı sayıda konuya dayanır.

## 🔭 Gelecek Çalışmalar

- Değerlendirmenin daha fazla konu ve sağlayıcıyla tekrarlanması
- PubMed dışındaki veri tabanlarının (ör. Europe PMC, Crossref) eklenmesi
- Tam metinlere dayalı kaynak kullanımı (RAG) ile literatür boşluğunun güçlendirilmesi
- Daha fazla dergi şablonu ve hedef dergiye göre otomatik biçim önerisi
