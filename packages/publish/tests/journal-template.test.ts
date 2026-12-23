import {
  applyJournalTemplate,
  apaInText,
  formatApaReference,
  formatIeeeReference,
  parseAuthor,
  resolveJournalStyle,
  scaleWordRanges,
  withJournalStyle,
} from "../src/journal-template";

const refs = [
  {
    title: "The Association Between Self-Reported Screen Time, Social Media Addiction, and Sleep Among Norwegian University Students.",
    authors: ["Hjetland GJ", "Skogen JC", "Hysing M", "Sivertsen B"],
    year: 2021,
    journal: "Frontiers in public health",
    journal_abbrev: "Front Public Health",
    volume: "9",
    pages: "794307",
    doi: "10.3389/fpubh.2021.794307",
    pmid: "34976935",
    source: "pubmed",
  },
  {
    title: "Screen time and sleep among medical students in Germany",
    authors: ["Liebig L", "Bergmann A"],
    year: 2023,
    journal: "Scientific reports",
    volume: "13",
    issue: "1",
    pages: "15462",
    doi: "10.1038/s41598-023-42039-8",
    pmid: "37726327",
    source: "pubmed",
  },
  {
    title: "Nursing students' personality traits and sleep quality",
    authors: ["Berdida DJE"],
    year: 2025,
    journal: "Journal of professional nursing",
    volume: "56",
    pages: "26-35",
    pmid: "39993897",
    source: "pubmed",
  },
];

const manuscript = `# Başlık

## Giriş

Ekran süresi uyku ile ilişkilidir [1, 2]. Hjetland ve ark. [1] akşam kullanımını vurgulamıştır. Kişilik özellikleri de önemlidir [3].

## Yöntem

Metin [1-3].

## Kaynaklar

1. Hjetland GJ, Skogen JC, Hysing M, Sivertsen B. The Association... PMID: 34976935.
2. Liebig L, Bergmann A. Screen time... PMID: 37726327.
3. Berdida DJE. Nursing... PMID: 39993897.
`;

describe("dergi şablon motoru", () => {
  it("bilinmeyen şablon Vancouver'a düşer ve Vancouver metni değiştirmez", () => {
    expect(resolveJournalStyle("xyz")).toBe("vancouver");
    expect(applyJournalTemplate(manuscript, refs, "vancouver")).toBe(manuscript);
  });

  it("yazar adlarını ayrıştırır", () => {
    expect(parseAuthor("Hjetland GJ")).toEqual({ surname: "Hjetland", initials: ["G", "J"] });
    expect(parseAuthor("van der Berg J")).toEqual({ surname: "van der Berg", initials: ["J"] });
  });

  it("APA 7 metin içi atıfları ve alfabetik kaynakçayı üretir", () => {
    const out = applyJournalTemplate(manuscript, refs, "apa7");
    expect(out).toContain("uyku ile ilişkilidir (Hjetland vd., 2021; Liebig ve Bergmann, 2023).");
    expect(out).toContain("Hjetland vd. (2021) akşam kullanımını");
    expect(out).toContain("önemlidir (Berdida, 2025).");
    expect(out).toContain("Metin (Berdida, 2025; Hjetland vd., 2021; Liebig ve Bergmann, 2023).");
    expect(out).not.toMatch(/\[\d/);
    const refPart = out.slice(out.indexOf("## Kaynaklar"));
    expect(refPart.indexOf("Berdida")).toBeLessThan(refPart.indexOf("Hjetland"));
    expect(refPart).toContain(
      "Hjetland, G. J., Skogen, J. C., Hysing, M., & Sivertsen, B. (2021). The Association Between Self-Reported Screen Time, Social Media Addiction, and Sleep Among Norwegian University Students. *Frontiers in public health*, *9*, 794307. https://doi.org/10.3389/fpubh.2021.794307"
    );
    expect(formatApaReference(refs[2])).toContain("*56*, 26–35.");
  });

  it("IEEE kaynakçası ve numaralı başlıklar üretir, metin içi [n] korunur", () => {
    const out = applyJournalTemplate(manuscript, refs, "ieee");
    expect(out).toContain("## 1. Giriş");
    expect(out).toContain("## 2. Yöntem");
    expect(out).toContain("## Kaynaklar");
    expect(out).toContain("uyku ile ilişkilidir [1, 2]");
    expect(formatIeeeReference(refs[1], 2)).toBe(
      '[2] L. Liebig and A. Bergmann, "Screen time and sleep among medical students in Germany," *Scientific reports*, vol. 13, no. 1, pp. 15462, 2023, doi: 10.1038/s41598-023-42039-8.'
    );
  });

  it("APA 7'de tek ve iki yazarlı atıf biçimi", () => {
    expect(apaInText(refs[2])).toBe("Berdida, 2025");
    expect(apaInText(refs[1])).toBe("Liebig ve Bergmann, 2023");
  });

  it("kelime aralıklarını şablona göre ölçekler ve isteme üslup notu ekler", async () => {
    expect(scaleWordRanges("- 400-600 kelime arasında yaz.", 1.15)).toBe("- 460-690 kelime arasında yaz.");
    let seen = "";
    const fake = { name: "fake", complete: async (p: string) => ((seen = p), { content: "", artifact: null } as any) };
    await withJournalStyle(fake as any, "ieee").complete("- 500-700 kelime");
    expect(seen).toContain("430-600 kelime");
    expect(seen).toContain("IEEE");
    expect(withJournalStyle(fake as any, "vancouver")).toBe(fake);
  });
});
