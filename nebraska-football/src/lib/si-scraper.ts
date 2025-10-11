import * as cheerio from 'cheerio'
import { ContentItem } from './fetcher'

export interface ScrapedSite {
  name: string
  url: string
  status: 'success' | 'error'
  itemsCount: number
  error?: string
}

export class SIScraper {
  private readonly baseUrl = 'https://www.si.com/college/nebraska/football'
  private readonly userAgent = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36'
  private readonly timeout = 10000 // 10 second timeout
  private readonly maxRetries = 2

  // Get the start and end of the past calendar week (Monday to Sunday)
  private getPastWeekRange(): { start: Date; end: Date } {
    const now = new Date()
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    
    const currentDayOfWeek = today.getDay()
    const daysToMonday = currentDayOfWeek === 0 ? 6 : currentDayOfWeek - 1
    
    const currentWeekStart = new Date(today)
    currentWeekStart.setDate(today.getDate() - daysToMonday)
    
    const pastWeekStart = new Date(currentWeekStart)
    pastWeekStart.setDate(currentWeekStart.getDate() - 7)
    
    const pastWeekEnd = new Date(pastWeekStart)
    pastWeekEnd.setDate(pastWeekStart.getDate() + 6)
    pastWeekEnd.setHours(23, 59, 59, 999)
    
    return { start: pastWeekStart, end: pastWeekEnd }
  }

