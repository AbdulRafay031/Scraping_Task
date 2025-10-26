import express from "express";
import cors from "cors";
import scrapeRouter from "./src/routes/scrape.js";

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

app.use("/api/scrape", scrapeRouter);

app.get("/", (req, res) => {
  res.send(`<h3>✅ Scraper API is running</h3>
    <p>Use GET /api/scrape?url=https://example.com OR POST /api/scrape with { url: "https://..." }</p>`);
});

app.get("/favicon.ico", (req, res) => res.status(204).end());
app.use((req, res) =>
  res.status(404).json({ error: "Route not found. Use /api/scrape" })
);

app.listen(PORT, () =>
  console.log(`🚀 Server running on http://localhost:${PORT}`)
);
