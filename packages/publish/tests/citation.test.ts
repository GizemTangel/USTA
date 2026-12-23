import { finalizeCitations, compressNumbers, buildReferenceCandidates, buildCitationRules } from "../src/citation-manager";
import { CitationAuditor } from "../src/citation-auditor";

const paper = (n: number) => ({
  title: `Paper ${n}`,
  authors: [`Author${n} A`],
  year: 2020 + n,
  journal_abbrev: "J Test",
  volume: String(n),
  pages: `${n}0-${n}9`,
  doi: `10.1234/test.${n}`,
  pmid: String(1000 + n),
  source: "pubmed" as const,
  verified: true,
});

describe("finalizeCitations", () => {
  const papers = [paper(1), paper(2), paper(3), paper(4)];

  it("atıfları ilk geçiş sırasına göre yeniden numaralandırır ve yalnızca atıf yapılanları listeler", () => {
    const r = finalizeCitations("İlk iddia [3]. İkinci iddia [1, 3]. Üçüncü [3-4].", papers);
    expect(r.text).toBe("İlk iddia [1]. İkinci iddia [1, 2]. Üçüncü [1, 3].");
    expect(r.references.map((p) => p.title)).toEqual(["Paper 3", "Paper 1", "Paper 4"]);
    expect(r.referencesSection).toContain("1. Author3 A. Paper 3. J Test. 2023;3:30-39. doi:10.1234/test.3. PMID: 1003.");
    expect(r.issues.some((i) => i.includes("1 doğrulanmış kaynağa metinde atıf yapılmadı"))).toBe(true);
  });

  it("aralık dışı numaraları ve yazar-yıl atıflarını kaldırır", () => {
    const r = finalizeCitations("Uydurma [Smith et al., 2014]. Geçersiz [9]. Geçerli [2].", papers);
    expect(r.text).toBe("Uydurma. Geçersiz. Geçerli [1].");
    expect(r.issues.join(" ")).toContain("[Smith et al., 2014]");
    expect(r.issues.join(" ")).toContain("[9]");
  });

  it("yer tutucuları ve uyarı bloklarını atıf sanmaz", () => {
    const text = "[Bilgi: takip süresi 2020 yılında belirtilmedi] [Etik kurul onay no/tarihi: ...]\n> [!WARNING]";
    expect(finalizeCitations(text, papers).text).toBe(text);
  });

  it("mock kaynaklar numaralandırmaya katılmaz", () => {
    const r = finalizeCitations("İddia [1].", [{ title: "Sahte", source: "mock", verified: false }]);
    expect(r.text).toBe("İddia.");
    expect(r.referencesSection).toContain("Doğrulanmış kaynak bulunamadı");
  });

  it("ardışık numaraları aralık olarak sıkıştırır", () => {
    expect(compressNumbers([3, 1, 2, 5])).toBe("1-3, 5");
    expect(compressNumbers([1, 2])).toBe("1, 2");
  });

  it("modele numaralı aday listesi ve kurallar verir", () => {
    const c = buildReferenceCandidates(papers);
    expect(c[0]).toMatchObject({ no: 1, title: "Paper 1" });
    expect(buildCitationRules(4)).toContain("1 ile 4 arasında");
    expect(buildCitationRules(0)).toContain("BOŞTUR");
  });
});

describe("CitationAuditor — kaynakça tutarlılığı", () => {
  const auditor = new CitationAuditor();

  it("aralık dışı atıf, atıfsız kaynak, yazar-yıl atıfı ve sahte DOI'yi raporlar", () => {
    const md = `## Giriş\nA [1]. B [3]. C [Doe et al., 2023].\n\n## Kaynaklar\n\n1. X. T. J. 2020. doi:10.1234/a.\n2. Y. T. J. 2021. doi:10.1000/xyz123.\n`;
    const types = auditor.audit(md).citationIssues.map((i) => i.type);
    expect(types).toContain("invalid_reference_number");
    expect(types).toContain("uncited_reference");
    expect(types).toContain("author_year_citation");
    expect(types).toContain("unverified_reference");
  });

  it("tutarlı makalede sorun bulmaz", () => {
    const md = `## Giriş\nA [1]. B [2].\n\n## Kaynaklar\n\n1. X. T. J. 2020. doi:10.1234/a.\n2. Y. T. J. 2021. doi:10.1234/b.\n`;
    const report = auditor.audit(md);
    expect(report.citationIssues).toEqual([]);
    expect(report.referenceCount).toBe(2);
    expect(report.citedReferenceCount).toBe(2);
  });
});
