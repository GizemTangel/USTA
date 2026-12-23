/**
 * USTA veri katmanı (SQLite, sql.js).
 *
 * - Kurulum gerektirmez: sql.js saf JavaScript/WebAssembly'dir, Windows'ta derleme istemez.
 * - Veritabanı tek bir dosyadır: output/usta.db (USTA_DB_PATH ile değiştirilebilir).
 * - Mevcut dosya tabanlı akışın (project-memory.json, idea.md, design.json ...) YERİNE değil YANINA çalışır.
 *   Her faz bitince sonuç ayrıca buraya kaydedilir; böylece geçmiş projeler listelenebilir.
 * - Veritabanında oluşan hiçbir hata faz işlemini durdurmaz: kayıt atlanır ve konsola uyarı yazılır.
 */
import * as fs from "fs";
import * as path from "path";
import initSqlJs, { Database, SqlJsStatic } from "sql.js";

export type PhaseName = "DISCOVER" | "DESIGN" | "EXECUTE" | "PUBLISH";

export interface ProjectSummary {
  id: string;
  topic: string | null;
  current_phase: string | null;
  pubmed_query: string | null;
  provider: string | null;
  created_at: string;
  updated_at: string;
  paper_count: number;
  phases: string[];
}

export interface PhaseOutput {
  phase: string;
  provider: string | null;
  content: unknown;
  created_at: string;
}

export interface ProjectDetail extends ProjectSummary {
  outputs: PhaseOutput[];
  papers: Array<{ no: number; pmid: string | null; title: string; authors: string | null; journal: string | null; year: number | null; doi: string | null }>;
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS projects (
  id            TEXT PRIMARY KEY,
  topic         TEXT,
  current_phase TEXT,
  pubmed_query  TEXT,
  provider      TEXT,
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS phase_outputs (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  phase      TEXT NOT NULL,
  provider   TEXT,
  content    TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_outputs_project ON phase_outputs(project_id, phase);
CREATE TABLE IF NOT EXISTS papers (
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  no         INTEGER NOT NULL,
  pmid       TEXT,
  title      TEXT NOT NULL,
  authors    TEXT,
  journal    TEXT,
  year       INTEGER,
  doi        TEXT,
  PRIMARY KEY (project_id, no)
);
`;

export class UstaDatabase {
  private constructor(private readonly db: Database, private readonly filePath: string | null) {
    db.run("PRAGMA foreign_keys = ON;");
    db.run(SCHEMA);
  }

  /** filePath null ise yalnızca bellekte çalışır (testler için) */
  static async open(filePath: string | null, SQL?: SqlJsStatic): Promise<UstaDatabase> {
    const engine = SQL ?? (await initSqlJs());
    const data = filePath && fs.existsSync(filePath) ? fs.readFileSync(filePath) : undefined;
    return new UstaDatabase(new engine.Database(data), filePath);
  }

  /** Değişiklikleri diske yazar (önce geçici dosyaya, sonra yeniden adlandırarak: yarım dosya oluşmaz) */
  private persist(): void {
    if (!this.filePath) return;
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    const tmp = `${this.filePath}.tmp`;
    fs.writeFileSync(tmp, Buffer.from(this.db.export()));
    fs.renameSync(tmp, this.filePath);
  }

  upsertProject(p: { id: string; topic?: string | null; current_phase?: string | null; pubmed_query?: string | null; provider?: string | null }): void {
    const now = new Date().toISOString();
    this.db.run(
      `INSERT INTO projects (id, topic, current_phase, pubmed_query, provider, created_at, updated_at)
       VALUES ($id, $topic, $phase, $query, $provider, $now, $now)
       ON CONFLICT(id) DO UPDATE SET
         topic = COALESCE($topic, topic),
         current_phase = COALESCE($phase, current_phase),
         pubmed_query = COALESCE($query, pubmed_query),
         provider = COALESCE($provider, provider),
         updated_at = $now`,
      {
        $id: p.id,
        $topic: p.topic ?? null,
        $phase: p.current_phase ?? null,
        $query: p.pubmed_query ?? null,
        $provider: p.provider ?? null,
        $now: now,
      }
    );
    this.persist();
  }

  addPhaseOutput(projectId: string, phase: PhaseName, provider: string | null, content: unknown): void {
    this.db.run(
      `INSERT INTO phase_outputs (project_id, phase, provider, content, created_at) VALUES (?, ?, ?, ?, ?)`,
      [projectId, phase, provider, typeof content === "string" ? content : JSON.stringify(content), new Date().toISOString()]
    );
    this.db.run(`UPDATE projects SET current_phase = ?, updated_at = ? WHERE id = ?`, [phase, new Date().toISOString(), projectId]);
    this.persist();
  }

  replacePapers(projectId: string, papers: Array<Record<string, any>>): void {
    this.db.run(`DELETE FROM papers WHERE project_id = ?`, [projectId]);
    papers.forEach((p, i) => {
      this.db.run(
        `INSERT INTO papers (project_id, no, pmid, title, authors, journal, year, doi) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          projectId,
          i + 1,
          p.pmid ?? null,
          String(p.title ?? ""),
          Array.isArray(p.authors) ? p.authors.join(", ") : p.authors ?? p.first_author ?? null,
          p.journal ?? p.journal_abbrev ?? null,
          Number.isFinite(Number(p.year)) ? Number(p.year) : null,
          p.doi ?? null,
        ]
      );
    });
    this.persist();
  }

  listProjects(): ProjectSummary[] {
    const rows = this.all(
      `SELECT p.*,
              (SELECT COUNT(*) FROM papers WHERE project_id = p.id) AS paper_count,
              (SELECT GROUP_CONCAT(DISTINCT phase) FROM phase_outputs WHERE project_id = p.id) AS phase_list
         FROM projects p
        ORDER BY p.updated_at DESC`
    );
    return rows.map((r) => this.toSummary(r));
  }

  getProject(id: string): ProjectDetail | null {
    const row = this.all(
      `SELECT p.*,
              (SELECT COUNT(*) FROM papers WHERE project_id = p.id) AS paper_count,
              (SELECT GROUP_CONCAT(DISTINCT phase) FROM phase_outputs WHERE project_id = p.id) AS phase_list
         FROM projects p WHERE p.id = ?`,
      [id]
    )[0];
    if (!row) return null;
    // Her faz için yalnızca en son çıktı
    const outputs = this.all(
      `SELECT phase, provider, content, created_at FROM phase_outputs o
        WHERE project_id = ? AND id = (SELECT MAX(id) FROM phase_outputs WHERE project_id = o.project_id AND phase = o.phase)
        ORDER BY id`,
      [id]
    ).map((o) => ({ phase: o.phase, provider: o.provider, created_at: o.created_at, content: parseMaybeJson(o.content) }));
    const papers = this.all(`SELECT no, pmid, title, authors, journal, year, doi FROM papers WHERE project_id = ? ORDER BY no`, [id]) as any[];
    return { ...this.toSummary(row), outputs, papers };
  }

  deleteProject(id: string): boolean {
    const exists = this.all(`SELECT id FROM projects WHERE id = ?`, [id]).length > 0;
    if (!exists) return false;
    this.db.run(`DELETE FROM projects WHERE id = ?`, [id]);
    this.persist();
    return true;
  }

  close(): void {
    this.db.close();
  }

  private toSummary(r: any): ProjectSummary {
    const order = ["DISCOVER", "DESIGN", "EXECUTE", "PUBLISH"];
    const phases = String(r.phase_list ?? "")
      .split(",")
      .filter(Boolean)
      .sort((a, b) => order.indexOf(a) - order.indexOf(b));
    return {
      id: r.id,
      topic: r.topic,
      current_phase: r.current_phase,
      pubmed_query: r.pubmed_query,
      provider: r.provider,
      created_at: r.created_at,
      updated_at: r.updated_at,
      paper_count: Number(r.paper_count ?? 0),
      phases,
    };
  }

  private all(sql: string, params: any[] = []): any[] {
    const stmt = this.db.prepare(sql);
    try {
      stmt.bind(params);
      const out: any[] = [];
      while (stmt.step()) out.push(stmt.getAsObject());
      return out;
    } finally {
      stmt.free();
    }
  }
}

function parseMaybeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

// ---- Uygulama genelinde tek bağlantı; hatalar uygulamayı durdurmaz ----

let instance: Promise<UstaDatabase | null> | null = null;

export function getDb(): Promise<UstaDatabase | null> {
  if (!instance) {
    const file = process.env.USTA_DB_PATH || path.normalize("output/usta.db");
    instance = UstaDatabase.open(file).catch((err) => {
      console.warn(`⚠️  Veritabanı açılamadı (${err?.message ?? err}); uygulama veritabanısız devam ediyor.`);
      return null;
    });
  }
  return instance;
}

/** Faz sonucunu kaydeder. Hata olursa yalnızca uyarı yazar; çağıran rota etkilenmez. */
export async function recordPhase(opts: {
  projectId: string | null | undefined;
  phase: PhaseName;
  provider?: string | null;
  content: unknown;
  topic?: string | null;
  pubmedQuery?: string | null;
  papers?: Array<Record<string, any>> | null;
}): Promise<void> {
  if (!opts.projectId) return;
  try {
    const db = await getDb();
    if (!db) return;
    db.upsertProject({ id: opts.projectId, topic: opts.topic, pubmed_query: opts.pubmedQuery, provider: opts.provider ?? null, current_phase: opts.phase });
    if (opts.papers) db.replacePapers(opts.projectId, opts.papers);
    db.addPhaseOutput(opts.projectId, opts.phase, opts.provider ?? null, opts.content);
  } catch (err: any) {
    console.warn(`⚠️  Veritabanı kaydı atlandı (${opts.phase}): ${err?.message ?? err}`);
  }
}
