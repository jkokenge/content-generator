import { promises as fs } from 'fs'
import path from 'path'
import { ContentItem } from './fetcher'

export interface CachedData {
  content: ContentItem[]
  lastUpdated: string
  sources: {
    name: string
    status: string
    itemsCount: number
    error?: string
  }[]
}

const CACHE_DIR = path.join(process.cwd(), '.cache')
const CACHE_FILE = path.join(CACHE_DIR, 'nebraska-content.json')

export class ContentCache {
  // Ensure cache directory exists
  private async ensureCacheDir(): Promise<void> {
    try {
      await fs.mkdir(CACHE_DIR, { recursive: true })
    } catch (error) {
      console.error('Error creating cache directory:', error)
    }
  }

  // Write content to cache
  async set(data: CachedData): Promise<void> {
    try {
      await this.ensureCacheDir()
      
      const jsonData = JSON.stringify(data, null, 2)
      await fs.writeFile(CACHE_FILE, jsonData, 'utf-8')
      
      console.log(`✅ Cache updated: ${data.content.length} items from ${data.sources.length} sources`)
    } catch (error) {
      console.error('❌ Error writing to cache:', error)
      throw error
    }
  }

  // Read content from cache
  async get(): Promise<CachedData | null> {
    try {
      const data = await fs.readFile(CACHE_FILE, 'utf-8')
      const parsed = JSON.parse(data) as CachedData
      
      // Convert date strings back to Date objects
      parsed.content = parsed.content.map((item) => ({
        ...item,
        publishedAt: new Date(item.publishedAt)
      }))
      
      return parsed
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        console.log('ℹ️ Cache file not found')
        return null
      }
      console.error('❌ Error reading cache:', error)
      return null
    }
  }

  // Check if cache exists and is fresh (less than X hours old)
  async isFresh(maxAgeHours: number = 1): Promise<boolean> {
    try {
      const cached = await this.get()
      if (!cached) return false

      const lastUpdated = new Date(cached.lastUpdated)
      const now = new Date()
      const ageHours = (now.getTime() - lastUpdated.getTime()) / (1000 * 60 * 60)

      return ageHours < maxAgeHours
    } catch {
      return false
    }
  }

  // Get cache age in minutes
  async getAgeMinutes(): Promise<number | null> {
    try {
      const cached = await this.get()
      if (!cached) return null

      const lastUpdated = new Date(cached.lastUpdated)
      const now = new Date()
      return (now.getTime() - lastUpdated.getTime()) / (1000 * 60)
    } catch {
      return null
    }
  }
}

export const contentCache = new ContentCache()

