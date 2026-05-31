import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

// Configuramos las rutas relativas
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
// La carpeta de salida será '/output' en la raíz del proyecto
const outputDir = path.join(__dirname, '..', 'output');

/**
 * Guarda el array de objetos extraídos en archivos .json y .csv
 * @param {Array} data - El array de eventos extraídos
 */
export async function exportData(data) {
    if (!data || data.length === 0) {
        console.log('[exporter] No hay datos para exportar.');
        return;
    }

    try {
        // Asegurarnos de que el directorio /output existe (se crea si no)
        await fs.mkdir(outputDir, { recursive: true });

        // Usamos una marca de tiempo para no sobreescribir los archivos en cada ejecución
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const jsonPath = path.join(outputDir, `resultados_${timestamp}.json`);
        const csvPath = path.join(outputDir, `resultados_${timestamp}.csv`);

        // 1. Exportar a JSON
        await fs.writeFile(jsonPath, JSON.stringify(data, null, 2), 'utf-8');
        console.log(`[exporter] ✅ Resultados guardados en JSON: ${jsonPath}`);

        // 2. Exportar a CSV
        // Creamos la cabecera del CSV
        const csvHeader = 'Equipo Local,Equipo Visitante,Cuota Local,Cuota Empate,Cuota Visitante\n';
        
        // Mapeamos los objetos a filas de texto
        const csvRows = data.map(event => {
            // Envolvemos en comillas en caso de que los nombres de los equipos tengan comas
            const home = `"${event.equipoLocal}"`;
            const away = `"${event.equipoVisitante}"`;
            const oddsHome = event.cuotas.local;
            const oddsDraw = event.cuotas.empate;
            const oddsAway = event.cuotas.visitante;
            
            return `${home},${away},${oddsHome},${oddsDraw},${oddsAway}`;
        }).join('\n');

        const csvContent = csvHeader + csvRows;
        await fs.writeFile(csvPath, csvContent, 'utf-8');
        console.log(`[exporter] ✅ Resultados guardados en CSV: ${csvPath}`);

    } catch (error) {
        console.error('[exporter] ❌ Error intentando exportar los archivos:', error.message);
    }
}
