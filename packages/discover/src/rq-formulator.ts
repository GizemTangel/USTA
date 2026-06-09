import { AIProvider, ArtifactMissingError, repairAndParseJSON } from "@nokta/orchestrator";
import { buildDiscoverPrompt } from "./prompts/discover.prompts";
import { AcaVibeHook, LiteratureGapHook } from "./literature-gap";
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
  literatureHook: LiteratureGapHook = new AcaVibeHook()
) {
  const keywords = extractKeywords(input);
  const evidence = await literatureHook.findGap(keywords);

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

  return {
    ...parsed,
    gap_score: evidence.gap_score,
    seed_papers: evidence.seed_papers,
  };
}