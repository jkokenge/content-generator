// RSS parser commented out - using scraper only
// import Parser from 'rss-parser'
import { NEBRASKA_SOURCES, CONTENT_FILTERS } from './nebraska-sources'
import { SIScraper } from './si-scraper'
import { HuskerExtraPlaywrightScraper } from './husker-extra-playwright-scraper'

// const parser = new Parser({
//   customFields: {
//     item: ['content:encoded', 'media:content', 'enclosure']
//   }
// })

export interface ContentItem {
  title: string
  content: string
  url: string
  source: string
  publishedAt: Date
  type: 'article' | 'tweet' | 'video' | 'reddit'
  importance: 'high' | 'medium' | 'low'
}

export interface FetchedSite {
  name: string
  url: string
  status: 'success' | 'error'
  itemsCount: number
  error?: string
  type?: 'rss' | 'scraper'
}

export class NebraskaContentFetcher {
  private seenUrls = new Set<string>()
  
  // Get the rolling 6-day window (includes today + 5 days back)
  private getPastWeekRange(): { start: Date; end: Date } {
    const now = new Date()
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    end.setHours(23, 59, 59, 999)
    
    const start = new Date(end)
    start.setDate(end.getDate() - 5) // 5 days back + today = 6 days total
    start.setHours(0, 0, 0, 0)
    
    return { start, end }
  }
  
  // Public method to get the current date range for debugging
  getCurrentDateRange(): { start: Date; end: Date } {
    return this.getPastWeekRange()
  }
  
  async fetchAllContent(): Promise<ContentItem[]> {
    const { content } = await this.fetchAllContentWithSites()
    return content
  }

  async fetchAllContentWithSites(): Promise<{ content: ContentItem[], fetchedSites: FetchedSite[] }> {
    const { start, end } = this.getPastWeekRange()
    console.log(`🌽 Scraping Nebraska football content from rolling 6-day window: ${start.toDateString()} to ${end.toDateString()}`)
    console.log(`🔧 RSS feeds disabled - using web scraper only`)
    
    const allContent: ContentItem[] = []
    const fetchedSites: FetchedSite[] = []
    
    // RSS FEEDS COMMENTED OUT - USING SCRAPER ONLY
    // const rssFeeds = NEBRASKA_SOURCES.rssFeeds.filter(feed => feed.url && feed.name)
    // 
    // for (const feed of rssFeeds) {
    //   try {
    //     const items = await this.fetchRSSFeed(feed.url, feed.name)
    //     allContent.push(...items)
    //     console.log(`✓ Fetched ${items.length} items from ${feed.name}`)
    //     
    //     fetchedSites.push({
    //       name: feed.name,
    //       url: feed.url,
    //       status: 'success',
    //       itemsCount: items.length,
    //       type: 'rss'
    //     })
    //   } catch (error) {
    //     console.error(`Error fetching RSS from ${feed.name}:`, error)
    //     
    //     fetchedSites.push({
    //       name: feed.name,
    //       url: feed.url,
    //       status: 'error',
    //       itemsCount: 0,
    //       error: error instanceof Error ? error.message : 'Unknown error',
    //       type: 'rss'
    //     })
    //   }
    // }
    
    // Scrape SI Nebraska
    try {
      const scraper = new SIScraper()
      const { items: scrapedItems, site: scrapedSite } = await scraper.scrapeContent()
      
      allContent.push(...scrapedItems)
      console.log(`✓ Scraped ${scrapedItems.length} items from SI Nebraska`)
      
      fetchedSites.push({
        ...scrapedSite,
        type: 'scraper'
      })
    } catch (error) {
      console.error('Error scraping SI Nebraska:', error)
      
      fetchedSites.push({
        name: 'SI - Nebraska',
        url: 'https://www.si.com/college/nebraska/football',
        status: 'error',
        itemsCount: 0,
        error: error instanceof Error ? error.message : 'Unknown scraping error',
        type: 'scraper'
      })
    }
    
    // Scrape Husker Extra (authenticated with Playwright)
    try {
      const huskerScraper = new HuskerExtraPlaywrightScraper()
      const { items: huskerItems, site: huskerSite } = await huskerScraper.scrapeContent()
      
      allContent.push(...huskerItems)
      console.log(`✓ Scraped ${huskerItems.length} items from Husker Extra`)
      
      fetchedSites.push({
        ...huskerSite,
        type: 'scraper'
      })
    } catch (error) {
      console.error('Error scraping Husker Extra:', error)
      
      fetchedSites.push({
        name: 'Husker Extra',
        url: 'https://huskerextra.com',
        status: 'error',
        itemsCount: 0,
        error: error instanceof Error ? error.message : 'Unknown scraping error',
        type: 'scraper'
      })
    }
    
    const filtered = this.filterContent(allContent)
    const deduped = this.deduplicateContent(filtered)
    
    const sortedContent = deduped.sort((a, b) => {
      if (a.importance !== b.importance) {
        const order: Record<string, number> = { high: 0, medium: 1, low: 2 }
        return order[a.importance] - order[b.importance]
      }
      return b.publishedAt.getTime() - a.publishedAt.getTime()
    })
    
    console.log(`📊 Final results: ${sortedContent.length} articles from ${fetchedSites.length} source(s)`)
    
    return { content: sortedContent, fetchedSites }
  }
  
