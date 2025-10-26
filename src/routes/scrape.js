// src/routes/scrape.js
import express from "express";
import { isValidHttpUrl } from "../utils/validators.js";
import scrapePage from "../services/puppeteerService.js";

const router = express.Router();

router.all("/", async (req, res) => {
  const url = req.method === "GET" ? req.query.url : req.body.url;

  if (!url || !isValidHttpUrl(url)) {
    return res.status(400).json({
      success: false,
      error: "A valid URL is required. Use GET ?url=... or POST { url: '...' }",
    });
  }

  try {
    const result = await scrapePage(url);

    if (
      !result ||
      (!result.title && (!result.images || result.images.length === 0))
    ) {
      return res.status(422).json({
        success: false,
        error: "Could not extract meaningful data from the page.",
      });
    }

    return res.json({
      success: true,
      url,
      scrapedAt: new Date().toISOString(),
      ...result,
    });
  } catch (err) {
    console.error("Scrape error:", err);
    return res.status(500).json({
      success: false,
      error: "Failed to scrape the page",
      details: err.message,
    });
  }
});

export default router;
