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
    // Group content by importance
    const highPriority = content.filter(c => c.importance === 'high')
    const mediumPriority = content.filter(c => c.importance === 'medium')
    const lowPriority = content.filter(c => c.importance === 'low')
    
    // Create content summary for AI
    const contentSummary = this.prepareContentForAI(content)
    
    const prompt = `
    You are creating a weekly Nebraska Cornhuskers football newsletter for passionate fans.
    
    Here's this week's content from ${content.length} sources:
    
    ${contentSummary}
    
    Create a newsletter with these sections:
    1. HEADLINE STORY - The biggest Nebraska football news this week
    2. THE MATT RHULE REPORT - Updates from the head coach
    3. INJURY/ROSTER UPDATE - Player availability and depth chart changes  
    4. RECRUITING CORNER - Commits, visits, and transfer portal news
    5. GAME RECAP or PREVIEW - Depending on the week
    6. FAN PULSE - Sentiment from message boards and social media
    7. QUICK HITS - Bullet points of other important news
    8. LOOKING AHEAD - What to watch for next week
    
    Make it engaging, informative, and written for die-hard Husker fans who want ALL the details.
    Include specific names, stats, and quotes when available.
    End with "GO BIG RED!"
    
    Format in Markdown for email.
    `
    
    try {
      const response = await this.anthropic.messages.create({
        model: 'claude-3-haiku-20240307', // Cheaper model for simple summaries
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 2500
      })
      
      return response.content[0].text
    } catch (error) {
      console.error('AI summarization failed:', error)
      return this.fallbackSummary(content)
    }
  }
  
  private prepareContentForAI(content: ContentItem[]): string {
    // Limit to top 30 items to stay within token limits
    const topContent = content.slice(0, 30)
    
    return topContent.map(item => `
    SOURCE: ${item.source}
    IMPORTANCE: ${item.importance}
    DATE: ${item.publishedAt.toLocaleDateString()}
    TITLE: ${item.title}
    CONTENT: ${item.content.substring(0, 300)}...
    URL: ${item.url}
    ---
    `).join('\n')
  }
  
  private fallbackSummary(content: ContentItem[]): string {
    // Simple fallback if AI fails
    const high = content.filter(c => c.importance === 'high')
    const medium = content.filter(c => c.importance === 'medium')
    
    return `
# Nebraska Football Weekly Digest

## Top Stories

${high.slice(0, 5).map(item => `
### ${item.title}
*Source: ${item.source} - ${item.publishedAt.toLocaleDateString()}*

${item.content.substring(0, 200)}...

[Read more](${item.url})
`).join('\n')}

## Other News

${medium.slice(0, 10).map(item => 
  `- **${item.title}** (${item.source})`
).join('\n')}

---
*Generated from ${content.length} sources*

**GO BIG RED!**
    `
  }
}