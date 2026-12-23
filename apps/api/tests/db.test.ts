import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { UstaDatabase } from "../src/db";

describe("UstaDatabase (SQLite)", () => {
  it("proje, faz çıktısı ve kaynakları kaydeder ve geri okur", async () => {
    const db = await UstaDatabase.open(null);
    db.upsertProject({ id: "p1", topic: "Gece vardiyası ve tükenmişlik", pubmed_query: "q", provider: "claude", current_phase: "DISCOVER" });
    db.replacePapers("p1", [
      { pmid: "111", title: "Makale A", authors: ["Ali V", "Ayşe K"], journal: "J A", year: "2021" },
      { pmid: "222", title: "Makale B", year: "bilinmiyor" },
    ]);
    db.addPhaseOutput("p1", "DISCOVER", "claude", { content: "PICO hazır" });
    db.addPhaseOutput("p1", "DESIGN", "claude", { content: "Tasarım v1" });
    db.addPhaseOutput("p1", "DESIGN", "claude", { content: "Tasarım v2" });

    const list = db.listProjects();
    expect(list).toHaveLength(1);
    expect(list[0].paper_count).toBe(2);
    expect(list[0].phases).toEqual(["DISCOVER", "DESIGN"]);
    expect(list[0].current_phase).toBe("DESIGN");

    const detail = db.getProject("p1")!;
    const design = detail.outputs.find((o) => o.phase === "DESIGN")!;
    expect((design.content as any).content).toBe("Tasarım v2"); // her fazın en son çıktısı
    expect(detail.papers[0].authors).toBe("Ali V, Ayşe K");
    expect(detail.papers[1].year).toBeNull();
    expect(detail.topic).toBe("Gece vardiyası ve tükenmişlik");
  });

  it("güncellemede boş alanlar eski değeri silmez", async () => {
    const db = await UstaDatabase.open(null);
    db.upsertProject({ id: "p2", topic: "Konu", pubmed_query: "sorgu" });
    db.upsertProject({ id: "p2", current_phase: "EXECUTE" });
    const p = db.getProject("p2")!;
    expect(p.topic).toBe("Konu");
    expect(p.pubmed_query).toBe("sorgu");
  });

  it("silme işlemi faz çıktılarını ve kaynakları da siler", async () => {
    const db = await UstaDatabase.open(null);
    db.upsertProject({ id: "p3", topic: "x" });
    db.replacePapers("p3", [{ title: "t" }]);
    db.addPhaseOutput("p3", "DISCOVER", null, "metin");
    expect(db.deleteProject("p3")).toBe(true);
    expect(db.getProject("p3")).toBeNull();
    expect(db.deleteProject("p3")).toBe(false);
  });

  it("dosyaya yazar ve yeniden açınca verileri korur", async () => {
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "usta-db-")), "alt", "usta.db");
    const db = await UstaDatabase.open(file);
    db.upsertProject({ id: "p4", topic: "Kalıcı" });
    db.addPhaseOutput("p4", "DISCOVER", "mock", { content: "ok" });
    const again = await UstaDatabase.open(file);
    expect(again.listProjects().map((p) => p.id)).toEqual(["p4"]);
  });
});
