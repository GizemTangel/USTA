import { parsePubMedXml, PubMedClient } from "../src/pubmed-client";
import { PubMedHook, AcaVibeHook, createLiteratureHook } from "../src/literature-gap";
import { ResearchGapAnalyzer } from "../src/research-gap-analyzer";
import { appendKeyReferences, formulateResearchQuestion } from "../src/rq-formulator";
import { AIProvider } from "@nokta/orchestrator";

const SAMPLE_XML = `<?xml version="1.0" ?>
<PubmedArticleSet>
<PubmedArticle>
  <MedlineCitation Status="MEDLINE" Owner="NLM">
    <PMID Version="1">28202713</PMID>
    <Article PubModel="Electronic">
      <Journal>
        <JournalIssue CitedMedium="Internet"><Volume>356</Volume><PubDate><Year>2017</Year><Month>Feb</Month></PubDate></JournalIssue>
        <Title>BMJ (Clinical research ed.)</Title>
        <ISOAbbreviation>BMJ</ISOAbbreviation>
      </Journal>
      <ArticleTitle>Vitamin D supplementation to prevent acute respiratory tract infections: systematic review and meta-analysis of individual participant data.</ArticleTitle>
      <Pagination><MedlinePgn>i6583</MedlinePgn></Pagination>
      <ELocationID EIdType="doi" ValidYN="Y">10.1136/bmj.i6583</ELocationID>
      <Abstract>
        <AbstractText Label="OBJECTIVES" NlmCategory="OBJECTIVE">To assess the overall effect of vitamin D &amp; to identify factors.</AbstractText>
        <AbstractText Label="RESULTS" NlmCategory="RESULTS">Vitamin D reduced the risk of <i>acute</i> respiratory infection.</AbstractText>
      </Abstract>
      <AuthorList CompleteYN="Y">
        <Author ValidYN="Y"><LastName>Martineau</LastName><ForeName>Adrian R</ForeName><Initials>AR</Initials></Author>
        <Author ValidYN="Y"><LastName>Jolliffe</LastName><ForeName>David A</ForeName><Initials>DA</Initials></Author>
        <Author ValidYN="Y"><CollectiveName>ViDiKids Group</CollectiveName></Author>
      </AuthorList>
    </Article>
    <OtherAbstract Type="Publisher" Language="fre"><AbstractText>Résumé français.</AbstractText></OtherAbstract>
  </MedlineCitation>
  <PubmedData>
    <ArticleIdList><ArticleId IdType="pubmed">28202713</ArticleId><ArticleId IdType="doi">10.1136/bmj.i6583</ArticleId></ArticleIdList>
    <ReferenceList><Reference><Citation>Other paper</Citation><ArticleIdList><ArticleId IdType="doi">10.9999/wrong</ArticleId></ArticleIdList></Reference></ReferenceList>
  </PubmedData>
</PubmedArticle>
</PubmedArticleSet>`;

function fakeFetch(routes: { search: any; fetchXml: string; failWith?: number }): typeof fetch {
  return (async (url: any) => {
    const u = String(url);
    if (routes.failWith) return { ok: false, status: routes.failWith, text: async () => "" } as any;
    if (u.includes("esearch.fcgi")) return { ok: true, status: 200, text: async () => JSON.stringify(routes.search) } as any;
    if (u.includes("efetch.fcgi")) return { ok: true, status: 200, text: async () => routes.fetchXml } as any;
    throw new Error("beklenmeyen URL " + u);
  }) as any;
}

