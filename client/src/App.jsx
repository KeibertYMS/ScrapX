import { useState } from 'react';
import axios from 'axios';
import { Search, Download, Database, AlertCircle } from 'lucide-react';

function App() {
  const [url, setUrl] = useState('https://www.betexplorer.com/next/football/');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState([]);
  const [error, setError] = useState(null);

  const handleScrape = async (e) => {
    e.preventDefault();
    if (!url) return;

    setLoading(true);
    setError(null);
    
    try {
      // Llamada al backend
      const response = await axios.post('http://localhost:3001/api/scrape', { url });
      
      if (response.data.success) {
        setResults(response.data.data);
      } else {
        setError(response.data.error || 'Error desconocido al extraer los datos');
      }
    } catch (err) {
      setError(err.response?.data?.error || err.message || 'Error de conexión con el servidor');
    } finally {
      setLoading(false);
    }
  };

  const downloadFile = (content, fileName, contentType) => {
    const a = document.createElement("a");
    const file = new Blob([content], { type: contentType });
    a.href = URL.createObjectURL(file);
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const handleDownloadJSON = () => {
    const jsonStr = JSON.stringify(results, null, 2);
    downloadFile(jsonStr, 'resultados.json', 'application/json');
  };

  const handleDownloadCSV = () => {
    const header = 'Equipo Local,Equipo Visitante,Cuota Local,Cuota Empate,Cuota Visitante\n';
    const rows = results.map(r => 
      `"${r.equipoLocal}","${r.equipoVisitante}",${r.cuotas.local},${r.cuotas.empate},${r.cuotas.visitante}`
    ).join('\n');
    downloadFile(header + rows, 'resultados.csv', 'text/csv');
  };

  return (
    <div className="app-container">
      <header className="header">
        <h1>ScrapX</h1>
        <p>Extracción de Datos Deportivos en Tiempo Real</p>
      </header>

      <form className="search-form" onSubmit={handleScrape}>
        <input 
          type="url" 
          className="search-input" 
          placeholder="Pega la URL aquí (ej. https://www.betexplorer.com/next/football/)"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          required
          disabled={loading}
        />
        <button type="submit" className="btn-submit" disabled={loading || !url}>
          {loading ? 'Extrayendo...' : (
            <>
              <Search size={20} />
              Extraer Datos
            </>
          )}
        </button>
      </form>

      {error && (
        <div className="error-message">
          <AlertCircle size={20} />
          {error}
        </div>
      )}

      {loading && (
        <div className="loading-container">
          <div className="spinner"></div>
          <p className="loading-text">Navegando y extrayendo información...</p>
        </div>
      )}

      {!loading && results.length > 0 && (
        <div className="results-section">
          <div className="results-header">
            <h2 className="results-title">
              <Database size={24} style={{ display: 'inline', marginRight: '8px', verticalAlign: 'middle' }} />
              Resultados ({results.length})
            </h2>
            <div className="export-actions">
              <button onClick={handleDownloadCSV} className="btn-export csv">
                <Download size={16} /> CSV
              </button>
              <button onClick={handleDownloadJSON} className="btn-export json">
                <Download size={16} /> JSON
              </button>
            </div>
          </div>

          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Equipo Local</th>
                  <th>Equipo Visitante</th>
                  <th style={{textAlign: 'center'}}>1 (Local)</th>
                  <th style={{textAlign: 'center'}}>X (Empate)</th>
                  <th style={{textAlign: 'center'}}>2 (Visitante)</th>
                </tr>
              </thead>
              <tbody>
                {results.map((item, idx) => (
                  <tr key={idx}>
                    <td>{item.equipoLocal}</td>
                    <td>{item.equipoVisitante}</td>
                    <td align="center">
                      <span className={`odds-badge ${item.cuotas.local === 'N/A' ? 'na' : ''}`}>
                        {item.cuotas.local}
                      </span>
                    </td>
                    <td align="center">
                      <span className={`odds-badge ${item.cuotas.empate === 'N/A' ? 'na' : ''}`}>
                        {item.cuotas.empate}
                      </span>
                    </td>
                    <td align="center">
                      <span className={`odds-badge ${item.cuotas.visitante === 'N/A' ? 'na' : ''}`}>
                        {item.cuotas.visitante}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
