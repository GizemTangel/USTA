import { AIProvider, ArtifactMissingError, repairAndParseJSON } from "@nokta/orchestrator";
import { buildDiscoverPrompt, buildPubMedQueryPrompt } from "./prompts/discover.prompts";
import { createLiteratureHook, LiteratureGapHook, SeedPaper } from "./literature-gap";
import { formatVancouver, isVerifiedWork, buildEnglishQuery } from "@nokta/orchestrator";
import { z } from "zod";

const DiscoverResponseSchema = z.object({
  content: z.string(),
  choices: z.array(z.string()).min(2),
  artifact: z.string().min(1),
  concept_decomposition: z.array(z.string()).optional().nullable(),
  socratic_questions: z.array(z.string()).optional().nullable(),
});

function extractKeywords(input: string): string[] {
  return input
    .split(/[,\s]+/)
    .map(k => k.trim())
    .filter(Boolean)
    .filter(k => k.length > 2);
}

export async function formulateResearchQuestion(
  input: string,
  provider: AIProvider,
  literatureHook: LiteratureGapHook = createLiteratureHook()
) {
  const keywords = extractKeywords(input);
  const searchQuery = literatureHook.wantsSearchQuery
    ? await generatePubMedQuery(input, provider)
    : undefined;
  const evidence = await literatureHook.findGap(keywords, searchQuery, input);

  const prompt = buildDiscoverPrompt(input, evidence);
  const raw = await provider.complete(prompt);

  let parsed;
  try {
    parsed = DiscoverResponseSchema.parse(repairAndParseJSON(raw.content || ""));
  } catch (err) {
    console.log("===== RAW PROVIDER CONTENT =====");
    console.log(raw.content);
    console.log("===== PARSE ERROR =====");
    console.log(err);
    throw new ArtifactMissingError();
  }

  if (!parsed.artifact) throw new ArtifactMissingError();

  const artifact = appendKeyReferences(parsed.artifact, evidence.seed_papers || []);

  return {
    ...parsed,
    artifact,
    gap_score: evidence.gap_score,
    seed_papers: evidence.seed_papers,
    literature_source: evidence.source ?? "mock",
    pubmed_query: evidence.source === "pubmed" ? evidence.query : undefined,
  };
}

/**
 * Modelden İngilizce PubMed sorgusu ister; başarısız olursa undefined döner
 * (bu durumda kanca anahtar kelimeleri kullanır).
 */
export async function generatePubMedQuery(input: string, provider: AIProvider): Promise<string | undefined> {
  try {
    const raw = await provider.complete(buildPubMedQueryPrompt(input));
    const parsed = repairAndParseJSON(raw.content || "");
    const query = typeof parsed?.pubmed_query === "string" ? parsed.pubmed_query.trim() : "";
    if (query.length >= 3) return query;
  } catch {
    /* modele ulaşılamadı: sözlük tabanlı çeviriye düş */
  }
  // Kural tabanlı Türkçe→İngilizce terim çevirisi (0-token)
  const fallback = buildEnglishQuery(input);
  return fallback.length >= 3 ? fallback : undefined;
}

/**
 * idea.md sonuna, Literatür Boşluğu'nda [n] ile atıf yapılan gerçek kaynakların listesini ekler.
 * Mock/doğrulanmamış kaynaklar eklenmez.
 */
export function appendKeyReferences(artifact: string, papers: SeedPaper[]): string {
  const verified = papers.filter(isVerifiedWork);
  if (verified.length === 0 || artifact.includes("## Temel Kaynaklar")) return artifact;
  const list = verified.map((p, i) => `${i + 1}. ${formatVancouver(p)}`).join("\n");
  return `${artifact.trim()}\n\n## Temel Kaynaklar (PubMed)\n${list}\n`;
}