describe("PubMed XML ayrıştırıcı", () => {
  const [article] = parsePubMedXml(SAMPLE_XML);

  it("künye alanlarını eksiksiz çıkarır", () => {
    expect(article.pmid).toBe("28202713");
    expect(article.title).toBe("Vitamin D supplementation to prevent acute respiratory tract infections: systematic review and meta-analysis of individual participant data");
    expect(article.authors).toEqual(["Martineau AR", "Jolliffe DA", "ViDiKids Group"]);
    expect(article.journal_abbrev).toBe("BMJ");
    expect(article.year).toBe(2017);
    expect(article.volume).toBe("356");
    expect(article.pages).toBe("i6583");
    expect(article.url).toBe("https://pubmed.ncbi.nlm.nih.gov/28202713/");
  });

  it("DOI'yi kaynak listesinden değil makalenin kendisinden alır", () => {
    expect(article.doi).toBe("10.1136/bmj.i6583");
  });

  it("özeti etiketleriyle alır, HTML etiketlerini ve yabancı dil özetini atar", () => {
    expect(article.abstract).toBe("OBJECTIVES: To assess the overall effect of vitamin D & to identify factors. RESULTS: Vitamin D reduced the risk of acute respiratory infection.");
    expect(article.abstract).not.toContain("Résumé");
  });
});

describe("PubMedHook", () => {
  it("gerçek kayıtları doğrulanmış seed_papers olarak döndürür", async () => {
    const client = new PubMedClient({ fetchImpl: fakeFetch({ search: { esearchresult: { count: "120", idlist: ["28202713"] } }, fetchXml: SAMPLE_XML }) });
    const ev = await new PubMedHook(client).findGap(["vitamin"], "vitamin D AND respiratory infection");
    expect(ev.source).toBe("pubmed");
    expect(ev.total_count).toBe(120);
    expect(ev.seed_papers![0]).toMatchObject({ pmid: "28202713", source: "pubmed", verified: true });
    expect(ev.summary).toContain("[1] Martineau AR ve ark. (2017)");
  });

  it("PubMed hata verirse mock veriye döner ve kaynakları doğrulanmamış işaretler", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    const client = new PubMedClient({ retryDelayMs: 0, fetchImpl: fakeFetch({ search: {}, fetchXml: "", failWith: 429 }) });
    const ev = await new PubMedHook(client).findGap(["vitamin", "enfeksiyon"]);
    expect(ev.source).toBe("mock");
    expect(ev.seed_papers!.every((p) => p.verified === false && p.source === "mock")).toBe(true);
    warn.mockRestore();
  });

  it("geçici 429 hatasında yeniden dener ve gerçek kayıtları döndürür", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    const ok = fakeFetch({ search: { esearchresult: { count: "5", idlist: ["28202713"] } }, fetchXml: SAMPLE_XML });
    let calls = 0;
    const flaky = (async (url: any, init?: any) => {
      calls++;
      if (calls === 1) return { ok: false, status: 429, headers: { get: () => null }, text: async () => "" } as any;
      return ok(url, init);
    }) as typeof fetch;
    const ev = await new PubMedHook(new PubMedClient({ retryDelayMs: 0, fetchImpl: flaky })).findGap(["vitamin"], "vitamin D");
    expect(ev.source).toBe("pubmed");
    expect(calls).toBeGreaterThanOrEqual(3);
    warn.mockRestore();
  });

  it("kalıcı hatada (400) yeniden denemez", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    let calls = 0;
    const bad = (async () => { calls++; return { ok: false, status: 400, headers: { get: () => null }, text: async () => "" } as any; }) as typeof fetch;
    await expect(new PubMedClient({ retryDelayMs: 0, fetchImpl: bad }).search("x")).rejects.toThrow("HTTP 400");
    expect(calls).toBe(1);
    warn.mockRestore();
  });

  it("sonuç yoksa boş liste ve temkinli boşluk metni döndürür", async () => {
    const client = new PubMedClient({ fetchImpl: fakeFetch({ search: { esearchresult: { count: "0", idlist: [] } }, fetchXml: "" }) });
    const ev = await new PubMedHook(client).findGap(["çok", "nadir"]);
    expect(ev.seed_papers).toEqual([]);
    expect(ev.gap_score).toBe(95);
  });

  it("test ortamında varsayılan kanca mock'tur, aksi belirtilirse PubMed'dir", () => {
    expect(createLiteratureHook()).toBeInstanceOf(AcaVibeHook);
    expect(createLiteratureHook("pubmed")).toBeInstanceOf(PubMedHook);
  });
});

