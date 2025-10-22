import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

// __dirname を ESM で作る
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// 静的ファイルの絶対パス
const staticDir = path.join(__dirname, "public");
app.use(express.static(staticDir));

// ルートで index.html を返す（保険）
app.get("/", (_req, res) => {
  res.sendFile(path.join(staticDir, "index.html"));
});

// エフェメラルトークン発行
app.get("/session", async (req, res) => {
  try {
    const r = await fetch("https://api.openai.com/v1/realtime/sessions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model:
          process.env.REALTIME_MODEL || "gpt-4o-realtime-preview-2024-12-17",
        voice: process.env.REALTIME_VOICE || "verse",
      }),
    });
    if (!r.ok) {
      const text = await r.text();
      return res
        .status(500)
        .json({ error: "Failed to create session", detail: text });
    }
    const data = await r.json();
    res.json(data);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "server_error" });
  }
});

const PORT = process.env.PORT || 8787;
app.listen(PORT, () => {
  console.log(`Server running: http://localhost:${PORT}`);
  console.log(`Serving static from: ${staticDir}`);
});
