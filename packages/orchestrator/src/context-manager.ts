import * as fs from "fs";
import * as path from "path";
import { z } from "zod";

export const ProjectMemorySchema = z.object({
  project_id: z.string(),
  current_phase: z.enum(["DISCOVER", "DESIGN", "EXECUTE", "PUBLISH"]),

  decisions: z
    .object({
      sample_size: z.number().optional(),
      selected_scales: z.array(z.string()).optional(),
      statistical_test: z.string().optional(),
    })
    .default({}),

  artifacts: z
    .object({
      idea_md: z.string().nullable().default(null),
      design_json: z.string().nullable().default(null),
      analysis_report: z.string().nullable().default(null),
      manuscript_md: z.string().nullable().default(null),
    })
    .default({}),

  gap_score: z.number().optional().nullable().default(null),
  evidence_table: z.array(z.any()).optional().nullable().default(null),
  manuscript_outline: z.array(z.any()).optional().nullable().default(null),
  audit_report: z.any().optional().nullable().default(null),
});

export type ProjectMemory = z.infer<typeof ProjectMemorySchema>;

export class ContextManager {
  private readonly filePath: string;

  constructor(filePath: string) {
    this.filePath = filePath;
  }

  read(): ProjectMemory | null {
    if (!fs.existsSync(this.filePath)) return null;

    const raw = fs.readFileSync(this.filePath, "utf-8");
    return ProjectMemorySchema.parse(JSON.parse(raw));
  }

  write(memory: z.input<typeof ProjectMemorySchema>): void {
    const parsed = ProjectMemorySchema.parse(memory);

    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

    fs.writeFileSync(this.filePath, JSON.stringify(parsed, null, 2), "utf-8");
  }

  update(patch: Partial<ProjectMemory>): void {
    const current = this.read();
    if (!current) throw new Error("project-memory.json bulunamadı.");

    this.write({
      ...current,
      ...patch,
      decisions: {
        ...current.decisions,
        ...patch.decisions,
      },
      artifacts: {
        ...current.artifacts,
        ...patch.artifacts,
      },
    });
  }

  ensure(projectId = "proj_local"): ProjectMemory {
    const current = this.read();
    if (current) return current;

    const initial: ProjectMemory = {
      project_id: projectId,
      current_phase: "DISCOVER",
      decisions: {},
      artifacts: {
        idea_md: null,
        design_json: null,
        analysis_report: null,
        manuscript_md: null,
      },
      gap_score: null,
      evidence_table: null,
      manuscript_outline: null,
      audit_report: null,
    };

    this.write(initial);
    return initial;
  }
}