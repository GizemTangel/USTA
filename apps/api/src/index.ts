import express from "express";
import cors from "cors";
import { discoverRouter } from "./routes/discover";
import { designRouter } from "./routes/design";
import { executeRouter } from "./routes/execute";
import { publishRouter } from "./routes/publish";
import { reviewRouter } from "./routes/review";
import { projectsRouter } from "./routes/projects";

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());
app.use("/api/discover", discoverRouter);
app.use("/api/design", designRouter);
app.use("/api/execute", executeRouter);
app.use("/api/publish", publishRouter);
app.use("/api/review", reviewRouter);
app.use("/api/projects", projectsRouter);
app.get("/", (_req, res) => {
  res
    .type("html")
    .send(
      `<html><body style="font-family:sans-serif;max-width:560px;margin:60px auto;line-height:1.6">` +
        `<h2>USTA API çalışıyor ✅</h2>` +
        `<p>Bu adres yalnızca backend servisidir. Arayüzü açmak için: ` +
        `<a href="http://localhost:5173">http://localhost:5173</a></p>` +
        `<p>Sağlık kontrolü: <a href="/api/health">/api/health</a></p></body></html>`
    );
});
app.get("/api/health", (_req, res) => res.json({ status: "ok", version: "1.7.0" }));

app.listen(PORT, () => console.log(`USTA API — http://localhost:${PORT}`));
