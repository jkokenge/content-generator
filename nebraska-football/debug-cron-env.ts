// Debug script to test environment differences between cron and direct execution
import { HuskerExtraPlaywrightScraper } from './src/lib/husker-extra-playwright-scraper'

async function debugCronEnvironment() {
  console.log('🔍 Environment Debug Information:')
  console.log('NODE_ENV:', process.env.NODE_ENV)
  console.log('HEADLESS:', process.env.HEADLESS)
  console.log('HUSKER_EXTRA_USERNAME:', process.env.HUSKER_EXTRA_USERNAME || 'NOT SET')
  console.log('HUSKER_EXTRA_PASSWORD:', process.env.HUSKER_EXTRA_PASSWORD || 'NOT SET')
  console.log('Platform:', process.platform)
  console.log('Node version:', process.version)
  console.log('Current working directory:', process.cwd())
  console.log('')

  // Test the scraper with the same settings as cron (headless: true)
  console.log('🧪 Testing Husker Extra scraper in CRON mode (headless: true)...')
  
  const scraper = new HuskerExtraPlaywrightScraper(true)
  
  try {
    const result = await scraper.scrapeContent()
    console.log('\n📊 CRON MODE RESULTS:')
    console.log(`Status: ${result.site.status}`)
    console.log(`Items found: ${result.site.itemsCount}`)
    if (result.site.error) {
      console.log(`Error: ${result.site.error}`)
    }
  } catch (error) {
    console.error('❌ CRON MODE FAILED:', error)
  }
}

debugCronEnvironment()
