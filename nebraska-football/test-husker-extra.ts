// Test script for the Husker Extra scraper
// Run with: npx tsx test-husker-extra.ts

import { HuskerExtraScraper } from './src/lib/husker-extra-scraper'

async function testHuskerExtraScraper() {
  console.log('🧪 Testing Husker Extra scraper...')
  
  const scraper = new HuskerExtraScraper()
  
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
  testHuskerExtraScraper()
}

export { testHuskerExtraScraper }
