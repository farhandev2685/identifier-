import React from 'react';

interface Product {
  productId: string;
  productName?: string;
  feedData?: any;
}

interface ResultsTableProps {
  results: Product[];
}

const ResultsTable: React.FC<ResultsTableProps> = ({ results }) => {
  const matchedCount = results.filter(r => r.feedData).length;
  const unmatchedCount = results.length - matchedCount;

  return (
    <div className="results-table-container">
      <div className="results-stats">
        <div className="stat-item">
          <span className="stat-label">Total Products:</span>
          <span className="stat-value">{results.length}</span>
        </div>
        <div className="stat-item matched">
          <span className="stat-label">Matched:</span>
          <span className="stat-value">{matchedCount}</span>
        </div>
        <div className="stat-item unmatched">
          <span className="stat-label">Unmatched:</span>
          <span className="stat-value">{unmatchedCount}</span>
        </div>
      </div>

      <div className="table-wrapper">
        <table className="results-table">
          <thead>
            <tr>
              <th>Product ID</th>
              <th>Product Name</th>
              <th>Match Status</th>
              <th>Feed Data Preview</th>
            </tr>
          </thead>
          <tbody>
            {results.map((result, index) => (
              <tr key={index} className={result.feedData ? 'matched-row' : 'unmatched-row'}>
                <td>{result.productId}</td>
                <td>{result.productName || 'N/A'}</td>
                <td>
                  <span className={`status-badge ${result.feedData ? 'matched' : 'unmatched'}`}>
                    {result.feedData ? '✓ Matched' : '✗ Not Found'}
                  </span>
                </td>
                <td>
                  {result.feedData ? (
                    <div className="feed-preview">
                      {Object.keys(result.feedData).slice(0, 3).map(key => (
                        <div key={key} className="feed-item">
                          <span className="feed-key">{key}:</span>
                          <span className="feed-value">{String(result.feedData[key])}</span>
                        </div>
                      ))}
                      {Object.keys(result.feedData).length > 3 && (
                        <div className="feed-more">+{Object.keys(result.feedData).length - 3} more fields</div>
                      )}
                    </div>
                  ) : (
                    <span className="no-data">No matching feed data</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ResultsTable;
