import React, { useState } from 'react';
import FileUpload from './components/FileUpload';
import ProductFeed from './components/ProductFeed';
import ResultsTable from './components/ResultsTable';
import FeedDebugger from './components/FeedDebugger';
import './App.css';

interface Product {
  productId: string;
  productName?: string;
  referrerUrl?: string;
  locale?: string;
  feedData?: any;
}

function App() {
  const [uploadedProducts, setUploadedProducts] = useState<Product[]>([]);
  const [originalCSVData, setOriginalCSVData] = useState<any[]>([]);
  const [productFeed, setProductFeed] = useState<any[]>([]);
  const [matchedResults, setMatchedResults] = useState<Product[]>([]);
  const [showResults, setShowResults] = useState(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [loadingMessage, setLoadingMessage] = useState<string>('');
  const [filter, setFilter] = useState<'all' | 'matched' | 'unmatched'>('all');
  const [showDebugger, setShowDebugger] = useState(false);

  const handleReset = () => {
    setUploadedProducts([]);
    setOriginalCSVData([]);
    setProductFeed([]);
    setMatchedResults([]);
    setShowResults(false);
    setFilter('all');
  };

  const filteredResults = matchedResults.filter(result => {
    if (filter === 'matched') return result.feedData !== null;
    if (filter === 'unmatched') return result.feedData === null;
    return true;
  });

  const FEED_URLS: Record<string, string> = {
    'AE/EN': 'https://assets.danubehome.com/media/dh-seller/product_feeds/product_feed_ae_en_1.xml',
    'AE/AR': 'https://assets.danubehome.com/media/dh-seller/product_feeds/product_feed_ae_ar_1.xml',
    'OM/EN': 'https://assets.danubehome.com/media/dh-seller/product_feeds/product_feed_om_en_1.xml',
    'OM/AR': 'https://assets.danubehome.com/media/dh-seller/product_feeds/product_feed_om_ar_1.xml',
    'BH/EN': 'https://assets.danubehome.com/media/dh-seller/product_feeds/product_feed_bh_en_1.xml',
    'BH/AR': 'https://assets.danubehome.com/media/dh-seller/product_feeds/product_feed_bh_ar_1.xml',
  };

  const parseXMLFeed = (xmlText: string) => {
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(xmlText, 'text/xml');
    const items = xmlDoc.getElementsByTagName('item');
    
    const products: any[] = [];
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const product: any = {};
      
      const title = item.getElementsByTagName('title')[0]?.textContent;
      if (title) product.title = title;
      
      // Try to get ID from various possible fields
      const gId = item.getElementsByTagNameNS('http://base.google.com/ns/1.0', 'id')[0]?.textContent;
      const gProductId = item.getElementsByTagNameNS('http://base.google.com/ns/1.0', 'product_id')[0]?.textContent;
      const regularId = item.getElementsByTagName('id')[0]?.textContent;
      
      // Store in multiple fields for better matching
      const mainId = gId || gProductId || regularId;
      if (mainId) {
        product.id = mainId;
        product.productId = mainId;
        product.product_id = mainId;
      }
      
      const gElements = item.getElementsByTagNameNS('http://base.google.com/ns/1.0', '*');
      for (let j = 0; j < gElements.length; j++) {
        const elem = gElements[j];
        const tagName = elem.tagName.replace('g:', '');
        if (elem.textContent) {
          product[tagName] = elem.textContent;
        }
      }
      
      const link = item.getElementsByTagName('link')[0]?.textContent;
      if (link) product.link = link;
      
      const description = item.getElementsByTagNameNS('http://base.google.com/ns/1.0', 'description')[0]?.textContent;
      if (description) product.description = description;
      
      if (product.id || product.productId) {
        products.push(product);
      }
    }
    
    return products;
  };

  const fetchFeedByLocale = async (locale: string): Promise<any[]> => {
    const url = FEED_URLS[locale];
    if (!url) return [];
    
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error('Failed to fetch feed');
      const xmlText = await response.text();
      return parseXMLFeed(xmlText);
    } catch (err) {
      console.error(`Error fetching feed for locale ${locale}:`, err);
      return [];
    }
  };

  const handleProductsUpload = (products: Product[], originalData?: any[]) => {
    setUploadedProducts(products);
    if (originalData) {
      setOriginalCSVData(originalData);
    }
  };

  const handleFeedUpload = (feed: any[]) => {
    setProductFeed(feed);
  };

  const handleMatchProducts = async () => {
    setLoading(true);
    setLoadingMessage('Fetching all feeds...');
    
    try {
      // Fetch all feeds
      const allFeeds: any[] = [];
      const feedKeys = Object.keys(FEED_URLS);
      let currentFeed = 0;
      
      for (const key of feedKeys) {
        setLoadingMessage(`Fetching ${key} feed... (${++currentFeed}/${feedKeys.length})`);
        const feed = await fetchFeedByLocale(key);
        allFeeds.push(...feed);
      }
      
      console.log('Total feed items loaded:', allFeeds.length);
      console.log('Sample feed item:', allFeeds[0]);
      console.log('Uploaded products:', uploadedProducts.map(p => ({ id: p.productId, locale: p.locale })));
      
      // Log all unique IDs from feeds for debugging
      const allFeedIds = new Set<string>();
      allFeeds.forEach(item => {
        Object.values(item).forEach(v => {
          if (v && typeof v === 'string' && v.match(/^\d+$/)) {
            allFeedIds.add(v);
          }
        });
      });
      console.log('Total unique numeric IDs in feeds:', allFeedIds.size);
      console.log('Sample feed IDs:', Array.from(allFeedIds).slice(0, 20));
      
      setLoadingMessage('Matching products...');
      
      // Match each product against all feeds
      const matched = uploadedProducts.map(product => {
        const normalizedProductId = String(product.productId).trim().toLowerCase();
        
        const feedItem = allFeeds.find(item => {
          // Get all possible ID values from the feed item
          const allItemValues = Object.values(item).filter(v => v !== null && v !== undefined);
          
          // Check all possible ID fields explicitly
          const ids = [
            item.id,
            item.productId,
            item.product_id,
            item['Product Id'],
            item['Product ID'],
            item.g_id,
            item.g_product_id,
            item.sku,
            item.SKU
          ];
          
          // Normalize and compare each ID
          for (const itemId of ids) {
            if (itemId) {
              const normalizedItemId = String(itemId).trim().toLowerCase();
              if (normalizedItemId === normalizedProductId && normalizedItemId !== '') {
                return true;
              }
              // Also check if the product ID is contained in the item ID or vice versa
              if (normalizedItemId.includes(normalizedProductId) || normalizedProductId.includes(normalizedItemId)) {
                return true;
              }
            }
          }
          
          // Last resort: check if any value in the feed item matches
          for (const val of allItemValues) {
            const normalizedVal = String(val).trim().toLowerCase();
            if (normalizedVal === normalizedProductId && normalizedVal !== '') {
              return true;
            }
          }
          
          return false;
        });
        
        if (!feedItem) {
          console.log('=== UNMATCHED PRODUCT ===');
          console.log('Product ID from file:', product.productId);
          console.log('Normalized:', normalizedProductId);
          console.log('Type:', typeof product.productId);
          console.log('Exists in feed IDs set?', allFeedIds.has(normalizedProductId));
          console.log('Exists in feed IDs set (original)?', allFeedIds.has(String(product.productId)));
          
          // Try to find similar IDs in the feed
          const similarIds = Array.from(allFeedIds).filter(id => 
            id.includes(normalizedProductId) || normalizedProductId.includes(id)
          );
          console.log('Similar IDs in feed:', similarIds.slice(0, 5));
        }
        
        return {
          ...product,
          feedData: feedItem || null
        };
      });
      
      setMatchedResults(matched);
      setShowResults(true);
    } catch (err) {
      console.error('Error matching products:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleExportCSV = () => {
    if (originalCSVData.length === 0) {
      // Fallback to simple export if no original data
      const headers = ['Product ID', 'Product Name', 'Feed Data'];
      const csvContent = [
        headers.join(','),
        ...matchedResults.map(row => {
          const feedDataStr = row.feedData ? JSON.stringify(row.feedData).replace(/"/g, '""') : 'Not Found';
          return `"${row.productId}","${row.productName || 'N/A'}","${feedDataStr}"`;
        })
      ].join('\n');

      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      link.setAttribute('download', 'product_feed_results.csv');
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      return;
    }

    // Create a map of product IDs to their matched data
    const matchedMap = new Map<string, { name: string; id: string }>();
    matchedResults.forEach(result => {
      if (result.feedData) {
        matchedMap.set(result.productId, {
          name: result.feedData.title || result.feedData.product_name || 'N/A',
          id: result.feedData.id || result.feedData.product_id || result.productId
        });
      }
    });

    // Get original CSV headers
    const originalHeaders = Object.keys(originalCSVData[0]);
    const newHeaders = [...originalHeaders, 'Matched Product Name', 'Matched Product ID'];

    // Build CSV content with appended columns
    const csvContent = [
      newHeaders.join(','),
      ...originalCSVData.map(row => {
        // Extract product ID from the row (try multiple possible fields)
        const rowProductId = row.productId || row.product_id || row.id || row['Product ID'] || row['Product Id'] || row['Product id'] || row['product id'];
        
        // Get matched data if available
        const matched = matchedMap.get(String(rowProductId)) || matchedMap.get(String(rowProductId).trim());
        const matchedName = matched ? matched.name : 'Not Found';
        const matchedId = matched ? matched.id : 'Not Found';

        // Build row with original values plus new columns
        const originalValues = originalHeaders.map(header => {
          const value = row[header] || '';
          return `"${String(value).replace(/"/g, '""')}"`;
        });

        return [...originalValues, `"${matchedName}"`, `"${matchedId}"`].join(',');
      })
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', 'matched_products_with_details.csv');
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const matchedCount = matchedResults.filter(r => r.feedData !== null).length;
  const unmatchedCount = matchedResults.filter(r => r.feedData === null).length;

  return (
    <div className="App">
      <header className="app-header">
        <div className="logo">
          <span className="logo-icon">📦</span>
          <span className="logo-text">Product IDen</span>
        </div>
        <button 
          className="btn btn-outline debugger-toggle"
          onClick={() => setShowDebugger(!showDebugger)}
        >
          {showDebugger ? 'Back to App' : 'Feed Debugger'}
        </button>
      </header>

      <main className="app-main">
        {showDebugger ? (
          <FeedDebugger />
        ) : (
          <>
            <div className="upload-section">
              <div className="upload-card">
                <div className="card-header">
                  <span className="step-badge">1</span>
                  <h2>Upload Product IDs</h2>
                </div>
                <FileUpload onFileUpload={handleProductsUpload} type="products" />
                {uploadedProducts.length > 0 && (
                  <p className="success-text">{uploadedProducts.length} products loaded</p>
                )}
              </div>

              <div className="upload-card">
                <div className="card-header">
                  <span className="step-badge">2</span>
                  <h2>Product Feed</h2>
                </div>
                <p className="upload-subtext">Feeds are automatically fetched based on locale from Referrer URL</p>
                <ProductFeed onFeedUpload={handleFeedUpload} disabled={uploadedProducts.length > 0} />
                {productFeed.length > 0 && (
                  <p className="success-text">{productFeed.length} feed items loaded manually</p>
                )}
              </div>
            </div>

            {uploadedProducts.length > 0 && (
              <div className="action-section">
                <button 
                  className="btn btn-primary" 
                  onClick={handleMatchProducts}
                  disabled={loading}
                >
                  {loading ? loadingMessage : 'Match Products'}
                </button>
                <button 
                  className="btn btn-outline" 
                  onClick={handleReset}
                  disabled={loading}
                >
                  Reset
                </button>
              </div>
            )}

            {showResults && (
              <div className="results-section">
                <div className="results-summary">
                  <div className="summary-item total">
                    <span className="summary-value">{matchedResults.length}</span>
                    <span className="summary-label">Total</span>
                  </div>
                  <div className="summary-item matched">
                    <span className="summary-value">{matchedCount}</span>
                    <span className="summary-label">Matched</span>
                  </div>
                  <div className="summary-item unmatched">
                    <span className="summary-value">{unmatchedCount}</span>
                    <span className="summary-label">Not Found</span>
                  </div>
                </div>
                
                <div className="filter-tabs">
                  <button 
                    className={`filter-tab ${filter === 'all' ? 'active' : ''}`}
                    onClick={() => setFilter('all')}
                  >
                    All ({matchedResults.length})
                  </button>
                  <button 
                    className={`filter-tab ${filter === 'matched' ? 'active' : ''}`}
                    onClick={() => setFilter('matched')}
                  >
                    Matched ({matchedCount})
                  </button>
                  <button 
                    className={`filter-tab ${filter === 'unmatched' ? 'active' : ''}`}
                    onClick={() => setFilter('unmatched')}
                  >
                    Not Found ({unmatchedCount})
                  </button>
                </div>

                <div className="results-header">
                  <h2>Results</h2>
                  <button 
                    className="btn btn-secondary" 
                    onClick={handleExportCSV}
                  >
                    Export CSV
                  </button>
                </div>
                <ResultsTable results={filteredResults} />
              </div>
            )}
          </>
        )}
      </main>

      <footer className="app-footer">
        <p>Product IDen v1.0</p>
      </footer>
    </div>
  );
}

export default App;
