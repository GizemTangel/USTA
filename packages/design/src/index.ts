export { buildDesignPrompt } from "./prompts/design.prompts";
export { calculateSampleSize, powerAnalysis, powerAnalysisCount, powerAnalysisProportions, recommendPowerAnalysis, validateAssumptions, normalizeOutcomeType, inverseNormalCdf, PowerSpec, OutcomeKind, PowerAnalysisInput, PowerAnalysisResult, PowerAnalysisRecord, CountPowerInput, ProportionPowerInput } from "./power-analysis";
export { ScaleModuleHook } from "./scale-recommender";
export { assembleDesignJson } from "./design-assembler";
export { SurveyBuilder } from "./survey-builder";
export { EvidenceTableBuilder, EvidenceRow } from "./evidence-table-builder";
export { OutlineBuilder, OutlineSection } from "./outline-builder";
export { normalizeProtocol, StudyProtocol } from "./protocol";
export { syncSampleSizeText } from "./sample-size-sync";
