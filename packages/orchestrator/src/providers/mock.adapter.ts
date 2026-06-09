import { AIProvider, AIResponse } from "./types";

interface MockContext {
  phase: "DISCOVER" | "DESIGN" | "EXECUTE" | "PUBLISH";
  language: "tr" | "en";
  userQuery: string;
  pico: {
    P: string;
    I: string;
    C: string;
    O: string;
  };
  hasEthicsWarning: boolean;
}

export class MockAdapter implements AIProvider {
  readonly name = "mock";
  private model: string;

  constructor(model = "mock-model") {
    this.model = model;
  }

  private parsePrompt(prompt: string): MockContext {
    const lowerPrompt = prompt.toLowerCase();
    
    // 1. Detect Phase
    let phase: "DISCOVER" | "DESIGN" | "EXECUTE" | "PUBLISH" = "DISCOVER";
    if (lowerPrompt.includes("publish fazı asistanı") || lowerPrompt.includes("publish:") || lowerPrompt.includes("manuscript.md")) {
      phase = "PUBLISH";
    } else if (lowerPrompt.includes("execute fazı asistanı") || lowerPrompt.includes("execute:") || lowerPrompt.includes("analysis-report")) {
      phase = "EXECUTE";
    } else if (lowerPrompt.includes("design fazı asistanı") || lowerPrompt.includes("design:") || lowerPrompt.includes("study_design")) {
      phase = "DESIGN";
    }

    // 2. Detect Language
    const trWords = ["girdi", "kullanıcı", "araştırma", "sorusu", "literatür", "boşluğu", "tasarım", "uygula", "yayınla", "seçenek"];
    const trCount = trWords.filter(w => lowerPrompt.includes(w)).length;
    const language = trCount > 1 ? "tr" : "en";

    // 3. Extract Girdi (User query) cleanly with 0 medical fallbacks
    let userQuery = "";
    const inputMatch = prompt.match(/(?:Kullanıcı girdisi|girdi|input):\s*["']?([^"'\n#]+)["']?/i);
    if (inputMatch && inputMatch[1]) {
      userQuery = inputMatch[1].trim();
    } else {
      const testMatch = prompt.match(/^(?:DISCOVER|DESIGN|EXECUTE|PUBLISH):\s*([^\n]+)/i);
      if (testMatch && testMatch[1]) {
        userQuery = testMatch[1].trim();
      } else {
        const rqMatch = prompt.match(/## Araştırma Sorusu\s*\n*([^\n#]+)/i);
        if (rqMatch && rqMatch[1]) {
          userQuery = rqMatch[1].trim();
        }
      }
    }

    // If query is still empty or contains system keywords, use a clean fallback
    if (!userQuery || /^(?:discover|design|execute|publish|mock|ollama|gemini|openai|grok|idea|md)$/i.test(userQuery)) {
      userQuery = language === "tr" ? "akademik araştırma konusu" : "academic research topic";
    }

    // 4. Construct dynamic PICO
    const P = language === "tr" ? `${userQuery} odaklı hedef popülasyon` : `Target population related to ${userQuery}`;
    const I = language === "tr" ? `${userQuery} uygulaması` : `Implementation of ${userQuery}`;
    const C = language === "tr" ? `Standart kontrol/karşılaştırma grubu` : `Standard control/comparison group`;
    const O = language === "tr" ? `Birincil ve ikincil başarı çıktıları` : `Primary and secondary outcomes of ${userQuery}`;

    const hasEthicsWarning = lowerPrompt.includes("katılımcı") || lowerPrompt.includes("hasta") || lowerPrompt.includes("patient") || lowerPrompt.includes("clinical") || lowerPrompt.includes("human");

    return {
      phase,
      language,
      userQuery,
      pico: { P, I, C, O },
      hasEthicsWarning
    };
  }

  async complete(prompt: string): Promise<AIResponse> {
    const ctx = this.parsePrompt(prompt);
    const userQuery = ctx.userQuery;
    const { P, I, C, O } = ctx.pico;

    // 1. DISCOVER Response Template
    if (ctx.phase === "DISCOVER") {
      const researchQuestion = ctx.language === "tr"
        ? `${userQuery} durumu akademik açıdan nasıl bir etki göstermektedir?`
        : `What is the academic and clinical impact of ${userQuery}?`;

      const gapDescription = ctx.language === "tr"
        ? `Literatürde ${userQuery} alanında yapılan çalışmalar ve metodolojik yaklaşımlar henüz sınırlı düzeydedir.`
        : `Existing research and methodological approaches concerning ${userQuery} remain limited in current literature.`;

      const artifact = `## Araştırma Sorusu\n${researchQuestion}\n\n## PICO\n- P: ${P}\n- I: ${I}\n- C: ${C}\n- O: ${O}\n\n## Literatür Boşluğu\n${gapDescription}`;

      const responseObj = {
        content: ctx.language === "tr" 
          ? "PICO analizi tamamlandı. USTA için idea.md artifact üretildi."
          : "PICO analysis completed. idea.md artifact generated for USTA.",
        choices: ctx.language === "tr"
          ? ["Araştırma sorusunu onayla", "PICO'yu düzenle", "DESIGN fazına geç"]
          : ["Confirm research question", "Edit PICO components", "Proceed to DESIGN phase"],
        concept_decomposition: [userQuery],
        socratic_questions: ctx.language === "tr"
          ? [`${userQuery} için veri toplama protokolü nasıl olacak?`, `${userQuery} ölçüm kriterleri literatürle uyumlu mu?`]
          : [`What will be the data collection protocol for ${userQuery}?`, `Are the measurement criteria for ${userQuery} aligned with literature?`],
        artifact
      };

      return {
        content: JSON.stringify(responseObj)
      };
    }

    // 2. DESIGN Response Template
    if (ctx.phase === "DESIGN") {
      const artifact = {
        study_design: "kesitsel",
        sample_size: 250,
        variables: {
          dependent: O,
          independent: [I]
        },
        comparison: C,
        selected_scales: ["OHIP-14"],
        survey_url: null,
        pico: { P, I, C, O },
        evidence_table: [
          {
            study: "Doe et al. (2023)",
            sampleSize: 120,
            design: "kesitsel",
            independentVariables: [I],
            dependentVariable: O,
            finding: ctx.language === "tr"
              ? `${userQuery} kapsamında anlamlı bir ilişki saptanmıştır.`
              : `A significant association was observed regarding ${userQuery}.`
          }
        ],
        manuscript_outline: [
          {
            title: "Introduction",
            subsections: ctx.language === "tr"
              ? ["Arka Plan ve Kuramsal Temel", "Araştırma Boşluğu (Research Gap)", "Çalışmanın Amacı ve Hipotezler"]
              : ["Background and Rationale", "Research Gap Analysis", "Study Objectives and Hypotheses"],
            suggestedWordCount: 500
          },
          {
            title: "Methods",
            subsections: ctx.language === "tr"
              ? [`Araştırma Deseni (kesitsel)`, "Katılımcılar / Örneklem Seçimi", "Veri Toplama Araçları ve Ölçekler", "Veri Toplama Süreci", "İstatistiksel Analiz Planı"]
              : ["Study Design (cross-sectional)", "Participants & Sampling Plan", "Measures & Instruments", "Data Collection Procedure", "Statistical Analysis Plan"],
            suggestedWordCount: 800
          },
          {
            title: "Results",
            subsections: ctx.language === "tr"
              ? ["Tanımlayıcı İstatistikler", "Birincil Bulgular (Hypothesis Testing)", "İkincil / Ek Analizler"]
              : ["Descriptive Statistics", "Primary Hypothesis Testing", "Secondary/Subgroup Analyses"],
            suggestedWordCount: 600
          },
          {
            title: "Discussion",
            subsections: ctx.language === "tr"
              ? ["Bulguların Kuram ve Literatürle Karşılaştırılması", "Çalışmanın Güçlü Yönleri ve Limitasyonları", "Gelecek Çalışmalar ve Klinik/Akademik Çıkarımlar"]
              : ["Comparison with Existing Literature", "Strengths and Limitations", "Future Recommendations & Clinical Implications"],
            suggestedWordCount: 800
          }
        ]
      };

      const responseObj = {
        content: ctx.language === "tr"
          ? "Çalışma tasarımı oluşturuldu."
          : "Study design protocol generated successfully.",
        choices: ctx.language === "tr"
          ? ["Tasarımı onayla", "Örneklemi düzenle", "EXECUTE fazına geç"]
          : ["Confirm design", "Edit sample criteria", "Proceed to EXECUTE phase"],
        ethics_warning: ctx.hasEthicsWarning,
        artifact
      };

      return {
        content: JSON.stringify(responseObj)
      };
    }

    // 3. EXECUTE Response Template
    if (ctx.phase === "EXECUTE") {
      const primaryFinding = ctx.language === "tr"
        ? `Lojistik regresyon analizinde, ${userQuery} durumu ile başarı oranları arasında anlamlı bir ilişki bulunmuştur (OR: 2.8, 95% CI: 1.4-5.6, p=0.001).`
        : `Logistic regression analysis showed a significant association between ${userQuery} and success rates (OR: 2.8, 95% CI: 1.4-5.6, p=0.001).`;

      const clinicalNote = ctx.language === "tr"
        ? `Bulgular, ${userQuery} durumunun birincil çıktılar üzerinde belirleyici olduğunu göstermektedir.`
        : `These findings indicate that ${userQuery} is a key determinant of primary outcomes.`;

      const artifact = {
        recommended_test: "binary_logistic_regression",
        rationale: ctx.language === "tr"
          ? `${P} verilerinde ${I} ve ${O} arasındaki ilişkiyi çözümlemek amacıyla binary lojistik regresyon kullanılmıştır.`
          : `Binary logistic regression was used to evaluate the association between ${I} and ${O} in ${P} dataset.`,
        interpretation: {
          primary_finding: primaryFinding,
          secondary_findings: [
            ctx.language === "tr"
              ? `Kontrol değişkenleri eklendiğinde de ${userQuery} etkisi anlamlılığını korumuştur.`
              : `The effect of ${userQuery} remained significant after adjusting for control variables.`
          ],
          clinical_note: clinicalNote
        }
      };

      const responseObj = {
        content: ctx.language === "tr"
          ? "Analiz yorumu tamamlandı."
          : "Statistical analysis interpretation complete.",
        choices: ctx.language === "tr"
          ? ["Raporu onayla", "Yorumu düzenle", "PUBLISH fazına geç"]
          : ["Confirm report", "Edit interpretation", "Proceed to PUBLISH phase"],
        needs_review: false,
        artifact
      };

      return {
        content: JSON.stringify(responseObj)
      };
    }

    // 4. PUBLISH Response Template
    const artifact = ctx.language === "tr"
      ? `## Introduction\n${userQuery} konusu literatürde önemli bir yer tutmaktadır [Smith et al., 2023].\n\n## Methods\nÇalışma tasarımı kesitsel olup, ${userQuery} kapsamında örneklem büyüklüğü 250 olarak belirlenmiştir.\n\n## Results\nAna bulgumuz, ${userQuery} analizinde anlamlı bir başarı farkıdır (OR: 2.8, p=0.001).\n\n## Discussion\nBulgularımız ${userQuery} etkilerini doğrulamaktadır. Kapatılmamış LaTeX matematik ifadesi $x + y = z$ burada düzgündür.`
      : `## Introduction\nThe study of ${userQuery} is of critical importance in modern literature [Smith et al., 2023].\n\n## Methods\nThe study was cross-sectional, focusing on ${userQuery} with a sample size of 250.\n\n## Results\nOur primary findings show a significant impact of ${userQuery} (OR: 2.8, p=0.001).\n\n## Discussion\nOur results support the significance of ${userQuery}. Unclosed LaTeX formula $x + y = z$ is valid here.`;

    const responseObj = {
      content: ctx.language === "tr"
        ? "Manuscript taslağı oluşturuldu."
        : "Manuscript draft generated successfully.",
      choices: ctx.language === "tr"
        ? ["Manuscript'i onayla", "Bölüm düzenle"]
        : ["Confirm manuscript", "Edit sections"],
      artifact
    };

    return {
      content: JSON.stringify(responseObj)
    };
  }
}
