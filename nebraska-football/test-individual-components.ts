// Individual component test script
// Run with: npx tsx test-individual-components.ts [component]

import { NebraskaContentFetcher } from './src/lib/fetcher'
import { HuskerExtraPlaywrightScraper } from './src/lib/husker-extra-playwright-scraper'
import { SIScraper } from './src/lib/si-scraper'

async function testFetcher() {
  console.log('🧪 Testing NebraskaContentFetcher...')
  
  const fetcher = new NebraskaContentFetcher()
  
  // Test date range
  const dateRange = fetcher.getCurrentDateRange()
  console.log(`📅 Date range: ${dateRange.start.toDateString()} to ${dateRange.end.toDateString()}`)
  
  // Test full content fetching
  console.log('🌐 Fetching content from all sources...')
  const result = await fetcher.fetchAllContentWithSites()
  
  console.log(`\n📊 RESULTS:`)
  console.log(`Total articles: ${result.content.length}`)
  console.log(`Sites processed: ${result.fetchedSites.length}`)
  
  result.fetchedSites.forEach(site => {
    console.log(`  ${site.name}: ${site.status} (${site.itemsCount} items)`)
    if (site.error) {
      console.log(`    Error: ${site.error}`)
    }
  })
  
  if (result.content.length > 0) {
    console.log(`\n📰 SAMPLE ARTICLES:`)
    result.content.slice(0, 5).forEach((item, index) => {
      console.log(`\n${index + 1}. ${item.title}`)
      console.log(`   Source: ${item.source}`)
      console.log(`   Date: ${item.publishedAt.toLocaleDateString()}`)
      console.log(`   Importance: ${item.importance}`)
      console.log(`   URL: ${item.url}`)
      if (item.content) {
        console.log(`   Content: ${item.content.substring(0, 100)}...`)
      }
    })
  }
}

async function testHuskerExtraScraper(headless: boolean = true) {
  console.log('🧪 Testing HuskerExtraPlaywrightScraper...')
  console.log(`🔧 Mode: ${headless ? 'HEADLESS' : 'VISIBLE'}`)
  
  const scraper = new HuskerExtraPlaywrightScraper(headless)
  const result = await scraper.scrapeContent()
  
  console.log(`\n📊 RESULTS:`)
  console.log(`Status: ${result.site.status}`)
  console.log(`Articles found: ${result.site.itemsCount}`)
  
  if (result.site.error) {
    console.log(`Error: ${result.site.error}`)
  }
  
  if (result.items.length > 0) {
    console.log(`\n📰 SAMPLE ARTICLES:`)
    result.items.slice(0, 3).forEach((item, index) => {
      console.log(`\n${index + 1}. ${item.title}`)
      console.log(`   Date: ${item.publishedAt.toLocaleDateString()}`)
      console.log(`   Importance: ${item.importance}`)
      console.log(`   URL: ${item.url}`)
      if (item.content) {
        console.log(`   Content: ${item.content.substring(0, 100)}...`)
      }
    })
  }
}

async function testSIScraper() {
  console.log('🧪 Testing SIScraper...')
  
  const scraper = new SIScraper()
  const result = await scraper.scrapeContent()
  
  console.log(`\n📊 RESULTS:`)
  console.log(`Status: ${result.site.status}`)
  console.log(`Articles found: ${result.site.itemsCount}`)
  
  if (result.site.error) {
    console.log(`Error: ${result.site.error}`)
  }
  
  if (result.items.length > 0) {
    console.log(`\n📰 SAMPLE ARTICLES:`)
    result.items.slice(0, 3).forEach((item, index) => {
      console.log(`\n${index + 1}. ${item.title}`)
      console.log(`   Date: ${item.publishedAt.toLocaleDateString()}`)
      console.log(`   Importance: ${item.importance}`)
      console.log(`   URL: ${item.url}`)
      console.log(`   Content: ${item.content.substring(0, 100)}...`)
    })
  }
}

async function main() {
  const args = process.argv.slice(2)
  const component = args[0]?.toLowerCase()
  const headless = args.includes('--headless') || args.includes('-h')
  
  console.log('🧪 Nebraska Football Content Fetcher - Individual Component Tests')
  console.log('='.repeat(70))
  
  try {
    switch (component) {
      case 'fetcher':
        await testFetcher()
        break
      case 'husker':
        await testHuskerExtraScraper(headless)
        break
      case 'si':
        await testSIScraper()
        break
      default:
        console.log('Available components:')
        console.log('  fetcher  - Test the main content fetcher')
        console.log('  husker   - Test Husker Extra scraper')
        console.log('  si       - Test SI scraper')
        console.log('\nUsage: npx tsx test-individual-components.ts [component] [--headless]')
        console.log('\nExamples:')
        console.log('  npx tsx test-individual-components.ts fetcher')
        console.log('  npx tsx test-individual-components.ts husker --headless')
        console.log('  npx tsx test-individual-components.ts si')
        break
    }
  } catch (error) {
    console.error('❌ Test failed:', error)
    process.exit(1)
  }
}

if (require.main === module) {
  main()
}

export { testFetcher, testHuskerExtraScraper, testSIScraper }
