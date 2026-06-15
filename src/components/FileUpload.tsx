import React, { useState } from 'react';
import * as XLSX from 'xlsx';
import Papa from 'papaparse';

interface FileUploadProps {
  onFileUpload: (data: any[]) => void;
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
            const processedData = data.map(row => {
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
                
                const productId = row.productId || row.product_id || row.id || row['Product ID'] || row['Product Id'] || row['Product id'] || row['product id'] || Object.values(row)[0];
                console.log('Raw row:', row);
                console.log('Extracted productId:', productId);
                return {
                  productId: String(productId).trim(),
                  productName: row.productName || row.product_name || row.name || row['Product Name'] || '',
                  referrerUrl,
                  locale
                };
              }
              return row;
            });
            onFileUpload(processedData);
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
          
          const processedData = jsonData.map((row: any) => {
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
              
              const productId = row.productId || row.product_id || row.id || row['Product ID'] || row['Product Id'] || row['Product id'] || row['product id'] || Object.values(row)[0];
              console.log('Excel Raw row:', row);
              console.log('Excel Extracted productId:', productId);
              return {
                productId: String(productId).trim(),
                productName: row.productName || row.product_name || row.name || row['Product Name'] || '',
                referrerUrl,
                locale
              };
            }
            return row;
          });
          
          onFileUpload(processedData);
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
