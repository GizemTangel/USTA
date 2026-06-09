# 🎓 USTA (Academic Research Lifecycle Platform)

_Araştırma fikir kırıntısından yayına hazır akademik manuscript taslağına kadar tüm araştırma yaşam döngüsünü yöneten, 4 bağımsız paket ve 1 orkestratörden oluşan modern TypeScript monorepo altyapısı._

![USTA](assets/USTA.png)

> Bu sistem, araştırmacıyı açık uçlu prompt girdileriyle baş başa bırakmak yerine tamamen kısıtlandırılmış ve yapılandırılmış JSON/Markdown çıktı döngüleri (Artifact-First Execution) ile yönetir.

---

## 📺 Canlı Önizleme & Tanıtım

[![USTA Platform Walkthrough](https://img.shields.io/badge/USTA-Video__Walkthrough-red?style=for-the-badge&logo=youtube)](https://youtu.be/5n0VtmWZDA0)

---

## 🏗️ Monorepo Mimarisi ve Paket Akışı

USTA, modülerliği, katı tip güvenliğini ve paketlerin tamamen bağımsız (standalone) çalışabilmesini hedefleyen bir TypeScript Monorepo mimarisine sahiptir. Paketler arası bağımlılıklar, CLI motoru ve veri akış yönü aşağıdaki yapısal şemada tanımlanmıştır:

```mermaid
graph TD
    %% Applications
    Web[apps/web (Frontend Light UI)] --> API[apps/api (Backend API)]

    %% Backend Dependencies
    API --> Orchestrator[packages/orchestrator (Core & CLI)]
    API --> Discover[packages/discover]
    API --> Design[packages/design]
    API --> Execute[packages/execute]
    API --> Publish[packages/publish]

    %% Core Library Dependency
    Discover -.-> Orchestrator
    Design -.-> Orchestrator
    Execute -.-> Orchestrator
    Publish -.-> Orchestrator
```

---

## 📦 Paket Sorumlulukları ve "Artifact-First" Sözleşmeleri

Sistemde her faz, kendisinden sonraki fazın bloklayıcı girdisidir. İlgili fazın zorunlu disk çıktısı (Artifact) hatasız bir şekilde üretilip doğrulanmadan bir sonraki faza geçişe izin verilmez.

| #   | Paket Adı            | Faz / Rol   | Girdi Gereksinimi                 | Zorunlu Çıktı Semantiği (Artifact)                                                                                                                    |
| --- | -------------------- | ----------- | --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `@usta/discover`     | DISCOVER    | Fikir Kırıntısı / Serbest Metin   | `idea.md` — PICO formatında yapılandırılmış araştırma sorusu, dahil etme/dışlama kriterleri ve literatür boşluğu.                                     |
| 2   | `@usta/design`       | DESIGN      | `idea.md`                         | `design.json` — Deneysel tasarım şeması, güç analizi (Power Analysis) örneklem hesabı, bağımlı/bağımsız değişken ve ölçek matrisleri.                 |
| 3   | `@usta/execute`      | EXECUTE     | `design.json` + İstatistik Verisi | `analysis-report.json` — Ham verilerin R-Engine / Biyoistatistik motorundan geçirilerek binary lojistik regresyon metodolojisiyle yorumlanmış raporu. |
| 4   | `@usta/publish`      | PUBLISH     | Tüm Yukarıdaki Artifact'lar       | `manuscript.md` — 1500-1800 kelime sınırında, kompakt, IMRAD akademik standartlarında tam Türkçe makale taslağı.                                      |
| 5   | `@usta/orchestrator` | Orkestratör | Çevre Değişkenleri & CLI          | `project-memory.json` — State ve fazlar arası bağlam (Context) kayıplarını engelleyen merkezi bellek matrisi.                                         |

---

## ⚙️ Nasıl Çalışır? (The Pipeline Loop)

Sistem dört temel faz üzerinden sıralı olarak yürütülür:

### Faz 1 — Fikir Keşfi ve Literatür Tarama (DISCOVER)

Kullanıcının sisteme girdi olarak verdiği ham klinik/akademik fikir kırıntısı alınır, PICO (Population, Intervention, Comparison, Outcome) süzgecinden geçirilir ve PubMed API (NCBI E-Utilities) üzerinden canlı olarak doğrulanarak bir boşluk tespiti yapılır.

```
Fikir Girdisi (Keywords) ──> [AcaVibeHook / PubMed API] ──> PICO Filtresi ──> ✅ Auto-Generate: idea.md
```

### Faz 2 — Metodolojik Tasarım ve Güç Analizi (DESIGN)

Üretilen `idea.md` baz alınarak akademik çalışmanın tüm sınırları çizilir, örneklem hacmi hesaplanır ve değişken/ölçek matrisleri tanımlanır.

```
idea.md ──> Zod Schema Validation ──> Power Analysis ──> ✅ Auto-Generate: design.json
```

### Faz 3 — Biyoistatistik Analiz ve Raporlama (EXECUTE)

`design.json` bağlamında ham istatistik verisi R-Engine üzerinden işlenir ve binary lojistik regresyon metodolojisiyle yorumlanmış analiz raporu üretilir.

```
design.json + İstatistik Verisi ──> R-Engine / Biyoistatistik Motor ──> Regresyon Analizi ──> ✅ Auto-Generate: analysis-report.json
```

### Faz 4 — Kompakt IMRAD Manuscript Derleme (PUBLISH)

Oluşan tüm yapılandırılmış veriler tek bir çağrıyla (Single-call Execution) toparlanır, Claude LLM bağlam sınırlarına enjekte edilir ve halüsinasyonsuz, tamamen gerçek verilere dayalı makale taslağı elde edilir.

```
[idea.md + design.json + analysis-report.json] ──> Context Assembly ──> LLM Motoru ──> ✅ Auto-Generate: manuscript.md
```

---

## 🖼️ Ekran Görüntüleri (Arayüz Akışı)

### 1. DISCOVER Fazı — Literatür Tarama ve PICO Doğrulama Ekranı

> ![DISCOVER Fazı](assets/screenshots/discover.png)

### 2. DESIGN Fazı — Metodolojik Tasarım ve Güç Analizi

> ![DESIGN Fazı](assets/screenshots/design.png)

### 3. EXECUTE Fazı — Biyoistatistik ve Değişken Atama Paneli

> ![EXECUTE Fazı](assets/screenshots/execute.png)

### 4. PUBLISH Fazı — Saf Markdown Canlı Önizleme (Light Mode Standart)

> ![PUBLISH Fazı](assets/screenshots/publish.png)

---

## 🚀 Kurulum ve Çalıştırma

### Gereksinimler

- **Node.js:** v20.x veya üzeri
- **npm:** v10.x veya üzeri

### 1. Bağımlılıkların Yüklenmesi ve Monorepo Derleme

Proje temiz bir npm workspace monorepo yapısındadır. Bağımlılıkların lokalde toparlanıp TypeScript paketlerinin derlenmesi için kök dizinde şu komutları çalıştırın:

```bash
# Bağımlılıkları yükle
npm install

# Tüm alt paketleri (packages/*) sırasıyla derle
npm run build
```

### 2. Geliştirici Sunucularının Başlatılması

Arayüz (Frontend - Port: 5173) ve Arka yüz (Backend API - Port: 3001) servislerini eşzamanlı olarak geliştirme (dev) modunda ayağa kaldırmak için:

```bash
npm run dev --workspaces
```

---

## 💻 Komut Satırı (CLI) Kullanımı

USTA sistemini tamamen terminal veya CI/CD scriptleri üzerinden aşama aşama koşturmak için `@usta/orchestrator` CLI aracı kullanılabilir. Her komut bir sonraki adım için gerekli olan disk artifact'ini üretir:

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

Tüm yapay zeka ve LLM entegrasyon süreçleri soyutlanmış bir `AIProvider` arayüzü (interface) üzerinden yönetilir. İnsan kararları (Human Leader) stratejik onayları verir, asistan ajan (Antigravity/Debug) runtime hatalarını ve state yapısını korur, LLM modelleri ise yapılandırılmış verileri işler.

| Sağlayıcı Adı | Çevre Değişkeni (Env) | Önerilen Model              | Güvenlik ve Mimari Rolü                                                                                                                                   |
| ------------- | --------------------- | --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `claude`      | `ANTHROPIC_API_KEY`   | `claude-haiku-4-5-20251001` | Akademik yoğunluk, üst düzey akıl yürütme ve IMRAD taslak derleme süreçleri için birincil sağlayıcı.                                                      |
| `openai`      | `OPENAI_API_KEY`      | `gpt-4o`                    | Alternatif çapraz validasyon ve JSON şema doğrulama süreçleri.                                                                                            |
| `ollama`      | — (Yerel Ağda Local)  | `llama3 / llama3.1`         | Hassas Hasta Verisi Güvenlik Modu. Klinik veya KVKK kapsamında dışarı sızmaması gereken veri setlerinin lokal sunucuda internete çıkmadan işlenmesi rolü. |

---

## 🧪 Validasyon Sınırları & Test Kapıları

Sistem, üretilen çıktıların doğruluğunu ve kısıtlanmış konuşma (constrained conversation) kurallarını jest test mimarisi üzerinden otomatik olarak denetler.

```bash
# Tüm monorepo birim (unit) ve duman (smoke) testlerini koşturur
npm test

# Sadece konuşma kısıtlarını (Açık uçlu soru işareti yasağı testi) doğrular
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
