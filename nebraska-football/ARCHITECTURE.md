# Nebraska Football Content Generator - Architecture

## Overview

This application uses a **background job + caching architecture** to efficiently scrape and summarize Nebraska football content from multiple sources.

## Architecture

```
┌─────────────────────────────────────────────────────┐
│                                                     │
│  1. BACKGROUND CRON JOB (runs every hour)          │
│     /api/cron/scrape                                │
│                                                     │
│     • Scrapes SI Nebraska (~3s)                     │
│     • Scrapes Husker Extra (~30-60s)                │
│     • Deduplicates & sorts content                  │
│     • Stores in cache (.cache/nebraska-content.json)│
│                                                     │
└──────────────────┬──────────────────────────────────┘
                   │
                   │ Writes to cache
                   ▼
         ┌──────────────────────┐
         │                      │
         │   2. CACHE LAYER     │
         │   .cache/            │
         │                      │
         │   • Stores 48 articles│
         │   • Timestamp tracked │
         │   • File-based (fast)│
         │                      │
         └──────┬───────────────┘
                │
                │ Reads from cache
                ▼
    ┌────────────────────────────┐
    │                            │
    │  3. FAST API ENDPOINT      │
    │     /api/nebraska          │
    │                            │
    │  • Reads from cache        │
    │  • Generates newsletter    │
    │  • Returns instantly       │
    │  • ~40s response time      │
    │    (mostly AI summarization)│
    │                            │
    └────────────────────────────┘
```

## Components

### 1. Background Scrapers

#### SI Nebraska Scraper
- **File:** `src/lib/si-scraper.ts`
- **Method:** HTTP requests + Cheerio parsing
- **Speed:** ~3 seconds
- **Output:** ~25 articles

#### Husker Extra Scraper  
- **File:** `src/lib/husker-extra-playwright-scraper.ts`
- **Method:** Playwright browser automation
- **Speed:** ~30-60 seconds
- **Authentication:** Automated login with credentials
- **Popup Handling:** Auto-dismisses topic selection
- **Output:** ~23 articles

### 2. Cache Layer
- **File:** `src/lib/cache.ts`
- **Storage:** Filesystem (`.cache/nebraska-content.json`)
- **Format:** JSON
- **Data:**
  - All scraped articles
  - Metadata (last updated timestamp)
  - Source status for each scraper

### 3. API Endpoints

#### `/api/cron/scrape` (Background Job)
- **Runs:** Every hour via Vercel Cron
- **Duration:** ~30-60 seconds
- **Function:** 
  - Scrapes both sources
  - Updates cache
  - Returns stats

#### `/api/nebraska` (Main Endpoint)
- **Reads:** From cache only
- **Duration:** ~40 seconds (AI summarization)
- **Returns:**
  - Newsletter content
  - Article list
  - Cache metadata

## Setup

### Environment Variables

```bash
# Required for Husker Extra scraping
HUSKER_EXTRA_USERNAME=your-email@example.com
HUSKER_EXTRA_PASSWORD=your-password

# Required for AI summarization
ANTHROPIC_API_KEY=sk-ant-...

# Optional: Secure cron endpoint
CRON_SECRET=your-random-secret
```

### Cron Schedule

Configured in `vercel.json`:
```json
{
  "crons": [
    {
      "path": "/api/cron/scrape",
      "schedule": "0 * * * *"  // Every hour
    }
  ]
}
```

**Cron Format:** `minute hour day month dayOfWeek`
- `0 * * * *` = Every hour at minute 0
- `0 */2 * * *` = Every 2 hours
- `0 6,18 * * *` = At 6 AM and 6 PM
- `0 9 * * 1` = Every Monday at 9 AM

## Usage

### Manual Scraping (Development)

```bash
# Trigger scraping job manually
curl http://localhost:3000/api/cron/scrape

# Or with authentication
curl -H "Authorization: Bearer YOUR_CRON_SECRET" \
  https://your-app.vercel.app/api/cron/scrape
```

### Get Newsletter

```bash
# Get newsletter from cached content
curl http://localhost:3000/api/nebraska

# Response includes cache metadata
{
  "success": true,
  "contentCount": 48,
  "newsletter": "...",
  "cache": {
    "lastUpdated": "2025-10-12T16:29:01.278Z",
    "ageMinutes": 5,
    "isFresh": true
  }
}
```

## Deployment

### Vercel Configuration

1. **Push to Git:**
```bash
git add .
git commit -m "Add background job architecture"
git push
```

2. **Deploy to Vercel:**
```bash
vercel --prod
```

3. **Verify Cron Job:**
- Go to Vercel Dashboard → Your Project → Settings → Cron Jobs
- Should see `/api/cron/scrape` scheduled to run every hour

### First Time Setup

After deployment, manually trigger the first scrape:
```bash
curl https://your-app.vercel.app/api/cron/scrape
```

After that, the cron job will run automatically every hour.

## Performance

### Before (On-Demand Scraping)
- **Response Time:** 30-60 seconds
- **Problem:** Timeout issues on Hobby plan
- **Reliability:** Fails if scrapers timeout

### After (Background Jobs + Cache)
- **Scraping:** Runs in background (no user impact)
- **API Response:** ~40 seconds (mostly AI summarization)
- **Cache Reads:** Instant (<100ms if not summarizing)
- **Reliability:** Cache always available

## Monitoring

### Check Cache Status

```bash
# View cache file directly
cat .cache/nebraska-content.json | jq '.lastUpdated, .sources'

# Check via API
curl http://localhost:3000/api/nebraska | jq '.cache'
```

### Logs

Check Vercel Function logs:
- Background job: `/api/cron/scrape` logs
- Main API: `/api/nebraska` logs

## Troubleshooting

### Cache is empty
**Solution:** Manually trigger scraping:
```bash
curl https://your-app.vercel.app/api/cron/scrape
```

### Cron not running
**Check:**
1. `vercel.json` is committed to git
2. Vercel Dashboard shows cron job
3. Check function logs for errors

### Playwright fails in production
**Note:** Playwright may not work on Vercel serverless functions due to size/memory limits. Consider:
- Using Vercel Edge Functions (different runtime)
- Moving Playwright scraper to a separate service (Railway, Render)
- Keeping only SI scraper in production

## Future Enhancements

### 1. Cache Summarization
Cache the generated newsletter too, so API responses are instant:
```typescript
// In /api/cron/scrape
const newsletter = await summarizer.generateWeeklyDigest(content)
cachedData.newsletter = newsletter
```

### 2. Multiple Cache Strategies
- Cache by date range
- Cache individual article summaries
- Incremental updates

### 3. Database Integration
Replace file cache with:
- Vercel KV (Redis)
- PostgreSQL
- MongoDB

### 4. Webhooks
Notify users when new content is cached:
- Discord/Slack notifications
- Email alerts
- RSS feed

## File Structure

```
nebraska-football/
├── app/
│   └── api/
│       ├── cron/
│       │   └── scrape/
│       │       └── route.ts      # Background scraping job
│       └── nebraska/
│           └── route.ts          # Main API (reads cache)
├── src/
│   └── lib/
│       ├── cache.ts              # Cache layer
│       ├── si-scraper.ts         # SI Nebraska scraper
│       ├── husker-extra-playwright-scraper.ts  # Husker Extra scraper
│       ├── fetcher.ts            # Legacy (not used)
│       └── summarizer.ts         # AI summarization
├── .cache/                       # Cache directory (gitignored)
│   └── nebraska-content.json     # Cached content
├── vercel.json                   # Cron configuration
└── ARCHITECTURE.md               # This file
```

## License

MIT

