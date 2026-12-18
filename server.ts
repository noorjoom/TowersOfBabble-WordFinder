import express from "express";
import { load, search } from "./engine.ts";
const app = express();
let db: ReturnType<typeof load> | undefined,
  error = "";
function reload() {
  try {
    db = load(
      process.env.BABBLE_ASSETS ||
        "Towers of Babble/TowersOfBabble_Data/StreamingAssets",
    );
    error = "";
  } catch (e) {
    error = String(e);
  }
  return { count: db?.rows.length, error };
}
console.log(reload());
app.use((req, res, next) => {
  if (req.hostname !== "127.0.0.1") return res.sendStatus(403);
  next();
});
app.use(express.static("dist"), express.json({ limit: "16kb" }));
app.get("/api/status", (_, res) => res.json({ count: db?.rows.length, error }));
app.post("/api/reload", (req, res) =>
  req.is("json") ? res.json(reload()) : res.sendStatus(415),
);
app.get("/api/filters", (_, res) => res.json(db?.options ?? {}));
app.get("/api/words/:word", (req, res) => {
  const w = req.params.word.toLowerCase(),
    row = db?.index.get(w);
  if (!row) return res.sendStatus(404);
  res.json({ ...row.u, flags: row.tags.flag, definition: db?.defs.get(w) });
});
for (const meta of [false, true])
  app.post(meta ? "/api/meta-search" : "/api/search", (req, res) => {
    if (!db) return res.status(503).json({ error });
    try {
      res.json(search(db, req.body, meta));
    } catch (e) {
      res.status(400).json({ error: String(e) });
    }
  });
app.listen(4173, "127.0.0.1", () => console.log("http://127.0.0.1:4173"));
