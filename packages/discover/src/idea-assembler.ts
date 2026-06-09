import * as fs from "fs";
import * as path from "path";

export function assembleIdeaMd(artifactContent: string, outputPath: string): void {
  const dir = path.dirname(outputPath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(outputPath, artifactContent, "utf-8");
}