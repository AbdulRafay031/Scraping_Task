import puppeteer from "puppeteer";

const REQUEST_TIMEOUT = Number(process.env.REQUEST_TIMEOUT_MS) || 80000;

function toAbsoluteUrl(src, base) {
  try {
    return new URL(src, base).href;
  } catch {
    return src;
  }
}

function isUsefulImage(url) {
  if (!url || url.startsWith("data:")) return false;
  const ignore = ["icon", "favicon", "logo", "spinner", "loader", "thumb"];
  return !ignore.some((word) => url.toLowerCase().includes(word));
}

export async function scrapeWebsiteData(targetUrl) {
  if (!targetUrl) {
    return {
      status: 400,
      body: { success: false, message: "targetUrl is required" },
    };
  }

  const browser = await puppeteer.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });

  const page = await browser.newPage();

  try {
    await page.setViewport({ width: 1280, height: 800 });
    await page.goto(targetUrl, {
      waitUntil: "networkidle2",
      timeout: REQUEST_TIMEOUT,
    });

    await page.waitForSelector("body", { timeout: 5000 }).catch(() => {});

    const scraped = await page.evaluate(() => {
      const select = (s) => document.querySelector(s);
      const selectAll = (s) => Array.from(document.querySelectorAll(s));

      const meta = (name) => {
        const el =
          document.querySelector(meta[(name = "${name}")]) ||
          document.querySelector(meta[(property = "${name}")]);
        return el ? el.content : null;
      };

      const title =
        select("h1")?.innerText?.trim() ||
        meta("og:title") ||
        document.title ||
        "";

      const description =
        meta("og:description") ||
        meta("description") ||
        select("article p")?.innerText ||
        "";

      const canonical =
        document.querySelector('link[rel="canonical"]')?.href || location.href;

      const imageList = [];
      const ogImage = meta("og:image");
      if (ogImage) imageList.push(ogImage);

      const twitterImage = meta("twitter:image");
      if (twitterImage) imageList.push(twitterImage);

      const imgTags = selectAll(
        "article img, .hero img, .gallery img, .listing img, img"
      );
      imgTags.forEach((img) => {
        const src =
          img.currentSrc ||
          img.src ||
          img.getAttribute("data-src") ||
          img.getAttribute("data-lazy-src");
        if (src) imageList.push(src);
      });

      let jsonData = null;
      try {
        const jsonScripts = selectAll('script[type="application/ld+json"]');
        if (jsonScripts.length) {
          jsonData = jsonScripts
            .map((s) => {
              try {
                return JSON.parse(s.innerText);
              } catch {
                return null;
              }
            })
            .filter(Boolean);
        }
      } catch {}

      return { title, description, canonical, images: imageList, jsonData };
    });

    const cleanImages = [
      ...new Set(
        (scraped.images || [])
          .map((src) => toAbsoluteUrl(src, page.url()))
          .filter((url) => isUsefulImage(url))
      ),
    ];

    const result = {
      url: targetUrl,
      fetchedUrl: page.url(),
      title: scraped.title,
      description: scraped.description,
      canonical: scraped.canonical,
      images: cleanImages,
      scrapedAt: new Date().toISOString(),
    };

    return {
      status: 200,
      body: { success: true, data: result },
    };
  } catch (error) {
    console.error("Scraper error:", error.message);

    return {
      status: 500,
      body: {
        success: false,
        message: "Failed to scrape the page",
        error: error.message,
      },
    };
  } finally {
    try {
      await browser.close();
    } catch (closeErr) {
      console.warn("Browser close error:", closeErr.message);
    }
  }
}
