import express from "express";
import { scrapeWebsiteData } from "../services/puppeteerService.js";
import { isValidHttpUrl } from "../utils/validators.js";

const router = express.Router();

router.get("/", async (req, res) => {
  const targetUrl = req.query.url;

  if (!targetUrl || !isValidHttpUrl(targetUrl)) {
    return res.status(400).json({
      success: false,
      message: "A valid URL is required. Example: /?url=https://example.com",
    });
  }

  const response = await scrapeWebsiteData(targetUrl);
  return res.status(response.status).json(response.body);
});

export default router;
