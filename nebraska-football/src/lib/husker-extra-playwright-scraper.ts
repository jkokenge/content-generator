import { chromium, Browser, Page, Locator } from 'playwright'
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

/**
 * Husker Extra Playwright Scraper
 * 
 * Configuration for headless mode:
 * - Automatically uses headless mode in production (NODE_ENV === 'production')
 * - Can be forced with HEADLESS=true environment variable
 * - Can be explicitly set via constructor parameter
 */
export class HuskerExtraPlaywrightScraper {
  private readonly baseUrl = 'https://huskerextra.com'
  private readonly loginUrl = 'https://huskerextra.com/users/login/'
  private readonly contentUrl = 'https://huskerextra.com'
  private readonly timeout = 30000 // 30 second timeout for auth
  private readonly headless: boolean

  constructor(headless?: boolean) {
    // Allow explicit headless setting, otherwise use environment variables
    this.headless = headless !== undefined ? headless : (process.env.NODE_ENV === 'production' || process.env.HEADLESS === 'true')
  }
  
  private readonly credentials = {
    username: process.env.HUSKER_EXTRA_USERNAME || 'jkokenge@gmail.com',
    password: process.env.HUSKER_EXTRA_PASSWORD || '84$O5!N*@iq4'
  }
  
  private browser: Browser | null = null
  private page: Page | null = null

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

  async scrapeContent(): Promise<{ items: ContentItem[], site: ScrapedSite }> {
    const site: ScrapedSite = {
      name: 'Husker Extra',
      url: this.baseUrl,
      status: 'error',
      itemsCount: 0
    }

    // Check if credentials are available (now with fallbacks)
    if (!this.credentials.username || !this.credentials.password) {
      const errorMsg = 'Husker Extra credentials not available'
      console.log(`⏭️ ${errorMsg}`)
      site.error = errorMsg
      return { items: [], site }
    }

    try {
      console.log(`🔐 Launching browser for Husker Extra authentication...`)
      
      // Launch browser - configurable for headless/non-headless based on environment
      const browserArgs = [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu', // Helps with headless stability
        '--disable-web-security',
        '--disable-features=VizDisplayCompositor'
      ]
      
      // Add window-specific args only when not headless
      if (!this.headless) {
        browserArgs.push('--start-maximized')
      }

      this.browser = await chromium.launch({
        headless: this.headless,
        timeout: this.timeout,
        slowMo: this.headless ? 0 : 500, // Only add delay in non-headless mode for debugging
        args: browserArgs
      })
      
      // Create context with user agent to avoid detection
      const context = await this.browser.newContext({
        userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        viewport: { width: 1366, height: 768 },
        extraHTTPHeaders: {
          'Accept-Language': 'en-US,en;q=0.9',
          'Accept-Encoding': 'gzip, deflate, br',
          'DNT': '1',
          'Connection': 'keep-alive',
          'Upgrade-Insecure-Requests': '1'
        }
      })
      
      this.page = await context.newPage()
      console.log(`🌐 Browser launched in ${this.headless ? 'headless' : 'visible'} mode`)
      
      console.log(`⏳ Starting login process${this.headless ? '' : ' - watch the browser window'}...`)
      
      // Step 1: Login
      const loginSuccess = await this.loginWithBrowser()
      
      if (!loginSuccess) {
        console.log('❌ Login failed!')
        if (!this.headless) {
          console.log('🔄 Browser will stay open for 30 seconds so you can inspect the page...')
          await this.page.waitForTimeout(30000)
        }
        throw new Error('Login failed - unable to authenticate')
      }
      
      console.log(`✅ Login successful, fetching content...`)
      
      // Step 2: Navigate to the main page (already logged in)
      await this.page.goto(this.contentUrl, { 
        waitUntil: 'domcontentloaded',
        timeout: this.timeout 
      })
      
      // Wait for page to settle
      await this.page.waitForTimeout(2000)
      
      // Check for cookie consent popup first
      await this.handleCookieConsentPopup()
      
      // Check for popup again after navigation (it might appear here)
      await this.handleTopicPopup()
      
      // Step 3: Get the page HTML
      const html = await this.page.content()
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
          
          if (articles.length > 0) break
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
      
      return { items: uniqueArticles, site }

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown scraping error'
      console.error('❌ Husker Extra scraping failed:', errorMessage)
      
      // Keep browser open longer for debugging (only in non-headless mode)
      if (!this.headless) {
        console.log('🔍 Browser will remain open for 30 seconds for debugging...')
        console.log('👀 Check the browser window to see what went wrong!')
        await this.page?.waitForTimeout(30000)
      }
      
      site.error = errorMessage
      return { items: [], site }
    } finally {
      // Clean up browser - shorter delay in headless mode for better performance
      const cleanupDelay = this.headless ? 1000 : 5000
      console.log(`🔄 Closing browser in ${cleanupDelay / 1000} seconds...`)
      await new Promise(resolve => setTimeout(resolve, cleanupDelay))
      
      if (this.browser) {
        await this.browser.close()
        console.log('🌐 Browser closed')
      }
    }
  }

