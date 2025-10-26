# Property Scraper API (Node + Express + Puppeteer)

## Run locally
1. copy .env (edit if needed)
2. npm install
3. npm start
4. POST to http://localhost:5000/api/scrape with JSON body:
   { "url": "https://example.com/some-property-page" }

## Example curl:
curl -X POST http://localhost:5000/api/scrape \
  -H "Content-Type: application/json" \
  -d '{"url":"https://www.realestate.com.au/news/twin-tamarama-apartments-hit-the-market-in-100m-redevelopment/"}'
