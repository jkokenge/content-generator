import { NextResponse } from 'next/server'
import { chromium } from 'playwright'

export const maxDuration = 60 // 1 minute max execution time

export async function GET() {
  try {
    console.log('🧪 Testing browser launch in API route context...')
    console.log('Environment:', {
      NODE_ENV: process.env.NODE_ENV,
      HEADLESS: process.env.HEADLESS,
      platform: process.platform,
      cwd: process.cwd()
    })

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
    
    return NextResponse.json({
      success: true,
      title,
      message: 'Browser test completed successfully'
    })
    
  } catch (error) {
    console.error('❌ Browser test failed:', error)
    return NextResponse.json(
      { 
        error: 'Browser test failed', 
        message: error instanceof Error ? error.message : 'Unknown error' 
      },
      { status: 500 }
    )
  }
}