  async scrapeContent(): Promise<{ items: ContentItem[], site: ScrapedSite }> {
    const site: ScrapedSite = {
      name: 'SI - Nebraska',
      url: this.baseUrl,
      status: 'error',
      itemsCount: 0
    }

    try {
      console.log(`🔍 Scraping SI Nebraska football page...`)
      
      const response = await this.fetchWithRetry(this.baseUrl)

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`)
      }

      const html = await response.text()
      const $ = cheerio.load(html)
      const { start, end } = this.getPastWeekRange()
      
      const articles: ContentItem[] = []

      // SI typically uses these selectors for articles
      // We'll try multiple patterns to catch different layouts
      const articleSelectors = [
        'article',
        '.article-item',
        '.story-item',
        '.content-item',
        '[data-module="ArticleItem"]',
        '.feed-item'
      ]

      for (const selector of articleSelectors) {
        const $articles = $(selector)
        
        if ($articles.length > 0) {
          console.log(`📄 Found ${$articles.length} articles using selector: ${selector}`)
          
          $articles.each((_, element) => {
            try {
              const article = this.parseArticle($, element, start, end)
              if (article) {
                articles.push(article)
              }
            } catch (error) {
              console.warn('Error parsing individual article:', error)
            }
          })
          
          break // Use first successful selector
        }
      }

      // Fallback: look for any links that might be articles
      if (articles.length === 0) {
        console.log('🔄 Fallback: Looking for article links...')
        
        $('a[href*="/college/nebraska"]').each((_, element) => {
          try {
            const article = this.parseArticleLink($, element, start, end)
            if (article) {
              articles.push(article)
            }
          } catch (error) {
            console.warn('Error parsing article link:', error)
          }
        })
      }

      // Remove duplicates by URL
      const uniqueArticles = articles.filter((article, index, self) => 
        index === self.findIndex(a => a.url === article.url)
      )

      site.status = 'success'
      site.itemsCount = uniqueArticles.length

      console.log(`✅ Successfully scraped ${uniqueArticles.length} articles from SI`)
      
      // Add a small delay to be respectful to the server
      await this.delay(1000)
      
      return { items: uniqueArticles, site }

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown scraping error'
      console.error('❌ SI scraping failed:', errorMessage)
      
      site.error = errorMessage
      return { items: [], site }
    }
  }

  private parseArticle($: cheerio.CheerioAPI, element: cheerio.Element, start: Date, end: Date): ContentItem | null {
    const $article = $(element)
    
    // Try to find title
    const title = this.extractTitle($article)
    if (!title || title.length < 10) return null

    // Try to find URL
    const url = this.extractUrl($article)
    if (!url) return null

    // Try to find date
    const publishedAt = this.extractDate($article)
    if (!publishedAt || publishedAt < start || publishedAt > end) return null

    // Try to find content/description
    const content = this.extractContent($article)

    return {
      title,
      content,
      url: this.normalizeUrl(url),
      source: 'SI - Nebraska',
      publishedAt,
      type: 'article',
      importance: this.calculateImportance(title, content)
    }
  }

  private parseArticleLink($: cheerio.CheerioAPI, element: cheerio.Element, start: Date, end: Date): ContentItem | null {
    const $link = $(element)
    const href = $link.attr('href')
    const title = $link.text().trim()
    
    if (!href || !title || title.length < 10) return null
    
    // Look for date in nearby elements
    const $parent = $link.closest('article, .article, .story, .content-item, .feed-item')
    let publishedAt = this.extractDate($parent.length ? $parent : $link.parent())
    
    // If no date found, assume recent (this is a fallback)
    if (!publishedAt) {
      publishedAt = new Date()
    }
    
    if (publishedAt < start || publishedAt > end) return null

    return {
      title,
      content: '', // We'll have minimal content for link-based parsing
      url: this.normalizeUrl(href),
      source: 'SI - Nebraska',
      publishedAt,
      type: 'article',
      importance: this.calculateImportance(title, '')
    }
  }

  private extractTitle($element: cheerio.Cheerio<cheerio.Element>): string {
    const selectors = [
      'h1', 'h2', 'h3', '.title', '.headline', '.article-title',
      '[data-module="Headline"]', '.story-title'
    ]
    
    for (const selector of selectors) {
      const title = $element.find(selector).first().text().trim()
      if (title && title.length > 5) return title
    }
    
    return $element.find('a').first().text().trim()
  }

  private extractUrl($element: cheerio.Cheerio<cheerio.Element>): string | null {
    // Look for href in the element itself
    let href = $element.attr('href')
    if (href) return href

    // Look for href in child links
    href = $element.find('a').first().attr('href')
    if (href) return href

    return null
  }

  private extractDate($element: cheerio.Cheerio<cheerio.Element>): Date | null {
    const selectors = [
      'time', '.date', '.published', '.timestamp', '.article-date',
      '[datetime]', '[data-date]'
    ]
    
    for (const selector of selectors) {
      const $dateEl = $element.find(selector).first()
      
      // Try datetime attribute
      const datetime = $dateEl.attr('datetime')
      if (datetime) {
        const date = new Date(datetime)
        if (!isNaN(date.getTime())) return date
      }
      
      // Try data-date attribute
      const dataDate = $dateEl.attr('data-date')
      if (dataDate) {
        const date = new Date(dataDate)
        if (!isNaN(date.getTime())) return date
      }
      
      // Try parsing text content
      const dateText = $dateEl.text().trim()
      if (dateText) {
        const date = this.parseFlexibleDate(dateText)
        if (date) return date
      }
    }
    
    return null
  }

  private parseFlexibleDate(dateText: string): Date | null {
    // Handle various date formats
    const patterns = [
      /(\d{1,2})\/(\d{1,2})\/(\d{4})/, // MM/DD/YYYY
      /(\d{4})-(\d{1,2})-(\d{1,2})/, // YYYY-MM-DD
      /(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2}),?\s+(\d{4})/i,
      /(\d{1,2})\s+(hours?|hrs?|minutes?|mins?)\s+ago/i,
      /(\d{1,2})\s+(days?)\s+ago/i
    ]

    for (const pattern of patterns) {
      const match = dateText.match(pattern)
      if (match) {
        try {
          if (pattern.source.includes('ago')) {
            const value = parseInt(match[1])
            const now = new Date()
            
            if (match[2].includes('hour') || match[2].includes('hr')) {
              return new Date(now.getTime() - value * 60 * 60 * 1000)
            } else if (match[2].includes('day')) {
              return new Date(now.getTime() - value * 24 * 60 * 60 * 1000)
            }
          } else {
            const date = new Date(dateText)
            if (!isNaN(date.getTime())) return date
          }
        } catch {
          continue
        }
      }
    }
    
    return null
  }

  private extractContent($element: cheerio.Cheerio<cheerio.Element>): string {
    const selectors = [
      '.description', '.excerpt', '.summary', '.article-excerpt',
      'p', '.content', '.article-content'
    ]
    
    for (const selector of selectors) {
      const content = $element.find(selector).first().text().trim()
      if (content && content.length > 20) {
        return content.substring(0, 500) // Limit content length
      }
    }
    
    return ''
  }

  private normalizeUrl(url: string): string {
    if (url.startsWith('http')) return url
    if (url.startsWith('//')) return `https:${url}`
    if (url.startsWith('/')) return `https://www.si.com${url}`
    return `https://www.si.com/college/nebraska/football/${url}`
  }

  private calculateImportance(title: string, content: string): 'high' | 'medium' | 'low' {
    const text = (title + ' ' + content).toLowerCase()
    
    const highPriorityKeywords = [
      'injury', 'injured', 'hurt', 'depth chart', 'starting', 'lineup',
      'recruiting', 'commit', 'transfer portal', 'matt rhule', 'press conference',
      'game recap', 'final score', 'touchdown', 'interception'
    ]
    
    const mediumPriorityKeywords = [
      'practice', 'training', 'player', 'coach', 'interview',
      'nebraska', 'husker', 'cornhusker'
    ]
    
    if (highPriorityKeywords.some(keyword => text.includes(keyword))) {
      return 'high'
    }
    
    if (mediumPriorityKeywords.some(keyword => text.includes(keyword))) {
      return 'medium'
    }
    
    return 'low'
  }

  private async fetchWithRetry(url: string, retries: number = this.maxRetries): Promise<Response> {
    for (let attempt = 1; attempt <= retries + 1; attempt++) {
      try {
        const controller = new AbortController()
        const timeoutId = setTimeout(() => controller.abort(), this.timeout)
        
        const response = await fetch(url, {
          headers: {
            'User-Agent': this.userAgent,
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            'Accept-Language': 'en-US,en;q=0.9',
            'Accept-Encoding': 'gzip, deflate, br',
            'DNT': '1',
            'Connection': 'keep-alive',
            'Upgrade-Insecure-Requests': '1'
          },
          signal: controller.signal
        })
        
        clearTimeout(timeoutId)
        return response
        
      } catch (error) {
        console.warn(`Fetch attempt ${attempt} failed:`, error)
        
        if (attempt <= retries) {
          const delay = Math.min(1000 * Math.pow(2, attempt - 1), 5000) // Exponential backoff, max 5s
          console.log(`⏱️ Retrying in ${delay}ms...`)
          await this.delay(delay)
        } else {
          throw error
        }
      }
    }
    
    throw new Error('All retry attempts failed')
  }
  
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms))
  }
}