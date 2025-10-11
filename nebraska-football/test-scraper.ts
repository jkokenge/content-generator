// Test script for the SI scraper
// Run with: npx tsx test-scraper.ts

import { SIScraper } from './src/lib/si-scraper'

async function testScraper() {
  console.log('🧪 Testing SI Nebraska scraper...')
  
  const scraper = new SIScraper()
  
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
      result.items.slice(0, 3).forEach((item, index) => {
        console.log(`\n${index + 1}. ${item.title}`)
        console.log(`   Source: ${item.source}`)
        console.log(`   Date: ${item.publishedAt.toLocaleDateString()}`)
        console.log(`   Importance: ${item.importance}`)
        console.log(`   URL: ${item.url}`)
        console.log(`   Content preview: ${item.content.substring(0, 100)}...`)
      })
    }
    
    console.log('\n✅ Test completed!')
    
  } catch (error) {
    console.error('❌ Test failed:', error)
  }
}

// Only run if this file is executed directly
if (require.main === module) {
  testScraper()
}

export { testScraper }
