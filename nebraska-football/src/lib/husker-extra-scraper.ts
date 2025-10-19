import * as cheerio from 'cheerio'
import { Element, isTag, AnyNode } from 'domhandler'
import { ContentItem } from './fetcher'

export interface ScrapedSite {
  name: string
  url: string
  status: 'success' | 'error'
  itemsCount: number
  error?: string
}

export class HuskerExtraScraper {
  private readonly baseUrl = 'https://huskerextra.com'
  private readonly loginUrl = 'https://huskerextra.com/users/login/?referer_url=https%3A%2F%2Fhuskerextra.com%2F'
  private readonly contentUrl = 'https://huskerextra.com'
  private readonly userAgent = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
  private readonly timeout = 15000 // 15 second timeout for auth
  private readonly maxRetries = 2
  
  // Credentials stored securely - should move to env variables
  private readonly credentials = {
    username: process.env.HUSKER_EXTRA_USERNAME || 'jkokenge@gmail.com',
    password: process.env.HUSKER_EXTRA_PASSWORD || '84$O5!N*@iq4'
  }
  
  private cookies: string[] = []

  // Get the rolling 6-day window (past 6 days up to today)
  private getPastWeekRange(): { start: Date; end: Date } {
    const now = new Date()
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    end.setHours(23, 59, 59, 999)
    
    const start = new Date(end)
    start.setDate(end.getDate() - 6)
    start.setHours(0, 0, 0, 0)
    
    return { start, end }
  }

