'use client'

import { useState } from 'react'

export default function NebraskaFootball() {
  const [loading, setLoading] = useState(false)
  const [newsletter, setNewsletter] = useState('')
  const [sources, setSources] = useState([])
  
  async function generateNewsletter() {
    setLoading(true)
    try {
      const response = await fetch('/api/nebraska')
      const data = await response.json()
      
      setNewsletter(data.newsletter)
      setSources(data.sources)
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
          <h2 className="text-xl font-bold mb-4">Generate This Week's Digest</h2>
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
          <div className="bg-white rounded-lg shadow-lg p-6">
            <h3 className="text-lg font-bold mb-4">
              Sources Analyzed ({sources.length})
            </h3>
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {sources.map((source: any, i: number) => (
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
      </div>
    </div>
  )
}