  private async loginWithBrowser(): Promise<boolean> {
    if (!this.page) return false

    try {
      console.log(`🔗 Navigating to login page${this.headless ? '' : ' - watch the browser window'}...`)
      await this.page.goto(this.loginUrl, { 
        waitUntil: 'domcontentloaded',
        timeout: this.timeout 
      })
      
      // Wait a bit for any dynamic content, shorter wait in headless mode
      console.log('⏳ Waiting for page to fully load...')
      const loadWaitTime = this.headless ? 2000 : 3000
      await this.page.waitForTimeout(loadWaitTime)
      
      // Check if we hit any blocking or error pages
      const initialUrl = this.page.url()
      const pageTitle = await this.page.title()
      console.log(`📍 Current URL: ${initialUrl}`)
      console.log(`📄 Page title: ${pageTitle}`)
      if (!this.headless) {
        console.log('👀 You should now see the login page in the browser window')
      }
      
      // Check for cookie consent popup first
      await this.handleCookieConsentPopup()
      
      // Check for ReCaptcha presence (after handling cookie popup)
      const recaptchaSelectors = [
        '.g-recaptcha',
        '[data-sitekey]',
        'iframe[src*="recaptcha"]',
        'div[id*="recaptcha"]',
        '.recaptcha-checkbox'
      ]
      
      let recaptchaPresent = false
      for (const selector of recaptchaSelectors) {
        const count = await this.page.locator(selector).count()
        if (count > 0) {
          recaptchaPresent = true
          console.log(`⚠️ ReCaptcha detected using selector: ${selector} (${count} elements)`)
          break
        }
      }
      
      if (recaptchaPresent) {
        // Take screenshot for debugging
        await this.page.screenshot({ path: 'husker-extra-recaptcha.png' })
        console.log('📸 Screenshot saved to husker-extra-recaptcha.png')
        
        // Check if ReCaptcha is solved or needs solving
        const recaptchaChecked = await this.page.locator('.recaptcha-checkbox-checkmark').isVisible().catch(() => false)
        if (!recaptchaChecked) {
          console.log('⚠️ ReCaptcha is present but not solved - this may block login')
          console.log('💡 Consider running in non-headless mode to solve manually, or use alternative authentication')
        }
      }
      
      console.log('📝 Filling in login form...')
      
      // Target the correct login form - look for the "Sign in with your Husker Extra Account" section
      // We need to find the email input within the login form, not the registration form
      
      // Target the specific login email field using the ID provided
      console.log('🔍 Looking for the login email field with id="user-username"...')
      
      let emailInput: Locator | null = null
      let passwordInput: Locator | null = null
      
      // First, try to find the specific field by ID - this should be the most reliable approach
      try {
        emailInput = await this.page.locator('#user-username')
        await emailInput.waitFor({ state: 'visible', timeout: 10000 })
        console.log('✅ Found login email field using ID: #user-username')
        if (!this.headless) {
          console.log('👀 You should see the email field highlighted/filled in the browser window')
        }
      } catch (error) {
        console.log('⚠️ Could not find email field by ID user-username:', error)
        emailInput = null
        
        // Try alternative approaches for the same field
        try {
          // Try using name attribute if the ID doesn't work
          emailInput = await this.page.locator('input[name="user-username"]')
          await emailInput.waitFor({ state: 'visible', timeout: 5000 })
          console.log('✅ Found login email field using name: user-username')
        } catch (error2) {
          console.log('⚠️ Could not find email field by name user-username:', error2)
          emailInput = null
        }
      }
      
      // Fallback: try to find it using the label - look for input associated with label[for="user-username"]
      if (!emailInput) {
        try {
          // Try different approaches to find the input associated with the label
          emailInput = await this.page.locator('label[for="user-username"] + input, label[for="user-username"] ~ input').first()
          
          const isVisible = await emailInput.isVisible({ timeout: 3000 }).catch(() => false)
          if (isVisible) {
            console.log('✅ Found login email field using label approach')
          } else {
            console.log('⚠️ Email field using label approach not found')
            emailInput = null
          }
        } catch (error) {
          console.log('⚠️ Could not find email field by label:', error)
          emailInput = null
        }
      }
      
      // Final fallback: look for email inputs and exclude registration form
      if (!emailInput) {
        console.log('🔍 Trying fallback approach to find login email field...')
        const allEmailInputs = await this.page.locator('input[name="email"], input[type="email"], input[name="username"]').all()
        console.log(`🔍 Found ${allEmailInputs.length} email/username inputs on the page`)
        
        for (let i = 0; i < allEmailInputs.length; i++) {
          const input = allEmailInputs[i]
          
          try {
            // Check if this input is visible
            const isVisible = await input.isVisible()
            if (!isVisible) continue
            
            // Look at the surrounding context to determine if this is the login input
            const inputElement = await input.elementHandle()
            if (!inputElement) continue
            
            // Get the text content of nearby elements to identify the login section
            const nearbyText = await this.page.evaluate((element) => {
              // Look for text within the same form or container
              let container = element.closest('form') || element.closest('div') || element.parentElement
              let attempts = 0
              while (container && attempts < 5) {
                const text = container.textContent || ''
                if (text.toLowerCase().includes('sign in with') || 
                    text.toLowerCase().includes('husker extra account') ||
                    (text.toLowerCase().includes('sign in') && !text.toLowerCase().includes('create'))) {
                  return text
                }
                container = container.parentElement
                attempts++
              }
              return ''
            }, inputElement)
            
            console.log(`🔍 Email input ${i + 1} context: ${nearbyText.substring(0, 100)}...`)
            
            // If this looks like the login section, use this input
            if (nearbyText.toLowerCase().includes('sign in with') || 
                (nearbyText.toLowerCase().includes('sign in') && !nearbyText.toLowerCase().includes('create'))) {
              emailInput = input
              console.log(`✅ Found login email input (input ${i + 1})`)
              break
            }
          } catch (error) {
            console.log(`⚠️ Error checking email input ${i + 1}:`, error)
            continue
          }
        }
      }
      
      // Find password input - should be easier since there's likely only one
      const allPasswordInputs = await this.page.locator('input[name="password"], input[type="password"]').all()
      passwordInput = allPasswordInputs.length > 0 ? allPasswordInputs[0] : null
      
      if (!emailInput || !passwordInput) {
        throw new Error('Could not find email or password input fields')
      }
      
      // At this point, emailInput and passwordInput are guaranteed to be non-null
      // Wait for the email input to be visible and fill it
      await emailInput.waitFor({ state: 'visible', timeout: 10000 })
      const isEmailVisible = await emailInput.isVisible()
      console.log(`🔍 Email input visible: ${isEmailVisible}`)
      
      // Fill in the email field with more human-like behavior
      console.log('📝 Filling email field...')
      await emailInput.clear()
      const fillWaitTime = this.headless ? 100 : 1000
      await this.page.waitForTimeout(fillWaitTime)
      await emailInput.fill(this.credentials.username!)
      await this.page.waitForTimeout(fillWaitTime)
      
      // Fill in the password field
      console.log('📝 Filling password field...')
      await passwordInput.waitFor({ state: 'visible', timeout: 5000 }).catch(() => {})
      await passwordInput.clear()
      await this.page.waitForTimeout(fillWaitTime)
      await passwordInput.fill(this.credentials.password!)
      const submitWaitTime = this.headless ? 500 : 2000 // Longer pause before submit in visible mode
      await this.page.waitForTimeout(submitWaitTime)
      
      console.log('🔑 Submitting login form...')
      
      // Check if ReCaptcha needs to be solved before we can submit
      // Note: Disabling strict ReCaptcha blocking since it may be false positive detection
      if (recaptchaPresent) {
        console.log('⚠️ ReCaptcha-like element detected, but proceeding with login attempt...')
        // Wait briefly for any invisible ReCaptcha to potentially solve itself
        await this.page.waitForTimeout(2000)
      }
      
      // Try to find and click the submit button
      console.log('🔍 Looking for submit button...')
      const submitSelectors = [
        'button[type="submit"]',
        'input[type="submit"]',
        'button:has-text("Sign In")',
        'button:has-text("Login")',
        'button:has-text("Log In")',
        '.login-button',
        '.submit-button',
        '[role="button"]'
      ]
      
      let submitButton = null
      let isSubmitVisible = false
      
      for (const selector of submitSelectors) {
        try {
          submitButton = await this.page.locator(selector).first()
          isSubmitVisible = await submitButton.isVisible({ timeout: 1000 }).catch(() => false)
          if (isSubmitVisible) {
            console.log(`🔍 Submit button found using selector: ${selector}`)
            break
          }
        } catch {
          continue
        }
      }
      
      if (!isSubmitVisible || !submitButton) {
        console.log('⚠️ Submit button not visible, trying alternative approach...')
        // Try pressing Enter on the password field
        await passwordInput.press('Enter')
      } else {
        console.log('🔍 Submit button found and visible, clicking...')
        // Click and wait for either navigation or network to settle
        try {
          await submitButton.click()
          console.log('🖱️ Submit button clicked! Waiting for response...')
          await this.page.waitForTimeout(3000) // Wait to see the response
          await Promise.race([
            this.page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 15000 }).catch(() => {}),
            this.page.waitForTimeout(10000) // Alternative timeout
          ])
        } catch {
          console.log('⚠️ Navigation wait timed out, checking if login succeeded anyway...')
        }
      }
      
