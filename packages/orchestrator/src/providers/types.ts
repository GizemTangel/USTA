import { z } from "zod";

export const AIResponseSchema = z.object({
  content: z.string(),
  choices: z.array(z.string()).min(2).optional(),
  artifact: z.string().optional(),
  needs_review: z.boolean().optional(),
});

export type AIResponse = z.infer<typeof AIResponseSchema>;

export interface AIProvider {
  complete(prompt: string): Promise<AIResponse>;
  readonly name: string;
}

export class ArtifactMissingError extends Error {
  constructor() {
    super("Artifact üretilmeden faz tamamlanamaz.");
    this.name = "ArtifactMissingError";
  }
}

export class ProviderConnectionError extends Error {
  constructor(providerName: string, detail: string) {
    super(`${providerName} bağlantı hatası: ${detail}`);
    this.name = "ProviderConnectionError";
  }
}