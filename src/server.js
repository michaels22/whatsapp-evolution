import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import multer from "multer";
import {
  createInstance,
  getQr,
  getStatus,
  sendText,
  sendMedia,
  deleteInstance,
} from "./baileys.js";
import { listSessionsSummary } from "./sessions.js";

const app = express();
const upload = multer();

const PORT = process.env.PORT || 3000;
const API_KEY = process.env.API_KEY || null;

// Middlewares básicos
app.use(helmet());
app.use(cors({ origin: "*" }));
app.use(express.json({ limit: "5mb" }));
app.use(rateLimit({ windowMs: 60_000, max: 120 }));

// Autenticação simples via header (opcional)
app.use((req, res, next) => {
  if (!API_KEY) return next();
  if (req.headers["x-api-key"] !== API_KEY) {
    return res.status(401).json({ error: "unauthorized" });
  }
  next();
});

// Healthcheck
app.get("/health", (_req, res) => res.json({ ok: true, ts: new Date().toISOString() }));

// === Sessions ===
app.get("/instances", (_req, res) => {
  res.json({ success: true, instances: listSessionsSummary() });
});

app.post("/instances", async (req, res) => {
  try {
    const { instanceId } = req.body || {};
    const id = await createInstance(instanceId);
    res.json({ success: true, sessionId: id });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

app.get("/instances/:id/qr", (req, res) => {
  const qr = getQr(req.params.id);
  if (!qr) return res.status(404).json({ error: "QR não disponível (já conectado ou inexistente)" });
  res.json({ success: true, qr });
});

app.get("/instances/:id/status", (req, res) => {
  const status = getStatus(req.params.id);
  if (!status) return res.status(404).json({ error: "instância não encontrada" });
  res.json({ success: true, session: status });
});

app.delete("/instances/:id", async (req, res) => {
  try {
    const out = await deleteInstance(req.params.id);
    res.json({ success: true, ...out });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

// === Messages ===
app.post("/messages", async (req, res) => {
  try {
    const { sessionId, to, message } = req.body;
    if (!sessionId || !to || !message) {
      return res.status(400).json({ error: "sessionId, to, message são obrigatórios" });
    }
    const out = await sendText(sessionId, to, message);
    res.json({ success: true, ...out });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

app.post("/messages/bulk", async (req, res) => {
  const { sessionId, items } = req.body || {};
  if (!sessionId || !Array.isArray(items)) {
    return res.status(400).json({ error: "sessionId e items[] são obrigatórios" });
  }
  let sent = 0,
    failed = 0;
  const results = [];
  for (const it of items) {
    try {
      await sendText(sessionId, it.to, it.message);
      results.push({ to: it.to, success: true });
      sent++;
      // pequeno atraso para reduzir risco de bloqueio
      await new Promise((r) => setTimeout(r, 800));
    } catch (e) {
      results.push({ to: it.to, success: false, error: e.message });
      failed++;
    }
  }
  res.json({ success: true, total: items.length, sent, failed, results });
});

app.post("/messages/media", upload.single("file"), async (req, res) => {
  try {
    const { sessionId, to, caption } = req.body;
    const file = req.file;
    if (!sessionId || !to || !file) {
      return res.status(400).json({ error: "sessionId, to e file são obrigatórios" });
    }
    const out = await sendMedia(
      sessionId,
      to,
      file.buffer,
      file.mimetype,
      file.originalname,
      caption
    );
    res.json({ success: true, ...out });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

app.listen(PORT, () => {
  console.log(`🚀 WhatsApp Evolution API rodando em http://localhost:${PORT}`);
});

// Encerramento gracioso
process.on("SIGINT", () => {
  console.log("\n👋 Encerrando...");
  process.exit(0);
});