      // Wait longer to see what happens after submission
      console.log('⏳ Waiting to see login response...')
      await this.page.waitForTimeout(8000)
      
      const currentUrl = this.page.url()
      console.log(`📍 Current URL after login attempt: ${currentUrl}`)
      
      // Check for error messages on the page first
      const errorMessage = await this.page.textContent('.error, .alert-danger, [class*="error"], .alert, .message').catch(() => null)
      if (errorMessage && errorMessage.trim().length > 0) {
        console.error('❌ Login error message found:', errorMessage.trim())
        // Take screenshot of error state
        await this.page.screenshot({ path: 'husker-extra-login-error.png' })
        console.log('📸 Error screenshot saved to husker-extra-login-error.png')
      }
      
      // Check for ReCaptcha error specifically
      const recaptchaError = await this.page.locator('.g-recaptcha-error, [class*="recaptcha-error"]').count()
      if (recaptchaError > 0) {
        console.error('❌ ReCaptcha error detected - manual intervention may be required')
        await this.page.screenshot({ path: 'husker-extra-recaptcha-error.png' })
        console.log('📸 ReCaptcha error screenshot saved to husker-extra-recaptcha-error.png')
      }
      
      // Check if we're still on the login page (login failed)
      if (currentUrl.includes('/login') || currentUrl.includes('/users/login')) {
        console.log('🔍 Still on login page, checking for login errors...')
        
        // Check for error messages indicating login failure
        const errorSelectors = [
          '.error', '.alert-danger', '[class*="error"]', 
          '.alert', '.message', '.warning',
          '.invalid-feedback', '.field-error'
        ]
        
        let loginError = null
        for (const selector of errorSelectors) {
          try {
            const errorElement = await this.page.locator(selector).first()
            if (await errorElement.isVisible({ timeout: 1000 }).catch(() => false)) {
              const errorText = await errorElement.textContent()
              if (errorText && errorText.trim().length > 0 && 
                  !errorText.toLowerCase().includes('cookie') && // Ignore cookie related messages
                  !errorText.toLowerCase().includes('consent')) {
                loginError = errorText.trim()
                break
              }
            }
          } catch {
            continue
          }
        }
        
        if (loginError) {
          console.error('❌ Login error detected:', loginError)
          return false
        }
        
        // Get all cookies for debugging
        const cookies = await this.page.context().cookies()
        console.log(`🍪 Total cookies: ${cookies.length}`)
        cookies.forEach(c => console.log(`   ${c.name}: ${c.value.substring(0, 20)}...`))
        
        // Check for various types of session cookies
        const hasSessionCookie = cookies.some(c => {
          const name = c.name.toLowerCase()
          return name.includes('session') || 
                 name.includes('auth') ||
                 name.includes('user') ||
                 name.includes('login') ||
                 name.includes('token') ||
                 (name.includes('cookie') && c.value.length > 20) // Most session cookies are longer
        })
        
        if (!hasSessionCookie) {
          console.error('❌ Still on login page and no session cookie found - login likely failed')
          // Take a screenshot for debugging
          await this.page.screenshot({ path: 'husker-extra-login-failed.png' })
          console.log('📸 Login failure screenshot saved to husker-extra-login-failed.png')
          return false
        } else {
          console.log('✅ Session cookies found, proceeding despite being on login page')
        }
      }
      
