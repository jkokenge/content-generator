import Anthropic from '@anthropic-ai/sdk'
import { ContentItem } from './fetcher'

export class NebraskaSummarizer {
  private anthropic: Anthropic
  
  constructor() {
    this.anthropic = new Anthropic({
      apiKey: process.env.ANTHROPIC_API_KEY!
    })
  }
  
  async generateWeeklyDigest(content: ContentItem[]): Promise<string> {
    const contentSummary = this.prepareContentForAI(content)
    const fetchDate = new Date().toLocaleDateString('en-US', { 
      weekday: 'long', 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric' 
    })
    
    const prompt = 'You are creating a weekly Nebraska Cornhuskers football newsletter for passionate fans.\n\n' +
      'Here\'s this week\'s content from ' + content.length + ' sources (fetched on ' + fetchDate + '):\n\n' +
      contentSummary + '\n\n' +
      'Create a newsletter with these sections:\n' +
      '1. HEADLINE STORY - The biggest Nebraska football news this week\n' +
      '2. THE MATT RHULE REPORT - Updates from the head coach\n' +
      '3. INJURY/ROSTER UPDATE - Player availability and depth chart changes\n' +
      '4. RECRUITING CORNER - Commits, visits, and transfer portal news\n' +
      '5. GAME RECAP or PREVIEW - Depending on the week\n' +
      '6. FAN PULSE - Sentiment from message boards and social media\n' +
      '7. QUICK HITS - Bullet points of other important news\n' +
      '8. LOOKING AHEAD - What to watch for next week\n\n' +
      'IMPORTANT: For each story or piece of information you mention, ALWAYS include:\n' +
      '- A link to the source article using markdown format: [Source Name](URL)\n' +
      '- The publication date in parentheses after the link\n' +
      '- Example: "According to [Husker247](https://example.com) (Dec 15, 2024)..."\n\n' +
      'Make it engaging, informative, and written for die-hard Husker fans who want ALL the details.\n' +
      'Include specific names, stats, and quotes when available.\n' +
      'For each story, generate a small summary of the story.\n' +
      'End with "GO BIG RED!"\n\n' +
      'From the content, generate a friendly, corny, Husker joke of the week.\n'
      'Format in Markdown for email.'
    
    try {
      const response = await this.anthropic.messages.create({
        model: 'claude-sonnet-4-20250514',
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 2500
      })
      
      const responseContent = response.content[0]
      if ('text' in responseContent) {
        return responseContent.text
      }
      
      console.error('Unexpected response structure:', responseContent)
      return this.fallbackSummary(content)
      
    } catch (error) {
      console.error('AI summarization failed:', error)
      return this.fallbackSummary(content)
    }
  }
  
  private prepareContentForAI(content: ContentItem[]): string {
    const topContent = content.slice(0, 30)
    
    const items = []
    for (const item of topContent) {
      items.push(
        'SOURCE: ' + item.source + '\n' +
        'IMPORTANCE: ' + item.importance + '\n' +
        'DATE: ' + item.publishedAt.toLocaleDateString() + '\n' +
        'TITLE: ' + item.title + '\n' +
        'CONTENT: ' + item.content.substring(0, 300) + '...\n' +
        'URL: ' + item.url + '\n' +
        '---'
      )
    }
    
    return items.join('\n')
  }
  
  private fallbackSummary(content: ContentItem[]): string {
    const high = content.filter(c => c.importance === 'high')
    const medium = content.filter(c => c.importance === 'medium')
    const fetchDate = new Date().toLocaleDateString('en-US', { 
      weekday: 'long', 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric' 
    })
    
    let summary = '# Nebraska Football Weekly Digest\n\n'
    summary += '*Content fetched on ' + fetchDate + '*\n\n'
    summary += '## Top Stories\n\n'
    
    for (let i = 0; i < Math.min(5, high.length); i++) {
      const item = high[i]
      summary += '### ' + item.title + '\n'
      summary += '*Source: [' + item.source + '](' + item.url + ') - ' + item.publishedAt.toLocaleDateString() + '*\n\n'
      summary += item.content.substring(0, 200) + '...\n\n'
      summary += '[Read full article](' + item.url + ')\n\n'
    }
    
    summary += '## Other News\n\n'
    
    for (let i = 0; i < Math.min(10, medium.length); i++) {
      const item = medium[i]
      summary += '- **[' + item.title + '](' + item.url + ')** - ' + item.source + ' (' + item.publishedAt.toLocaleDateString() + ')\n'
    }
    
    summary += '\n---\n'
    summary += '*Generated from ' + content.length + ' sources*\n\n'
    summary += '**GO BIG RED!**'
    
    return summary
  }
}