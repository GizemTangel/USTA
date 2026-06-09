# USTA Akademik Makale (IMRAD) Şablon ve Metodoloji Kılavuzu

Bu kılavuz, USTA platformu tarafından üretilen IMRAD (Introduction, Methods, Results, and Discussion) formatındaki makale taslaklarının (`manuscript.md`) akademik yazım standartlarını, metodolojik yapısını ve kelime dağılımlarını tanımlamaktadır.

---

## 📈 IMRAD Makale Yapısı ve Bölüm Kuralları

Makale taslağı, toplamda **1500-1800 kelime** arasında, kompakt ve akademik olarak en yoğun cümle yapısıyla üretilir. Bölümlerin şablon ve içerik kuralları aşağıda detaylandırılmıştır:

### 1. ## Giriş (Introduction) — *Hedef: Maksimum 300 Kelime*
- **Klinik Bağlam:** Araştırılan klinik problemin (örneğin Tip 2 diyabet ve sigara kullanımının dental implant başarısı üzerindeki etkisi) önemi ve genel kuramsal temelleri tanımlanır.
- **Literatür Boşluğu (Research Gap):** Mevcut literatürün sınırlılıkları (örneğin kombine etkinin belirli popülasyonlarda çalışılmamış olması) nesnel olarak vurgulanır.
- **Çalışmanın Amacı:** Çalışmanın birincil amacı ve test edilecek hipotezler net bir soru-cevap mantığıyla aktarılır.

### 2. ## Yöntem (Methods) — *Hedef: Maksimum 400 Kelime*
- **Araştırma Deseni:** `design.json` içerisinde tanımlanan çalışma tasarımı (örn: kesitsel, kohort, retrospektif) belirtilir.
- **Örneklem ve Popülasyon:** Dahil etme ve hariç tutma kriterleri, `sample_size` örneklem büyüklüğü gerekçelendirilmeden metodolojik dille yazılır.
- **Veri Toplama:** Kullanılan veri toplama araçları, klinik ölçümler veya standart ölçekler (örn: OHIP-14) tanımlanır.
- **İstatistiksel Analiz Planı:** Hipotez testlerinde kullanılan analiz modelleri (örn: ikili lojistik regresyon) ve p-değeri anlamlılık sınırları belirtilir.

### 3. ## Bulgular (Results) — *Hedef: Maksimum 400 Kelime*
- **Demografik Veriler:** Örneklemin demografik ve klinik temel özellikleri sunulur.
- **Birincil Bulgular:** Lojistik regresyon Odds Ratio (OR), %95 Güven Aralığı (CI) ve p-değeri istatistikleri metin içinde tam olarak verilir.
- **Alt Grup Analizleri:** Bağımsız değişkenler ile bağımlı çıktı değişkeni (örn: dental implant başarısı) arasındaki ilişkiler ve anlamlılık düzeyleri raporlanır.
- **Not:** Bu bölüme uydurma veri eklenmez; yalnızca `analysis-report.json` içindeki bulgular harmanlanır.

### 4. ## Tartışma (Discussion) — *Hedef: Maksimum 400 Kelime*
- **Karşılaştırmalı Analiz:** Elde edilen bulgular literatürdeki önceki bulgularla karşılaştırılır.
- **Şeytanın Avukatı (Devil's Advocate) Kuralı:** Bulguların alternatif yorumları, potansiyel metodolojik zayıflıklar ve karıştırıcı (confounding) faktörler eleştirel bir gözle ele alınır.
- **Sınırlılıklar:** Çalışmanın retrospektif veya tek merkezli olması gibi metodolojik sınırlılıklar açıkça belirtilir.

### 5. ## Sonuç (Conclusion) — *Hedef: Maksimum 150 Kelime*
- **Ana Çıkarım:** Araştırma sorusuna verilen nihai istatistiksel yanıt özetlenir.
- **Klinik Öneriler:** Bulguların klinik pratiğe veya gelecekteki akademik araştırmalara nasıl katkı sağlayacağı temkinli bir dille önerilir.

---

## 🔬 Metodolojik Tasarım Standartları ve Kalite Kuralları

1. **LaTeX Matematik Delimiter'ları:** Matematiksel semboller ve formüller yazılırken mutlaka açılış ve kapanış dolar ($ veya $$) işaretlerinin dengeli kapatıldığından emin olunmalıdır.
2. **Klinik Karar Verme:** Sistem istatistiksel ve metodolojik yorum yapar; hekim yerine tanı koyan veya tedavi öneren klinik kararlar içermez.
3. **Temkinli Dil (Hedging):** İstatistiksel bulgular kesin doğrular gibi değil, "ilişkili olabileceği saptanmıştır", "etkileyebileceği değerlendirilmektedir" gibi temkinli akademik dille tartışılmalıdır.
4. **DOI ve Atıf Yönetimi:** Metin içindeki tüm iddialar literatürdeki seed_papers referansları ile (Örn: [Yazar, Yıl]) desteklenmeli, boş kalmış "[?]" veya "[citation needed]" atıflar kullanılmamalıdır.