      // Wait a bit longer for the page to fully load after login redirect
      console.log('⏳ Waiting for page to stabilize after login...')
      await this.page.waitForTimeout(2000)
      
      // Check if we successfully logged in - try DOM detection first
      const isLoggedIn = await this.page.evaluate(() => {
        // Check for common indicators of being logged in
        const logoutLink = document.querySelector('a[href*="logout"]')
        const userIcon = document.querySelector('.user-icon, [class*="user-menu"], [class*="account"]')
        const welcomeText = document.body.textContent?.includes('Welcome,') || document.body.textContent?.includes('Welcome back')
        const logoutText = document.body.textContent?.includes('Logout')
        return !!(logoutLink || userIcon || welcomeText || logoutText)
      })
      
      if (isLoggedIn) {
        console.log('✅ Login successful - DOM indicators found')
        
        // Handle the topic selection popup
        await this.handleTopicPopup()
        
        return true
      }
      
      console.log('⚠️ DOM login indicators not found - checking for session cookies...')
      const cookies = await this.page.context().cookies()
      console.log(`🔍 Total cookies available: ${cookies.length}`)
      
      // Log all cookies for debugging
      cookies.forEach(c => {
        const name = c.name.toLowerCase()
        const isSessionCookie = name.includes('session') || 
                               name.includes('auth') ||
                               name.includes('user') ||
                               name.includes('login') ||
                               name.includes('token') ||
                               (name.includes('cookie') && c.value.length > 20)
        console.log(`   ${c.name}: ${isSessionCookie ? '✅ SESSION' : '❌ regular'} (${c.value.length} chars)`)
      })
      
