import puppeteer from "puppeteer";

const DEFAULT_TIMEOUT = Number(process.env.REQUEST_TIMEOUT_MS) || 30000;

function absoluteUrl(src, base) {
  try {
    return new URL(src, base).href;
  } catch {
    return src;
  }
}

function filterImageUrl(url) {
  if (!url) return false;
  if (url.startsWith("data:")) return false;
  const ignorePatterns = [
    "icon",
    "favicon",
    "logo",
    "spinner",
    "loader",
    "thumb",
  ];
  const lower = url.toLowerCase();
  if (ignorePatterns.some((p) => lower.includes(p))) return false;
  return true;
}

export default async function scrapePage(targetUrl) {
  if (!targetUrl) throw new Error("targetUrl required");

  const browser = await puppeteer.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });
  const page = await browser.newPage();

  try {
    await page.setViewport({ width: 1280, height: 800 });
    await page.goto(targetUrl, {
      waitUntil: "networkidle2",
      timeout: DEFAULT_TIMEOUT,
    });
    await page.waitForSelector("body", { timeout: 5000 }).catch(() => {});

    const result = await page.evaluate(() => {
      const q = (s) => document.querySelector(s);
      const qa = (s) => Array.from(document.querySelectorAll(s));
      const meta = (name) => {
        const el =
          document.querySelector(`meta[name="${name}"]`) ||
          document.querySelector(`meta[property="${name}"]`);
        return el ? el.content : null;
      };

      const title =
        q("h1")?.innerText?.trim() || meta("og:title") || document.title || "";
      const description =
        meta("og:description") ||
        meta("description") ||
        q("article p")?.innerText ||
        "";
      const canonical =
        document.querySelector('link[rel="canonical"]')?.href || location.href;

      const price =
        q('[data-testid="listing-details__summary-title"]')?.innerText ||
        q('[data-testid="listing-details__summary-price"]')?.innerText ||
        q(".property-info__price")?.innerText ||
        "";
      const address =
        q('[data-testid="listing-details__address"]')?.innerText ||
        q(".property-info-address")?.innerText ||
        "";

      let bedrooms = "";
      let bathrooms = "";
      let carspaces = "";

      const featureItems = qa(
        '[data-testid="listing-summary__features"] li, [data-testid="property-features"] li'
      );
      if (featureItems.length) {
        featureItems.forEach((li) => {
          const text = li.innerText.toLowerCase();
          if (text.includes("bed")) bedrooms = li.innerText;
          if (text.includes("bath")) bathrooms = li.innerText;
          if (text.includes("car")) carspaces = li.innerText;
        });
      } else {
        bedrooms = meta("og:bedrooms") || "";
        bathrooms = meta("og:bathrooms") || "";
        carspaces = meta("og:parkingSpaces") || "";
      }

      const images = [];
      const ogImage = meta("og:image");
      if (ogImage) images.push(ogImage);

      const twitterImage = meta("twitter:image");
      if (twitterImage) images.push(twitterImage);

      const articleImgs = qa(
        "article img, .hero img, .gallery img, .listing img, img"
      );
      for (const img of articleImgs) {
        const src =
          img.currentSrc ||
          img.src ||
          img.getAttribute("data-src") ||
          img.getAttribute("data-lazy-src");
        if (src) images.push(src);
      }

      let jsonld = null;
      try {
        const ld = qa('script[type="application/ld+json"]');
        if (ld && ld.length) {
          const parsed = ld
            .map((s) => {
              try {
                return JSON.parse(s.innerText);
              } catch (e) {
                return null;
              }
            })
            .filter(Boolean);
          jsonld = parsed;
        }
      } catch (e) {}

      return {
        title,
        description,
        canonical,
        price,
        address,
        bedrooms,
        bathrooms,
        carspaces,
        images,
        jsonld,
      };
    });

    const normalizedImages = Array.from(
      new Set(
        (result.images || [])
          .map((src) => absoluteUrl(src, page.url()))
          .filter((u) => filterImageUrl(u))
      )
    );

    const data = {
      url: targetUrl,
      fetchedUrl: page.url(),
      title: result.title,
      description: result.description,
      canonical: result.canonical,
      price: result.price,
      address: result.address,
      bedrooms: result.bedrooms,
      bathrooms: result.bathrooms,
      carspaces: result.carspaces,
      images: normalizedImages,
      scrapedAt: new Date().toISOString(),
    };

    await browser.close();
    return data;
  } catch (err) {
    await browser.close();
    throw err;
  }
}
