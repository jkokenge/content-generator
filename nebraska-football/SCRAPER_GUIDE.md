# SI Nebraska Scraper Implementation Guide

## Overview
This implementation adds web scraping capability to your Nebraska football content aggregator for Sports Illustrated's Nebraska page, which lacks a viable RSS feed.

## Key Files Modified/Created

### 1. `src/lib/si-scraper.ts` (NEW)
- **Purpose**: Dedicated scraper for SI Nebraska football content
- **Key Features**:
  - Robust HTML parsing with multiple selector fallbacks
  - Date filtering for past week content
  - Retry logic with exponential backoff
  - Timeout protection (10 seconds)
  - Respectful rate limiting

### 2. `src/lib/fetcher.ts` (UPDATED)
- **Changes**: Integrated scraper alongside existing RSS feeds
- **Why**: Maintains existing architecture while adding scraping capability
- **New Features**: 
  - Added `type` field to `FetchedSite` interface
  - Scraper error handling and status tracking
  - Continues working even if scraper fails

### 3. `src/lib/nebraska-sources.ts` (UPDATED)
- **Changes**: Added `scrapedSources` section, commented out SI RSS entry
- **Why**: Clean separation between RSS and scraped sources
- **Structure**: Maintains same priority and filtering system

### 4. `test-scraper.ts` (NEW)
- **Purpose**: Standalone test script to verify scraper functionality
- **Usage**: `npx tsx test-scraper.ts`

## Technical Decisions Explained

### Why Cheerio over Puppeteer?
- **Performance**: Cheerio is ~10x faster for static HTML
- **Resource usage**: Much lighter weight, no browser overhead
- **Simplicity**: Direct HTML parsing without browser emulation
- **Cost**: No additional infrastructure needed

### Why Integrated Architecture?
- **Resilience**: If scraper fails, RSS feeds still work
- **Consistency**: Uses same `ContentItem` interface and filtering
- **Maintainability**: Single codebase for all content sources
- **Scalability**: Easy to add more scraped sources later

### Key Optimizations Implemented

1. **Retry Logic**: Exponential backoff (1s, 2s, 4s max 5s)
2. **Timeout Protection**: 10-second limit prevents hanging
3. **Rate Limiting**: 1-second delay between requests
4. **Error Isolation**: Scraper failures don't break RSS processing
5. **Multiple Selectors**: Fallback CSS selectors for layout changes

## Testing the Implementation

### Quick Test
```bash
cd /Users/jpk/content-generator/nebraska-football
npm run dev
# Visit http://localhost:3000/api/nebraska
```

### Detailed Test
```bash
npx tsx test-scraper.ts
```

## Expected Results
- **Empty RSS**: Since all RSS feeds are commented out, you'll see 0 RSS items
- **Scraped Content**: Should see articles from SI Nebraska page
- **Error Handling**: Graceful failures with detailed error messages
- **Performance**: ~2-5 seconds total including delays

## Monitoring & Maintenance

### What to Watch For:
1. **Site Layout Changes**: SI might change their HTML structure
2. **Rate Limiting**: Too many requests might get blocked
3. **Content Quality**: Verify articles are Nebraska football related

### Quick Fixes:
1. **Update Selectors**: Modify `articleSelectors` array in `si-scraper.ts`
2. **Adjust Delays**: Increase delay if getting rate limited
3. **Add Filtering**: Update `CONTENT_FILTERS` for better content quality

## Next Steps
1. Test with your current deployment
2. Monitor scraping success rates
3. Consider adding more scraped sources using the same pattern
4. Add caching layer if needed for high-frequency usage

## Performance Notes
- **First run**: ~3-5 seconds (includes 1s delay)
- **Retry scenarios**: Up to 15-20 seconds if connection issues
- **Memory usage**: Minimal - Cheerio is very efficient
- **Scalability**: Can handle multiple scraped sources simultaneously
