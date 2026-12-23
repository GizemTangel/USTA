import * as fs from "fs";
import * as path from "path";
import { CitationAuditor, PublishAuditReport } from "./citation-auditor";

export function assembleManuscript(artifactContent: string, outputPath: string): void {
  const dir = path.dirname(outputPath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(outputPath, artifactContent, "utf-8");
}

export function validateImradStructure(content: string): boolean {
  const hasIntro = content.includes("## Introduction") || content.includes("## Giriş");
  const hasMethods = content.includes("## Methods") || content.includes("## Yöntem");
  const hasResults =
    content.includes("## Results") ||
    content.includes("## Bulgular") ||
    content.includes("## Beklenen Bulgular ve Analiz Planı");
  const hasDisc =
    content.includes("## Discussion") ||
    content.includes("## Tartışma") ||
    content.includes("## Beklenen Katkı, Olası Sınırlılıklar ve Alternatif Açıklamalar");

  return hasIntro && hasMethods && hasResults && hasDisc;
}

export function auditManuscript(content: string): PublishAuditReport {
  const auditor = new CitationAuditor();
  return auditor.audit(content);
}
