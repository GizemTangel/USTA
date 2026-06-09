import * as fs from "fs";
import * as path from "path";

export function assembleAnalysisReport(artifact: object, outputPath: string): void {
  const dir = path.dirname(outputPath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(outputPath, JSON.stringify(artifact, null, 2), "utf-8");
}