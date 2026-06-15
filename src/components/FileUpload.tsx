import React, { useState } from 'react';
import * as XLSX from 'xlsx';
import Papa from 'papaparse';

interface FileUploadProps {
  onFileUpload: (data: any[], originalData?: any[]) => void;
  type: 'products' | 'feed';
}

const FileUpload: React.FC<FileUploadProps> = ({ onFileUpload, type }) => {
  const [fileName, setFileName] = useState<string>('');
  const [error, setError] = useState<string>('');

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
            const processedData = data.flatMap(row => {
              if (type === 'products') {
                const referrerUrl = row.referrerUrl || row.referrer_url || row['Referrer URL'] || row['Referrer Url'] || '';
                let locale = '';
                
                // Extract locale from referrer URL (e.g., "/bh/en/order/success" -> "bh/en")
                if (referrerUrl) {
                  const match = referrerUrl.match(/\/([a-z]{2}\/[a-z]{2})\//);
                  if (match) {
                    locale = match[1].toUpperCase();
                  }
                }
                
                // Collect all product IDs from all sources
                const productIds: string[] = [];
                
                // Try to parse External Data field for product IDs (most reliable source)
                const externalData = row['External Data'] || row.externalData || row.external_data;
                if (externalData) {
                  try {
                    const decoded = decodeURIComponent(externalData);
                    const parsed = JSON.parse(decoded);
                    if (parsed.products && Array.isArray(parsed.products)) {
                      for (const p of parsed.products) {
                        if (p.product_id) {
                          // product_id can also be comma-separated
                          const ids = String(p.product_id).split(',').map((id: string) => id.trim()).filter((id: string) => id);
                          productIds.push(...ids);
                        }
                      }
                    }
                  } catch (e) {
                    // If parsing fails, fall back to other sources
                  }
                }
                
                // If no IDs from External Data, try the Product Id column
                if (productIds.length === 0) {
                  const rawId = row.productId || row.product_id || row.id || row['Product ID'] || row['Product Id'] || row['Product id'] || row['product id'] || Object.values(row)[0];
                  if (rawId) {
                    const ids = String(rawId).split(',').map(id => id.trim()).filter(id => id);
                    productIds.push(...ids);
                  }
                }
                
                console.log('Raw row:', row);
                console.log('Extracted productIds:', productIds);
                
                // Expand: one entry per product ID
                return productIds.map(pid => ({
                  productId: pid,
                  productName: row.productName || row.product_name || row.name || row['Product Name'] || '',
                  referrerUrl,
                  locale
                }));
              }
              return [row];
            });
            onFileUpload(processedData, data);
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
          
          const processedData = jsonData.flatMap((row: any) => {
            if (type === 'products') {
              const referrerUrl = row.referrerUrl || row.referrer_url || row['Referrer URL'] || row['Referrer Url'] || '';
              let locale = '';
              
              // Extract locale from referrer URL (e.g., "/bh/en/order/success" -> "bh/en")
              if (referrerUrl) {
                const match = referrerUrl.match(/\/([a-z]{2}\/[a-z]{2})\//);
                if (match) {
                  locale = match[1].toUpperCase();
                }
              }
              
              // Collect all product IDs from all sources
              const productIds: string[] = [];
              
              // Try to parse External Data field for product IDs (most reliable source)
              const externalData = row['External Data'] || row.externalData || row.external_data;
              if (externalData) {
                try {
                  const decoded = decodeURIComponent(externalData);
                  const parsed = JSON.parse(decoded);
                  if (parsed.products && Array.isArray(parsed.products)) {
                    for (const p of parsed.products) {
                      if (p.product_id) {
                        const ids = String(p.product_id).split(',').map((id: string) => id.trim()).filter((id: string) => id);
                        productIds.push(...ids);
                      }
                    }
                  }
                } catch (e) {
                  // If parsing fails, fall back to other sources
                }
              }
              
              // If no IDs from External Data, try the Product Id column
              if (productIds.length === 0) {
                const rawId = row.productId || row.product_id || row.id || row['Product ID'] || row['Product Id'] || row['Product id'] || row['product id'] || Object.values(row)[0];
                if (rawId) {
                  const ids = String(rawId).split(',').map(id => id.trim()).filter(id => id);
                  productIds.push(...ids);
                }
              }
              
              console.log('Excel Raw row:', row);
              console.log('Excel Extracted productIds:', productIds);
              
              // Expand: one entry per product ID
              return productIds.map(pid => ({
                productId: pid,
                productName: row.productName || row.product_name || row.name || row['Product Name'] || '',
                referrerUrl,
                locale
              }));
            }
            return [row];
          });
          
          onFileUpload(processedData, jsonData);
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
    <div className="file-upload">
      <input
        type="file"
        accept=".csv,.xlsx,.xls"
        onChange={handleFileUpload}
        className="file-input"
        id={`file-upload-${type}`}
      />
      <label htmlFor={`file-upload-${type}`} className="file-label">
        <div className="upload-icon">📁</div>
        <div className="upload-text">
          {fileName ? fileName : 'Click to upload or drag and drop'}
        </div>
        <div className="upload-subtext">
          CSV or Excel files only
        </div>
      </label>
      {error && <p className="error-text">{error}</p>}
    </div>
  );
};

export default FileUpload;
