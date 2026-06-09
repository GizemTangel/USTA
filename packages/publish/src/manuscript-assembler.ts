import * as fs from "fs";
import * as path from "path";
import { CitationAuditor, PublishAuditReport } from "./citation-auditor";

export function assembleManuscript(artifactContent: string, outputPath: string): void {
  const dir = path.dirname(outputPath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(outputPath, artifactContent, "utf-8");
}

export function validateImradStructure(content: string): boolean {
  return (
    content.includes("## Introduction") &&
    content.includes("## Methods") &&
    content.includes("## Results") &&
    content.includes("## Discussion")
  );
}

export function auditManuscript(content: string): PublishAuditReport {
  const auditor = new CitationAuditor();
  return auditor.audit(content);
}