  // RSS FEED METHODS COMMENTED OUT - USING SCRAPER ONLY
  // private async fetchRSSFeed(url: string, sourceName: string): Promise<ContentItem[]> {
  //   try {
  //     const feed = await parser.parseURL(url)
  //     const { start, end } = this.getPastWeekRange()
  //     
  //     // Filter items by date range and map to ContentItem
  //     return feed.items
  //       .filter(item => {
  //         const pubDate = new Date(item.pubDate || Date.now())
  //         return pubDate >= start && pubDate <= end
  //       })
  //       .map(item => ({
  //         title: item.title || 'No title',
  //         content: this.extractContent(item),
  //         url: item.link || '',
  //         source: sourceName,
  //         publishedAt: new Date(item.pubDate || Date.now()),
  //         type: 'article' as const,
  //         importance: this.calculateImportance(item.title || '', this.extractContent(item))
  //       }))
  //   } catch (error) {
  //     console.error(`Error fetching RSS from ${sourceName}:`, error)
  //     return []
  //   }
  // }
  // 
  // // Use any here - it's just an internal helper and RSS items vary
  // // eslint-disable-next-line @typescript-eslint/no-explicit-any
  // private extractContent(item: any): string {
  //   return item['content:encoded'] || 
  //          item.contentSnippet || 
  //          item.content || 
  //          item.description || 
  //          ''
  // }
  
  private filterContent(items: ContentItem[]): ContentItem[] {
    return items.filter(item => {
      const text = (item.title + ' ' + item.content).toLowerCase()
      
      const isNebraska = CONTENT_FILTERS.mustInclude.some(keyword => 
        text.includes(keyword.toLowerCase())
      )
      
      const isExcluded = CONTENT_FILTERS.exclude.some(keyword =>
        text.includes(keyword.toLowerCase())
      )
      
      return isNebraska && !isExcluded
    })
  }
  
  private deduplicateContent(items: ContentItem[]): ContentItem[] {
    const unique: ContentItem[] = []
    
    for (const item of items) {
      if (!this.seenUrls.has(item.url)) {
        this.seenUrls.add(item.url)
        
        const similarExists = unique.some(existing => 
          this.calculateSimilarity(existing.title, item.title) > 0.8
        )
        
        if (!similarExists) {
          unique.push(item)
        }
      }
    }
    
    return unique
  }
  
  private calculateImportance(title: string, content: string): 'high' | 'medium' | 'low' {
    const text = (title + ' ' + content).toLowerCase()
    
    const hasHighPriority = CONTENT_FILTERS.highPriority.some(keyword =>
      text.includes(keyword.toLowerCase())
    )
    
    if (hasHighPriority) return 'high'
    
    const hasKeyPerson = NEBRASKA_SOURCES.keyPeople.some(person =>
      text.includes(person.toLowerCase())
    )
    
    if (hasKeyPerson) return 'medium'
    
    return 'low'
  }
  
  private calculateSimilarity(str1: string, str2: string): number {
    const words1 = new Set(str1.toLowerCase().split(/\s+/))
    const words2 = new Set(str2.toLowerCase().split(/\s+/))
    
    const intersection = new Set([...words1].filter(x => words2.has(x)))
    const union = new Set([...words1, ...words2])
    
    return intersection.size / union.size
  }
}