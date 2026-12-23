import { formatVancouver, formatVancouverAuthors, isVerifiedWork } from "../src/utils/citation";

describe("Vancouver biçimlendirme", () => {
  it("tam künyeyi Vancouver stilinde yazar", () => {
    expect(
      formatVancouver({
        title: "Effect of X on Y.",
        authors: ["Smith J.", "Doe, A"],
        journal_abbrev: "J Dent Res",
        year: 2020,
        volume: "99",
        issue: "3",
        pages: "245-51",
        doi: "https://doi.org/10.1177/0022034519897008",
        pmid: "123",
      })
    ).toBe("Smith J, Doe A. Effect of X on Y. J Dent Res. 2020;99(3):245-51. doi:10.1177/0022034519897008. PMID: 123.");
  });

  it("6'dan fazla yazarda ilk 6 yazar + et al. kullanır", () => {
    const out = formatVancouverAuthors(["A A", "B B", "C C", "D D", "E E", "F F", "G G"]);
    expect(out).toBe("A A, B B, C C, D D, E E, F F, et al.");
  });

  it("mock ve doğrulanmamış kaynakları reddeder", () => {
    expect(isVerifiedWork({ title: "x", source: "mock" })).toBe(false);
    expect(isVerifiedWork({ title: "x", verified: false, pmid: "1" })).toBe(false);
    expect(isVerifiedWork({ title: "x", source: "pubmed" })).toBe(true);
    expect(isVerifiedWork({ title: "x" })).toBe(false);
  });
});
