import type { Metadata } from 'next'
import './globals.css' // We'll create this next

export const metadata: Metadata = {
  title: 'Nebraska Football Intelligence',
  description: 'Your weekly Huskers digest from all corners of the internet',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-gray-50">
        {children}
      </body>
    </html>
  )
}