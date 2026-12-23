import { polishManuscript, findMissingTableTemplates, abstractWordCount } from "../src/manuscript-polish";

describe("polishManuscript", () => {
  it("'Şeytanın Avukatı' başlık ve etiketlerini dergi diline çevirir", () => {
    const t = "### Şeytanın Avukatı: Alternatif Açıklamalar\nMetin.\n\n**Şeytanın Avukatı:** Başka bir açıklama.\n\n### Şeytanın Avukatı (Devil's Advocate)\nX";
    const out = polishManuscript(t);
    expect(out).not.toMatch(/Şeytan|Devil/);
    expect(out).toContain("### Alternatif Açıklamalar ve Yanlılık Kaynakları\nMetin.");
    expect(out).toContain("**Alternatif açıklamalar:** Başka bir açıklama.");
  });
  it("tasarım bittikten sonra 'tasarım aşamasında belirlenecektir' ifadesini düzeltir", () => {
    const out = polishManuscript("[Varsayım: çalışma yeri ve merkez sayısı tasarım aşamasında belirlenecektir]");
    expect(out).toBe("[Varsayım: çalışma yeri ve merkez sayısı araştırmacı tarafından belirlenecektir]");
  });
});

describe("findMissingTableTemplates", () => {
  it("adı geçen ama şablonu olmayan tablo ve şekilleri bulur", () => {
    const t = "Başlangıç özellikleri Tablo 1'de, birincil sonuç Tablo 2'de, seyir Şekil 1'de sunulacaktır.\n\n**Tablo 1.** Başlangıç (şablon)\n\n| a | b |\n|---|---|\n| — | — |";
    expect(findMissingTableTemplates(t)).toEqual({ tables: [2], figures: [1] });
  });
  it("tüm şablonlar varsa boş döner", () => {
    const t = "Tablo 1'de...\nTablo 1. Başlangıç\n| a |\n\nŞekil 1. Akış şeması (çalışma tamamlandığında eklenecektir)";
    expect(findMissingTableTemplates(t)).toEqual({ tables: [], figures: [] });
  });
});

describe("abstractWordCount", () => {
  it("başlık, alt başlık etiketleri ve anahtar kelimeleri saymaz", () => {
    const a = "## Özet\n\n**Amaç:** bir iki üç.\n\n**Yöntem:** dört beş.\n\n**Anahtar Kelimeler:** x; y; z";
    expect(abstractWordCount(a)).toBe(5);
  });
});
