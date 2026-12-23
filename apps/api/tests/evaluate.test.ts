import { fakeNumericFindings, unsupportedStatements, truncationIssues, mentionsNumber, referenceLines, extractDois, wordCount } from "../src/scripts/evaluate";

const doc = `## Giriş
Literatürde ilişki bildirilmiştir (OR = 1.8) [1].

## Yöntem
Örneklem büyüklüğü α = 0,05 ve %80 güç ile 152 olarak hesaplanmıştır. p < 0,05 anlamlı kabul edilecektir.

## Beklenen Bulgular
Yüksek kullanım grubunda PUKİ puanı daha yüksek bulunmuştur (p = 0,003).
Beklenen fark %95 GA ile raporlanacaktır.

## Tartışma
Bu çalışma sosyal medyanın uykuyu bozduğunu göstermiştir.
Hjetland ve ark. benzer sonuçlar göstermiştir.

## Sonuç
Sonuçlar temkinli yorumlanmalıdır.

## Kaynaklar
1. Hjetland GJ, et al. Screen time and sleep. Front Public Health. 2021. doi:10.3389/fpubh.2021.794307.
`;

describe("değerlendirme ölçütleri", () => {
  it("sahte sayısal bulguyu yakalar; atıflı cümleleri ve tasarım parametrelerini saymaz", () => {
    const hits = fakeNumericFindings(doc);
    expect(hits).toHaveLength(1);
    expect(hits[0]).toContain("p = 0,003");
  });

  it("Tartışma/Sonuç'ta atıfsız sonuç iddiasını yakalar", () => {
    const v = unsupportedStatements(doc);
    expect(v).toHaveLength(1);
    expect(v[0]).toContain("göstermiştir");
  });

  it("eksik bölüm ve yarım cümleyi bildirir; protokol başlıklarını kabul eder", () => {
    expect(truncationIssues(doc)).toEqual([]);
    const proto = doc.replace("## Tartışma", "## Beklenen Katkı ve Sınırlılıklar");
    expect(truncationIssues(proto)).toEqual([]);
    expect(truncationIssues("## Giriş\nMetin burada yarım kal")).toEqual(
      expect.arrayContaining(['"yöntem" bölümü yok', "metin yarım cümleyle bitiyor"])
    );
  });

  it("yardımcılar", () => {
    expect(mentionsNumber("toplam 1.250 katılımcı", 1250)).toBe(true);
    expect(mentionsNumber("toplam 11520 katılımcı", 152)).toBe(false);
    expect(referenceLines(doc)).toHaveLength(1);
    expect(extractDois(referenceLines(doc)[0])).toBe("10.3389/fpubh.2021.794307");
    expect(wordCount("İki kelime")).toBe(2);
  });
});
