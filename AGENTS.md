# USTA: İnsan, Kodlama Ajanı ve Dil Modeli İş Birliği

USTA (Uzmanlık Sürecinde Tez Asistanı), araştırmacının klinik ve metodolojik kararlarını, kodlama ajanlarının mühendislik desteğini ve büyük dil modellerinin (LLM) yazım becerisini bir araya getiren bir sistemdir. Bu belge, bu üç aktörün rollerini ve sistemin modele bırakmadığı kuralları özetler.

---

## 👥 Roller

```mermaid
graph LR
    Human[Araştırmacı · son karar ve etik sorumluluk] <--> Agent[Kodlama ajanları · geliştirme ve hata ayıklama]
    Agent <--> LLM[Dil modelleri · metin üretimi]
```

### 1. Araştırmacı (karar verici)

- Konuyu belirler, gerekirse gerçek analiz sonuçlarını girer ve her adımın çıktısını (PICO, araştırma sorusu, desen, örneklem, istatistiksel test, makale) inceler, düzeltir ve onaylar.
- Sistem klinik karar vermez; son onay ve etik sorumluluk her zaman araştırmacıdadır.

### 2. Kodlama ajanları (geliştirme)

- Proje geliştirilirken Antigravity ve Claude Code gibi kodlama ajanlarından mimari, derleme, test ve hata ayıklama desteği alınmıştır.
- Temel ilke: hatalar yalnızca görüldükleri konuya özgü değil, **kök nedeninden** ve her araştırma konusu için geçerli olacak biçimde düzeltilir. Her düzeltme Jest testleriyle korunur.

### 3. Dil modelleri (metin üretimi)

- Orkestratör üzerinden gelen bağlamla (önceki adımların çıktıları, doğrulanmış kaynaklar, kullanıcının girdiği veriler) akademik metin üretir.
- Sağlayıcılar: Claude (varsayılan `claude-opus-5-5`), OpenAI, Gemini, Grok, yerel Ollama (hassas veri modu) ve çevrimdışı Mock. Model `.env` içinden değiştirilebilir.

---

## 🛡️ Modele Bırakılmayan Kararlar

Aşağıdaki kararlar dil modelinin yanıtından bağımsız olarak **kodla** verilir; model farklı bir değer döndürse bile ezilir.

| Karar | Nerede | Kural |
| --- | --- | --- |
| Örneklem büyüklüğü | `packages/design` | Güç analiziyle hesaplanır; metindeki tüm örneklem sayıları bu değere eşitlenir. |
| Kaynaklar | `packages/discover` | Yalnızca PubMed'de PMID/DOI'si doğrulanan makaleler kaynakçaya girer. |
| Atıf sırası ve kaynakça | `packages/publish` | Her `[n]` atfı doğrulanmış bir kaynağa bağlanır; atıf yapılmayan kaynak listeye alınmaz. |
| Gerçek veri mi, tahmin mi? | `packages/execute/src/provenance.ts` | Kullanıcının mesajında gerçek istatistiksel sonuç (test istatistiği veya etki büyüklüğü ile p/GA, ya da iki grup için ortalama ± SS) varsa `user_supplied`, yoksa `projected`. Test türünden bağımsızdır ve Türkçe ondalık virgülünü tanır. |
| Sonuç uydurmama | `packages/publish` | `projected` durumda makale bulgu içermez; yalnızca analiz planı ve beklenen bulgular çerçevesi yazılır. |

---

## ✂️ Uzun Metin ve Çıktı Sınırı

- Makale tek çağrıda değil, **bölüm bölüm** yazılır (Özet, Giriş, Yöntem, Beklenen Bulgular/Bulgular, Tartışma, Sonuç). Böylece tek çağrının çıktı sınırına takılıp metnin yarıda kesilmesi önlenir.
- Her bölümün hedef uzunluğu ve kalite kuralları [`doc/project_text_template.md`](doc/project_text_template.md) dosyasındadır. Kuralı ihlal eden bölüm bir kez yeniden üretilir.
- Claude çağrılarında çıktı sınırı `ANTHROPIC_MAX_TOKENS` ile ayarlanır (varsayılan 8000). Yanıt sınırda kesilirse sunucu günlüğüne uyarı yazılır.

## 🔧 JSON Onarımı

Model çıktılarındaki ters eğik çizgi, tırnak, LaTeX işaretleri, eksik parantez ve sondaki virgüller `@nokta/orchestrator` içindeki `repairAndParseJSON` ile onarılır. Onarılamayan yanıt kullanıcıya anlaşılır bir hata olarak döner; uygulama çökmez.
