import express from "express";
import cors from "cors";
import { discoverRouter } from "./routes/discover";
import { designRouter } from "./routes/design";
import { executeRouter } from "./routes/execute";
import { publishRouter } from "./routes/publish";

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());
app.use("/api/discover", discoverRouter);
app.use("/api/design", designRouter);
app.use("/api/execute", executeRouter);
app.use("/api/publish", publishRouter);
app.get("/api/health", (_req, res) => res.json({ status: "ok", version: "0.1.0" }));

app.listen(PORT, () => console.log(`nokta API — http://localhost:${PORT}`));