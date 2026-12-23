import { Router } from "express";
import { getDb } from "../db";

/** Kayıtlı projeler (SQLite). Veritabanı açılamazsa boş liste döner; uygulama etkilenmez. */
export const projectsRouter = Router();

projectsRouter.get("/", async (_req, res) => {
  try {
    const db = await getDb();
    res.json({ projects: db ? db.listProjects() : [], database: !!db });
  } catch (err: any) {
    console.warn("Projeler listelenemedi:", err?.message ?? err);
    res.json({ projects: [], database: false });
  }
});

projectsRouter.get("/:id", async (req, res) => {
  try {
    const db = await getDb();
    const project = db?.getProject(req.params.id) ?? null;
    if (!project) {
      res.status(404).json({ error: "Proje bulunamadı" });
      return;
    }
    res.json(project);
  } catch (err: any) {
    res.status(500).json({ error: err?.message ?? String(err) });
  }
});

projectsRouter.delete("/:id", async (req, res) => {
  try {
    const db = await getDb();
    const ok = db?.deleteProject(req.params.id) ?? false;
    if (!ok) {
      res.status(404).json({ error: "Proje bulunamadı" });
      return;
    }
    res.json({ deleted: true });
  } catch (err: any) {
    res.status(500).json({ error: err?.message ?? String(err) });
  }
});
