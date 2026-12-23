export { AIProvider, AIResponse, AIResponseSchema, ArtifactMissingError, ProviderConnectionError } from "./providers/types";

export { ClaudeAdapter } from "./providers/claude.adapter";
export { OpenAIAdapter } from "./providers/openai.adapter";
export { OllamaAdapter } from "./providers/ollama.adapter";
export { CustomAdapter } from "./providers/custom.adapter";
export { MockAdapter } from "./providers/mock.adapter";
export { GeminiAdapter } from "./providers/gemini.adapter";
export { GrokAdapter } from "./providers/grok.adapter";
export { ProviderFactory } from "./providers/factory";
export { ContextManager, ProjectMemory, ProjectMemorySchema, SeedPaper, SeedPaperSchema } from "./context-manager";
export { Phase, detectPhase, nextPhase } from "./phase-router";
export { classifyIntent } from "./intent-classifier";
export { loadEnv } from "./env-loader";
export * from "./utils/json-repair";
export * from "./utils/citation";
export * from "./utils/evidence";
export { analyzeTopic, buildEnglishQuery, recommendTest, recommendScales, detectOutcomeType, detectArmCount, TopicAnalysis } from "./providers/mock/topic-engine";
