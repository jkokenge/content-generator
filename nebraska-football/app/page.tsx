'use client'

import { useState } from 'react'

export default function NebraskaFootball() {
  const [loading, setLoading] = useState(false)
  const [newsletter, setNewsletter] = useState('')
  const [sources, setSources] = useState([])
  const [fetchedSites, setFetchedSites] = useState([])
  const [rawContent, setRawContent] = useState([])
  
  async function generateNewsletter() {
    setLoading(true)
    try {
      const response = await fetch('/api/nebraska')
      const data = await response.json()
      
      setNewsletter(data.newsletter)
      setSources(data.sources)
      setFetchedSites(data.fetchedSites || [])
      setRawContent(data.rawContent || [])
    } catch (error) {
      console.error('Failed to generate:', error)
    }
    setLoading(false)
  }
  
  return (
    <div className="min-h-screen bg-red-50">
      {/* Header */}
      <div className="bg-red-600 text-white p-8">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-4xl font-bold mb-2">
            🌽 Nebraska Football Intelligence
          </h1>
          <p className="text-red-100">
            Your weekly Huskers digest from all corners of the internet
          </p>
        </div>
      </div>
      
      {/* Main Content */}
      <div className="max-w-4xl mx-auto p-8">
        {/* Generate Button */}
        <div className="bg-white rounded-lg shadow-lg p-6 mb-8">
          <h2 className="text-xl font-bold mb-4">Generate This Week&apos;s Digest</h2>
          <button
            onClick={generateNewsletter}
            disabled={loading}
            className="w-full bg-red-600 text-white py-3 rounded-lg font-bold hover:bg-red-700 disabled:opacity-50"
          >
            {loading ? '🌽 Gathering Husker News...' : '🏈 Generate Newsletter'}
          </button>
        </div>
        
        {/* Newsletter Preview */}
        {newsletter && (
          <div className="bg-white rounded-lg shadow-lg p-8 mb-8">
            <div className="prose max-w-none">
              <div dangerouslySetInnerHTML={{ 
                __html: newsletter.replace(/\n/g, '<br />') 
              }} />
            </div>
            
            {/* Export Options */}
            <div className="mt-8 pt-8 border-t flex gap-4">
              <button
                onClick={() => {
                  const blob = new Blob([newsletter], { type: 'text/markdown' })
                  const url = URL.createObjectURL(blob)
                  const a = document.createElement('a')
                  a.href = url
                  a.download = `nebraska-football-${new Date().toISOString().split('T')[0]}.md`
                  a.click()
                }}
                className="bg-gray-600 text-white px-4 py-2 rounded"
              >
                📥 Download Markdown
              </button>
              
              <button
                onClick={() => navigator.clipboard.writeText(newsletter)}
                className="bg-gray-600 text-white px-4 py-2 rounded"
              >
                📋 Copy to Clipboard
              </button>
            </div>
          </div>
        )}
        
        {/* Sources List */}
        {sources.length > 0 && (
          <div className="bg-white rounded-lg shadow-lg p-6 mb-8">
            <h3 className="text-lg font-bold mb-4">
              Sources Analyzed ({sources.length})
            </h3>
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {sources.map((source: {
                                        title: string
                                        source: string
                                        importance: string
                                        url: string
                                    }, i: number) => (
                <div key={i} className="border-b pb-2">
                  <div className="flex justify-between items-start">
                    <div className="flex-1">
                      <a 
                        href={source.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 hover:underline font-medium"
                      >
                        {source.title}
                      </a>
                      <div className="text-sm text-gray-500">
                        {source.source}
                        {source.importance === 'high' && 
                          <span className="ml-2 text-red-600 font-bold">⚡ HIGH PRIORITY</span>
                        }
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Fetched Sites List */}
        {fetchedSites.length > 0 && (
          <div className="bg-white rounded-lg shadow-lg p-6">
            <h3 className="text-lg font-bold mb-4">
              Sites Fetched ({fetchedSites.length})
            </h3>
            <div className="space-y-6">
              {fetchedSites.map((site: {
                name: string
                url: string
                status: 'success' | 'error'
                itemsCount: number
                error?: string
              }, i: number) => {
                // Get raw content for this site
                const siteContent = rawContent.filter((item: {
                  title: string
                  content: string
                  url: string
                  source: string
                  publishedAt: string
                  type: string
                  importance: string
                }) => item.source === site.name)
                
                return (
                  <div key={i} className={`border rounded-lg p-4 ${
                    site.status === 'success' ? 'border-green-200 bg-green-50' : 'border-red-200 bg-red-50'
                  }`}>
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="font-medium text-gray-900">{site.name}</h4>
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                        site.status === 'success' 
                          ? 'bg-green-100 text-green-800' 
                          : 'bg-red-100 text-red-800'
                      }`}>
                        {site.status === 'success' ? '✓ Success' : '✗ Error'}
                      </span>
                    </div>
                    
                    <div className="text-sm text-gray-600 mb-2">
                      <a 
                        href={site.url} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="text-blue-600 hover:underline break-all"
                      >
                        {site.url}
                      </a>
                    </div>
                    
                    {site.status === 'success' ? (
                      <div className="text-sm text-green-700 mb-4">
                        📰 {site.itemsCount} articles fetched
                      </div>
                    ) : (
                      <div className="text-sm text-red-700">
                        ⚠️ {site.error || 'Failed to fetch'}
                      </div>
                    )}

                    {/* Display unsummarized content for this site */}
                    {site.status === 'success' && siteContent.length > 0 && (
                      <div className="mt-4 border-t pt-4">
                        <h5 className="font-medium text-gray-800 mb-3">Unsummarized Content:</h5>
                        <div className="space-y-3 max-h-96 overflow-y-auto">
                          {siteContent.map((item: {
                            title: string
                            content: string
                            url: string
                            source: string
                            publishedAt: string
                            type: string
                            importance: string
                          }, itemIndex: number) => (
                            <div key={itemIndex} className="bg-white border rounded p-3 text-sm">
                              <div className="flex items-start justify-between mb-2">
                                <a 
                                  href={item.url} 
                                  target="_blank" 
                                  rel="noopener noreferrer"
                                  className="text-blue-600 hover:underline font-medium flex-1 mr-2"
                                >
                                  {item.title}
                                </a>
                                <span className={`px-2 py-1 rounded text-xs font-medium ${
                                  item.importance === 'high' 
                                    ? 'bg-red-100 text-red-800' 
                                    : item.importance === 'medium'
                                    ? 'bg-yellow-100 text-yellow-800'
                                    : 'bg-gray-100 text-gray-800'
                                }`}>
                                  {item.importance}
                                </span>
                              </div>
                              <div className="text-gray-600 text-xs mb-2">
                                Published: {new Date(item.publishedAt).toLocaleDateString()}
                              </div>
                              <div className="text-gray-700 text-xs leading-relaxed">
                                {item.content.substring(0, 200)}...
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}