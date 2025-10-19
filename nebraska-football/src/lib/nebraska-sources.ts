// All the best Nebraska football sources in one place
export const NEBRASKA_SOURCES = {
  // RSS Feeds - These are FREE and don't need API keys
  rssFeeds: [
    // Note: SI - Nebraska is now handled by web scraper (si-scraper.ts)
    // instead of RSS feed due to lack of viable RSS
    
    // Re-enable these RSS feeds when they become available:
    // {
    //   name: 'Lincoln Journal Star',
    //   url: 'https://journalstar.com/search/?f=rss&t=article&c=sports/huskers&l=50',
    //   priority: 'high'
    // },
    // {
    //   name: 'Hail Varsity',
    //   url: 'https://hailvarsity.com/feed/',
    //   priority: 'high'
    // },
    // {
    //   name: 'Corn Nation SB Nation',
    //   url: 'https://www.cornnation.com/rss',
    //   priority: 'medium'
    // },
    // {
    //   name: 'The Athletic - Nebraska',
    //   url: 'https://theathletic.com/team/nebraska-cornhuskers/?rss=1',
    //   priority: 'high'
    // }
  ],

  // Web Scraping Sources (no RSS available)
  scrapedSources: [
    {
      name: 'SI - Nebraska',
      url: 'https://www.si.com/college/nebraska/football',
      priority: 'high',
      selector: 'article' // CSS selector hint for scraper
    },
    {
      name: 'Husker Extra',
      url: 'https://huskerextra.com',
      priority: 'high',
      requiresAuth: true // Requires paid subscription
    }
  ],

  // Twitter Accounts to Monitor (when you add Twitter API)
  // twitterAccounts: [
  //   '@HuskerFBNation',  // Official account
  //   '@sean_callahan',   // Husker247 insider
  //   '@swmckewonOWH',    // Omaha World-Herald
  //   '@EvanBlandOWH',    // OWH Huskers beat
  //   '@ParkerGabriel_',  // Journal Star
  //   '@TomShatelOWH',    // OWH columnist
  //   '@GBRosenthal',     // The Athletic
  //   '@LaurenLapka',     // Broadcast reporter
  //   '@MitchSherman',    // The Athletic/Action Network
  //   '@RobinWashut',     // Inside Nebraska
  //   '@BrianChristophers' // 247Sports
  // ],

  // Reddit Monitoring
  // subreddits: [
  //   'Huskers',
  //   'CFB' // Filter for Nebraska content
  // ],

  // YouTube Channels
  // youtubeChannels: [
  //   'HuskerOnline Video', 
  //   'Nebraska Huskers',
  //   'Big Ten Network',
  //   'Husker Football'
  // ],

  // Key People to Track
  keyPeople: [
    'Matt Rhule',        // Head Coach
    'Dylan Raiola',      // QB
  ],

  // Important Hashtags
  // hashtags: [
  //   '#GBR',
  //   '#Huskers',
  //   '#InRhuleWeTrust',
  //   '#HuskerNation',
  //   '#BigRed'
  // ]
}

// Content filtering keywords
export const CONTENT_FILTERS = {
  mustInclude: [
    'nebraska', 'husker', 'cornhusker', 'matt rhule', 
    'memorial stadium', 'lincoln', 'big red'
  ],
  
  highPriority: [
    'injury report', 'depth chart', 'recruiting', 'commit',
    'transfer portal', 'game recap', 'press conference',
    'starting lineup', 'score'
  ],
  
  exclude: [
    'basketball', 'volleyball', 'baseball' // Focus on football only
  ]
}