import React, { useState, useEffect } from 'react';

interface FeedData {
  locale: string;
  url: string;
  products: string[];
  count: number;
  loading: boolean;
  error: string | null;
}

const FeedDebugger: React.FC = () => {
  const [feeds, setFeeds] = useState<FeedData[]>([]);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const FEED_URLS: Record<string, string> = {
    'AE/EN': 'https://assets.danubehome.com/media/dh-seller/product_feeds/product_feed_ae_en_1.xml',
    'AE/AR': 'https://assets.danubehome.com/media/dh-seller/product_feeds/product_feed_ae_ar_1.xml',
    'OM/EN': 'https://assets.danubehome.com/media/dh-seller/product_feeds/product_feed_om_en_1.xml',
    'OM/AR': 'https://assets.danubehome.com/media/dh-seller/product_feeds/product_feed_om_ar_1.xml',
    'BH/EN': 'https://assets.danubehome.com/media/dh-seller/product_feeds/product_feed_bh_en_1.xml',
    'BH/AR': 'https://assets.danubehome.com/media/dh-seller/product_feeds/product_feed_bh_ar_1.xml',
  };

  const parseXMLFeed = (xmlText: string): string[] => {
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(xmlText, 'text/xml');
    const items = xmlDoc.getElementsByTagName('item');
    
    const productIds: string[] = [];
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      
      // Try to get ID from various possible fields
      const gId = item.getElementsByTagNameNS('http://base.google.com/ns/1.0', 'id')[0]?.textContent;
      const gProductId = item.getElementsByTagNameNS('http://base.google.com/ns/1.0', 'product_id')[0]?.textContent;
      const regularId = item.getElementsByTagName('id')[0]?.textContent;
      
      const mainId = gId || gProductId || regularId;
      if (mainId) {
        productIds.push(mainId);
      }
    }
    
    return productIds;
  };

  const fetchFeed = async (locale: string, url: string): Promise<FeedData> => {
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error('Failed to fetch');
      const xmlText = await response.text();
      const productIds = parseXMLFeed(xmlText);
      
      return {
        locale,
        url,
        products: productIds,
        count: productIds.length,
        loading: false,
        error: null
      };
    } catch (err) {
      return {
        locale,
        url,
        products: [],
        count: 0,
        loading: false,
        error: err instanceof Error ? err.message : 'Unknown error'
      };
    }
  };

  const loadAllFeeds = async () => {
    const initialFeeds = Object.entries(FEED_URLS).map(([locale, url]) => ({
      locale,
      url,
      products: [],
      count: 0,
      loading: true,
      error: null
    }));
    
    setFeeds(initialFeeds);

    const results = await Promise.all(
      Object.entries(FEED_URLS).map(([locale, url]) => fetchFeed(locale, url))
    );
    
    setFeeds(results);
  };

  const toggleExpand = (locale: string) => {
    const newExpanded = new Set(expanded);
    if (newExpanded.has(locale)) {
      newExpanded.delete(locale);
    } else {
      newExpanded.add(locale);
    }
    setExpanded(newExpanded);
  };

  const exportAllIds = () => {
    const allIds: string[] = [];
    feeds.forEach(feed => {
      feed.products.forEach(id => {
        allIds.push(`${feed.locale},${id}`);
      });
    });
    
    const csvContent = ['Locale,Product ID', ...allIds].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', 'all_feed_product_ids.csv');
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const searchId = (searchId: string) => {
    const results: { locale: string; id: string }[] = [];
    feeds.forEach(feed => {
      feed.products.forEach(id => {
        if (id === searchId || id.includes(searchId)) {
          results.push({ locale: feed.locale, id });
        }
      });
    });
    return results;
  };

  return (
    <div className="feed-debugger">
      <div className="debugger-header">
        <h2>Feed Product IDs Debugger</h2>
        <button className="btn btn-primary" onClick={loadAllFeeds}>
          Load All Feeds
        </button>
        {feeds.some(f => f.products.length > 0) && (
          <button className="btn btn-secondary" onClick={exportAllIds}>
            Export All IDs (CSV)
          </button>
        )}
      </div>

      <div className="search-section">
        <input
          type="text"
          placeholder="Search for a product ID across all feeds..."
          className="search-input"
          onChange={(e) => {
            const results = searchId(e.target.value);
            if (results.length > 0) {
              console.log('Search results:', results);
            }
          }}
        />
      </div>

      <div className="feeds-list">
        {feeds.map((feed) => (
          <div key={feed.locale} className="feed-item">
            <div className="feed-header" onClick={() => toggleExpand(feed.locale)}>
              <div className="feed-info">
                <span className="feed-locale">{feed.locale}</span>
                <span className="feed-count">
                  {feed.loading ? 'Loading...' : `${feed.count} products`}
                </span>
              </div>
              <span className={`expand-icon ${expanded.has(feed.locale) ? 'expanded' : ''}`}>
                {expanded.has(feed.locale) ? '▼' : '▶'}
              </span>
            </div>

            {feed.error && (
              <div className="feed-error">Error: {feed.error}</div>
            )}

            {expanded.has(feed.locale) && !feed.loading && !feed.error && (
              <div className="feed-products">
                <div className="products-grid">
                  {feed.products.map((id, idx) => (
                    <div key={idx} className="product-id-chip">
                      {id}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="debugger-footer">
        <p>Total products across all feeds: {feeds.reduce((sum, f) => sum + f.count, 0)}</p>
      </div>
    </div>
  );
};

export default FeedDebugger;
