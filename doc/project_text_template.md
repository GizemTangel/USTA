# USTA Makale Taslağı Şablonu ve Yazım Kuralları

Bu belge, USTA'nın Yayınla adımında ürettiği makale taslağının (`manuscript.md`) yapısını, bölüm uzunluklarını ve kalite kurallarını tanımlar. Kurallar `packages/publish/src/section-generator.ts` içindeki istemlerde ve deterministik denetimlerde uygulanır.

---

## Üretim Yöntemi

Makale tek çağrıda değil, **bölüm bölüm** yazılır. Her bölüm önceki adımların çıktılarını (`idea.md`, `design.json`, `analysis-report.json`) bağlam olarak alır. Kural ihlali bulunan bölüm bir kez yeniden üretilir. Ardından atıf denetimi, tutarlılık düzeltmeleri ve dergi biçimi (Vancouver, APA 7, IEEE) uygulanır.

Kullanıcı gerçek analiz sonuçlarını girip girmediğine göre iki mod vardır:

- **Protokol modu (veri yok):** Yöntem gelecek zaman kipinde yazılır, Bulgular yerine "Beklenen Bulgular ve Analiz Planı" bölümü yer alır ve hiçbir sonuç uydurulmaz.
- **Bulgu modu (veri var):** Bulgular yalnızca kullanıcının girdiği sayılarla (n, ortalama ± SS, t/F/χ²/r gibi test istatistikleri, OR/RR/HR, Cohen d gibi etki büyüklükleri, %95 GA, p) yazılır. Verinin gerçek olup olmadığına kod karar verir (`packages/execute/src/provenance.ts`); Türkçe ondalık virgülü de tanınır.

## Bölümler ve Hedef Uzunluklar

| Bölüm | Protokol modu | Bulgu modu | İçerik |
| --- | --- | --- | --- |
| Özet ve Anahtar Kelimeler | 200-250 kelime | 200-250 kelime | Yapılandırılmış özet (en fazla 250 kelime, uzunsa bir kez kısaltılır), 3-5 anahtar kelime. Atıf ve yer tutucu içermez. |
| Giriş | 400-600 kelime | 400-600 kelime | Klinik bağlam, PubMed'de doğrulanmış kaynaklara dayalı literatür boşluğu, amaç ve hipotez. |
| Yöntem | 600-950 kelime | 500-700 kelime | Desen, katılımcılar ve ölçütler, güç analiziyle örneklem, ölçekler, sonuç ölçütleri, istatistiksel analiz. |
| Beklenen Bulgular ve Analiz Planı / Bulgular | 250-400 kelime | 400-600 kelime | Protokolde raporlama çerçevesi ve tablo şablonları; bulgu modunda yalnızca girilen veriler. |
| Tartışma | 500-700 kelime | 500-700 kelime | Literatürle karşılaştırma, alternatif açıklamalar, karıştırıcı etkenler, sınırlılıklar. |
| Sonuç | 100-150 kelime | 150-250 kelime | Protokolde yalnızca planlanan katkı; bulgu modunda temkinli ana çıkarım. |
| Kaynaklar | Otomatik | Otomatik | Atıf sırasına göre kodla oluşturulur; atıf yapılmayan kaynak listeye alınmaz. |

Toplam uzunluk genellikle 2500-3500 kelimedir. İngilizce özet üretilmez.

## Kalite Kuralları

1. **Uydurma sonuç yok:** Veri girilmemişse Yöntem dışı bölümlerde istatistik değeri (p, OR, GA, ortalama vb.) ve "bulunmuştur" gibi geçmiş zamanlı sonuç ifadesi yer alamaz.
2. **Örneklem tutarlılığı:** Metindeki tüm örneklem sayıları güç analiziyle hesaplanan değere eşitlenir.
3. **Atıflar:** Her [n] atfı doğrulanmış bir kaynağa bağlanır; "[?]" veya "[citation needed]" kullanılmaz.
4. **Yer tutucular:** Araştırmacının karar vermesi gereken değerler `[Öneri: ...]`, doğrulanması gerekenler `[Varsayım: ...]` olarak yalnızca Yöntem'de ve her biri en fazla bir kez kullanılır; makalenin sonunda "Tamamlanması Gereken Bilgiler" listesinde toplanır.
5. **Tekrar yasağı:** Yöntem'de yazılan analiz ayrıntıları sonraki bölümlerde tekrarlanmaz.
6. **Tablo ve şekiller:** Metinde anılan her tablo/şekil için şablon verilir.
7. **Temkinli dil:** Bulgular kesin doğrular gibi değil, temkinli akademik dille tartışılır; sistem klinik tanı veya tedavi önerisi yapmaz.
8. **Araştırmacı onayı:** Taslak, araştırmacı tarafından incelenip onaylanmadan gönderilmemelidir.