describe("Boşluk skoru (kayıt sayısından)", () => {
  const a = new ResearchGapAnalyzer();
  it("kayıt sayısı arttıkça skor düşer", () => {
    expect(a.analyzeFromCount(0).gapScore).toBe(95);
    expect(a.analyzeFromCount(100).gapScore).toBe(65);
    expect(a.analyzeFromCount(1_000_000).gapScore).toBeLessThanOrEqual(10);
  });
});

describe("DISCOVER + PubMed entegrasyonu", () => {
  it("modelden İngilizce sorgu ister ve idea.md'ye Vancouver kaynak listesi ekler", async () => {
    const prompts: string[] = [];
    const provider: AIProvider = {
      name: "fake",
      async complete(prompt: string) {
        prompts.push(prompt);
        if (prompt.includes("pubmed_query")) return { content: '{"pubmed_query": "vitamin D AND respiratory tract infections"}' };
        return {
          content: JSON.stringify({
            content: "ok",
            choices: ["Onayla", "Düzenle"],
            artifact: "## Araştırma Sorusu\nSoru?\n\n## PICO\n- P: x\n\n## Literatür Boşluğu\nSınırlıdır [1].",
          }),
        };
      },
    };
    let searchedTerm = "";
    const fetchImpl = (async (url: any) => {
      const u = new URL(String(url));
      if (u.pathname.endsWith("esearch.fcgi")) {
        searchedTerm = u.searchParams.get("term") || "";
        return { ok: true, status: 200, text: async () => JSON.stringify({ esearchresult: { count: "50", idlist: ["28202713"] } }) };
      }
      return { ok: true, status: 200, text: async () => SAMPLE_XML };
    }) as any;

    const result = await formulateResearchQuestion("D vitamini ve enfeksiyon", provider, new PubMedHook(new PubMedClient({ fetchImpl })));
    expect(searchedTerm).toBe("vitamin D AND respiratory tract infections");
    expect(result.literature_source).toBe("pubmed");
    expect(result.artifact).toContain("## Temel Kaynaklar (PubMed)");
    expect(result.artifact).toContain("1. Martineau AR, Jolliffe DA, ViDiKids Group. Vitamin D supplementation");
    expect(result.artifact).toContain("BMJ. 2017;356:i6583. doi:10.1136/bmj.i6583. PMID: 28202713.");
    // Discover prompt'una ham seed_papers yerine numaralı özet gider
    expect(prompts[1]).toContain("[1] Martineau AR");
  });

  it("mock kaynakları idea.md'ye eklemez", () => {
    const out = appendKeyReferences("## Araştırma Sorusu\nx", [{ title: "Sahte", doi: "10.1000/xyz123", source: "mock", verified: false }]);
    expect(out).not.toContain("Temel Kaynaklar");
  });
});

describe("PubMed alaka süzgeci", () => {
  const { rankByRelevance, parseQueryConcepts } = require("../src/relevance");
  it("sorguyu kavram gruplarına ayırır", () => {
    expect(parseQueryConcepts("(vitamin D OR cholecalciferol) AND (respiratory tract infections) AND adults")).toEqual([
      ["vitamin d", "cholecalciferol"],
      ["respiratory tract infections"],
      ["adults"],
    ]);
  });
  it("konu dışı kayıtları eler, RCT/meta-analizi öne alır", () => {
    const papers = [
      { title: "Seasonality of reported tuberculosis cases in Wuhan", abstract: "Tuberculosis cases peaked in spring." },
      { title: "Vitamin D and respiratory infection in adults", abstract: "Observational data in adults." },
      {
        title: "Vitamin D supplementation to prevent acute respiratory tract infections: meta-analysis",
        abstract: "Vitamin D reduced respiratory tract infections in adults.",
        publication_types: ["Meta-Analysis"],
      },
    ];
    const ranked = rankByRelevance(papers, "(vitamin D) AND (respiratory tract infections) AND adults");
    expect(ranked.map((p: any) => p.title)).not.toContain("Seasonality of reported tuberculosis cases in Wuhan");
    expect(ranked[0].title).toMatch(/meta-analysis/);
  });
});

