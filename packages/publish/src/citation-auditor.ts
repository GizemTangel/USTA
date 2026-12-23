export interface CitationIssue {
  type: "missing_citation" | "unreferenced_claim" | "format_error" | "invalid_reference_number" | "uncited_reference" | "author_year_citation" | "invalid_doi" | "unverified_reference";
  snippet: string;
  suggestedAction: string;
}

export interface PublishAuditReport {
  citationIssues: CitationIssue[];
  referenceCount?: number;
  citedReferenceCount?: number;
  hypothesisResultConsistencyScore: number; // 0 - 100
  latexMathIssues: string[];
}

export class CitationAuditor {
  audit(manuscriptContent: string): PublishAuditReport {
    const citationIssues: CitationIssue[] = [];
    const latexMathIssues: string[] = [];

    // 1. Missing / placeholder citation checking:
    // Finding bracket placeholders like [?] or [citation needed] or [ref]
    const placeholderRegex = /\[\s*(?:\?|citation needed|ref|citation|citation\s+needed)\s*\]/gi;
    let match;
    while ((match = placeholderRegex.exec(manuscriptContent)) !== null) {
      citationIssues.push({
        type: "missing_citation",
        snippet: match[0],
        suggestedAction: "Lütfen bu iddia için geçerli bir kaynak (DOI veya yazar/yıl) ekleyin."
      });
    }

    // 1b. Metin içi [n] atıfları ile Kaynaklar listesinin tutarlılığı
    const refCheck = this.checkReferenceConsistency(manuscriptContent);
    citationIssues.push(...refCheck.issues);

    // 2. Light regex-based check for unclosed LaTeX inline math delimiters ($)
    // Avoid double $$ blocks by checking single $ count, ignoring code blocks or escaped \$
    // Let's count unescaped single $ instances
    let singleDollarCount = 0;
    let i = 0;
    while (i < manuscriptContent.length) {
      if (manuscriptContent[i] === '$') {
        // Check if double $$
        if (i + 1 < manuscriptContent.length && manuscriptContent[i + 1] === '$') {
          // Double $$ delimiter
          i += 2;
          continue;
        }
        // Check if escaped \$
        if (i > 0 && manuscriptContent[i - 1] === '\\') {
          i++;
          continue;
        }
        singleDollarCount++;
      }
      i++;
    }

    if (singleDollarCount % 2 !== 0) {
      latexMathIssues.push("Kapatılmamış LaTeX inline matematik çevreleyicisi ($) tespit edildi.");
    }

    // 3. Double $$ delimiter checking
    let doubleDollarCount = 0;
    i = 0;
    while (i < manuscriptContent.length) {
      if (manuscriptContent[i] === '$' && i + 1 < manuscriptContent.length && manuscriptContent[i + 1] === '$') {
        if (i > 0 && manuscriptContent[i - 1] === '\\') {
          i += 2;
          continue;
        }
        doubleDollarCount++;
        i += 2;
      } else {
        i++;
      }
    }

    if (doubleDollarCount % 2 !== 0) {
      latexMathIssues.push("Kapatılmamış LaTeX blok matematik çevreleyicisi ($$) tespit edildi.");
    }

    // Sahte/Mock hipotez-bulgu tutarlılık değerlendirmesi
    // Türkçe ve İngilizce başlıklar birlikte desteklenir (protokol modu başlıkları dahil)
    const hasMethods = /^##\s+(?:Methods|Yöntem)\b/im.test(manuscriptContent);
    const hasResults = /^##\s+(?:Results|Bulgular|Beklenen Bulgular)/im.test(manuscriptContent);
    const hypothesisResultConsistencyScore = (hasMethods && hasResults) ? 95 : 50;

    return {
      citationIssues,
      referenceCount: refCheck.referenceCount,
      citedReferenceCount: refCheck.citedCount,
      hypothesisResultConsistencyScore,
      latexMathIssues
    };
  }

  /**
   * - Metindeki her [n] kaynakçada var mı?
   * - Kaynakçada olup metinde atıf yapılmayan kaynak var mı?
   * - Yazar-yıl biçiminde (doğrulanamayan) atıf kalmış mı?
   * - DOI biçimi geçerli mi, sahte/örnek DOI var mı?
   */
  checkReferenceConsistency(content: string): { issues: CitationIssue[]; referenceCount: number; citedCount: number } {
    const issues: CitationIssue[] = [];
    const refHeading = content.search(/^##\s+(?:Kaynaklar|References)\s*$/im);
    const body = refHeading >= 0 ? content.slice(0, refHeading) : content;
    const refSection = refHeading >= 0 ? content.slice(refHeading) : "";

    const refLines = refSection.split("\n").filter((l) => /^\s*\d+\.\s+/.test(l));
    const referenceCount = refLines.length;

    const cited = new Set<number>();
    for (const m of body.matchAll(/\[(\d{1,3}(?:\s*[-–,]\s*\d{1,3})*)\]/g)) {
      for (const part of m[1].split(",")) {
        const [a, b] = part.split(/[-–]/).map((x) => parseInt(x.trim(), 10));
        const end = !isNaN(b) && b >= a && b - a < 50 ? b : a;
        for (let n = a; n <= end; n++) cited.add(n);
      }
    }

    for (const n of Array.from(cited).sort((x, y) => x - y)) {
      if (n < 1 || n > referenceCount) {
        issues.push({
          type: "invalid_reference_number",
          snippet: `[${n}]`,
          suggestedAction: `Metindeki [${n}] atıfının kaynakçada karşılığı yok (kaynakçada ${referenceCount} kaynak var).`,
        });
      }
    }
    for (let n = 1; n <= referenceCount; n++) {
      if (!cited.has(n)) {
        issues.push({
          type: "uncited_reference",
          snippet: refLines[n - 1].trim().slice(0, 120),
          suggestedAction: `Kaynakçadaki ${n}. kaynağa metinde atıf yapılmamış; atıf ekleyin veya kaynağı çıkarın.`,
        });
      }
    }

    for (const m of body.matchAll(/\[(?!Bilgi|Öneri|Varsayım|Etik|Yazılım|Güç|CONSORT|STROBE|Ürün|Kappa|!)[A-ZÇĞİÖŞÜ][^\[\]\d]{0,80}?,?\s*(?:19|20)\d{2}[a-z]?\]/g)) {
      issues.push({
        type: "author_year_citation",
        snippet: m[0],
        suggestedAction: "Yazar-yıl atıfı kaynak listesiyle eşlenemiyor; numaralı [n] atıfa çevirin veya kaldırın.",
      });
    }

    for (const line of refLines) {
      const doiMatch = line.match(/doi:\s*(\S+?)\.?(?:\s|$)/i);
      if (doiMatch) {
        const doi = doiMatch[1].replace(/\.$/, "");
        if (!/^10\.\d{4,9}\/\S+$/.test(doi)) {
          issues.push({ type: "invalid_doi", snippet: doi, suggestedAction: "DOI biçimi geçersiz (10.xxxx/... olmalı)." });
        } else if (/^10\.100[01]\/(?:xyz|abc)/i.test(doi)) {
          issues.push({ type: "unverified_reference", snippet: doi, suggestedAction: "Örnek/sahte DOI tespit edildi; bu kaynak gerçek değildir, kaldırın." });
        }
      }
    }

    return { issues, referenceCount, citedCount: Array.from(cited).filter((n) => n >= 1 && n <= referenceCount).length };
  }
}
