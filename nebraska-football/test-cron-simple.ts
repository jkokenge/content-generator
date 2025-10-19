// Simple test to isolate the cron environment issue
import { chromium } from 'playwright'

async function testBrowserLaunch() {
  console.log('🧪 Testing browser launch in cron-like environment...')
  console.log('Environment:', {
    NODE_ENV: process.env.NODE_ENV,
    HEADLESS: process.env.HEADLESS,
    platform: process.platform,
    cwd: process.cwd()
  })

  try {
    console.log('🔧 Launching browser...')
    const browser = await chromium.launch({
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
    
    console.log('✅ Browser launched successfully')
    
    const page = await browser.newPage()
    console.log('✅ Page created successfully')
    
    await page.goto('https://huskerextra.com/users/login/')
    console.log('✅ Navigated to login page')
    
    const title = await page.title()
    console.log('✅ Page title:', title)
    
    await browser.close()
    console.log('✅ Browser closed successfully')
    
  } catch (error) {
    console.error('❌ Browser test failed:', error)
  }
}

testBrowserLaunch()
