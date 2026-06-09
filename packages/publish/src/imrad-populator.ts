export interface ImradContext {
  sampleSize?: number;
  studyDesign?: string;
  primaryFinding?: string;
  recommendedTest?: string;
}

export function populateImrad(template: string, context: ImradContext): string {
  return template
    .replace("{{sample_size}}", String(context.sampleSize ?? "belirtilmemiş"))
    .replace("{{study_design}}", context.studyDesign ?? "belirtilmemiş")
    .replace("{{primary_finding}}", context.primaryFinding ?? "belirtilmemiş")
    .replace("{{recommended_test}}", context.recommendedTest ?? "belirtilmemiş");
}