describe("ifade bazlı eşleştirme", () => {
  const { rankByRelevance } = require("../src/relevance");
  it("kelimeleri dağınık geçen kayıtları konu ile ilgili saymaz", () => {
    const ranked = rankByRelevance(
      [
        { title: "Caring for children with autism who require challenging procedures", abstract: "applied behavior analysis, and pain management" },
        { title: "Telehealth and Autism: Treating Challenging Behaviour at Lower Cost", abstract: "applied behaviour analysis delivered by parents" },
      ],
      "(applied behavior analysis) AND (autism) AND (challenging behavior OR problem behavior)"
    );
    expect(ranked.map((p: any) => p.title)).toEqual(["Telehealth and Autism: Treating Challenging Behaviour at Lower Cost"]);
  });
});

describe("konudan bağımsız alaka ölçütü", () => {
  const { rankByRelevance, isPopulationGroup, termScore } = require("../src/relevance");
  it("popülasyon gruplarını kişi ismine göre tanır (konu listesi yok)", () => {
    expect(isPopulationGroup(["nursing students"])).toBe(true);
    expect(isPopulationGroup(["orthodontic patients", "adults"])).toBe(true);
    expect(isPopulationGroup(["heart failure"])).toBe(false);
    expect(isPopulationGroup(["autism"])).toBe(false);
  });
  it("aynı cümlede geçen kelimeleri farklı sırada da eşleştirir", () => {
    expect(termScore("heart failure hospitalization", [" patients hospitalized for heart failure "])).toBeGreaterThanOrEqual(0.6);
    expect(termScore("challenging behavior", [" challenging procedures ", " behavior analysis "])).toBeLessThan(0.6);
  });
  it("farklı alanlarda aynı kural işler", () => {
    const cases: Array<[string, string, string]> = [
      ["(SGLT2 inhibitors) AND (heart failure hospitalization) AND (adults)",
        "Empagliflozin and SGLT2 inhibitors: outcomes", "SGLT2 inhibitors reduced the risk of hospitalization for heart failure."],
      ["(flipped classroom) AND (academic performance) AND (students)",
        "Flipped classroom in physiology", "Academic performance improved with the flipped classroom."],
      ["(chlorhexidine) AND (gingivitis) AND (orthodontic patients)",
        "Chlorhexidine rinse trial", "Chlorhexidine reduced gingivitis scores."],
    ];
    for (const [q, title, abstract] of cases) {
      const ranked = rankByRelevance([{ title, abstract }, { title: "Unrelated cohort", abstract: "Nothing relevant here." }], q);
      expect(ranked.map((p: any) => p.title)).toEqual([title]);
    }
  });
});

describe("popülasyon uyumu", () => {
  const { titlePopulationMismatch, parseQueryConcepts } = require("../src/relevance");
  const c = parseQueryConcepts("(exercise training) AND (blood pressure) AND (older adults)");
  it("sorguda olmayan hasta grubunu tanır, sorgudakini tanımaz", () => {
    expect(titlePopulationMismatch("Adherence to physical activity in patients with chronic heart failure", c)).toBe(true);
    expect(titlePopulationMismatch("Exercise training in chronic obstructive pulmonary disease", c)).toBe(true);
    expect(titlePopulationMismatch("Exercise training lowers blood pressure in older adults", c)).toBe(false);
    const hf = parseQueryConcepts("(SGLT2 inhibitors) AND (heart failure hospitalization)");
    expect(titlePopulationMismatch("SGLT2 inhibitors in patients with heart failure", hf)).toBe(false);
  });
});
