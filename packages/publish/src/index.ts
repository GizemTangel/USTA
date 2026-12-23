export { buildPublishPrompt } from "./prompts/publish.prompts";
export { populateImrad, ImradContext } from "./imrad-populator";
export { matchJournals, Journal } from "./journal-matcher";
export { assembleManuscript, validateImradStructure, auditManuscript } from "./manuscript-assembler";
export { CitationAuditor, CitationIssue, PublishAuditReport } from "./citation-auditor";
export {
  formatReferencesSection,
  generateManuscriptSectionBySection,
  generateManuscriptWithReport,
  ManuscriptGenerationReport,
  validateSectionProvenance,
  hasPastTenseOutcomeClaim,
  hasUnsupportedClaims,
  sanitizeResultsPlaceholders,
  enforceUserSuppliedMethodsRules,
  deduplicateAndCleanPlaceholders,
  buildManuscriptTitle,
  ValidationResult,
  ManuscriptInputs,
} from "./section-generator";
export { convertMarkdownToDocx } from "./docx-exporter";
export { polishManuscript, findMissingTableTemplates, abstractWordCount } from "./manuscript-polish";
export {
  finalizeCitations,
  buildReferenceCandidates,
  buildCitationRules,
  formatReferenceList,
  getVerifiedPapers,
  compressNumbers,
  CitationFinalizeResult,
  ReferenceCandidate,
} from "./citation-manager";
export {
  JOURNAL_TEMPLATES,
  JournalStyle,
  JournalTemplate,
  resolveJournalStyle,
  withJournalStyle,
  applyJournalTemplate,
  scaleWordRanges,
  formatApaReference,
  formatIeeeReference,
  apaInText,
  parseAuthor,
} from "./journal-template";