      const hasSessionCookie = cookies.some(c => {
        const name = c.name.toLowerCase()
        return name.includes('session') || 
               name.includes('auth') ||
               name.includes('user') ||
               name.includes('login') ||
               name.includes('token') ||
               (name.includes('cookie') && c.value.length > 20)
      })
      
      if (hasSessionCookie) {
        console.log('✅ Session cookie found - login successful via cookie detection')
        
        // Handle the topic selection popup
        await this.handleTopicPopup()
        
        return true
      }
      
      // Final fallback: try to navigate to the main page and see if we get redirected back to login
      console.log('🔄 Final fallback: testing navigation to main page...')
      try {
        const beforeUrl = this.page.url()
        await this.page.goto(this.contentUrl, { 
          waitUntil: 'domcontentloaded',
          timeout: 10000 
        })
        await this.page.waitForTimeout(3000)
        const afterUrl = this.page.url()
        
        console.log(`📍 Before navigation: ${beforeUrl}`)
        console.log(`📍 After navigation: ${afterUrl}`)
        
        // If we're not redirected back to login, assume login was successful
        if (!afterUrl.includes('/login') && !afterUrl.includes('/users/login')) {
          console.log('✅ Login successful - able to access main page without redirect to login')
          
          // Handle the topic selection popup
          await this.handleTopicPopup()
          
          return true
        } else {
          console.log('❌ Redirected back to login page - login failed')
          return false
        }
      } catch (error) {
        console.log('❌ Navigation test failed:', error)
        return false
      }

    } catch (error) {
      console.error('❌ Login error:', error)
      
      // Take a screenshot for debugging
      if (this.page) {
        try {
          await this.page.screenshot({ path: 'husker-extra-login-error.png' })
          console.log('📸 Screenshot saved to husker-extra-login-error.png')
        } catch {
          // Ignore screenshot errors
        }
      }
      
      return false
    }
  }

  private async handleCookieConsentPopup(): Promise<void> {
    if (!this.page) return

    try {
      console.log(`🍪 Checking for cookie consent popup${this.headless ? '' : ' - look for popup in browser window'}...`)
      
      // Wait a bit for popup to appear
      await this.page.waitForTimeout(3000)
      
      // Look for "Deny Non-Essential" button with various possible selectors
      const denyButtonSelectors = [
        'button:has-text("Deny Non-Essential")',
        'button:has-text("Deny")',
        'a:has-text("Deny Non-Essential")',
        'button:text("Deny Non-Essential")',
        'button:text-is("Deny Non-Essential")',
        'button:text-matches("Deny Non-Essential", "i")',
        '[aria-label*="Deny"]',
        '[title*="Deny"]',
        '.deny-button',
        '.cookie-deny'
      ]
      
      for (const selector of denyButtonSelectors) {
        try {
          const button = this.page.locator(selector).first()
          const isVisible = await button.isVisible({ timeout: 2000 }).catch(() => false)
          
          if (isVisible) {
            console.log('🍪 Cookie consent popup detected - clicking "Deny Non-Essential"...')
            await button.click()
            await this.page.waitForTimeout(1000)
            console.log('✅ Cookie popup dismissed')
            return
          }
        } catch {
          // Continue to next selector
        }
      }
      
      console.log('ℹ️ No cookie consent popup detected, continuing...')
      
    } catch (error) {
      console.log('⚠️ Error handling cookie popup (probably not present):', error)
    }
  }

  private async handleTopicPopup(): Promise<void> {
    if (!this.page) return

    try {
      console.log('🔍 Checking for topic selection popup...')
      
      // Wait a bit for popup to appear
      await this.page.waitForTimeout(2000)
      
      // Look for "Later" button with various possible selectors
      const laterButtonSelectors = [
        'button:has-text("Later")',
        'a:has-text("Later")',
        '[class*="later"]',
        'button:text("Later")',
        'button:text-is("Later")',
        'button:text-matches("Later", "i")'
      ]
      
      for (const selector of laterButtonSelectors) {
        try {
          const button = this.page.locator(selector).first()
          const isVisible = await button.isVisible({ timeout: 2000 }).catch(() => false)
          
          if (isVisible) {
            console.log('📋 Topic selection popup detected - clicking "Later"...')
            await button.click()
            await this.page.waitForTimeout(1000)
            console.log('✅ Popup dismissed')
            return
          }
        } catch {
          // Continue to next selector
        }
      }
      
      console.log('ℹ️ No popup detected, continuing...')
      
    } catch (error) {
      console.log('⚠️ Error handling popup (probably not present):', error)
    }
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
      publishedAt = new Date()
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
}

