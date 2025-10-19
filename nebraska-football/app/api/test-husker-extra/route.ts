import { NextResponse } from 'next/server'
import { HuskerExtraPlaywrightScraper } from '@/lib/husker-extra-playwright-scraper'

export const maxDuration = 120 // 2 minutes max execution time

export async function GET() {
  try {
    console.log('🧪 Testing Husker Extra scraper in API route context...')
    console.log('🔍 Environment check - NODE_ENV:', process.env.NODE_ENV)
    console.log('🔍 Environment check - HEADLESS:', process.env.HEADLESS)
    console.log('🔍 Credentials available:', {
      username: !!process.env.HUSKER_EXTRA_USERNAME,
      password: !!process.env.HUSKER_EXTRA_PASSWORD
    })
    
    const scraper = new HuskerExtraPlaywrightScraper(true) // Force headless mode
    const result = await scraper.scrapeContent()
    
    console.log('📊 Husker Extra API test results:')
    console.log(`Status: ${result.site.status}`)
    console.log(`Items found: ${result.site.itemsCount}`)
    if (result.site.error) {
      console.log(`Error: ${result.site.error}`)
    }
    
    return NextResponse.json({
      success: true,
      status: result.site.status,
      itemsCount: result.site.itemsCount,
      error: result.site.error,
      message: 'Husker Extra scraper test completed'
    })
    
  } catch (error) {
    console.error('❌ Husker Extra API test failed:', error)
    return NextResponse.json(
      { 
        error: 'Husker Extra test failed', 
        message: error instanceof Error ? error.message : 'Unknown error' 
      },
      { status: 500 }
    )
  }
}
