import { NextResponse } from 'next/server'
import { SIScraper } from '@/lib/si-scraper'
import { HuskerExtraPlaywrightScraper } from '@/lib/husker-extra-playwright-scraper'
import { contentCache, CachedData } from '@/lib/cache'
import { ContentItem } from '@/lib/fetcher'

export const maxDuration = 300 // 5 minutes max execution time
export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  try {
    // Verify this is a legitimate cron request (optional security)
    const authHeader = request.headers.get('authorization')
    const cronSecret = process.env.CRON_SECRET
    
    if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    console.log('🔄 Starting background scraping job...')
    const startTime = Date.now()
    
    const allContent: ContentItem[] = []
    const sources: CachedData['sources'] = []

    // Scrape SI Nebraska
    try {
      console.log('📰 Scraping SI Nebraska...')
      const siScraper = new SIScraper()
      const { items, site } = await siScraper.scrapeContent()
      
      allContent.push(...items)
      sources.push({
        name: site.name,
        status: site.status,
        itemsCount: site.itemsCount,
        error: site.error
      })
      
      console.log(`✅ SI: ${items.length} articles`)
    } catch (error) {
      console.error('❌ SI scraping failed:', error)
      sources.push({
        name: 'SI - Nebraska',
        status: 'error',
        itemsCount: 0,
        error: error instanceof Error ? error.message : 'Unknown error'
      })
    }

    // Scrape Husker Extra (with Playwright) - Force headless mode for production
    // TEMPORARILY DISABLED: Scraper works in direct execution but fails in API context
    // TODO: Investigate environment differences causing authentication failures
    if (false) {
      try {
        console.log('📰 Scraping Husker Extra...')
        console.log('🔍 Environment check - NODE_ENV:', process.env.NODE_ENV)
        console.log('🔍 Environment check - HEADLESS:', process.env.HEADLESS)
        console.log('🔍 Credentials available:', {
          username: !!process.env.HUSKER_EXTRA_USERNAME,
          password: !!process.env.HUSKER_EXTRA_PASSWORD
        })
        const huskerScraper = new HuskerExtraPlaywrightScraper(true) // Force headless mode
        const { items, site } = await huskerScraper.scrapeContent()
        
        allContent.push(...items)
        sources.push({
          name: site.name,
          status: site.status,
          itemsCount: site.itemsCount,
          error: site.error
        })
        
        console.log(`✅ Husker Extra: ${items.length} articles`)
      } catch (error) {
        console.error('❌ Husker Extra scraping failed:', error)
        sources.push({
          name: 'Husker Extra',
          status: 'error',
          itemsCount: 0,
          error: error instanceof Error ? error.message : 'Unknown error'
        })
      }
    } else {
      console.log('⏭️ Skipping Husker Extra - temporarily disabled due to API context authentication issues')
      sources.push({
        name: 'Husker Extra',
        status: 'error',
        itemsCount: 0,
        error: 'Temporarily disabled - authentication fails in API context (works in direct execution)'
      })
    }

    // Remove duplicates by URL
    const uniqueContent = allContent.filter((item, index, self) => 
      index === self.findIndex(a => a.url === item.url)
    )

    // Sort by importance and date
    const sortedContent = uniqueContent.sort((a, b) => {
      if (a.importance !== b.importance) {
        const order: Record<string, number> = { high: 0, medium: 1, low: 2 }
        return order[a.importance] - order[b.importance]
      }
      return b.publishedAt.getTime() - a.publishedAt.getTime()
    })

    // Cache the results
    const cachedData: CachedData = {
      content: sortedContent,
      lastUpdated: new Date().toISOString(),
      sources
    }

    await contentCache.set(cachedData)

    const duration = ((Date.now() - startTime) / 1000).toFixed(2)
    
    console.log(`✅ Scraping completed in ${duration}s`)
    console.log(`📊 Total: ${sortedContent.length} unique articles from ${sources.length} sources`)

    return NextResponse.json({
      success: true,
      duration: `${duration}s`,
      stats: {
        totalArticles: sortedContent.length,
        sources: sources,
        lastUpdated: cachedData.lastUpdated
      }
    })
  } catch (error) {
    console.error('❌ Cron job failed:', error)
    return NextResponse.json(
      { 
        error: 'Scraping failed', 
        message: error instanceof Error ? error.message : 'Unknown error' 
      },
      { status: 500 }
    )
  }
}

