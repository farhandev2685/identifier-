import React, { useState } from 'react';
import * as XLSX from 'xlsx';
import Papa from 'papaparse';

interface ProductFeedProps {
  onFeedUpload: (feed: any[]) => void;
  disabled?: boolean;
}

const FEED_URLS = {
  'UAE_EN': 'https://assets.danubehome.com/media/dh-seller/product_feeds/product_feed_ae_en_1.xml',
  'UAE_AR': 'https://assets.danubehome.com/media/dh-seller/product_feeds/product_feed_ae_ar_1.xml',
  'OM_EN': 'https://assets.danubehome.com/media/dh-seller/product_feeds/product_feed_om_en_1.xml',
  'OM_AR': 'https://assets.danubehome.com/media/dh-seller/product_feeds/product_feed_om_ar_1.xml',
  'BH_EN': 'https://assets.danubehome.com/media/dh-seller/product_feeds/product_feed_bh_en_1.xml',
  'BH_AR': 'https://assets.danubehome.com/media/dh-seller/product_feeds/product_feed_bh_ar_1.xml',
};

const ProductFeed: React.FC<ProductFeedProps> = ({ onFeedUpload, disabled = false }) => {
  const [fileName, setFileName] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [selectedFeed, setSelectedFeed] = useState<string>('');
  const [useUrl, setUseUrl] = useState<boolean>(true);

  const parseXMLFeed = (xmlText: string) => {
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(xmlText, 'text/xml');
    const items = xmlDoc.getElementsByTagName('item');
    
    const products: any[] = [];
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const product: any = {};
      
      // Get title
      const title = item.getElementsByTagName('title')[0]?.textContent;
      if (title) product.title = title;
      
      // Get g:product_id
      const productId = item.getElementsByTagNameNS('http://base.google.com/ns/1.0', 'product_id')[0]?.textContent;
      if (productId) product.productId = productId;
      
      // Get g:id
      const id = item.getElementsByTagNameNS('http://base.google.com/ns/1.0', 'id')[0]?.textContent;
      if (id) product.id = id;
      
      // Get other g: fields
      const gElements = item.getElementsByTagNameNS('http://base.google.com/ns/1.0', '*');
      for (let j = 0; j < gElements.length; j++) {
        const elem = gElements[j];
        const tagName = elem.tagName.replace('g:', '');
        if (!product[tagName] && elem.textContent) {
          product[tagName] = elem.textContent;
        }
      }
      
      // Get link
      const link = item.getElementsByTagName('link')[0]?.textContent;
      if (link) product.link = link;
      
      // Get description
      const description = item.getElementsByTagNameNS('http://base.google.com/ns/1.0', 'description')[0]?.textContent;
      if (description) product.description = description;
      
      if (product.productId || product.id) {
        products.push(product);
      }
    }
    
    return products;
  };

  const handleUrlFetch = async () => {
    if (!selectedFeed) {
      setError('Please select a feed');
      return;
    }

    setLoading(true);
    setError('');
    
    try {
      const response = await fetch(FEED_URLS[selectedFeed as keyof typeof FEED_URLS]);
      if (!response.ok) {
        throw new Error('Failed to fetch feed');
      }
      const xmlText = await response.text();
      const products = parseXMLFeed(xmlText);
      onFeedUpload(products);
      setFileName(selectedFeed);
    } catch (err) {
      setError('Error fetching XML feed');
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    setError('');

    const fileExtension = file.name.split('.').pop()?.toLowerCase();

    if (fileExtension === 'csv') {
      Papa.parse(file, {
        header: true,
        skipEmptyLines: true,
        complete: (results) => {
          try {
            const data = results.data as any[];
            onFeedUpload(data);
          } catch (err) {
            setError('Error parsing CSV file');
          }
        },
        error: () => {
          setError('Error reading CSV file');
        }
      });
    } else if (fileExtension === 'xlsx' || fileExtension === 'xls') {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = e.target?.result;
          const workbook = XLSX.read(data, { type: 'binary' });
          const sheetName = workbook.SheetNames[0];
          const sheet = workbook.Sheets[sheetName];
          const jsonData = XLSX.utils.sheet_to_json(sheet);
          onFeedUpload(jsonData);
        } catch (err) {
          setError('Error parsing Excel file');
        }
      };
      reader.readAsBinaryString(file);
    } else {
      setError('Please upload a CSV or Excel file');
    }
  };

  return (
    <div className={`file-upload ${disabled ? 'disabled' : ''}`}>
      <div className="feed-toggle">
        <button 
          className={`toggle-btn ${useUrl ? 'active' : ''}`}
          onClick={() => setUseUrl(true)}
          disabled={disabled}
        >
          Use Feed URL
        </button>
        <button 
          className={`toggle-btn ${!useUrl ? 'active' : ''}`}
          onClick={() => setUseUrl(false)}
          disabled={disabled}
        >
          Upload File
        </button>
      </div>

      {useUrl ? (
        <div className="url-feed-section">
          <select 
            value={selectedFeed} 
            onChange={(e) => setSelectedFeed(e.target.value)}
            className="feed-select"
            disabled={disabled}
          >
            <option value="">Select a feed...</option>
            {Object.entries(FEED_URLS).map(([key, url]) => (
              <option key={key} value={key}>{key}</option>
            ))}
          </select>
          <button 
            className="btn btn-primary fetch-btn"
            onClick={handleUrlFetch}
            disabled={loading || !selectedFeed || disabled}
          >
            {loading ? 'Loading...' : 'Fetch Feed'}
          </button>
        </div>
      ) : (
        <>
          <input
            type="file"
            accept=".csv,.xlsx,.xls"
            onChange={handleFileUpload}
            className="file-input"
            id="feed-upload"
            disabled={disabled}
          />
          <label htmlFor="feed-upload" className="file-label">
            <div className="upload-icon">📊</div>
            <div className="upload-text">
              {fileName ? fileName : 'Click to upload or drag and drop'}
            </div>
            <div className="upload-subtext">
              CSV or Excel files only
            </div>
          </label>
        </>
      )}
      
      {error && <p className="error-text">{error}</p>}
      {disabled && <p className="info-text">All feeds will be searched automatically</p>}
    </div>
  );
};

export default ProductFeed;