  async scrapeContent(): Promise<{ items: ContentItem[], site: ScrapedSite }> {
    const site: ScrapedSite = {
      name: 'Husker Extra',
      url: this.baseUrl,
      status: 'error',
      itemsCount: 0
    }

    try {
      console.log(`🔐 Logging into Husker Extra...`)
      
      // Step 1: Login and get session cookies
      const loginSuccess = await this.login()
      
      if (!loginSuccess) {
        throw new Error('Login failed - check credentials')
      }
      
      console.log(`✅ Login successful, fetching content...`)
      
      // Step 2: Fetch the main page with authentication
      console.log('🌐 Fetching authenticated content...')
      console.log('🍪 Using cookies:', this.cookies.length > 0 ? this.cookies.length : 'None')
      
      const response = await this.fetchWithAuth(this.contentUrl)
      
      console.log('📡 Content fetch status:', response.status)
      
      if (!response.ok) {
        const errorText = await response.text().catch(() => 'Unable to read error response')
        throw new Error(`HTTP ${response.status}: ${response.statusText}. Response: ${errorText.substring(0, 200)}`)
      }

      const html = await response.text()
      const $ = cheerio.load(html)
      const { start, end } = this.getPastWeekRange()
      
      const articles: ContentItem[] = []

      // Common article selectors for news sites
      const articleSelectors = [
        'article',
        '.post',
        '.article',
        '.entry',
        '.story',
        '.content-item',
        '[class*="article"]',
        '[class*="post-"]'
      ]

      for (const selector of articleSelectors) {
        const $articles = $(selector)
        
        if ($articles.length > 0) {
          console.log(`📄 Found ${$articles.length} potential articles using selector: ${selector}`)
          
          $articles.each((_, element) => {
            try {
              if (isTag(element)) {
                const article = this.parseArticle($, element, start, end)
                if (article) {
                  articles.push(article)
                }
              }
            } catch (error) {
              console.warn('Error parsing individual article:', error)
            }
          })
          
          if (articles.length > 0) break // Use first successful selector
        }
      }

      // Fallback: look for article links
      if (articles.length === 0) {
        console.log('🔄 Fallback: Looking for article links...')
        
        $('a[href*="/"]').each((_, element) => {
          try {
            if (isTag(element)) {
              const $link = $(element)
              const href = $link.attr('href')
              const text = $link.text().trim()
              
              // Filter for likely article links
              if (href && text.length > 20 && !href.includes('#') && !href.includes('javascript:')) {
                const article = this.parseArticleLink($, element, start, end)
                if (article) {
                  articles.push(article)
                }
              }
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

      console.log(`✅ Successfully scraped ${uniqueArticles.length} articles from Husker Extra`)
      
      // Add a small delay to be respectful to the server
      await this.delay(1000)
      
      return { items: uniqueArticles, site }

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown scraping error'
      console.error('❌ Husker Extra scraping failed:', errorMessage)
      
      site.error = errorMessage
      return { items: [], site }
    }
  }

  private async login(): Promise<boolean> {
    try {
      // First, get the login page to extract any CSRF tokens or form data
      const loginPageResponse = await fetch(this.loginUrl, {
        headers: {
          'User-Agent': this.userAgent,
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7',
          'Accept-Language': 'en-US,en;q=0.9',
          'Accept-Encoding': 'gzip, deflate, br',
          'DNT': '1',
          'Connection': 'keep-alive',
          'Upgrade-Insecure-Requests': '1',
          'Sec-Fetch-Dest': 'document',
          'Sec-Fetch-Mode': 'navigate',
          'Sec-Fetch-Site': 'none',
          'Cache-Control': 'max-age=0'
        }
      })

      // Extract and properly parse cookies from login page
      const setCookieHeader = loginPageResponse.headers.get('set-cookie')
      if (setCookieHeader) {
        this.parseAndAddCookies(setCookieHeader)
      }

      const loginPageHtml = await loginPageResponse.text()
      const $ = cheerio.load(loginPageHtml)

      // Look for CSRF token or other hidden fields
      const csrfToken = $('input[name="_token"]').val() || 
                       $('input[name="csrf_token"]').val() ||
                       $('meta[name="csrf-token"]').attr('content')
      
      console.log('🔍 CSRF token found:', csrfToken ? 'Yes' : 'No')
      console.log('🔍 Login page HTML contains form:', $('form').length > 0 ? 'Yes' : 'No')

      // Prepare login data - Husker Extra uses Email and Password fields
      const formData = new URLSearchParams()
      formData.append('email', this.credentials.username)
      formData.append('password', this.credentials.password)
      
      // Add CSRF token if found
      if (csrfToken) {
        formData.append('_token', csrfToken as string)
      }
      
      // Look for other required hidden fields
      $('input[type="hidden"]').each((_, input) => {
        const $input = $(input)
        const name = $input.attr('name')
        const value = $input.attr('value')
        if (name && value && name !== 'email' && name !== 'password') {
          // Skip recaptcha-related fields as we can't solve them automatically
          if (!name.includes('recaptcha') && !name.includes('captcha')) {
            console.log(`🔍 Adding hidden field: ${name}`)
            formData.append(name, value)
          } else {
            console.log(`🔍 Skipping recaptcha field: ${name}`)
          }
        }
      })

      // Check if there's a recaptcha challenge
      const recaptchaPresent = $('.g-recaptcha, [data-sitekey]').length > 0
      if (recaptchaPresent) {
        console.log('⚠️ ReCaptcha detected - this may cause authentication to fail')
        console.log('⚠️ Consider using the Playwright scraper instead for ReCaptcha handling')
      }
      
      // Log form data for debugging (without password)
      console.log('🔑 Submitting login form with email:', this.credentials.username)
      console.log('🔍 Form data keys:', Array.from(formData.keys()))

      // Add a small delay to appear more human-like
      await this.delay(1000 + Math.random() * 2000) // 1-3 second delay

      // Submit login form
      const loginResponse = await fetch(this.loginUrl, {
        method: 'POST',
        headers: {
          'User-Agent': this.userAgent,
          'Content-Type': 'application/x-www-form-urlencoded',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7',
          'Accept-Language': 'en-US,en;q=0.9',
          'Accept-Encoding': 'gzip, deflate, br',
          'Origin': this.baseUrl,
          'Referer': this.loginUrl,
          'Cookie': this.buildCookieString(),
          'DNT': '1',
          'Connection': 'keep-alive',
          'Upgrade-Insecure-Requests': '1',
          'Sec-Fetch-Dest': 'document',
          'Sec-Fetch-Mode': 'navigate',
          'Sec-Fetch-Site': 'same-origin',
          'Sec-Fetch-User': '?1',
          'Cache-Control': 'max-age=0'
        },
        body: formData.toString(),
        redirect: 'manual' // Don't follow redirects automatically
      })

      console.log('📡 Login response status:', loginResponse.status)
      console.log('📡 Login response headers:', Object.fromEntries(loginResponse.headers.entries()))
      
      // Handle 403 Forbidden specifically
      if (loginResponse.status === 403) {
        console.error('❌ 403 Forbidden - likely bot detection or ReCaptcha required')
        const responseText = await loginResponse.text().catch(() => 'Unable to read response')
        console.error('❌ Response preview:', responseText.substring(0, 500))
        console.error('💡 Consider using HuskerExtraPlaywrightScraper for better bot detection handling')
        return false
      }
      
      // Capture session cookies from login response
      const loginSetCookie = loginResponse.headers.get('set-cookie')
      if (loginSetCookie) {
        this.parseAndAddCookies(loginSetCookie)
        console.log('🍪 Received new cookies from login response')
      }

      // Check response for error messages first
      const responseText = await loginResponse.text()
      console.log('📄 Response length:', responseText.length)
      
      const errorIndicators = ['invalid', 'incorrect', 'failed', 'error', 'try again', 'wrong']
      const hasError = errorIndicators.some(indicator => 
        responseText.toLowerCase().includes(indicator)
      )
      
      if (hasError) {
        console.error('❌ Login failed - error indicators found in response')
        console.error('❌ Response preview:', responseText.substring(0, 500))
        return false
      }

      // Check if login was successful based on status and cookies
      const isRedirect = loginResponse.status === 302 || loginResponse.status === 303
      const hasSessionCookies = this.hasSessionCookies()
      
      console.log('🔍 Is redirect:', isRedirect)
      console.log('🔍 Has session cookies:', hasSessionCookies)
      console.log('🔍 Total cookies:', this.cookies.length)
      
      if (isRedirect) {
        console.log('✅ Login successful - redirect received')
        return true
      }
      
      if (hasSessionCookies && this.cookies.length > 0) {
        console.log('✅ Login successful - session cookies found')
        return true
      }
      
      console.log('❌ Login failed - no success indicators found')
      console.log('❌ Response preview:', responseText.substring(0, 500))
      return false

    } catch (error) {
      console.error('❌ Login error:', error)
      return false
    }
  }

  private parseAndAddCookies(setCookieHeader: string): void {
    // Handle multiple cookies - split by comma but be careful about dates
    // This is a simplified parser - in production you'd want a more robust one
    const cookieStrings = setCookieHeader
      .split(',')
      .map(cookie => cookie.trim())
      .filter(cookie => cookie.includes('='))
    
    cookieStrings.forEach(cookieString => {
      // Extract just the name=value part, ignoring attributes
      const cookieParts = cookieString.split(';')
      const nameValuePart = cookieParts[0].trim()
      
      if (nameValuePart && nameValuePart.includes('=')) {
        const cookieName = nameValuePart.split('=')[0]
        
        // Remove any existing cookie with the same name and add the new one
        this.cookies = this.cookies.filter(existing => !existing.startsWith(cookieName + '='))
        this.cookies.push(nameValuePart)
        
        console.log(`🍪 Added cookie: ${cookieName}`)
      }
    })
  }

  private buildCookieString(): string {
    return this.cookies.join('; ')
  }

  private hasSessionCookies(): boolean {
    const sessionCookieNames = ['session', 'auth', 'user', 'login', 'token']
    return this.cookies.some(cookie => {
      const cookieName = cookie.split('=')[0].toLowerCase()
      return sessionCookieNames.some(name => cookieName.includes(name))
    })
  }

  private async fetchWithAuth(url: string): Promise<Response> {
    return await fetch(url, {
      headers: {
        'User-Agent': this.userAgent,
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7',
        'Accept-Language': 'en-US,en;q=0.9',
        'Accept-Encoding': 'gzip, deflate, br',
        'Cookie': this.buildCookieString(),
        'Referer': this.baseUrl,
        'DNT': '1',
        'Connection': 'keep-alive',
        'Upgrade-Insecure-Requests': '1',
        'Sec-Fetch-Dest': 'document',
        'Sec-Fetch-Mode': 'navigate',
        'Sec-Fetch-Site': 'same-origin',
        'Cache-Control': 'max-age=0'
      }
    })
  }

  private parseArticle($: cheerio.CheerioAPI, element: Element, start: Date, end: Date): ContentItem | null {
    const $article = $(element)
    
    const title = this.extractTitle($article)
    if (!title || title.length < 10) return null

    const url = this.extractUrl($article)
    if (!url) return null

    const publishedAt = this.extractDate($article)
    if (!publishedAt || publishedAt < start || publishedAt > end) return null

    const content = this.extractContent($article)

    return {
      title,
      content,
      url: this.normalizeUrl(url),
      source: 'Husker Extra',
      publishedAt,
      type: 'article',
      importance: this.calculateImportance(title, content)
    }
  }

  private parseArticleLink($: cheerio.CheerioAPI, element: Element, start: Date, end: Date): ContentItem | null {
    const $link = $(element)
    const href = $link.attr('href')
    const title = $link.text().trim()
    
    if (!href || !title || title.length < 10) return null
    
    const $parent = $link.closest('article, .article, .post, .entry, .content-item')
    let publishedAt = this.extractDate($parent.length ? $parent : $link.parent())
    
    if (!publishedAt) {
      publishedAt = new Date() // Assume recent if no date found
    }
    
    if (publishedAt < start || publishedAt > end) return null

    return {
      title,
      content: '',
      url: this.normalizeUrl(href),
      source: 'Husker Extra',
      publishedAt,
      type: 'article',
      importance: this.calculateImportance(title, '')
    }
  }

  private extractTitle($element: cheerio.Cheerio<Element>): string {
    const selectors = [
      'h1', 'h2', 'h3', '.title', '.headline', '.entry-title',
      '.post-title', '.article-title', '[class*="title"]'
    ]
    
    for (const selector of selectors) {
      const title = $element.find(selector).first().text().trim()
      if (title && title.length > 5) return title
    }
    
    return $element.find('a').first().text().trim()
  }

  private extractUrl($element: cheerio.Cheerio<Element>): string | null {
    let href = $element.attr('href')
    if (href) return href

    href = $element.find('a').first().attr('href')
    if (href) return href

    return null
  }

  private extractDate($element: cheerio.Cheerio<AnyNode>): Date | null {
    const selectors = [
      'time', '.date', '.published', '.post-date', '.entry-date',
      '.timestamp', '[datetime]', '[data-date]', '.meta-date'
    ]
    
    for (const selector of selectors) {
      const $dateEl = $element.find(selector).first()
      
      const datetime = $dateEl.attr('datetime')
      if (datetime) {
        const date = new Date(datetime)
        if (!isNaN(date.getTime())) return date
      }
      
      const dataDate = $dateEl.attr('data-date')
      if (dataDate) {
        const date = new Date(dataDate)
        if (!isNaN(date.getTime())) return date
      }
      
      const dateText = $dateEl.text().trim()
      if (dateText) {
        const date = this.parseFlexibleDate(dateText)
        if (date) return date
      }
    }
    
    return null
  }

  private parseFlexibleDate(dateText: string): Date | null {
    const patterns = [
      /(\d{1,2})\/(\d{1,2})\/(\d{4})/,
      /(\d{4})-(\d{1,2})-(\d{1,2})/,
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

  private extractContent($element: cheerio.Cheerio<Element>): string {
    const selectors = [
      '.excerpt', '.description', '.summary', '.entry-excerpt',
      'p', '.content', '.entry-content', '.post-content'
    ]
    
    for (const selector of selectors) {
      const content = $element.find(selector).first().text().trim()
      if (content && content.length > 20) {
        return content.substring(0, 500)
      }
    }
    
    return ''
  }

  private normalizeUrl(url: string): string {
    if (url.startsWith('http')) return url
    if (url.startsWith('//')) return `https:${url}`
    if (url.startsWith('/')) return `${this.baseUrl}${url}`
    return `${this.baseUrl}/${url}`
  }

  private calculateImportance(title: string, content: string): 'high' | 'medium' | 'low' {
    const text = (title + ' ' + content).toLowerCase()
    
    const highPriorityKeywords = [
      'injury', 'injured', 'hurt', 'depth chart', 'starting', 'lineup',
      'recruiting', 'commit', 'transfer portal', 'matt rhule', 'press conference',
      'game recap', 'final score', 'touchdown', 'interception', 'breaking'
    ]
    
    const mediumPriorityKeywords = [
      'practice', 'training', 'player', 'coach', 'interview',
      'nebraska', 'husker', 'cornhusker', 'big ten'
    ]
    
    if (highPriorityKeywords.some(keyword => text.includes(keyword))) {
      return 'high'
    }
    
    if (mediumPriorityKeywords.some(keyword => text.includes(keyword))) {
      return 'medium'
    }
    
    return 'low'
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms))
  }
}
