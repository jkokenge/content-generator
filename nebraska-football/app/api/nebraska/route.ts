import { NebraskaContentFetcher } from '../../../src/lib/fetcher'
import { NebraskaSummarizer } from '../../../src/lib/summarizer'

export async function GET() {
  try {
    // Fetch all content
    const fetcher = new NebraskaContentFetcher()
    const { content, fetchedSites } = await fetcher.fetchAllContentWithSites()
    
    // Generate summary
    const summarizer = new NebraskaSummarizer()
    const newsletter = await summarizer.generateWeeklyDigest(content)
    
    return Response.json({
      success: true,
      contentCount: content.length,
      newsletter: newsletter,
      sources: content.map(c => ({  // Removed ": any" here
        title: c.title,
        source: c.source,
        importance: c.importance,
        url: c.url
      })),
      fetchedSites: fetchedSites,
      rawContent: content // Add raw content for debugging
    })
  } catch (error) {
    console.error('API Error:', error)
    return Response.json({ 
      error: 'Failed to generate newsletter',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 })
  }
}