import { contentCache } from '../../../src/lib/cache'
import { NebraskaSummarizer } from '../../../src/lib/summarizer'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    console.log('📖 Reading from cache...')
    
    // Read from cache
    const cachedData = await contentCache.get()
    
    if (!cachedData) {
      return Response.json({ 
        error: 'No cached content available',
        message: 'Please trigger the scraping cron job first at /api/cron/scrape'
      }, { status: 503 })
    }
    
    // Check cache age
    const cacheAge = await contentCache.getAgeMinutes()
    console.log(`ℹ️ Cache age: ${cacheAge?.toFixed(0)} minutes`)
    
    const content = cachedData.content
    
    // Generate summary
    console.log('📝 Generating newsletter...')
    const summarizer = new NebraskaSummarizer()
    const newsletter = await summarizer.generateWeeklyDigest(content)
    
    return Response.json({
      success: true,
      contentCount: content.length,
      newsletter: newsletter,
      sources: content.map(c => ({
        title: c.title,
        source: c.source,
        importance: c.importance,
        url: c.url
      })),
      fetchedSites: cachedData.sources,
      rawContent: content,
      cache: {
        lastUpdated: cachedData.lastUpdated,
        ageMinutes: cacheAge ? Math.round(cacheAge) : null,
        isFresh: await contentCache.isFresh(2) // Fresh if less than 2 hours old
      }
    })
  } catch (error) {
    console.error('API Error:', error)
    return Response.json({ 
      error: 'Failed to generate newsletter',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 })
  }
}