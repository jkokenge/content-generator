import { NextResponse } from 'next/server'
import { chromium } from 'playwright'

export const maxDuration = 120 // 2 minutes max execution time

export async function GET() {
  let browser = null
  let page = null
  
  try {
    console.log('🔍 Debugging Husker Extra login process in API context...')
    
    // Launch browser with same settings as scraper
    browser = await chromium.launch({
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu',
        '--disable-web-security',
        '--disable-features=VizDisplayCompositor'
      ]
    })
    
    page = await browser.newPage()
    
    // Navigate to login page
    console.log('🔗 Navigating to login page...')
    await page.goto('https://huskerextra.com/users/login/', { 
      waitUntil: 'domcontentloaded',
      timeout: 30000 
    })
    
    console.log('⏳ Waiting for page to load...')
    await page.waitForTimeout(3000)
    
    const initialUrl = page.url()
    const pageTitle = await page.title()
    console.log(`📍 Current URL: ${initialUrl}`)
    console.log(`📄 Page title: ${pageTitle}`)
    
    // Check for ReCaptcha
    const recaptchaCount = await page.locator('.g-recaptcha').count()
    console.log(`🤖 ReCaptcha elements found: ${recaptchaCount}`)
    
    // Fill login form
    console.log('📝 Filling login form...')
    await page.fill('#user-username', 'jkokenge@gmail.com')
    await page.fill('#user-password', '84$O5!N*@iq4')
    
    // Submit form
    console.log('🔑 Submitting login form...')
    await page.click('button:has-text("Sign In")')
    
    // Wait for response
    console.log('⏳ Waiting for login response...')
    await page.waitForTimeout(5000)
    
    const afterUrl = page.url()
    const afterTitle = await page.title()
    console.log(`📍 URL after login: ${afterUrl}`)
    console.log(`📄 Title after login: ${afterTitle}`)
    
    // Check cookies
    const cookies = await page.context().cookies()
    console.log(`🍪 Total cookies: ${cookies.length}`)
    
    const sessionCookies = cookies.filter(c => {
      const name = c.name.toLowerCase()
      return name.includes('session') || 
             name.includes('auth') ||
             name.includes('user') ||
             name.includes('login') ||
             name.includes('token') ||
             (name.includes('cookie') && c.value.length > 20)
    })
    
    console.log(`🔐 Session cookies found: ${sessionCookies.length}`)
    sessionCookies.forEach(c => console.log(`   ${c.name}: ${c.value.substring(0, 20)}...`))
    
    // Check for login success indicators
    const hasLoginSuccess = afterUrl !== initialUrl || sessionCookies.length > 0
    console.log(`✅ Login success detected: ${hasLoginSuccess}`)
    
    return NextResponse.json({
      success: true,
      initialUrl,
      afterUrl,
      pageTitle,
      afterTitle,
      totalCookies: cookies.length,
      sessionCookies: sessionCookies.length,
      loginSuccess: hasLoginSuccess,
      recaptchaFound: recaptchaCount > 0
    })
    
  } catch (error) {
    console.error('❌ Login debug failed:', error)
    return NextResponse.json(
      { 
        error: 'Login debug failed', 
        message: error instanceof Error ? error.message : 'Unknown error' 
      },
      { status: 500 }
    )
  } finally {
    if (browser) {
      await browser.close()
    }
  }
}
