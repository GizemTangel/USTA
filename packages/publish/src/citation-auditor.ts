export interface CitationIssue {
  type: "missing_citation" | "unreferenced_claim" | "format_error";
  snippet: string;
  suggestedAction: string;
}

export interface PublishAuditReport {
  citationIssues: CitationIssue[];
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
    const hasMethods = manuscriptContent.includes("## Methods");
    const hasResults = manuscriptContent.includes("## Results");
    const hypothesisResultConsistencyScore = (hasMethods && hasResults) ? 95 : 50;

    return {
      citationIssues,
      hypothesisResultConsistencyScore,
      latexMathIssues
    };
  }
}
