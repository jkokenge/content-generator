// Test script for the Husker Extra Playwright scraper
// Run with: npx tsx test-husker-extra-playwright.ts

import { HuskerExtraPlaywrightScraper } from './src/lib/husker-extra-playwright-scraper'

async function testHuskerExtraPlaywrightScraper(headless: boolean = false) {
  console.log('🧪 Testing Husker Extra Playwright scraper...')
  console.log('⏱️  Note: This may take 30-60 seconds due to browser automation')
  
  if (headless) {
    console.log('🔧 Running in HEADLESS mode (for CI/production testing)')
  } else {
    console.log('👀 BROWSER WINDOW will open - you can watch the login process!')
    console.log('🔍 Watch for: cookie popup → form filling → submit button click → response')
  }
  
  const scraper = new HuskerExtraPlaywrightScraper(headless)
  
  try {
    const result = await scraper.scrapeContent()
    
    console.log('\n📊 SCRAPING RESULTS:')
    console.log(`Status: ${result.site.status}`)
    console.log(`Items found: ${result.site.itemsCount}`)
    
    if (result.site.error) {
      console.log(`Error: ${result.site.error}`)
    }
    
    if (result.items.length > 0) {
      console.log('\n📰 SAMPLE ARTICLES:')
      result.items.slice(0, 5).forEach((item, index) => {
        console.log(`\n${index + 1}. ${item.title}`)
        console.log(`   Source: ${item.source}`)
        console.log(`   Date: ${item.publishedAt.toLocaleDateString()}`)
        console.log(`   Importance: ${item.importance}`)
        console.log(`   URL: ${item.url}`)
        if (item.content) {
          console.log(`   Content preview: ${item.content.substring(0, 100)}...`)
        }
      })
    }
    
    console.log('\n✅ Test completed!')
    
  } catch (error) {
    console.error('❌ Test failed:', error)
  }
}

// Only run if this file is executed directly
if (require.main === module) {
  // Check command line arguments for headless mode
  const args = process.argv.slice(2)
  const headless = args.includes('--headless') || args.includes('-h')
  
  testHuskerExtraPlaywrightScraper(headless)
}

export { testHuskerExtraPlaywrightScraper }

