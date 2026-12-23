import express from "express";
import cors from "cors";
import tagsRouter from "./routes/tags.js";
import meRouter from "./routes/me.js";
import schedulesRouter from "./routes/schedules.js";
import tasksRouter from "./routes/tasks.js";
import suggestionsRouter from "./routes/suggestions.js";
import clothesRouter from "./routes/clothes.js";

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors({ origin: process.env.FRONTEND_ORIGIN || "http://localhost:3000" }));
app.use("/api/clothes", express.json({ limit: "1mb" }));
app.use(express.json());

app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

app.use("/api/tags", tagsRouter);
app.use("/api/me", meRouter);
app.use("/api/schedules", schedulesRouter);
app.use("/api/tasks", tasksRouter);
app.use("/api/suggestions", suggestionsRouter);
app.use("/api/clothes", clothesRouter);

// エラー時は中身をログに出し、クライアントには共通のメッセージだけ返す
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: "サーバーでエラーが発生しました" });
});

app.listen(PORT, () => {
  console.log(`Backend listening on http://localhost:${PORT}`);
});
